"use client";

import { useEffect } from "react";

/**
 * Registra o Service Worker do PWA após a montagem no navegador.
 * Em desenvolvimento local funciona em `localhost`; em dispositivos móveis exige HTTPS.
 */
export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Falha ao registrar o Service Worker:", error);
    });
  }, []);

  return null;
}
