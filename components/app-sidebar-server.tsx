import { connection } from "next/server";
import { AppSidebar } from "@/components/app-sidebar";
import { getAllCoupleProfiles } from "@/lib/auth/current-profile";

/**
 * Wrapper servidor para alimentar a barra lateral com os nomes atuais dos perfis no Postgres.
 */
export async function AppSidebarServer() {
  await connection();
  let names: string[] = [];

  try {
    const profiles = await getAllCoupleProfiles();
    names = profiles.map((p) => p.name);
  } catch {
    names = [];
  }

  return <AppSidebar coupleNames={names} />;
}
