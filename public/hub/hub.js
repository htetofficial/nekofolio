/**
 * Neko Hub & Launcher — Cross-Platform App Manager (Windows, macOS, Linux, Android Phone/Tablet, Web)
 * - Alpha Stable / Alpha Beta / Alpha Nightly Release Channels with plain-language guides
 * - Live GitHub Releases auto-update check, version switcher & SHA-256 verification
 * - Android 2-Mode Launcher (Phone Mode: Neko Keyboard | Tablet Mode: Full Office Suite)
 * - Automatic Calendar-Aware Seasonal Themes (Christmas, New Year, Thingyan, Sakura, Thadingyut, Studio)
 */

const GITHUB_RELEASES_API = "https://api.github.com/repos/htetofficial/nekofolio/releases?per_page=40";
const REMOTE_CATALOG_URLS = [
  "https://htetofficial.github.io/nekofolio/hub/channels.json",
  "https://raw.githubusercontent.com/htetofficial/nekofolio/main/public/hub/channels.json",
];

const STORAGE_KEYS = {
  channel: "neko-hub-channel",
  platform: "neko-hub-platform",
  androidMode: "neko-hub-android-mode",
  season: "neko-hub-season",
  lang: "neko-hub-lang",
  installed: "neko-hub-installed-v1",
  autoUpdate: "neko-hub-auto-update",
  seasonalAnim: "neko-hub-seasonal-anim",
  colorScheme: "neko-hub-color-scheme",
  seenApps: "neko-hub-seen-apps-v1",
  seenVersions: "neko-hub-seen-versions-v1",
  notifications: "neko-hub-notifications-v1",
};

const SEASONS = {
  christmas: {
    emoji: "🎄",
    titleBi: "Merry Christmas · ခရစ္စမတ်အထူး Neko Hub",
    titleMy: "🎄 ခရစ္စမတ်အထူး Neko Hub & Launcher",
    titleEn: "🎄 Merry Christmas — Festive Neko Hub & Launcher",
    descBi: "ခရစ္စမတ်ရာသီအထူး နှင်းစက်လေးများနှင့်အတူ Neko Ecosystem App အားလုံးကို တစ်နေရာတည်းမှ Install, Auto-Update နှင့် Version ပြောင်းလဲနိုင်ပါပြီ။",
    descMy: "ခရစ္စမတ်နှင်းစက်လေးများနှင့်အတူ App အားလုံးကို အလွယ်တကူ Install & Auto-Update လုပ်နိုင်ပါပြီ။",
    descEn: "Automatic December holiday edition with gentle snow & glowing garlands — manage all Neko apps in one place.",
    particles: ["❄", "❅", "✦", "🎄", "✨"],
    bulbs: ["#ef4444", "#22c55e", "#facc15", "#38bdf8", "#f472b6"],
  },
  newyear: {
    emoji: "🎆",
    titleBi: "Happy New Year · နှစ်သစ်မင်္ဂလာ Neko Hub",
    titleMy: "🎆 နှစ်သစ်ကူးအထူး Neko Hub",
    titleEn: "🎆 Happy New Year — Sparkle Edition",
    descBi: "နှစ်သစ်မှာ Neko Ecosystem ဗားရှင်းအသစ်များဖြင့် ပျော်ရွှင်အောင်မြင်စွာ စတင်လိုက်ပါ။",
    descMy: "နှစ်သစ်အတွက် နောက်ဆုံးထွက် Neko Apps များကို အလွယ်တကူ Update လုပ်ပါ။",
    descEn: "Ring in the new year with fresh releases across Windows, macOS, Linux, Android & Web.",
    particles: ["✨", "🎆", "⭐", "🥂", "✦"],
    bulbs: ["#facc15", "#818cf8", "#f472b6", "#34d399"],
  },
  thingyan: {
    emoji: "💦",
    titleBi: "Happy Thingyan · မြန်မာနှစ်သစ်ကူး သင်္ကြန် Neko Hub",
    titleMy: "💦 ပိတောက်ပန်းလေးတွေနဲ့ သင်္ကြန်အထူး Neko Hub",
    titleEn: "💦 Happy Thingyan — Myanmar New Year Padauk Edition",
    descBi: "ပိတောက်ပန်းရွှေဝါလေးများနှင့် အေးမြသောသင်္ကြန်ရေစက်များဖြင့် မင်္ဂလာနှစ်သစ်ဖြစ်ပါစေ။",
    descMy: "ပိတောက်ပန်းနှင့် ရေစက်လေးများဖြင့် သင်္ကြန်ကာလအထူး Theme။",
    descEn: "Golden Padauk blossoms & refreshing April water shimmer celebrating Myanmar New Year.",
    particles: ["🌼", "💧", "✨", "💛", "💦"],
    bulbs: ["#facc15", "#38bdf8", "#fbbf24", "#60a5fa"],
  },
  sakura: {
    emoji: "🌸",
    titleBi: "Sakura Spring · နွေဦးဆာကူရာ Neko Hub",
    titleMy: "🌸 နွေဦးဆာကူရာ Neko Hub",
    titleEn: "🌸 Sakura Spring — Soft Blossom Edition",
    descBi: "နွေဦးဆာကူရာပန်းပွင့်လေးများဖြင့် နူးညံ့လှပသော Neko Ecosystem Launcher။",
    descMy: "ဆာကူရာပန်းပွင့်လေးများနှင့် နွေဦးအထူး Theme။",
    descEn: "Soft pastel cherry blossoms drifting gently across your Neko Hub.",
    particles: ["🌸", "✿", "🩷", "✦", "🌷"],
    bulbs: ["#f472b6", "#c084fc", "#fbcfe8"],
  },
  thadingyut: {
    emoji: "🏮",
    titleBi: "Happy Thadingyut · သီတင်းကျွတ်မီးထွန်းပွဲတော် Neko Hub",
    titleMy: "🏮 သီတင်းကျွတ် မီးပုံးပျံအထူး Neko Hub",
    titleEn: "🏮 Happy Thadingyut — Festival of Lights Edition",
    descBi: "ရွှေရောင်မီးပုံးပျံလေးများဖြင့် သာယာအေးချမ်းသော သီတင်းကျွတ်အခါသမယဖြစ်ပါစေ။",
    descMy: "သီတင်းကျွတ်မီးပုံးပျံလေးများ လွင့်တက်နေသော အထူး Theme။",
    descEn: "Warm glowing paper lanterns rising softly for Myanmar's Festival of Lights.",
    particles: ["🏮", "🕯️", "✨", "🌟", "✦"],
    bulbs: ["#f97316", "#facc15", "#fb923c", "#fde047"],
  },
  studio: {
    emoji: "✨",
    titleBi: "Neko Hub · Classic Studio Mode",
    titleMy: "✨ Neko Hub · ရိုးရှင်းသပ်ရပ် Studio ပုံစံ",
    titleEn: "✨ Neko Hub — Classic Studio Edition",
    descBi: "တစ်နှစ်ပတ်လုံး အေးဆေးသပ်ရပ်စွာ အသုံးပြုနိုင်သော Neko Studio Launcher။",
    descMy: "တစ်နှစ်ပတ်လုံး သုံးနိုင်သော Neko Studio ပုံစံ။",
    descEn: "Clean everyday launcher for installing, updating & switching Neko app versions.",
    particles: ["✦", "✧", "🐾"],
    bulbs: [],
  },
};

