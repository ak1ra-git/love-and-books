import { Suspense } from "react";
import { SettingsView } from "@/components/settings-view";
import {
  getAllCoupleProfiles,
  requireProfile,
} from "@/lib/auth/current-profile";

async function ConfiguracoesContent() {
  const activeProfile = await requireProfile();
  const allProfiles = await getAllCoupleProfiles();

  return (
    <SettingsView activeProfile={activeProfile} allProfiles={allProfiles} />
  );
}

export default function ConfiguracoesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
      }
    >
      <ConfiguracoesContent />
    </Suspense>
  );
}
