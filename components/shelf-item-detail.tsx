"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WorkCover } from "@/components/work-cover";
import { getOfflineWriteError } from "@/lib/network";
import {
  calculateProgressPercent,
  formatProgressLabel,
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_STATUSES,
  SHELF_STATUS_LABELS,
  SHELF_STATUSES,
  WORK_UNIT_META,
  WORK_UNITS,
  type PublicationStatus,
  type WorkUnit,
} from "@/lib/shelf/constants";
import type { ShelfItemDetail } from "@/lib/shelf/queries";

interface ShelfItemDetailViewProps {
  initialItem: ShelfItemDetail;
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Tela de detalhe da obra na estante:
 * capa em destaque, progresso com 1 toque (-1, +1, +5, +10), edição e logs.
 */
export function ShelfItemDetailView({
  initialItem,
}: ShelfItemDetailViewProps) {
  const router = useRouter();
  const [item, setItem] = useState<ShelfItemDetail>(initialItem);
  const [customProgress, setCustomProgress] = useState<string>(
    String(initialItem.currentProgress)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Estado da edição de metadados da obra
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(initialItem.work.title);
  const [editAuthor, setEditAuthor] = useState(initialItem.work.author ?? "");
  const [editCoverUrl, setEditCoverUrl] = useState(
    initialItem.work.coverUrl ?? ""
  );
  const [editTotal, setEditTotal] = useState(
    initialItem.work.total ? String(initialItem.work.total) : ""
  );
  const [editUnit, setEditUnit] = useState<WorkUnit>(initialItem.work.unit);
  const [editPubStatus, setEditPubStatus] = useState<PublicationStatus | "">(
    initialItem.work.publicationStatus ?? ""
  );

  // Confirmação inline de remoção
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Anotações pessoais e frases favoritas
  const [notesText, setNotesText] = useState(initialItem.notes ?? "");
  const [notesSaved, setNotesSaved] = useState(false);
  const [quoteText, setQuoteText] = useState("");
  const [quoteLocation, setQuoteLocation] = useState("");
  const [quoteFavorite, setQuoteFavorite] = useState(true);
  const [recommendMsg, setRecommendMsg] = useState<string | null>(null);

  const percent = calculateProgressPercent(
    item.currentProgress,
    item.work.total
  );
  const progressText = formatProgressLabel(
    item.currentProgress,
    item.work.total,
    item.work.unit
  );
  const unitMeta = WORK_UNIT_META[item.work.unit];
  const isSeriesType =
    item.work.type === "manga" || item.work.type === "manhwa";

  async function patchItem(payload: Record<string, unknown>) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setErrorMessage(offlineError);
      return false;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/shelf/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        item?: ShelfItemDetail;
      };

      if (!response.ok || !data.ok || !data.item) {
        setErrorMessage(data.error ?? "Não foi possível atualizar.");
        return false;
      }

      setItem(data.item);
      setCustomProgress(String(data.item.currentProgress));
      return true;
    } catch {
      setErrorMessage("Erro de conexão ao atualizar.");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCustomProgressSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(customProgress);
    if (!Number.isInteger(parsed) || parsed < 0) {
      setErrorMessage("Digite um número inteiro maior ou igual a zero.");
      return;
    }
    await patchItem({ currentProgress: parsed });
  }

