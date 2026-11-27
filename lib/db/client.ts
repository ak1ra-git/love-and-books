import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Garante que o módulo nunca seja importado acidentalmente em componentes client.
if (typeof window !== "undefined") {
  throw new Error(
    "lib/db/client.ts só pode ser importado no servidor (Route Handlers, Server Components ou scripts)."
  );
}

type DatabaseInstance = NeonHttpDatabase<typeof schema>;

let cachedDb: DatabaseInstance | null = null;

/**
 * Inicializa e reutiliza a conexão HTTP do Neon com Drizzle.
 * O driver HTTP (`neon-http`) evita handshake WebSocket em funções serverless da Vercel.
 * Caso futuras fases precisem de transações interativas complexas, `db.batch()` atende
 * operações atômicas no HTTP ou pode-se migrar para `Pool` + `drizzle-orm/neon-serverless`.
 */
export function getDb(): DatabaseInstance {
  if (cachedDb) {
    return cachedDb;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "Variável de ambiente DATABASE_URL não configurada. Defina-a no .env.local (local) ou na Vercel."
    );
  }

  const sql = neon(databaseUrl);
  cachedDb = drizzle(sql, { schema });
  return cachedDb;
}
