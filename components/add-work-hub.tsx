"use client";

import { useState } from "react";
import { ExternalSearchPanel } from "@/components/external-search-panel";
import { ManualAddForm } from "@/components/manual-add-form";

type AddMode = "search" | "manual";

/**
 * Central de adição de obras: alterna entre busca automática (Google Books / AniList)
 * e cadastro manual como plano B imediato.
 */
export function AddWorkHub() {
  const [mode, setMode] = useState<AddMode>("search");
  const [manualInitialTitle, setManualInitialTitle] = useState("");

  function handleFallbackToManual(searchedTitle: string) {
    setManualInitialTitle(searchedTitle);
    setMode("manual");
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Modo de cadastro"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-cozy"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "search"}
          onClick={() => setMode("search")}
          className={`min-h-11 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
            mode === "search"
              ? "bg-primary text-white"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Buscar título
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          onClick={() => setMode("manual")}
          className={`min-h-11 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
            mode === "manual"
              ? "bg-primary text-white"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Cadastro manual
        </button>
      </div>

      {mode === "search" ? (
        <ExternalSearchPanel onFallbackToManual={handleFallbackToManual} />
      ) : (
        <ManualAddForm key={manualInitialTitle} initialTitle={manualInitialTitle} />
      )}
    </div>
  );
}
