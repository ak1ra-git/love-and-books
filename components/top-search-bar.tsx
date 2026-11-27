"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

/**
 * Barra de busca global no cabeçalho que leva o usuário direto para a estante filtrada.
 */
export function TopSearchBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [term, setTerm] = useState("");

  if (pathname === "/entrar") {
    return null;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = term.trim();
    if (!q) {
      router.push("/estante");
      return;
    }
    router.push(`/estante?q=${encodeURIComponent(q)}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-11 w-full items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 shadow-cozy md:max-w-sm"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 shrink-0 text-ink-muted"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Buscar na estante por título ou autor..."
        aria-label="Buscar na estante"
        className="w-full bg-transparent text-xs font-semibold text-ink placeholder:text-ink-muted focus:outline-none"
      />
    </form>
  );
}
