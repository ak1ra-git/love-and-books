import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { quotes, shelfItems } from "@/lib/db/schema";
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

  const shelfItemId =
    typeof body.shelfItemId === "string" ? body.shelfItemId.trim() : "";
  if (!isValidUuid(shelfItemId)) {
    return NextResponse.json(
      { ok: false, error: "Obra inválida." },
      { status: 400 }
    );
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json(
      { ok: false, error: "Escreva a frase ou citação antes de salvar." },
      { status: 400 }
    );
  }
  if (text.length > 2000) {
    return NextResponse.json(
      { ok: false, error: "A frase pode ter no máximo 2000 caracteres." },
      { status: 400 }
    );
  }

  const locationRaw =
    typeof body.location === "string" ? body.location.trim() : "";
  const location = locationRaw ? locationRaw.slice(0, 80) : null;
  const isFavorite =
    typeof body.isFavorite === "boolean" ? body.isFavorite : false;

  const db = getDb();
  const [ownerItem] = await db
    .select({ id: shelfItems.id })
    .from(shelfItems)
    .where(
      and(
        eq(shelfItems.id, shelfItemId),
        eq(shelfItems.profileId, profile.id)
      )
    )
    .limit(1);

  if (!ownerItem) {
    return NextResponse.json(
      { ok: false, error: "Obra não encontrada na sua estante." },
      { status: 404 }
    );
  }

  const [created] = await db
    .insert(quotes)
    .values({
      shelfItemId: ownerItem.id,
      text,
      location,
      isFavorite,
    })
    .returning();

  return NextResponse.json(
    {
      ok: true,
      quote: {
        id: created.id,
        text: created.text,
        location: created.location,
        isFavorite: created.isFavorite,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
