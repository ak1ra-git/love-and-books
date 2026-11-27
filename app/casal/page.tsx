import { Suspense } from "react";
import { CoupleSpaceView } from "@/components/couple-space-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getCoupleOverview } from "@/lib/couple/queries";

async function CasalContent() {
  const profile = await requireProfile();
  const data = await getCoupleOverview(profile.id);

  return <CoupleSpaceView data={data} />;
}

export default function CasalPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
      }
    >
      <CasalContent />
    </Suspense>
  );
}
