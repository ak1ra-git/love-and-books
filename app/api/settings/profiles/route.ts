import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/shelf/constants";

export async function PATCH(request: NextRequest) {
  const sessionProfile = await getCurrentProfile();
  if (!sessionProfile) {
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

  const profileId =
    typeof body.profileId === "string" ? body.profileId.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!isValidUuid(profileId)) {
    return NextResponse.json(
      { ok: false, error: "Perfil inválido." },
      { status: 400 }
    );
  }

  if (name.length < 1 || name.length > 30) {
    return NextResponse.json(
      { ok: false, error: "O nome deve ter entre 1 e 30 caracteres." },
      { status: 400 }
    );
  }

  const db = getDb();
  const updated = await db
    .update(profiles)
    .set({ name })
    .where(eq(profiles.id, profileId))
    .returning({
      id: profiles.id,
      name: profiles.name,
      color: profiles.color,
    });

  if (updated.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Perfil não encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { ok: true, profile: updated[0] },
    { status: 200 }
  );
}
