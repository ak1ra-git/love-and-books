import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  goals,
  progressLogs,
  quotes,
  shelfItems,
  works,
} from "@/lib/db/schema";
import type { WorkType, WorkUnit } from "@/lib/shelf/constants";

const SAO_PAULO_TZ = "America/Sao_Paulo";

const spDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SAO_PAULO_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MONTH_SHORT_LABELS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

const MONTH_FULL_LABELS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

/**
 * Converte um instante UTC para a data civil `YYYY-MM-DD` no fuso `America/Sao_Paulo`.
 */
export function toSaoPauloDateKey(date: Date): string {
  return spDateFormatter.format(date);
}

/**
 * Soma ou subtrai dias inteiros em uma chave `YYYY-MM-DD` usando calendário puro UTC,
 * sem sofrer distorção de fuso local do servidor.
 */
function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, d + deltaDays);
  const shifted = new Date(utcMs);
  const yy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getSaoPauloTodayParts(): {
  dateKey: string;
  year: number;
  month: number; // 1..12
} {
  const dateKey = toSaoPauloDateKey(new Date());
  const [y, m] = dateKey.split("-").map(Number);
  return { dateKey, year: y, month: m };
}

/**
 * Calcula sequência atual e maior sequência de dias consecutivos com avanço positivo.
 * A sequência continua viva caso o último avanço tenha sido ontem e hoje ainda não haja registro.
 */
