import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { APP_NAME, APP_VERSION } from "@/lib/constants";
import { getDb } from "@/lib/db/client";
import {
  duoComments,
  duoReadings,
  goals,
  profiles,
  progressLogs,
  quotes,
  recommendations,
  shelfItems,
  works,
} from "@/lib/db/schema";
import { getSaoPauloTodayParts } from "@/lib/goals/analytics";

/**
 * Exporta todos os dados de leitura do casal em JSON para backup.
 * Nunca inclui `app_settings` (hash do PIN / session_version) nem `pin_attempts`.
 */
export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  const db = getDb();
  const [
    profileRows,
    workRows,
    shelfRows,
    logRows,
    quoteRows,
    goalRows,
    recommendationRows,
    duoReadingRows,
    duoCommentRows,
  ] = await Promise.all([
    db.select().from(profiles).orderBy(asc(profiles.createdAt)),
    db.select().from(works).orderBy(asc(works.createdAt)),
    db.select().from(shelfItems).orderBy(asc(shelfItems.createdAt)),
    db.select().from(progressLogs).orderBy(asc(progressLogs.createdAt)),
    db.select().from(quotes).orderBy(asc(quotes.createdAt)),
    db.select().from(goals).orderBy(asc(goals.createdAt)),
    db.select().from(recommendations).orderBy(asc(recommendations.createdAt)),
    db.select().from(duoReadings).orderBy(asc(duoReadings.createdAt)),
    db.select().from(duoComments).orderBy(asc(duoComments.createdAt)),
  ]);

  const { dateKey } = getSaoPauloTodayParts();
  const payload = {
    formatVersion: 1,
    app: APP_NAME,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      profiles: profileRows,
      works: workRows,
      shelfItems: shelfRows,
      progressLogs: logRows,
      quotes: quoteRows,
      goals: goalRows,
      recommendations: recommendationRows,
      duoReadings: duoReadingRows,
      duoComments: duoCommentRows,
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="story-and-books-backup-${dateKey}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
