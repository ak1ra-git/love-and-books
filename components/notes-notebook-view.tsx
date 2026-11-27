"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { getOfflineWriteError } from "@/lib/network";
import type { NotebookQuote, ShelfItemSummary } from "@/lib/shelf/queries";

interface NotesNotebookViewProps {
  shelfItems: ShelfItemSummary[];
  initialQuotes: NotebookQuote[];
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/**
 * Caderno de anotações e frases favoritas (`/anotacoes`):
 * reúne citações por obra com destaque em amarelo para frases favoritadas.
 */
export function NotesNotebookView({
  shelfItems,
  initialQuotes,
}: NotesNotebookViewProps) {
  const [quotes, setQuotes] = useState<NotebookQuote[]>(initialQuotes);
  const [selectedShelfItemId, setSelectedShelfItemId] = useState(
    shelfItems[0]?.id ?? ""
  );
  const [location, setLocation] = useState("");
  const [text, setText] = useState("");
  const [markFavorite, setMarkFavorite] = useState(true);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const visibleQuotes = useMemo(() => {
    return onlyFavorites ? quotes.filter((q) => q.isFavorite) : quotes;
  }, [quotes, onlyFavorites]);

  async function handleCreateQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setErrorMessage(offlineError);
      return;
    }
    if (!selectedShelfItemId) {
      setErrorMessage("Adicione uma obra à estante antes de salvar frases.");
      return;
    }
    if (!text.trim()) {
      setErrorMessage("Escreva a frase ou reflexão antes de salvar.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shelfItemId: selectedShelfItemId,
          text: text.trim(),
          location: location.trim() || null,
          isFavorite: markFavorite,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        quote?: {
          id: string;
          text: string;
          location: string | null;
          isFavorite: boolean;
          createdAt: string;
        };
      };

      if (!response.ok || !data.ok || !data.quote) {
        setErrorMessage(data.error ?? "Não foi possível salvar a frase.");
        return;
      }

      const workMatch = shelfItems.find((i) => i.id === selectedShelfItemId);
      const newEntry: NotebookQuote = {
        ...data.quote,
        shelfItemId: selectedShelfItemId,
        workTitle: workMatch?.work.title ?? "Obra",
        workAuthor: workMatch?.work.author ?? null,
      };

      setQuotes((prev) => [newEntry, ...prev]);
      setText("");
      setLocation("");
    } catch {
      setErrorMessage("Erro de conexão ao salvar frase.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleFavorite(quoteId: string, nextValue: boolean) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setErrorMessage(offlineError);
      return;
    }
    try {
      const response = await fetch(`/api/quotes/${quoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: nextValue }),
      });
      if (!response.ok) return;

      setQuotes((prev) =>
        prev.map((q) =>
          q.id === quoteId ? { ...q, isFavorite: nextValue } : q
        )
      );
    } catch {
      setErrorMessage("Erro ao atualizar favorito.");
    }
  }

  async function handleDeleteQuote(quoteId: string) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setErrorMessage(offlineError);
      return;
    }
    try {
      const response = await fetch(`/api/quotes/${quoteId}`, {
        method: "DELETE",
      });
      if (!response.ok) return;

      setQuotes((prev) => prev.filter((q) => q.id !== quoteId));
    } catch {
      setErrorMessage("Erro ao apagar frase.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Anotações &amp; Frases
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Trechos marcantes, páginas guardadas e pensamentos de leitura.
        </p>
      </section>

      <form
        onSubmit={(e) => void handleCreateQuote(e)}
        className="flex flex-col gap-3.5 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
      >
        <h2 className="font-serif text-xl font-semibold text-ink">
          Guardar nova frase
        </h2>

        {shelfItems.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Adicione um livro ou mangá em{" "}
            <Link href="/explorar" className="font-bold text-primary underline">
              Explorar
            </Link>{" "}
            para vincular suas citações.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.5fr_1fr]">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="notebook-book"
                  className="text-xs font-bold text-ink-muted uppercase"
                >
                  Obra
                </label>
                <select
                  id="notebook-book"
                  value={selectedShelfItemId}
                  onChange={(e) => setSelectedShelfItemId(e.target.value)}
                  className="min-h-11 rounded-2xl border border-border bg-bg px-3 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
                >
                  {shelfItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.work.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="notebook-location"
                  className="text-xs font-bold text-ink-muted uppercase"
                >
                  Página ou capítulo (opcional)
                </label>
                <input
                  id="notebook-location"
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex.: Pág. 120"
                  className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="notebook-text"
                className="text-xs font-bold text-ink-muted uppercase"
              >
                Frase ou reflexão
              </label>
              <textarea
                id="notebook-text"
                rows={3}
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escreva um trecho marcante..."
                className="rounded-2xl border border-border bg-bg p-3.5 text-sm font-medium text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMarkFavorite((prev) => !prev)}
                aria-pressed={markFavorite}
                className={`min-h-11 rounded-2xl border px-3.5 text-xs font-extrabold transition-colors ${
                  markFavorite
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-border bg-bg text-ink-muted"
                }`}
              >
                {markFavorite ? "★ Frase favorita" : "☆ Marcar como favorita"}
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="min-h-11 rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
              >
                {isSaving ? "Salvando..." : "Guardar frase"}
              </button>
            </div>
          </>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-2.5 text-xs font-semibold text-ink"
          >
            {errorMessage}
          </div>
        )}
      </form>

      {/* Filtro do caderno */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Meu caderno ({visibleQuotes.length})
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            className={`min-h-10 rounded-full border px-3.5 text-xs font-bold ${
              !onlyFavorites
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-ink-muted"
            }`}
          >
            Todas
          </button>
          <button
            type="button"
            onClick={() => setOnlyFavorites(true)}
            className={`min-h-10 rounded-full border px-3.5 text-xs font-bold ${
              onlyFavorites
                ? "border-accent bg-accent text-accent-ink"
                : "border-border bg-surface text-ink-muted"
            }`}
          >
            ★ Favoritas
          </button>
        </div>
      </div>

      {visibleQuotes.length === 0 ? (
        <div className="rounded-3xl border border-border bg-surface p-8 text-center shadow-cozy">
          <p className="font-serif text-lg font-semibold text-ink">
            Nenhuma frase guardada ainda
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Quando ler algo especial, salve aqui com a página ou capítulo para
            relembrar depois.
          </p>
          <Link
            href="/estante"
            className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-primary-soft px-5 text-xs font-extrabold text-primary"
          >
            Ir para Minha Estante
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {visibleQuotes.map((quote) => (
            <li
              key={quote.id}
              className="rounded-3xl border border-border bg-surface p-5 shadow-cozy"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/item/${quote.shelfItemId}`}
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold ${
                    quote.isFavorite
                      ? "bg-accent text-accent-ink"
                      : "bg-primary-soft text-primary"
                  }`}
                >
                  {quote.workTitle}
                  {quote.location ? ` · ${quote.location}` : ""}
                </Link>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleToggleFavorite(quote.id, !quote.isFavorite)
                    }
                    aria-label={
                      quote.isFavorite
                        ? "Remover dos favoritos"
                        : "Favoritar frase"
                    }
                    className={`min-h-10 min-w-10 rounded-xl px-2.5 text-sm font-bold ${
                      quote.isFavorite
                        ? "bg-accent text-accent-ink"
                        : "border border-border bg-bg text-ink-muted"
                    }`}
                  >
                    {quote.isFavorite ? "★" : "☆"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteQuote(quote.id)}
                    aria-label="Apagar frase"
                    className="min-h-10 rounded-xl border border-border bg-bg px-3 text-xs font-bold text-ink-muted hover:text-ink"
                  >
                    Apagar
                  </button>
                </div>
              </div>

              <blockquote className="mt-3 font-serif text-lg leading-relaxed text-ink">
                &ldquo;{quote.text}&rdquo;
              </blockquote>

              <p className="mt-2 text-xs text-ink-muted">
                {dateFormatter.format(new Date(quote.createdAt))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
