import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current-profile";

async function MetasContent() {
  await requireProfile();

  return (
    <section className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
      <h1 className="font-serif text-2xl font-semibold text-primary">Metas</h1>
    </section>
  );
}

export default function MetasPage() {
  return (
    <Suspense fallback={null}>
      <MetasContent />
    </Suspense>
  );
}
