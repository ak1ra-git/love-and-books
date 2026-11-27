import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "drizzle-kit";

// Carrega `.env.local` (padrão do Next.js) ou `.env` nativamente no Node 24,
// pois o `drizzle-kit` não lê `.env.local` automaticamente.
const envLocalPath = resolve(process.cwd(), ".env.local");
const envPath = resolve(process.cwd(), ".env");

if (existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath);
} else if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Fallback vazio apenas para permitir `db:generate` antes de configurar o Neon;
    // `db:migrate` e `db:studio` exigirão DATABASE_URL válida no ambiente.
    url: process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
