import { Suspense } from "react";
import { DuoReadingsView } from "@/components/duo-readings-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getDuoReadingsData } from "@/lib/couple/queries";

async function DuplaContent() {
  // Valida a sessão antes de consultar o banco para que o Next.js 16 não tente pré-renderizar sem cookies.
  const profile = await requireProfile();
  const data = await getDuoReadingsData();

  return (
    <DuoReadingsView
      currentProfileId={profile.id}
      initialReadings={data.readings}
      availableWorks={data.availableWorks}
    />
  );
}

export default function DuplaPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
      }
    >
      <DuplaContent />
    </Suspense>
  );
}
