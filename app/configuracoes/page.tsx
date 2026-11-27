import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireProfile } from "@/lib/auth/current-profile";

async function ConfiguracoesContent() {
  const profile = await requireProfile();

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Deixe o Story &amp; Books com o jeitinho de vocês.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Seu perfil ativo
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Conectado como <strong className="text-ink">{profile.name}</strong>.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-3xl border border-border bg-surface p-6 shadow-cozy">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Aparência
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Alterne entre biblioteca clara e noturna.
            </p>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}

export default function ConfiguracoesPage() {
  return (
    <Suspense fallback={null}>
      <ConfiguracoesContent />
    </Suspense>
  );
}
