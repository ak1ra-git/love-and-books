import { asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { appSettings, profiles } from "@/lib/db/schema";
import { SESSION_VERSION_SETTING_KEY } from "./pin";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session-token";

export interface CurrentProfile {
  id: string;
  name: string;
  color: "purple" | "yellow";
}

export async function getCurrentSessionVersion(): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, SESSION_VERSION_SETTING_KEY))
    .limit(1);

  if (!row) return 1;
  const parsed = Number(row.value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

/**
 * Lê o cookie `httpOnly` assinado, valida a versão global da sessão (`session_version`)
 * e confirma no banco se o perfil ainda existe.
 * Não usa `'use cache'` para impedir que dados de um perfil sejam reutilizados
 * após troca de perfil ou invalidação de sessões ao trocar o PIN.
 */
export const getCurrentProfile = cache(
  async (): Promise<CurrentProfile | null> => {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(rawToken);

    if (!session) {
      return null;
    }

    const db = getDb();
    const [[profile], currentVersion] = await Promise.all([
      db
        .select({
          id: profiles.id,
          name: profiles.name,
          color: profiles.color,
        })
        .from(profiles)
        .where(eq(profiles.id, session.profileId))
        .limit(1),
      getCurrentSessionVersion(),
    ]);

    if (!profile || session.sv !== currentVersion) {
      return null;
    }

    return profile;
  }
);

/**
 * Garante que a rota autenticada possua um perfil válido no servidor.
 */
export async function requireProfile(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/entrar");
  }
  return profile;
}

export async function getAllCoupleProfiles(): Promise<CurrentProfile[]> {
  const db = getDb();
  return db
    .select({
      id: profiles.id,
      name: profiles.name,
      color: profiles.color,
    })
    .from(profiles)
    .orderBy(asc(profiles.createdAt));
}
