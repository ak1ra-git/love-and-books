import Link from "next/link";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { ProfileBadge } from "@/components/profile-badge";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Cabeçalho fixo do container mobile-first com o logo do casal, perfil ativo e alternador de tema.
 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-bg/90 px-4 py-3 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label="Love & Books — Início"
        >
          <BrandLogo />
        </Link>

        <div className="flex items-center gap-2">
          <Suspense fallback={null}>
            <ProfileBadge />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
