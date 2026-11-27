"use client";

import { useOnlineStatus } from "@/lib/network";

/**
 * Aviso persistente quando o aparelho perde conexão com a internet.
 */
export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-4 mt-2 rounded-2xl border border-accent bg-accent/20 px-4 py-2.5 text-center text-xs font-extrabold text-ink md:mx-8"
    >
      Você está offline. Reconecte-se à internet para buscar ou salvar na
      estante.
    </div>
  );
}
