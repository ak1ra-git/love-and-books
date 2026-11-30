import { eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { pinAttempts } from "@/lib/db/schema";
import { hashClientIp } from "./pin";

// Limites progressivos por IP:
// - 5 erros -> bloqueia 5 minutos
// - 10 erros -> bloqueia 15 minutos
// - 15+ erros -> bloqueia 1 hora (a cada erro/bloco até acertar ou passar 24h)
const IP_STEP_1_ATTEMPTS = 5;
const IP_STEP_2_ATTEMPTS = 10;
const IP_STEP_3_ATTEMPTS = 15;

// Limite global alto (60 erros em 1 hora -> bloqueia novos logins por 1 hora)
// sem derrubar sessões já autenticadas via cookie.
const GLOBAL_MAX_ATTEMPTS = 60;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const GLOBAL_LOCK_SECONDS = 60 * 60;
const GLOBAL_KEY = "global";

export type RateLimitStatus =
  | { allowed: true; hasTrackedRows: boolean }
  | { allowed: false; retryAfterSeconds: number };

function buildIpKey(clientIp: string): string {
  return `ip:${hashClientIp(clientIp)}`;
}

/**
 * Verifica antes de validar o PIN se o IP ou o limite global está em período de bloqueio.
 */
export async function checkPinRateLimit(
  clientIp: string
): Promise<RateLimitStatus> {
  const db = getDb();
  const ipKey = buildIpKey(clientIp);
  const now = new Date();

  const rows = await db
    .select()
    .from(pinAttempts)
    .where(inArray(pinAttempts.key, [ipKey, GLOBAL_KEY]));

  let maxRetrySeconds = 0;

  for (const row of rows) {
    if (row.lockedUntil && row.lockedUntil > now) {
      const diffSeconds = Math.ceil(
        (row.lockedUntil.getTime() - now.getTime()) / 1000
      );
      if (diffSeconds > maxRetrySeconds) {
        maxRetrySeconds = diffSeconds;
      }
    }
  }

  if (maxRetrySeconds > 0) {
    return { allowed: false, retryAfterSeconds: maxRetrySeconds };
  }

  return { allowed: true, hasTrackedRows: rows.length > 0 };
}

async function incrementIpBucket(
  ipKey: string
): Promise<{ attempts: number; lockSeconds: number | null }> {
  const db = getDb();
  const now = new Date();

  // Se o último erro deste IP foi há mais de 24h e não há bloqueio ativo, reinicia a contagem.
  const [updated] = await db
    .insert(pinAttempts)
    .values({
      key: ipKey,
      attempts: 1,
      lockedUntil: null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: pinAttempts.key,
      set: {
        attempts: sql`CASE
          WHEN ${pinAttempts.updatedAt} < NOW() - INTERVAL '24 hours' THEN 1
          ELSE ${pinAttempts.attempts} + 1
        END`,
        lockedUntil: sql`CASE
          WHEN (
            CASE
              WHEN ${pinAttempts.updatedAt} < NOW() - INTERVAL '24 hours' THEN 1
              ELSE ${pinAttempts.attempts} + 1
            END
          ) >= ${IP_STEP_3_ATTEMPTS} THEN NOW() + INTERVAL '1 hour'
          WHEN (
            CASE
              WHEN ${pinAttempts.updatedAt} < NOW() - INTERVAL '24 hours' THEN 1
              ELSE ${pinAttempts.attempts} + 1
            END
          ) = ${IP_STEP_2_ATTEMPTS} THEN NOW() + INTERVAL '15 minutes'
          WHEN (
            CASE
              WHEN ${pinAttempts.updatedAt} < NOW() - INTERVAL '24 hours' THEN 1
              ELSE ${pinAttempts.attempts} + 1
            END
          ) = ${IP_STEP_1_ATTEMPTS} THEN NOW() + INTERVAL '5 minutes'
          ELSE NULL
        END`,
        updatedAt: now,
      },
    })
    .returning();

  if (updated.lockedUntil && updated.lockedUntil > now) {
    const lockSeconds = Math.ceil(
      (updated.lockedUntil.getTime() - now.getTime()) / 1000
    );
    return { attempts: updated.attempts, lockSeconds };
  }

  return { attempts: updated.attempts, lockSeconds: null };
}

async function incrementGlobalBucket(): Promise<{
  attempts: number;
  lockSeconds: number | null;
}> {
  const db = getDb();
  const now = new Date();

  // Janela móvel de 1 hora: se passou mais de 1h desde a primeira/última contagem fora de bloqueio, reinicia.
  const [existing] = await db
    .select()
    .from(pinAttempts)
    .where(eq(pinAttempts.key, GLOBAL_KEY))
    .limit(1);

  if (
    existing &&
    (!existing.lockedUntil || existing.lockedUntil <= now) &&
    now.getTime() - existing.updatedAt.getTime() > GLOBAL_WINDOW_MS
  ) {
    await db
      .update(pinAttempts)
      .set({ attempts: 1, lockedUntil: null, updatedAt: now })
      .where(eq(pinAttempts.key, GLOBAL_KEY));
    return { attempts: 1, lockSeconds: null };
  }

  const [updated] = await db
    .insert(pinAttempts)
    .values({
      key: GLOBAL_KEY,
      attempts: 1,
      lockedUntil: null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: pinAttempts.key,
      set: {
        attempts: sql`CASE
          WHEN ${pinAttempts.lockedUntil} IS NOT NULL AND ${pinAttempts.lockedUntil} <= NOW() THEN 1
          ELSE ${pinAttempts.attempts} + 1
        END`,
        lockedUntil: sql`CASE
          WHEN (
            CASE
              WHEN ${pinAttempts.lockedUntil} IS NOT NULL AND ${pinAttempts.lockedUntil} <= NOW() THEN 1
              ELSE ${pinAttempts.attempts} + 1
            END
          ) >= ${GLOBAL_MAX_ATTEMPTS} THEN NOW() + (${GLOBAL_LOCK_SECONDS} * INTERVAL '1 second')
          ELSE NULL
        END`,
        updatedAt: now,
      },
    })
    .returning();

  if (updated.lockedUntil && updated.lockedUntil > now) {
    const lockSeconds = Math.ceil(
      (updated.lockedUntil.getTime() - now.getTime()) / 1000
    );
    return { attempts: updated.attempts, lockSeconds };
  }

  return { attempts: updated.attempts, lockSeconds: null };
}

/**
 * Registra uma tentativa incorreta de PIN nos contadores de IP e global.
 * Emite `console.warn` sempre que um bloqueio é acionado.
 */
export async function recordFailedPinAttempt(clientIp: string): Promise<{
  lockedSeconds: number | null;
}> {
  const ipKey = buildIpKey(clientIp);
  const [ipResult, globalResult] = await Promise.all([
    incrementIpBucket(ipKey),
    incrementGlobalBucket(),
  ]);

  if (ipResult.lockSeconds !== null) {
    console.warn(
      `[auth/rate-limit] Bloqueio por IP acionado (${ipKey}, tentativas=${ipResult.attempts}, duração=${ipResult.lockSeconds}s)`
    );
  }

  if (globalResult.lockSeconds !== null) {
    console.warn(
      `[auth/rate-limit] Bloqueio global acionado (tentativas=${globalResult.attempts}, duração=${globalResult.lockSeconds}s)`
    );
  }

  const lockTimes = [ipResult.lockSeconds, globalResult.lockSeconds].filter(
    (s): s is number => s !== null
  );

  if (lockTimes.length > 0) {
    return { lockedSeconds: Math.max(...lockTimes) };
  }

  return { lockedSeconds: null };
}

/**
 * Limpa os contadores de falha quando o login é bem-sucedido.
 */
export async function resetPinRateLimit(clientIp: string): Promise<void> {
  const db = getDb();
  const ipKey = buildIpKey(clientIp);
  await db
    .delete(pinAttempts)
    .where(inArray(pinAttempts.key, [ipKey, GLOBAL_KEY]));
}
