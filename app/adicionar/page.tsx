import { Suspense } from "react";
import { ManualAddForm } from "@/components/manual-add-form";
import { requireProfile } from "@/lib/auth/current-profile";

async function AdicionarContent() {
  await requireProfile();

  return <ManualAddForm />;
}

export default function AdicionarPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-3xl border border-border bg-surface p-5 shadow-cozy" />
      }
    >
      <AdicionarContent />
    </Suspense>
  );
}
