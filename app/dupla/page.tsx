import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current-profile";

async function DuplaContent() {
  await requireProfile();

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Leitura em Dupla ♡
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          A mesma história, duas perspectivas. Em breve na Fase 6.
        </p>
      </section>
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
        <p className="text-sm leading-relaxed text-ink-muted">
          Aqui vocês poderão escolher um livro ou mangá para ler juntos,
          acompanhar o progresso combinado e trocar comentários sem spoilers.
        </p>
      </div>
    </div>
  );
}

export default function DuplaPage() {
  return (
    <Suspense fallback={null}>
      <DuplaContent />
    </Suspense>
  );
}
