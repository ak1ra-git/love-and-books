import { eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import {
  COUPLE_PIN_SETTING_KEY,
  DUMMY_SCRYPT_HASH,
  hashPin,
  SESSION_VERSION_SETTING_KEY,
  validateNewPinFormat,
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
import { isValidUuid } from "@/lib/shelf/constants";

interface LoginBody {
  profileId?: unknown;
  pin?: unknown;
}

const GENERIC_AUTH_ERROR = "Perfil ou PIN incorreto.";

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

  const profileId =
    typeof body.profileId === "string" ? body.profileId.trim() : "";
  const pin = typeof body.pin === "string" ? body.pin.trim() : "";

  if (!profileId || !validatePinFormat(pin)) {
    return NextResponse.json(
      { ok: false, error: GENERIC_AUTH_ERROR },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);

  try {
    const db = getDb();

    // Executa rate limit, leitura de configurações (PIN + session_version) e busca do perfil em paralelo
    // para evitar múltiplos round-trips sequenciais no driver HTTP.
    const [rateLimit, settingRows, profileRows] = await Promise.all([
      checkPinRateLimit(clientIp),
      db
        .select({ key: appSettings.key, value: appSettings.value })
        .from(appSettings)
        .where(
          inArray(appSettings.key, [
            COUPLE_PIN_SETTING_KEY,
            SESSION_VERSION_SETTING_KEY,
          ])
        ),
      isValidUuid(profileId)
        ? db
            .select({
              id: profiles.id,
              name: profiles.name,
              color: profiles.color,
            })
            .from(profiles)
            .where(eq(profiles.id, profileId))
            .limit(1)
        : Promise.resolve([]),
    ]);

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
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const pinSetting = settingRows.find(
      (row) => row.key === COUPLE_PIN_SETTING_KEY
    );
    const sessionVersionSetting = settingRows.find(
      (row) => row.key === SESSION_VERSION_SETTING_KEY
    );
    const parsedSessionVersion = Number(sessionVersionSetting?.value);
    const sessionVersion =
      Number.isInteger(parsedSessionVersion) && parsedSessionVersion > 0
        ? parsedSessionVersion
        : 1;

    let storedHash = pinSetting?.value;

    // Em produção, a API de login NUNCA cria o PIN no primeiro acesso.
    if (!storedHash) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Acesso ainda não configurado. Defina o PIN pelo servidor com npm run pin:set.",
          },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }

      if (!validateNewPinFormat(pin)) {
        return NextResponse.json(
          {
            ok: false,
            error: "O novo PIN deve ter exatamente 6 dígitos numéricos.",
          },
          { status: 400 }
        );
      }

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
        { ok: false, error: "Não foi possível validar o acesso agora." },
        { status: 500 }
      );
    }

    const profile = profileRows[0] ?? null;

    // Executa sempre a verificação em tempo constante mesmo quando o perfil é inválido,
    // evitando revelar por timing ou mensagem se o erro foi no perfil ou no PIN.
    const pinMatches = verifyPinHash(
      pin,
      profile ? storedHash : DUMMY_SCRYPT_HASH
    );

    if (!profile || !pinMatches) {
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
              "Cache-Control": "no-store",
            },
          }
        );
      }

      return NextResponse.json(
        { ok: false, error: GENERIC_AUTH_ERROR },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (rateLimit.hasTrackedRows) {
      await resetPinRateLimit(clientIp);
    }

    const token = await signSessionToken({
      profileId: profile.id,
      color: profile.color,
      sv: sessionVersion,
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
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
