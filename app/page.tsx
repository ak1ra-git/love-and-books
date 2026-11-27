import { Suspense } from "react";
import { DashboardView } from "@/components/dashboard-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getDashboardData } from "@/lib/shelf/queries";

async function DashboardContent() {
  const profile = await requireProfile();
  const data = await getDashboardData(profile.id);

  return <DashboardView profileName={profile.name} data={data} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <div className="h-36 animate-pulse rounded-3xl border border-border bg-surface shadow-cozy" />
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
