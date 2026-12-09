/* NekoFolio — Resilient Smart Delta Offline-First PWA Service Worker v2.1.0
 *
 * Safari & iPadOS Hardened:
 * 1. Adaptive network timeouts (replaces brittle 2.8s navigation / 4.5s manifest cutoffs).
 *    - Cold startup (no cached shell): generous 18s–28s budget so slow mobile/iPad connections succeed.
 *    - Warm startup (cached shell available): 6.5s–10s adaptive budget before falling back to cache.
 * 2. Safe Safari navigation responses: strips `redirected` flag cleanly so WebKit never throws
 *    "Response served by service worker has redirections".
 * 3. Safe build-version transitions: does not forcibly hijack active clients mid-session unless
 *    first install or client sends SKIP_WAITING; never caches 404/HTML error responses for JS/CSS chunks.
 * 4. Preserves single persistent Smart Delta cache (nekofolio-smart-assets-v2) & never touches IndexedDB.
 */
const SW_VERSION = "2.5.0";
const BASE = new URL("./", self.location.href).pathname;
const SMART_CACHE = "nekofolio-smart-assets-v2";
const LEGACY_NEKO_PREFIX = "nekofolio-offline-";
const LEGACY_INKWELL_PREFIX = "inkwell-studio-offline-";

function isSlowConnection() {
  try {
    const conn = self.navigator && self.navigator.connection;
    if (!conn) return false;
    if (conn.saveData) return true;
    const et = String(conn.effectiveType || "").toLowerCase();
    return et === "slow-2g" || et === "2g" || et === "3g";
  } catch {
    return false;
  }
}

function getAdaptiveTimeoutMs(kind, hasCachedFallback) {
  const slow = isSlowConnection();
  if (kind === "manifest") {
    return slow ? 16000 : 9000;
  }
  if (kind === "navigate") {
    if (!hasCachedFallback) {
      // Cold visit with nothing in cache yet: never abort prematurely!
      return slow ? 28000 : 18000;
    }
    return slow ? 10500 : 6500;
  }
  return slow ? 24000 : 14000;
}

/**
 * Safari/WebKit strictly rejects redirected Responses returned from SW navigation fetch events.
 * Re-wrap redirected responses cleanly into a fresh non-redirected Response.
 */
async function cleanNavigationResponse(response) {
  if (!response || !response.redirected) return response;
  const body = await response.arrayBuffer();
  const headers = new Headers(response.headers);
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isAssetChunkPath(pathname) {
  return /\.(?:js|mjs|css|wasm)$/i.test(pathname);
}

function isHtmlResponse(res) {
  const ct = (res && res.headers && res.headers.get("content-type")) || "";
  return ct.toLowerCase().includes("text/html");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(SMART_CACHE);
        // Only pre-cache the manifest on install; fetch fresh index.html on navigation or Smart Sync
        // so we never overwrite a live client's paired HTML/chunk set prematurely.
        await cache
          .add(new Request(`${BASE}manifest.webmanifest`, { cache: "no-cache" }))
          .catch(() => undefined);
      } catch {
        // Ignore storage quota / private-mode install errors so SW never stalls
      }
      // First-time install (no active controller yet) can activate right away;
      // subsequent version updates wait safely until clients reload or send SKIP_WAITING.
      if (!self.registration || !self.registration.active) {
        self.skipWaiting();
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        // Remove ancient Inkwell Studio caches immediately; keep nekofolio-offline-* briefly
        // until offlineWebPack migrates unchanged large assets locally (0 network bytes!)
        await Promise.all(
          keys
            .filter((k) => k.startsWith(LEGACY_INKWELL_PREFIX))
            .map((k) => caches.delete(k).catch(() => false))
        );
        // Scrub any poisoned query-string shell cache entries (e.g. /index.html?v=...) from SMART_CACHE
        const smart = await caches.open(SMART_CACHE);
        const smartKeys = await smart.keys();
        await Promise.all(
          smartKeys
            .filter((r) => {
              const u = new URL(r.url);
              return (
                Boolean(u.search) &&
                (u.pathname === BASE ||
                  u.pathname === `${BASE}index.html` ||
                  u.pathname.endsWith("/index.html") ||
                  u.pathname.endsWith("/manifest.webmanifest"))
              );
            })
            .map((r) => smart.delete(r).catch(() => false))
        );
      } catch {
        // ignore
      }
      await self.clients.claim().catch(() => undefined);
      // Notify any open clients that a newer Service Worker version is now active
      try {
        const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const c of list) {
          c.postMessage({ type: "NEKO_SW_UPDATE_READY", version: SW_VERSION });
        }
      } catch {
        // ignore
      }
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (data.type === "CLEAR_SHELL_CACHE") {
    event.waitUntil(
      caches
        .open(SMART_CACHE)
        .then((cache) =>
          Promise.all([
            cache.delete(`${BASE}`),
            cache.delete(`${BASE}index.html`),
            cache.delete(`${BASE}offline-manifest.json`),
          ])
        )
        .catch(() => undefined)
    );
  }
  if (data.type === "CLEANUP_LEGACY_CACHES" || data.type === "SET_ACTIVE_CACHE") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter(
                (k) =>
                  (k.startsWith(LEGACY_NEKO_PREFIX) && k !== SMART_CACHE) ||
                  k.startsWith(LEGACY_INKWELL_PREFIX)
              )
              .map((k) => caches.delete(k).catch(() => false))
          )
        )
        .catch(() => undefined)
    );
  }
});

