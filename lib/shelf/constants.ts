export const WORK_TYPES = ["book", "ebook", "manga", "manhwa"] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const WORK_UNITS = ["page", "chapter", "volume"] as const;
export type WorkUnit = (typeof WORK_UNITS)[number];

export const SHELF_STATUSES = ["reading", "want", "done", "paused"] as const;
export type ShelfStatus = (typeof SHELF_STATUSES)[number];

export const PUBLICATION_STATUSES = [
  "releasing",
  "finished",
  "hiatus",
] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  book: "Livro",
  ebook: "E-book",
  manga: "Mangá",
  manhwa: "Manhwa",
};

export const WORK_UNIT_META: Record<
  WorkUnit,
  { singular: string; plural: string; short: string }
> = {
  page: { singular: "página", plural: "páginas", short: "Pág." },
  chapter: { singular: "capítulo", plural: "capítulos", short: "Cap." },
  volume: { singular: "volume", plural: "volumes", short: "Vol." },
};

export const SHELF_STATUS_LABELS: Record<ShelfStatus, string> = {
  reading: "Lendo",
  want: "Quero ler",
  done: "Lido",
  paused: "Pausado",
};

export const PUBLICATION_STATUS_LABELS: Record<PublicationStatus, string> = {
  releasing: "Em lançamento",
  finished: "Finalizado",
  hiatus: "Em hiato",
};

/**
 * Sugere a unidade padrão conforme o tipo da obra:
 * livros/e-books em páginas; mangás/manhwas em capítulos.
 */
export function getDefaultUnitForType(type: WorkType): WorkUnit {
  return type === "manga" || type === "manhwa" ? "chapter" : "page";
}

export function formatProgressLabel(
  current: number,
  total: number | null,
  unit: WorkUnit
): string {
  const short = WORK_UNIT_META[unit].short;
  if (total && total > 0) {
    return `${short} ${current} de ${total}`;
  }
  return `${short} ${current}`;
}

export function calculateProgressPercent(
  current: number,
  total: number | null
): number | null {
  if (!total || total <= 0) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round((current / total) * 100)));
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

/**
 * Aceita apenas URLs http(s) válidas para capa, prevenindo esquemas perigosos (javascript:/data:).
 */
export function parseSafeCoverUrl(
  raw: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }

  if (typeof raw !== "string") {
    return { ok: false, error: "URL da capa inválida." };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        ok: false,
        error: "A URL da capa precisa começar com http:// ou https://.",
      };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: "URL da capa inválida." };
  }
}
