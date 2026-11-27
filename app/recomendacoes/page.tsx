import { Suspense } from "react";
import { RecommendationsView } from "@/components/recommendations-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getRecommendationsData } from "@/lib/couple/queries";

async function RecomendacoesContent() {
  const profile = await requireProfile();
  const data = await getRecommendationsData(profile.id);

  return (
    <RecommendationsView
      partnerName={data.partnerName}
      initialReceived={data.received}
      initialSent={data.sent}
      myWorks={data.myWorks}
    />
  );
}

export default function RecomendacoesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
      }
    >
      <RecomendacoesContent />
    </Suspense>
  );
}
