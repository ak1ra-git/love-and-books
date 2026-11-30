"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WorkCover } from "@/components/work-cover";
import type { GoalsPageData } from "@/lib/goals/analytics";
import { getOfflineWriteError } from "@/lib/network";
import { WORK_TYPE_LABELS, WORK_TYPES } from "@/lib/shelf/constants";

interface GoalsViewProps {
  profileName: string;
  data: GoalsPageData;
}

/**
 * Tela de Metas, Sequência, Conquistas e "Seu ano de leitura" (`/metas`).
 */
export function GoalsView({ profileName, data }: GoalsViewProps) {
  const router = useRouter();
  const [targetInput, setTargetInput] = useState(String(data.goal.target));
  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [goalFeedback, setGoalFeedback] = useState<string | null>(null);

  const goalPercent =
    data.goal.target > 0
      ? Math.min(
          100,
          Math.round((data.goal.completedInCurrentYear / data.goal.target) * 100)
        )
      : 0;
  const goalHit = data.goal.completedInCurrentYear >= data.goal.target;

  const { yearReview } = data;
  const maxBarScore = Math.max(
    1,
    ...yearReview.monthlyBars.map((b) => b.totalScore)
  );
  const yearHasAnyActivity =
    yearReview.completedTotal > 0 ||
    yearReview.pagesRead > 0 ||
    yearReview.chaptersRead > 0 ||
    yearReview.volumesRead > 0;

  async function handleSaveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setGoalFeedback(offlineError);
      return;
    }
    const parsed = Number(targetInput);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 999) {
      setGoalFeedback("Informe um número inteiro entre 1 e 999.");
      return;
    }

    setIsSavingGoal(true);
    setGoalFeedback(null);

    try {
      const response = await fetch("/api/goals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: data.currentYear, target: parsed }),
      });

      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setGoalFeedback(result.error ?? "Não foi possível salvar a meta.");
        return;
      }

      setGoalFeedback("Meta anual atualizada!");
      router.refresh();
    } catch {
      setGoalFeedback("Sem conexão para atualizar a meta.");
    } finally {
      setIsSavingGoal(false);
    }
  }

  function handleChangeReviewFilter(
    nextYear: number,
    nextScope: "mine" | "couple"
  ) {
    const params = new URLSearchParams({
      ano: String(nextYear),
      escopo: nextScope,
    });
    router.push(`/metas?${params.toString()}`);
  }

  return (
    <div className="animate-cozy-in flex flex-col gap-6">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Metas &amp; Conquistas
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Pequenos avanços diários que constroem a sua biblioteca, {profileName}.
        </p>
      </section>

      {/* B1 + B2: Meta anual + Sequência de leitura */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div
          className={`rounded-3xl border bg-surface p-5 shadow-cozy ${
            goalHit ? "border-accent" : "border-border"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Meta de {data.currentYear}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Obras concluídas neste ano
              </p>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold ${
                goalHit
                  ? "bg-accent text-accent-ink"
                  : "bg-primary-soft text-primary"
              }`}
            >
              {goalHit ? `★ ${goalPercent}% · Meta batida!` : `${goalPercent}%`}
            </span>
          </div>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-semibold text-primary">
              {data.goal.completedInCurrentYear}
            </span>
            <span className="text-sm font-bold text-ink-muted">
              de {data.goal.target} obras
            </span>
          </div>

          <div className="mt-3 h-3.5 w-full overflow-hidden rounded-full bg-bg">
            <div
              className={`animate-cozy-bar-x h-full rounded-full transition-[width] duration-700 ease-out ${
                goalHit ? "bg-accent" : "bg-primary"
              }`}
              style={{ width: `${goalPercent}%` }}
            />
          </div>

          <div className="mt-3 rounded-2xl bg-bg/70 px-3.5 py-2.5 text-xs font-semibold text-ink-muted">
            {goalHit ? (
              <span className="font-extrabold text-ink">
                Parabéns! Você atingiu sua meta anual de {data.currentYear}.
              </span>
            ) : (
              <span>
                Ritmo necessário: faltam{" "}
                <strong className="text-ink">
                  {data.goal.remainingItems}{" "}
                  {data.goal.remainingItems === 1 ? "obra" : "obras"}
                </strong>{" "}
                nos próximos {data.goal.remainingMonths}{" "}
                {data.goal.remainingMonths === 1 ? "mês" : "meses"} (~
                <strong className="text-primary">
                  {data.goal.itemsPerMonthNeeded}/mês
                </strong>
                ).
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => void handleSaveGoal(e)}
            className="mt-4 flex flex-wrap items-end gap-2"
          >
            <div className="flex flex-1 flex-col gap-1">
              <label
                htmlFor="annual-goal-input"
                className="text-[11px] font-bold tracking-wide text-ink-muted uppercase"
              >
                Alterar meta anual (1 a 999)
              </label>
              <input
                id="annual-goal-input"
                type="number"
                min={1}
                max={999}
                inputMode="numeric"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-bold text-ink focus:border-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSavingGoal}
              className="min-h-11 rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
            >
              {isSavingGoal ? "Salvando..." : "Atualizar meta"}
            </button>
          </form>

          {goalFeedback && (
            <p className="mt-2 text-xs font-bold text-primary">
              {goalFeedback}
            </p>
          )}
        </div>

        {/* B2: Sequência de leitura */}
        <div className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div>
            <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-ink">
              Sequência de leitura
            </span>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-serif text-5xl font-semibold text-primary">
                {data.streak.currentStreak}
              </span>
              <span className="text-sm font-bold text-ink-muted">
                {data.streak.currentStreak === 1 ? "dia seguido" : "dias seguidos"}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              Conta dias consecutivos com avanço positivo no fuso de São Paulo.
              Se você leu ontem e ainda não leu hoje, sua sequência continua viva.
            </p>
          </div>

          <div className="mt-5 rounded-2xl bg-bg p-4">
            <p className="text-[11px] font-bold tracking-wide text-ink-muted uppercase">
              Seu recorde pessoal
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {data.streak.longestStreak}{" "}
              <span className="text-sm font-bold text-ink-muted">
                {data.streak.longestStreak === 1 ? "dia" : "dias"}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* B3: Conquistas dinâmicas */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Conquistas
            </h2>
            <p className="text-xs text-ink-muted">
              {data.achievements.filter((a) => a.unlocked).length} de{" "}
              {data.achievements.length} desbloqueadas
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.achievements.map((item, idx) => (
            <div
              key={item.id}
              style={{ animationDelay: `${idx * 40}ms` }}
              className={`animate-cozy-in flex items-start gap-3 rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 ${
                item.unlocked
                  ? "border-accent bg-accent/15 shadow-xs"
                  : "border-border bg-bg/50 opacity-75"
              }`}
            >
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg ${
                  item.unlocked
                    ? "bg-accent text-accent-ink"
                    : "bg-surface text-ink-muted"
                }`}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <strong className="truncate text-sm font-extrabold text-ink">
                    {item.title}
                  </strong>
                  {item.unlocked ? (
                    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-accent-ink">
                      ✦ Feito
                    </span>
                  ) : (
                    <span className="shrink-0 text-[11px] font-bold text-ink-muted">
                      {item.progressCurrent}/{item.progressTarget}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* B4: Seu ano de leitura */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              {yearReview.scope === "couple"
                ? `Nosso ano de leitura · ${yearReview.year}`
                : `Seu ano de leitura · ${yearReview.year}`}
            </h2>
            <p className="text-xs text-ink-muted">
              Resumo de obras concluídas, páginas, capítulos e favoritos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-2xl border border-border bg-bg p-1">
              <button
                type="button"
                onClick={() =>
                  handleChangeReviewFilter(data.selectedYear, "mine")
                }
                className={`min-h-9 rounded-xl px-3 text-xs font-extrabold ${
                  yearReview.scope === "mine"
                    ? "bg-primary text-white"
                    : "text-ink-muted"
                }`}
              >
                Meu ano
              </button>
              <button
                type="button"
                onClick={() =>
                  handleChangeReviewFilter(data.selectedYear, "couple")
                }
                className={`min-h-9 rounded-xl px-3 text-xs font-extrabold ${
                  yearReview.scope === "couple"
                    ? "bg-primary text-white"
                    : "text-ink-muted"
                }`}
              >
                Nosso ano
              </button>
            </div>

            <select
              aria-label="Selecionar ano do resumo"
              value={data.selectedYear}
              onChange={(e) =>
                handleChangeReviewFilter(
                  Number(e.target.value),
                  yearReview.scope
                )
              }
              className="min-h-11 rounded-2xl border border-border bg-bg px-3 text-xs font-extrabold text-ink focus:border-primary focus:outline-none"
            >
              {data.availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!yearHasAnyActivity ? (
          <div className="mt-6 rounded-2xl bg-bg/70 px-6 py-10 text-center">
            <p className="font-serif text-lg font-semibold text-ink">
              Ainda não há leituras registradas em {yearReview.year}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Avance suas páginas ou capítulos na estante para preencher os
              gráficos do ano.
            </p>
            <Link
              href="/estante"
              className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy"
            >
              Ir para a estante
            </Link>
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-5">
            {/* Totais do ano */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="rounded-2xl bg-bg p-4">
                <p className="text-[11px] font-bold text-ink-muted uppercase">
                  Concluídos
                </p>
                <p className="mt-1 font-serif text-3xl font-semibold text-primary">
                  {yearReview.completedTotal}
                </p>
              </div>
              <div className="rounded-2xl bg-bg p-4">
                <p className="text-[11px] font-bold text-ink-muted uppercase">
                  Páginas lidas
                </p>
                <p className="mt-1 font-serif text-3xl font-semibold text-ink">
                  {yearReview.pagesRead}
                </p>
              </div>
              <div className="rounded-2xl bg-bg p-4">
                <p className="text-[11px] font-bold text-ink-muted uppercase">
                  Capítulos lidos
                </p>
                <p className="mt-1 font-serif text-3xl font-semibold text-ink">
                  {yearReview.chaptersRead}
                </p>
              </div>
              <div className="rounded-2xl bg-bg p-4">
                <p className="text-[11px] font-bold text-ink-muted uppercase">
                  Mês mais ativo
                </p>
                <p className="mt-1 font-serif text-xl font-semibold text-ink">
                  {yearReview.mostActiveMonth ?? "—"}
                </p>
              </div>
            </div>

            {/* Concluídos por tipo */}
            <div className="flex flex-wrap gap-2">
              {WORK_TYPES.map((type) => (
                <span
                  key={type}
                  className="rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary"
                >
                  {WORK_TYPE_LABELS[type]}: {yearReview.completedByType[type]}
                </span>
              ))}
            </div>

            {/* Gráfico de barras por mês (CSS puro) */}
            <div className="rounded-2xl border border-border/80 bg-bg/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-extrabold tracking-wide text-ink-muted uppercase">
                  Atividade mês a mês
                </p>
                <p className="text-[11px] text-ink-muted">
                  Avanços e conclusões
                </p>
              </div>

              <div className="grid h-40 grid-cols-12 items-end gap-1.5 sm:gap-2">
                {yearReview.monthlyBars.map((bar, idx) => {
                  const heightPercent =
                    bar.totalScore > 0
                      ? Math.max(12, Math.round((bar.totalScore / maxBarScore) * 100))
                      : 4;
                  const isTop =
                    bar.totalScore > 0 && bar.totalScore === maxBarScore;

                  return (
                    <div
                      key={bar.month}
                      className="flex h-full flex-col items-center justify-end gap-1.5"
                      title={`${bar.label}: ${bar.completed} concluídas, ${bar.advances} avanços`}
                    >
                      <div className="flex w-full flex-1 items-end justify-center">
                        <div
                          className={`animate-cozy-bar-y w-full max-w-[26px] rounded-t-lg transition-all ${
                            bar.totalScore === 0
                              ? "bg-border/60"
                              : isTop
                                ? "bg-accent"
                                : "bg-primary"
                          }`}
                          style={{
                            height: `${heightPercent}%`,
                            animationDelay: `${idx * 35}ms`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-ink-muted">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Destaques: maior nota + frase favorita aleatória */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {yearReview.topRatedWork && (
                <div className="rounded-2xl border border-border bg-bg/60 p-4">
                  <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-extrabold text-accent-ink uppercase">
                    ★ Maior avaliação ({yearReview.topRatedWork.rating}/5)
                  </span>
                  <p className="mt-2 font-serif text-lg font-semibold text-ink">
                    {yearReview.topRatedWork.title}
                  </p>
                  {yearReview.topRatedWork.author && (
                    <p className="text-xs text-ink-muted">
                      {yearReview.topRatedWork.author}
                    </p>
                  )}
                </div>
              )}

              {yearReview.randomFavoriteQuote && (
                <div className="rounded-2xl border border-border bg-bg/60 p-4">
                  <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-extrabold text-accent-ink uppercase">
                    ✦ Frase favorita em destaque
                  </span>
                  <blockquote className="mt-2 font-serif text-base leading-relaxed text-ink">
                    &ldquo;{yearReview.randomFavoriteQuote.text}&rdquo;
                  </blockquote>
                  <p className="mt-1 text-xs font-bold text-ink-muted">
                    {yearReview.randomFavoriteQuote.workTitle}
                    {yearReview.randomFavoriteQuote.location
                      ? ` · ${yearReview.randomFavoriteQuote.location}`
                      : ""}
                  </p>
                </div>
              )}
            </div>

            {/* Favoritas do ano */}
            {yearReview.favoritesOfYear.length > 0 && (
              <div>
                <h3 className="mb-3 font-serif text-lg font-semibold text-ink">
                  Favoritas de {yearReview.year}
                </h3>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                  {yearReview.favoritesOfYear.map((fav) => (
                    <div key={fav.shelfItemId} className="flex flex-col">
                      <WorkCover
                        title={fav.title}
                        author={null}
                        type={fav.type}
                        coverUrl={fav.coverUrl}
                      />
                      <span className="mt-1.5 truncate text-xs font-bold text-ink">
                        {fav.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