export function computeReadingStreak(
  positiveLogDates: Date[],
  todayDateKey: string
): { currentStreak: number; longestStreak: number } {
  if (positiveLogDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const uniqueSortedDays = Array.from(
    new Set(positiveLogDates.map((d) => toSaoPauloDateKey(d)))
  ).sort();

  let longestStreak = 0;
  let running = 0;
  let prevDay: string | null = null;

  for (const day of uniqueSortedDays) {
    if (prevDay && shiftDateKey(prevDay, 1) === day) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    prevDay = day;
  }

  const daySet = new Set(uniqueSortedDays);
  const yesterdayKey = shiftDateKey(todayDateKey, -1);

  let cursor: string | null = daySet.has(todayDateKey)
    ? todayDateKey
    : daySet.has(yesterdayKey)
      ? yesterdayKey
      : null;

  let currentStreak = 0;
  while (cursor && daySet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return { currentStreak, longestStreak };
}

export interface AchievementItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
}

export interface YearReviewSummary {
  year: number;
  scope: "mine" | "couple";
  completedTotal: number;
  completedByType: Record<WorkType, number>;
  pagesRead: number;
  chaptersRead: number;
  volumesRead: number;
  monthlyBars: {
    month: number;
    label: string;
    completed: number;
    advances: number;
    totalScore: number;
  }[];
  mostActiveMonth: string | null;
  topRatedWork: {
    shelfItemId: string;
    title: string;
    author: string | null;
    rating: number;
    isMine: boolean;
  } | null;
  favoritesOfYear: {
    shelfItemId: string;
    title: string;
    type: WorkType;
    coverUrl: string | null;
    isMine: boolean;
  }[];
  randomFavoriteQuote: {
    text: string;
    location: string | null;
    workTitle: string;
  } | null;
}

export interface GoalsPageData {
  currentYear: number;
  selectedYear: number;
  selectedScope: "mine" | "couple";
  availableYears: number[];
  goal: {
    target: number;
    hasCustomGoal: boolean;
    completedInCurrentYear: number;
    remainingItems: number;
    remainingMonths: number;
    itemsPerMonthNeeded: number;
  };
  streak: {
    currentStreak: number;
    longestStreak: number;
  };
  achievements: AchievementItem[];
  yearReview: YearReviewSummary;
}

export async function getGoalsPageData(
  profileId: string,
  requestedYear?: number,
  requestedScope: "mine" | "couple" = "mine"
): Promise<GoalsPageData> {
  const db = getDb();
  const { dateKey: todayKey, year: currentYear, month: currentMonth } =
    getSaoPauloTodayParts();

  const [allShelfRows, allPositiveLogs, allQuotes, allGoals] =
    await Promise.all([
      db
        .select({
          id: shelfItems.id,
          profileId: shelfItems.profileId,
          status: shelfItems.status,
          rating: shelfItems.rating,
          isFavorite: shelfItems.isFavorite,
          finishedAt: shelfItems.finishedAt,
          updatedAt: shelfItems.updatedAt,
          workTitle: works.title,
          workAuthor: works.author,
          workType: works.type,
          workCoverUrl: works.coverUrl,
          workUnit: works.unit,
        })
        .from(shelfItems)
        .innerJoin(works, eq(shelfItems.workId, works.id))
        .orderBy(desc(shelfItems.updatedAt)),
      db
        .select({
          profileId: shelfItems.profileId,
          fromValue: progressLogs.fromValue,
          toValue: progressLogs.toValue,
          createdAt: progressLogs.createdAt,
          unit: works.unit,
        })
        .from(progressLogs)
        .innerJoin(shelfItems, eq(progressLogs.shelfItemId, shelfItems.id))
        .innerJoin(works, eq(shelfItems.workId, works.id))
        .orderBy(asc(progressLogs.createdAt)),
      db
        .select({
          profileId: shelfItems.profileId,
          text: quotes.text,
          location: quotes.location,
          isFavorite: quotes.isFavorite,
          createdAt: quotes.createdAt,
          workTitle: works.title,
        })
        .from(quotes)
        .innerJoin(shelfItems, eq(quotes.shelfItemId, shelfItems.id))
        .innerJoin(works, eq(shelfItems.workId, works.id)),
      db.select().from(goals).where(eq(goals.profileId, profileId)),
    ]);

  // Apenas avanços positivos contam como leitura efetiva.
  const positiveLogs = allPositiveLogs.filter(
    (log) => log.toValue > log.fromValue
  );
  const myPositiveLogs = positiveLogs.filter(
    (log) => log.profileId === profileId
  );

  const myShelfRows = allShelfRows.filter((row) => row.profileId === profileId);
  const myDoneRows = myShelfRows.filter((row) => row.status === "done");

  function getItemYear(row: {
    finishedAt: Date | null;
    updatedAt: Date;
  }): number {
    const refDate = row.finishedAt ?? row.updatedAt;
    return Number(toSaoPauloDateKey(refDate).slice(0, 4));
  }

  function getItemMonth(row: {
    finishedAt: Date | null;
    updatedAt: Date;
  }): number {
    const refDate = row.finishedAt ?? row.updatedAt;
    return Number(toSaoPauloDateKey(refDate).slice(5, 7));
  }

  // Anos disponíveis no seletor
  const yearsSet = new Set<number>([currentYear]);
  for (const row of allShelfRows) {
    if (row.status === "done") yearsSet.add(getItemYear(row));
  }
  for (const log of positiveLogs) {
    yearsSet.add(Number(toSaoPauloDateKey(log.createdAt).slice(0, 4)));
  }
  for (const g of allGoals) {
    yearsSet.add(g.year);
  }
  const availableYears = Array.from(yearsSet).sort((a, b) => b - a);
  const selectedYear =
    requestedYear && yearsSet.has(requestedYear) ? requestedYear : currentYear;

  // B1: Meta anual do perfil no ano atual
  const currentGoalRow = allGoals.find((g) => g.year === currentYear);
  const goalTarget = currentGoalRow?.target ?? 12;
  const completedInCurrentYear = myDoneRows.filter(
    (row) => getItemYear(row) === currentYear
  ).length;
  const remainingItems = Math.max(0, goalTarget - completedInCurrentYear);
  const remainingMonths = Math.max(1, 12 - currentMonth + 1);
  const itemsPerMonthNeeded =
    remainingItems > 0
      ? Number((remainingItems / remainingMonths).toFixed(1))
      : 0;

  // B2: Sequência de leitura no fuso America/Sao_Paulo
  const streak = computeReadingStreak(
    myPositiveLogs.map((l) => l.createdAt),
    todayKey
  );

  // B3: Conquistas dinâmicas do perfil
  const myQuotes = allQuotes.filter((q) => q.profileId === profileId);
  const doneCountByType: Record<WorkType, number> = {
    book: 0,
    ebook: 0,
    manga: 0,
    manhwa: 0,
  };
  for (const item of myDoneRows) {
    doneCountByType[item.workType] += 1;
  }

  const totalDoneAllTime = myDoneRows.length;
  const achievements: AchievementItem[] = [
    {
      id: "first_done",
      icon: "📖",
      title: "Primeira história concluída",
      description: "Conclua sua primeira obra na estante.",
      unlocked: totalDoneAllTime >= 1,
      progressCurrent: Math.min(1, totalDoneAllTime),
      progressTarget: 1,
    },
    {
      id: "done_5",
      icon: "📚",
      title: "Estante ganhando forma",
      description: "Conclua 5 obras.",
      unlocked: totalDoneAllTime >= 5,
      progressCurrent: Math.min(5, totalDoneAllTime),
      progressTarget: 5,
    },
    {
      id: "done_10",
      icon: "✨",
      title: "Ritmo constante",
      description: "Conclua 10 obras.",
      unlocked: totalDoneAllTime >= 10,
      progressCurrent: Math.min(10, totalDoneAllTime),
      progressTarget: 10,
    },
    {
      id: "done_25",
      icon: "🏛️",
      title: "Biblioteca respeitável",
      description: "Conclua 25 obras.",
      unlocked: totalDoneAllTime >= 25,
      progressCurrent: Math.min(25, totalDoneAllTime),
      progressTarget: 25,
    },
    {
      id: "streak_7",
      icon: "🔥",
      title: "Uma semana seguida",
      description: "Registre leitura por 7 dias seguidos.",
      unlocked: streak.longestStreak >= 7,
      progressCurrent: Math.min(7, streak.longestStreak),
      progressTarget: 7,
    },
    {
      id: "streak_30",
      icon: "🌙",
      title: "Hábito inabalável",
      description: "Alcance 30 dias seguidos de leitura.",
      unlocked: streak.longestStreak >= 30,
      progressCurrent: Math.min(30, streak.longestStreak),
      progressTarget: 30,
    },
    {
      id: "type_book",
      icon: "📕",
      title: "Primeiro livro",
      description: "Conclua um livro físico.",
      unlocked: doneCountByType.book >= 1,
      progressCurrent: Math.min(1, doneCountByType.book),
      progressTarget: 1,
    },
    {
      id: "type_ebook",
      icon: "📱",
      title: "Primeiro e-book",
      description: "Conclua um livro digital.",
      unlocked: doneCountByType.ebook >= 1,
      progressCurrent: Math.min(1, doneCountByType.ebook),
      progressTarget: 1,
    },
    {
      id: "type_manga",
      icon: "🗯️",
      title: "Primeiro mangá",
      description: "Conclua um mangá.",
      unlocked: doneCountByType.manga >= 1,
      progressCurrent: Math.min(1, doneCountByType.manga),
      progressTarget: 1,
    },
    {
      id: "type_manhwa",
      icon: "🎨",
      title: "Primeiro manhwa",
      description: "Conclua um manhwa.",
      unlocked: doneCountByType.manhwa >= 1,
      progressCurrent: Math.min(1, doneCountByType.manhwa),
      progressTarget: 1,
    },
    {
      id: "goal_hit",
      icon: "🏆",
      title: "Meta anual batida",
      description: `Atinja a sua meta de ${currentYear}.`,
      unlocked: completedInCurrentYear >= goalTarget,
      progressCurrent: Math.min(goalTarget, completedInCurrentYear),
      progressTarget: goalTarget,
    },
    {
      id: "quotes_100",
      icon: "✒️",
      title: "Guardião de frases",
      description: "Salve 100 frases ou citações marcantes.",
      unlocked: myQuotes.length >= 100,
      progressCurrent: Math.min(100, myQuotes.length),
      progressTarget: 100,
    },
  ];

  // B4: "Seu ano de leitura" (Meu ano vs Nosso ano)
  const scopedShelfRows =
    requestedScope === "couple" ? allShelfRows : myShelfRows;
  const scopedLogs =
    requestedScope === "couple" ? positiveLogs : myPositiveLogs;
  const scopedQuotes =
    requestedScope === "couple" ? allQuotes : myQuotes;

  const yearDoneRows = scopedShelfRows.filter(
    (row) => row.status === "done" && getItemYear(row) === selectedYear
  );

  const completedByType: Record<WorkType, number> = {
    book: 0,
    ebook: 0,
    manga: 0,
    manhwa: 0,
  };
  for (const row of yearDoneRows) {
    completedByType[row.workType] += 1;
  }

  const monthlyBars = MONTH_SHORT_LABELS.map((label, idx) => ({
    month: idx + 1,
    label,
    completed: 0,
    advances: 0,
    totalScore: 0,
  }));

  for (const row of yearDoneRows) {
    const m = getItemMonth(row);
    if (m >= 1 && m <= 12) {
      monthlyBars[m - 1].completed += 1;
      monthlyBars[m - 1].totalScore += 1;
    }
  }

  let pagesRead = 0;
  let chaptersRead = 0;
  let volumesRead = 0;

  for (const log of scopedLogs) {
    const dateKey = toSaoPauloDateKey(log.createdAt);
    const logYear = Number(dateKey.slice(0, 4));
    if (logYear !== selectedYear) continue;

    const delta = log.toValue - log.fromValue;
    const unit: WorkUnit = log.unit;
    if (unit === "page") pagesRead += delta;
    else if (unit === "chapter") chaptersRead += delta;
    else if (unit === "volume") volumesRead += delta;

    const logMonth = Number(dateKey.slice(5, 7));
    if (logMonth >= 1 && logMonth <= 12) {
      monthlyBars[logMonth - 1].advances += 1;
      monthlyBars[logMonth - 1].totalScore += 1;
    }
  }

  let mostActiveMonth: string | null = null;
  let bestScore = 0;
  for (const bar of monthlyBars) {
    if (bar.totalScore > bestScore) {
      bestScore = bar.totalScore;
      mostActiveMonth = MONTH_FULL_LABELS[bar.month - 1];
    }
  }

  const ratedInYear = scopedShelfRows
    .filter(
      (row) =>
        row.rating !== null &&
        Number(toSaoPauloDateKey(row.finishedAt ?? row.updatedAt).slice(0, 4)) ===
          selectedYear
    )
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  const topRatedWork = ratedInYear[0]
    ? {
        shelfItemId: ratedInYear[0].id,
        title: ratedInYear[0].workTitle,
        author: ratedInYear[0].workAuthor,
        rating: ratedInYear[0].rating!,
        isMine: ratedInYear[0].profileId === profileId,
      }
    : null;

  const favoritesOfYear = scopedShelfRows
    .filter(
      (row) =>
        row.isFavorite &&
        Number(toSaoPauloDateKey(row.finishedAt ?? row.updatedAt).slice(0, 4)) ===
          selectedYear
    )
    .slice(0, 6)
    .map((row) => ({
      shelfItemId: row.id,
      title: row.workTitle,
      type: row.workType,
      coverUrl: row.workCoverUrl,
      isMine: row.profileId === profileId,
    }));

  const favoriteQuotes = scopedQuotes.filter((q) => q.isFavorite);
  const pickedQuote =
    favoriteQuotes.length > 0
      ? favoriteQuotes[Math.floor(Math.random() * favoriteQuotes.length)]
      : null;

  return {
    currentYear,
    selectedYear,
    selectedScope: requestedScope,
    availableYears,
    goal: {
      target: goalTarget,
      hasCustomGoal: Boolean(currentGoalRow),
      completedInCurrentYear,
      remainingItems,
      remainingMonths,
      itemsPerMonthNeeded,
    },
    streak,
    achievements,
    yearReview: {
      year: selectedYear,
      scope: requestedScope,
      completedTotal: yearDoneRows.length,
      completedByType,
      pagesRead,
      chaptersRead,
      volumesRead,
      monthlyBars,
      mostActiveMonth,
      topRatedWork,
      favoritesOfYear,
      randomFavoriteQuote: pickedQuote
        ? {
            text: pickedQuote.text,
            location: pickedQuote.location,
            workTitle: pickedQuote.workTitle,
          }
        : null,
    },
  };
}