const ALL_LOGOS = [
  { name: "Neko Hub", role: "Unified Launcher", src: "./app-icons/neko-hub.png" },
  { name: "NekoFolio", role: "Word & Docs", src: "./app-icons/nekofolio.svg" },
  { name: "NekoGrid", role: "Spreadsheets", src: "./app-icons/nekogrid.svg" },
  { name: "NekoFrame", role: "Presentations", src: "./app-icons/nekoframe.svg" },
  { name: "NekoPress", role: "Book Publishing", src: "./app-icons/nekopress.svg" },
  { name: "NekoReader", role: "E-Book Library", src: "./app-icons/nekoreader.svg" },
  { name: "NekoNote", role: "Notes & Vault", src: "./app-icons/neko-note.png" },
  { name: "Neko Lite", role: "Modular Suite", src: "./app-icons/neko-lite.svg" },
  { name: "NekoMobile", role: "Mobile-First Phone", src: "./app-icons/nekomobile.png" },
  { name: "Neko Keyboard", role: "Android Phone IME", src: "./app-icons/neko-keyboard.jpg" },
];

const state = {
  catalog: null,
  liveReleases: [],
  liveSyncOk: false,
  lastSyncedAt: null,
  channel: safeGet(STORAGE_KEYS.channel) || "alpha-stable",
  platform: safeGet(STORAGE_KEYS.platform) || detectPlatform(),
  androidMode: safeGet(STORAGE_KEYS.androidMode) || detectAndroidMode(),
  seasonPref: safeGet(STORAGE_KEYS.season) || "auto",
  lang: safeGet(STORAGE_KEYS.lang) || "bi",
  autoUpdate: safeGet(STORAGE_KEYS.autoUpdate) !== "false",
  seasonalAnim: safeGet(STORAGE_KEYS.seasonalAnim) !== "false",
  installed: loadInstalledMap(),
  notifications: loadJsonStorage(STORAGE_KEYS.notifications, []),
  isTauriNative: typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__),
  nativeRuntime: null,
  deferredPwaPrompt: null,
};

function loadJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key, value) {
  safeSet(key, JSON.stringify(value));
}

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeSet(key, val) {
  try {
    if (val === null) localStorage.removeItem(key);
    else localStorage.setItem(key, val);
  } catch { /* ignore */ }
}

function loadInstalledMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.installed);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveInstalledMap() {
  safeSet(STORAGE_KEYS.installed, JSON.stringify(state.installed));
}

function detectPlatform() {
  const ua = (navigator.userAgent || "").toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "web";
}

function detectAndroidMode() {
  const minDim = Math.min(window.innerWidth || 400, window.innerHeight || 800);
  return minDim >= 600 ? "tablet" : "phone";
}

function resolveCalendarSeason(now = new Date()) {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (m === 12 && d <= 26) return "christmas";
  if ((m === 12 && d >= 27) || (m === 1 && d <= 7)) return "newyear";
  if (m === 4 && d >= 10 && d <= 20) return "thingyan";
  if ((m === 2 && d >= 15) || m === 3 || (m === 4 && d <= 9)) return "sakura";
  if ((m === 10 && d >= 15) || (m === 11 && d <= 10)) return "thadingyut";
  return "studio";
}

function activeSeasonId() {
  return state.seasonPref === "auto" ? resolveCalendarSeason() : state.seasonPref;
}

function t(bi, my, en) {
  if (state.lang === "my") return my;
  if (state.lang === "en") return en;
  return bi;
}

