// Incrementar a versão do cache sempre que os ativos estáticos ou offline.html mudarem.
const CACHE_NAME = "story-and-books-v2";
const OFFLINE_URL = "/offline.html";
const STATIC_PRECACHE = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

function isStaticAssetPath(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/icon.svg" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/favicon.ico" ||
    /\.(?:css|js|woff2?|png|svg|ico)$/i.test(pathname)
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Remove todos os caches de versões anteriores para purgar qualquer resposta antiga
  // de rotas autenticadas que tenha sido guardada em versões anteriores do SW.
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

  // NUNCA cachear `/api/*`, `/entrar` ou payloads `_rsc`:
  // 1. `/api/*` carrega dados privados do perfil autenticado (estante, notas, recomendações, PIN);
  // 2. Cachear `/api/*` ou páginas autenticadas permitiria ver dados de um perfil após sair/trocar
  //    ou servir respostas de autenticação obsoletas.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/entrar" ||
    url.searchParams.has("_rsc") ||
    request.headers.get("rsc") === "1"
  ) {
    return;
  }

  // Navegações de página (HTML autenticado): rede apenas, com fallback somente para offline.html.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlineFallback = await caches.match(OFFLINE_URL);
        if (offlineFallback) {
          return offlineFallback;
        }
        return new Response("Sem conexão no momento.", {
          status: 503,
          statusText: "Service Unavailable",
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })
    );
    return;
  }

  // Apenas ativos estáticos (/_next/static/*, ícones, fontes, CSS) usam cache.
  if (!isStaticAssetPath(url.pathname)) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(request).then((networkResponse) => {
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
      });
    })
  );
});
