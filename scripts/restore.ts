import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const envLocalPath = resolve(process.cwd(), ".env.local");
const envPath = resolve(process.cwd(), ".env");

if (existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath);
} else if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

import { getDb } from "@/lib/db/client";
import {
  duoComments,
  duoReadings,
  goals,
  profiles,
  progressLogs,
  quotes,
  recommendations,
  shelfItems,
  works,
} from "@/lib/db/schema";

interface BackupFileShape {
  formatVersion?: number;
  data?: {
    profiles?: Array<typeof profiles.$inferInsert>;
    works?: Array<typeof works.$inferInsert>;
    shelfItems?: Array<typeof shelfItems.$inferInsert>;
    progressLogs?: Array<typeof progressLogs.$inferInsert>;
    quotes?: Array<typeof quotes.$inferInsert>;
    goals?: Array<typeof goals.$inferInsert>;
    recommendations?: Array<typeof recommendations.$inferInsert>;
    duoReadings?: Array<typeof duoReadings.$inferInsert>;
    duoComments?: Array<typeof duoComments.$inferInsert>;
  };
}

function toDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value;
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return undefined;
}

function toNullableDate(value: unknown): Date | null {
  return toDate(value) ?? null;
}

/**
 * Script idempotente de restauração de backup JSON:
 * lê o arquivo informado, mostra um resumo e pede confirmação antes de gravar no banco.
 * Uso: `npm run db:restore -- caminho/do/backup.json`
 */
async function restoreBackup() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  const targetArg = args[0];

  if (!targetArg) {
    throw new Error(
      "Informe o caminho do arquivo JSON. Exemplo: npm run db:restore -- story-and-books-backup-2026-11-27.json"
    );
  }

  const filePath = resolve(process.cwd(), targetArg);
  if (!existsSync(filePath)) {
    throw new Error(`Arquivo não encontrado: ${filePath}`);
  }

  const rawJson = readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(rawJson) as BackupFileShape;

  if (!parsed || parsed.formatVersion !== 1 || !parsed.data) {
    throw new Error("Formato de backup inválido ou incompatível.");
  }

  const d = parsed.data;
  const summary = {
    perfis: d.profiles?.length ?? 0,
    obras: d.works?.length ?? 0,
    itensNaEstante: d.shelfItems?.length ?? 0,
    logsDeProgresso: d.progressLogs?.length ?? 0,
    frases: d.quotes?.length ?? 0,
    metas: d.goals?.length ?? 0,
    recomendacoes: d.recommendations?.length ?? 0,
    leiturasEmDupla: d.duoReadings?.length ?? 0,
    comentariosEmDupla: d.duoComments?.length ?? 0,
  };

  console.log("\nResumo do arquivo de backup:");
  console.log(`- Perfis: ${summary.perfis}`);
  console.log(`- Obras: ${summary.obras}`);
  console.log(`- Itens na estante: ${summary.itensNaEstante}`);
  console.log(`- Logs de progresso: ${summary.logsDeProgresso}`);
  console.log(`- Frases marcantes: ${summary.frases}`);
  console.log(`- Metas anuais: ${summary.metas}`);
  console.log(`- Recomendações: ${summary.recomendacoes}`);
  console.log(`- Leituras em dupla: ${summary.leiturasEmDupla}`);
  console.log(`- Comentários em dupla: ${summary.comentariosEmDupla}`);
  console.log(
    "\nRegistros já existentes (mesmo ID ou chave única) serão preservados sem duplicar."
  );

  const rl = createInterface({ input, output });
  try {
    const answer = (
      await rl.question("Deseja gravar esses dados no banco? (s/N): ")
    )
      .trim()
      .toLowerCase();
    if (answer !== "s" && answer !== "sim") {
      console.log("Restauração cancelada pelo usuário.");
      return;
    }
  } finally {
    rl.close();
  }

  const db = getDb();

  if (d.profiles?.length) {
    await db
      .insert(profiles)
      .values(
        d.profiles.map((p) => ({
          ...p,
          createdAt: toDate(p.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.works?.length) {
    await db
      .insert(works)
      .values(
        d.works.map((w) => ({
          ...w,
          createdAt: toDate(w.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.shelfItems?.length) {
    await db
      .insert(shelfItems)
      .values(
        d.shelfItems.map((s) => ({
          ...s,
          startedAt: toNullableDate(s.startedAt),
          finishedAt: toNullableDate(s.finishedAt),
          updatedAt: toDate(s.updatedAt),
          createdAt: toDate(s.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.progressLogs?.length) {
    await db
      .insert(progressLogs)
      .values(
        d.progressLogs.map((l) => ({
          ...l,
          createdAt: toDate(l.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.quotes?.length) {
    await db
      .insert(quotes)
      .values(
        d.quotes.map((q) => ({
          ...q,
          createdAt: toDate(q.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.goals?.length) {
    await db
      .insert(goals)
      .values(
        d.goals.map((g) => ({
          ...g,
          createdAt: toDate(g.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.recommendations?.length) {
    await db
      .insert(recommendations)
      .values(
        d.recommendations.map((r) => ({
          ...r,
          createdAt: toDate(r.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.duoReadings?.length) {
    await db
      .insert(duoReadings)
      .values(
        d.duoReadings.map((dr) => ({
          ...dr,
          createdAt: toDate(dr.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  if (d.duoComments?.length) {
    await db
      .insert(duoComments)
      .values(
        d.duoComments.map((dc) => ({
          ...dc,
          createdAt: toDate(dc.createdAt),
        }))
      )
      .onConflictDoNothing();
  }

  console.log("Restauração concluída com sucesso.");
}

restoreBackup()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(
      "Erro ao restaurar backup:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
