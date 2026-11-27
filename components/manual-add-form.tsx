"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getOfflineWriteError } from "@/lib/network";
import {
  getDefaultUnitForType,
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_STATUSES,
  SHELF_STATUS_LABELS,
  SHELF_STATUSES,
  WORK_TYPE_LABELS,
  WORK_TYPES,
  WORK_UNIT_META,
  WORK_UNITS,
  type PublicationStatus,
  type ShelfStatus,
  type WorkType,
  type WorkUnit,
} from "@/lib/shelf/constants";

interface ManualAddFormProps {
  initialTitle?: string;
  initialIsbn?: string;
}

/**
 * Formulário mobile-first para cadastro manual de livros, e-books, mangás e manhwas.
 */
export function ManualAddForm({
  initialTitle = "",
  initialIsbn = "",
}: ManualAddFormProps) {
  const router = useRouter();
  const [type, setType] = useState<WorkType>("book");
  const [unit, setUnit] = useState<WorkUnit>("page");
  const [unitTouched, setUnitTouched] = useState(false);

  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState("");
  const [isbn, setIsbn] = useState(initialIsbn);
  const [coverUrl, setCoverUrl] = useState("");
  const [total, setTotal] = useState("");
  const [status, setStatus] = useState<ShelfStatus>("reading");
  const [currentProgress, setCurrentProgress] = useState("");
  const [publicationStatus, setPublicationStatus] = useState<
    PublicationStatus | ""
  >("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSeriesType = type === "manga" || type === "manhwa";

  function handleTypeSelect(nextType: WorkType) {
    setType(nextType);
    if (!unitTouched) {
      setUnit(getDefaultUnitForType(nextType));
    }
    if (nextType !== "manga" && nextType !== "manhwa") {
      setPublicationStatus("");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setErrorMessage(offlineError);
      return;
    }
    if (!title.trim()) {
      setErrorMessage("Informe o título da obra.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: title.trim(),
          author: author.trim() || null,
          isbn: isbn.trim() || null,
          coverUrl: coverUrl.trim() || null,
          unit,
          total: total.trim() ? Number(total) : null,
          status,
          currentProgress: currentProgress.trim()
            ? Number(currentProgress)
            : 0,
          publicationStatus: publicationStatus || null,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        shelfItemId?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.error ?? "Não foi possível salvar agora.");
        setIsSubmitting(false);
        return;
      }

      router.push("/estante");
      router.refresh();
    } catch {
      setErrorMessage("Erro de conexão ao salvar a obra.");
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col gap-5 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
    >
      <div>
        <span className="inline-flex items-center rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary">
          Cadastro manual
        </span>
        <h1 className="mt-2.5 font-serif text-2xl font-semibold text-ink">
          Adicionar à estante
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Cadastre qualquer título na hora. Busca automática e scanner de ISBN
          chegam nas próximas fases.
        </p>
      </div>

      {/* Tipo de obra */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-xs font-bold tracking-wide text-ink-muted uppercase">
          Tipo
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {WORK_TYPES.map((option) => {
            const active = type === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => handleTypeSelect(option)}
                aria-pressed={active}
                className={`min-h-11 rounded-2xl border px-3 py-2 text-sm font-bold transition-colors ${
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-bg/60 text-ink hover:border-primary/40"
                }`}
              >
                {WORK_TYPE_LABELS[option]}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Título e Autor */}
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="work-title"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Título *
          </label>
          <input
            id="work-title"
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              isSeriesType ? "Ex.: Solo Leveling" : "Ex.: Tudo é Rio"
            }
            className="min-h-12 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="work-author"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Autor(a)
          </label>
          <input
            id="work-author"
            type="text"
            maxLength={160}
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Opcional"
            className="min-h-12 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="work-cover"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            URL da capa (opcional)
          </label>
          <input
            id="work-cover"
            type="url"
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
            placeholder="https://..."
            className="min-h-12 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
        </div>

        {!isSeriesType && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="work-isbn"
              className="text-xs font-bold tracking-wide text-ink-muted uppercase"
            >
              ISBN (opcional)
            </label>
            <input
              id="work-isbn"
              type="text"
              inputMode="numeric"
              maxLength={32}
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder="Ex.: 9788535914849"
              className="min-h-12 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Unidade e Total opcional */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="work-unit"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Unidade
          </label>
          <select
            id="work-unit"
            value={unit}
            onChange={(e) => {
              setUnitTouched(true);
              setUnit(e.target.value as WorkUnit);
            }}
            className="min-h-12 rounded-2xl border border-border bg-bg px-3 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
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
            htmlFor="work-total"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Total (opcional)
          </label>
          <input
            id="work-total"
            type="number"
            min={1}
            inputMode="numeric"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            placeholder={isSeriesType ? "Em aberto" : "Ex.: 320"}
            className="min-h-12 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {isSeriesType && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="work-pub-status"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Publicação (opcional)
          </label>
          <select
            id="work-pub-status"
            value={publicationStatus}
            onChange={(e) =>
              setPublicationStatus(e.target.value as PublicationStatus | "")
            }
            className="min-h-12 rounded-2xl border border-border bg-bg px-3 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
          >
            <option value="">Não informado</option>
            {PUBLICATION_STATUSES.map((pub) => (
              <option key={pub} value={pub}>
                {PUBLICATION_STATUS_LABELS[pub]}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Status na estante */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-xs font-bold tracking-wide text-ink-muted uppercase">
          Status na estante
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {SHELF_STATUSES.map((s) => {
            const active = status === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={active}
                className={`min-h-11 rounded-2xl border px-3 py-2 text-sm font-bold transition-colors ${
                  active
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-bg/60 text-ink-muted hover:text-ink"
                }`}
              >
                {SHELF_STATUS_LABELS[s]}
              </button>
            );
          })}
        </div>
      </fieldset>

      {(status === "reading" || status === "paused") && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="shelf-progress"
            className="text-xs font-bold tracking-wide text-ink-muted uppercase"
          >
            Onde você parou ({WORK_UNIT_META[unit].singular})
          </label>
          <input
            id="shelf-progress"
            type="number"
            min={0}
            inputMode="numeric"
            value={currentProgress}
            onChange={(e) => setCurrentProgress(e.target.value)}
            placeholder="0"
            className="min-h-12 rounded-2xl border border-border bg-bg px-4 text-sm font-semibold text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {errorMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-primary px-5 py-3 text-base font-bold text-white shadow-cozy transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {isSubmitting ? "Salvando..." : "Salvar na estante"}
      </button>
    </form>
  );
}
