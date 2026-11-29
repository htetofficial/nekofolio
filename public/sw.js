/* NekoFolio — Offline-First PWA Service Worker (Subpath & Root Compatible) */
const BASE = new URL("./", self.location.href).pathname;
const CACHE_PREFIX = "nekofolio-offline-";
const LEGACY_CACHE_PREFIX = "inkwell-studio-offline-";
let activeCacheName = `${CACHE_PREFIX}current`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(activeCacheName).then((cache) =>
      cache
        .addAll([BASE, `${BASE}index.html`, `${BASE}manifest.webmanifest`])
        .catch(() => undefined)
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const matching = keys.filter((k) => k.startsWith(CACHE_PREFIX)).sort();
      if (matching.length > 0) {
        activeCacheName = matching[matching.length - 1];
      }
      // Clean up legacy Inkwell Studio caches after rebrand to NekoFolio
      await Promise.all(
        keys
          .filter((k) => k.startsWith(LEGACY_CACHE_PREFIX))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SET_ACTIVE_CACHE" && typeof data.cacheName === "string") {
    activeCacheName = data.cacheName;
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                (k.startsWith(CACHE_PREFIX) && k !== activeCacheName) ||
                k.startsWith(LEGACY_CACHE_PREFIX)
            )
            .map((k) => caches.delete(k))
        )
      )
    );
  }
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function matchAcrossNekoFolioCaches(request) {
  const exact = await caches.match(request, { ignoreSearch: false });
  if (exact) return exact;
  const noQuery = await caches.match(request, { ignoreSearch: true });
  if (noQuery) return noQuery;
  return null;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;

  // Always try network first for offline-manifest.json so updates are discovered when online,
  // with seamless offline fallback to the cached manifest.
  if (url.pathname === `${BASE}offline-manifest.json`) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(activeCacheName).then((c) => c.put(req, clone)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => matchAcrossNekoFolioCaches(req))
    );
    return;
  }

  // Navigation requests (SPA): serve cached index.html for instant offline boot
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const indexReq = new Request(`${BASE}index.html`);
        const cachedIndex =
          (await matchAcrossNekoFolioCaches(indexReq)) ||
          (await matchAcrossNekoFolioCaches(new Request(BASE)));
        if (cachedIndex) {
          fetch(req)
            .then((res) => {
              if (res && res.ok) {
                caches
                  .open(activeCacheName)
                  .then((c) => c.put(indexReq, res.clone()))
                  .catch(() => undefined);
              }
            })
            .catch(() => undefined);
          return cachedIndex;
        }
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            const clone = fresh.clone();
            caches
              .open(activeCacheName)
              .then((c) => c.put(indexReq, clone))
              .catch(() => undefined);
          }
          return fresh;
        } catch {
          return new Response(
            "<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>NekoFolio is offline</h2><p>Connect once to finish caching the offline studio bundle.</p></body></html>",
            { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
          );
        }
      })()
    );
    return;
  }

  // Static assets, WASM, fonts, audio, dictionary packs: Cache-First with network fill
  event.respondWith(
    (async () => {
      const cached = await matchAcrossNekoFolioCaches(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === "basic") {
          const clone = res.clone();
          caches.open(activeCacheName).then((c) => c.put(req, clone)).catch(() => undefined);
        }
        return res;
      } catch {
        return new Response("Offline resource not cached yet.", { status: 503 });
      }
    })()
  );
});
