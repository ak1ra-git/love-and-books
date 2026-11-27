import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm, type ProfileOption } from "@/components/login-form";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { COUPLE_PIN_SETTING_KEY } from "@/lib/auth/pin";
import { APP_NAME } from "@/lib/constants";
import { getDb } from "@/lib/db/client";
import { appSettings, profiles } from "@/lib/db/schema";

interface EntrarPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function EntrarContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await connection();

  // Só redireciona para `/` se a sessão estiver válida inclusive quanto a `session_version`.
  try {
    const activeProfile = await getCurrentProfile();
    if (activeProfile) {
      redirect("/");
    }
  } catch {
    // Se o banco ainda não estiver configurado, o tratamento abaixo exibe a mensagem amigável.
  }

  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/";

  let profileRows: ProfileOption[] = [];
  let hasPinConfigured = false;
  let dbError: string | null = null;

  try {
    const db = getDb();
    const [fetchedProfiles, fetchedPin] = await Promise.all([
      db
        .select({
          id: profiles.id,
          name: profiles.name,
          color: profiles.color,
        })
        .from(profiles)
        .orderBy(asc(profiles.createdAt)),
      db
        .select({ key: appSettings.key })
        .from(appSettings)
        .where(eq(appSettings.key, COUPLE_PIN_SETTING_KEY))
        .limit(1),
    ]);

    profileRows = fetchedProfiles;
    hasPinConfigured = fetchedPin.length > 0;
  } catch (error) {
    dbError =
      error instanceof Error
        ? error.message
        : "Não foi possível consultar o banco.";
  }

  if (dbError) {
    return (
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
        <h1 className="font-serif text-xl font-semibold text-primary">
          Banco aguardando configuração
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{dbError}</p>
      </section>
    );
  }

  // Em produção, nunca exibimos criação aberta de PIN para impedir que terceiros tomem o acesso.
  if (!hasPinConfigured && process.env.NODE_ENV === "production") {
    return (
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
        <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-ink">
          {APP_NAME}
        </span>
        <h1 className="mt-3 font-serif text-2xl font-semibold text-ink">
          Acesso ainda não configurado
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          O PIN do casal ainda não foi definido no banco de dados. Peça para
          quem administra o projeto rodar{" "}
          <code className="rounded bg-primary-soft px-1.5 py-0.5 text-primary">
            npm run pin:set
          </code>{" "}
          com a variável{" "}
          <code className="rounded bg-primary-soft px-1.5 py-0.5 text-primary">
            COUPLE_PIN
          </code>{" "}
          configurada.
        </p>
      </section>
    );
  }

  return (
    <LoginForm
      profiles={profileRows}
      hasPinConfigured={hasPinConfigured}
      nextPath={nextPath}
    />
  );
}

export default function EntrarPage({ searchParams }: EntrarPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-5 py-4 md:py-10">
      <div className="hidden justify-center md:flex">
        <BrandLogo size="lg" stacked showSlogan />
      </div>
      <Suspense
        fallback={
          <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface p-6 shadow-cozy" />
        }
      >
        <EntrarContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
