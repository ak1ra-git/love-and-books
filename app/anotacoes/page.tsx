import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current-profile";

async function AnotacoesContent() {
  await requireProfile();

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Anotações
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Frases favoritas, páginas marcadas e reflexões. Em breve na Fase 5.
        </p>
      </section>
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
        <p className="text-sm leading-relaxed text-ink-muted">
          Seu caderno de citações e impressões de leitura ficará reunido aqui.
        </p>
      </div>
    </div>
  );
}

export default function AnotacoesPage() {
  return (
    <Suspense fallback={null}>
      <AnotacoesContent />
    </Suspense>
  );
}
