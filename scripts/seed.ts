import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Carrega `.env.local` antes de importar o cliente do banco, permitindo rodar
// `npm run db:seed` localmente sem depender de pacote extra de dotenv.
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
  validatePinFormat,
} from "@/lib/auth/pin";
import { getDb } from "@/lib/db/client";
import { appSettings, profiles } from "@/lib/db/schema";

// Troque aqui os nomes dos perfis do casal antes de rodar `npm run db:seed`
// (ou atualize direto no banco depois pela interface/Drizzle Studio).
const INITIAL_PROFILES = [
  {
    name: "Perfil 1",
    color: "purple" as const,
  },
  {
    name: "Perfil 2",
    color: "yellow" as const,
  },
];

async function seed() {
  const db = getDb();

  // `onConflictDoNothing` garante que rodar `db:seed` mais de uma vez não duplique perfis.
  const inserted = await db
    .insert(profiles)
    .values(INITIAL_PROFILES)
    .onConflictDoNothing({ target: profiles.color })
    .returning();

  if (inserted.length === 0) {
    console.log("Perfis iniciais já existem no banco. Nada a alterar.");
  } else {
    console.log(
      "Perfis criados:",
      inserted.map((p) => `${p.name} (${p.color})`).join(", ")
    );
  }

  // Opcional: se COUPLE_PIN estiver definido no ambiente, grava o hash inicial do PIN.
  const initialPin = process.env.COUPLE_PIN?.trim();
  if (initialPin) {
    if (!validatePinFormat(initialPin)) {
      throw new Error(
        "COUPLE_PIN inválido no ambiente: use apenas de 4 a 6 dígitos numéricos."
      );
    }

    const [insertedPin] = await db
      .insert(appSettings)
      .values({
        key: COUPLE_PIN_SETTING_KEY,
        value: hashPin(initialPin),
      })
      .onConflictDoNothing({ target: appSettings.key })
      .returning();

    if (insertedPin) {
      console.log("PIN inicial do casal salvo com segurança em app_settings.");
    } else {
      console.log("PIN do casal já estava configurado em app_settings.");
    }
  } else {
    console.log(
      "COUPLE_PIN não definido: o PIN do casal poderá ser criado no primeiro acesso em /entrar."
    );
  }
}

seed()
  .then(() => {
    console.log("Seed concluído com sucesso.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  });
