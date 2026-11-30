"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  isNavItemActive,
  NAV_ITEMS,
  renderNavIcon,
} from "@/components/nav-icons";

const MOBILE_PRIMARY_KEYS = new Set(["home", "shelf", "explore", "couple"]);
const MOBILE_PRIMARY_ITEMS = NAV_ITEMS.filter((item) =>
  MOBILE_PRIMARY_KEYS.has(item.key)
);
const MOBILE_MORE_ITEMS = NAV_ITEMS.filter(
  (item) => !MOBILE_PRIMARY_KEYS.has(item.key)
);

/**
 * Navegação inferior mobile (< 768px) com 4 destinos diretos + botão "Mais"
 * que abre uma gaveta com as demais áreas da biblioteca.
 */
export function BottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  if (pathname === "/entrar") {
    return null;
  }

  const isMoreActive = MOBILE_MORE_ITEMS.some((item) =>
    isNavItemActive(pathname, item.href)
  );

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/25 backdrop-blur-xs md:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div
          role="dialog"
          aria-label="Mais seções"
          className="animate-cozy-pop fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 rounded-3xl border border-border bg-surface p-3 shadow-cozy md:hidden"
        >
          <div className="grid grid-cols-2 gap-2">
            {MOBILE_MORE_ITEMS.map((item) => {
              const active = isNavItemActive(pathname, item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex min-h-12 items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
                    active
                      ? "bg-primary-soft text-primary"
                      : "bg-bg/70 text-ink hover:bg-primary-soft/60"
                  }`}
                >
                  {renderNavIcon(item.key, active)}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <nav
        aria-label="Navegação mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md shadow-cozy-nav md:hidden"
      >
        <ul className="grid grid-cols-5 gap-1">
          {MOBILE_PRIMARY_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {renderNavIcon(item.key, active)}
                  <span className="truncate">
                    {item.mobileLabel ?? item.label}
                  </span>
                </Link>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              className={`flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-bold transition-colors ${
                moreOpen || isMoreActive
                  ? "bg-primary-soft text-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
              <span>Mais</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
