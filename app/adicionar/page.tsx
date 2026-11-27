import { Suspense } from "react";
import { AddWorkHub } from "@/components/add-work-hub";
import { requireProfile } from "@/lib/auth/current-profile";

async function AdicionarContent() {
  await requireProfile();

  return <AddWorkHub />;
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
