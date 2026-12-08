#!/usr/bin/env node
/**
 * NekoWiki Production Backend Server (Zero External Dependencies · Node 20+)
 *
 * Capabilities:
 *  - Cryptographic Admin Authentication (Username + Password + Security Passcode via scrypt salted hashes)
 *  - HMAC-SHA256 Signed Stateless JWT Sessions + Brute-Force Lockout Protection
 *  - Real Persistent Visitor & Reader Analytics (Unique Visitors, Total Views, Daily Trends, Device Split, Top Articles, Active Heartbeat)
 *  - Live CMS Content Store (Articles & Glossary) with Instant Server-Sent Events (SSE) Push Auto-Update to ALL Connected Users
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_WIKI_DIR = path.join(ROOT_DIR, "public", "wiki");
const DATA_DIR = process.env.NEKO_DATA_DIR || path.join(__dirname, "data");

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "0.0.0.0";

fs.mkdirSync(DATA_DIR, { recursive: true });

const AUTH_FILE = path.join(DATA_DIR, "auth.json");
const ANALYTICS_FILE = path.join(DATA_DIR, "analytics.json");
const LIVE_ARTICLES_FILE = path.join(DATA_DIR, "live-articles.json");
const LIVE_GLOSSARY_FILE = path.join(DATA_DIR, "contemporary-glossary.json");
const LIVE_FEED_FILE = path.join(DATA_DIR, "live-feed.json");

/* ------------------------------------------------------------------
   Cryptographic Helpers (scrypt Password/Passcode + HMAC-SHA256 JWT)
   ------------------------------------------------------------------ */
function hashSecret(secret, saltHex = crypto.randomBytes(16).toString("hex")) {
  const derived = crypto.scryptSync(String(secret), saltHex, 64).toString("hex");
  return `${saltHex}:${derived}`;
}

function verifySecret(secret, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 2) return false;
  const [saltHex, expectedHex] = parts;
  const derived = crypto.scryptSync(String(secret), saltHex, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signJwt(payload, secret, ttlSec = 43200) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + ttlSec })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------
   Atomic Store Initialization
   ------------------------------------------------------------------ */
function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (_) {}
  return fallback;
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

function initStores() {
  if (!fs.existsSync(AUTH_FILE)) {
    const initUser = process.env.NEKO_ADMIN_USER || "admin";
    const initPass = process.env.NEKO_ADMIN_PASSWORD || "NekoWiki#2026";
    const initPin = process.env.NEKO_ADMIN_PIN || "202608";
    writeJsonAtomic(AUTH_FILE, {
      username: initUser,
      passwordHash: hashSecret(initPass),
      passcodeHash: hashSecret(initPin),
      jwtSecret: crypto.randomBytes(32).toString("hex"),
      updatedAt: new Date().toISOString(),
    });
  }

  if (!fs.existsSync(ANALYTICS_FILE)) {
    writeJsonAtomic(ANALYTICS_FILE, {
      totalViews: 0,
      uniqueVisitors: [],
      dailyViews: {},
      articleViews: {},
      devices: { desktop: 0, mobile: 0, tablet: 0 },
      recentActive: {},
    });
  }

  // Bootstrap content files from public/wiki if backend store isn't populated yet
  for (const [dest, srcName] of [
    [LIVE_ARTICLES_FILE, "live-articles.json"],
    [LIVE_GLOSSARY_FILE, "contemporary-glossary.json"],
    [LIVE_FEED_FILE, "live-feed.json"],
  ]) {
    if (!fs.existsSync(dest)) {
      const publicSrc = path.join(PUBLIC_WIKI_DIR, srcName);
      if (fs.existsSync(publicSrc)) {
        fs.copyFileSync(publicSrc, dest);
      }
    }
  }
}

initStores();

/* Rate Limiting for Auth Attempts */
const loginFailures = new Map(); // ip -> { count, lockedUntil }

/* Connected SSE Clients for Instant Live Auto-Update Push */
const sseClients = new Set();