function showToast(msg) {
  const el = document.getElementById("hubToast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { el.hidden = true; }, 3200);
}

// ==================== SEASONAL RENDERING ====================

function applySeason() {
  const id = activeSeasonId();
  const cfg = SEASONS[id] || SEASONS.studio;
  document.body.dataset.season = id;
  document.body.classList.toggle("no-anim", !state.seasonalAnim);

  const selectEl = document.getElementById("seasonSelect");
  const iconEl = document.getElementById("seasonSelectIcon");
  if (selectEl) selectEl.value = state.seasonPref;
  if (iconEl) iconEl.textContent = cfg.emoji;

  document.getElementById("seasonalEmoji").textContent = cfg.emoji;
  document.getElementById("seasonalTitle").textContent = t(cfg.titleBi, cfg.titleMy, cfg.titleEn);
  document.getElementById("seasonalDesc").textContent = t(cfg.descBi, cfg.descMy, cfg.descEn);

  // Ambient drifting particles
  const ambient = document.getElementById("seasonalAmbient");
  ambient.innerHTML = "";
  if (state.seasonalAnim && cfg.particles.length) {
    const count = id === "studio" ? 8 : 18;
    for (let i = 0; i < count; i++) {
      const span = document.createElement("span");
      span.className = "ambient-particle";
      span.textContent = cfg.particles[i % cfg.particles.length];
      span.style.left = `${(i * 5.7 + 2) % 97}%`;
      span.style.fontSize = `${10 + (i % 4) * 3}px`;
      span.style.setProperty("--dur", `${10 + (i % 6) * 2.1}s`);
      span.style.setProperty("--delay", `-${(i * 1.3) % 12}s`);
      span.style.setProperty("--drift", `${(i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 7)}px`);
      ambient.appendChild(span);
    }
  }

  // Festive top lights for Christmas & Thadingyut
  const lights = document.getElementById("fairyLights");
  lights.innerHTML = "";
  if (state.seasonalAnim && cfg.bulbs.length) {
    for (let i = 0; i < 18; i++) {
      const b = document.createElement("span");
      b.className = "fairy-bulb";
      b.style.setProperty("--bulb-color", cfg.bulbs[i % cfg.bulbs.length]);
      b.style.setProperty("--bulb-delay", `${(i % 5) * 0.35}s`);
      lights.appendChild(b);
    }
  }
}

// ==================== SEMVER & CHANNEL LOGIC ====================

function parseVersionTuple(v) {
  const m = String(v || "").match(/(\d+)\.(\d+)\.(\d+)/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function isNewerVersion(candidate, current) {
  if (!candidate || !current) return false;
  if (candidate === current) return false;
  const a = parseVersionTuple(candidate);
  const b = parseVersionTuple(current);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function classifyReleaseChannel(rel) {
  const tag = (rel.tag_name || "").toLowerCase();
  if (tag.includes("nightly") || tag.includes("canary") || tag.includes("dev")) return "alpha-nightly";
  if (rel.prerelease || tag.includes("beta") || tag.includes("rc") || tag.includes("alpha")) return "alpha-beta";
  return "alpha-stable";
}

const DEFAULT_EXCLUDED_TAGS = new Set([
  "v0.1.0-nightly-neko-connect",
  "v1.0.0-neko-keyboard",
  "v1.1.0-neko-keyboard",
  "v1.2.0-neko-keyboard",
  "v1.2.1-neko-keyboard",
  "v1.0.0-neko-mobile",
  "v1.0.0-hub",
  "v1.1.0-hub-ipa",
  "v0.1.0",
  "v0.2.0",
  "v0.2.1",
  "v0.2.2",
  "v0.2.9",
  "v0.3.0",
]);

function getExcludedTags() {
  const set = new Set(DEFAULT_EXCLUDED_TAGS);
  for (const tag of state.catalog?.excludedTags || []) {
    if (tag) set.add(tag);
  }
  return set;
}

function mergeLiveReleasesIntoCatalog() {
  if (!state.catalog) return;
  const excludedTags = getExcludedTags();

  // Purge any excluded/error history items from cached or static catalog
  for (const app of state.catalog.apps) {
    app.history = (app.history || []).filter((h) => h.tag && !excludedTags.has(h.tag));
  }
  if (!state.liveReleases.length) return;

  const knownIds = new Set();
  for (const a of state.catalog.apps) {
    knownIds.add(a.id.toLowerCase());
    knownIds.add(a.id.toLowerCase().replace(/-/g, ""));
    if (a.tagPattern) knownIds.add(a.tagPattern.toLowerCase());
  }

  for (const app of state.catalog.apps) {
    const matched = state.liveReleases.filter((rel) => {
      if (rel.draft) return false;
      const rawTag = rel.tag_name || "";
      if (excludedTags.has(rawTag)) return false;
      const hasBinary = (rel.assets || []).some((a) => /\.(apk|dmg|exe|msi|AppImage|deb|ipa)$/i.test(a.name));
      if (!hasBinary) return false;
      const tag = rawTag.toLowerCase();
      if (app.id === "neko-keyboard") return tag.includes("neko-keyboard");
      if (app.id === "neko-mobile") return tag.includes("neko-mobile");
      if (app.id === "neko-lite") return tag.includes("-lite");
      if (app.id === "nekofolio") return /^v\d+\.\d+\.\d+$/.test(tag);
      if (app.tagPattern) return tag.includes(app.tagPattern.toLowerCase());
      return false;
    });

    if (!matched.length) continue;

    // Enrich history with any live releases not yet in static catalog
    const knownTags = new Set((app.history || []).map((h) => h.tag));
    for (const rel of matched) {
      if (knownTags.has(rel.tag_name)) continue;
      const firstBinary = (rel.assets || []).find((a) => /\.(apk|dmg|exe|msi|AppImage|deb|ipa)$/i.test(a.name));
      app.history = app.history || [];
      app.history.unshift({
        version: rel.tag_name.replace(/^v/, "").replace(/-(neko-keyboard|neko-mobile)$/, ""),
        tag: rel.tag_name,
        channel: classifyReleaseChannel(rel),
        date: (rel.published_at || "").slice(0, 10),
        size: firstBinary ? `${(firstBinary.size / 1048576).toFixed(2)} MiB` : "Release",
        url: firstBinary ? firstBinary.browser_download_url : rel.html_url,
        summary: rel.name || rel.tag_name,
      });
    }

    // Update channel latest pointer if a newer live release arrived in that channel
    for (const ch of ["alpha-stable", "alpha-beta", "alpha-nightly"]) {
      const topLive = matched.find((r) => classifyReleaseChannel(r) === ch);
      if (!topLive) continue;
      const liveVer = topLive.tag_name.replace(/^v/, "").replace(/-(neko-keyboard|neko-mobile)$/, "");
      const existing = app.channels[ch];
      if (!existing || isNewerVersion(liveVer, existing.version)) {
        const apk = (topLive.assets || []).find((a) => a.name.endsWith(".apk"));
        const dmg = (topLive.assets || []).find((a) => a.name.endsWith(".dmg"));
        const exe = (topLive.assets || []).find((a) => a.name.endsWith(".exe"));
        const appImage = (topLive.assets || []).find((a) => a.name.endsWith(".AppImage"));
        const downloads = { ...(existing?.downloads || {}) };
        if (apk) {
          const isPhoneApp = app.primaryAndroidMode === "phone" || app.id === "neko-keyboard" || app.id === "neko-mobile";
          const targetKey = isPhoneApp ? "android-phone" : "android-tablet";
          downloads[targetKey] = { file: apk.name, url: apk.browser_download_url, size: `${(apk.size / 1048576).toFixed(2)} MiB` };
          if (isPhoneApp) downloads["android-tablet"] = downloads[targetKey];
        }
        if (dmg) downloads.macos = { file: dmg.name, url: dmg.browser_download_url, size: `${(dmg.size / 1048576).toFixed(2)} MiB` };
        if (exe) downloads.windows = { file: exe.name, url: exe.browser_download_url, size: `${(exe.size / 1048576).toFixed(2)} MiB` };
        if (appImage) downloads.linux = { file: appImage.name, url: appImage.browser_download_url, size: `${(appImage.size / 1048576).toFixed(2)} MiB` };
        app.channels[ch] = {
          ...(existing || {}),
          version: liveVer,
          tag: topLive.tag_name,
          date: (topLive.published_at || "").slice(0, 10),
          downloads,
        };
      }
    }
  }

  // AUTO-DISCOVERY: Automatically add any brand-new app release family not yet in channels.json!
  const discoveredGroups = new Map();
  for (const rel of state.liveReleases) {
    if (rel.draft) continue;
    const tag = rel.tag_name || "";
    if (!tag || excludedTags.has(tag) || tag.endsWith("-hub") || tag.endsWith("-hub-ipa") || tag.includes("neko-keyboard") || tag.includes("neko-mobile") || tag.includes("-lite") || /^v\d+\.\d+\.\d+$/.test(tag)) {
      continue;
    }
    const hasBinary = (rel.assets || []).some((a) => /\.(apk|dmg|exe|msi|AppImage|deb)$/i.test(a.name));
    if (!hasBinary) continue;
    const m = tag.match(/^v[\d.]+(?:-[a-zA-Z0-9]+)?-([a-zA-Z][a-zA-Z0-9-]+)$/);
    if (!m) continue;
    const slug = m[1].toLowerCase();
    if (knownIds.has(slug) || knownIds.has(slug.replace(/-/g, ""))) continue;
    if (!discoveredGroups.has(slug)) discoveredGroups.set(slug, []);
    discoveredGroups.get(slug).push(rel);
  }

  for (const [slug, rels] of discoveredGroups.entries()) {
    const latest = rels[0];
    const assets = latest.assets || [];
    const apk = assets.find((a) => a.name.endsWith(".apk"));
    const dmg = assets.find((a) => a.name.endsWith(".dmg"));
    const exe = assets.find((a) => a.name.endsWith(".exe"));
    const appImage = assets.find((a) => a.name.endsWith(".AppImage"));
    const downloads = {};
    const platforms = [];
    if (apk) {
      const dl = { file: apk.name, url: apk.browser_download_url, size: `${(apk.size / 1048576).toFixed(2)} MiB` };
      downloads["android-phone"] = dl;
      downloads["android-tablet"] = dl;
      platforms.push("android-phone", "android-tablet");
    }
    if (dmg) { downloads.macos = { file: dmg.name, url: dmg.browser_download_url, size: `${(dmg.size / 1048576).toFixed(2)} MiB` }; platforms.push("macos"); }
    if (exe) { downloads.windows = { file: exe.name, url: exe.browser_download_url, size: `${(exe.size / 1048576).toFixed(2)} MiB` }; platforms.push("windows"); }
    if (appImage) { downloads.linux = { file: appImage.name, url: appImage.browser_download_url, size: `${(appImage.size / 1048576).toFixed(2)} MiB` }; platforms.push("linux"); }
    if (!platforms.length) {
      downloads.web = { file: "View Release", url: latest.html_url, size: "GitHub" };
      platforms.push("web");
    }
    const ver = (latest.tag_name.match(/(\d+\.\d+\.\d+)/) || [])[1] || latest.tag_name.replace(/^v/, "");
    const prettyName = slug.split("-").map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
    const chPayload = {
      version: ver,
      tag: latest.tag_name,
      date: (latest.published_at || "").slice(0, 10),
      size: apk ? `${(apk.size / 1048576).toFixed(2)} MiB` : "Release",
      notesEn: latest.name || "Auto-discovered Neko Ecosystem App",
      notesMy: "GitHub Releases မှ အလိုအလျောက် စာရင်းထည့်သွင်းထားသော App အသစ် ✨",
      downloads,
    };
    state.catalog.apps.unshift({
      id: slug,
      name: prettyName,
      taglineEn: latest.name || "Auto-discovered Neko Ecosystem Release",
      taglineMy: "အလိုအလျောက် တွေ့ရှိထားသော Neko App အသစ် ✨",
      category: "Auto-Discovered",
      logo: "./app-icons/neko-hub.png",
      accent: "#EC4899",
      platforms,
      primaryAndroidMode: apk ? "phone" : "tablet",
      tagPattern: slug,
      isNewlyDiscovered: true,
      features: ["Automatically discovered from GitHub Releases", "Direct verified installer downloads"],
      featuresMy: ["GitHub Releases မှ အလိုအလျောက် စာရင်းတိုးပေးထားသည်", "တိုက်ရိုက် Install & Version Switch လုပ်နိုင်"],
      channels: { "alpha-stable": chPayload, "alpha-beta": chPayload, "alpha-nightly": chPayload },
      history: rels.map((r) => {
        const bin = (r.assets || []).find((a) => /\.(apk|dmg|exe|msi|AppImage|deb)$/i.test(a.name));
        return {
          version: (r.tag_name.match(/(\d+\.\d+\.\d+)/) || [])[1] || r.tag_name.replace(/^v/, ""),
          tag: r.tag_name,
          channel: classifyReleaseChannel(r),
          date: (r.published_at || "").slice(0, 10),
          size: bin ? `${(bin.size / 1048576).toFixed(2)} MiB` : "Release",
          url: bin ? bin.browser_download_url : r.html_url,
          summary: r.name || r.tag_name,
        };
      }),
    });
    knownIds.add(slug);
  }
}

// ==================== NOTIFICATION ENGINE (NEW APPS & UPDATES) ====================

function evaluateHubNotifications() {
  if (!state.catalog?.apps?.length) return;
  const seenApps = new Set(loadJsonStorage(STORAGE_KEYS.seenApps, []));
  const seenVersions = loadJsonStorage(STORAGE_KEYS.seenVersions, {});
  const isBaseline = seenApps.size === 0;
  const newlyCreated = [];

  for (const app of state.catalog.apps) {
    const chData = app.channels?.[state.channel] || app.channels?.["alpha-stable"];
    const ver = chData?.version || "";
    if (!isBaseline) {
      if (!seenApps.has(app.id)) {
        app.isNewlyDiscovered = true;
        newlyCreated.push({
          id: `newapp-${app.id}-${Date.now()}`,
          type: "new_app",
          appId: app.id,
          title: `🆕 App အသစ်ထွက်ပြီ: ${app.name}!`,
          body: `${app.taglineMy || app.taglineEn} (v${ver})`,
          timestamp: new Date().toISOString(),
          read: false,
        });
      } else if (ver && seenVersions[app.id] && isNewerVersion(ver, seenVersions[app.id])) {
        newlyCreated.push({
          id: `upd-${app.id}-${ver}-${Date.now()}`,
          type: "update",
          appId: app.id,
          title: `⬆️ Update အသစ်: ${app.name} v${ver}`,
          body: chData?.notesMy || chData?.notesEn || `Version ${ver} is ready to install.`,
          timestamp: new Date().toISOString(),
          read: false,
        });
      }
    }
    seenApps.add(app.id);
    if (ver) seenVersions[app.id] = ver;
  }

  if (isBaseline && state.notifications.length === 0) {
    state.notifications = [{
      id: "welcome-noti-v110",
      type: "info",
      appId: "neko-hub",
      title: "🎉 Neko Hub v1.1.0 Auto-Discovery Ready!",
      body: "App အသစ်တိုးလိုက်တိုင်းနှင့် ဗားရှင်းအသစ်ထွက်တိုင်း အလိုအလျောက် စာရင်းတိုးပြီး Notification ပေးပါမည်။",
      timestamp: new Date().toISOString(),
      read: false,
    }];
    saveJsonStorage(STORAGE_KEYS.notifications, state.notifications);
  } else if (newlyCreated.length > 0) {
    state.notifications = [...newlyCreated, ...state.notifications].slice(0, 40);
    saveJsonStorage(STORAGE_KEYS.notifications, state.notifications);
    showToast(newlyCreated[0].title);
    // Fire OS/Browser Notification if user granted permission
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      for (const n of newlyCreated.slice(0, 2)) {
        try { new Notification(n.title, { body: n.body, icon: "./app-icons/neko-hub.png" }); } catch { /* ignore */ }
      }
    }
  }

  saveJsonStorage(STORAGE_KEYS.seenApps, Array.from(seenApps));
  saveJsonStorage(STORAGE_KEYS.seenVersions, seenVersions);
  renderNotificationBadge();
}

function renderNotificationBadge() {
  const badge = document.getElementById("notiBadge");
  if (!badge) return;
  const unread = (state.notifications || []).filter((n) => !n.read).length;
  badge.textContent = String(unread);
  badge.hidden = unread === 0;
}

function renderNotificationsDialog() {
  const list = document.getElementById("notiList");
  const enableBtn = document.getElementById("enableBrowserNotiBtn");
  if (enableBtn && typeof Notification !== "undefined") {
    enableBtn.textContent = Notification.permission === "granted"
      ? "✅ Browser Alerts Active"
      : "🔔 Enable Browser Alerts";
  }
  if (!list) return;
  list.innerHTML = "";
  if (!state.notifications.length) {
    list.innerHTML = `<div class="noti-card"><strong>✨ All caught up!</strong><p>App အသစ် သို့မဟုတ် Update ထွက်လာတာနဲ့ ဒီနေရာမှာ အလိုအလျောက် ပေါ်လာပါမည်။</p></div>`;
    return;
  }
  for (const n of state.notifications) {
    const card = document.createElement("div");
    card.className = `noti-card${n.read ? "" : " is-unread"}`;
    const dt = new Date(n.timestamp);
    const ts = Number.isNaN(dt.getTime()) ? "" : dt.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    card.innerHTML = `
      <div class="noti-card-head">
        <strong>${n.title}</strong>
        <span class="noti-card-time">${ts}</span>
      </div>
      <p>${n.body}</p>
    `;
    list.appendChild(card);
  }
}

async function refreshRemoteCatalog() {
  const ts = Date.now();
  for (const baseUrl of REMOTE_CATALOG_URLS) {
    try {
      const res = await fetch(`${baseUrl}?t=${ts}`, { cache: "no-store" });
      if (res.ok) {
        const remote = await res.json();
        if (remote && Array.isArray(remote.apps) && remote.apps.length > 0) {
          const prevApps = state.catalog?.apps || [];
          const remoteIds = new Set(remote.apps.map((a) => a.id));
          const localExtras = prevApps.filter((a) => a?.id && !remoteIds.has(a.id));
          state.catalog = { ...remote, apps: [...remote.apps, ...localExtras] };
          return true;
        }
      }
    } catch { /* try next */ }
  }
  return false;
}

async function checkLiveUpdates(silent = false) {
  const btn = document.getElementById("checkUpdatesBtn");
  const syncDot = document.getElementById("liveSyncDot");
  const syncLabel = document.getElementById("liveSyncLabel");
  if (btn) btn.classList.add("is-loading");
  if (syncLabel) syncLabel.textContent = t("GitHub Releases နှင့် App အသစ်များ စစ်ဆေးနေသည်…", "App အသစ်နှင့် Update စစ်ဆေးနေသည်…", "Syncing catalog & GitHub Releases…");

  try {
    // 1. Fetch fresh remote channels.json so Desktop & Web Hub immediately see newly added apps!
    await refreshRemoteCatalog();

    // 2. Fetch live GitHub Releases for auto-discovery & version updates
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      state.liveReleases = data;
      state.liveSyncOk = true;
      state.lastSyncedAt = new Date();
      mergeLiveReleasesIntoCatalog();
      evaluateHubNotifications();
      if (syncDot) syncDot.classList.add("is-live");
      const hhmm = state.lastSyncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      if (syncLabel) {
        syncLabel.textContent = t(
          `Auto-Discovery Live ✓ (${state.catalog.apps.length} apps · ${data.length} releases · ${hhmm})`,
          `တိုက်ရိုက်ချိတ်ဆက်ပြီး ✓ (${state.catalog.apps.length} apps · ${hhmm})`,
          `Live Auto-Discovery ✓ (${state.catalog.apps.length} apps · ${data.length} releases · ${hhmm})`
        );
      }
      if (!silent) showToast(t("✅ App အသစ်များနှင့် ဗားရှင်းအသစ်များ စစ်ဆေးပြီးပါပြီ!", "✅ စစ်ဆေးပြီးပါပြီ!", "✅ Catalog & Releases synced live!"));
    }
  } catch {
    state.liveSyncOk = false;
    evaluateHubNotifications();
    if (syncLabel) {
      syncLabel.textContent = t("Offline Manifest Mode (Local Catalog)", "Offline Catalog ဖြင့် ပြသနေသည်", "Offline Catalog Mode");
    }
    if (!silent) showToast(t("ℹ️ Offline Catalog ကို သုံးနေပါသည်", "ℹ️ Offline Catalog ဖြင့် ပြသနေပါသည်", "ℹ️ Using local offline manifest"));
  } finally {
    if (btn) btn.classList.remove("is-loading");
    renderAll();
  }
}

// ==================== NATIVE TAURI BRIDGE (OPTIONAL) ====================

async function invokeTauri(cmd, args = {}) {
  const internals = window.__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== "function") return null;
  return internals.invoke(cmd, args);
}

async function initTauriRuntime() {
  if (!state.isTauriNative) return;
  try {
    const info = await invokeTauri("get_hub_runtime");
    if (info) {
      state.nativeRuntime = info;
      const badge = document.getElementById("hubRuntimeBadge");
      if (badge) badge.textContent = `v${info.version} · Native ${info.platform}`;
      const nativeCard = document.getElementById("hubNativeDownloadCard");
      if (nativeCard) {
        nativeCard.querySelector("h3").textContent = `⚡ Running Neko Hub Native (${info.platform} · ${info.arch})`;
        nativeCard.querySelector("p").textContent = "Native Downloads + SHA-256 Verification Enabled ✓";
      }
      // Auto-select matching native platform on first launch
      if (!safeGet(STORAGE_KEYS.platform)) {
        if (info.platform === "macos") state.platform = "macos";
        else if (info.platform === "windows") state.platform = "windows";
        else if (info.platform === "linux") state.platform = "linux";
        else if (info.platform === "android") state.platform = "android";
      }
    }
  } catch { /* fallback cleanly to web mode */ }
}

async function handleInstallAction(app, dl, version, tag) {
  if (!dl || !dl.url) return;

  // Track installed version inside Hub
  state.installed[app.id] = {
    version,
    tag,
    channel: state.channel,
    installedAt: new Date().toISOString(),
  };
  saveInstalledMap();
  renderStatusAndCounts();
  renderAppsGrid();

  // Web app launch (relative path like "../?app=folio")
  if (dl.url.startsWith("../") || dl.isWebFallback) {
    if (state.isTauriNative) {
      const fullUrl = dl.url.startsWith("http")
        ? dl.url
        : `https://htetofficial.github.io/nekofolio/${dl.url.replace(/^\.\.\//, "")}`;
      try {
        await invokeTauri("open_external_url", { url: fullUrl });
        showToast(`🚀 Opening ${app.name}…`);
        return;
      } catch { /* fall through */ }
    }
    window.open(dl.url, "_blank", "noopener,noreferrer");
    showToast(`🚀 Launching ${app.name} (${version})`);
    return;
  }

  // Native Desktop Tauri download + SHA-256 verification!
  if (state.isTauriNative && state.nativeRuntime && state.nativeRuntime.platform !== "android") {
    showToast(`⬇️ Downloading ${dl.file}…`);
    try {
      const res = await invokeTauri("download_and_verify", {
        url: dl.url,
        filename: dl.file,
        expectedSha256: app.channels[state.channel]?.sha256 || "",
      });
      if (res && res.savedPath) {
        const verifiedNote = res.sha256Verified ? " (SHA-256 Verified ✓)" : "";
        showToast(`✅ Saved ${dl.file}${verifiedNote}`);
        return;
      }
    } catch {
      // Fallback to native browser download
      try {
        await invokeTauri("open_external_url", { url: dl.url });
        showToast(`⬇️ Opening download for ${dl.file}`);
        return;
      } catch { /* fall through */ }
    }
  }

  // Standard Web / Android browser download
  const a = document.createElement("a");
  a.href = dl.url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast(`⬇️ Downloading ${app.name} ${version} (${dl.size || ""})`);
}

// ==================== UI RENDERERS ====================

function effectivePlatformKey() {
  if (state.platform === "android") {
    return state.androidMode === "phone" ? "android-phone" : "android-tablet";
  }
  return state.platform;
}

function renderNativeHubCard() {
  const container = document.getElementById("nativeHubButtons");
  if (!container || !state.catalog) return;
  const hd = state.catalog.hubDownloads;
  const detected = detectPlatform();
  const entries = [
    { key: "windows", emoji: "🪟", name: "Windows", sub: ".exe / .msi", url: hd.windows.url },
    { key: "macos", emoji: "🍎", name: "macOS", sub: "Apple Silicon .dmg", url: hd.macos.url },
    { key: "linux", emoji: "🐧", name: "Linux", sub: ".AppImage / .deb", url: hd.linux.url },
    { key: "android", emoji: "🤖", name: "Android", sub: "Phone + Tablet .apk", url: hd.android.url },
    ...(hd.ipad ? [{ key: "ipad", emoji: "📲", name: "iPad / iOS", sub: "Advanced Sideload .ipa", url: hd.ipad.url }] : []),
  ];
  container.innerHTML = "";
  for (const item of entries) {
    const a = document.createElement("a");
    a.className = `native-dl-btn${detected === item.key ? " is-recommended" : ""}`;
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.innerHTML = `<span aria-hidden="true">${item.emoji}</span><span>${item.name}<small>${item.sub}</small></span>`;
    container.appendChild(a);
  }
}

function renderChannelCards() {
  const grid = document.getElementById("channelGrid");
  if (!grid || !state.catalog) return;
  grid.innerHTML = "";

  for (const ch of state.catalog.channels) {
    const checked = state.channel === ch.id;
    const label = document.createElement("label");
    label.className = "channel-card";
    label.innerHTML = `
      <input type="radio" name="release-channel" value="${ch.id}" ${checked ? "checked" : ""} />
      <div class="channel-head">
        <span aria-hidden="true">${ch.icon}</span>
        <span class="channel-title">${t(ch.nameEn, ch.nameMy, ch.nameEn)}</span>
        <span class="channel-badge badge-${ch.riskLevel}">${ch.badge}</span>
      </div>
      <p class="channel-desc">${t(ch.shortMy + " · " + ch.shortEn, ch.guideMy, ch.guideEn)}</p>
      <div class="stability-meter">
        <div class="stability-labels">
          <span>${t("တည်ငြိမ်မှု · Stability", "တည်ငြိမ်မှု", "Stability")}</span>
          <strong>${ch.stabilityScore}%</strong>
        </div>
        <div class="stability-track">
          <div class="stability-fill fill-${ch.riskLevel}" style="width:${ch.stabilityScore}%"></div>
        </div>
      </div>
    `;
    const radio = label.querySelector("input");
    radio.addEventListener("change", () => {
      state.channel = ch.id;
      safeSet(STORAGE_KEYS.channel, ch.id);
      showToast(`${ch.icon} Switched channel to ${ch.nameEn}`);
      renderAll();
    });
    grid.appendChild(label);
  }

  const warn = document.getElementById("nightlyWarning");
  if (warn) warn.hidden = state.channel !== "alpha-nightly";
}

function renderPlatformTabs() {
  const tabs = document.querySelectorAll('#platformTablist [role="tab"]');
  tabs.forEach((tab) => {
    const selected = tab.dataset.platform === state.platform;
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("tabindex", selected ? "0" : "-1");
  });

  const panel = document.getElementById("appsGrid");
  if (panel) panel.setAttribute("aria-labelledby", `tab-${state.platform}`);

  const androidBar = document.getElementById("androidModeBar");
  const isAndroid = state.platform === "android";
  if (androidBar) androidBar.hidden = !isAndroid;

  if (isAndroid) {
    document.getElementById("androidPhoneBtn").setAttribute("aria-pressed", String(state.androidMode === "phone"));
    document.getElementById("androidTabletBtn").setAttribute("aria-pressed", String(state.androidMode === "tablet"));
    const noteEl = document.getElementById("androidModeNote");
    if (noteEl) {
      noteEl.innerHTML = state.androidMode === "phone"
        ? t(
            "📱 <strong>Android Phone Mode:</strong> ဖုန်းအတွက် သီးသန့် Mobile-First <strong>NekoMobile (v1.0.0)</strong> နှင့် တိုက်ရိုက်ချိတ်ဆက်သုံးနိုင်သော <strong>Neko Keyboard (v1.2.1)</strong> ၂ ခုကို တွဲဖက်တပ်ဆင်နိုင်ပါသည်။",
            "📱 <strong>ဖုန်းအတွက် Mode:</strong> Mobile-First NekoMobile နှင့် Neko Keyboard ၂ ခုလုံး ချိတ်ဆက်သုံးနိုင်ပါသည်။",
            "📱 <strong>Android Phone Mode:</strong> Featuring true mobile-first <strong>NekoMobile (v1.0.0)</strong> paired live with <strong>Neko Keyboard (v1.2.1)</strong>!"
          )
        : t(
            "📲 <strong>Android Tablet Mode:</strong> မျက်နှာပြင်ကျယ် Tablet များအတွက် <strong>Neko Desktop Lite (ARM64 APK)</strong> နှင့် Office App ၆ ခုလုံး + Neko Keyboard ကို တပ်ဆင်နိုင်ပါသည်။",
            "📲 <strong>တက်ဘလက် Mode:</strong> Office App ၆ ခုလုံးပါဝင်သော Neko Desktop Lite Tablet APK နှင့် Neko Keyboard။",
            "📲 <strong>Android Tablet Mode:</strong> Full large-screen workspace with Neko Desktop Lite (all 6 Office apps) + Neko Keyboard."
          );
    }
  }

  const hintEl = document.getElementById("detectedPlatformHint");
  if (hintEl) {
    const detected = detectPlatform();
    const labels = { windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", web: "Web" };
    hintEl.textContent = t(
      `လက်ရှိစက်: ${labels[detected] || "Web"} · Tab များနှိပ်ပြီး မည်သည့် Platform အတွက်မဆို စစ်ဆေး/Download လုပ်နိုင်သည်`,
      `လက်ရှိစက်: ${labels[detected] || "Web"} · Platform တိုင်းအတွက် ရွေးချယ်တပ်ဆင်နိုင်သည်`,
      `Detected device: ${labels[detected] || "Web"} · Browse installers & apps for any platform below.`
    );
  }
}

function getAppsWithUpdates() {
  if (!state.catalog) return [];
  const updates = [];
  for (const app of state.catalog.apps) {
    const inst = state.installed[app.id];
    const chData = app.channels[state.channel] || app.channels["alpha-stable"];
    if (inst && chData && (isNewerVersion(chData.version, inst.version) || inst.channel !== state.channel)) {
      updates.push({ app, inst, target: chData });
    }
  }
  return updates;
}

function renderStatusAndCounts() {
  if (!state.catalog) return;
  const chObj = state.catalog.channels.find((c) => c.id === state.channel) || state.catalog.channels[0];
  document.getElementById("statActiveChannel").textContent = `${chObj.icon} ${chObj.nameEn}`;

  const installedCount = Object.keys(state.installed).length;
  document.getElementById("statInstalledCount").textContent = t(
    `${installedCount} App မှတ်တမ်းရှိ`,
    `${installedCount} ခု တပ်ဆင်ထား`,
    `${installedCount} Installed`
  );

  const updates = getAppsWithUpdates();
  const updateCountEl = document.getElementById("statUpdateCount");
  const updateAllBtn = document.getElementById("updateAllBtn");
  const updateAllBadge = document.getElementById("updateAllBadge");
  if (updates.length > 0) {
    updateCountEl.textContent = `${updates.length} Update${updates.length > 1 ? "s" : ""} Ready`;
    updateAllBtn.hidden = false;
    updateAllBadge.textContent = String(updates.length);
  } else {
    updateCountEl.textContent = t("အားလုံး နောက်ဆုံးဗားရှင်း ✓", "အားလုံး Update ဖြစ်ပြီး ✓", "All Up to Date ✓");
    updateAllBtn.hidden = true;
  }
}

function renderAppsGrid() {
  const grid = document.getElementById("appsGrid");
  if (!grid || !state.catalog) return;
  grid.innerHTML = "";

  const platKey = effectivePlatformKey();
  const visibleApps = state.catalog.apps.filter((app) => {
    if (platKey === "android-phone") {
      return app.id === "neko-mobile" || app.id === "neko-keyboard";
    }
    return app.platforms.includes(platKey);
  });

  for (const app of visibleApps) {
    const chData = app.channels[state.channel] || app.channels["alpha-stable"];
    const dl = chData.downloads?.[platKey] || chData.downloads?.web || Object.values(chData.downloads || {})[0];
    const inst = state.installed[app.id];
    const hasUpdate = inst && (isNewerVersion(chData.version, inst.version) || inst.channel !== state.channel);

    const card = document.createElement("article");
    card.className = "app-card";

    const featuresList = state.lang === "en" ? app.features : (app.featuresMy || app.features);
    const tagline = t(`${app.taglineMy} · ${app.taglineEn}`, app.taglineMy, app.taglineEn);
    const notes = t(chData.notesMy || chData.notesEn, chData.notesMy || chData.notesEn, chData.notesEn);

    const actionLabel = (() => {
      if (hasUpdate) return `⬆ Update → v${chData.version}`;
      if (platKey === "web" || dl?.isWebFallback) return `🚀 ${t("Web ဖွင့်မယ်", "ဖွင့်မယ်", "Launch Web")}`;
      if (inst) return `✓ ${t("ပြန်သွင်း / Open", "ပြန်သွင်းမယ်", "Reinstall")} (${dl?.size || chData.size})`;
      return `⬇ ${t("Install · သွင်းမယ်", "Install လုပ်မယ်", "Install")} (${dl?.size || chData.size})`;
    })();

    card.innerHTML = `
      <header class="app-card-header">
        <img src="${app.logo}" alt="${app.name} Logo" class="app-card-logo" width="58" height="58" />
        <div class="app-card-meta">
          <div class="app-card-title-row">
            <h3>${app.name}</h3>
            ${app.isNewlyDiscovered ? `<span class="new-app-pill">✨ NEW APP</span>` : ""}
            <span class="app-ver-tag">v${chData.version}</span>
            ${hasUpdate ? `<span class="app-update-tag">⬆ Update</span>` : inst ? `<span class="app-installed-tag">✓ v${inst.version}</span>` : ""}
          </div>
          <p class="app-tagline">${tagline}</p>
        </div>
      </header>
      <ul class="app-features">
        ${featuresList.map((f) => `<li>${f}</li>`).join("")}
      </ul>
      <p class="app-notes"><strong>${chData.date || ""}</strong> · ${notes}</p>
      <footer>
        <button type="button" class="hub-btn ${hasUpdate ? "hub-btn-accent" : "hub-btn-primary"} install-btn">
          ${actionLabel}
        </button>
        ${dl?.secondaryUrl ? `<a class="hub-btn hub-btn-ghost hub-btn-sm" href="${dl.secondaryUrl}" target="_blank" rel="noopener noreferrer">${dl.secondaryLabel || "Alt"}</a>` : ""}
        <button type="button" class="hub-btn hub-btn-ghost hub-btn-sm versions-btn">
          🕒 ${t("Versions", "ဗားရှင်းများ", "Versions")}
        </button>
      </footer>
    `;

    card.querySelector(".install-btn").addEventListener("click", () => {
      handleInstallAction(app, dl, chData.version, chData.tag);
    });
    card.querySelector(".versions-btn").addEventListener("click", () => {
      openVersionDialog(app);
    });

    grid.appendChild(card);
  }

  // On Android Phone mode, keep a clean helper button to peek at Tablet Mode apps too
  if (platKey === "android-phone") {
    const soon = document.createElement("article");
    soon.className = "app-card coming-soon-card";
    soon.innerHTML = `
      <header class="app-card-header">
        <img src="./app-icons/neko-lite.svg" alt="Android Tablet Suite" class="app-card-logo" width="58" height="58" />
        <div class="app-card-meta">
          <div class="app-card-title-row">
            <h3>Android Tablet Suite (6 Apps)</h3>
            <span class="app-ver-tag">Tablet Mode</span>
          </div>
          <p class="app-tagline">${t("တက်ဘလက် မျက်နှာပြင်ကျယ်အတွက် Neko Desktop Lite နှင့် Office App ၆ ခုလုံး · Full Tablet Workspace", "Tablet အတွက် Office App ၆ ခုလုံး", "Full 6-app Office workspace designed for large-screen Android Tablets.")}</p>
        </div>
      </header>
      <p class="app-notes">${t("ဖုန်းအတွက် NekoMobile + Neko Keyboard ကို တွဲသုံးနိုင်ပြီး Android Tablet သုံးနေပါက Tablet Mode သို့ ပြောင်း၍ Office App ၆ ခုလုံး ရယူနိုင်ပါသည်။", "Tablet App ၆ ခုလုံးကို Tablet Mode တွင် ကြည့်နိုင်ပါသည်။", "Switch to Android Tablet Mode above to browse Neko Desktop Lite & all 6 full-screen Office apps.")}</p>
      <footer>
        <button type="button" class="hub-btn hub-btn-ghost switch-tablet-btn">📲 Switch to Android Tablet Mode</button>
      </footer>
    `;
    soon.querySelector(".switch-tablet-btn").addEventListener("click", () => {
      state.androidMode = "tablet";
      safeSet(STORAGE_KEYS.androidMode, "tablet");
      renderPlatformTabs();
      renderAppsGrid();
    });
    grid.appendChild(soon);
  }
}

function renderLogosShowcase() {
  const grid = document.getElementById("logosGrid");
  if (!grid) return;
  grid.innerHTML = "";
  for (const item of ALL_LOGOS) {
    const div = document.createElement("div");
    div.className = "logo-tile";
    div.innerHTML = `
      <img src="${item.src}" alt="${item.name} Logo" width="56" height="56" />
      <strong>${item.name}</strong>
      <span>${item.role}</span>
    `;
    grid.appendChild(div);
  }
}

function openVersionDialog(app) {
  const dialog = document.getElementById("versionDialog");
  document.getElementById("versionDialogLogo").src = app.logo;
  document.getElementById("versionDialogTitle").textContent = `${app.name} — Version Switcher`;
  document.getElementById("versionDialogSub").textContent = t(
    "Alpha Stable / Beta / Nightly ဗားရှင်းများကို စိတ်ကြိုက်ပြောင်းလဲ Download / Rollback လုပ်နိုင်သည်",
    "ကြိုက်နှစ်သက်ရာ ဗားရှင်းကို ပြောင်းလဲ Download လုပ်နိုင်သည်",
    "Upgrade, rollback, or verify SHA-256 across all published versions."
  );

  const body = document.getElementById("versionDialogBody");
  body.innerHTML = "";

  const inst = state.installed[app.id];
  const history = app.history || [];

  if (!history.length) {
    body.innerHTML = `<p>No historical releases recorded yet.</p>`;
  } else {
    for (const rel of history) {
      const isCurrent = inst && inst.version === rel.version;
      const pillClass = rel.channel === "alpha-stable" ? "pill-green" : rel.channel === "alpha-beta" ? "pill-amber" : "pill-purple";
      const chLabel = rel.channel === "alpha-stable" ? "🟢 Alpha Stable" : rel.channel === "alpha-beta" ? "🟡 Alpha Beta" : "🟣 Alpha Nightly";

      const row = document.createElement("div");
      row.className = "version-row";
      row.innerHTML = `
        <div>
          <strong>v${rel.version}</strong>
          <span class="pill-mini ${pillClass}">${chLabel}</span>
          ${isCurrent ? `<span class="app-installed-tag">✓ Installed</span>` : ""}
          <p>${rel.date || ""} · ${rel.size || ""} — ${rel.summary || ""}</p>
          ${rel.sha256 ? `<div class="version-sha">SHA-256: ${rel.sha256}</div>` : ""}
        </div>
        <div class="version-actions">
          ${rel.sha256 ? `<button type="button" class="hub-btn hub-btn-ghost hub-btn-sm copy-sha-btn">📋 SHA-256</button>` : ""}
          <button type="button" class="hub-btn ${isCurrent ? "hub-btn-ghost" : "hub-btn-primary"} hub-btn-sm pick-ver-btn">
            ${isCurrent ? "✓ Active" : `⬇ Switch to v${rel.version}`}
          </button>
        </div>
      `;

      const copyBtn = row.querySelector(".copy-sha-btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(rel.sha256);
            showToast("📋 Copied SHA-256 checksum!");
          } catch {
            showToast(rel.sha256);
          }
        });
      }

      row.querySelector(".pick-ver-btn").addEventListener("click", () => {
        handleInstallAction(app, { file: `${app.id}_${rel.version}`, url: rel.url, size: rel.size }, rel.version, rel.tag);
        dialog.close();
      });

      body.appendChild(row);
    }
  }

  dialog.showModal();
}

