import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/lib/db/client";

/**
 * Endpoint de verificação do banco Neon para validar a Fase 0.
 * `await connection()` garante execução dinâmica em tempo de requisição mesmo com `cacheComponents`.
 */
export async function GET() {
  await connection();

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1 AS ok`);

    return Response.json(
      { ok: true },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao conectar ao banco.";

    return Response.json(
      { ok: false, error: message },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
