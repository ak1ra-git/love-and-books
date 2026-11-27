import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { goals } from "@/lib/db/schema";
import { getSaoPauloTodayParts } from "@/lib/goals/analytics";

export async function PUT(request: NextRequest) {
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

  const parsedTarget = Number(body.target);
  if (
    !Number.isInteger(parsedTarget) ||
    parsedTarget < 1 ||
    parsedTarget > 999
  ) {
    return NextResponse.json(
      { ok: false, error: "A meta anual deve ser um número entre 1 e 999." },
      { status: 400 }
    );
  }

  const { year: currentYear } = getSaoPauloTodayParts();
  const parsedYear =
    body.year !== undefined ? Number(body.year) : currentYear;
  if (
    !Number.isInteger(parsedYear) ||
    parsedYear < 2000 ||
    parsedYear > 2100
  ) {
    return NextResponse.json(
      { ok: false, error: "Ano inválido." },
      { status: 400 }
    );
  }

  const db = getDb();
  await db
    .insert(goals)
    .values({
      profileId: profile.id,
      year: parsedYear,
      target: parsedTarget,
    })
    .onConflictDoUpdate({
      target: [goals.profileId, goals.year],
      set: { target: parsedTarget },
    });

  return NextResponse.json(
    { ok: true, year: parsedYear, target: parsedTarget },
    { status: 200 }
  );
}
