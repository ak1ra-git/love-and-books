import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { recommendations, shelfItems } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/shelf/constants";

interface RouteContext {
  params: Promise<{ id: string }>;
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
      { ok: false, error: "Recomendação inválida." },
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

  const nextStatus = body.status;
  if (nextStatus !== "accepted" && nextStatus !== "dismissed") {
    return NextResponse.json(
      { ok: false, error: "Ação inválida." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [rec] = await db
    .select({
      id: recommendations.id,
      workId: recommendations.workId,
      toProfileId: recommendations.toProfileId,
    })
    .from(recommendations)
    .where(
      and(
        eq(recommendations.id, id),
        eq(recommendations.toProfileId, profile.id)
      )
    )
    .limit(1);

  if (!rec) {
    return NextResponse.json(
      { ok: false, error: "Recomendação não encontrada." },
      { status: 404 }
    );
  }

  if (nextStatus === "accepted") {
    // Atualiza a recomendação e adiciona à estante ("Quero ler") em lote atômico.
    await db.batch([
      db
        .update(recommendations)
        .set({ status: "accepted" })
        .where(eq(recommendations.id, rec.id)),
      db
        .insert(shelfItems)
        .values({
          profileId: profile.id,
          workId: rec.workId,
          status: "want",
          currentProgress: 0,
        })
        .onConflictDoNothing({
          target: [shelfItems.profileId, shelfItems.workId],
        }),
    ]);
  } else {
    await db
      .update(recommendations)
      .set({ status: "dismissed" })
      .where(eq(recommendations.id, rec.id));
  }

  return NextResponse.json({ ok: true, status: nextStatus }, { status: 200 });
}
