import Link from "next/link";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { ProfileBadge } from "@/components/profile-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { TopSearchBar } from "@/components/top-search-bar";
import { APP_NAME } from "@/lib/constants";

/**
 * Cabeçalho adaptável:
 * no mobile mostra o logotipo compacto + perfil/tema + busca;
 * no desktop a marca fica na sidebar e o cabeçalho prioriza a busca global.
 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-bg/90 px-4 py-3 backdrop-blur-md md:border-b-0 md:px-8 md:pt-5 md:pb-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
          aria-label={`${APP_NAME} — Início`}
        >
          <BrandLogo />
        </Link>

        <div className="order-3 w-full md:order-1 md:flex-1">
          <Suspense fallback={null}>
            <TopSearchBar />
          </Suspense>
        </div>

        <div className="order-2 flex items-center gap-2">
          <Suspense fallback={null}>
            <ProfileBadge />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
