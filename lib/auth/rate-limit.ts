import { inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { pinAttempts } from "@/lib/db/schema";
import { hashClientIp } from "./pin";

// Limites de proteção contra força bruta:
// - Por IP: 5 tentativas erradas bloqueiam por 5 minutos.
// - Global (todo o app): 15 tentativas seguidas bloqueiam por 15 minutos,
//   protegendo o PIN de 4–6 dígitos mesmo se alguém trocar de IP.
const IP_MAX_ATTEMPTS = 5;
const IP_LOCK_SECONDS = 5 * 60;

const GLOBAL_MAX_ATTEMPTS = 15;
const GLOBAL_LOCK_SECONDS = 15 * 60;
const GLOBAL_KEY = "global";

export type RateLimitStatus =
  | { allowed: true; remainingAttempts: number }
  | { allowed: false; retryAfterSeconds: number };

function buildIpKey(clientIp: string): string {
  return `ip:${hashClientIp(clientIp)}`;
}

/**
 * Verifica antes de validar o PIN se o IP ou o app globalmente estão em período de bloqueio.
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
  let ipAttemptsCount = 0;

  for (const row of rows) {
    if (row.lockedUntil && row.lockedUntil > now) {
      const diffSeconds = Math.ceil(
        (row.lockedUntil.getTime() - now.getTime()) / 1000
      );
      if (diffSeconds > maxRetrySeconds) {
        maxRetrySeconds = diffSeconds;
      }
    } else if (row.key === ipKey) {
      // Se o bloqueio já expirou, o contador será reiniciado na próxima tentativa.
      ipAttemptsCount = row.lockedUntil ? 0 : row.attempts;
    }
  }

  if (maxRetrySeconds > 0) {
    return { allowed: false, retryAfterSeconds: maxRetrySeconds };
  }

  return {
    allowed: true,
    remainingAttempts: Math.max(0, IP_MAX_ATTEMPTS - ipAttemptsCount),
  };
}

async function incrementBucket(
  key: string,
  maxAttempts: number,
  lockSeconds: number
): Promise<{ attempts: number; lockedUntil: Date | null }> {
  const db = getDb();
  const now = new Date();

  // Incrementa atomicamente no Postgres; se havia um bloqueio já expirado, recomeça em 1.
  const [updated] = await db
    .insert(pinAttempts)
    .values({
      key,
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
          WHEN ${pinAttempts.lockedUntil} IS NOT NULL AND ${pinAttempts.lockedUntil} <= NOW() THEN NULL
          WHEN (
            CASE
              WHEN ${pinAttempts.lockedUntil} IS NOT NULL AND ${pinAttempts.lockedUntil} <= NOW() THEN 1
              ELSE ${pinAttempts.attempts} + 1
            END
          ) >= ${maxAttempts} THEN NOW() + (${lockSeconds} * INTERVAL '1 second')
          ELSE NULL
        END`,
        updatedAt: now,
      },
    })
    .returning();

  return {
    attempts: updated.attempts,
    lockedUntil: updated.lockedUntil,
  };
}

/**
 * Registra uma tentativa incorreta de PIN nos contadores de IP e global.
 */
export async function recordFailedPinAttempt(clientIp: string): Promise<{
  remainingAttempts: number;
  lockedSeconds: number | null;
}> {
  const ipKey = buildIpKey(clientIp);
  const [ipBucket, globalBucket] = await Promise.all([
    incrementBucket(ipKey, IP_MAX_ATTEMPTS, IP_LOCK_SECONDS),
    incrementBucket(GLOBAL_KEY, GLOBAL_MAX_ATTEMPTS, GLOBAL_LOCK_SECONDS),
  ]);

  const nowMs = Date.now();
  const lockTimes = [ipBucket.lockedUntil, globalBucket.lockedUntil]
    .filter((d): d is Date => d !== null && d.getTime() > nowMs)
    .map((d) => Math.ceil((d.getTime() - nowMs) / 1000));

  if (lockTimes.length > 0) {
    return {
      remainingAttempts: 0,
      lockedSeconds: Math.max(...lockTimes),
    };
  }

  return {
    remainingAttempts: Math.max(0, IP_MAX_ATTEMPTS - ipBucket.attempts),
    lockedSeconds: null,
  };
}

/**
 * Limpa os contadores de falha quando o casal acerta o PIN.
 */
export async function resetPinRateLimit(clientIp: string): Promise<void> {
  const db = getDb();
  const ipKey = buildIpKey(clientIp);
  await db
    .delete(pinAttempts)
    .where(inArray(pinAttempts.key, [ipKey, GLOBAL_KEY]));
}
