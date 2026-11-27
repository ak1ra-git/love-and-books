import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm, type ProfileOption } from "@/components/login-form";
import { COUPLE_PIN_SETTING_KEY } from "@/lib/auth/pin";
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