  async function handleSaveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await patchItem({
      title: editTitle.trim(),
      author: editAuthor.trim() || null,
      coverUrl: editCoverUrl.trim() || null,
      total: editTotal.trim() ? Number(editTotal) : null,
      unit: editUnit,
      publicationStatus: editPubStatus || null,
    });
    if (ok) {
      setIsEditing(false);
    }
  }

  async function handleDelete() {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/shelf/${item.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setErrorMessage(data.error ?? "Não foi possível remover.");
        setIsSaving(false);
        return;
      }
      router.replace("/estante");
      router.refresh();
    } catch {
      setErrorMessage("Erro de conexão ao remover.");
      setIsSaving(false);
    }
  }

  async function handleSaveNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotesSaved(false);
    const ok = await patchItem({ notes: notesText.trim() || null });
    if (ok) {
      setNotesSaved(true);
    }
  }

  async function handleAddQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quoteText.trim()) {
      setErrorMessage("Escreva uma frase antes de salvar.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shelfItemId: item.id,
          text: quoteText.trim(),
          location: quoteLocation.trim() || null,
          isFavorite: quoteFavorite,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        quote?: ShelfItemDetail["quotes"][number];
      };

      if (!response.ok || !data.ok || !data.quote) {
        setErrorMessage(data.error ?? "Não foi possível salvar a frase.");
        return;
      }

      const createdQuote = data.quote;
      setItem((prev) => ({
        ...prev,
        quotes: [createdQuote, ...prev.quotes],
      }));
      setQuoteText("");
      setQuoteLocation("");
    } catch {
      setErrorMessage("Erro de conexão ao salvar a frase.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleQuoteFavorite(quoteId: string, nextValue: boolean) {
    try {
      const response = await fetch(`/api/quotes/${quoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: nextValue }),
      });
      if (!response.ok) return;
      setItem((prev) => ({
        ...prev,
        quotes: prev.quotes.map((q) =>
          q.id === quoteId ? { ...q, isFavorite: nextValue } : q
        ),
      }));
    } catch {
      setErrorMessage("Erro ao favoritar frase.");
    }
  }

  async function handleDeleteQuote(quoteId: string) {
    try {
      const response = await fetch(`/api/quotes/${quoteId}`, {
        method: "DELETE",
      });
      if (!response.ok) return;
      setItem((prev) => ({
        ...prev,
        quotes: prev.quotes.filter((q) => q.id !== quoteId),
      }));
    } catch {
      setErrorMessage("Erro ao remover frase.");
    }
  }

  async function handleRecommendToPartner() {
    setIsSaving(true);
    setRecommendMsg(null);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: item.work.id }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        partnerName?: string;
      };
      if (!response.ok || !data.ok) {
        setRecommendMsg(data.error ?? "Não foi possível recomendar.");
        return;
      }
      setRecommendMsg(`Indicado para ${data.partnerName ?? "seu par"} ♡`);
    } catch {
      setErrorMessage("Erro de conexão ao recomendar.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="animate-cozy-in mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/estante"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-border bg-surface px-3.5 py-2 text-sm font-bold text-primary shadow-cozy transition-transform active:scale-95"
        >
          <span aria-hidden="true">←</span>
          <span>Minha Estante</span>
        </Link>

        <button
          type="button"
          onClick={() => setIsEditing((prev) => !prev)}
          className="inline-flex min-h-11 items-center rounded-2xl border border-border bg-surface px-4 py-2 text-sm font-bold text-ink shadow-cozy transition-colors hover:border-primary/40"
        >
          {isEditing ? "Fechar edição" : "Editar"}
        </button>
      </div>

      {/* Cabeçalho com capa grande em destaque */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <div className="grid grid-cols-[124px_1fr] gap-4">
          <WorkCover
            title={item.work.title}
            author={item.work.author}
            type={item.work.type}
            coverUrl={item.work.coverUrl}
          />

          <div className="flex flex-col justify-between py-0.5">
            <div>
              <h1 className="font-serif text-xl leading-snug font-semibold text-ink">
                {item.work.title}
              </h1>
              {item.work.author && (
                <p className="mt-1 text-sm font-semibold text-ink-muted">
                  {item.work.author}
                </p>
              )}
              {(item.work.publisher || item.work.publishedYear) && (
                <p className="mt-1 text-xs text-ink-muted">
                  {[item.work.publisher, item.work.publishedYear]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {item.work.publicationStatus && (
                <span className="mt-2 inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  {PUBLICATION_STATUS_LABELS[item.work.publicationStatus]}
                </span>
              )}
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink-muted">
                <span>{progressText}</span>
                {percent !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      percent === 100
                        ? "bg-accent text-accent-ink"
                        : "bg-primary-soft text-primary"
                    }`}
                  >
                    {percent}%
                  </span>
                )}
              </div>

              {percent !== null && (
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-primary-soft">
                  <div
                    className="animate-cozy-bar-x h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Seletor rápido de status */}
        <div className="mt-5 grid grid-cols-4 gap-1.5 rounded-2xl bg-bg p-1.5">
          {SHELF_STATUSES.map((s) => {
            const active = item.status === s;
            return (
              <button
                key={s}
                type="button"
                disabled={isSaving}
                onClick={() => void patchItem({ status: s })}
                className={`min-h-11 rounded-xl px-1.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? s === "done"
                      ? "bg-accent text-accent-ink"
                      : "bg-primary text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {SHELF_STATUS_LABELS[s]}
              </button>
            );
          })}
        </div>

        {/* Favorito e avaliação por estrelas (1 a 5) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
          <div className="flex items-center gap-1" role="group" aria-label="Avaliação em estrelas">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = item.rating !== null && star <= item.rating;
              return (
                <button
                  key={star}
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    void patchItem({
                      rating: item.rating === star ? null : star,
                    })
                  }
                  aria-label={`Avaliar com ${star} ${star === 1 ? "estrela" : "estrelas"}`}
                  aria-pressed={filled}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-150 hover:scale-110 active:scale-90"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill={filled ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth={1.8}
                    className={`h-6 w-6 transition-all duration-200 ${
                      filled
                        ? "scale-110 text-accent drop-shadow-xs"
                        : "text-ink-muted/60"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
                  </svg>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleRecommendToPartner()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-primary-soft px-4 py-2 text-xs font-extrabold text-primary transition-transform active:scale-95"
            >
              <span aria-hidden="true">♡</span>
              <span>Recomendar</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void patchItem({ isFavorite: !item.isFavorite })}
              aria-pressed={item.isFavorite}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-extrabold transition-colors ${
                item.isFavorite
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-border bg-bg text-ink"
              }`}
            >
              <span>{item.isFavorite ? "★" : "☆"}</span>
              <span>{item.isFavorite ? "Obra favorita" : "Favoritar"}</span>
            </button>
          </div>
        </div>

        {recommendMsg && (
          <p className="mt-2 text-xs font-bold text-primary">{recommendMsg}</p>
        )}

        {item.work.synopsis && (
          <div className="mt-5 border-t border-border/70 pt-4">
            <h2 className="text-xs font-bold tracking-wide text-ink-muted uppercase">
              Sinopse
            </h2>
            <p className="mt-1.5 line-clamp-5 text-sm leading-relaxed text-ink-muted">
              {item.work.synopsis}
            </p>
          </div>
        )}
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {errorMessage}
        </div>
      )}

      {/* Atualização de progresso com 1 toque */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Atualizar progresso
        </h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Toque para avançar {unitMeta.plural} e registrar no histórico.
        </p>

        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {[-1, 1, 5, 10].map((delta) => (
            <button
              key={delta}
              type="button"
              disabled={isSaving || (delta < 0 && item.currentProgress === 0)}
              onClick={() => void patchItem({ progressDelta: delta })}
              className={`min-h-12 rounded-2xl text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-45 ${
                delta > 0
                  ? "bg-primary text-white shadow-cozy"
                  : "border border-border bg-bg text-ink"
              }`}
            >
              {delta > 0 ? `+${delta}` : delta}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => void handleCustomProgressSubmit(e)}
          className="mt-3.5 flex items-center gap-2"
        >
          <input
            type="number"
            min={0}
            max={item.work.total ?? undefined}
            inputMode="numeric"
            aria-label={`Número atual de ${unitMeta.plural}`}
            value={customProgress}
            onChange={(e) => setCustomProgress(e.target.value)}
            className="min-h-11 flex-1 rounded-2xl border border-border bg-bg px-4 text-sm font-bold text-ink focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 rounded-2xl bg-primary-soft px-4 py-2 text-sm font-extrabold text-primary transition-transform active:scale-95 disabled:opacity-50"
          >
            Definir
          </button>
        </form>
      </section>

      {/* Edição inline de detalhes */}
      {isEditing && (
        <form
          onSubmit={(e) => void handleSaveDetails(e)}
          className="flex flex-col gap-3.5 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
        >
          <h2 className="font-serif text-lg font-semibold text-ink">
            Editar informações
          </h2>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="edit-title"
              className="text-xs font-bold text-ink-muted uppercase"
            >
              Título
            </label>
            <input
              id="edit-title"
              type="text"
              required
              maxLength={200}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="edit-author"
              className="text-xs font-bold text-ink-muted uppercase"
            >
              Autor(a)
            </label>
            <input
              id="edit-author"
              type="text"
              maxLength={160}
              value={editAuthor}
              onChange={(e) => setEditAuthor(e.target.value)}
              className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="edit-cover"
              className="text-xs font-bold text-ink-muted uppercase"
            >
              URL da capa
            </label>
            <input
              id="edit-cover"
              type="url"
              value={editCoverUrl}
              onChange={(e) => setEditCoverUrl(e.target.value)}
              placeholder="https://..."
              className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-unit"
                className="text-xs font-bold text-ink-muted uppercase"
              >
                Unidade
              </label>
              <select
                id="edit-unit"
                value={editUnit}
                onChange={(e) => setEditUnit(e.target.value as WorkUnit)}
                className="min-h-11 rounded-2xl border border-border bg-bg px-3 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
              >
                {WORK_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {WORK_UNIT_META[u].plural}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-total"
                className="text-xs font-bold text-ink-muted uppercase"
              >
                Total (opcional)
              </label>
              <input
                id="edit-total"
                type="number"
                min={1}
                inputMode="numeric"
                value={editTotal}
                onChange={(e) => setEditTotal(e.target.value)}
                placeholder="Em aberto"
                className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {isSeriesType && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-pub"
                className="text-xs font-bold text-ink-muted uppercase"
              >
                Publicação
              </label>
              <select
                id="edit-pub"
                value={editPubStatus}
                onChange={(e) =>
                  setEditPubStatus(e.target.value as PublicationStatus | "")
                }
                className="min-h-11 rounded-2xl border border-border bg-bg px-3 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
              >
                <option value="">Não informado</option>
                {PUBLICATION_STATUSES.map((p) => (
                  <option key={p} value={p}>
                    {PUBLICATION_STATUS_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="mt-1 min-h-11 rounded-2xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-cozy"
          >
            {isSaving ? "Salvando..." : "Salvar alterações"}
          </button>
        </form>
      )}

      {/* Anotações pessoais */}
      <form
        onSubmit={(e) => void handleSaveNotes(e)}
        className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Minhas anotações
          </h2>
          {notesSaved && (
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-extrabold text-accent-ink">
              Salva!
            </span>
          )}
        </div>
        <textarea
          rows={3}
          maxLength={4000}
          value={notesText}
          onChange={(e) => {
            setNotesText(e.target.value);
            if (notesSaved) setNotesSaved(false);
          }}
          placeholder="Escreva suas impressões sobre a história, personagens ou onde você parou..."
          className="rounded-2xl border border-border bg-bg p-3.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-11 self-end rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
        >
          {isSaving ? "Salvando..." : "Salvar anotação"}
        </button>
      </form>

      {/* Frases favoritas e citações */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Frases marcantes
        </h2>

        <form
          onSubmit={(e) => void handleAddQuote(e)}
          className="mt-3 flex flex-col gap-2.5"
        >
          <textarea
            rows={2}
            maxLength={2000}
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Digite uma frase ou trecho para guardar..."
            className="rounded-2xl border border-border bg-bg p-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={80}
              value={quoteLocation}
              onChange={(e) => setQuoteLocation(e.target.value)}
              placeholder={`Ex.: ${unitMeta.short} 42`}
              className="min-h-11 flex-1 rounded-2xl border border-border bg-bg px-3.5 text-xs font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setQuoteFavorite((prev) => !prev)}
              aria-pressed={quoteFavorite}
              className={`min-h-11 rounded-2xl border px-3 text-xs font-extrabold ${
                quoteFavorite
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-border bg-bg text-ink-muted"
              }`}
            >
              {quoteFavorite ? "★ Favorita" : "☆ Normal"}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-11 rounded-2xl bg-primary-soft px-4 text-xs font-extrabold text-primary"
            >
              Guardar frase
            </button>
          </div>
        </form>

        {item.quotes.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2.5">
            {item.quotes.map((q) => (
              <li
                key={q.id}
                className="rounded-2xl border border-border/80 bg-bg p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      q.isFavorite
                        ? "bg-accent text-accent-ink"
                        : "bg-primary-soft text-primary"
                    }`}
                  >
                    {q.location || "Trecho salvo"}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleQuoteFavorite(q.id, !q.isFavorite)
                      }
                      aria-label="Alternar favorito da frase"
                      className="min-h-9 min-w-9 rounded-lg text-xs font-bold text-ink"
                    >
                      {q.isFavorite ? "★" : "☆"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuote(q.id)}
                      className="min-h-9 rounded-lg px-2 text-xs font-bold text-ink-muted hover:text-ink"
                    >
                      Apagar
                    </button>
                  </div>
                </div>
                <blockquote className="mt-2 font-serif text-base leading-relaxed text-ink">
                  &ldquo;{q.text}&rdquo;
                </blockquote>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Histórico de progresso (`progress_logs`) */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Histórico de leitura
        </h2>

        {item.logs.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            Nenhum avanço registrado ainda. Use os botões acima quando ler.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {item.logs.map((log) => {
              const diff = log.toValue - log.fromValue;
              return (
                <li
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-bg px-3.5 py-2.5 text-xs"
                >
                  <span className="font-bold text-ink">
                    {unitMeta.short} {log.fromValue} → {log.toValue}{" "}
                    <span
                      className={
                        diff > 0 ? "text-primary" : "text-ink-muted"
                      }
                    >
                      ({diff > 0 ? `+${diff}` : diff})
                    </span>
                  </span>
                  <span className="text-ink-muted">
                    {dateFormatter.format(new Date(log.createdAt))}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Remover da estante */}
      <section className="rounded-3xl border border-border bg-surface p-4 shadow-cozy">
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="min-h-11 w-full rounded-2xl border border-border px-4 py-2 text-sm font-bold text-ink-muted transition-colors hover:text-ink"
          >
            Remover da estante
          </button>
        ) : (
          <div className="flex flex-col gap-2.5">
            <p className="text-center text-sm font-semibold text-ink">
              Remover &ldquo;{item.work.title}&rdquo; da sua estante?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-11 rounded-2xl border border-border bg-bg text-sm font-bold text-ink"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleDelete()}
                className="min-h-11 rounded-2xl bg-primary text-sm font-bold text-white"
              >
                Confirmar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
