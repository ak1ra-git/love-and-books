import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  duoReadings,
  goals,
  profiles,
  progressLogs,
  quotes,
  recommendations,
  shelfItems,
  works,
} from "@/lib/db/schema";
import {
  getSaoPauloTodayParts,
  toSaoPauloDateKey,
} from "@/lib/goals/analytics";
import {
  calculateProgressPercent,
  isValidUuid,
  type PublicationStatus,
  type ShelfStatus,
  type WorkType,
  type WorkUnit,
} from "./constants";

export interface ShelfQuote {
  id: string;
  text: string;
  location: string | null;
  isFavorite: boolean;
  createdAt: string;
}

export interface NotebookQuote extends ShelfQuote {
  shelfItemId: string;
  workTitle: string;
  workAuthor: string | null;
}

export interface ShelfItemSummary {
  id: string;
  status: ShelfStatus;
  currentProgress: number;
  rating: number | null;
  isFavorite: boolean;
  finishedAt?: string | null;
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
  notes: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  work: ShelfItemSummary["work"] & {
    source: "google_books" | "anilist" | "manual";
    isbn: string | null;
    synopsis: string | null;
    publisher: string | null;
    publishedYear: string | null;
  };
  logs: {
    id: string;
    fromValue: number;
    toValue: number;
    createdAt: string;
  }[];
  quotes: ShelfQuote[];
}

export interface PartnerReadingSnapshot {
  profileId: string;
  name: string;
  color: "purple" | "yellow";
  currentTitle: string | null;
  currentPercent: number | null;
  currentProgressText: string | null;
}

export interface DashboardRecommendationItem {
  id: string;
  fromName: string;
  workTitle: string;
  workAuthor: string | null;
  workCoverUrl: string | null;
  workType: WorkType;
}

