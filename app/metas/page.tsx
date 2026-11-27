import { Suspense } from "react";
import { GoalsView } from "@/components/goals-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getGoalsPageData } from "@/lib/goals/analytics";

interface MetasPageProps {
  searchParams: Promise<{ ano?: string; escopo?: string }>;
}

async function MetasContent({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string; escopo?: string }>;
}) {
  const [profile, params] = await Promise.all([
    requireProfile(),
    searchParams,
  ]);

  const parsedYear = params.ano ? Number(params.ano) : undefined;
  const requestedYear =
    parsedYear && Number.isInteger(parsedYear) ? parsedYear : undefined;
  const requestedScope = params.escopo === "couple" ? "couple" : "mine";

  const data = await getGoalsPageData(
    profile.id,
    requestedYear,
    requestedScope
  );

  return <GoalsView profileName={profile.name} data={data} />;
}

export default function MetasPage({ searchParams }: MetasPageProps) {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
      }
    >
      <MetasContent searchParams={searchParams} />
    </Suspense>
  );
}
