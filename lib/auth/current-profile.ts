import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session-token";

export interface CurrentProfile {
  id: string;
  name: string;
  color: "purple" | "yellow";
}

/**
 * Lê o cookie `httpOnly` assinado e confirma no banco se o perfil ainda existe.
 * Não usa `'use cache'` para impedir que dados de um perfil sejam reutilizados
 * após troca de perfil ou encerramento de sessão no navegador.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(rawToken);

  if (!session) {
    return null;
  }

  const db = getDb();
  const [profile] = await db
    .select({
      id: profiles.id,
      name: profiles.name,
      color: profiles.color,
    })
    .from(profiles)
    .where(eq(profiles.id, session.profileId))
    .limit(1);

  if (!profile) {
    return null;
  }

  return profile;
}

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
