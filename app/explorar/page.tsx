import { Suspense } from "react";
import { AddWorkHub } from "@/components/add-work-hub";
import { requireProfile } from "@/lib/auth/current-profile";

async function ExplorarContent() {
  await requireProfile();

  return (
    <div className="mx-auto max-w-2xl">
      <AddWorkHub />
    </div>
  );
}

export default function ExplorarPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl border border-border bg-surface p-5 shadow-cozy" />
      }
    >
      <ExplorarContent />
    </Suspense>
  );
}