export interface DashboardData {
  items: ShelfItemSummary[];
  stats: {
    total: number;
    reading: number;
    done: number;
    want: number;
  };
  goal: {
    year: number;
    target: number;
    doneCount: number;
  };
  partners: PartnerReadingSnapshot[];
  recommendations: DashboardRecommendationItem[];
  activeDuo: {
    id: string;
    title: string;
    author: string | null;
    combinedPercent: number | null;
  } | null;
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
      rating: shelfItems.rating,
      isFavorite: shelfItems.isFavorite,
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
      },
    })
    .from(shelfItems)
    .innerJoin(works, eq(shelfItems.workId, works.id))
    .where(eq(shelfItems.profileId, profileId))
    .orderBy(desc(shelfItems.updatedAt));

  return rows.map((row) => ({
    ...row,
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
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
      rating: shelfItems.rating,
      isFavorite: shelfItems.isFavorite,
      notes: shelfItems.notes,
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
        synopsis: works.synopsis,
        publisher: works.publisher,
        publishedYear: works.publishedYear,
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

  const [logs, itemQuotes] = await Promise.all([
    db
      .select({
        id: progressLogs.id,
        fromValue: progressLogs.fromValue,
        toValue: progressLogs.toValue,
        createdAt: progressLogs.createdAt,
      })
      .from(progressLogs)
      .where(eq(progressLogs.shelfItemId, item.id))
      .orderBy(desc(progressLogs.createdAt))
      .limit(20),
    db
      .select({
        id: quotes.id,
        text: quotes.text,
        location: quotes.location,
        isFavorite: quotes.isFavorite,
        createdAt: quotes.createdAt,
      })
      .from(quotes)
      .where(eq(quotes.shelfItemId, item.id))
      .orderBy(desc(quotes.createdAt)),
  ]);

  return {
    id: item.id,
    status: item.status,
    currentProgress: item.currentProgress,
    rating: item.rating,
    isFavorite: item.isFavorite,
    notes: item.notes,
    startedAt: item.startedAt ? item.startedAt.toISOString() : null,
    finishedAt: item.finishedAt ? item.finishedAt.toISOString() : null,
    updatedAt: item.updatedAt.toISOString(),
    work: item.work,
    logs: logs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
    quotes: itemQuotes.map((q) => ({
      ...q,
      createdAt: q.createdAt.toISOString(),
    })),
  };
}

/**
 * Busca todas as frases e citações salvas pelo perfil para o caderno em `/anotacoes`.
 */
export async function getQuotesNotebookForProfile(
  profileId: string
): Promise<NotebookQuote[]> {
  const db = getDb();

  const rows = await db
    .select({
      id: quotes.id,
      text: quotes.text,
      location: quotes.location,
      isFavorite: quotes.isFavorite,
      createdAt: quotes.createdAt,
      shelfItemId: shelfItems.id,
      workTitle: works.title,
      workAuthor: works.author,
    })
    .from(quotes)
    .innerJoin(shelfItems, eq(quotes.shelfItemId, shelfItems.id))
    .innerJoin(works, eq(shelfItems.workId, works.id))
    .where(eq(shelfItems.profileId, profileId))
    .orderBy(desc(quotes.createdAt));

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

/**
 * Reúne os dados reais do Dashboard inicial (Início) a partir do Postgres.
 */
export async function getDashboardData(
  profileId: string
): Promise<DashboardData> {
  const db = getDb();
  const { year: currentYear } = getSaoPauloTodayParts();

  const [
    myItems,
    allProfiles,
    allReadingItems,
    goalRow,
    receivedRecs,
    duoRow,
  ] = await Promise.all([
    getShelfItemsForProfile(profileId),
    db
      .select({
        id: profiles.id,
        name: profiles.name,
        color: profiles.color,
      })
      .from(profiles)
      .orderBy(asc(profiles.createdAt)),
    db
      .select({
        profileId: shelfItems.profileId,
        currentProgress: shelfItems.currentProgress,
        workTitle: works.title,
        workTotal: works.total,
        workUnit: works.unit,
      })
      .from(shelfItems)
      .innerJoin(works, eq(shelfItems.workId, works.id))
      .where(eq(shelfItems.status, "reading"))
      .orderBy(desc(shelfItems.updatedAt)),
    db
      .select({ target: goals.target })
      .from(goals)
      .where(
        and(eq(goals.profileId, profileId), eq(goals.year, currentYear))
      )
      .limit(1),
    db
      .select({
        id: recommendations.id,
        fromName: profiles.name,
        workTitle: works.title,
        workAuthor: works.author,
        workCoverUrl: works.coverUrl,
        workType: works.type,
      })
      .from(recommendations)
      .innerJoin(profiles, eq(recommendations.fromProfileId, profiles.id))
      .innerJoin(works, eq(recommendations.workId, works.id))
      .where(
        and(
          eq(recommendations.toProfileId, profileId),
          eq(recommendations.status, "new")
        )
      )
      .orderBy(desc(recommendations.createdAt))
      .limit(3),
    db
      .select({
        id: duoReadings.id,
        workId: works.id,
        title: works.title,
        author: works.author,
        total: works.total,
      })
      .from(duoReadings)
      .innerJoin(works, eq(duoReadings.workId, works.id))
      .where(eq(duoReadings.isActive, true))
      .orderBy(desc(duoReadings.createdAt))
      .limit(1),
  ]);

  const stats = {
    total: myItems.length,
    reading: myItems.filter((i) => i.status === "reading").length,
    done: myItems.filter((i) => i.status === "done").length,
    want: myItems.filter((i) => i.status === "want").length,
  };

  const partners: PartnerReadingSnapshot[] = allProfiles.map((p) => {
    const active = allReadingItems.find((r) => r.profileId === p.id);
    if (!active) {
      return {
        profileId: p.id,
        name: p.name,
        color: p.color,
        currentTitle: null,
        currentPercent: null,
        currentProgressText: null,
      };
    }

    const percent = calculateProgressPercent(
      active.currentProgress,
      active.workTotal
    );
    const shortUnit =
      active.workUnit === "chapter"
        ? "Cap."
        : active.workUnit === "volume"
          ? "Vol."
          : "Pág.";

    return {
      profileId: p.id,
      name: p.name,
      color: p.color,
      currentTitle: active.workTitle,
      currentPercent: percent,
      currentProgressText: active.workTotal
        ? `${shortUnit} ${active.currentProgress} de ${active.workTotal}`
        : `${shortUnit} ${active.currentProgress}`,
    };
  });

  let activeDuo: DashboardData["activeDuo"] = null;
  if (duoRow[0]) {
    const duo = duoRow[0];
    const duoShelfRows = await db
      .select({ currentProgress: shelfItems.currentProgress })
      .from(shelfItems)
      .where(eq(shelfItems.workId, duo.workId));

    let combinedPercent: number | null = null;
    if (duo.total && duo.total > 0 && duoShelfRows.length > 0) {
      const avg =
        duoShelfRows.reduce((acc, row) => acc + row.currentProgress, 0) /
        duoShelfRows.length;
      combinedPercent = Math.min(100, Math.round((avg / duo.total) * 100));
    }

    activeDuo = {
      id: duo.id,
      title: duo.title,
      author: duo.author,
      combinedPercent,
    };
  }

  const doneInCurrentYear = myItems.filter((item) => {
    if (item.status !== "done") return false;
    const refIso = item.finishedAt ?? item.updatedAt;
    const itemYear = Number(toSaoPauloDateKey(new Date(refIso)).slice(0, 4));
    return itemYear === currentYear;
  }).length;

  return {
    items: myItems,
    stats,
    goal: {
      year: currentYear,
      target: goalRow[0]?.target ?? 12,
      doneCount: doneInCurrentYear,
    },
    partners,
    recommendations: receivedRecs,
    activeDuo,
  };
}
