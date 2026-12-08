/**
 * NekoWiki Production Serverless Backend — Cloudflare Worker + KV
 * Identical REST API to backend/neko-wiki-server.mjs so GitHub Pages connects globally.
 * Bind KV Namespace: NEKOWIKI_KV
 * Set Wrangler Secrets: ADMIN_PASSWORD_HASH, ADMIN_PASSCODE_HASH, JWT_SECRET
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS },
  });
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toB64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function signJwt(payload, secret, ttlSec = 43200) {
  const header = toB64Url(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const now = Math.floor(Date.now() / 1000);
  const body = toB64Url(new TextEncoder().encode(JSON.stringify({ ...payload, iat: now, exp: now + ttlSec })));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${header}.${body}`));
  return `${header}.${body}.${toB64Url(sig)}`;
}

async function verifyJwt(token, secret) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  const [h, b, s] = parts;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${h}.${b}`));
  if (toB64Url(sig) !== s) return null;
  const parsed = JSON.parse(atob(b.replace(/-/g, "+").replace(/_/g, "/")));
  if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
  return parsed;
}

function detectDevice(ua = "") {
  const s = ua.toLowerCase();
  if (/ipad|tablet/.test(s)) return "tablet";
  if (/mobi|iphone|android/.test(s)) return "mobile";
  return "desktop";
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const kv = env.NEKOWIKI_KV;
    const jwtSecret = env.JWT_SECRET || "change-me-via-wrangler-secret";

    if (request.method === "GET" && url.pathname === "/api/health") {
      const feed = (await kv.get("feed", "json")) || { feedVersion: "2026.12.08.1" };
      return json({ ok: true, service: "nekowiki-cloudflare-worker", feedVersion: feed.feedVersion });
    }

    if (request.method === "GET" && url.pathname === "/api/feed") {
      return json((await kv.get("feed", "json")) || { schemaVersion: 1, feedVersion: "2026.12.08.1" });
    }
    if (request.method === "GET" && url.pathname === "/api/articles") {
      return json((await kv.get("articles", "json")) || { articles: [] });
    }
    if (request.method === "GET" && url.pathname === "/api/glossary") {
      return json((await kv.get("glossary", "json")) || { entries: [] });
    }

    if (request.method === "POST" && url.pathname === "/api/analytics/visit") {
      const body = await request.json().catch(() => ({}));
      const store = (await kv.get("analytics", "json")) || {
        totalViews: 0,
        uniqueVisitors: [],
        dailyViews: {},
        articleViews: {},
        devices: { desktop: 0, mobile: 0, tablet: 0 },
        recentActive: {},
      };
      const visitorId = String(body.visitorId || (await sha256Hex(request.headers.get("CF-Connecting-IP") || "anon")).slice(0, 16));
      const target = String(body.target || "portal");
      const dayKey = new Date().toISOString().slice(0, 10);
      const device = detectDevice(request.headers.get("User-Agent") || "");
      if (!body.heartbeatOnly) {
        store.totalViews += 1;
        store.dailyViews[dayKey] = (store.dailyViews[dayKey] || 0) + 1;
        store.devices[device] = (store.devices[device] || 0) + 1;
        if (target.startsWith("article:")) {
          const id = target.slice("article:".length);
          store.articleViews[id] = (store.articleViews[id] || 0) + 1;
        }
      }
      if (!store.uniqueVisitors.includes(visitorId)) {
        store.uniqueVisitors.push(visitorId);
        if (store.uniqueVisitors.length > 50000) store.uniqueVisitors.shift();
      }
      const nowMs = Date.now();
      store.recentActive[visitorId] = nowMs;
      for (const [k, v] of Object.entries(store.recentActive)) {
        if (nowMs - v > 5 * 60 * 1000) delete store.recentActive[k];
      }
      await kv.put("analytics", JSON.stringify(store));
      return json({ ok: true, activeReadersNow: Object.keys(store.recentActive).length });
    }

    if (request.method === "POST" && url.pathname === "/api/auth/login") {
      const body = await request.json().catch(() => ({}));
      const storedAuth = (await kv.get("auth", "json")) || {
        username: env.ADMIN_USER || "admin",
        passwordHash: env.ADMIN_PASSWORD_SHA256 || (await sha256Hex("neko-wiki-salt:" + (env.ADMIN_PASSWORD || "NekoWiki#2026"))),
        passcodeHash: env.ADMIN_PASSCODE_SHA256 || (await sha256Hex("neko-wiki-pin:" + (env.ADMIN_PIN || "202608"))),
      };
      const passDigest = await sha256Hex("neko-wiki-salt:" + (body.password || ""));
      const pinDigest = await sha256Hex("neko-wiki-pin:" + (body.passcode || ""));
      if (String(body.username || "").trim() !== storedAuth.username || passDigest !== storedAuth.passwordHash || pinDigest !== storedAuth.passcodeHash) {
        return json({ error: "Invalid credentials or passcode" }, 401);
      }
      const token = await signJwt({ sub: storedAuth.username, role: "admin" }, jwtSecret, 43200);
      return json({ ok: true, token, username: storedAuth.username });
    }

    if (url.pathname.startsWith("/api/admin/")) {
      const bearer = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
      const claims = await verifyJwt(bearer, jwtSecret);
      if (!claims || claims.role !== "admin") return json({ error: "Unauthorized" }, 401);

      if (request.method === "GET" && url.pathname === "/api/admin/analytics") {
        const store = (await kv.get("analytics", "json")) || {};
        const nowMs = Date.now();
        const today = new Date().toISOString().slice(0, 10);
        const topArticles = Object.entries(store.articleViews || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([id, views]) => ({ id, views }));
        return json({
          totalViews: store.totalViews || 0,
          uniqueVisitors: (store.uniqueVisitors || []).length,
          todayViews: store.dailyViews?.[today] || 0,
          activeReadersNow: Object.values(store.recentActive || {}).filter((ts) => nowMs - ts <= 300000).length,
          devices: store.devices || { desktop: 0, mobile: 0, tablet: 0 },
          dailyViews: store.dailyViews || {},
          topArticles,
        });
      }

      if (request.method === "POST" && url.pathname === "/api/admin/articles") {
        const art = await request.json();
        const bundle = (await kv.get("articles", "json")) || { schemaVersion: 1, articles: [] };
        bundle.articles = [art, ...(bundle.articles || []).filter((a) => a.id !== art.id)];
        const d = new Date();
        const ver = `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}.${Date.now() % 1000}`;
        bundle.feedVersion = ver;
        await kv.put("articles", JSON.stringify(bundle));
        const feed = { schemaVersion: 1, feedVersion: ver, updatedAt: new Date().toISOString(), announcementEn: `Updated ${art.titleEn || art.titleMy}` };
        await kv.put("feed", JSON.stringify(feed));
        return json({ ok: true, article: art, feed });
      }
    }

    return json({ error: "Not found" }, 404);
  },
};
