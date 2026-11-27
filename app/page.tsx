import { Suspense } from "react";
import { ShelfView } from "@/components/shelf-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getShelfItemsForProfile } from "@/lib/shelf/queries";

async function EstanteContent() {
  const profile = await requireProfile();
  const items = await getShelfItemsForProfile(profile.id);

  return <ShelfView profileName={profile.name} initialItems={items} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-2 gap-3.5">
          <div className="aspect-[2/3] animate-pulse rounded-3xl border border-border bg-surface shadow-cozy" />
          <div className="aspect-[2/3] animate-pulse rounded-3xl border border-border bg-surface shadow-cozy" />
        </div>
      }
    >
      <EstanteContent />
    </Suspense>
  );
}
