import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { progressLogs, shelfItems, works } from "@/lib/db/schema";
import {
  isValidUuid,
  parseSafeCoverUrl,
  PUBLICATION_STATUSES,
  SHELF_STATUSES,
  WORK_UNITS,
  type PublicationStatus,
  type ShelfStatus,
  type WorkUnit,
} from "@/lib/shelf/constants";
import { getShelfItemDetailForProfile } from "@/lib/shelf/queries";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[]
): value is T {
  return typeof value === "string" && allowed.includes(value as T);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { ok: false, error: "Item inválido." },
      { status: 400 }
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

  const db = getDb();

  const [existing] = await db
    .select({
      id: shelfItems.id,
      workId: shelfItems.workId,
      status: shelfItems.status,
      currentProgress: shelfItems.currentProgress,
      rating: shelfItems.rating,
      isFavorite: shelfItems.isFavorite,
      notes: shelfItems.notes,
      startedAt: shelfItems.startedAt,
      finishedAt: shelfItems.finishedAt,
      workTitle: works.title,
      workAuthor: works.author,
      workCoverUrl: works.coverUrl,
      workTotal: works.total,
      workUnit: works.unit,
      workPublicationStatus: works.publicationStatus,
    })
    .from(shelfItems)
    .innerJoin(works, eq(shelfItems.workId, works.id))
    .where(and(eq(shelfItems.id, id), eq(shelfItems.profileId, profile.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Item não encontrado na sua estante." },
      { status: 404 }
    );
  }

  // Campos editáveis da obra associada.
  let nextTitle = existing.workTitle;
  if (body.title !== undefined) {
    const trimmed = typeof body.title === "string" ? body.title.trim() : "";
    if (!trimmed) {
      return NextResponse.json(
        { ok: false, error: "O título não pode ficar vazio." },
        { status: 400 }
      );
    }
    nextTitle = trimmed.slice(0, 200);
  }

  let nextAuthor = existing.workAuthor;
  if (body.author !== undefined) {
    const trimmed = typeof body.author === "string" ? body.author.trim() : "";
    nextAuthor = trimmed ? trimmed.slice(0, 160) : null;
  }

  let nextCoverUrl = existing.workCoverUrl;
  if (body.coverUrl !== undefined) {
    const coverCheck = parseSafeCoverUrl(body.coverUrl);
    if (!coverCheck.ok) {
      return NextResponse.json(
        { ok: false, error: coverCheck.error },
        { status: 400 }
      );
    }
    nextCoverUrl = coverCheck.value;
  }

  let nextTotal = existing.workTotal;
  if (body.total !== undefined) {
    if (body.total === null || body.total === "") {
      nextTotal = null;
    } else {
      const parsedTotal = Number(body.total);
      if (!Number.isInteger(parsedTotal) || parsedTotal <= 0) {
        return NextResponse.json(
          { ok: false, error: "O total deve ser um inteiro positivo." },
          { status: 400 }
        );
      }
      nextTotal = parsedTotal;
    }
  }

  const nextUnit: WorkUnit = isOneOf(body.unit, WORK_UNITS)
    ? body.unit
    : existing.workUnit;

  let nextPublicationStatus: PublicationStatus | null =
    existing.workPublicationStatus;
  if (body.publicationStatus !== undefined) {
    if (body.publicationStatus === null || body.publicationStatus === "") {
      nextPublicationStatus = null;
    } else if (isOneOf(body.publicationStatus, PUBLICATION_STATUSES)) {
      nextPublicationStatus = body.publicationStatus;
    } else {
      return NextResponse.json(
        { ok: false, error: "Status de publicação inválido." },
        { status: 400 }
      );
    }
  }

  // Cálculo do próximo progresso.
  let rawProgress = existing.currentProgress;
  const hasExplicitProgress =
    body.currentProgress !== undefined || body.progressDelta !== undefined;

  if (body.progressDelta !== undefined) {
    const delta = Number(body.progressDelta);
    if (!Number.isInteger(delta)) {
      return NextResponse.json(
        { ok: false, error: "Incremento de progresso inválido." },
        { status: 400 }
      );
    }
    rawProgress = existing.currentProgress + delta;
  } else if (body.currentProgress !== undefined) {
    const parsedProgress = Number(body.currentProgress);
    if (!Number.isInteger(parsedProgress) || parsedProgress < 0) {
      return NextResponse.json(
        { ok: false, error: "Progresso inválido." },
        { status: 400 }
      );
    }
    rawProgress = parsedProgress;
  }

  let nextProgress = Math.max(0, rawProgress);
  if (nextTotal !== null && nextTotal > 0) {
    nextProgress = Math.min(nextProgress, nextTotal);
  }

  // Transições consistentes de status e datas.
  let nextStatus: ShelfStatus = existing.status;
  if (body.status !== undefined) {
    if (!isOneOf(body.status, SHELF_STATUSES)) {
      return NextResponse.json(
        { ok: false, error: "Status da estante inválido." },
        { status: 400 }
      );
    }
    nextStatus = body.status;
    if (
      nextStatus === "done" &&
      !hasExplicitProgress &&
      nextTotal !== null &&
      nextTotal > 0 &&
      nextProgress < nextTotal
    ) {
      nextProgress = nextTotal;
    }
  } else if (nextProgress > existing.currentProgress) {
    if (existing.status === "want") {
      nextStatus = "reading";
    }
    if (nextTotal !== null && nextTotal > 0 && nextProgress >= nextTotal) {
      nextStatus = "done";
    }
  }

  const now = new Date();
  const nextStartedAt =
    existing.startedAt ??
    (nextStatus === "reading" || nextStatus === "done" || nextProgress > 0
      ? now
      : null);

  const nextFinishedAt =
    nextStatus === "done" ? existing.finishedAt ?? now : null;

  let nextRating = existing.rating;
  if (body.rating !== undefined) {
    if (body.rating === null) {
      nextRating = null;
    } else {
      const parsedRating = Number(body.rating);
      if (
        !Number.isInteger(parsedRating) ||
        parsedRating < 1 ||
        parsedRating > 5
      ) {
        return NextResponse.json(
          { ok: false, error: "A avaliação deve ser entre 1 e 5 estrelas." },
          { status: 400 }
        );
      }
      nextRating = parsedRating;
    }
  }

  let nextIsFavorite = existing.isFavorite;
  if (body.isFavorite !== undefined) {
    if (typeof body.isFavorite !== "boolean") {
      return NextResponse.json(
        { ok: false, error: "Valor de favorito inválido." },
        { status: 400 }
      );
    }
    nextIsFavorite = body.isFavorite;
  }

  let nextNotes = existing.notes;
  if (body.notes !== undefined) {
    if (body.notes === null) {
      nextNotes = null;
    } else if (typeof body.notes === "string") {
      const trimmed = body.notes.trim();
      nextNotes = trimmed ? trimmed.slice(0, 4000) : null;
    } else {
      return NextResponse.json(
        { ok: false, error: "Formato de anotação inválido." },
        { status: 400 }
      );
    }
  }

  const workChanged =
    nextTitle !== existing.workTitle ||
    nextAuthor !== existing.workAuthor ||
    nextCoverUrl !== existing.workCoverUrl ||
    nextTotal !== existing.workTotal ||
    nextUnit !== existing.workUnit ||
    nextPublicationStatus !== existing.workPublicationStatus;

  const progressChanged = nextProgress !== existing.currentProgress;

  const queries = [
    ...(workChanged
      ? [
          db
            .update(works)
            .set({
              title: nextTitle,
              author: nextAuthor,
              coverUrl: nextCoverUrl,
              total: nextTotal,
              unit: nextUnit,
              publicationStatus: nextPublicationStatus,
            })
            .where(eq(works.id, existing.workId)),
        ]
      : []),
    db
      .update(shelfItems)
      .set({
        status: nextStatus,
        currentProgress: nextProgress,
        rating: nextRating,
        isFavorite: nextIsFavorite,
        notes: nextNotes,
        startedAt: nextStartedAt,
        finishedAt: nextFinishedAt,
        updatedAt: now,
      })
      .where(and(eq(shelfItems.id, existing.id), eq(shelfItems.profileId, profile.id))),
    ...(progressChanged
      ? [
          db.insert(progressLogs).values({
            shelfItemId: existing.id,
            fromValue: existing.currentProgress,
            toValue: nextProgress,
          }),
        ]
      : []),
  ] as const;

  // `db.batch` exige tupla não-vazia em TypeScript.
  const [firstQuery, ...restQueries] = queries;
  await db.batch([firstQuery, ...restQueries]);

  const updated = await getShelfItemDetailForProfile(existing.id, profile.id);
  return NextResponse.json(
    { ok: true, item: updated },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { ok: false, error: "Item inválido." },
      { status: 400 }
    );
  }

  const db = getDb();
  const deleted = await db
    .delete(shelfItems)
    .where(and(eq(shelfItems.id, id), eq(shelfItems.profileId, profile.id)))
    .returning({ id: shelfItems.id });

  if (deleted.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Item não encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
