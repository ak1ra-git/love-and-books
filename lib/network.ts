"use client";

import { useSyncExternalStore } from "react";

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getClientOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

/**
 * Hook reativo para detectar se o navegador está conectado à internet.
 */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribeOnlineStatus,
    getClientOnlineSnapshot,
    getServerOnlineSnapshot
  );
}

/**
 * Verifica conexão antes de ações de escrita no banco, evitando simular sucesso offline.
 */
export function getOfflineWriteError(): string | null {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "Você está offline. Conecte-se à internet para salvar alterações.";
  }
  return null;
}
