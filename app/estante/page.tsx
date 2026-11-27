import { Suspense } from "react";
import { ShelfView } from "@/components/shelf-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getShelfItemsForProfile } from "@/lib/shelf/queries";

interface EstantePageProps {
  searchParams: Promise<{ q?: string }>;
}

async function EstanteContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [profile, params] = await Promise.all([
    requireProfile(),
    searchParams,
  ]);
  const items = await getShelfItemsForProfile(profile.id);
  const query = typeof params.q === "string" ? params.q : "";

  return (
    <ShelfView
      profileName={profile.name}
      initialItems={items}
      initialQuery={query}
    />
  );
}

export default function EstantePage({ searchParams }: EstantePageProps) {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          <div className="aspect-[2/3] animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="aspect-[2/3] animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      }
    >
      <EstanteContent searchParams={searchParams} />
    </Suspense>
  );
}