async function matchSmartThenLegacy(request, options = { ignoreSearch: false }) {
  const matchOpts = { ignoreVary: true, ...options };
  try {
    const smart = await caches.open(SMART_CACHE);
    const direct = await smart.match(request, matchOpts);
    if (direct) return direct;
    if (!matchOpts.ignoreSearch) {
      const directNoQ = await smart.match(request, { ...matchOpts, ignoreSearch: true });
      if (directNoQ) return directNoQ;
    }
    // Fallback across legacy caches during one-time migration
    const anyExact = await caches.match(request, matchOpts);
    if (anyExact) return anyExact;
    if (!matchOpts.ignoreSearch) {
      const anyNoQ = await caches.match(request, { ...matchOpts, ignoreSearch: true });
      if (anyNoQ) return anyNoQ;
    }
  } catch {
    // Cache Storage may throw in restricted/private WebKit contexts
  }
  return null;
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (controller) {
        try {
          controller.abort();
        } catch {
          // ignore
        }
      }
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

function buildOfflineRecoveryHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>NekoFolio — Reconnect Required</title>
  <style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; background:#fff7fb; color:#2c1630; font-family:-apple-system,BlinkMacSystemFont,"Pyidaungsu",sans-serif; box-sizing:border-box; }
    .card { max-width:460px; width:100%; background:#fff; border:1px solid rgba(113,98,217,0.25); border-radius:18px; padding:24px; box-shadow:0 16px 40px rgba(44,22,48,0.12); text-align:center; }
    h1 { font-size:19px; margin:8px 0; }
    p { font-size:13.5px; color:#5b4566; line-height:1.5; margin:8px 0 16px; }
    button { border:none; border-radius:10px; background:#7162d9; color:#fff; font-weight:700; font-size:14px; padding:12px 18px; min-height:44px; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <div style="font-size:36px">🐱📶</div>
    <h1>NekoFolio is offline</h1>
    <p>Connect briefly to load NekoFolio or finish caching the studio. Your saved documents in IndexedDB remain safe. (SW v${SW_VERSION})</p>
    <button type="button" onclick="window.location.reload()">🔄 Retry Connection</button>
  </div>
</body>
</html>`;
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

  // 2. Always Network-First (no-store) with adaptive timeout for offline-manifest.json
  if (url.pathname === `${BASE}offline-manifest.json`) {
    event.respondWith(
      (async () => {
        const canonicalReq = new Request(`${BASE}offline-manifest.json`);
        const cached = await matchSmartThenLegacy(canonicalReq, { ignoreSearch: true });
        try {
          const fresh = await fetchWithTimeout(
            new Request(req.url, { cache: "no-store" }),
            getAdaptiveTimeoutMs("manifest", Boolean(cached))
          );
          if (fresh && fresh.ok && !isHtmlResponse(fresh)) {
            const manifestClone = fresh.clone();
            event.waitUntil(
              caches
                .open(SMART_CACHE)
                .then((c) => c.put(canonicalReq, manifestClone))
                .catch(() => undefined)
            );
            return fresh;
          }
        } catch {
          // offline fallback below
        }
        if (cached) return cached;
        return new Response(JSON.stringify({ error: "offline-manifest-unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      })()
    );
    return;
  }

  // 3. Navigation requests (SPA index.html & standalone sub-apps):
  //    Sub-apps (/hub/, /connect/, /neko-note/, /partnership/, /keyboard/, /wiki/, /type/) cache against their own URLs so they
  //    never overwrite the root NekoFolio SPA shell!
  if (req.mode === "navigate") {
    const isSubApp = /^\/(?:[^/]+\/)?(?:hub|connect|neko-note|partnership|keyboard|wiki|type)(?:\/|$)/i.test(url.pathname);
    event.respondWith(
      (async () => {
        const indexReq = new Request(isSubApp ? url.href.split("?")[0] : `${BASE}index.html`);
        const baseReq = new Request(isSubApp ? indexReq.url : BASE);
        const cachedIndex =
          (await matchSmartThenLegacy(indexReq, { ignoreSearch: true })) ||
          (await matchSmartThenLegacy(baseReq, { ignoreSearch: true }));

        try {
          const freshRaw = await fetchWithTimeout(
            new Request(req.url, { cache: "no-store", redirect: "follow" }),
            getAdaptiveTimeoutMs("navigate", Boolean(cachedIndex))
          );
          if (freshRaw && freshRaw.ok) {
            const fresh = await cleanNavigationResponse(freshRaw);
            // Clone synchronously BEFORE returning `fresh` to the browser (WebKit throws if cloned after return)
            if (isHtmlResponse(fresh)) {
              const idxClone = fresh.clone();
              const baseClone = fresh.clone();
              event.waitUntil(
                caches
                  .open(SMART_CACHE)
                  .then((c) =>
                    Promise.all([
                      c.put(indexReq, idxClone).catch(() => undefined),
                      ...(isSubApp ? [] : [c.put(baseReq, baseClone).catch(() => undefined)]),
                    ])
                  )
                  .catch(() => undefined)
              );
            }
            return fresh;
          }
        } catch {
          // Offline or slow network -> serve cached shell below
        }

        if (cachedIndex) {
          return cleanNavigationResponse(cachedIndex);
        }
        return new Response(buildOfflineRecoveryHtml(), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
          status: 503,
        });
      })()
    );
    return;
  }

  // 3b. Non-navigation programmatic fetches for mutable shell files (e.g. offlineWebPack downloading /index.html)
  //     or explicit cache-busted requests (?_cb=...): ALWAYS go Network-Only (no-store) and NEVER pollute SMART_CACHE!
  if (
    url.searchParams.has("_cb") ||
    url.pathname === BASE ||
    url.pathname === `${BASE}index.html` ||
    url.pathname === `${BASE}manifest.webmanifest`
  ) {
    event.respondWith(
      fetch(new Request(req.url, { cache: "no-store", redirect: "follow" })).catch(async () => {
        const fallback = await matchSmartThenLegacy(new Request(url.pathname), { ignoreSearch: true });
        if (fallback) return fallback;
        return new Response("Offline resource not cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })
    );
    return;
  }

  // 3c. Unhashed sub-app CSS/JS/JSON assets (/wiki/, /type/, /hub/, etc.): ALWAYS Network-First so UI HTML, CSS & JS never mismatch!
  if (/\/(?:wiki|type|hub|keyboard|neko-note|connect)\/(?:[^/]+\.(?:css|js|json|html|svg|webmanifest))?$/i.test(url.pathname)) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetchWithTimeout(new Request(req.url, { cache: "no-store" }), 8000);
          if (fresh && fresh.ok && fresh.type === "basic" && !isHtmlResponse(fresh)) {
            const clone = fresh.clone();
            event.waitUntil(
              caches
                .open(SMART_CACHE)
                .then((c) => c.put(req, clone))
                .catch(() => undefined)
            );
            return fresh;
          }
          if (fresh && fresh.ok) return fresh;
        } catch {
          // offline fallback below
        }
        const cached = await matchSmartThenLegacy(req, { ignoreSearch: false });
        if (cached) return cached;
        return new Response("Offline resource not cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })()
    );
    return;
  }

  // 4. Static assets, hashed JS/CSS chunks, fonts, dictionaries, OCR & AI shards:
  //    Cache-First from persistent smart cache; never cache 404 or HTML responses for JS/CSS/WASM!
  event.respondWith(
    (async () => {
      const isChunk = isAssetChunkPath(url.pathname);
      const cached = await matchSmartThenLegacy(req, { ignoreSearch: false });
      if (cached) {
        // Guard against any previously poisoned HTML error cached under a JS/CSS/WASM URL
        if (!isChunk || !isHtmlResponse(cached)) {
          return cached;
        }
      }
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === "basic") {
          if (!isChunk || !isHtmlResponse(res)) {
            const clone = res.clone();
            event.waitUntil(
              caches
                .open(SMART_CACHE)
                .then((c) => c.put(req, clone))
                .catch(() => undefined)
            );
          }
        }
        return res;
      } catch {
        return new Response("Offline resource not cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })()
  );
});
