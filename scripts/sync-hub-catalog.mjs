#!/usr/bin/env node
/**
 * Zero-Touch Neko Hub Catalog Auto-Sync Script
 * Scans all published GitHub Releases for htetofficial/nekofolio and automatically:
 * 1. Updates existing app versions, download URLs, sizes & release history
 * 2. Auto-registers ANY brand-new Neko app release family (e.g. v1.0.0-neko-music) into public/hub/channels.json!
 */

import fs from "node:fs";
import path from "node:path";

const REPO = process.env.GITHUB_REPOSITORY || "htetofficial/nekofolio";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const CATALOG_PATH = path.resolve("public/hub/channels.json");

function parseSemver(v) {
  const m = String(v || "").match(/(\d+)\.(\d+)\.(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
}

function isNewer(a, b) {
  const va = parseSemver(a);
  const vb = parseSemver(b);
  for (let i = 0; i < 3; i++) {
    if (va[i] !== vb[i]) return va[i] > vb[i];
  }
  return false;
}

function inferChannel(rel) {
  const tag = (rel.tag_name || "").toLowerCase();
  if (tag.includes("nightly") || tag.includes("dev")) return "alpha-nightly";
  if (rel.prerelease || tag.includes("beta") || tag.includes("rc")) return "alpha-beta";
  return "alpha-stable";
}

function classifyAppId(tag) {
  const low = tag.toLowerCase();
  if (low.endsWith("-hub")) return "__hub__";
  if (low.includes("neko-mobile")) return "neko-mobile";
  if (low.includes("neko-keyboard")) return "neko-keyboard";
  if (low.includes("neko-type")) return "neko-type";
  if (low.includes("neko-connect")) return "neko-connect";
  if (low.includes("neko-note")) return "nekonote";
  if (low.includes("-lite")) return "neko-lite";
  if (/^v\d+\.\d+\.\d+$/.test(low)) return "nekofolio";
  const m = tag.match(/^v[\d.]+(?:-[a-zA-Z0-9]+)?-([a-zA-Z][a-zA-Z0-9-]+)$/);
  return m ? m[1].toLowerCase() : null;
}

function extractVersion(tag) {
  const m = tag.match(/v?(\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?)/);
  if (!m) return tag.replace(/^v/, "");
  return m[1].replace(/-(neko-[a-z0-9-]+|hub|lite)$/i, "");
}

function buildDownloadsMap(rel, primaryAndroidMode = "phone") {
  const assets = rel.assets || [];
  const downloads = {};
  const phoneApk = assets.find((a) => /phone.*\.apk$/i.test(a.name));
  const tabletApk = assets.find((a) => /tablet.*\.apk$/i.test(a.name));
  const apk = assets.find((a) => a.name.endsWith(".apk"));
  const ipa = assets.find((a) => a.name.endsWith(".ipa"));
  const dmg = assets.find((a) => a.name.endsWith(".dmg"));
  const exe = assets.find((a) => a.name.endsWith(".exe"));
  const msi = assets.find((a) => a.name.endsWith(".msi"));
  const appImg = assets.find((a) => a.name.endsWith(".AppImage"));
  const deb = assets.find((a) => a.name.endsWith(".deb"));
  const fmt = (a) => `${(a.size / 1048576).toFixed(2)} MiB`;

  if (phoneApk || tabletApk) {
    if (phoneApk) downloads["android-phone"] = { file: phoneApk.name, url: phoneApk.browser_download_url, size: fmt(phoneApk) };
    if (tabletApk) downloads["android-tablet"] = { file: tabletApk.name, url: tabletApk.browser_download_url, size: fmt(tabletApk) };
  } else if (apk) {
    const entry = { file: apk.name, url: apk.browser_download_url, size: fmt(apk) };
    if (primaryAndroidMode === "phone") {
      downloads["android-phone"] = entry;
      downloads["android-tablet"] = entry;
    } else {
      downloads["android-tablet"] = entry;
    }
  }
  if (ipa) downloads.ipad = { file: ipa.name, url: ipa.browser_download_url, size: fmt(ipa) };
  if (dmg) downloads.macos = { file: dmg.name, url: dmg.browser_download_url, size: fmt(dmg) };
  if (exe) {
    downloads.windows = {
      file: exe.name,
      url: exe.browser_download_url,
      size: fmt(exe),
      ...(msi ? { secondaryUrl: msi.browser_download_url, secondaryLabel: `MSI (${fmt(msi)})` } : {}),
    };
  }
  if (appImg || deb) {
    const primaryLinux = appImg || deb;
    downloads.linux = {
      file: primaryLinux.name,
      url: primaryLinux.browser_download_url,
      size: fmt(primaryLinux),
      ...(appImg && deb ? { secondaryUrl: deb.browser_download_url, secondaryLabel: `DEB (${fmt(deb)})` } : {}),
    };
  }
  return downloads;
}

async function main() {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "NekoHub-Catalog-Sync" };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=50`, { headers });
  if (!res.ok) throw new Error(`GitHub Releases API failed: HTTP ${res.status}`);
  const releases = (await res.json()).filter((r) => !r.draft);

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const byId = new Map(catalog.apps.map((a) => [a.id, a]));
  let changed = false;

  for (const rel of releases) {
    const appId = classifyAppId(rel.tag_name);
    if (!appId) continue;

    if (appId === "__hub__") {
      const hubVer = extractVersion(rel.tag_name);
      if (isNewer(hubVer, catalog.hubLatestVersion)) {
        catalog.hubLatestVersion = hubVer;
        changed = true;
      }
      continue;
    }

    const ver = extractVersion(rel.tag_name);
    const ch = inferChannel(rel);
    const date = (rel.published_at || "").slice(0, 10);
    const firstBin = (rel.assets || []).find((a) => /\.(apk|dmg|exe|msi|AppImage|deb|ipa)$/i.test(a.name));
    const sizeStr = firstBin ? `${(firstBin.size / 1048576).toFixed(2)} MiB` : "Release";

    let app = byId.get(appId);
    if (!app) {
      // BRAND-NEW APP AUTO-REGISTERED INTO channels.json!
      const prettyName = appId.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
      const dls = buildDownloadsMap(rel, "phone");
      const platforms = Object.keys(dls);
      if (!platforms.length) {
        dls.web = { file: "View Release", url: rel.html_url, size: "GitHub" };
        platforms.push("web");
      }
      const chObj = {
        version: ver,
        tag: rel.tag_name,
        date,
        size: sizeStr,
        notesEn: rel.name || `${prettyName} v${ver}`,
        notesMy: `${prettyName} v${ver} — အလိုအလျောက် စာရင်းထည့်သွင်းထားသော App အသစ် ✨`,
        downloads: dls,
      };
      app = {
        id: appId,
        name: prettyName,
        androidPackage: `com.nekofolio.${appId.replace(/^neko-/, "").replace(/-/g, "")}`,
        taglineEn: rel.name || `New Neko Ecosystem App (${prettyName})`,
        taglineMy: `Neko Ecosystem App အသစ် (${prettyName}) ✨`,
        category: "Neko Ecosystem",
        logo: "./app-icons/neko-hub.png",
        accent: "#EC4899",
        platforms,
        primaryAndroidMode: dls["android-phone"] ? "phone" : "tablet",
        tagPattern: appId,
        features: ["Auto-registered by Neko Hub CI Sync", "Direct verified installer downloads"],
        featuresMy: ["Neko Hub မှ အလိုအလျောက် စာရင်းတိုးပေးထားသည်", "တိုက်ရိုက် Install & Update လုပ်နိုင်"],
        channels: { "alpha-stable": chObj, "alpha-beta": chObj, "alpha-nightly": chObj },
        history: [],
      };
      catalog.apps.unshift(app);
      byId.set(appId, app);
      changed = true;
      console.log(`+ Auto-registered NEW app: ${appId} (${ver})`);
    }

    // Add to history if missing
    app.history = app.history || [];
    if (!app.history.some((h) => h.tag === rel.tag_name)) {
      app.history.unshift({
        version: ver,
        tag: rel.tag_name,
        channel: ch,
        date,
        size: sizeStr,
        url: firstBin ? firstBin.browser_download_url : rel.html_url,
        summary: rel.name || rel.tag_name,
      });
      changed = true;
    }

    // Update channel pointer if newer
    const curCh = app.channels?.[ch];
    if (!curCh || isNewer(ver, curCh.version)) {
      const dls = { ...(curCh?.downloads || {}), ...buildDownloadsMap(rel, app.primaryAndroidMode || "phone") };
      app.channels[ch] = {
        ...(curCh || {}),
        version: ver,
        tag: rel.tag_name,
        date,
        size: sizeStr,
        downloads: dls,
      };
      changed = true;
      console.log(`^ Updated ${appId} [${ch}] -> v${ver}`);
    }
  }

  if (changed) {
    catalog.generatedAt = new Date().toISOString();
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n", "utf8");
    console.log("Updated public/hub/channels.json successfully.");
  } else {
    console.log("public/hub/channels.json is already up to date.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
