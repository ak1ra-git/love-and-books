import { Suspense } from "react";
import { NotesNotebookView } from "@/components/notes-notebook-view";
import { requireProfile } from "@/lib/auth/current-profile";
import {
  getQuotesNotebookForProfile,
  getShelfItemsForProfile,
} from "@/lib/shelf/queries";

async function AnotacoesContent() {
  const profile = await requireProfile();
  const [shelfItems, quotes] = await Promise.all([
    getShelfItemsForProfile(profile.id),
    getQuotesNotebookForProfile(profile.id),
  ]);

  return (
    <NotesNotebookView shelfItems={shelfItems} initialQuotes={quotes} />
  );
}

export default function AnotacoesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
      }
    >
      <AnotacoesContent />
    </Suspense>
  );
}
