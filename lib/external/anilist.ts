import { APP_SHORT_NAME } from "@/lib/constants";
import type { PublicationStatus } from "@/lib/shelf/constants";
import type { ExternalWorkResult } from "./types";

if (typeof window !== "undefined") {
  throw new Error("lib/external/anilist.ts só pode ser executado no servidor.");
}

const ANILIST_GRAPHQL_URL = "https://graphql.anilist.co";

const SEARCH_MANGA_QUERY = `
  query SearchManga($search: String!, $page: Int!, $perPage: Int!) {
    Page(page: $page, perPage: $perPage) {
      media(search: $search, type: MANGA, sort: SEARCH_MATCH, isAdult: false) {
        id
        countryOfOrigin
        status
        chapters
        description(asHtml: false)
        startDate {
          year
        }
        title {
          romaji
          english
          native
        }
        coverImage {
          large
          medium
        }
        staff(sort: RELEVANCE, perPage: 3) {
          edges {
            role
            node {
              name {
                full
              }
            }
          }
        }
      }
    }
  }
`;

interface AniListMedia {
  id: number;
  countryOfOrigin: string | null;
  status: string | null;
  chapters: number | null;
  description?: string | null;
  startDate?: { year: number | null } | null;
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  } | null;
  coverImage?: {
    large?: string | null;
    medium?: string | null;
  } | null;
  staff?: {
    edges?: {
      role?: string | null;
      node?: { name?: { full?: string | null } | null } | null;
    }[] | null;
  } | null;
}

interface AniListResponse {
  data?: {
    Page?: {
      media?: AniListMedia[];
    };
  };
}

function mapPublicationStatus(
  status: string | null
): PublicationStatus | null {
  switch (status) {
    case "RELEASING":
    case "NOT_YET_RELEASED":
      return "releasing";
    case "FINISHED":
    case "CANCELLED":
      return "finished";
    case "HIATUS":
      return "hiatus";
    default:
      return null;
  }
}

function extractAuthors(media: AniListMedia): string | null {
  const names = (media.staff?.edges ?? [])
    .map((edge) => edge.node?.name?.full?.trim())
    .filter((name): name is string => Boolean(name));

  if (names.length === 0) return null;
  return Array.from(new Set(names)).slice(0, 2).join(", ");
}

function parseRetryAfterSeconds(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const numeric = Number(headerValue);
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.ceil(numeric);
  }
  const parsedDate = Date.parse(headerValue);
  if (!Number.isNaN(parsedDate)) {
    const diff = Math.ceil((parsedDate - Date.now()) / 1000);
    return diff > 0 ? diff : null;
  }
  return null;
}

/**
 * Busca mangás e manhwas na API GraphQL gratuita do AniList.
 * Identifica manhwas pelo país de origem ("KR") e preserva `total` como opcional
 * quando a obra ainda está em lançamento.
 */
export async function searchAniListManga(
  term: string
): Promise<ExternalWorkResult[]> {
  const trimmed = term.trim();
  if (!trimmed) return [];

  const response = await fetch(ANILIST_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": `${APP_SHORT_NAME}/1.0`,
    },
    body: JSON.stringify({
      query: SEARCH_MANGA_QUERY,
      variables: {
        search: trimmed,
        page: 1,
        perPage: 10,
      },
    }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });

  if (response.status === 429) {
    const retrySeconds = parseRetryAfterSeconds(
      response.headers.get("Retry-After")
    );
    const waitHint = retrySeconds
      ? `Aguarde ${retrySeconds}s para buscar novamente`
      : "Aguarde alguns instantes";
    throw new Error(
      `Limite temporário de buscas no AniList atingido. ${waitHint} ou use o cadastro manual.`
    );
  }

  if (!response.ok) {
    throw new Error(
      `Não foi possível consultar o AniList agora (código ${response.status}). Tente o cadastro manual.`
    );
  }

  const json = (await response.json()) as AniListResponse;
  const mediaList = json.data?.Page?.media ?? [];

  return mediaList
    .map((media): ExternalWorkResult | null => {
      const title =
        media.title?.english?.trim() ||
        media.title?.romaji?.trim() ||
        media.title?.native?.trim();
      if (!title) return null;

      return {
        source: "anilist",
        externalId: String(media.id),
        suggestedType: media.countryOfOrigin === "KR" ? "manhwa" : "manga",
        title,
        author: extractAuthors(media),
        coverUrl: media.coverImage?.large ?? media.coverImage?.medium ?? null,
        isbn: null,
        total:
          typeof media.chapters === "number" && media.chapters > 0
            ? media.chapters
            : null,
        unit: "chapter",
        publicationStatus: mapPublicationStatus(media.status),
        year: media.startDate?.year ? String(media.startDate.year) : null,
        synopsis: media.description
          ? media.description.replace(/<[^>]+>/g, "").trim() || null
          : null,
        publisher: null,
      };
    })
    .filter((item): item is ExternalWorkResult => item !== null);
}
