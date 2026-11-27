"use client";

import { useState } from "react";
import { ExternalSearchPanel } from "@/components/external-search-panel";
import { IsbnScannerPanel } from "@/components/isbn-scanner-panel";
import { ManualAddForm } from "@/components/manual-add-form";

type AddMode = "search" | "isbn" | "manual";

/**
 * Central de exploração e cadastro:
 * alterna entre busca por título (Google Books / AniList), scanner de ISBN e cadastro manual.
 */
export function AddWorkHub() {
  const [mode, setMode] = useState<AddMode>("search");
  const [manualInitialTitle, setManualInitialTitle] = useState("");
  const [manualInitialIsbn, setManualInitialIsbn] = useState("");

  function handleFallbackToManual(searchedTitle: string) {
    setManualInitialTitle(searchedTitle);
    setManualInitialIsbn("");
    setMode("manual");
  }

  function handleIsbnFallbackToManual(isbn: string) {
    setManualInitialTitle("");
    setManualInitialIsbn(isbn);
    setMode("manual");
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Modo de cadastro"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-cozy"
      >
        {(
          [
            { value: "search", label: "Buscar título" },
            { value: "isbn", label: "Scanner ISBN" },
            { value: "manual", label: "Manual" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={mode === tab.value}
            onClick={() => setMode(tab.value)}
            className={`min-h-11 rounded-xl px-2 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
              mode === tab.value
                ? "bg-primary text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === "search" && (
        <ExternalSearchPanel onFallbackToManual={handleFallbackToManual} />
      )}
      {mode === "isbn" && (
        <IsbnScannerPanel
          onFallbackToSearch={() => setMode("search")}
          onFallbackToManual={handleIsbnFallbackToManual}
        />
      )}
      {mode === "manual" && (
        <ManualAddForm
          key={`${manualInitialTitle}:${manualInitialIsbn}`}
          initialTitle={manualInitialTitle}
          initialIsbn={manualInitialIsbn}
        />
      )}
    </div>
  );
}
