import { LogoutButton } from "@/components/logout-button";
import {
  getCurrentProfile,
  type CurrentProfile,
} from "@/lib/auth/current-profile";

/**
 * Componente servidor que lê o perfil autenticado para exibição no cabeçalho.
 */
export async function ProfileBadge() {
  let profile: CurrentProfile | null = null;

  try {
    profile = await getCurrentProfile();
  } catch {
    return null;
  }

  if (!profile) {
    return null;
  }

  return (
    <LogoutButton profileName={profile.name} profileColor={profile.color} />
  );
}
