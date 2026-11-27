import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { profiles, shelfItems, works } from "@/lib/db/schema";
import { getSaoPauloTodayParts, toSaoPauloDateKey } from "@/lib/goals/analytics";
import {
  SHELF_STATUS_LABELS,
  WORK_TYPE_LABELS,
  WORK_UNIT_META,
} from "@/lib/shelf/constants";

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '""';
  }
  const str = String(value);
  // Neutraliza eventual prefixo de fórmula em planilhas (=, +, -, @) e escapa aspas.
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Exporta a estante do casal em CSV UTF-8 com BOM para abertura correta no Excel.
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
  const rows = await db
    .select({
      profileName: profiles.name,
      title: works.title,
      author: works.author,
      type: works.type,
      status: shelfItems.status,
      currentProgress: shelfItems.currentProgress,
      total: works.total,
      unit: works.unit,
      rating: shelfItems.rating,
      isFavorite: shelfItems.isFavorite,
      isbn: works.isbn,
      source: works.source,
      startedAt: shelfItems.startedAt,
      finishedAt: shelfItems.finishedAt,
      notes: shelfItems.notes,
    })
    .from(shelfItems)
    .innerJoin(profiles, eq(shelfItems.profileId, profiles.id))
    .innerJoin(works, eq(shelfItems.workId, works.id))
    .orderBy(asc(profiles.name), asc(works.title));

  const headers = [
    "Perfil",
    "Título",
    "Autor",
    "Tipo",
    "Status",
    "Progresso",
    "Total",
    "Unidade",
    "Nota (1-5)",
    "Favorita",
    "ISBN",
    "Origem",
    "Início",
    "Conclusão",
    "Anotações",
  ];

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) =>
      [
        row.profileName,
        row.title,
        row.author ?? "",
        WORK_TYPE_LABELS[row.type],
        SHELF_STATUS_LABELS[row.status],
        row.currentProgress,
        row.total ?? "",
        WORK_UNIT_META[row.unit].plural,
        row.rating ?? "",
        row.isFavorite ? "Sim" : "Não",
        row.isbn ?? "",
        row.source,
        row.startedAt ? toSaoPauloDateKey(row.startedAt) : "",
        row.finishedAt ? toSaoPauloDateKey(row.finishedAt) : "",
        row.notes ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  // Prefixo BOM (\uFEFF) garante que o Excel reconheça UTF-8 e acentos automaticamente.
  const csvContent = "\uFEFF" + lines.join("\r\n");
  const { dateKey } = getSaoPauloTodayParts();

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="story-and-books-estante-${dateKey}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
