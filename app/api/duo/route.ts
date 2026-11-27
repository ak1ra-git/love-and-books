import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { duoReadings, shelfItems, works } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/shelf/constants";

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

  const [existingActive] = await db
    .select({ id: duoReadings.id })
    .from(duoReadings)
    .where(
      and(eq(duoReadings.workId, workRow.id), eq(duoReadings.isActive, true))
    )
    .limit(1);

  if (existingActive) {
    return NextResponse.json(
      { ok: false, error: "Essa obra já está em uma leitura em dupla ativa." },
      { status: 409 }
    );
  }

  const [created] = await db
    .insert(duoReadings)
    .values({
      workId: workRow.id,
      isActive: true,
    })
    .returning({ id: duoReadings.id });

  // Garante que quem criou a leitura em dupla já tenha a obra em sua estante.
  await db
    .insert(shelfItems)
    .values({
      profileId: profile.id,
      workId: workRow.id,
      status: "reading",
      currentProgress: 0,
      startedAt: new Date(),
    })
    .onConflictDoNothing({
      target: [shelfItems.profileId, shelfItems.workId],
    });

  return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
}
