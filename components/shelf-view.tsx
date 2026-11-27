"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { WorkCover } from "@/components/work-cover";
import {
  calculateProgressPercent,
  formatProgressLabel,
  SHELF_STATUS_LABELS,
  SHELF_STATUSES,
  WORK_TYPE_LABELS,
  WORK_TYPES,
  type ShelfStatus,
  type WorkType,
} from "@/lib/shelf/constants";
import type { ShelfItemSummary } from "@/lib/shelf/queries";

interface ShelfViewProps {
  profileName: string;
  initialItems: ShelfItemSummary[];
}

type TypeFilter = "all" | WorkType;

const TYPE_FILTER_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  ...WORK_TYPES.map((t) => ({ value: t, label: WORK_TYPE_LABELS[t] })),
];

/**
 * Estante principal com abas de status, filtro por tipo, grade de 2 colunas com capas grandes
 * e botão rápido de "+1" direto no card para o que está sendo lido.
 */
export function ShelfView({ profileName, initialItems }: ShelfViewProps) {
  const [items, setItems] = useState<ShelfItemSummary[]>(initialItems);
  const [activeStatus, setActiveStatus] = useState<ShelfStatus>(() => {
    const hasReading = initialItems.some((item) => item.status === "reading");
    if (hasReading || initialItems.length === 0) return "reading";
    return initialItems[0].status;
  });
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const countsByStatus = useMemo(() => {
    const counts: Record<ShelfStatus, number> = {
      reading: 0,
      want: 0,
      done: 0,
      paused: 0,
    };
    for (const item of items) {
      counts[item.status] += 1;
    }
    return counts;
  }, [items]);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (item.status !== activeStatus) return false;
      if (typeFilter !== "all" && item.work.type !== typeFilter) return false;
      return true;
    });
  }, [items, activeStatus, typeFilter]);

  async function handleQuickIncrement(itemId: string) {
    setUpdatingId(itemId);
    setFeedbackError(null);

    try {
      const response = await fetch(`/api/shelf/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progressDelta: 1 }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        item?: ShelfItemSummary;
      };

      if (!response.ok || !data.ok || !data.item) {
        setFeedbackError(data.error ?? "Não foi possível atualizar agora.");
        return;
      }

      const updatedItem = data.item;
      setItems((prev) =>
        prev.map((curr) => (curr.id === itemId ? { ...curr, ...updatedItem } : curr))
      );
    } catch {
      setFeedbackError("Sem conexão para salvar o progresso.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
            Estante de {profileName}
          </p>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Suas leituras
          </h1>
        </div>
        <Link
          href="/adicionar"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-primary px-4 py-2 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
        >
          <span aria-hidden="true">+</span>
          <span>Adicionar</span>
        </Link>
      </section>

      {/* Abas de status na estante */}
      <div
        role="tablist"
        aria-label="Filtrar estante por status"
        className="grid grid-cols-4 gap-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-cozy"
      >
        {SHELF_STATUSES.map((status) => {
          const isSelected = activeStatus === status;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveStatus(status)}
              className={`flex min-h-11 flex-col items-center justify-center rounded-xl px-1 py-1 text-[11px] font-bold transition-colors ${
                isSelected
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <span className="truncate">{SHELF_STATUS_LABELS[status]}</span>
              <span
                className={`text-[10px] ${
                  isSelected ? "text-white/85" : "text-ink-muted/80"
                }`}
              >
                {countsByStatus[status]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filtro horizontal por tipo de obra */}
      <div
        aria-label="Filtrar por tipo"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {TYPE_FILTER_OPTIONS.map((opt) => {
          const isActive = typeFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTypeFilter(opt.value)}
              aria-pressed={isActive}
              className={`min-h-11 shrink-0 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                isActive
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {feedbackError && (
        <div
          role="alert"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {feedbackError}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10 text-center shadow-cozy">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent font-serif text-xl font-bold text-accent-ink">
            &amp;
          </span>
          <h2 className="mt-4 font-serif text-lg font-semibold text-ink">
            Nada em &ldquo;{SHELF_STATUS_LABELS[activeStatus]}&rdquo;
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {items.length === 0
              ? "Adicione seu primeiro livro, e-book, mangá ou manhwa para começar a acompanhar."
              : "Nenhuma obra combina com esta aba e filtro no momento."}
          </p>
          <Link
            href="/adicionar"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
          >
            Adicionar obra
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5">
          {visibleItems.map((item) => {
            const percent = calculateProgressPercent(
              item.currentProgress,
              item.work.total
            );
            const progressText = formatProgressLabel(
              item.currentProgress,
              item.work.total,
              item.work.unit
            );
            const isUpdating = updatingId === item.id;
            const isAtEnd =
              item.work.total !== null &&
              item.currentProgress >= item.work.total;

            return (
              <article
                key={item.id}
                className="flex flex-col rounded-3xl border border-border bg-surface p-2.5 shadow-cozy"
              >
                <Link
                  href={`/item/${item.id}`}
                  className="group flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <WorkCover
                    title={item.work.title}
                    author={item.work.author}
                    type={item.work.type}
                    coverUrl={item.work.coverUrl}
                  />

                  <div className="mt-2.5 flex flex-1 flex-col px-1">
                    <h2 className="line-clamp-2 font-serif text-sm leading-snug font-semibold text-ink group-hover:text-primary">
                      {item.work.title}
                    </h2>
                    {item.work.author && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                        {item.work.author}
                      </p>
                    )}

                    <div className="mt-auto pt-2.5">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-ink-muted">
                        <span className="truncate">{progressText}</span>
                        {percent !== null && (
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                              percent === 100
                                ? "bg-accent text-accent-ink"
                                : "text-primary"
                            }`}
                          >
                            {percent}%
                          </span>
                        )}
                      </div>

                      {percent !== null && (
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-primary-soft">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </Link>

                {item.status === "reading" && !isAtEnd && (
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void handleQuickIncrement(item.id)}
                    className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-primary-soft px-3 py-2 text-xs font-extrabold text-primary transition-transform active:scale-95 disabled:opacity-60"
                  >
                    {isUpdating ? "Salvando..." : "+1 rápido"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
