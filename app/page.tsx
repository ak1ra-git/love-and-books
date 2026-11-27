import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { HealthCheckCard } from "@/components/health-check-card";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireProfile } from "@/lib/auth/current-profile";

async function AuthenticatedHome() {
  const profile = await requireProfile();

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <div className="flex items-center justify-between gap-3">
          <BrandLogo size="lg" />
          <ThemeToggle />
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Olá, <strong className="font-bold text-ink">{profile.name}</strong>!
          Sua sessão está protegida pelo PIN do casal e lembrada neste
          aparelho.
        </p>

        {/* Prévia visual do destaque dado às capas grandes no Design System */}
        <div className="mt-5 grid grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-2">
            <div className="relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-2xl bg-primary-soft p-3.5 shadow-cozy">
              <span className="self-start rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-extrabold text-accent-ink">
                Livro
              </span>
              <div>
                <p className="font-serif text-base leading-snug font-semibold text-primary">
                  Capas grandes em destaque
                </p>
                <p className="mt-1 text-xs font-semibold text-ink-muted">
                  Perfil Roxo
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-bg p-3.5 shadow-cozy">
              <span className="self-start rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-extrabold text-accent-ink">
                Mangá
              </span>
              <div>
                <p className="font-serif text-base leading-snug font-semibold text-ink">
                  Cantos suaves &amp; tema duplo
                </p>
                <p className="mt-1 text-xs font-semibold text-ink-muted">
                  Perfil Amarelo
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <HealthCheckCard />
    </div>
  );
}

/**
 * Home protegida por sessão (Fase 1): exibe saudação do perfil ativo e validação do banco.
 */
export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-72 animate-pulse rounded-3xl border border-border bg-surface p-5 shadow-cozy" />
      }
    >
      <AuthenticatedHome />
    </Suspense>
  );
}
