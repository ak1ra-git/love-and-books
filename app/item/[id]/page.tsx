import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShelfItemDetailView } from "@/components/shelf-item-detail";
import { requireProfile } from "@/lib/auth/current-profile";
import { getShelfItemDetailForProfile } from "@/lib/shelf/queries";

async function ItemDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [profile, { id }] = await Promise.all([requireProfile(), params]);
  const item = await getShelfItemDetailForProfile(id, profile.id);

  if (!item) {
    notFound();
  }

  return <ShelfItemDetailView initialItem={item} />;
}

interface ItemDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function ItemDetailPage({ params }: ItemDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-3xl border border-border bg-surface p-5 shadow-cozy" />
      }
    >
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
