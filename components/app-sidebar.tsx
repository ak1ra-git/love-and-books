"use client";

import Link from "next/link";
import { APP_NAME, APP_VERSION } from "@/lib/constants";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import {
  isNavItemActive,
  NAV_ITEMS,
  renderNavIcon,
} from "@/components/nav-icons";

interface AppSidebarProps {
  coupleNames?: [string, string];
}

/**
 * Menu lateral exibido em telas médias e desktop (>= 768px),
 * trazendo navegação completa das 9 áreas e o card "Nosso Espaço" do casal.
 */
export function AppSidebar({
  coupleNames = ["Mateus", "Henya"],
}: AppSidebarProps) {
  const pathname = usePathname();

  if (pathname === "/entrar") {
    return null;
  }

  return (
    <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-[236px] md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface md:px-4 md:py-6">
      <Link
        href="/"
        className="flex justify-center rounded-2xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <BrandLogo size="sm" stacked showSlogan />
      </Link>

      <nav aria-label="Menu principal" className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2 text-[13px] font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                active
                  ? "bg-primary-soft text-primary"
                  : "text-ink-muted hover:bg-bg hover:text-ink"
              }`}
            >
              {renderNavIcon(item.key, active)}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Card acolhedor do casal inspirado no protótipo */}
      <div className="mt-4 rounded-2xl border border-border bg-bg/60 p-3.5 text-center">
        <p className="text-[10px] font-extrabold tracking-widest text-ink-muted uppercase">
          Nosso espaço
        </p>
        <div className="my-2 flex items-center justify-center gap-1.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white">
            {coupleNames[0].slice(0, 1).toUpperCase()}
          </span>
          <span className="text-sm text-primary" aria-hidden="true">
            ♥
          </span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-accent-ink">
            {coupleNames[1].slice(0, 1).toUpperCase()}
          </span>
        </div>
        <p className="text-xs font-extrabold text-ink">
          {coupleNames[0]} &amp; {coupleNames[1]}
        </p>
        <p className="mt-0.5 text-[11px] text-ink-muted">
          Uma história de cada vez.
        </p>
      </div>

      <p className="mt-3 text-center text-[11px] font-semibold text-ink-muted">
        {APP_NAME} · v{APP_VERSION}
      </p>
    </aside>
  );
}
