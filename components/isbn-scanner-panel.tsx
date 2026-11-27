"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { IScannerControls } from "@zxing/browser";
import { WorkCover } from "@/components/work-cover";
import type { ExternalWorkResult } from "@/lib/external/types";
import { getOfflineWriteError } from "@/lib/network";
import {
  WORK_TYPE_LABELS,
  WORK_UNIT_META,
  type ShelfStatus,
  type WorkType,
} from "@/lib/shelf/constants";

interface IsbnScannerPanelProps {
  onFallbackToSearch: () => void;
  onFallbackToManual: (isbn: string) => void;
}

function normalizeIsbn(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, "").toUpperCase();
}

function isLikelyIsbn(clean: string): boolean {
  return /^97[89]\d{10}$/.test(clean) || /^\d{9}[\dX]$/.test(clean);
}

/**
 * Scanner de ISBN com câmera via `@zxing/browser` (compatível com iOS Safari e Android Chrome)
 * + digitação manual de ISBN e fallback para busca por título ou cadastro manual.
 */
export function IsbnScannerPanel({
  onFallbackToSearch,
  onFallbackToManual,
}: IsbnScannerPanelProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isbnInput, setIsbnInput] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [hasLookedUp, setHasLookedUp] = useState(false);
  const [results, setResults] = useState<ExternalWorkResult[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [chosenTypes, setChosenTypes] = useState<Record<string, WorkType>>({});

  const stopCamera = useCallback(() => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setIsScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
  }, []);

  const lookupIsbn = useCallback(async (rawIsbn: string) => {
    const clean = normalizeIsbn(rawIsbn);
    if (!isLikelyIsbn(clean)) {
      setLookupError("Informe um código ISBN válido (10 ou 13 dígitos).");
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);
    setHasLookedUp(true);

    try {
      const params = new URLSearchParams({ isbn: clean });
      const response = await fetch(`/api/works/search?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        results?: ExternalWorkResult[];
      };

      if (!response.ok || !data.ok) {
        setLookupError(data.error ?? "Erro ao consultar ISBN.");
        setResults([]);
        return;
      }

      setResults(data.results ?? []);
    } catch {
      setLookupError("Sem conexão para buscar o ISBN agora.");
      setResults([]);
    } finally {
      setIsLookingUp(false);
    }
  }, []);

  async function handleStartCamera() {
    setCameraError(null);
    setLookupError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "Câmera indisponível neste navegador (verifique se o site está em HTTPS)."
      );
      return;
    }

    setIsScanning(true);

    try {
      const { BrowserMultiFormatOneDReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatOneDReader();

      if (!videoRef.current) {
        setIsScanning(false);
        return;
      }

      const controls = await reader.decodeFromConstraints(
        {
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        },
        videoRef.current,
        (result) => {
          if (!result) return;
          const clean = normalizeIsbn(result.getText());
          if (!isLikelyIsbn(clean)) return;

          setIsbnInput(clean);
          stopCamera();
          void lookupIsbn(clean);
        }
      );

      controlsRef.current = controls;
    } catch {
      setIsScanning(false);
      setCameraError(
        "Não foi possível abrir a câmera. Confira a permissão de câmera ou digite o ISBN abaixo."
      );
    }
  }

  function handleManualIsbnSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void lookupIsbn(isbnInput);
  }

  async function handleAddResult(
    item: ExternalWorkResult,
    status: ShelfStatus
  ) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setLookupError(offlineError);
      return;
    }

    const key = `${item.source}:${item.externalId}`;
    const selectedType = chosenTypes[key] ?? item.suggestedType;
    setSavingKey(`${key}:${status}`);
    setLookupError(null);

    try {
      const response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: item.source,
          externalId: item.externalId,
          type: selectedType,
          title: item.title,
          author: item.author,
          coverUrl: item.coverUrl,
          isbn: item.isbn || normalizeIsbn(isbnInput),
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
            `${curr.source}:${curr.externalId}` === key
              ? { ...curr, alreadyInShelfId: data.existingShelfItemId }
              : curr
          )
        );
        return;
      }

      if (!response.ok || !data.ok || !data.shelfItemId) {
        setLookupError(data.error ?? "Não foi possível salvar na estante.");
        return;
      }

      router.push(`/item/${data.shelfItemId}`);
      router.refresh();
    } catch {
      setLookupError("Erro de conexão ao salvar na estante.");
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-ink">
          Livros físicos
        </span>
        <h1 className="mt-2.5 font-serif text-2xl font-semibold text-ink">
          Scanner de ISBN
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Aponte a câmera para o código de barras na contracapa do livro ou
          digite o ISBN abaixo.
        </p>

        {/* Área da câmera */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-bg">
          {isScanning ? (
            <div className="relative aspect-[4/3] w-full bg-[#17131F]">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              {/* Guia visual central */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-accent/90"
              />
              <button
                type="button"
                onClick={stopCamera}
                className="absolute right-3 bottom-3 min-h-11 rounded-2xl bg-surface/90 px-4 text-xs font-extrabold text-ink shadow-cozy backdrop-blur-xs"
              >
                Fechar câmera
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
              <button
                type="button"
                onClick={() => void handleStartCamera()}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
              >
                <span>Abrir câmera para escanear</span>
              </button>
              <p className="mt-2 text-[11px] text-ink-muted">
                No celular, exige acesso em HTTPS (ou localhost para testes).
              </p>
            </div>
          )}
        </div>

        {cameraError && (
          <div
            role="alert"
            className="mt-3 rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-xs font-semibold text-ink"
          >
            {cameraError}
          </div>
        )}

        {/* Digitação manual do ISBN como plano B */}
        <form
          onSubmit={handleManualIsbnSubmit}
          className="mt-4 flex flex-col gap-2"
        >
          <label
            htmlFor="isbn-manual-input"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Ou digite o código ISBN
          </label>
          <div className="flex gap-2">
            <input
              id="isbn-manual-input"
              type="text"
              inputMode="numeric"
              value={isbnInput}
              onChange={(e) => setIsbnInput(e.target.value)}
              placeholder="Ex.: 9788535914849"
              className="min-h-12 flex-1 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLookingUp}
              className="min-h-12 shrink-0 rounded-2xl bg-primary-soft px-4 text-sm font-extrabold text-primary transition-transform active:scale-95 disabled:opacity-60"
            >
              {isLookingUp ? "..." : "Buscar"}
            </button>
          </div>
        </form>
      </div>

      {lookupError && (
        <div
          role="alert"
          className="flex flex-col items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3.5 text-sm font-semibold text-ink"
        >
          <p>{lookupError}</p>
          <button
            type="button"
            onClick={() => onFallbackToManual(normalizeIsbn(isbnInput))}
            className="min-h-10 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-white"
          >
            Cadastrar manualmente
          </button>
        </div>
      )}

      {hasLookedUp && !isLookingUp && results.length === 0 && (
        <div className="rounded-3xl border border-border bg-surface p-6 text-center shadow-cozy">
          <h2 className="font-serif text-lg font-semibold text-ink">
            ISBN não encontrado no Google Books
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Algumas edições brasileiras ou antigas não aparecem pelo código de
            barras.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onFallbackToSearch}
              className="min-h-11 rounded-2xl border border-border bg-bg px-4 text-sm font-bold text-ink"
            >
              Buscar pelo título
            </button>
            <button
              type="button"
              onClick={() => onFallbackToManual(normalizeIsbn(isbnInput))}
              className="min-h-11 rounded-2xl bg-primary px-4 text-sm font-bold text-white shadow-cozy"
            >
              Cadastrar manualmente
            </button>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <ul className="flex flex-col gap-3.5">
          {results.map((item) => {
            const key = `${item.source}:${item.externalId}`;
            const chosenType = chosenTypes[key] ?? item.suggestedType;

            return (
              <li
                key={key}
                className="rounded-3xl border border-border bg-surface p-4 shadow-cozy"
              >
                <div className="grid grid-cols-[96px_1fr] gap-3.5">
                  <WorkCover
                    title={item.title}
                    author={item.author}
                    type={chosenType}
                    coverUrl={item.coverUrl}
                  />
                  <div className="flex flex-col justify-between gap-2">
                    <div>
                      <h2 className="line-clamp-2 font-serif text-base font-semibold text-ink">
                        {item.title}
                      </h2>
                      {item.author && (
                        <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                          {item.author}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] font-bold text-ink-muted">
                        {[
                          item.publisher,
                          item.year,
                          item.total
                            ? `${item.total} ${WORK_UNIT_META[item.unit].plural}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    {!item.alreadyInShelfId && (
                      <div className="flex gap-1.5">
                        {(["book", "ebook"] as const).map((choice) => (
                          <button
                            key={choice}
                            type="button"
                            onClick={() =>
                              setChosenTypes((prev) => ({
                                ...prev,
                                [key]: choice,
                              }))
                            }
                            className={`min-h-9 rounded-xl border px-2.5 text-[11px] font-bold ${
                              chosenType === choice
                                ? "border-primary bg-primary-soft text-primary"
                                : "border-border bg-bg text-ink-muted"
                            }`}
                          >
                            {WORK_TYPE_LABELS[choice]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 border-t border-border/70 pt-3">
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
                        className="min-h-11 rounded-2xl border border-border bg-bg px-3 text-xs font-extrabold text-ink"
                      >
                        {savingKey === `${key}:want`
                          ? "Salvando..."
                          : "+ Quero ler"}
                      </button>
                      <button
                        type="button"
                        disabled={savingKey !== null}
                        onClick={() => void handleAddResult(item, "reading")}
                        className="min-h-11 rounded-2xl bg-primary px-3 text-xs font-extrabold text-white shadow-cozy"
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
