import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { progressLogs, shelfItems, works } from "@/lib/db/schema";
import {
  isValidUuid,
  type PublicationStatus,
  type ShelfStatus,
  type WorkType,
  type WorkUnit,
} from "./constants";

export interface ShelfItemSummary {
  id: string;
  status: ShelfStatus;
  currentProgress: number;
  updatedAt: string;
  work: {
    id: string;
    type: WorkType;
    title: string;
    author: string | null;
    coverUrl: string | null;
    total: number | null;
    unit: WorkUnit;
    publicationStatus: PublicationStatus | null;
  };
}

export interface ShelfItemDetail extends ShelfItemSummary {
  startedAt: string | null;
  finishedAt: string | null;
  work: ShelfItemSummary["work"] & {
    source: "google_books" | "anilist" | "manual";
    isbn: string | null;
  };
  logs: {
    id: string;
    fromValue: number;
    toValue: number;
    createdAt: string;
  }[];
}

/**
 * Busca todos os itens da estante do perfil autenticado ordenados pela atividade mais recente.
 */
export async function getShelfItemsForProfile(
  profileId: string
): Promise<ShelfItemSummary[]> {
  const db = getDb();

  const rows = await db
    .select({
      id: shelfItems.id,
      status: shelfItems.status,
      currentProgress: shelfItems.currentProgress,
      updatedAt: shelfItems.updatedAt,
      work: {
        id: works.id,
        type: works.type,
        title: works.title,
        author: works.author,
        coverUrl: works.coverUrl,
        total: works.total,
        unit: works.unit,
        publicationStatus: works.publicationStatus,
      },
    })
    .from(shelfItems)
    .innerJoin(works, eq(shelfItems.workId, works.id))
    .where(eq(shelfItems.profileId, profileId))
    .orderBy(desc(shelfItems.updatedAt));

  return rows.map((row) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

/**
 * Busca os detalhes completos de um item da estante + histórico de progresso (`progress_logs`),
 * garantindo no servidor que o item pertence ao perfil logado.
 */
export async function getShelfItemDetailForProfile(
  shelfItemId: string,
  profileId: string
): Promise<ShelfItemDetail | null> {
  if (!isValidUuid(shelfItemId)) {
    return null;
  }

  const db = getDb();

  const [item] = await db
    .select({
      id: shelfItems.id,
      status: shelfItems.status,
      currentProgress: shelfItems.currentProgress,
      startedAt: shelfItems.startedAt,
      finishedAt: shelfItems.finishedAt,
      updatedAt: shelfItems.updatedAt,
      work: {
        id: works.id,
        type: works.type,
        title: works.title,
        author: works.author,
        coverUrl: works.coverUrl,
        total: works.total,
        unit: works.unit,
        publicationStatus: works.publicationStatus,
        source: works.source,
        isbn: works.isbn,
      },
    })
    .from(shelfItems)
    .innerJoin(works, eq(shelfItems.workId, works.id))
    .where(
      and(eq(shelfItems.id, shelfItemId), eq(shelfItems.profileId, profileId))
    )
    .limit(1);

  if (!item) {
    return null;
  }

  const logs = await db
    .select({
      id: progressLogs.id,
      fromValue: progressLogs.fromValue,
      toValue: progressLogs.toValue,
      createdAt: progressLogs.createdAt,
    })
    .from(progressLogs)
    .where(eq(progressLogs.shelfItemId, item.id))
    .orderBy(desc(progressLogs.createdAt))
    .limit(20);

  return {
    id: item.id,
    status: item.status,
    currentProgress: item.currentProgress,
    startedAt: item.startedAt ? item.startedAt.toISOString() : null,
    finishedAt: item.finishedAt ? item.finishedAt.toISOString() : null,
    updatedAt: item.updatedAt.toISOString(),
    work: item.work,
    logs: logs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}
