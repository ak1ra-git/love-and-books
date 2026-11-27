import { and, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { shelfItems, works } from "@/lib/db/schema";
import { searchAniListManga } from "@/lib/external/anilist";
import {
  searchGoogleBooks,
  searchGoogleBooksByIsbn,
} from "@/lib/external/google-books";
import type { ExternalWorkResult } from "@/lib/external/types";

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Sessão expirada." },
      { status: 401 }
    );
  }

  const { searchParams } = request.nextUrl;
  const query = searchParams.get("q")?.trim() ?? "";
  const isbn = searchParams.get("isbn")?.trim() ?? "";
  const kind = searchParams.get("kind") === "manga" ? "manga" : "books";

  if (!isbn && query.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Digite pelo menos 2 caracteres para buscar." },
      { status: 400 }
    );
  }

  try {
    let results: ExternalWorkResult[] = [];
    const targetSource: "google_books" | "anilist" =
      kind === "manga" && !isbn ? "anilist" : "google_books";

    if (isbn) {
      results = await searchGoogleBooksByIsbn(isbn);
    } else if (kind === "manga") {
      results = await searchAniListManga(query);
    } else {
      results = await searchGoogleBooks(query);
    }

    if (results.length > 0) {
      const db = getDb();
      const externalIds = results.map((item) => item.externalId);
      const existingOnShelf = await db
        .select({
          externalId: works.externalId,
          shelfItemId: shelfItems.id,
        })
        .from(shelfItems)
        .innerJoin(works, eq(shelfItems.workId, works.id))
        .where(
          and(
            eq(shelfItems.profileId, profile.id),
            eq(works.source, targetSource),
            inArray(works.externalId, externalIds)
          )
        );

      const shelfMap = new Map<string, string>();
      for (const row of existingOnShelf) {
        if (row.externalId) {
          shelfMap.set(row.externalId, row.shelfItemId);
        }
      }

      results = results.map((item) => ({
        ...item,
        alreadyInShelfId: shelfMap.get(item.externalId) ?? null,
      }));
    }

    return NextResponse.json(
      { ok: true, results },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível consultar o catálogo externo agora.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
