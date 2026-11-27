import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { duoReadings } from "@/lib/db/schema";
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

  if (typeof body.isActive !== "boolean") {
    return NextResponse.json(
      { ok: false, error: "Estado inválido." },
      { status: 400 }
    );
  }

  const db = getDb();
  const updated = await db
    .update(duoReadings)
    .set({ isActive: body.isActive })
    .where(eq(duoReadings.id, id))
    .returning({ id: duoReadings.id, isActive: duoReadings.isActive });

  if (updated.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Leitura em dupla não encontrada." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { ok: true, isActive: updated[0].isActive },
    { status: 200 }
  );
}
