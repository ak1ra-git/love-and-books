// Incrementar a versão do cache sempre que o app shell ou offline.html mudarem.
const CACHE_NAME = "story-and-books-v1";
const OFFLINE_URL = "/offline.html";
const APP_SHELL = [OFFLINE_URL, "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  // Ativa o novo service worker imediatamente sem esperar todas as abas fecharem.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Nunca faz cache de rotas de API (/api/health, /api/auth/*), tela de login (/entrar)
  // nem de payloads internos do React Server Components (_rsc / header RSC).
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/entrar" ||
    url.searchParams.has("_rsc") ||
    request.headers.get("rsc") === "1"
  ) {
    return;
  }

  // Estratégia rede primeiro, cache como reserva.
  // Não grava respostas redirecionadas (ex.: redirecionamento para /entrar sem sessão).
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          networkResponse.ok &&
          !networkResponse.redirected &&
          networkResponse.type === "basic"
        ) {
          const responseClone = networkResponse.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
          return cachedResponse;
        }

        if (request.mode === "navigate") {
          const offlineFallback = await caches.match(OFFLINE_URL);
          if (offlineFallback) {
            return offlineFallback;
          }
        }

        return new Response("Sem conexão no momento.", {
          status: 503,
          statusText: "Service Unavailable",
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })
  );
});
