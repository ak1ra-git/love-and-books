"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WorkCover } from "@/components/work-cover";
import type { ExternalWorkResult } from "@/lib/external/types";
import { getOfflineWriteError } from "@/lib/network";
import {
  PUBLICATION_STATUS_LABELS,
  WORK_TYPE_LABELS,
  WORK_UNIT_META,
  type ShelfStatus,
  type WorkType,
} from "@/lib/shelf/constants";

type SearchKind = "books" | "manga";

interface ExternalSearchPanelProps {
  onFallbackToManual: (searchedTitle: string) => void;
}

/**
 * Busca por título no Google Books (livros e e-books) e no AniList (mangá e manhwa),
 * salvando na tabela `works` (cache compartilhado) ao adicionar à estante.
 */
export function ExternalSearchPanel({
  onFallbackToManual,
}: ExternalSearchPanelProps) {
  const router = useRouter();
  const [kind, setKind] = useState<SearchKind>("books");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExternalWorkResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [selectedTypeByKey, setSelectedTypeByKey] = useState<
    Record<string, WorkType>
  >({});

  function getResultKey(item: ExternalWorkResult): string {
    return `${item.source}:${item.externalId}`;
  }

  function getChosenType(item: ExternalWorkResult): WorkType {
    return selectedTypeByKey[getResultKey(item)] ?? item.suggestedType;
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setErrorMessage("Digite pelo menos 2 letras do título ou autor.");
      return;
    }

    setIsSearching(true);
    setErrorMessage(null);
    setHasSearched(true);

    try {
      const params = new URLSearchParams({
        q: trimmed,
        kind,
      });
      const response = await fetch(`/api/works/search?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        results?: ExternalWorkResult[];
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.error ?? "Erro ao buscar títulos agora.");
        setResults([]);
        return;
      }

      setResults(data.results ?? []);
    } catch {
      setErrorMessage("Sem conexão para buscar no momento.");
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }

  async function handleAddResult(
    item: ExternalWorkResult,
    status: ShelfStatus
  ) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setErrorMessage(offlineError);
      return;
    }

    const key = getResultKey(item);
    const chosenType = getChosenType(item);
    setSavingKey(`${key}:${status}`);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: item.source,
          externalId: item.externalId,
          type: chosenType,
          title: item.title,
          author: item.author,
          coverUrl: item.coverUrl,
          isbn: item.isbn,
          total: item.total,
          unit: item.unit,
          publicationStatus: item.publicationStatus,
          synopsis: item.synopsis,
          publisher: item.publisher,
          publishedYear: item.year,
          status,
          currentProgress: 0,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        shelfItemId?: string;
        existingShelfItemId?: string;
      };

      if (response.status === 409 && data.existingShelfItemId) {
        setResults((prev) =>
          prev.map((curr) =>
            getResultKey(curr) === key
              ? { ...curr, alreadyInShelfId: data.existingShelfItemId }
              : curr
          )
        );
        return;
      }

      if (!response.ok || !data.ok || !data.shelfItemId) {
        setErrorMessage(data.error ?? "Não foi possível adicionar.");
        return;
      }

      router.push(`/item/${data.shelfItemId}`);
      router.refresh();
    } catch {
      setErrorMessage("Erro de conexão ao salvar na estante.");
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Buscar obra
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Encontre capa, autor e total de páginas ou capítulos automaticamente.
        </p>

        {/* Alternador entre Google Books e AniList */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-bg p-1.5">
          <button
            type="button"
            onClick={() => {
              setKind("books");
              setResults([]);
              setHasSearched(false);
              setErrorMessage(null);
            }}
            className={`min-h-11 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
              kind === "books"
                ? "bg-primary text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Livros &amp; E-books
          </button>
          <button
            type="button"
            onClick={() => {
              setKind("manga");
              setResults([]);
              setHasSearched(false);
              setErrorMessage(null);
            }}
            className={`min-h-11 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
              kind === "manga"
                ? "bg-primary text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Mangá &amp; Manhwa
          </button>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} className="mt-3.5 flex gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              kind === "books"
                ? "Título ou autor do livro..."
                : "Nome do mangá ou manhwa..."
            }
            aria-label="Buscar por título"
            className="min-h-12 flex-1 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="min-h-12 shrink-0 rounded-2xl bg-primary px-4 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
          >
            {isSearching ? "..." : "Buscar"}
          </button>
        </form>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3.5 text-sm font-semibold text-ink"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => onFallbackToManual(query.trim())}
            className="min-h-10 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-white"
          >
            Cadastrar manualmente
          </button>
        </div>
      )}

      {hasSearched && !isSearching && results.length === 0 && (
        <div className="rounded-3xl border border-border bg-surface p-6 text-center shadow-cozy">
          <p className="font-serif text-lg font-semibold text-ink">
            Nenhum resultado encontrado
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Algumas edições nacionais não aparecem nas buscas. Você pode
            cadastrar manualmente em segundos.
          </p>
          <button
            type="button"
            onClick={() => onFallbackToManual(query.trim())}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-cozy"
          >
            Cadastrar manualmente
          </button>
        </div>
      )}

      {results.length > 0 && (
        <ul className="flex flex-col gap-3.5">
          {results.map((item) => {
            const key = getResultKey(item);
            const chosenType = getChosenType(item);
            const typeChoices: WorkType[] =
              item.source === "google_books"
                ? ["book", "ebook"]
                : ["manga", "manhwa"];

            return (
              <li
                key={key}
                className="rounded-3xl border border-border bg-surface p-3.5 shadow-cozy"
              >
                <div className="grid grid-cols-[92px_1fr] gap-3.5">
                  <WorkCover
                    title={item.title}
                    author={item.author}
                    type={chosenType}
                    coverUrl={item.coverUrl}
                  />

                  <div className="flex flex-col justify-between gap-2">
                    <div>
                      <h2 className="line-clamp-2 font-serif text-base leading-snug font-semibold text-ink">
                        {item.title}
                      </h2>
                      {item.author && (
                        <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-ink-muted">
                          {item.author}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold text-ink-muted">
                        {item.year && <span>{item.year}</span>}
                        {item.total && (
                          <span>
                            · {item.total} {WORK_UNIT_META[item.unit].plural}
                          </span>
                        )}
                        {item.publicationStatus && (
                          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-primary">
                            {PUBLICATION_STATUS_LABELS[item.publicationStatus]}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Seletor rápido de subtipo (Livro/E-book ou Mangá/Manhwa) */}
                    {!item.alreadyInShelfId && (
                      <div className="flex gap-1.5">
                        {typeChoices.map((choice) => {
                          const active = chosenType === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              onClick={() =>
                                setSelectedTypeByKey((prev) => ({
                                  ...prev,
                                  [key]: choice,
                                }))
                              }
                              className={`min-h-9 rounded-xl border px-2.5 text-[11px] font-bold transition-colors ${
                                active
                                  ? "border-primary bg-primary-soft text-primary"
                                  : "border-border bg-bg text-ink-muted"
                              }`}
                            >
                              {WORK_TYPE_LABELS[choice]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-border/70">
                  {item.alreadyInShelfId ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-ink">
                        Já na sua estante
                      </span>
                      <Link
                        href={`/item/${item.alreadyInShelfId}`}
                        className="inline-flex min-h-11 items-center rounded-2xl bg-primary-soft px-4 text-xs font-extrabold text-primary"
                      >
                        Abrir obra →
                      </Link>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={savingKey !== null}
                        onClick={() => void handleAddResult(item, "want")}
                        className="min-h-11 rounded-2xl border border-border bg-bg px-3 text-xs font-extrabold text-ink transition-transform active:scale-95 disabled:opacity-50"
                      >
                        {savingKey === `${key}:want`
                          ? "Salvando..."
                          : "+ Quero ler"}
                      </button>
                      <button
                        type="button"
                        disabled={savingKey !== null}
                        onClick={() => void handleAddResult(item, "reading")}
                        className="min-h-11 rounded-2xl bg-primary px-3 text-xs font-extrabold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-50"
                      >
                        {savingKey === `${key}:reading`
                          ? "Salvando..."
                          : "+ Estou lendo"}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