// ==================== DIALOG LIGHT-DISMISS FALLBACK (Modern Web Guidance) ====================

function installLightDismissFallback() {
  if ("closedBy" in HTMLDialogElement.prototype) return;
  document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  });
}

// ==================== COLOR SCHEME SYNC (Modern Web Guidance) ====================

function applyColorScheme(scheme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = scheme || "light dark";
  if (!scheme || scheme === "light dark") safeSet(STORAGE_KEYS.colorScheme, null);
  else safeSet(STORAGE_KEYS.colorScheme, scheme);
  syncSchemeButtons();
}

function syncSchemeButtons() {
  const current = safeGet(STORAGE_KEYS.colorScheme) || "light dark";
  document.querySelectorAll(".scheme-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.scheme === current));
  });
}

function syncLangButtons() {
  document.body.dataset.lang = state.lang;
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.langChoice === state.lang));
  });
}

function renderAll() {
  applySeason();
  syncLangButtons();
  renderNativeHubCard();
  renderChannelCards();
  renderPlatformTabs();
  renderStatusAndCounts();
  renderAppsGrid();
  renderLogosShowcase();
}

// ==================== EVENT WIRING & BOOT ====================

function bindEvents() {
  document.getElementById("seasonSelect").addEventListener("change", (e) => {
    state.seasonPref = e.target.value;
    safeSet(STORAGE_KEYS.season, state.seasonPref);
    applySeason();
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.langChoice;
      safeSet(STORAGE_KEYS.lang, state.lang);
      renderAll();
    });
  });

  document.getElementById("checkUpdatesBtn").addEventListener("click", () => checkLiveUpdates(false));

  document.getElementById("openChannelGuideBtn").addEventListener("click", () => {
    document.getElementById("channelGuideDialog").showModal();
  });

  document.getElementById("guidePickStableBtn").addEventListener("click", () => {
    state.channel = "alpha-stable";
    safeSet(STORAGE_KEYS.channel, "alpha-stable");
    document.getElementById("channelGuideDialog").close();
    renderAll();
    showToast("🟢 Selected Alpha Stable (Recommended)");
  });

  document.getElementById("switchBackStableBtn").addEventListener("click", () => {
    state.channel = "alpha-stable";
    safeSet(STORAGE_KEYS.channel, "alpha-stable");
    renderAll();
    showToast("🟢 Switched back to Alpha Stable");
  });

  document.getElementById("openNotiBtn")?.addEventListener("click", () => {
    renderNotificationsDialog();
    document.getElementById("notiDialog")?.showModal();
  });

  document.getElementById("enableBrowserNotiBtn")?.addEventListener("click", async () => {
    if (typeof Notification === "undefined") {
      showToast("ℹ️ Browser notifications unavailable here");
      return;
    }
    const perm = await Notification.requestPermission();
    renderNotificationsDialog();
    showToast(perm === "granted" ? "🔔 Browser alerts enabled!" : "Browser alerts permission declined");
  });

  document.getElementById("markNotiReadBtn")?.addEventListener("click", () => {
    state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
    saveJsonStorage(STORAGE_KEYS.notifications, state.notifications);
    renderNotificationBadge();
    renderNotificationsDialog();
  });

  document.getElementById("clearNotiBtn")?.addEventListener("click", () => {
    state.notifications = [];
    saveJsonStorage(STORAGE_KEYS.notifications, state.notifications);
    renderNotificationBadge();
    renderNotificationsDialog();
  });

  document.getElementById("openSettingsBtn").addEventListener("click", () => {
    document.getElementById("autoUpdateToggle").checked = state.autoUpdate;
    document.getElementById("seasonalAnimToggle").checked = state.seasonalAnim;
    syncSchemeButtons();
    document.getElementById("settingsDialog").showModal();
  });

  document.getElementById("autoUpdateToggle").addEventListener("change", (e) => {
    state.autoUpdate = e.target.checked;
    safeSet(STORAGE_KEYS.autoUpdate, String(state.autoUpdate));
  });

  document.getElementById("seasonalAnimToggle").addEventListener("change", (e) => {
    state.seasonalAnim = e.target.checked;
    safeSet(STORAGE_KEYS.seasonalAnim, String(state.seasonalAnim));
    applySeason();
  });

  document.querySelectorAll(".scheme-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyColorScheme(btn.dataset.scheme));
  });

  document.getElementById("resetInstalledBtn").addEventListener("click", () => {
    state.installed = {};
    saveInstalledMap();
    renderAll();
    showToast("🧹 Tracked app versions cleared");
  });

  // Platform tab switching + keyboard arrow support
  const tablist = document.getElementById("platformTablist");
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => {
      state.platform = tab.dataset.platform;
      safeSet(STORAGE_KEYS.platform, state.platform);
      tab.scrollIntoView({ block: "nearest", inline: "nearest" });
      renderPlatformTabs();
      renderAppsGrid();
    });
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const next = tabs[(idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        next.click();
      }
    });
  });

  // Android Phone vs Tablet 2-Mode Buttons
  document.getElementById("androidPhoneBtn").addEventListener("click", () => {
    state.androidMode = "phone";
    safeSet(STORAGE_KEYS.androidMode, "phone");
    renderPlatformTabs();
    renderAppsGrid();
  });
  document.getElementById("androidTabletBtn").addEventListener("click", () => {
    state.androidMode = "tablet";
    safeSet(STORAGE_KEYS.androidMode, "tablet");
    renderPlatformTabs();
    renderAppsGrid();
  });

  // Update All Button
  document.getElementById("updateAllBtn").addEventListener("click", () => {
    const updates = getAppsWithUpdates();
    if (!updates.length) return;
    const platKey = effectivePlatformKey();
    for (const u of updates) {
      const dl = u.target.downloads?.[platKey] || u.target.downloads?.web || Object.values(u.target.downloads || {})[0];
      if (dl) handleInstallAction(u.app, dl, u.target.version, u.target.tag);
    }
    showToast(`⬆ Updated ${updates.length} app(s) to ${state.channel}!`);
  });

  // PWA Install Prompt
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredPwaPrompt = e;
    const pwaBtn = document.getElementById("installPwaBtn");
    if (pwaBtn) pwaBtn.hidden = false;
  });

  document.getElementById("installPwaBtn").addEventListener("click", async () => {
    if (!state.deferredPwaPrompt) return;
    state.deferredPwaPrompt.prompt();
    await state.deferredPwaPrompt.userChoice;
    state.deferredPwaPrompt = null;
    document.getElementById("installPwaBtn").hidden = true;
  });

  // Cross-tab color-scheme sync
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEYS.colorScheme) {
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = e.newValue || "light dark";
      syncSchemeButtons();
    }
  });
}

async function boot() {
  installLightDismissFallback();
  bindEvents();
  await initTauriRuntime();

  try {
    const res = await fetch(`./channels.json?_cb=${Date.now()}`, { cache: "no-store" });
    state.catalog = await res.json();
  } catch (err) {
    console.error("Failed to load channels.json", err);
    showToast("⚠️ Could not load channels.json");
    return;
  }

  renderNotificationBadge();
  renderAll();
  if (state.autoUpdate) {
    checkLiveUpdates(true);
  }
  // Background auto-poll every 15 minutes while Web/Desktop Hub stays open
  setInterval(() => {
    if (state.autoUpdate) checkLiveUpdates(true);
  }, 15 * 60 * 1000);
}

boot();
