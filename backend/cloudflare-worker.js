/**
 * NekoWiki Production Serverless Backend — Cloudflare Workers + KV
 * Endpoints:
 *  - GET  /api/health
 *  - GET  /api/feed | /api/articles | /api/glossary
 *  - POST /api/analytics/visit
 *  - POST /api/auth/login
 *  - GET  /api/admin/analytics
 *  - POST /api/admin/change-credentials
 *  - POST /api/admin/articles | DELETE /api/admin/articles/:id
 *  - POST /api/admin/glossary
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

async function sha256Bytes(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return new Uint8Array(buf);
}

async function sha256Hex(str) {
  const bytes = await sha256Bytes(str);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualBytes(a, b) {
  if (!a || !b || a.byteLength !== b.byteLength) return false;
  if (crypto.subtle && typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function toB64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromB64Url(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const raw = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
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
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${h}.${b}`)));
    const actual = fromB64Url(s);
    if (!timingSafeEqualBytes(expected, actual)) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromB64Url(b)));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function detectDevice(ua = "") {
  const s = ua.toLowerCase();
  if (/ipad|tablet/.test(s)) return "tablet";
  if (/mobi|iphone|android/.test(s)) return "mobile";
  return "desktop";
}

function bumpFeedVersion(prevVersion) {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
  if (String(prevVersion || "").startsWith(ymd + ".")) {
    return `${ymd}.${Number(String(prevVersion).split(".").pop() || "1") + 1}`;
  }
  return `${ymd}.1`;
}

const SEED_ORIGIN = "https://htetofficial.github.io/nekofolio/wiki";

async function bootstrapKey(kv, key, remoteFile) {
  let val = await kv.get(key, "json");
  if (val) return val;
  try {
    const resp = await fetch(`${SEED_ORIGIN}/${remoteFile}`, { cf: { cacheTtl: 60 } });
    if (resp.ok) {
      val = await resp.json();
      await kv.put(key, JSON.stringify(val));
      return val;
    }
  } catch {}
  return null;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const kv = env.NEKOWIKI_KV;
    if (!kv) return json({ error: "NEKOWIKI_KV binding missing" }, 500);
    const jwtSecret = env.JWT_SECRET;
    if (!jwtSecret) return json({ error: "JWT_SECRET secret not configured" }, 500);

    try {
      if (request.method === "GET" && url.pathname === "/api/health") {
        const feed = (await bootstrapKey(kv, "feed", "live-feed.json")) || { feedVersion: "2026.12.08.1" };
        return json({ ok: true, service: "nekowiki-cloudflare-worker", feedVersion: feed.feedVersion, sseClients: 0 });
      }

      if (request.method === "GET" && url.pathname === "/api/feed") {
        return json((await bootstrapKey(kv, "feed", "live-feed.json")) || { schemaVersion: 1, feedVersion: "2026.12.08.1" });
      }
      if (request.method === "GET" && url.pathname === "/api/articles") {
        return json((await bootstrapKey(kv, "articles", "live-articles.json")) || { schemaVersion: 1, articles: [] });
      }
      if (request.method === "GET" && url.pathname === "/api/glossary") {
        return json((await bootstrapKey(kv, "glossary", "contemporary-glossary.json")) || { schemaVersion: 1, entries: [] });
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
        const ip = request.headers.get("CF-Connecting-IP") || "anon";
        const visitorId = String(body.visitorId || (await sha256Hex(ip + (request.headers.get("User-Agent") || ""))).slice(0, 16)).slice(0, 64);
        const target = String(body.target || "portal").slice(0, 100);
        const dayKey = new Date().toISOString().slice(0, 10);
        const device = detectDevice(request.headers.get("User-Agent") || "");

        if (!body.heartbeatOnly) {
          store.totalViews = (store.totalViews || 0) + 1;
          store.dailyViews[dayKey] = (store.dailyViews[dayKey] || 0) + 1;
          store.devices[device] = (store.devices[device] || 0) + 1;
          if (target.startsWith("article:")) {
            const slug = target.slice("article:".length);
            store.articleViews[slug] = (store.articleViews[slug] || 0) + 1;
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
        const ipHash = (await sha256Hex(request.headers.get("CF-Connecting-IP") || "anon")).slice(0, 16);
        const failKey = `auth_fail:${ipHash}`;
        const fail = (await kv.get(failKey, "json")) || { count: 0, lockedUntil: 0 };
        if (fail.lockedUntil > Date.now()) {
          return json({ error: `Too many failed attempts. Retry in ${Math.ceil((fail.lockedUntil - Date.now()) / 1000)}s.` }, 429);
        }

        const body = await request.json().catch(() => ({}));
        let storedAuth = await kv.get("auth", "json");
        if (!storedAuth) {
          storedAuth = {
            username: env.ADMIN_USER || "admin",
            passwordSalt: "nw-p-salt-v2",
            passwordHashHex: env.ADMIN_PASSWORD_HASH,
            pinSalt: "nw-pin-salt-v2",
            pinHashHex: env.ADMIN_PASSCODE_HASH,
          };
        }
        if (!storedAuth.passwordHashHex || !storedAuth.pinHashHex) {
          return json({ error: "Admin credential hashes not provisioned yet" }, 500);
        }

        const passActual = await sha256Bytes(`${storedAuth.passwordSalt}:${body.password || ""}`);
        const pinActual = await sha256Bytes(`${storedAuth.pinSalt}:${body.passcode || ""}`);
        const passExpected = fromHex(storedAuth.passwordHashHex);
        const pinExpected = fromHex(storedAuth.pinHashHex);

        const ok =
          String(body.username || "").trim() === storedAuth.username &&
          timingSafeEqualBytes(passActual, passExpected) &&
          timingSafeEqualBytes(pinActual, pinExpected);

        if (!ok) {
          fail.count += 1;
          if (fail.count >= 5) {
            fail.lockedUntil = Date.now() + 60 * 1000;
            fail.count = 0;
          }
          await kv.put(failKey, JSON.stringify(fail), { expirationTtl: 300 });
          return json({ error: "Invalid username, password, or security passcode" }, 401);
        }

        await kv.delete(failKey);
        const token = await signJwt({ sub: storedAuth.username, role: "admin" }, jwtSecret, 43200);
        return json({ ok: true, token, username: storedAuth.username, expiresIn: 43200 });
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

        if (request.method === "POST" && url.pathname === "/api/admin/change-credentials") {
          const body = await request.json().catch(() => ({}));
          let auth = (await kv.get("auth", "json")) || {
            username: env.ADMIN_USER || "admin",
            passwordSalt: "nw-p-salt-v2",
            passwordHashHex: env.ADMIN_PASSWORD_HASH,
            pinSalt: "nw-pin-salt-v2",
            pinHashHex: env.ADMIN_PASSCODE_HASH,
          };
          const curActual = await sha256Bytes(`${auth.passwordSalt}:${body.currentPassword || ""}`);
          if (!timingSafeEqualBytes(curActual, fromHex(auth.passwordHashHex))) {
            return json({ error: "Current password verification failed" }, 403);
          }
          if (body.newUsername && String(body.newUsername).trim().length >= 3) {
            auth.username = String(body.newUsername).trim();
          }
          if (body.newPassword && String(body.newPassword).length >= 6) {
            auth.passwordHashHex = await sha256Hex(`${auth.passwordSalt}:${body.newPassword}`);
          }
          if (body.newPasscode && String(body.newPasscode).length >= 4) {
            auth.pinHashHex = await sha256Hex(`${auth.pinSalt}:${body.newPasscode}`);
          }
          auth.updatedAt = new Date().toISOString();
          await kv.put("auth", JSON.stringify(auth));
          return json({ ok: true, username: auth.username });
        }

        if (request.method === "POST" && url.pathname === "/api/admin/articles") {
          const art = await request.json();
          if (!art?.id || !art?.titleMy) return json({ error: "Article requires 'id' and 'titleMy'" }, 400);
          const clean = { ...art, updatedAt: new Date().toISOString() };
          delete clean.isCustom;
          delete clean.isLive;
          const curFeed = (await bootstrapKey(kv, "feed", "live-feed.json")) || { feedVersion: "2026.12.08.1" };
          const ver = bumpFeedVersion(curFeed.feedVersion);
          const bundle = (await bootstrapKey(kv, "articles", "live-articles.json")) || { schemaVersion: 1, articles: [] };
          bundle.articles = [clean, ...(bundle.articles || []).filter((a) => a.id !== clean.id)];
          bundle.feedVersion = ver;
          bundle.updatedAt = new Date().toISOString();
          await kv.put("articles", JSON.stringify(bundle));
          const nextFeed = {
            schemaVersion: 1,
            feedVersion: ver,
            updatedAt: bundle.updatedAt,
            announcementMy: `🌐 ဆောင်းပါးအသစ်/ပြင်ဆင်မှု: ${clean.titleMy}`,
            announcementEn: `🌐 NekoWiki Live v${ver}: ${clean.titleEn || clean.titleMy}`,
            articlesCount: bundle.articles.length,
          };
          await kv.put("feed", JSON.stringify(nextFeed));
          return json({ ok: true, article: clean, feed: nextFeed });
        }

        if (request.method === "DELETE" && url.pathname.startsWith("/api/admin/articles/")) {
          const targetId = decodeURIComponent(url.pathname.slice("/api/admin/articles/".length));
          const curFeed = (await bootstrapKey(kv, "feed", "live-feed.json")) || { feedVersion: "2026.12.08.1" };
          const ver = bumpFeedVersion(curFeed.feedVersion);
          const bundle = (await bootstrapKey(kv, "articles", "live-articles.json")) || { schemaVersion: 1, articles: [] };
          const before = (bundle.articles || []).length;
          bundle.articles = (bundle.articles || []).filter((a) => a.id !== targetId);
          bundle.feedVersion = ver;
          bundle.updatedAt = new Date().toISOString();
          await kv.put("articles", JSON.stringify(bundle));
          const nextFeed = { schemaVersion: 1, feedVersion: ver, updatedAt: bundle.updatedAt, articlesCount: bundle.articles.length };
          await kv.put("feed", JSON.stringify(nextFeed));
          return json({ ok: true, removed: before - bundle.articles.length, feed: nextFeed });
        }

        if (request.method === "POST" && url.pathname === "/api/admin/glossary") {
          const payload = await request.json();
          const curFeed = (await bootstrapKey(kv, "feed", "live-feed.json")) || { feedVersion: "2026.12.08.1" };
          const ver = bumpFeedVersion(curFeed.feedVersion);
          const gloss = (await bootstrapKey(kv, "glossary", "contemporary-glossary.json")) || { schemaVersion: 1, entries: [] };
          if (Array.isArray(payload.entries)) {
            gloss.entries = payload.entries;
          } else if (payload.entry?.en) {
            gloss.entries = [payload.entry, ...(gloss.entries || []).filter((e) => e.en !== payload.entry.en)];
          } else {
            return json({ error: "Provide 'entries' or 'entry'" }, 400);
          }
          gloss.totalEntries = gloss.entries.length;
          gloss.feedVersion = ver;
          await kv.put("glossary", JSON.stringify(gloss));
          const nextFeed = { schemaVersion: 1, feedVersion: ver, updatedAt: new Date().toISOString(), glossaryCount: gloss.totalEntries };
          await kv.put("feed", JSON.stringify(nextFeed));
          return json({ ok: true, totalEntries: gloss.totalEntries, feed: nextFeed });
        }
      }

      return json({ error: "Not found" }, 404);
    } catch (err) {
      return json({ error: err.message || "Internal server error" }, 500);
    }
  },
};

function fromHex(hex) {
  const s = String(hex || "");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
