import type {
  PublicationStatus,
  WorkType,
  WorkUnit,
} from "@/lib/shelf/constants";

export interface ExternalWorkResult {
  source: "google_books" | "anilist";
  externalId: string;
  suggestedType: WorkType;
  title: string;
  author: string | null;
  coverUrl: string | null;
  isbn: string | null;
  total: number | null;
  unit: WorkUnit;
  publicationStatus: PublicationStatus | null;
  year: string | null;
  synopsis: string | null;
  publisher: string | null;
  alreadyInShelfId?: string | null;
}
