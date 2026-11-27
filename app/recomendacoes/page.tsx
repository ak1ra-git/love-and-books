import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current-profile";

async function RecomendacoesContent() {
  await requireProfile();

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Recomendações ✧
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Obras que um gostaria de indicar para o outro. Em breve na Fase 6.
        </p>
      </section>
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
        <p className="text-sm leading-relaxed text-ink-muted">
          Indique livros, e-books, mangás e manhwas com um recadinho especial e
          aceite sugestões direto para a sua estante.
        </p>
      </div>
    </div>
  );
}

export default function RecomendacoesPage() {
  return (
    <Suspense fallback={null}>
      <RecomendacoesContent />
    </Suspense>
  );
}
