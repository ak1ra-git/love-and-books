import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { quotes, shelfItems } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/shelf/constants";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function findOwnedQuote(quoteId: string, profileId: string) {
  const db = getDb();
  const [row] = await db
    .select({
      id: quotes.id,
      text: quotes.text,
      location: quotes.location,
      isFavorite: quotes.isFavorite,
    })
    .from(quotes)
    .innerJoin(shelfItems, eq(quotes.shelfItemId, shelfItems.id))
    .where(and(eq(quotes.id, quoteId), eq(shelfItems.profileId, profileId)))
    .limit(1);

  return row ?? null;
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
      { ok: false, error: "Frase inválida." },
      { status: 400 }
    );
  }

  const existing = await findOwnedQuote(id, profile.id);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Frase não encontrada." },
      { status: 404 }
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

  const nextIsFavorite =
    typeof body.isFavorite === "boolean"
      ? body.isFavorite
      : existing.isFavorite;

  const db = getDb();
  const [updated] = await db
    .update(quotes)
    .set({ isFavorite: nextIsFavorite })
    .where(eq(quotes.id, existing.id))
    .returning();

  return NextResponse.json(
    {
      ok: true,
      quote: {
        id: updated.id,
        text: updated.text,
        location: updated.location,
        isFavorite: updated.isFavorite,
        createdAt: updated.createdAt.toISOString(),
      },
    },
    { status: 200 }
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
      { ok: false, error: "Frase inválida." },
      { status: 400 }
    );
  }

  const existing = await findOwnedQuote(id, profile.id);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Frase não encontrada." },
      { status: 404 }
    );
  }

  const db = getDb();
  await db.delete(quotes).where(eq(quotes.id, existing.id));

  return NextResponse.json({ ok: true }, { status: 200 });
}