function broadcastLiveEvent(eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function getClientIp(req) {
  return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
    .split(",")[0]
    .trim();
}

function detectDevice(ua = "") {
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(s)) return "tablet";
  if (/mobi|iphone|android/.test(s)) return "mobile";
  return "desktop";
}

function bumpFeedVersion(prevVersion) {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
  if (String(prevVersion || "").startsWith(ymd + ".")) {
    const n = Number(String(prevVersion).split(".").pop() || "1");
    return `${ymd}.${n + 1}`;
  }
  return `${ymd}.1`;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(data));
}

function readBodyJson(req, limitBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function requireAdmin(req, res) {
  const authHeader = String(req.headers.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const auth = readJsonSafe(AUTH_FILE, {});
  const payload = verifyJwt(token, auth.jwtSecret);
  if (!payload || payload.role !== "admin") {
    sendJson(res, 401, { error: "Unauthorized: Invalid or expired session token" });
    return null;
  }
  return payload;
}

function syncFeedMetadata(announcementMy, announcementEn) {
  const curFeed = readJsonSafe(LIVE_FEED_FILE, {});
  const artBundle = readJsonSafe(LIVE_ARTICLES_FILE, { articles: [] });
  const glossBundle = readJsonSafe(LIVE_GLOSSARY_FILE, { entries: [] });
  const newVer = bumpFeedVersion(curFeed.feedVersion || artBundle.feedVersion);
  const now = new Date().toISOString();

  artBundle.feedVersion = newVer;
  artBundle.updatedAt = now;
  writeJsonAtomic(LIVE_ARTICLES_FILE, artBundle);

  if (glossBundle && Array.isArray(glossBundle.entries)) {
    glossBundle.feedVersion = newVer;
    glossBundle.totalEntries = glossBundle.entries.length;
    writeJsonAtomic(LIVE_GLOSSARY_FILE, glossBundle);
  }

  const nextFeed = {
    schemaVersion: 1,
    feedVersion: newVer,
    updatedAt: now,
    announcementMy: announcementMy || `🌐 NekoWiki Live v${newVer} Update`,
    announcementEn: announcementEn || `🌐 NekoWiki Live v${newVer} synced`,
    articlesCount: artBundle.articles?.length || 0,
    glossaryCount: glossBundle.entries?.length || 0,
  };
  writeJsonAtomic(LIVE_FEED_FILE, nextFeed);

  // Also mirror to public/wiki/ when writable locally so static host stays in sync
  if (process.env.NEKO_NO_PUBLIC_MIRROR !== "1") {
    try {
      if (fs.existsSync(PUBLIC_WIKI_DIR)) {
        writeJsonAtomic(path.join(PUBLIC_WIKI_DIR, "live-articles.json"), artBundle);
        if (glossBundle?.entries) {
          writeJsonAtomic(path.join(PUBLIC_WIKI_DIR, "contemporary-glossary.json"), glossBundle);
        }
      }
    } catch (_) {}
  }

  broadcastLiveEvent("feed_update", {
    feedVersion: newVer,
    updatedAt: now,
    articles: artBundle.articles || [],
    glossary: glossBundle,
    announcementMy: nextFeed.announcementMy,
    announcementEn: nextFeed.announcementEn,
  });

  return nextFeed;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = reqUrl.pathname;

  try {
    // Health
    if (req.method === "GET" && pathname === "/api/health") {
      const feed = readJsonSafe(LIVE_FEED_FILE, {});
      return sendJson(res, 200, {
        ok: true,
        service: "nekowiki-backend",
        feedVersion: feed.feedVersion || "1.0",
        sseClients: sseClients.size,
      });
    }

    // Real-Time Server-Sent Events Stream for Live Auto-Updates
    if (req.method === "GET" && pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      });
      const feed = readJsonSafe(LIVE_FEED_FILE, {});
      res.write(`event: connected\ndata: ${JSON.stringify({ feedVersion: feed.feedVersion, connectedClients: sseClients.size + 1 })}\n\n`);
      sseClients.add(res);
      const keepAlive = setInterval(() => {
        try { res.write(": keepalive\n\n"); } catch (_) {}
      }, 25000);
      req.on("close", () => {
        clearInterval(keepAlive);
        sseClients.delete(res);
      });
      return;
    }

    // Public Feed & Content Endpoints
    if (req.method === "GET" && pathname === "/api/feed") {
      return sendJson(res, 200, readJsonSafe(LIVE_FEED_FILE, {}));
    }
    if (req.method === "GET" && pathname === "/api/articles") {
      return sendJson(res, 200, readJsonSafe(LIVE_ARTICLES_FILE, { articles: [] }));
    }
    if (req.method === "GET" && pathname === "/api/glossary") {
      return sendJson(res, 200, readJsonSafe(LIVE_GLOSSARY_FILE, { entries: [] }));
    }

    // Public Analytics Hit Endpoint
    if (req.method === "POST" && pathname === "/api/analytics/visit") {
      const body = await readBodyJson(req);
      const store = readJsonSafe(ANALYTICS_FILE, {
        totalViews: 0,
        uniqueVisitors: [],
        dailyViews: {},
        articleViews: {},
        devices: { desktop: 0, mobile: 0, tablet: 0 },
        recentActive: {},
      });
      const ipHash = crypto.createHash("sha256").update(getClientIp(req) + (req.headers["user-agent"] || "")).digest("hex").slice(0, 16);
      const visitorId = String(body.visitorId || ipHash).slice(0, 64);
      const target = String(body.target || "portal").slice(0, 100);
      const dayKey = new Date().toISOString().slice(0, 10);
      const device = detectDevice(req.headers["user-agent"] || "");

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
      // Prune visitors inactive > 5 minutes
      for (const [vid, ts] of Object.entries(store.recentActive)) {
        if (nowMs - ts > 5 * 60 * 1000) delete store.recentActive[vid];
      }

      writeJsonAtomic(ANALYTICS_FILE, store);
      return sendJson(res, 200, {
        ok: true,
        activeReadersNow: Object.keys(store.recentActive).length,
      });
    }

    // Admin Auth Login (Username + Password + Security Passcode + Lockout)
    if (req.method === "POST" && pathname === "/api/auth/login") {
      const ip = getClientIp(req);
      const fail = loginFailures.get(ip) || { count: 0, lockedUntil: 0 };
      if (fail.lockedUntil > Date.now()) {
        const waitSec = Math.ceil((fail.lockedUntil - Date.now()) / 1000);
        return sendJson(res, 429, { error: `Too many failed attempts. Retry in ${waitSec}s.` });
      }

      const body = await readBodyJson(req);
      const auth = readJsonSafe(AUTH_FILE, {});
      const userOk = String(body.username || "").trim() === auth.username;
      const passOk = verifySecret(body.password || "", auth.passwordHash);
      const pinOk = verifySecret(body.passcode || "", auth.passcodeHash);

      if (!userOk || !passOk || !pinOk) {
        fail.count += 1;
        if (fail.count >= 5) {
          fail.lockedUntil = Date.now() + 60 * 1000;
          fail.count = 0;
        }
        loginFailures.set(ip, fail);
        return sendJson(res, 401, { error: "Invalid username, password, or security passcode" });
      }

      loginFailures.delete(ip);
      const token = signJwt({ sub: auth.username, role: "admin" }, auth.jwtSecret, 43200);
      return sendJson(res, 200, {
        ok: true,
        token,
        username: auth.username,
        expiresIn: 43200,
      });
    }

    // Authenticated Admin Routes
    if (pathname.startsWith("/api/admin/")) {
      const admin = requireAdmin(req, res);
      if (!admin) return;

      if (req.method === "GET" && pathname === "/api/admin/analytics") {
        const store = readJsonSafe(ANALYTICS_FILE, {});
        const nowMs = Date.now();
        const activeReadersNow = Object.values(store.recentActive || {}).filter((ts) => nowMs - ts <= 5 * 60 * 1000).length;
        const today = new Date().toISOString().slice(0, 10);
        const topArticles = Object.entries(store.articleViews || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([id, views]) => ({ id, views }));
        return sendJson(res, 200, {
          totalViews: store.totalViews || 0,
          uniqueVisitors: (store.uniqueVisitors || []).length,
          todayViews: store.dailyViews?.[today] || 0,
          activeReadersNow,
          connectedLiveStreams: sseClients.size,
          devices: store.devices || { desktop: 0, mobile: 0, tablet: 0 },
          dailyViews: store.dailyViews || {},
          topArticles,
        });
      }

      if (req.method === "POST" && pathname === "/api/admin/change-credentials") {
        const body = await readBodyJson(req);
        const auth = readJsonSafe(AUTH_FILE, {});
        if (!verifySecret(body.currentPassword || "", auth.passwordHash)) {
          return sendJson(res, 403, { error: "Current password verification failed" });
        }
        if (body.newUsername && String(body.newUsername).trim().length >= 3) {
          auth.username = String(body.newUsername).trim();
        }
        if (body.newPassword && String(body.newPassword).length >= 6) {
          auth.passwordHash = hashSecret(body.newPassword);
        }
        if (body.newPasscode && String(body.newPasscode).length >= 4) {
          auth.passcodeHash = hashSecret(body.newPasscode);
        }
        auth.updatedAt = new Date().toISOString();
        writeJsonAtomic(AUTH_FILE, auth);
        return sendJson(res, 200, { ok: true, username: auth.username });
      }

      if (req.method === "POST" && pathname === "/api/admin/articles") {
        const article = await readBodyJson(req);
        if (!article || !article.id || !article.titleMy) {
          return sendJson(res, 400, { error: "Article requires 'id' and 'titleMy'" });
        }
        const clean = { ...article, updatedAt: new Date().toISOString() };
        delete clean.isCustom;
        delete clean.isLive;
        const bundle = readJsonSafe(LIVE_ARTICLES_FILE, { schemaVersion: 1, articles: [] });
        bundle.articles = [clean, ...(bundle.articles || []).filter((a) => a.id !== clean.id)];
        writeJsonAtomic(LIVE_ARTICLES_FILE, bundle);
        const feed = syncFeedMetadata(
          `🌐 ဆောင်းပါးအသစ်/ပြင်ဆင်မှု: ${clean.titleMy}`,
          `🌐 Live Article Published: ${clean.titleEn || clean.titleMy}`
        );
        return sendJson(res, 200, { ok: true, article: clean, feed });
      }

      if (req.method === "DELETE" && pathname.startsWith("/api/admin/articles/")) {
        const targetId = decodeURIComponent(pathname.slice("/api/admin/articles/".length));
        const bundle = readJsonSafe(LIVE_ARTICLES_FILE, { schemaVersion: 1, articles: [] });
        const before = (bundle.articles || []).length;
        bundle.articles = (bundle.articles || []).filter((a) => a.id !== targetId);
        writeJsonAtomic(LIVE_ARTICLES_FILE, bundle);
        const feed = syncFeedMetadata();
        return sendJson(res, 200, { ok: true, removed: before - bundle.articles.length, feed });
      }

      if (req.method === "POST" && pathname === "/api/admin/glossary") {
        const payload = await readBodyJson(req);
        const gloss = readJsonSafe(LIVE_GLOSSARY_FILE, { schemaVersion: 1, entries: [] });
        if (Array.isArray(payload.entries)) {
          gloss.entries = payload.entries;
        } else if (payload.entry && payload.entry.en) {
          gloss.entries = [payload.entry, ...(gloss.entries || []).filter((e) => e.en !== payload.entry.en)];
        } else {
          return sendJson(res, 400, { error: "Provide 'entries' array or 'entry' object" });
        }
        gloss.totalEntries = gloss.entries.length;
        writeJsonAtomic(LIVE_GLOSSARY_FILE, gloss);
        const feed = syncFeedMetadata(
          `📖 ခေတ်ပြိုင်အဘိဓာန် Update (${gloss.totalEntries} Terms)`,
          `📖 Live Glossary Updated (${gloss.totalEntries} Terms)`
        );
        return sendJson(res, 200, { ok: true, totalEntries: gloss.totalEntries, feed });
      }
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => {
    console.log(`NekoWiki Backend API listening on http://${HOST}:${PORT}`);
  });
}

export { server };
