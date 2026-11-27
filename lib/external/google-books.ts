import type { ExternalWorkResult } from "./types";

if (typeof window !== "undefined") {
  throw new Error("lib/external/google-books.ts só pode ser executado no servidor.");
}

interface GoogleBookIdentifier {
  type?: string;
  identifier?: string;
}

interface GoogleBookVolume {
  id?: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    pageCount?: number;
    industryIdentifiers?: GoogleBookIdentifier[];
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

interface GoogleBooksResponse {
  items?: GoogleBookVolume[];
}

function normalizeGoogleCoverUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    // Google Books frequentemente retorna http://; promovemos para https:// para evitar bloqueio no PWA.
    parsed.protocol = "https:";
    parsed.searchParams.delete("edge");
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractIsbn(identifiers?: GoogleBookIdentifier[]): string | null {
  if (!identifiers || identifiers.length === 0) return null;
  const isbn13 = identifiers.find((item) => item.type === "ISBN_13")?.identifier;
  if (isbn13) return isbn13;
  const isbn10 = identifiers.find((item) => item.type === "ISBN_10")?.identifier;
  return isbn10 ?? null;
}

function mapVolumeToResult(volume: GoogleBookVolume): ExternalWorkResult | null {
  const id = volume.id?.trim();
  const title = volume.volumeInfo?.title?.trim();
  if (!id || !title) return null;

  const info = volume.volumeInfo!;
  const coverUrl = normalizeGoogleCoverUrl(
    info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail
  );
  const total =
    typeof info.pageCount === "number" && info.pageCount > 0
      ? info.pageCount
      : null;

  return {
    source: "google_books",
    externalId: id,
    suggestedType: "book",
    title,
    author: info.authors?.length ? info.authors.join(", ") : null,
    coverUrl,
    isbn: extractIsbn(info.industryIdentifiers),
    total,
    unit: "page",
    publicationStatus: null,
    year: info.publishedDate ? info.publishedDate.slice(0, 4) : null,
    synopsis: info.description?.trim() ? info.description.trim() : null,
    publisher: info.publisher?.trim() ? info.publisher.trim() : null,
  };
}

async function queryGoogleBooks(query: string): Promise<ExternalWorkResult[]> {
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", "10");
  url.searchParams.set("printType", "books");

  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();
  if (apiKey) {
    url.searchParams.set("key", apiKey);
  }

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });

  if (response.status === 429) {
    throw new Error(
      "Limite temporário de buscas no Google Books atingido. Aguarde um instante ou cadastre manualmente."
    );
  }

  if (!response.ok) {
    throw new Error(
      `Não foi possível consultar o Google Books agora (código ${response.status}). Tente o cadastro manual.`
    );
  }

  const data = (await response.json()) as GoogleBooksResponse;
  return (data.items ?? [])
    .map(mapVolumeToResult)
    .filter((item): item is ExternalWorkResult => item !== null);
}

/**
 * Busca livros e e-books por título ou autor na API do Google Books.
 */
export async function searchGoogleBooks(
  term: string
): Promise<ExternalWorkResult[]> {
  const trimmed = term.trim();
  if (!trimmed) return [];
  return queryGoogleBooks(trimmed);
}

/**
 * Busca direta por código ISBN (usada também pelo scanner da Fase 4).
 */
export async function searchGoogleBooksByIsbn(
  isbn: string
): Promise<ExternalWorkResult[]> {
  const cleanIsbn = isbn.replace(/[^0-9Xx]/g, "");
  if (!cleanIsbn) return [];
  return queryGoogleBooks(`isbn:${cleanIsbn}`);
}
