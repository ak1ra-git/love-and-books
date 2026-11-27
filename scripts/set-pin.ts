import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Carrega `.env.local` (ou `.env`) antes de importar o cliente do banco.
const envLocalPath = resolve(process.cwd(), ".env.local");
const envPath = resolve(process.cwd(), ".env");

if (existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath);
} else if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

import {
  COUPLE_PIN_SETTING_KEY,
  hashPin,
  validateNewPinFormat,
} from "@/lib/auth/pin";
import { getDb } from "@/lib/db/client";
import { appSettings } from "@/lib/db/schema";

/**
 * Define ou redefine o PIN do casal diretamente no banco de dados.
 * Por segurança, lê `COUPLE_PIN` exclusivamente da variável de ambiente (nunca de argv),
 * evitando que o PIN fique registrado no histórico do terminal.
 */
async function setCouplePin() {
  if (process.argv.length > 2) {
    throw new Error(
      "Não passe o PIN como argumento na linha de comando. Defina a variável COUPLE_PIN no ambiente ou no .env.local."
    );
  }

  const rawPin = process.env.COUPLE_PIN?.trim() ?? "";
  if (!validateNewPinFormat(rawPin)) {
    throw new Error(
      "COUPLE_PIN ausente ou inválido. Defina exatamente 6 dígitos numéricos na variável COUPLE_PIN."
    );
  }

  const db = getDb();
  const pinHash = hashPin(rawPin);

  await db
    .insert(appSettings)
    .values({
      key: COUPLE_PIN_SETTING_KEY,
      value: pinHash,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: {
        value: pinHash,
        updatedAt: new Date(),
      },
    });

  console.log("PIN de 6 dígitos salvo com segurança em app_settings.");
}

setCouplePin()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(
      "Erro ao definir o PIN:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
