import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current-profile";

async function CasalContent() {
  await requireProfile();

  return (
    <section className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
      <h1 className="font-serif text-2xl font-semibold text-primary">Casal</h1>
    </section>
  );
}

export default function CasalPage() {
  return (
    <Suspense fallback={null}>
      <CasalContent />
    </Suspense>
  );
}
