import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { duoComments, duoReadings } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/shelf/constants";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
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
      { ok: false, error: "Leitura em dupla inválida." },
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

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json(
      { ok: false, error: "Escreva um comentário antes de enviar." },
      { status: 400 }
    );
  }
  if (text.length > 1000) {
    return NextResponse.json(
      { ok: false, error: "O comentário pode ter no máximo 1000 caracteres." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [duo] = await db
    .select({ id: duoReadings.id })
    .from(duoReadings)
    .where(eq(duoReadings.id, id))
    .limit(1);

  if (!duo) {
    return NextResponse.json(
      { ok: false, error: "Leitura em dupla não encontrada." },
      { status: 404 }
    );
  }

  const [created] = await db
    .insert(duoComments)
    .values({
      duoReadingId: duo.id,
      profileId: profile.id,
      text,
    })
    .returning();

  return NextResponse.json(
    {
      ok: true,
      comment: {
        id: created.id,
        profileId: profile.id,
        profileName: profile.name,
        profileColor: profile.color,
        text: created.text,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
