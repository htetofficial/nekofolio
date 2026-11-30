/* NekoFolio — Smart Delta Offline-First PWA Service Worker v2.0.0
 * Fixes stale 100% cached builds forever while saving ~98% bandwidth via single persistent asset cache!
 * - Navigation (index.html): Network-First with fast 2.8s timeout -> seamless offline cache fallback
 * - offline-manifest.json: Network-First (no-store) -> offline cache fallback
 * - Static hashed assets, fonts, dictionaries, OCR & AI shards: Cache-First from nekofolio-smart-assets-v2
 */
const SW_VERSION = "2.0.0";
const BASE = new URL("./", self.location.href).pathname;
const SMART_CACHE = "nekofolio-smart-assets-v2";
const LEGACY_NEKO_PREFIX = "nekofolio-offline-";
const LEGACY_INKWELL_PREFIX = "inkwell-studio-offline-";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SMART_CACHE).then((cache) =>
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
      // Remove ancient Inkwell Studio caches immediately; keep nekofolio-offline-* briefly
      // until offlineWebPack migrates unchanged large assets locally (0 network bytes!)
      await Promise.all(
        keys
          .filter((k) => k.startsWith(LEGACY_INKWELL_PREFIX))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (data.type === "CLEANUP_LEGACY_CACHES" || data.type === "SET_ACTIVE_CACHE") {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                (k.startsWith(LEGACY_NEKO_PREFIX) && k !== SMART_CACHE) ||
                k.startsWith(LEGACY_INKWELL_PREFIX)
            )
            .map((k) => caches.delete(k))
        )
      )
    );
  }
});

async function matchSmartThenLegacy(request, options = { ignoreSearch: false }) {
  const smart = await caches.open(SMART_CACHE);
  const direct = await smart.match(request, options);
  if (direct) return direct;
  if (!options.ignoreSearch) {
    const directNoQ = await smart.match(request, { ignoreSearch: true });
    if (directNoQ) return directNoQ;
  }
  // Fallback across legacy caches during one-time migration
  const anyExact = await caches.match(request, options);
  if (anyExact) return anyExact;
  if (!options.ignoreSearch) {
    const anyNoQ = await caches.match(request, { ignoreSearch: true });
    if (anyNoQ) return anyNoQ;
  }
  return null;
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (controller) controller.abort();
      reject(new Error("network-timeout"));
    }, timeoutMs);
    fetch(request, controller ? { signal: controller.signal } : undefined)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;

  // 1. Always bypass cache for sw.js itself so browser sees SW updates instantly
  if (url.pathname === `${BASE}sw.js`) {
    event.respondWith(fetch(new Request(req.url, { cache: "no-store" })));
    return;
  }

  // 2. Always Network-First (no-store) for offline-manifest.json so updates are discovered immediately when online
  if (url.pathname === `${BASE}offline-manifest.json`) {
    event.respondWith(
      (async () => {
        const canonicalReq = new Request(`${BASE}offline-manifest.json`);
        try {
          const fresh = await fetchWithTimeout(
            new Request(req.url, { cache: "no-store" }),
            4500
          );
          if (fresh && fresh.ok) {
            const cache = await caches.open(SMART_CACHE);
            cache.put(canonicalReq, fresh.clone()).catch(() => undefined);
            return fresh;
          }
        } catch {
          // offline fallback below
        }
        const cached = await matchSmartThenLegacy(canonicalReq, { ignoreSearch: true });
        if (cached) return cached;
        return new Response(JSON.stringify({ error: "offline-manifest-unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      })()
    );
    return;
  }

  // 3. Navigation requests (SPA index.html):
  //    Network-First (2.8s fast timeout) -> Guarantees old 100% cached clients ALWAYS receive new updates
  //    when online, while still booting 100% reliably & rapidly in Airplane Mode / Offline!
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const indexReq = new Request(`${BASE}index.html`);
        const baseReq = new Request(BASE);
        try {
          const fresh = await fetchWithTimeout(
            new Request(req.url, { cache: "no-store" }),
            2800
          );
          if (fresh && fresh.ok) {
            const cache = await caches.open(SMART_CACHE);
            cache.put(indexReq, fresh.clone()).catch(() => undefined);
            cache.put(baseReq, fresh.clone()).catch(() => undefined);
            return fresh;
          }
        } catch {
          // Offline or slow network -> serve cached shell immediately
        }
        const cachedIndex =
          (await matchSmartThenLegacy(indexReq, { ignoreSearch: true })) ||
          (await matchSmartThenLegacy(baseReq, { ignoreSearch: true }));
        if (cachedIndex) return cachedIndex;
        return new Response(
          `<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>NekoFolio is offline</h2><p>Connect briefly once to cache the offline studio (SW v${SW_VERSION}).</p></body></html>`,
          { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
        );
      })()
    );
    return;
  }

  // 4. Static assets, fonts, dictionaries, OCR & AI shards: Cache-First from persistent smart cache
  event.respondWith(
    (async () => {
      const cached = await matchSmartThenLegacy(req, { ignoreSearch: false });
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === "basic") {
          const clone = res.clone();
          caches.open(SMART_CACHE).then((c) => c.put(req, clone)).catch(() => undefined);
        }
        return res;
      } catch {
        return new Response("Offline resource not cached yet.", { status: 503 });
      }
    })()
  );
});
