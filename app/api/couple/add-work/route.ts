import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { shelfItems, works } from "@/lib/db/schema";
import { isValidUuid, SHELF_STATUSES, type ShelfStatus } from "@/lib/shelf/constants";

/**
 * Copia uma obra já existente no catálogo (ex.: da estante do parceiro) para a estante do perfil atual.
 */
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

  const workId = typeof body.workId === "string" ? body.workId.trim() : "";
  if (!isValidUuid(workId)) {
    return NextResponse.json(
      { ok: false, error: "Obra inválida." },
      { status: 400 }
    );
  }

  const status: ShelfStatus =
    typeof body.status === "string" &&
    SHELF_STATUSES.includes(body.status as ShelfStatus)
      ? (body.status as ShelfStatus)
      : "want";

  const db = getDb();
  const [workRow] = await db
    .select({ id: works.id })
    .from(works)
    .where(eq(works.id, workId))
    .limit(1);

  if (!workRow) {
    return NextResponse.json(
      { ok: false, error: "Obra não encontrada." },
      { status: 404 }
    );
  }

  const [existing] = await db
    .select({ id: shelfItems.id })
    .from(shelfItems)
    .where(
      and(
        eq(shelfItems.profileId, profile.id),
        eq(shelfItems.workId, workRow.id)
      )
    )
    .limit(1);

  if (existing) {
    return NextResponse.json(
      {
        ok: true,
        shelfItemId: existing.id,
        alreadyExists: true,
      },
      { status: 200 }
    );
  }

  const [created] = await db
    .insert(shelfItems)
    .values({
      profileId: profile.id,
      workId: workRow.id,
      status,
      currentProgress: 0,
      startedAt: status === "reading" ? new Date() : null,
    })
    .returning({ id: shelfItems.id });

  return NextResponse.json(
    { ok: true, shelfItemId: created.id, alreadyExists: false },
    { status: 201 }
  );
}
