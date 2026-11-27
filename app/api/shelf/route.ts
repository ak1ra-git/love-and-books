import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { progressLogs, shelfItems, works } from "@/lib/db/schema";
import {
  getDefaultUnitForType,
  parseSafeCoverUrl,
  PUBLICATION_STATUSES,
  SHELF_STATUSES,
  WORK_TYPES,
  WORK_UNITS,
  type PublicationStatus,
  type ShelfStatus,
  type WorkType,
  type WorkUnit,
} from "@/lib/shelf/constants";
import { getShelfItemsForProfile } from "@/lib/shelf/queries";

const WORK_SOURCES = ["google_books", "anilist", "manual"] as const;
type WorkSource = (typeof WORK_SOURCES)[number];

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[]
): value is T {
  return typeof value === "string" && allowed.includes(value as T);
}

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  const items = await getShelfItemsForProfile(profile.id);
  return NextResponse.json(
    { ok: true, items },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requisição inválida." },
      { status: 400 }
    );
  }

  const source: WorkSource = isOneOf(body.source, WORK_SOURCES)
    ? body.source
    : "manual";
  const externalIdRaw =
    typeof body.externalId === "string" ? body.externalId.trim() : "";
  const externalId = source === "manual" ? null : externalIdRaw || null;

  if (source !== "manual" && !externalId) {
    return NextResponse.json(
      { ok: false, error: "Identificador externo ausente." },
      { status: 400 }
    );
  }

  const type: WorkType = isOneOf(body.type, WORK_TYPES) ? body.type : "book";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json(
      { ok: false, error: "Informe o título da obra." },
      { status: 400 }
    );
  }
  if (title.length > 200) {
    return NextResponse.json(
      { ok: false, error: "O título pode ter no máximo 200 caracteres." },
      { status: 400 }
    );
  }

  const authorRaw = typeof body.author === "string" ? body.author.trim() : "";
  const author = authorRaw.length > 0 ? authorRaw.slice(0, 160) : null;

  const isbnRaw = typeof body.isbn === "string" ? body.isbn.trim() : "";
  const isbn = isbnRaw.length > 0 ? isbnRaw.slice(0, 32) : null;

  const synopsisRaw =
    typeof body.synopsis === "string" ? body.synopsis.trim() : "";
  const synopsis = synopsisRaw.length > 0 ? synopsisRaw.slice(0, 4000) : null;

  const publisherRaw =
    typeof body.publisher === "string" ? body.publisher.trim() : "";
  const publisher = publisherRaw.length > 0 ? publisherRaw.slice(0, 160) : null;

  const publishedYearRaw =
    typeof body.publishedYear === "string" ? body.publishedYear.trim() : "";
  const publishedYear =
    publishedYearRaw.length > 0 ? publishedYearRaw.slice(0, 16) : null;

  const coverCheck = parseSafeCoverUrl(body.coverUrl);
  if (!coverCheck.ok) {
    return NextResponse.json(
      { ok: false, error: coverCheck.error },
      { status: 400 }
    );
  }

  const unit: WorkUnit = isOneOf(body.unit, WORK_UNITS)
    ? body.unit
    : getDefaultUnitForType(type);

  const status: ShelfStatus = isOneOf(body.status, SHELF_STATUSES)
    ? body.status
    : "reading";

  const publicationStatus: PublicationStatus | null = isOneOf(
    body.publicationStatus,
    PUBLICATION_STATUSES
  )
    ? body.publicationStatus
    : null;

  let total: number | null = null;
  if (
    body.total !== null &&
    body.total !== undefined &&
    body.total !== ""
  ) {
    const parsedTotal = Number(body.total);
    if (!Number.isInteger(parsedTotal) || parsedTotal <= 0) {
      return NextResponse.json(
        { ok: false, error: "O total deve ser um número inteiro positivo." },
        { status: 400 }
      );
    }
    total = parsedTotal;
  }

  let currentProgress = 0;
  if (
    body.currentProgress !== null &&
    body.currentProgress !== undefined &&
    body.currentProgress !== ""
  ) {
    const parsedProgress = Number(body.currentProgress);
    if (!Number.isInteger(parsedProgress) || parsedProgress < 0) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "O progresso atual deve ser um número inteiro maior ou igual a zero.",
        },
        { status: 400 }
      );
    }
    currentProgress = parsedProgress;
  }

  if (status === "done" && total !== null && currentProgress === 0) {
    currentProgress = total;
  }
  if (total !== null) {
    currentProgress = Math.min(currentProgress, total);
  }

  const now = new Date();
  const shelfItemId = randomUUID();
  const startedAt =
    status === "reading" || status === "done" || currentProgress > 0
      ? now
      : null;
  const finishedAt = status === "done" ? now : null;

  try {
    const db = getDb();
    let workId: string;

    if (source !== "manual" && externalId) {
      // Cache compartilhado na tabela `works`: se os dois do casal lerem a mesma obra,
      // ela fica em um único registro e apenas os `shelf_items` são individuais.
      const [upsertedWork] = await db
        .insert(works)
        .values({
          type,
          title,
          author,
          coverUrl: coverCheck.value,
          source,
          externalId,
          isbn,
          total,
          unit,
          publicationStatus,
          synopsis,
          publisher,
          publishedYear,
        })
        .onConflictDoUpdate({
          target: [works.source, works.externalId],
          set: {
            title,
            author,
            coverUrl: coverCheck.value,
            isbn,
            total,
            publicationStatus,
            synopsis,
            publisher,
            publishedYear,
          },
        })
        .returning({ id: works.id });

      workId = upsertedWork.id;

      const [existingShelf] = await db
        .select({ id: shelfItems.id })
        .from(shelfItems)
        .where(
          and(
            eq(shelfItems.profileId, profile.id),
            eq(shelfItems.workId, workId)
          )
        )
        .limit(1);

      if (existingShelf) {
        return NextResponse.json(
          {
            ok: false,
            error: "Esta obra já está na sua estante.",
            existingShelfItemId: existingShelf.id,
          },
          { status: 409 }
        );
      }

      const insertShelf = db.insert(shelfItems).values({
        id: shelfItemId,
        profileId: profile.id,
        workId,
        status,
        currentProgress,
        startedAt,
        finishedAt,
        updatedAt: now,
      });

      if (currentProgress > 0) {
        await db.batch([
          insertShelf,
          db.insert(progressLogs).values({
            shelfItemId,
            fromValue: 0,
            toValue: currentProgress,
          }),
        ]);
      } else {
        await insertShelf;
      }

      return NextResponse.json({ ok: true, shelfItemId }, { status: 201 });
    }

    // Cadastro manual (`source === "manual"`): cria obra nova e item da estante em lote.
    workId = randomUUID();
    const insertWork = db.insert(works).values({
      id: workId,
      type,
      title,
      author,
      coverUrl: coverCheck.value,
      source: "manual",
      externalId: null,
      isbn,
      total,
      unit,
      publicationStatus,
      synopsis,
      publisher,
      publishedYear,
    });

    const insertShelf = db.insert(shelfItems).values({
      id: shelfItemId,
      profileId: profile.id,
      workId,
      status,
      currentProgress,
      startedAt,
      finishedAt,
      updatedAt: now,
    });

    if (currentProgress > 0) {
      await db.batch([
        insertWork,
        insertShelf,
        db.insert(progressLogs).values({
          shelfItemId,
          fromValue: 0,
          toValue: currentProgress,
        }),
      ]);
    } else {
      await db.batch([insertWork, insertShelf]);
    }

    return NextResponse.json({ ok: true, shelfItemId }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao salvar obra na estante.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
