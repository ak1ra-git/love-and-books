"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { WorkCover } from "@/components/work-cover";
import { getOfflineWriteError } from "@/lib/network";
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
  initialQuery?: string;
}

type StatusTab = "all" | ShelfStatus;
type TypeFilter = "all" | WorkType;
type ViewMode = "grid" | "list";

const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: "all", label: "Todos" },
  ...SHELF_STATUSES.map((s) => ({ value: s, label: SHELF_STATUS_LABELS[s] })),
];

const TYPE_FILTER_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Todos os tipos" },
  ...WORK_TYPES.map((t) => ({ value: t, label: WORK_TYPE_LABELS[t] })),
];

/**
 * Estante principal responsiva com abas de status, filtro por tipo,
 * busca instantânea, alternância Grade/Lista e botão rápido "+1".
 */
export function ShelfView({
  profileName,
  initialItems,
  initialQuery = "",
}: ShelfViewProps) {
  const [items, setItems] = useState<ShelfItemSummary[]>(initialItems);
  const [activeStatus, setActiveStatus] = useState<StatusTab>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const countsByStatus = useMemo(() => {
    const counts: Record<StatusTab, number> = {
      all: items.length,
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
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeStatus !== "all" && item.status !== activeStatus) return false;
      if (typeFilter !== "all" && item.work.type !== typeFilter) return false;
      if (q) {
        const haystack = `${item.work.title} ${item.work.author ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, activeStatus, typeFilter, searchQuery]);

  async function handleQuickIncrement(itemId: string) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setFeedbackError(offlineError);
      return;
    }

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
        prev.map((curr) =>
          curr.id === itemId ? { ...curr, ...updatedItem } : curr
        )
      );
    } catch {
      setFeedbackError("Sem conexão para salvar o progresso.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="animate-cozy-in flex flex-col gap-5">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
            Biblioteca de {profileName}
          </p>
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Minha Estante
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Todas as histórias que fazem parte da sua coleção.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Alternar visualização"
            className="inline-flex rounded-2xl border border-border bg-surface p-1 shadow-cozy"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={`min-h-11 rounded-xl px-3.5 text-xs font-extrabold transition-colors ${
                viewMode === "grid"
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Grade
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={`min-h-11 rounded-xl px-3.5 text-xs font-extrabold transition-colors ${
                viewMode === "list"
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Lista
            </button>
          </div>

          <Link
            href="/explorar"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-primary px-4 py-2 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
          >
            <span aria-hidden="true">+</span>
            <span>Adicionar</span>
          </Link>
        </div>
      </section>

      {/* Abas de status */}
      <div
        role="tablist"
        aria-label="Filtrar estante por status"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {STATUS_TABS.map((tab) => {
          const isSelected = activeStatus === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveStatus(tab.value)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-extrabold transition-colors ${
                isSelected
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  isSelected ? "bg-white/20 text-white" : "bg-bg text-ink-muted"
                }`}
              >
                {countsByStatus[tab.value]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filtro por tipo + busca local rápida */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TYPE_FILTER_OPTIONS.map((opt) => {
            const isActive = typeFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                aria-pressed={isActive}
                className={`min-h-10 shrink-0 rounded-2xl border px-3.5 py-1.5 text-xs font-bold transition-colors ${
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

        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="min-h-10 rounded-2xl bg-primary-soft px-3 text-xs font-bold text-primary"
          >
            Limpar busca: &ldquo;{searchQuery}&rdquo; ×
          </button>
        )}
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
        <div className="animate-cozy-pop flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-12 text-center shadow-cozy">
          <span className="animate-cozy-float inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent font-serif text-xl font-bold text-accent-ink">
            ♡
          </span>
          <h2 className="mt-4 font-serif text-xl font-semibold text-ink">
            Sua estante está esperando uma nova história
          </h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">
            {items.length === 0
              ? "Explore o catálogo ou cadastre manualmente seu primeiro livro, e-book, mangá ou manhwa."
              : "Nenhuma obra corresponde aos filtros selecionados agora."}
          </p>
          <Link
            href="/explorar"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
          >
            Explorar títulos
          </Link>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visibleItems.map((item, idx) => {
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
                style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
                className="animate-cozy-in flex flex-col rounded-2xl border border-border bg-surface p-2.5 shadow-cozy transition-all duration-200 hover:-translate-y-1 hover:border-primary/40"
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
                    <div className="flex items-start justify-between gap-1">
                      <h2 className="line-clamp-2 font-serif text-sm leading-snug font-semibold text-ink group-hover:text-primary">
                        {item.work.title}
                      </h2>
                      {(item.isFavorite || item.rating !== null) && (
                        <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-accent-ink">
                          ★{item.rating ?? ""}
                        </span>
                      )}
                    </div>
                    {item.work.author && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                        {item.work.author}
                      </p>
                    )}

                    <div className="mt-auto pt-2.5">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            item.status === "done"
                              ? "bg-accent text-accent-ink"
                              : "bg-primary-soft text-primary"
                          }`}
                        >
                          {SHELF_STATUS_LABELS[item.status]}
                        </span>
                        <span className="truncate text-ink-muted">
                          {percent !== null ? `${percent}%` : progressText}
                        </span>
                      </div>

                      {percent !== null && item.status === "reading" && (
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-primary-soft">
                          <div
                            className="animate-cozy-bar-x h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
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
                    className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary-soft px-3 py-1.5 text-xs font-extrabold text-primary transition-transform active:scale-95 disabled:opacity-60"
                  >
                    {isUpdating ? "Salvando..." : "+1 rápido"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleItems.map((item, idx) => {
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
              <li
                key={item.id}
                style={{ animationDelay: `${Math.min(idx, 10) * 30}ms` }}
                className="animate-cozy-in group flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-3 shadow-cozy transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40"
              >
                <Link href={`/item/${item.id}`} className="w-16 shrink-0">
                  <WorkCover
                    title={item.work.title}
                    author={item.work.author}
                    type={item.work.type}
                    coverUrl={item.work.coverUrl}
                  />
                </Link>

                <Link
                  href={`/item/${item.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        item.status === "done"
                          ? "bg-accent text-accent-ink"
                          : "bg-primary-soft text-primary"
                      }`}
                    >
                      {SHELF_STATUS_LABELS[item.status]}
                    </span>
                    <span className="text-[11px] font-bold text-ink-muted">
                      {progressText}
                      {percent !== null ? ` · ${percent}%` : ""}
                    </span>
                  </div>
                  <h2 className="mt-1 truncate font-serif text-base font-semibold text-ink hover:text-primary">
                    {item.work.title}
                  </h2>
                  {item.work.author && (
                    <p className="truncate text-xs text-ink-muted">
                      {item.work.author}
                    </p>
                  )}
                  {percent !== null && item.status === "reading" && (
                    <div className="mt-2 h-2 max-w-xs overflow-hidden rounded-full bg-primary-soft">
                      <div
                        className="animate-cozy-bar-x h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  )}
                </Link>

                {item.status === "reading" && !isAtEnd && (
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void handleQuickIncrement(item.id)}
                    className="min-h-11 shrink-0 rounded-xl bg-primary-soft px-3.5 text-xs font-extrabold text-primary transition-transform active:scale-95 disabled:opacity-60"
                  >
                    {isUpdating ? "..." : "+1"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
