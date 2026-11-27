import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import {
  getCurrentProfile,
  getCurrentSessionVersion,
} from "@/lib/auth/current-profile";
import {
  COUPLE_PIN_SETTING_KEY,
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
import { appSettings } from "@/lib/db/schema";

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
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requisição inválida." },
      { status: 400 }
    );
  }

  const currentPin =
    typeof body.currentPin === "string" ? body.currentPin.trim() : "";
  const newPin = typeof body.newPin === "string" ? body.newPin.trim() : "";
  const confirmPin =
    typeof body.confirmPin === "string" ? body.confirmPin.trim() : "";

  if (!validatePinFormat(currentPin)) {
    return NextResponse.json(
      { ok: false, error: "PIN atual incorreto." },
      { status: 400 }
    );
  }

  if (!validateNewPinFormat(newPin)) {
    return NextResponse.json(
      { ok: false, error: "O novo PIN deve ter exatamente 6 dígitos numéricos." },
      { status: 400 }
    );
  }

  if (newPin !== confirmPin) {
    return NextResponse.json(
      { ok: false, error: "A confirmação não coincide com o novo PIN." },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);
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
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const db = getDb();
  const [existingPin] = await db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, COUPLE_PIN_SETTING_KEY))
    .limit(1);

  if (!existingPin || !verifyPinHash(currentPin, existingPin.value)) {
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
      { ok: false, error: "PIN atual incorreto." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  await resetPinRateLimit(clientIp);

  const now = new Date();
  const currentVersion = await getCurrentSessionVersion();
  const nextVersion = currentVersion + 1;
  const newHash = hashPin(newPin);

  // Atualiza o hash do PIN e incrementa `session_version` atomicamente para
  // invalidar as sessões de todos os outros aparelhos.
  await db.batch([
    db
      .insert(appSettings)
      .values({
        key: COUPLE_PIN_SETTING_KEY,
        value: newHash,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: newHash, updatedAt: now },
      }),
    db
      .insert(appSettings)
      .values({
        key: SESSION_VERSION_SETTING_KEY,
        value: String(nextVersion),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: String(nextVersion), updatedAt: now },
      }),
  ]);

  const token = await signSessionToken({
    profileId: profile.id,
    color: profile.color,
    sv: nextVersion,
  });

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );

  // Reemite o cookie apenas para o aparelho atual.
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
}
