import { and, eq, ne } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { profiles, recommendations, works } from "@/lib/db/schema";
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

  const messageRaw =
    typeof body.message === "string" ? body.message.trim() : "";
  const message = messageRaw ? messageRaw.slice(0, 400) : null;

  const db = getDb();

  const [[partner], [workRow]] = await Promise.all([
    db
      .select({ id: profiles.id, name: profiles.name })
      .from(profiles)
      .where(ne(profiles.id, profile.id))
      .limit(1),
    db.select({ id: works.id }).from(works).where(eq(works.id, workId)).limit(1),
  ]);

  if (!partner) {
    return NextResponse.json(
      { ok: false, error: "Outro perfil do casal não encontrado." },
      { status: 404 }
    );
  }

  if (!workRow) {
    return NextResponse.json(
      { ok: false, error: "Obra não encontrada." },
      { status: 404 }
    );
  }

  const [existingPending] = await db
    .select({ id: recommendations.id })
    .from(recommendations)
    .where(
      and(
        eq(recommendations.fromProfileId, profile.id),
        eq(recommendations.toProfileId, partner.id),
        eq(recommendations.workId, workRow.id),
        eq(recommendations.status, "new")
      )
    )
    .limit(1);

  if (existingPending) {
    return NextResponse.json(
      {
        ok: false,
        error: `Você já indicou essa obra para ${partner.name}.`,
      },
      { status: 409 }
    );
  }

  const [created] = await db
    .insert(recommendations)
    .values({
      fromProfileId: profile.id,
      toProfileId: partner.id,
      workId: workRow.id,
      message,
      status: "new",
    })
    .returning({ id: recommendations.id });

  return NextResponse.json(
    {
      ok: true,
      id: created.id,
      partnerName: partner.name,
    },
    { status: 201 }
  );
}
