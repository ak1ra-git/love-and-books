import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import {
  COUPLE_PIN_SETTING_KEY,
  hashPin,
  validatePinFormat,
  verifyPinHash,
} from "@/lib/auth/pin";
import {
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
} from "@/lib/auth/rate-limit";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/auth/session-token";
import { getDb } from "@/lib/db/client";
import { appSettings, profiles } from "@/lib/db/schema";

interface LoginBody {
  profileId?: unknown;
  pin?: unknown;
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function formatCooldownMessage(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Muitas tentativas incorretas. Tente novamente em ${minutes} ${
    minutes === 1 ? "minuto" : "minutos"
  }.`;
}

export async function POST(request: NextRequest) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requisição inválida." },
      { status: 400 }
    );
  }

  const profileId = typeof body.profileId === "string" ? body.profileId.trim() : "";
  const pin = typeof body.pin === "string" ? body.pin.trim() : "";

  if (!profileId) {
    return NextResponse.json(
      { ok: false, error: "Escolha quem está acessando." },
      { status: 400 }
    );
  }

  if (!validatePinFormat(pin)) {
    return NextResponse.json(
      { ok: false, error: "O PIN deve ter entre 4 e 6 números." },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);

  try {
    const db = getDb();

    // Confirma que o perfil selecionado existe no banco.
    const [profile] = await db
      .select({
        id: profiles.id,
        name: profiles.name,
        color: profiles.color,
      })
      .from(profiles)
      .where(eq(profiles.id, profileId))
      .limit(1);

    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "Perfil não encontrado." },
        { status: 404 }
      );
    }

    const [existingPin] = await db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, COUPLE_PIN_SETTING_KEY))
      .limit(1);

    let storedHash = existingPin?.value;

    // Primeiro acesso: se nenhum PIN foi cadastrado ainda, grava atomicamente o PIN inicial.
    if (!storedHash) {
      const newHash = hashPin(pin);
      const [inserted] = await db
        .insert(appSettings)
        .values({
          key: COUPLE_PIN_SETTING_KEY,
          value: newHash,
        })
        .onConflictDoNothing({ target: appSettings.key })
        .returning({ value: appSettings.value });

      if (!inserted) {
        // Caso duas requisições simultâneas tentem definir o PIN, valida contra o que venceu.
        const [raced] = await db
          .select({ value: appSettings.value })
          .from(appSettings)
          .where(eq(appSettings.key, COUPLE_PIN_SETTING_KEY))
          .limit(1);
        storedHash = raced?.value;
      } else {
        storedHash = inserted.value;
      }
    }

    if (!storedHash) {
      return NextResponse.json(
        { ok: false, error: "Não foi possível validar o PIN agora." },
        { status: 500 }
      );
    }

    // Se o PIN já existia antes desta requisição, aplica proteção contra força bruta.
    if (existingPin) {
      const rateLimit = await checkPinRateLimit(clientIp);
      if (!rateLimit.allowed) {
        return NextResponse.json(
          {
            ok: false,
            error: formatCooldownMessage(rateLimit.retryAfterSeconds),
            retryAfterSeconds: rateLimit.retryAfterSeconds,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(rateLimit.retryAfterSeconds),
            },
          }
        );
      }

      if (!verifyPinHash(pin, storedHash)) {
        const failure = await recordFailedPinAttempt(clientIp);
        if (failure.lockedSeconds !== null) {
          return NextResponse.json(
            {
              ok: false,
              error: formatCooldownMessage(failure.lockedSeconds),
              retryAfterSeconds: failure.lockedSeconds,
            },
            {
              status: 429,
              headers: {
                "Retry-After": String(failure.lockedSeconds),
              },
            }
          );
        }

        return NextResponse.json(
          {
            ok: false,
            error: `PIN incorreto. Restam ${failure.remainingAttempts} ${
              failure.remainingAttempts === 1 ? "tentativa" : "tentativas"
            }.`,
            remainingAttempts: failure.remainingAttempts,
          },
          { status: 401 }
        );
      }

      await resetPinRateLimit(clientIp);
    }

    const token = await signSessionToken({
      profileId: profile.id,
      color: profile.color,
    });

    const response = NextResponse.json(
      { ok: true, profile },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro interno ao autenticar.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 }
    );
  }
}
