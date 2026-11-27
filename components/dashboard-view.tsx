import Link from "next/link";
import { WorkCover } from "@/components/work-cover";
import {
  calculateProgressPercent,
  formatProgressLabel,
  SHELF_STATUS_LABELS,
} from "@/lib/shelf/constants";
import type { DashboardData } from "@/lib/shelf/queries";

interface DashboardViewProps {
  profileName: string;
  data: DashboardData;
}

/**
 * Página inicial (Dashboard) inspirada no protótipo Story & Books,
 * alimentada exclusivamente por dados reais do PostgreSQL.
 */
export function DashboardView({ profileName, data }: DashboardViewProps) {
  const goalPercent =
    data.goal.target > 0
      ? Math.min(100, Math.round((data.goal.doneCount / data.goal.target) * 100))
      : 0;

  const previewItems = data.items.slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      {/* Saudação editorial */}
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Olá, {profileName}! ♡
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Que tal descobrir ou avançar uma história hoje?
        </p>

        {/* Banner acolhedor com citação do Story & Books */}
        <div className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#35234B] to-[#7951A2] p-6 text-white shadow-cozy">
          <p className="text-xs font-extrabold tracking-widest text-white/75 uppercase">
            Story &amp; Books
          </p>
          <h2 className="mt-1.5 font-serif text-2xl font-semibold md:text-3xl">
            Nossa estante, nossas histórias.
          </h2>
          <p className="mt-1.5 max-w-xl text-sm text-white/85">
            &ldquo;Cada livro conta uma história. Juntos, construímos a
            nossa.&rdquo;
          </p>
        </div>
      </section>

      {/* Cards de resumo da estante */}
      <section
        aria-label="Resumo da biblioteca"
        className="grid grid-cols-2 gap-3.5 md:grid-cols-4"
      >
        {[
          { label: "Na estante", value: data.stats.total, accent: false },
          { label: "Lendo agora", value: data.stats.reading, accent: false },
          { label: "Concluídos", value: data.stats.done, accent: true },
          { label: "Quero ler", value: data.stats.want, accent: false },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-border bg-surface p-4 shadow-cozy"
          >
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                stat.accent
                  ? "bg-accent text-accent-ink"
                  : "bg-primary-soft text-primary"
              }`}
            >
              {stat.label}
            </span>
            <p className="mt-2 font-serif text-3xl font-semibold text-ink">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Meta anual + Painel Modo Casal */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Meta de leitura anual
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Seu desafio literário de {data.goal.year}
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-ink">
              ✦ {goalPercent}%
            </span>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span className="text-ink">
                {data.goal.doneCount} de {data.goal.target} concluídos
              </span>
              <Link
                href="/metas"
                className="text-primary hover:underline"
              >
                Ajustar meta →
              </Link>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${goalPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                ♡ Modo Casal
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Acompanhem as leituras um do outro.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {data.partners.map((partner) => (
              <div key={partner.profileId} className="flex items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                    partner.color === "yellow"
                      ? "bg-accent text-accent-ink"
                      : "bg-primary text-white"
                  }`}
                >
                  {partner.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="truncate text-sm font-extrabold text-ink">
                      {partner.name}
                    </strong>
                    {partner.currentPercent !== null && (
                      <span className="text-xs font-extrabold text-primary">
                        {partner.currentPercent}%
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-ink-muted">
                    {partner.currentTitle
                      ? `${partner.currentTitle} · ${partner.currentProgressText}`
                      : "Nenhuma leitura em andamento"}
                  </p>
                  {partner.currentPercent !== null && (
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-primary-soft">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${partner.currentPercent}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Link
            href="/casal"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-primary-soft px-4 text-xs font-extrabold text-primary transition-colors hover:bg-primary hover:text-white"
          >
            Ver nosso espaço →
          </Link>
        </div>
      </section>

      {/* Prévia Minha Estante */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Minha Estante
          </h2>
          <Link
            href="/estante"
            className="inline-flex min-h-10 items-center rounded-2xl bg-primary-soft px-3.5 text-xs font-extrabold text-primary"
          >
            Ver todos →
          </Link>
        </div>

        {previewItems.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10 text-center shadow-cozy">
            <p className="font-serif text-lg font-semibold text-ink">
              Comece sua biblioteca particular
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Adicione um livro, e-book, mangá ou manhwa pelo título ou
              manualmente.
            </p>
            <Link
              href="/explorar"
              className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-cozy"
            >
              + Adicionar primeira obra
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {previewItems.map((item) => {
              const percent = calculateProgressPercent(
                item.currentProgress,
                item.work.total
              );
              const progressText = formatProgressLabel(
                item.currentProgress,
                item.work.total,
                item.work.unit
              );

              return (
                <Link
                  key={item.id}
                  href={`/item/${item.id}`}
                  className="group flex flex-col rounded-2xl border border-border bg-surface p-2.5 shadow-cozy transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <WorkCover
                    title={item.work.title}
                    author={item.work.author}
                    type={item.work.type}
                    coverUrl={item.work.coverUrl}
                  />
                  <strong className="mt-2.5 truncate px-1 font-serif text-sm font-semibold text-ink group-hover:text-primary">
                    {item.work.title}
                  </strong>
                  <div className="mt-1 flex items-center justify-between px-1 text-[11px] font-bold text-ink-muted">
                    <span>{SHELF_STATUS_LABELS[item.status]}</span>
                    <span>{percent !== null ? `${percent}%` : progressText}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recomendações + Leitura em Dupla */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-ink">
              ✧ Recomendações para nós
            </h2>
            <Link
              href="/recomendacoes"
              className="text-xs font-extrabold text-primary hover:underline"
            >
              Abrir →
            </Link>
          </div>

          {data.recommendations.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              Nenhuma recomendação pendente agora. Que tal indicar um título
              especial?
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {data.recommendations.map((rec) => (
                <li
                  key={rec.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {rec.workTitle}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      Indicado por {rec.fromName}
                      {rec.workAuthor ? ` · ${rec.workAuthor}` : ""}
                    </p>
                  </div>
                  <Link
                    href="/recomendacoes"
                    className="inline-flex min-h-9 shrink-0 items-center rounded-xl bg-primary-soft px-3 text-xs font-extrabold text-primary"
                  >
                    Ver
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              ♡ Leitura em dupla
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Uma história, duas perspectivas.
            </p>

            {data.activeDuo ? (
              <div className="mt-4">
                <p className="font-serif text-lg font-semibold text-ink">
                  {data.activeDuo.title}
                </p>
                {data.activeDuo.author && (
                  <p className="text-xs text-ink-muted">
                    {data.activeDuo.author}
                  </p>
                )}
                {data.activeDuo.combinedPercent !== null && (
                  <div className="mt-3">
                    <div className="mb-1 text-xs font-bold text-primary">
                      {data.activeDuo.combinedPercent}% de progresso compartilhado
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-primary-soft">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${data.activeDuo.combinedPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink-muted">
                Vocês ainda não iniciaram uma leitura conjunta. Escolham um
                livro para ler juntos!
              </p>
            )}
          </div>

          <Link
            href="/dupla"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-4 text-xs font-extrabold text-white shadow-cozy"
          >
            {data.activeDuo ? "Continuar leitura em dupla" : "Iniciar leitura em dupla"}
          </Link>
        </div>
      </section>
    </div>
  );
}
