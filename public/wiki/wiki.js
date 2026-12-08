(() => {
  "use strict";

  const STORAGE_CUSTOM_KEY = "nekowiki-custom-articles-v1";
  const STORAGE_BOOKMARKS_KEY = "nekowiki-bookmarks-v1";
  const STORAGE_LANG_KEY = "nekowiki-lang-mode-v1";
  const STORAGE_THEME_KEY = "nekowiki-color-scheme";
  const STORAGE_FONT_SCALE_KEY = "nekowiki-font-scale-v1";
  const STORAGE_LIVE_ARTICLES_KEY = "nekowiki-live-articles-v1";
  const STORAGE_LIVE_GLOSSARY_KEY = "nekowiki-live-glossary-v1";
  const STORAGE_LIVE_META_KEY = "nekowiki-live-feed-meta-v1";
  const STORAGE_CRED_HASH_KEY = "nekowiki-admin-cred-hashes-v1";
  const STORAGE_ADMIN_GH_KEY = "nekowiki-admin-gh-config-v1";
  const STORAGE_BACKEND_URL_KEY = "nekowiki-backend-url-v1";
  const DEFAULT_BACKEND_URL = "https://nekowiki-backend.htetofficial.workers.dev";
  const STORAGE_VISITOR_ID_KEY = "nekowiki-visitor-id-v1";
  const STORAGE_LOCAL_TELEMETRY_KEY = "nekowiki-local-telemetry-v1";
  const SESSION_ADMIN_KEY = "nekowiki-admin-session-v1";
  const SESSION_JWT_KEY = "nekowiki-admin-jwt-v1";
  const IDB_NAME = "NekoWikiVaultDB";
  const IDB_STORE = "custom_articles";

  // Precomputed SHA-256 salted hashes for default initial credentials (admin / NekoWiki#2026 / 202608)
  const DEFAULT_CRED_RECORD = {
    username: "admin",
    passwordSalt: "nw-p-salt-v2",
    passwordHashHex: "90a7b272c9f15a42cb6917fc3d0194b1e8747c64d862740c7026854eb0158870", // computed lazily if empty
    pinSalt: "nw-pin-salt-v2",
    pinHashHex: "",
  };

  const IS_LOCAL_HOST =
    typeof window !== "undefined" &&
    (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost");
  const LIVE_FEED_URLS = IS_LOCAL_HOST
    ? [
        "./live-feed.json",
        "https://raw.githubusercontent.com/htetofficial/nekofolio/main/public/wiki/live-feed.json",
        "https://htetofficial.github.io/nekofolio/wiki/live-feed.json",
      ]
    : [
        "https://raw.githubusercontent.com/htetofficial/nekofolio/main/public/wiki/live-feed.json",
        "https://htetofficial.github.io/nekofolio/wiki/live-feed.json",
        "./live-feed.json",
      ];

  /* WebCrypto SHA-256 Digest Helper */
  async function sha256Hex(text) {
    const data = new TextEncoder().encode(String(text));
    if (window.crypto?.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", data);
      return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Lightweight fallback hash only if insecure non-HTTPS non-localhost context disables crypto.subtle
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) {
      h ^= data[i];
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }

  /** Neko Myanmar Standard (NMS-1.0) Canonical Syllable Normalizer */
  function normalizeMyanmarNMS(input) {
    if (!input || typeof input !== "string") return "";
    let s = input.normalize("NFC");
    s = s.replace(/မနြ်မာ|မန်ြမာ/g, "မြန်မာ");
    s = s.replace(/ပည်ြထောင်စု/g, "ပြည်ထောင်စု");
    s = s.replace(/\u1031([\u103B\u103C\u103D\u103E]+)/g, "$1\u1031");
    s = s.replace(/\u103C\u103B/g, "\u103B\u103C");
    s = s.replace(/\u103D([\u103B\u103C])/g, "$1\u103D");
    s = s.replace(/\u103E([\u103B\u103C\u103D])/g, "$1\u103E");
    s = s.replace(/\u103A\u1037/g, "\u1037\u103A");
    s = s.replace(/\u103A([\u103B-\u103E])/g, "$1\u103A");
    s = s.replace(/\u1036\u1037/g, "\u1037\u1036");
    return s;
  }

  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  const state = {
    seed: null,
    liveArticles: [],
    liveMeta: null,
    glossaryData: null,
    customArticles: [],
    bookmarks: new Set(),
    langMode: "bilingual",
    fontScale: "md",
    scope: "all",
    categoryFilter: "all",
    activeArticleId: null,
    searchQuery: "",
    dictsLoaded: false,
    dictEntries: [],
    paliEntries: [],
    syncInProgress: false,
    adminUnlocked: false,
    adminTab: "analytics",
    pendingEditArticleId: null,
    admInfobox: [],
    admSections: [],
    admFlashcards: [],
    admPreviewOpen: false,
    failedLoginCount: 0,
    loginLockedUntil: 0,
    sseSource: null,
    visitorId: "",
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    live: $("wiki-live"),
    homeBtn: $("btn-home"),
    navExplore: $("nav-explore"),
    openGlossaryBtn: $("btn-open-glossary"),
    openAdminBtn: $("btn-open-admin"),
    toggleSidebarBtn: $("btn-toggle-sidebar"),
    closeSidebarBtn: $("btn-close-sidebar"),
    drawerBackdrop: $("drawer-backdrop"),
    sidebar: $("wiki-sidebar"),
    openIndexLink: $("btn-open-index-link"),
    liveSyncBtn: $("btn-live-sync"),
    liveSyncLabel: $("live-sync-label"),
    liveFeedText: $("live-feed-text"),
    langMode: $("lang-mode"),
    appsMenuBtn: $("btn-apps-menu"),
    ecosystemMenu: $("ecosystem-menu"),
    themeToggleBtn: $("btn-theme-toggle"),
    liveToast: $("live-update-toast"),
    liveToastText: $("live-update-toast-text"),
    toastDismissBtn: $("btn-toast-dismiss"),
    authorNewBtn: $("btn-author-new"),
    authorInlineBtn: $("btn-open-composer-inline"),
    openAdminInlineBtn: $("btn-open-admin-inline"),
    chipGlossaryBtn: $("btn-chip-glossary"),
    searchForm: $("search-form"),
    searchInput: $("wiki-search-input"),
    clearSearchBtn: $("btn-clear-search"),
    resultsSection: $("search-results-section"),
    resultsList: $("search-results-list"),
    dictResultsBox: $("dict-results-box"),
    dictResultsList: $("dict-results-list"),
    loadDictsBtn: $("btn-load-dicts"),
    totalCount: $("total-articles-count"),
    catFilter: $("sidebar-cat-filter"),
    indexList: $("article-index-list"),
    portalView: $("portal-view"),
    readerView: $("reader-view"),
    glossaryView: $("glossary-view"),
    adminView: $("admin-view"),
    catGrid: $("category-grid"),
    featuredGrid: $("featured-grid"),
    packsGrid: $("packs-grid"),
    stackGrid: $("ecosystem-stack-grid"),
    comparisonTbody: $("comparison-tbody"),
    backPortalBtn: $("btn-back-portal"),
    progressFill: $("reading-progress-fill"),
    articleBreadcrumb: $("article-breadcrumb"),
    articleBadges: $("article-badges"),
    articleTitle: $("article-title"),
    articleSubtitle: $("article-subtitle"),
    bookmarkBtn: $("btn-bookmark"),
    fontScaleBtn: $("btn-font-scale"),
    ttsBtn: $("btn-tts-read"),
    editBtn: $("btn-edit-article"),
    deleteBtn: $("btn-delete-article"),
    sendFolioBtn: $("btn-send-folio"),
    exportMdBtn: $("btn-export-md"),
    readerBodyGrid: document.querySelector(".nw-reader-body-grid"),
    tocRail: $("article-toc-rail"),
    tocList: $("article-toc-list"),
    wikiBodyContent: $("wiki-body-content"),
    wiktionaryContent: $("wiktionary-content"),
    aiContent: $("ai-flashcards-content"),
    linksContent: $("graph-links-content"),
    glossaryCountBadge: $("glossary-count-badge"),
    glossarySearchInput: $("glossary-search-input"),
    glossaryCatSelect: $("glossary-cat-select"),
    glossaryEntriesGrid: $("glossary-entries-grid"),
    glossaryFurtherReading: $("glossary-further-reading"),
    exportPackBtn: $("btn-export-pack"),
    importPackInput: $("input-import-pack"),
    // Quick Modal
    composerDialog: $("composer-dialog"),
    composerForm: $("composer-form"),
    composerTitle: $("composer-title"),
    compOriginalId: $("comp-edit-original-id"),
    compTitleMy: $("comp-title-my"),
    compTitleEn: $("comp-title-en"),
    compSlug: $("comp-slug"),
    compCat: $("comp-category"),
    compLinkTarget: $("comp-link-target"),
    compLeadMy: $("comp-lead-my"),
    compLeadEn: $("comp-lead-en"),
    compSimpleMy: $("comp-simple-my"),
    compWikRoot: $("comp-wik-root"),
    compTags: $("comp-tags"),
    compBodyMy: $("comp-body-my"),
    compBodyEn: $("comp-body-en"),
    compCitations: $("comp-citations"),
    nmsFixBtn: $("btn-nms-fix"),
    insertWikilinkBtn: $("btn-insert-wikilink"),
    cancelComposerBtn: $("btn-cancel-composer"),
    // Admin Console
    adminAuthGate: $("admin-auth-gate"),
    adminUnlockForm: $("admin-unlock-form"),
    adminUserInput: $("admin-user-input"),
    adminPassInput: $("admin-pass-input"),
    adminPinInput: $("admin-pin-input"),
    adminDemoFillBtn: $("btn-admin-demo-fill"),
    adminAuthError: $("admin-auth-error"),
    adminWorkspace: $("admin-workspace"),
    adminBackendBadge: $("admin-backend-badge"),
    adminLockBtn: $("btn-admin-lock"),
    adminNewPostBtn: $("btn-admin-new-post"),
    adminPublishGithubBtn: $("btn-admin-publish-github"),
    adminStatsBar: $("admin-stats-bar"),
    adminTopArticles: $("admin-top-articles"),
    adminDeviceBreakdown: $("admin-device-breakdown"),
    adminDailyChart: $("admin-daily-chart"),
    refreshAnalyticsBtn: $("btn-refresh-analytics"),
    adminPostSearch: $("admin-post-search"),
    adminPostFilter: $("admin-post-filter"),
    adminPostsTbody: $("admin-posts-tbody"),
    admEditorForm: $("admin-editor-form"),
    admEditorHeading: $("adm-editor-heading"),
    admEditOriginalId: $("adm-edit-original-id"),
    admTitleMy: $("adm-title-my"),
    admTitleEn: $("adm-title-en"),
    admSlug: $("adm-slug"),
    admCategory: $("adm-category"),
    admReadingMin: $("adm-reading-min"),
    admSubtitleMy: $("adm-subtitle-my"),
    admDifficulty: $("adm-difficulty"),
    admTags: $("adm-tags"),
    admLeadMy: $("adm-lead-my"),
    admLeadEn: $("adm-lead-en"),
    admSimpleMy: $("adm-simple-my"),
    admInfoboxRows: $("adm-infobox-rows"),
    admLinkTarget: $("adm-link-target"),
    admChaptersList: $("adm-chapters-list"),
    admWikTerm: $("adm-wik-term"),
    admWikRoot: $("adm-wik-root"),
    admWikEtym: $("adm-wik-etym"),
    admFlashcardsList: $("adm-flashcards-list"),
    admCitations: $("adm-citations"),
    admEditorSplit: $("adm-editor-split"),
    admPreviewPane: $("adm-preview-pane"),
    admPreviewBody: $("adm-preview-body"),
    admNmsFixBtn: $("btn-adm-nms-fix"),
    admPreviewBtn: $("btn-adm-preview"),
    admExportLiveBtn: $("btn-adm-export-live"),
    addInfoboxRowBtn: $("btn-add-infobox-row"),
    addChapterBtn: $("btn-add-chapter"),
    addFlashcardBtn: $("btn-add-flashcard"),
    admGlossaryForm: $("admin-glossary-form"),
    admGlossEditIndex: $("adm-gloss-edit-index"),
    admGlossEn: $("adm-gloss-en"),
    admGlossMy: $("adm-gloss-my"),
    admGlossCat: $("adm-gloss-cat"),
    admGlossDef: $("adm-gloss-def"),
    admGlossLink: $("adm-gloss-link"),
    admGlossEx: $("adm-gloss-ex"),
    admGlossFilter: $("adm-gloss-filter"),
    admGlossList: $("adm-gloss-list"),
    admResetTermBtn: $("btn-adm-reset-term"),
    admExportGlossaryBtn: $("btn-adm-export-glossary"),
    admPushGlossaryBtn: $("btn-adm-push-glossary"),
    admBackendUrl: $("adm-backend-url"),
    admSaveBackendBtn: $("btn-adm-save-backend"),
    admTestBackendBtn: $("btn-adm-test-backend"),
    admBackendStatus: $("adm-backend-status"),
    admGhRepo: $("adm-gh-repo"),
    admGhBranch: $("adm-gh-branch"),
    admGhToken: $("adm-gh-token"),
    admGhReadBadge: $("adm-gh-read-badge"),
    admGhWriteBadge: $("adm-gh-write-badge"),
    admSaveGhBtn: $("btn-adm-save-gh"),
    admPullGhBtn: $("btn-adm-pull-gh"),
    admPushGhAllBtn: $("btn-adm-push-gh-all"),
    admGhStatus: $("adm-gh-status"),
    admGhFilesBox: $("adm-gh-files-box"),
    admGhCommitsBox: $("adm-gh-commits-box"),
    admCurPass: $("adm-cur-pass"),
    admNewPass: $("adm-new-pass"),
    admNewPin: $("adm-new-pin"),
    admUpdatePinBtn: $("btn-adm-update-pin"),
    admCredStatus: $("adm-cred-status"),
    admExportAllBtn: $("btn-adm-export-all"),
  };

  function announce(msg) {
    if (els.live) els.live.textContent = msg;
  }

  function showLiveToast(text) {
    if (!els.liveToast || !els.liveToastText) return;
    els.liveToastText.textContent = text;
    els.liveToast.hidden = false;
  }

  function setDrawerOpen(open) {
    if (!els.sidebar || !els.drawerBackdrop) return;
    els.sidebar.hidden = !open;
    els.drawerBackdrop.hidden = !open;
  }

  function setView(viewName) {
    document.body.dataset.view = viewName;
    setDrawerOpen(false);
    els.portalView.hidden = viewName !== "portal";
    els.readerView.hidden = viewName !== "reader";
    els.glossaryView.hidden = viewName !== "glossary";
    els.adminView.hidden = viewName !== "admin";

    if (els.navExplore) els.navExplore.classList.toggle("active", viewName === "portal" || viewName === "reader");
    if (els.openGlossaryBtn) els.openGlossaryBtn.classList.toggle("active", viewName === "glossary");
    if (els.openAdminBtn) els.openAdminBtn.classList.toggle("active", viewName === "admin");
  }

  /* Backend URL & Telemetry Helpers */
  function getBackendUrl() {
    try {
      const saved = (localStorage.getItem(STORAGE_BACKEND_URL_KEY) || "").trim().replace(/\/+$/, "");
      if (saved === "offline" || saved === "none") return "";
      if (saved) return saved;
      return DEFAULT_BACKEND_URL;
    } catch (_) {
      return DEFAULT_BACKEND_URL;
    }
  }

  function getOrCreateVisitorId() {
    if (state.visitorId) return state.visitorId;
    try {
      let id = localStorage.getItem(STORAGE_VISITOR_ID_KEY);
      if (!id) {
        id = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem(STORAGE_VISITOR_ID_KEY, id);
      }
      state.visitorId = id;
      return id;
    } catch (_) {
      return "anon";
    }
  }

  function detectClientDevice() {
    const ua = (navigator.userAgent || "").toLowerCase();
    if (/ipad|tablet/.test(ua)) return "tablet";
    if (/mobi|iphone|android/.test(ua)) return "mobile";
    return "desktop";
  }

  function recordAnalyticsHit(target, heartbeatOnly = false) {
    const dayKey = new Date().toISOString().slice(0, 10);
    const dev = detectClientDevice();
    if (!heartbeatOnly) {
      try {
        const cur = JSON.parse(localStorage.getItem(STORAGE_LOCAL_TELEMETRY_KEY) || "null") || {
          totalViews: 0,
          dailyViews: {},
          articleViews: {},
          devices: { desktop: 0, mobile: 0, tablet: 0 },
        };
        cur.totalViews += 1;
        cur.dailyViews[dayKey] = (cur.dailyViews[dayKey] || 0) + 1;
        cur.devices[dev] = (cur.devices[dev] || 0) + 1;
        if (target.startsWith("article:")) {
          const slug = target.slice("article:".length);
          cur.articleViews[slug] = (cur.articleViews[slug] || 0) + 1;
        }
        localStorage.setItem(STORAGE_LOCAL_TELEMETRY_KEY, JSON.stringify(cur));
      } catch (_) {}
    }

    const base = getBackendUrl();
    if (base) {
      fetch(`${base}/api/analytics/visit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId: getOrCreateVisitorId(), target, heartbeatOnly }),
      }).catch(() => {});
    }
  }

  /* IndexedDB + localStorage Vault */
  function openVaultDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("no-idb"));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadPersistedCustomArticles() {
    let fromLs = [];
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) fromLs = parsed;
      }
    } catch (_) {}

    try {
      const db = await openVaultDb();
      const items = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      if (items.length >= fromLs.length) {
        state.customArticles = items;
        return;
      }
    } catch (_) {}
    state.customArticles = fromLs;
  }

  async function persistCustomArticles() {
    try {
      localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(state.customArticles));
    } catch (_) {}
    try {
      const db = await openVaultDb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.clear();
      for (const art of state.customArticles) store.put(art);
    } catch (_) {}
  }

  function loadBookmarks() {
    try {
      const raw = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
      if (raw) state.bookmarks = new Set(JSON.parse(raw));
    } catch (_) {}
  }

  function saveBookmarks() {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify([...state.bookmarks]));
    } catch (_) {}
  }

  /* Unified Knowledge Graph Accessors */
  function getAllArticles() {
    const map = new Map();
    for (const a of state.seed?.articles || []) map.set(a.id, { ...a, isCustom: false, isLive: false });
    for (const l of state.liveArticles || []) if (l && l.id) map.set(l.id, { ...l, isCustom: false, isLive: true });
    for (const c of state.customArticles) map.set(c.id, { ...c, isCustom: true, isLive: false });
    return [...map.values()];
  }

  function getGlossaryData() {
    return state.glossaryData || state.seed?.contemporaryGlossary || null;
  }

  function persistGlossaryData() {
    if (!state.glossaryData) return;
    try { localStorage.setItem(STORAGE_LIVE_GLOSSARY_KEY, JSON.stringify(state.glossaryData)); } catch (_) {}
  }

  function loadPersistedLiveCache() {
    try {
      const rawArt = localStorage.getItem(STORAGE_LIVE_ARTICLES_KEY);
      if (rawArt) {
        const parsed = JSON.parse(rawArt);
        if (Array.isArray(parsed)) state.liveArticles = parsed;
      }
      const rawGloss = localStorage.getItem(STORAGE_LIVE_GLOSSARY_KEY);
      if (rawGloss) {
        const parsed = JSON.parse(rawGloss);
        if (parsed && Array.isArray(parsed.entries)) state.glossaryData = parsed;
      }
      const rawMeta = localStorage.getItem(STORAGE_LIVE_META_KEY);
      if (rawMeta) state.liveMeta = JSON.parse(rawMeta);
    } catch (_) {}
  }

  async function fetchJsonWithFallback(urls) {
    const candidates = IS_LOCAL_HOST
      ? [...urls].sort((a, b) => (a.startsWith("./") ? -1 : b.startsWith("./") ? 1 : 0))
      : urls;
    for (const url of candidates) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 6500);
        const resp = await fetch(url, { cache: "no-store", signal: ctrl.signal });
        clearTimeout(timer);
        if (resp.ok) return await resp.json();
      } catch (_) {}
    }
    return null;
  }

  function updateLiveBanner() {
    if (!els.liveFeedText) return;
    const totalArticles = getAllArticles().length;
    const glossCount = getGlossaryData()?.entries?.length || 0;
    const backendUrl = getBackendUrl();
    const ver = state.liveMeta?.feedVersion ? `v${state.liveMeta.feedVersion}` : "Live Sync";
    els.liveFeedText.textContent = `${backendUrl ? "Real-Time Backend" : "Live Sync"} (${ver}) · ${totalArticles} Articles · ${glossCount} Glossary Terms`;
  }

  function connectLiveEventStream() {
    if (state.sseSource) {
      try { state.sseSource.close(); } catch (_) {}
      state.sseSource = null;
    }
    const base = getBackendUrl();
    if (!base || /workers\.dev/i.test(base) || !("EventSource" in window)) return;
    try {
      const es = new EventSource(`${base}/api/events`);
      es.addEventListener("feed_update", (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (Array.isArray(data.articles)) {
            state.liveArticles = data.articles;
            try { localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles)); } catch (_) {}
          }
          if (data.glossary && Array.isArray(data.glossary.entries)) {
            state.glossaryData = data.glossary;
            persistGlossaryData();
          }
          state.liveMeta = { feedVersion: data.feedVersion, updatedAt: data.updatedAt, syncedAt: new Date().toISOString() };
          try { localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta)); } catch (_) {}
          refreshAllViews();
          showLiveToast(data.announcementEn || data.announcementMy || `✨ Live Update v${data.feedVersion} received!`);
        } catch (_) {}
      });
      state.sseSource = es;
    } catch (_) {}
  }

  async function syncLiveFeed({ silent = false } = {}) {
    if (state.syncInProgress) return false;
    state.syncInProgress = true;
    if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Syncing";
    if (els.liveSyncBtn) els.liveSyncBtn.disabled = true;

    try {
      const prevVersion = state.liveMeta?.feedVersion || "";
      const base = getBackendUrl();
      let feed = null;
      let articlesResp = null;
      let glossaryResp = null;

      if (base) {
        try {
          feed = await fetch(`${base}/api/feed`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));
          if (feed) {
            [articlesResp, glossaryResp] = await Promise.all([
              fetch(`${base}/api/articles`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
              fetch(`${base}/api/glossary`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
            ]);
          }
        } catch (_) {}
      }

      if (!feed) {
        feed = await fetchJsonWithFallback(LIVE_FEED_URLS);
        if (!feed) {
          if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Offline";
          return false;
        }
        [articlesResp, glossaryResp] = await Promise.all([
          Array.isArray(feed.articlesUrls) ? fetchJsonWithFallback(feed.articlesUrls) : null,
          Array.isArray(feed.glossaryUrls) ? fetchJsonWithFallback(feed.glossaryUrls) : null,
        ]);
      }

      if (articlesResp && Array.isArray(articlesResp.articles)) {
        state.liveArticles = articlesResp.articles;
        try { localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles)); } catch (_) {}
      }
      if (glossaryResp && Array.isArray(glossaryResp.entries)) {
        state.glossaryData = glossaryResp;
        persistGlossaryData();
      }

      const newVer = feed.feedVersion || "live";
      state.liveMeta = { feedVersion: newVer, updatedAt: feed.updatedAt || new Date().toISOString(), syncedAt: new Date().toISOString() };
      try { localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta)); } catch (_) {}

      refreshAllViews();
      if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Synced ✓";
      if (prevVersion && prevVersion !== newVer && silent) {
        showLiveToast(feed.announcementEn || `✨ NekoWiki Auto-Updated to v${newVer}`);
      }
      if (!silent) announce(feed.announcementEn || `NekoWiki synced live feed ${newVer}`);
      return true;
    } catch (_) {
      if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Offline";
      return false;
    } finally {
      state.syncInProgress = false;
      if (els.liveSyncBtn) els.liveSyncBtn.disabled = false;
    }
  }

  function refreshAllViews() {
    renderCategories();
    renderSidebarIndex();
    renderFeaturedAndPacks();
    hydrateGlossaryControls();
    updateLiveBanner();
    if (els.glossaryView && !els.glossaryView.hidden) renderGlossaryGrid();
    if (state.activeArticleId && els.readerView && !els.readerView.hidden) openArticle(state.activeArticleId, { skipTrack: true });
    if (state.adminUnlocked && els.adminView && !els.adminView.hidden) {
      refreshAnalyticsDashboard();
      renderAdminPostsTable();
      renderAdminGlossaryList();
    }
  }

  function getArticleById(id) {
    return getAllArticles().find((a) => a.id === id) || null;
  }

  function getCategoryMeta(catId) {
    return (
      (state.seed?.categories || []).find((c) => c.id === catId) || {
        id: catId || "general",
        nameMy: "အထွေထွေ",
        nameEn: "General",
        icon: "📄",
        color: "#0F766E",
      }
    );
  }

  function extractWikiLinkSlugs(article) {
    const slugs = new Set(article.links || []);
    const chunks = [
      article.leadMy,
      article.leadEn,
      article.simpleMy,
      ...(article.sections || []).flatMap((s) => [s.bodyMy, s.bodyEn]),
    ];
    const re = /\[\[([a-z0-9-]+)(?:\|[^\]]+)?\]\]/gi;
    for (const chunk of chunks) {
      if (!chunk) continue;
      let m;
      while ((m = re.exec(chunk)) !== null) slugs.add(m[1].toLowerCase());
    }
    slugs.delete(article.id);
    return [...slugs];
  }

  function computeBacklinks(targetId) {
    const incoming = [];
    for (const art of getAllArticles()) {
      if (art.id === targetId) continue;
      if (extractWikiLinkSlugs(art).includes(targetId)) incoming.push(art);
    }
    return incoming;
  }

  function renderLinkedText(container, text) {
    const normalized = String(text || "");
    const re = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/gi;
    let last = 0;
    let m;
    while ((m = re.exec(normalized)) !== null) {
      if (m.index > last) container.appendChild(document.createTextNode(normalized.slice(last, m.index)));
      const slug = m[1].toLowerCase();
      const target = getArticleById(slug);
      const label = m[2] || (target ? target.titleMy : slug);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = target ? "nw-wikilink" : "nw-wikilink nw-wikilink-missing";
      btn.textContent = target ? label : `${label} (+ Create)`;
      btn.addEventListener("click", () => {
        if (target) openArticle(slug);
        else openComposer({ prefillSlug: slug, prefillTitleEn: label });
      });
      container.appendChild(btn);
      last = m.index + m[0].length;
    }
    if (last < normalized.length) container.appendChild(document.createTextNode(normalized.slice(last)));
  }

  function el(tag, attrs = {}, text = "") {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v !== undefined && v !== null) node.setAttribute(k, v);
    }
    if (text) node.textContent = text;
    return node;
  }

  /* =========================================================
     PORTAL RENDERING (Calm Category Filter Strip + Spotlight Cards)
     ========================================================= */
  function renderCategories() {
    els.catGrid.replaceChildren();
    els.catFilter.replaceChildren(el("option", { value: "all" }, "All Categories"));
    els.compCat.replaceChildren();
    if (els.admCategory) els.admCategory.replaceChildren();

    const articles = getAllArticles();

    const allPill = el(
      "button",
      {
        type: "button",
        role: "tab",
        "aria-selected": String(state.categoryFilter === "all"),
        class: `nw-cat-pill nw-cat-card ${state.categoryFilter === "all" ? "active" : ""}`,
        onClick: () => {
          state.categoryFilter = "all";
          els.catFilter.value = "all";
          renderCategories();
          renderSidebarIndex();
          renderFeaturedAndPacks();
        },
      },
      `All (${articles.length})`
    );
    els.catGrid.appendChild(allPill);

    for (const cat of state.seed?.categories || []) {
      const count = articles.filter((a) => a.category === cat.id).length;

      els.catFilter.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} (${count})`));
      els.compCat.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} — ${cat.nameEn}`));
      if (els.admCategory) els.admCategory.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} — ${cat.nameEn}`));

      const pill = el(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": String(state.categoryFilter === cat.id),
          class: `nw-cat-pill nw-cat-card ${state.categoryFilter === cat.id ? "active" : ""}`,
          onClick: () => {
            state.categoryFilter = cat.id;
            els.catFilter.value = cat.id;
            renderCategories();
            renderSidebarIndex();
            renderFeaturedAndPacks();
          },
        },
        `${cat.icon} ${cat.nameMy} (${count})`
      );
      els.catGrid.appendChild(pill);
    }
    els.catFilter.value = state.categoryFilter;
  }

  function getFilteredSidebarArticles() {
    let list = getAllArticles();
    if (state.scope === "custom") list = list.filter((a) => a.isCustom);
    else if (state.scope === "bookmarks") list = list.filter((a) => state.bookmarks.has(a.id));
    if (state.categoryFilter !== "all") list = list.filter((a) => a.category === state.categoryFilter);
    return list;
  }

  function renderSidebarIndex() {
    const all = getAllArticles();
    els.totalCount.textContent = String(all.length);
    const filtered = getFilteredSidebarArticles();
    els.indexList.replaceChildren();

    if (filtered.length === 0) {
      els.indexList.appendChild(el("li", { class: "nw-muted", style: "padding:0.75rem;font-size:0.84rem;" }, "ဆောင်းပါး မရှိသေးပါ။"));
      return;
    }

    for (const art of filtered) {
      const cat = getCategoryMeta(art.category);
      const li = el("li");
      const btn = el("button", {
        type: "button",
        class: `nw-index-btn ${state.activeArticleId === art.id ? "active" : ""}`,
      });
      const prefix = art.isCustom ? "✍️ " : art.isLive ? "🌐 " : `${cat.icon} `;
      btn.appendChild(el("strong", {}, `${prefix}${art.titleMy}`));
      btn.appendChild(el("small", {}, `${art.titleEn} · ${cat.nameEn}`));
      btn.addEventListener("click", () => openArticle(art.id));
      li.appendChild(btn);
      els.indexList.appendChild(li);
    }
  }

  function renderFeaturedAndPacks() {
    els.featuredGrid.replaceChildren();
    let list = getAllArticles();
    if (state.categoryFilter !== "all") {
      list = list.filter((a) => a.category === state.categoryFilter);
    } else {
      list = list
        .sort((a, b) => Number(b.isCustom) - Number(a.isCustom) || Number(b.isLive) - Number(a.isLive))
        .slice(0, 9);
    }

    for (const art of list) {
      const cat = getCategoryMeta(art.category);
      const card = el("button", { type: "button", class: "nw-article-card" });
      card.addEventListener("click", () => openArticle(art.id));

      const kicker = el("div", { class: "nw-card-kicker" });
      kicker.appendChild(el("span", {}, `${cat.icon} ${cat.nameEn} · ${art.readingMinutes || 4} min`));
      if (art.isCustom || art.isLive) {
        kicker.appendChild(el("span", { class: "nw-pill nw-pill-custom" }, art.isCustom ? "Admin" : "Live"));
      }
      card.appendChild(kicker);
      card.appendChild(el("h3", {}, `${art.titleMy} — ${art.titleEn}`));
      card.appendChild(el("p", {}, state.langMode === "en" ? art.leadEn || art.leadMy : art.leadMy));
      card.appendChild(el("span", { class: "nw-card-foot" }, "Read article →"));
      els.featuredGrid.appendChild(card);
    }

    els.packsGrid.replaceChildren();
    for (const pack of state.seed?.offlinePacks || []) {
      const card = el("div", { class: "nw-pack-card" });
      card.appendChild(el("span", { class: "nw-pill" }, pack.sizeLabel));
      card.appendChild(el("strong", {}, pack.titleMy));
      card.appendChild(el("small", { class: "nw-muted" }, pack.descMy));
      const dl = el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", style: "margin-top:0.5rem;" }, `Download (${pack.articleIds.length} articles)`);
      dl.addEventListener("click", () => exportPackJson(pack.id));
      card.appendChild(dl);
      els.packsGrid.appendChild(card);
    }

    els.stackGrid.replaceChildren();
    for (const s of state.seed?.ecosystemStack || []) {
      const box = el("div", { class: "nw-stack-item" });
      box.appendChild(el("strong", {}, s.tech));
      box.appendChild(el("div", { style: "font-size:0.84rem;" }, s.roleMy));
      box.appendChild(el("small", { class: "nw-muted" }, s.roleEn));
      els.stackGrid.appendChild(box);
    }

    els.comparisonTbody.replaceChildren();
    for (const row of state.seed?.comparison || []) {
      const tr = el("tr");
      tr.appendChild(el("th", { scope: "row" }, `${row.dimensionMy} (${row.dimensionEn})`));
      tr.appendChild(el("td", {}, row.wikipedia));
      tr.appendChild(el("td", {}, `${row.nekowikiMy} — ${row.nekowikiEn}`));
      els.comparisonTbody.appendChild(tr);
    }
  }

  /* Search & Dictionary Lookup */
  function runSearch(rawQuery) {
    const q = normalizeMyanmarNMS(rawQuery).trim();
    state.searchQuery = q;
    els.clearSearchBtn.hidden = !q;

    if (!q) {
      els.resultsSection.hidden = true;
      return;
    }

    const qLower = q.toLowerCase();
    const matches = [];
    for (const art of getAllArticles()) {
      let score = 0;
      const fields = [
        [art.titleMy, 10],
        [art.titleEn, 10],
        [art.id, 8],
        [(art.tags || []).join(" "), 6],
        [art.leadMy, 4],
        [art.leadEn, 4],
        [art.simpleMy, 3],
        [art.wiktionary?.term || "", 5],
        [(art.sections || []).map((s) => `${s.bodyMy} ${s.bodyEn}`).join(" "), 2],
      ];
      for (const [val, weight] of fields) {
        if (!val) continue;
        if (normalizeMyanmarNMS(String(val)).toLowerCase().includes(qLower)) score += weight;
      }
      if (score > 0) matches.push({ art, score });
    }
    matches.sort((a, b) => b.score - a.score);

    els.resultsSection.hidden = false;
    els.resultsList.replaceChildren();
    if (matches.length === 0) {
      const empty = el("div", { class: "nw-muted" });
      empty.textContent = `'${q}' နှင့် ကိုက်ညီသော ဆောင်းပါး မတွေ့သေးပါ — `;
      const createBtn = el("button", { type: "button", class: "nw-btn nw-btn-primary nw-btn-sm" }, `+ Create "${q}"`);
      createBtn.addEventListener("click", () => openComposer({ prefillTitleMy: q, prefillTitleEn: q, prefillSlug: slugify(q) || `topic-${Date.now()}` }));
      empty.appendChild(createBtn);
      els.resultsList.appendChild(empty);
    } else {
      for (const { art } of matches.slice(0, 9)) {
        const cat = getCategoryMeta(art.category);
        const card = el("button", { type: "button", class: "nw-article-card", role: "listitem" });
        card.addEventListener("click", () => {
          openArticle(art.id);
          els.resultsSection.hidden = true;
        });
        card.appendChild(el("div", { class: "nw-card-kicker" }, `${cat.icon} ${cat.nameMy}`));
        card.appendChild(el("h3", {}, `${art.titleMy} — ${art.titleEn}`));
        card.appendChild(el("p", {}, (art.leadMy || art.leadEn || "").slice(0, 110)));
        card.appendChild(el("span", { class: "nw-card-foot" }, "Read article →"));
        els.resultsList.appendChild(card);
      }
    }

    const dictMatches = [];
    const gloss = getGlossaryData();
    if (gloss && Array.isArray(gloss.entries)) {
      for (const g of gloss.entries) {
        const myNorm = normalizeMyanmarNMS(g.my || "").toLowerCase();
        const defNorm = normalizeMyanmarNMS(g.definition || "").toLowerCase();
        if ((g.en || "").toLowerCase().includes(qLower) || myNorm.includes(qLower) || defNorm.includes(qLower)) {
          dictMatches.push({
            word: `${g.en} — ${g.my}`,
            def: `${g.definition}${g.example ? ` (ဥပမာ: ${g.example})` : ""}`,
            source: `Neko Glossary (${gloss.categories?.[g.category] || g.category})`,
            linkedArticleId: g.linkedArticleId || null,
          });
          if (dictMatches.length >= 6) break;
        }
      }
    }
    if (state.dictsLoaded) {
      for (const entry of state.dictEntries) {
        if (entry.word.toLowerCase().includes(qLower) || entry.def.toLowerCase().includes(qLower)) {
          dictMatches.push(entry);
          if (dictMatches.length >= 12) break;
        }
      }
      for (const p of state.paliEntries) {
        if (p.word.toLowerCase().includes(qLower) || p.def.toLowerCase().includes(qLower)) {
          dictMatches.push(p);
          if (dictMatches.length >= 16) break;
        }
      }
    }
    els.dictResultsBox.hidden = dictMatches.length === 0;
    els.dictResultsList.replaceChildren();
    for (const d of dictMatches) {
      const div = el("div", { class: "nw-dict-item" });
      div.appendChild(el("strong", {}, `${d.word} `));
      div.appendChild(el("span", { class: "nw-pill" }, d.source));
      if (d.linkedArticleId) {
        div.appendChild(
          el("button", {
            type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", style: "margin-left:0.45rem;",
            onClick: () => { openArticle(d.linkedArticleId); els.resultsSection.hidden = true; },
          }, "Open Article")
        );
      }
      div.appendChild(el("div", {}, d.def));
      els.dictResultsList.appendChild(div);
    }
    announce(`Found ${matches.length} articles and ${dictMatches.length} glossary entries`);
  }

  async function fetchGunzipText(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    if ("DecompressionStream" in window && resp.body) {
      return await new Response(resp.body.pipeThrough(new DecompressionStream("gzip"))).text();
    }
    throw new Error("DecompressionStream unsupported");
  }

  async function loadOfflineDictionaries() {
    if (state.dictsLoaded) return;
    els.loadDictsBtn.textContent = "⏳ Loading...";
    els.loadDictsBtn.disabled = true;
    try {
      const [ornagaiText, paliText] = await Promise.all([
        fetchGunzipText("../offline-data/ornagai-en-my.tsv.gz").catch(() => ""),
        fetchGunzipText("../offline-data/dictionaries/pali-words.json.gz").catch(() => ""),
      ]);
      const dictList = [];
      if (ornagaiText) {
        for (const line of ornagaiText.split(/\r?\n/)) {
          const parts = line.split("\t");
          if (parts.length >= 2) dictList.push({ word: parts[0], def: parts.slice(1).join(" · "), source: "Ornagai EN→MY" });
        }
      }
      const paliList = [];
      if (paliText) {
        const parsed = JSON.parse(paliText);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === "string") paliList.push({ word: item, def: "Tipiṭaka Pāḷi canonical lexicon", source: "Pāḷi Canon" });
            else if (item?.word) paliList.push({ word: item.word, def: item.meaning || item.def || "Pāḷi entry", source: "Pāḷi Canon" });
          }
        }
      }
      state.dictEntries = dictList;
      state.paliEntries = paliList;
      state.dictsLoaded = true;
      els.loadDictsBtn.textContent = `Loaded ${(dictList.length + paliList.length).toLocaleString()} entries ✓`;
      if (state.searchQuery) runSearch(state.searchQuery);
    } catch (_) {
      els.loadDictsBtn.textContent = "Offline dictionaries unavailable";
      els.loadDictsBtn.disabled = false;
    }
  }

  /* Views */
  function openPortal() {
    state.activeArticleId = null;
    setView("portal");
    if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
    renderSidebarIndex();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hydrateGlossaryControls() {
    const gloss = getGlossaryData();
    if (!gloss || !els.glossaryCatSelect) return;
    const prev = els.glossaryCatSelect.value || "all";
    els.glossaryCatSelect.replaceChildren(el("option", { value: "all" }, `All Categories (${gloss.entries?.length || 0} Terms)`));
    const counts = {};
    for (const e of gloss.entries || []) counts[e.category] = (counts[e.category] || 0) + 1;
    if (els.admGlossCat) els.admGlossCat.replaceChildren();
    for (const [key, label] of Object.entries(gloss.categories || {})) {
      els.glossaryCatSelect.appendChild(el("option", { value: key }, `${label} (${counts[key] || 0})`));
      if (els.admGlossCat) els.admGlossCat.appendChild(el("option", { value: key }, label));
    }
    if ([...els.glossaryCatSelect.options].some((o) => o.value === prev)) els.glossaryCatSelect.value = prev;
    if (els.glossaryFurtherReading && Array.isArray(gloss.furtherReading)) {
      els.glossaryFurtherReading.replaceChildren();
      for (const url of gloss.furtherReading) {
        const li = el("li");
        li.appendChild(el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, url));
        els.glossaryFurtherReading.appendChild(li);
      }
    }
  }

  function renderGlossaryGrid() {
    const gloss = getGlossaryData();
    if (!gloss || !els.glossaryEntriesGrid) return;
    const q = normalizeMyanmarNMS(els.glossarySearchInput?.value || "").trim().toLowerCase();
    const cat = els.glossaryCatSelect?.value || "all";
    const filtered = (gloss.entries || []).filter((e) => {
      if (cat !== "all" && e.category !== cat) return false;
      if (!q) return true;
      return (
        (e.en || "").toLowerCase().includes(q) ||
        normalizeMyanmarNMS(e.my || "").toLowerCase().includes(q) ||
        normalizeMyanmarNMS(e.definition || "").toLowerCase().includes(q) ||
        normalizeMyanmarNMS(e.example || "").toLowerCase().includes(q)
      );
    });
    els.glossaryCountBadge.textContent = `${filtered.length} / ${gloss.entries?.length || 0} Terms`;
    els.glossaryEntriesGrid.replaceChildren();
    if (!filtered.length) {
      els.glossaryEntriesGrid.appendChild(el("p", { class: "nw-muted" }, "No matching terms found."));
      return;
    }
    const maxRender = q || cat !== "all" ? filtered.length : 120;
    const appendCards = (list) => {
      for (const entry of list) {
        const card = el("article", { class: "nw-glossary-card" });
        const head = el("div", { style: "display:flex;justify-content:space-between;gap:0.5rem;align-items:flex-start;flex-wrap:wrap;" });
        head.appendChild(el("strong", {}, entry.en));
        head.appendChild(el("span", { class: "nw-pill" }, gloss.categories?.[entry.category] || entry.category));
        card.appendChild(head);
        card.appendChild(el("div", { class: "nw-glossary-my" }, entry.my));
        card.appendChild(el("p", { style: "margin:0.15rem 0 0;font-size:0.89rem;line-height:1.55;" }, entry.definition));
        if (entry.example) card.appendChild(el("div", { class: "nw-glossary-example" }, `💬 ${entry.example}`));
        const actions = el("div", { style: "display:flex;gap:0.4rem;margin-top:0.35rem;" });
        actions.appendChild(el("button", {
          type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
          onClick: () => {
            if ("speechSynthesis" in window) {
              speechSynthesis.cancel();
              const u = new SpeechSynthesisUtterance(entry.en);
              u.lang = "en-US";
              speechSynthesis.speak(u);
            }
          },
        }, "🔊 Listen"));
        if (entry.linkedArticleId && getArticleById(entry.linkedArticleId)) {
          actions.appendChild(el("button", {
            type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
            onClick: () => openArticle(entry.linkedArticleId),
          }, "📖 Open Article →"));
        }
        card.appendChild(actions);
        els.glossaryEntriesGrid.appendChild(card);
      }
    };
    appendCards(filtered.slice(0, maxRender));
    if (filtered.length > maxRender) {
      els.glossaryEntriesGrid.appendChild(el("button", {
        type: "button", class: "nw-btn nw-btn-primary",
        onClick: () => { els.glossaryEntriesGrid.replaceChildren(); appendCards(filtered); },
      }, `Show all ${filtered.length} terms`));
    }
  }

  function openGlossary() {
    state.activeArticleId = null;
    setView("glossary");
    hydrateGlossaryControls();
    renderGlossaryGrid();
    recordAnalyticsHit("glossary");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.location.hash !== "#glossary") history.replaceState(null, "", "#glossary");
  }

  function openArticle(id, opts = {}) {
    const art = getArticleById(id);
    if (!art) return;
    state.activeArticleId = id;
    setView("reader");
    if (!opts.skipTrack) recordAnalyticsHit(`article:${id}`);

    const cat = getCategoryMeta(art.category);
    els.articleBreadcrumb.textContent = `${cat.icon} ${cat.nameMy} (${cat.nameEn}) · ${art.difficulty || "General"}`;

    els.articleBadges.replaceChildren();
    els.articleBadges.appendChild(el("span", { class: "nw-pill" }, `${art.readingMinutes || 4} min read`));
    els.articleBadges.appendChild(
      el("span", { class: art.isCustom || art.isLive ? "nw-pill nw-pill-custom" : "nw-pill" }, art.isCustom ? "Admin Edited" : art.isLive ? "Live Synced" : "Curated Core")
    );

    els.articleTitle.textContent = state.langMode === "en" ? art.titleEn : `${art.titleMy} — ${art.titleEn}`;
    els.articleSubtitle.textContent = state.langMode === "en" ? art.subtitleEn || "" : `${art.subtitleMy || ""}${art.subtitleEn ? " · " + art.subtitleEn : ""}`;

    const isBookmarked = state.bookmarks.has(art.id);
    els.bookmarkBtn.setAttribute("aria-pressed", String(isBookmarked));
    els.bookmarkBtn.textContent = isBookmarked ? "⭐ Saved" : "☆ Save";
    els.deleteBtn.hidden = !art.isCustom;

    renderArticleTabsContent(art);
    renderSidebarIndex();

    if (window.location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
    announce(`Opened ${art.titleMy} ${art.titleEn}`);
  }

  function renderArticleProseInto(container, tocListEl, tocRailEl, bodyGridEl, art) {
    const mode = state.langMode;
    container.replaceChildren();
    if (tocListEl) tocListEl.replaceChildren();

    if (Array.isArray(art.infobox) && art.infobox.length > 0) {
      const tbl = el("table", { class: "nw-infobox", "aria-label": "Quick Facts" });
      const thead = el("thead");
      const thr = el("tr");
      thr.appendChild(el("th", { colspan: "2" }, `${art.titleMy} (${art.titleEn})`));
      thead.appendChild(thr);
      tbl.appendChild(thead);
      const tbody = el("tbody");
      for (const row of art.infobox) {
        const tr = el("tr");
        const label = mode === "en" ? row.labelEn || row.labelMy : `${row.labelMy || ""}${row.labelEn && mode === "bilingual" ? ` (${row.labelEn})` : ""}`;
        tr.appendChild(el("th", { scope: "row" }, label));
        tr.appendChild(el("td", {}, row.value || ""));
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody);
      container.appendChild(tbl);
    }

    if (mode === "simple" && art.simpleMy) {
      const box = el("div", { class: "nw-callout nw-callout-simple" });
      box.appendChild(el("strong", {}, "💡 Simple Myanmar Mode"));
      const p = el("p", { style: "margin:0.4rem 0 0;" });
      renderLinkedText(p, art.simpleMy);
      box.appendChild(p);
      container.appendChild(box);
    } else {
      if (mode !== "en" && art.leadMy) {
        const box = el("div", { class: "nw-callout" });
        const p = el("p", { style: "margin:0;" });
        renderLinkedText(p, art.leadMy);
        box.appendChild(p);
        container.appendChild(box);
      }
      if (mode !== "my" && mode !== "simple" && art.leadEn) {
        const pEn = el("p", { class: "nw-muted", style: "margin:0 0 0.75rem;" });
        renderLinkedText(pEn, art.leadEn);
        container.appendChild(pEn);
      }
      if (art.simpleMy && mode === "bilingual") {
        const box = el("div", { class: "nw-callout nw-callout-simple" });
        box.appendChild(el("strong", {}, "💡 Simple Myanmar"));
        const p = el("p", { style: "margin:0.35rem 0 0;" });
        renderLinkedText(p, art.simpleMy);
        box.appendChild(p);
        container.appendChild(box);
      }
    }

    const secs = art.sections || [];
    const hasToc = Boolean(tocListEl && tocRailEl && bodyGridEl && secs.length >= 2);
    if (tocRailEl && bodyGridEl) {
      tocRailEl.hidden = !hasToc;
      bodyGridEl.classList.toggle("no-toc", !hasToc);
    }

    secs.forEach((sec, idx) => {
      const secId = `article-sec-${idx}`;
      const block = el("section", { class: "nw-section-block", id: secId });
      const heading = mode === "en" ? sec.headingEn || sec.headingMy : mode === "my" || mode === "simple" ? sec.headingMy || sec.headingEn : `${sec.headingMy || ""}${sec.headingEn ? " · " + sec.headingEn : ""}`;
      block.appendChild(el("h2", {}, heading));

      if (hasToc) {
        const li = el("li");
        const a = el("a", { href: `#${secId}` }, sec.headingMy || sec.headingEn);
        a.addEventListener("click", (e) => { e.preventDefault(); block.scrollIntoView({ behavior: "smooth", block: "start" }); });
        li.appendChild(a);
        tocListEl.appendChild(li);
      }

      if (mode !== "en" && sec.bodyMy) {
        const pMy = el("p");
        renderLinkedText(pMy, sec.bodyMy);
        block.appendChild(pMy);
      }
      if (mode !== "my" && mode !== "simple" && sec.bodyEn) {
        const pEn = el("p", { class: "nw-muted" });
        renderLinkedText(pEn, sec.bodyEn);
        block.appendChild(pEn);
      }
      container.appendChild(block);
    });

    if (art.citations && art.citations.length > 0) {
      const citBox = el("div", { class: "nw-section-block", style: "clear:both;" });
      citBox.appendChild(el("h2", {}, "Citations & Sources"));
      const ol = el("ol", { style: "margin:0.4rem 0 0;padding-inline-start:1.25rem;" });
      for (const c of art.citations) ol.appendChild(el("li", { style: "font-size:0.86rem;" }, c));
      citBox.appendChild(ol);
      container.appendChild(citBox);
    }
  }

  function renderArticleTabsContent(art) {
    renderArticleProseInto(els.wikiBodyContent, els.tocList, els.tocRail, els.readerBodyGrid, art);

    els.wiktionaryContent.replaceChildren();
    const wik = art.wiktionary || {
      term: art.titleEn || art.titleMy,
      posMy: "အဓိကဝေါဟာရ",
      posEn: "Concept Entry",
      rootLanguage: "Academic Lexicon",
      etymologyMy: art.leadMy,
      etymologyEn: art.leadEn,
    };
    const wBox = el("div", { class: "nw-callout" });
    wBox.appendChild(el("strong", {}, `${wik.term} ${wik.ipa ? "(" + wik.ipa + ")" : ""}`));
    wBox.appendChild(el("div", { class: "nw-muted" }, `${wik.posMy || ""} · ${wik.posEn || ""} · Root: ${wik.rootLanguage || ""}`));
    if (wik.etymologyMy) wBox.appendChild(el("p", { style: "margin:0.5rem 0 0.25rem;" }, wik.etymologyMy));
    if (wik.etymologyEn) wBox.appendChild(el("p", { class: "nw-muted", style: "margin:0;" }, wik.etymologyEn));
    els.wiktionaryContent.appendChild(wBox);

    if (wik.wordParts && wik.wordParts.length > 0) {
      const table = el("table", { class: "nw-table" });
      const thead = el("thead");
      const thr = el("tr");
      thr.appendChild(el("th", { scope: "col" }, "Root"));
      thr.appendChild(el("th", { scope: "col" }, "Myanmar"));
      thr.appendChild(el("th", { scope: "col" }, "English"));
      thead.appendChild(thr);
      table.appendChild(thead);
      const tbody = el("tbody");
      for (const wp of wik.wordParts) {
        const tr = el("tr");
        tr.appendChild(el("td", {}, wp.part));
        tr.appendChild(el("td", {}, wp.meaningMy));
        tr.appendChild(el("td", {}, wp.meaningEn));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      els.wiktionaryContent.appendChild(table);
    }

    els.aiContent.replaceChildren();
    const aiCard = el("div", { class: "nw-callout nw-callout-simple" });
    aiCard.appendChild(el("strong", {}, "Local Summary Digest"));
    aiCard.appendChild(el("p", { style: "margin:0.45rem 0 0;" }, art.simpleMy || art.leadMy || art.leadEn || ""));
    els.aiContent.appendChild(aiCard);

    els.aiContent.appendChild(el("h3", { style: "margin:1rem 0 0.5rem;" }, "Study Flashcards"));
    const cards = art.flashcards?.length ? art.flashcards : [{ qMy: `'${art.titleMy}' ၏ အဓိက အဓိပ္ပာယ်`, qEn: `Summarize ${art.titleEn}`, aMy: art.simpleMy || art.leadMy, aEn: art.leadEn || "" }];
    for (const fc of cards) {
      const det = el("details", { class: "nw-flashcard" });
      det.appendChild(el("summary", {}, `${fc.qMy} / ${fc.qEn}`));
      det.appendChild(el("p", { style: "margin:0.55rem 0 0.2rem;" }, fc.aMy));
      if (fc.aEn) det.appendChild(el("p", { class: "nw-muted", style: "margin:0;" }, fc.aEn));
      els.aiContent.appendChild(det);
    }

    els.linksContent.replaceChildren();
    const outSlugs = extractWikiLinkSlugs(art);
    const inArticles = computeBacklinks(art.id);

    els.linksContent.appendChild(el("h3", { style: "margin:0 0 0.5rem;" }, `Outgoing Links (${outSlugs.length})`));
    const outWrap = el("div", { class: "nw-quick-row", style: "justify-content:flex-start;margin-bottom:1.25rem;" });
    if (!outSlugs.length) outWrap.appendChild(el("span", { class: "nw-muted" }, "No outgoing links."));
    for (const s of outSlugs) {
      const target = getArticleById(s);
      outWrap.appendChild(el("button", {
        type: "button", class: "nw-chip",
        onClick: () => (target ? openArticle(s) : openComposer({ prefillSlug: s, prefillTitleEn: s })),
      }, target ? `📖 ${target.titleMy}` : `+ Create [[${s}]]`));
    }
    els.linksContent.appendChild(outWrap);

    els.linksContent.appendChild(el("h3", { style: "margin:0 0 0.5rem;" }, `Incoming Backlinks (${inArticles.length})`));
    const inWrap = el("div", { class: "nw-quick-row", style: "justify-content:flex-start;" });
    if (!inArticles.length) inWrap.appendChild(el("span", { class: "nw-muted" }, "No incoming backlinks yet."));
    for (const src of inArticles) {
      inWrap.appendChild(el("button", { type: "button", class: "nw-chip", onClick: () => openArticle(src.id) }, `🔗 ${src.titleMy}`));
    }
    els.linksContent.appendChild(inWrap);
  }

  /* Quick Composer Modal */
  function populateLinkTargets(selectEl, defaultLabel = "Select [[Article]]...") {
    if (!selectEl) return;
    selectEl.replaceChildren(el("option", { value: "" }, defaultLabel));
    for (const a of getAllArticles()) selectEl.appendChild(el("option", { value: a.id }, `${a.titleMy} (${a.id})`));
  }

  function openComposer(opts = {}) {
    populateLinkTargets(els.compLinkTarget);
    els.composerForm.reset();
    if (opts.editArticle) {
      const a = opts.editArticle;
      els.composerTitle.textContent = a.isCustom ? "✏️ Edit Article" : "📝 Remix Article";
      els.compOriginalId.value = a.isCustom ? a.id : "";
      els.compTitleMy.value = a.titleMy || "";
      els.compTitleEn.value = a.titleEn || "";
      els.compSlug.value = a.isCustom ? a.id : `${a.id}-custom`;
      els.compCat.value = a.category || "social-science";
      els.compLeadMy.value = a.leadMy || "";
      els.compLeadEn.value = a.leadEn || "";
      els.compSimpleMy.value = a.simpleMy || "";
      els.compWikRoot.value = a.wiktionary?.etymologyMy || a.wiktionary?.rootLanguage || "";
      els.compTags.value = (a.tags || []).join(", ");
      els.compBodyMy.value = (a.sections || []).map((s) => `${s.headingMy ? "## " + s.headingMy + "\n" : ""}${s.bodyMy || ""}`).join("\n\n");
      els.compBodyEn.value = (a.sections || []).map((s) => `${s.headingEn ? "## " + s.headingEn + "\n" : ""}${s.bodyEn || ""}`).join("\n\n");
      els.compCitations.value = (a.citations || []).join("\n");
    } else {
      els.composerTitle.textContent = "✍️ Quick Article Composer";
      els.compOriginalId.value = "";
      els.compTitleMy.value = opts.prefillTitleMy || "";
      els.compTitleEn.value = opts.prefillTitleEn || "";
      els.compSlug.value = opts.prefillSlug || "";
      if (state.categoryFilter !== "all") els.compCat.value = state.categoryFilter;
    }
    els.composerDialog.returnValue = "";
    els.composerDialog.showModal();
  }

  function parseSectionsFromMarkdown(rawMy, rawEn) {
    const splitBlocks = (txt) => {
      const blocks = [];
      let curHead = "";
      let curLines = [];
      for (const line of String(txt || "").split(/\r?\n/)) {
        if (/^#{1,3}\s+/.test(line)) {
          if (curLines.length || curHead) blocks.push({ heading: curHead, body: curLines.join("\n").trim() });
          curHead = line.replace(/^#{1,3}\s+/, "").trim();
          curLines = [];
        } else {
          curLines.push(line);
        }
      }
      if (curLines.length || curHead) blocks.push({ heading: curHead, body: curLines.join("\n").trim() });
      return blocks;
    };
    const myBlocks = splitBlocks(rawMy);
    const enBlocks = splitBlocks(rawEn);
    const len = Math.max(myBlocks.length, enBlocks.length, 1);
    const sections = [];
    for (let i = 0; i < len; i++) {
      const mb = myBlocks[i] || { heading: "", body: "" };
      const eb = enBlocks[i] || { heading: "", body: "" };
      if (!mb.heading && !mb.body && !eb.heading && !eb.body) continue;
      sections.push({ headingMy: mb.heading || "၁။ အသေးစိတ် ရှင်းလင်းချက်", headingEn: eb.heading || "1. Overview", bodyMy: mb.body, bodyEn: eb.body });
    }
    return sections;
  }

  /* =========================================================
     ADMIN AUTHENTICATION (Backend JWT + Local Salted SHA-256)
     ========================================================= */
  async function getLocalCredRecord() {
    try {
      const raw = localStorage.getItem(STORAGE_CRED_HASH_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const passHex = await sha256Hex(`${DEFAULT_CRED_RECORD.passwordSalt}:NekoWiki#2026`);
    const pinHex = await sha256Hex(`${DEFAULT_CRED_RECORD.pinSalt}:202608`);
    const rec = {
      username: "admin",
      passwordSalt: DEFAULT_CRED_RECORD.passwordSalt,
      passwordHashHex: passHex,
      pinSalt: DEFAULT_CRED_RECORD.pinSalt,
      pinHashHex: pinHex,
    };
    try { localStorage.setItem(STORAGE_CRED_HASH_KEY, JSON.stringify(rec)); } catch (_) {}
    return rec;
  }

  function getGhConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_ADMIN_GH_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { repo: "htetofficial/nekofolio", branch: "main", token: "" };
  }

  function openAdminStudio(editArticleId = null) {
    state.pendingEditArticleId = editArticleId;
    setView("admin");
    updateAdminAuthUi();
    if (state.adminUnlocked) {
      if (editArticleId) {
        const target = getArticleById(editArticleId);
        if (target) loadArticleIntoAdminEditor(target);
        state.pendingEditArticleId = null;
      } else {
        switchAdminTab(state.adminTab || "analytics");
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateAdminAuthUi() {
    els.adminAuthGate.hidden = state.adminUnlocked;
    els.adminWorkspace.hidden = !state.adminUnlocked;
    if (state.adminUnlocked) {
      const base = getBackendUrl();
      if (els.adminBackendBadge) {
        els.adminBackendBadge.textContent = base ? `Connected to Backend: ${base}` : "Mode: Standalone Cryptographic Vault + GitHub Sync";
      }
      if (els.admBackendUrl) els.admBackendUrl.value = base;
      const gh = getGhConfig();
      if (els.admGhRepo) els.admGhRepo.value = gh.repo || "htetofficial/nekofolio";
      if (els.admGhBranch) els.admGhBranch.value = gh.branch || "main";
      if (els.admGhToken) els.admGhToken.value = gh.token || "";
      refreshAnalyticsDashboard();
      renderAdminPostsTable();
      renderAdminGlossaryList();
      if (state.adminTab === "settings") inspectGithubPublisher({ quiet: true });
    }
  }

  function switchAdminTab(tabName) {
    state.adminTab = tabName;
    document.querySelectorAll("[data-admin-tab]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-admin-tab") === tabName);
    });
    $("admin-panel-analytics").hidden = tabName !== "analytics";
    $("admin-panel-posts").hidden = tabName !== "posts";
    $("admin-panel-editor").hidden = tabName !== "editor";
    $("admin-panel-glossary").hidden = tabName !== "glossary";
    $("admin-panel-settings").hidden = tabName !== "settings";
    if (tabName === "analytics") refreshAnalyticsDashboard();
    if (tabName === "posts") renderAdminPostsTable();
    if (tabName === "glossary") renderAdminGlossaryList();
    if (tabName === "settings") inspectGithubPublisher({ quiet: true });
  }

  async function refreshAnalyticsDashboard() {
    let data = null;
    const base = getBackendUrl();
    const jwt = sessionStorage.getItem(SESSION_JWT_KEY) || "";
    let sourceLabel = "Local Device Telemetry";

    if (base && jwt) {
      try {
        const resp = await fetch(`${base}/api/admin/analytics`, { headers: { Authorization: `Bearer ${jwt}` } });
        if (resp.ok) {
          data = await resp.json();
          sourceLabel = "Global Live Backend";
        }
      } catch (_) {}
    }

    if (!data) {
      try {
        const local = JSON.parse(localStorage.getItem(STORAGE_LOCAL_TELEMETRY_KEY) || "null") || {
          totalViews: 0,
          dailyViews: {},
          articleViews: {},
          devices: { desktop: 0, mobile: 0, tablet: 0 },
        };
        const today = new Date().toISOString().slice(0, 10);
        data = {
          totalViews: local.totalViews || 0,
          uniqueVisitors: 1,
          todayViews: local.dailyViews?.[today] || 0,
          activeReadersNow: 1,
          devices: local.devices || { desktop: 0, mobile: 0, tablet: 0 },
          dailyViews: local.dailyViews || {},
          topArticles: Object.entries(local.articleViews || {})
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([id, views]) => ({ id, views })),
        };
      } catch (_) {
        data = { totalViews: 0, uniqueVisitors: 1, todayViews: 0, activeReadersNow: 1, devices: {}, dailyViews: {}, topArticles: [] };
      }
    }

    const allArticles = getAllArticles();
    const stats = [
      ["Total Views (" + sourceLabel + ")", String(data.totalViews || 0)],
      ["Unique Visitors", String(data.uniqueVisitors || 0)],
      ["Active Readers Now", String(data.activeReadersNow || 0)],
      ["Today's Views", String(data.todayViews || 0)],
      ["Published Articles", String(allArticles.length)],
      ["Glossary Terms", String(getGlossaryData()?.entries?.length || 0)],
    ];
    els.adminStatsBar.replaceChildren();
    for (const [label, val] of stats) {
      const box = el("div", { class: "nw-stat-box" });
      box.appendChild(el("small", {}, label));
      box.appendChild(el("strong", {}, val));
      els.adminStatsBar.appendChild(box);
    }

    // Top Articles Chart
    els.adminTopArticles.replaceChildren();
    const tops = data.topArticles || [];
    if (!tops.length) {
      els.adminTopArticles.appendChild(el("p", { class: "nw-muted" }, "Read articles in NekoWiki to record real article view telemetry."));
    } else {
      const maxViews = Math.max(...tops.map((t) => t.views), 1);
      for (const t of tops) {
        const art = getArticleById(t.id);
        const row = el("div", { class: "nw-rank-row" });
        const head = el("div", { class: "nw-rank-head" });
        head.appendChild(el("span", {}, art ? `${art.titleMy}` : t.id));
        head.appendChild(el("strong", {}, `${t.views} views`));
        const track = el("div", { class: "nw-bar-track" });
        track.appendChild(el("div", { class: "nw-bar-fill", style: `inline-size:${Math.round((t.views / maxViews) * 100)}%;` }));
        row.appendChild(head);
        row.appendChild(track);
        els.adminTopArticles.appendChild(row);
      }
    }

    // Devices & Daily Trend
    els.adminDeviceBreakdown.replaceChildren();
    const devEntries = Object.entries(data.devices || {});
    const totalDev = Math.max(devEntries.reduce((acc, [, v]) => acc + v, 0), 1);
    for (const [dev, count] of devEntries) {
      const row = el("div", { class: "nw-rank-row", style: "margin-bottom:0.45rem;" });
      const head = el("div", { class: "nw-rank-head" });
      head.appendChild(el("span", {}, dev.charAt(0).toUpperCase() + dev.slice(1)));
      head.appendChild(el("span", {}, `${count} (${Math.round((count / totalDev) * 100)}%)`));
      const track = el("div", { class: "nw-bar-track" });
      track.appendChild(el("div", { class: "nw-bar-fill", style: `inline-size:${Math.round((count / totalDev) * 100)}%;` }));
      row.appendChild(head);
      row.appendChild(track);
      els.adminDeviceBreakdown.appendChild(row);
    }

    els.adminDailyChart.replaceChildren();
    const days = Object.entries(data.dailyViews || {}).slice(-7);
    const maxDay = Math.max(...days.map(([, v]) => v), 1);
    for (const [day, val] of days) {
      const col = el("div", { class: "nw-day-col", title: `${day}: ${val} views` });
      col.appendChild(el("div", { class: "nw-day-bar", style: `block-size:${Math.max(8, Math.round((val / maxDay) * 85))}%;` }));
      col.appendChild(el("span", { class: "nw-day-lbl" }, day.slice(5)));
      els.adminDailyChart.appendChild(col);
    }
  }

  function renderAdminPostsTable() {
    if (!els.adminPostsTbody) return;
    const q = normalizeMyanmarNMS(els.adminPostSearch?.value || "").trim().toLowerCase();
    const srcFilter = els.adminPostFilter?.value || "all";
    const list = getAllArticles().filter((a) => {
      if (srcFilter === "custom" && !a.isCustom) return false;
      if (srcFilter === "live" && !a.isLive) return false;
      if (srcFilter === "core" && (a.isCustom || a.isLive)) return false;
      if (!q) return true;
      return normalizeMyanmarNMS(a.titleMy).toLowerCase().includes(q) || (a.titleEn || "").toLowerCase().includes(q) || (a.id || "").toLowerCase().includes(q);
    });

    els.adminPostsTbody.replaceChildren();
    for (const art of list) {
      const cat = getCategoryMeta(art.category);
      const tr = el("tr");
      const tdTitle = el("td");
      tdTitle.appendChild(el("strong", {}, art.titleMy));
      tdTitle.appendChild(el("div", { class: "nw-muted", style: "font-size:0.78rem;" }, `${art.titleEn} · /${art.id}`));
      tr.appendChild(tdTitle);
      tr.appendChild(el("td", {}, `${cat.icon} ${cat.nameEn}`));
      const tdStatus = el("td");
      tdStatus.appendChild(el("span", { class: art.isCustom || art.isLive ? "nw-pill nw-pill-custom" : "nw-pill" }, art.isCustom ? "Admin Edited" : art.isLive ? "Live Online" : "Core"));
      tr.appendChild(tdStatus);
      tr.appendChild(el("td", { style: "font-size:0.8rem;" }, `${art.sections?.length || 0} Ch · ${art.infobox?.length || 0} Facts`));

      const tdAct = el("td");
      const btnGroup = el("div", { style: "display:flex;gap:0.35rem;flex-wrap:wrap;" });
      btnGroup.appendChild(el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => loadArticleIntoAdminEditor(art) }, "Edit"));
      btnGroup.appendChild(el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => openArticle(art.id) }, "View"));
      btnGroup.appendChild(el("button", {
        type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
        onClick: () => {
          const clone = structuredClone(art);
          clone.id = `${art.id}-copy`;
          clone.titleEn = `${art.titleEn} (Draft)`;
          loadArticleIntoAdminEditor(clone, { isNew: true });
        },
      }, "Duplicate"));
      if (art.isCustom || art.isLive) {
        btnGroup.appendChild(el("button", {
          type: "button", class: "nw-btn nw-btn-danger nw-btn-sm",
          onClick: async () => {
            if (art.isCustom) {
              state.customArticles = state.customArticles.filter((c) => c.id !== art.id);
              await persistCustomArticles();
            }
            if (art.isLive) {
              state.liveArticles = state.liveArticles.filter((l) => l.id !== art.id);
              try { localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles)); } catch (_) {}
              const base = getBackendUrl();
              const jwt = sessionStorage.getItem(SESSION_JWT_KEY) || "";
              if (base && jwt) {
                try {
                  await fetch(`${base}/api/admin/articles/${encodeURIComponent(art.id)}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${jwt}` },
                  });
                } catch (_) {}
              }
              await broadcastLiveUpdate({ includeGlossary: false });
            }
            refreshAllViews();
          },
        }, art.isLive && !art.isCustom ? "Unpublish" : "Delete"));
      }
      tdAct.appendChild(btnGroup);
      tr.appendChild(tdAct);
      els.adminPostsTbody.appendChild(tr);
    }
  }

  function renderAdminInfoboxRows() {
    els.admInfoboxRows.replaceChildren();
    state.admInfobox.forEach((row, idx) => {
      const box = el("div", { class: "nw-repeater-item" });
      const top = el("div", { class: "nw-form-row" });
      const inMy = el("input", { type: "text", placeholder: "Label (မြန်မာ)", value: row.labelMy || "" });
      const inEn = el("input", { type: "text", placeholder: "Label (EN)", value: row.labelEn || "" });
      const inVal = el("input", { type: "text", placeholder: "Value", value: row.value || "" });
      inMy.addEventListener("input", () => { row.labelMy = inMy.value; updateAdminPreview(); });
      inEn.addEventListener("input", () => { row.labelEn = inEn.value; updateAdminPreview(); });
      inVal.addEventListener("input", () => { row.value = inVal.value; updateAdminPreview(); });
      const rem = el("button", { type: "button", class: "nw-btn nw-btn-danger nw-btn-sm", onClick: () => { state.admInfobox.splice(idx, 1); renderAdminInfoboxRows(); updateAdminPreview(); } }, "✕");
      const f1 = el("div", { class: "nw-field" }); f1.appendChild(inMy);
      const f2 = el("div", { class: "nw-field" }); f2.appendChild(inEn);
      const f3 = el("div", { class: "nw-field", style: "flex:2 1 200px;" }); f3.appendChild(inVal);
      top.appendChild(f1); top.appendChild(f2); top.appendChild(f3); top.appendChild(rem);
      box.appendChild(top);
      els.admInfoboxRows.appendChild(box);
    });
  }

  function renderAdminChapters() {
    els.admChaptersList.replaceChildren();
    state.admSections.forEach((sec, idx) => {
      const card = el("div", { class: "nw-repeater-item" });
      const head = el("div", { class: "nw-repeater-row-head" });
      head.appendChild(el("strong", {}, `Chapter ${idx + 1}`));
      const btns = el("div", { style: "display:flex;gap:0.35rem;" });
      const bodyMyArea = el("textarea", { rows: "4", placeholder: "Myanmar Chapter Body..." });
      bodyMyArea.value = sec.bodyMy || "";
      btns.appendChild(el("button", {
        type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
        onClick: () => {
          const slug = els.admLinkTarget?.value;
          if (!slug) return;
          const target = getArticleById(slug);
          const token = `[[${slug}|${target ? target.titleMy : slug}]]`;
          const st = bodyMyArea.selectionStart ?? bodyMyArea.value.length;
          bodyMyArea.value = bodyMyArea.value.slice(0, st) + token + bodyMyArea.value.slice(st);
          sec.bodyMy = bodyMyArea.value;
          updateAdminPreview();
        },
      }, "+ [[Link]]"));
      if (idx > 0) btns.appendChild(el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => { [state.admSections[idx - 1], state.admSections[idx]] = [state.admSections[idx], state.admSections[idx - 1]]; renderAdminChapters(); updateAdminPreview(); } }, "↑"));
      if (idx < state.admSections.length - 1) btns.appendChild(el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => { [state.admSections[idx + 1], state.admSections[idx]] = [state.admSections[idx], state.admSections[idx + 1]]; renderAdminChapters(); updateAdminPreview(); } }, "↓"));
      btns.appendChild(el("button", { type: "button", class: "nw-btn nw-btn-danger nw-btn-sm", onClick: () => { state.admSections.splice(idx, 1); renderAdminChapters(); updateAdminPreview(); } }, "Delete"));
      head.appendChild(btns);
      card.appendChild(head);

      const hRow = el("div", { class: "nw-form-row" });
      const hMy = el("input", { type: "text", placeholder: "Heading (Myanmar)", value: sec.headingMy || "" });
      const hEn = el("input", { type: "text", placeholder: "Heading (English)", value: sec.headingEn || "" });
      hMy.addEventListener("input", () => { sec.headingMy = hMy.value; updateAdminPreview(); });
      hEn.addEventListener("input", () => { sec.headingEn = hEn.value; updateAdminPreview(); });
      const hf1 = el("div", { class: "nw-field" }); hf1.appendChild(hMy);
      const hf2 = el("div", { class: "nw-field" }); hf2.appendChild(hEn);
      hRow.appendChild(hf1); hRow.appendChild(hf2);
      card.appendChild(hRow);

      const bRow = el("div", { class: "nw-form-row" });
      const bodyEnArea = el("textarea", { rows: "3", placeholder: "English Chapter Body (Optional)..." });
      bodyEnArea.value = sec.bodyEn || "";
      bodyMyArea.addEventListener("input", () => { sec.bodyMy = bodyMyArea.value; updateAdminPreview(); });
      bodyEnArea.addEventListener("input", () => { sec.bodyEn = bodyEnArea.value; updateAdminPreview(); });
      const bf1 = el("div", { class: "nw-field", style: "flex:1.4 1 260px;" }); bf1.appendChild(bodyMyArea);
      const bf2 = el("div", { class: "nw-field" }); bf2.appendChild(bodyEnArea);
      bRow.appendChild(bf1); bRow.appendChild(bf2);
      card.appendChild(bRow);
      els.admChaptersList.appendChild(card);
    });
  }

  function renderAdminFlashcards() {
    els.admFlashcardsList.replaceChildren();
    state.admFlashcards.forEach((fc, idx) => {
      const item = el("div", { class: "nw-repeater-item" });
      const row = el("div", { class: "nw-form-row" });
      const qMy = el("input", { type: "text", placeholder: "Question (MY)", value: fc.qMy || "" });
      const aMy = el("input", { type: "text", placeholder: "Answer (MY)", value: fc.aMy || "" });
      qMy.addEventListener("input", () => { fc.qMy = qMy.value; });
      aMy.addEventListener("input", () => { fc.aMy = aMy.value; });
      const rem = el("button", { type: "button", class: "nw-btn nw-btn-danger nw-btn-sm", onClick: () => { state.admFlashcards.splice(idx, 1); renderAdminFlashcards(); } }, "✕");
      const f1 = el("div", { class: "nw-field" }); f1.appendChild(qMy);
      const f2 = el("div", { class: "nw-field" }); f2.appendChild(aMy);
      row.appendChild(f1); row.appendChild(f2); row.appendChild(rem);
      item.appendChild(row);
      els.admFlashcardsList.appendChild(item);
    });
  }

  function loadArticleIntoAdminEditor(art, opts = {}) {
    switchAdminTab("editor");
    populateLinkTargets(els.admLinkTarget, "Pick [[Wiki-Link]]...");
    const isNew = Boolean(opts.isNew || !art);
    els.admEditorHeading.textContent = isNew ? "✍️ Create New Post" : `Editing: ${art.titleMy} (${art.id})`;
    els.admEditOriginalId.value = isNew ? "" : art.id;
    els.admTitleMy.value = art?.titleMy || "";
    els.admTitleEn.value = art?.titleEn || "";
    els.admSlug.value = art?.id || "";
    els.admCategory.value = art?.category || state.seed?.categories?.[0]?.id || "history-culture";
    els.admReadingMin.value = String(art?.readingMinutes || 6);
    els.admSubtitleMy.value = art?.subtitleMy || "";
    els.admDifficulty.value = art?.difficulty || "Long-Form Essay";
    els.admTags.value = (art?.tags || []).join(", ");
    els.admLeadMy.value = art?.leadMy || "";
    els.admLeadEn.value = art?.leadEn || "";
    els.admSimpleMy.value = art?.simpleMy || "";
    els.admWikTerm.value = art?.wiktionary?.term || "";
    els.admWikRoot.value = art?.wiktionary?.rootLanguage || "";
    els.admWikEtym.value = art?.wiktionary?.etymologyMy || "";
    els.admCitations.value = (art?.citations || []).join("\n");
    state.admInfobox = Array.isArray(art?.infobox) ? structuredClone(art.infobox) : [];
    state.admSections = Array.isArray(art?.sections) && art.sections.length ? structuredClone(art.sections) : [{ headingMy: "၁။ နိဒါန်း", headingEn: "1. Introduction", bodyMy: "", bodyEn: "" }];
    state.admFlashcards = Array.isArray(art?.flashcards) ? structuredClone(art.flashcards) : [];
    renderAdminInfoboxRows();
    renderAdminChapters();
    renderAdminFlashcards();
    updateAdminPreview();
  }

  function collectAdminEditorArticle() {
    const slug = slugify(els.admSlug.value || els.admTitleEn.value || "post") || `post-${Date.now()}`;
    return {
      id: slug,
      titleMy: normalizeMyanmarNMS(els.admTitleMy.value.trim()),
      titleEn: els.admTitleEn.value.trim() || slug,
      subtitleMy: normalizeMyanmarNMS(els.admSubtitleMy.value.trim()),
      subtitleEn: "",
      category: els.admCategory.value || "history-culture",
      readingMinutes: Math.max(1, Number(els.admReadingMin.value || 5)),
      difficulty: els.admDifficulty.value.trim() || "Encyclopedia Article",
      offlinePackId: "admin-live",
      tags: els.admTags.value.split(",").map((t) => normalizeMyanmarNMS(t.trim())).filter(Boolean),
      infobox: state.admInfobox.filter((r) => r.labelMy || r.labelEn || r.value).map((r) => ({ labelMy: normalizeMyanmarNMS(r.labelMy || ""), labelEn: r.labelEn || "", value: normalizeMyanmarNMS(r.value || "") })),
      leadMy: normalizeMyanmarNMS(els.admLeadMy.value.trim()),
      leadEn: els.admLeadEn.value.trim(),
      simpleMy: normalizeMyanmarNMS(els.admSimpleMy.value.trim()),
      wiktionary: { term: els.admWikTerm.value.trim() || els.admTitleEn.value.trim(), posMy: "ဝေါဟာရ", posEn: "Entry", rootLanguage: els.admWikRoot.value.trim() || "NekoWiki", etymologyMy: normalizeMyanmarNMS(els.admWikEtym.value.trim() || els.admLeadMy.value.trim()), etymologyEn: els.admLeadEn.value.trim(), wordParts: [] },
      sections: state.admSections.filter((s) => s.headingMy || s.bodyMy || s.headingEn || s.bodyEn).map((s) => ({ headingMy: normalizeMyanmarNMS(s.headingMy || ""), headingEn: s.headingEn || "", bodyMy: normalizeMyanmarNMS(s.bodyMy || ""), bodyEn: s.bodyEn || "" })),
      links: [],
      citations: els.admCitations.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      flashcards: state.admFlashcards.filter((f) => f.qMy || f.aMy).map((f) => ({ qMy: normalizeMyanmarNMS(f.qMy || ""), qEn: f.qEn || f.qMy || "", aMy: normalizeMyanmarNMS(f.aMy || ""), aEn: f.aEn || "" })),
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };
  }

  function updateAdminPreview() {
    if (!state.admPreviewOpen || !els.admPreviewBody) return;
    const draft = collectAdminEditorArticle();
    els.admPreviewBody.replaceChildren(el("h2", { style: "margin-top:0;" }, `${draft.titleMy} — ${draft.titleEn}`));
    const bodyHolder = el("div");
    renderArticleProseInto(bodyHolder, null, null, null, draft);
    els.admPreviewBody.appendChild(bodyHolder);
  }

  function buildLiveArticlesBundle() {
    const map = new Map();
    for (const a of state.liveArticles || []) if (a && a.id) map.set(a.id, a);
    for (const c of state.customArticles || []) {
      if (c && c.id) {
        const clean = { ...c };
        delete clean.isCustom;
        delete clean.isLive;
        map.set(c.id, clean);
      }
    }
    return { schemaVersion: 1, feedVersion: bumpFeedVersion(), updatedAt: new Date().toISOString(), articles: [...map.values()] };
  }

  function bumpFeedVersion() {
    const d = new Date();
    const ymd = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
    const prev = state.liveMeta?.feedVersion || "";
    if (prev.startsWith(ymd + ".")) return `${ymd}.${Number(prev.split(".").pop() || "1") + 1}`;
    return `${ymd}.1`;
  }

  function decodeBase64Utf8(b64) {
    const bin = atob(String(b64 || "").replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }

  function githubHeaders(token = "") {
    const h = { Accept: "application/vnd.github+json" };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }

  async function githubGetJsonFile({ repo, branch, token, path }) {
    const apiBase = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`;
    const resp = await fetch(apiBase, { headers: githubHeaders(token), cache: "no-store" });
    if (!resp.ok) throw new Error(`Read ${path} failed: HTTP ${resp.status}`);
    const meta = await resp.json();
    let rawText = "";
    if (meta.content) {
      rawText = decodeBase64Utf8(meta.content);
    } else if (meta.download_url) {
      const rawResp = await fetch(meta.download_url, { cache: "no-store" });
      if (!rawResp.ok) throw new Error(`Download ${path} failed: HTTP ${rawResp.status}`);
      rawText = await rawResp.text();
    }
    return { sha: meta.sha, size: meta.size, htmlUrl: meta.html_url, json: JSON.parse(rawText) };
  }

  async function githubPutFile({ repo, branch, token, path, contentObj, message }, retries = 1) {
    const apiBase = `https://api.github.com/repos/${repo}/contents/${path}`;
    const headers = { ...githubHeaders(token), "Content-Type": "application/json" };
    let sha;
    const getResp = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers, cache: "no-store" });
    if (getResp.ok) sha = (await getResp.json()).sha;
    const putResp = await fetch(apiBase, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message,
        content: encodeUtf8Base64(JSON.stringify(contentObj, null, 2)),
        branch,
        ...(sha ? { sha } : {}),
      }),
    });
    if ((putResp.status === 409 || putResp.status === 422) && retries > 0) {
      return await githubPutFile({ repo, branch, token, path, contentObj, message }, retries - 1);
    }
    if (!putResp.ok) {
      const errTxt = await putResp.text().catch(() => "");
      throw new Error(`Write ${path} HTTP ${putResp.status}: ${errTxt.slice(0, 120)}`);
    }
    return await putResp.json();
  }

  async function inspectGithubPublisher({ quiet = false } = {}) {
    const repo = (els.admGhRepo?.value || getGhConfig().repo || "htetofficial/nekofolio").trim();
    const branch = (els.admGhBranch?.value || getGhConfig().branch || "main").trim();
    const token = (els.admGhToken?.value || getGhConfig().token || "").trim();
    if (!els.admGhStatus) return;
    if (!quiet) els.admGhStatus.textContent = "Checking GitHub Read & Write capabilities...";

    try {
      const [repoResp, filesResp, commitsResp] = await Promise.all([
        fetch(`https://api.github.com/repos/${repo}`, { headers: githubHeaders(token), cache: "no-store" }),
        fetch(`https://api.github.com/repos/${repo}/contents/public/wiki?ref=${encodeURIComponent(branch)}`, { headers: githubHeaders(token), cache: "no-store" }),
        fetch(`https://api.github.com/repos/${repo}/commits?path=public/wiki&per_page=5`, { headers: githubHeaders(token), cache: "no-store" }),
      ]);

      const repoData = repoResp.ok ? await repoResp.json() : null;
      const canRead = repoResp.ok && filesResp.ok;
      const canWrite = Boolean(token && repoData?.permissions?.push);

      if (els.admGhReadBadge) {
        els.admGhReadBadge.textContent = canRead ? "📖 Read: Ready ✓" : "📖 Read: Unavailable";
        els.admGhReadBadge.className = canRead ? "nw-pill nw-badge-ok" : "nw-pill";
      }
      if (els.admGhWriteBadge) {
        els.admGhWriteBadge.textContent = canWrite ? "✍️ Write: Ready ✓" : token ? "⚠️ Write: Read-Only Token" : "🔒 Write: Add PAT";
        els.admGhWriteBadge.className = canWrite ? "nw-pill nw-badge-ok" : "nw-pill";
      }

      if (!quiet) {
        els.admGhStatus.textContent = canWrite
          ? `✅ Connected to ${repo} (${branch}) — Full Read & Write enabled!`
          : canRead
          ? `📖 Read-only connected to ${repo}. Add a GitHub PAT with repo Write access to publish directly.`
          : `❌ Unable to read ${repo}: HTTP ${repoResp.status}`;
      }

      if (filesResp.ok && els.admGhFilesBox) {
        const files = await filesResp.json();
        const keyNames = new Set(["live-feed.json", "live-articles.json", "contemporary-glossary.json", "wiki-seed.json"]);
        const filtered = Array.isArray(files) ? files.filter((f) => keyNames.has(f.name)) : [];
        els.admGhFilesBox.replaceChildren();
        for (const f of filtered) {
          const row = el("div", { class: "nw-gh-file-row" });
          row.appendChild(el("span", {}, `📄 ${f.name} (${(f.size / 1024).toFixed(1)} KB · ${f.sha.slice(0, 7)})`));
          const btns = el("div", { style: "display:flex;gap:0.35rem;" });
          btns.appendChild(el("button", {
            type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
            onClick: async () => {
              els.admGhStatus.textContent = `Reading ${f.name} from GitHub...`;
              try {
                const res = await githubGetJsonFile({ repo, branch, token, path: f.path });
                if (f.name === "live-articles.json" && Array.isArray(res.json.articles)) {
                  state.liveArticles = res.json.articles;
                  localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles));
                  refreshAllViews();
                } else if (f.name === "contemporary-glossary.json" && Array.isArray(res.json.entries)) {
                  state.glossaryData = res.json;
                  persistGlossaryData();
                  refreshAllViews();
                } else if (f.name === "live-feed.json") {
                  state.liveMeta = { feedVersion: res.json.feedVersion, updatedAt: res.json.updatedAt, syncedAt: new Date().toISOString() };
                  localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta));
                  refreshAllViews();
                }
                els.admGhStatus.textContent = `📥 Loaded fresh ${f.name} (SHA ${res.sha.slice(0, 7)}) from GitHub!`;
              } catch (err) {
                els.admGhStatus.textContent = `❌ ${err.message}`;
              }
            },
          }, "📥 Pull"));
          btns.appendChild(el("a", { href: f.html_url, target: "_blank", rel: "noopener noreferrer", class: "nw-btn nw-btn-ghost nw-btn-sm" }, "View ↗"));
          row.appendChild(btns);
          els.admGhFilesBox.appendChild(row);
        }
      }

      if (commitsResp.ok && els.admGhCommitsBox) {
        const commits = await commitsResp.json();
        els.admGhCommitsBox.replaceChildren();
        if (Array.isArray(commits) && commits.length) {
          els.admGhCommitsBox.appendChild(el("div", { class: "nw-toc-title", style: "margin-top:0.35rem;" }, "Recent Live Feed Commits"));
          for (const c of commits.slice(0, 3)) {
            const row = el("div", { class: "nw-gh-file-row" });
            row.appendChild(el("span", {}, `${c.sha.slice(0, 7)} · ${c.commit?.message?.split("\n")[0]?.slice(0, 58)}`));
            row.appendChild(el("a", { href: c.html_url, target: "_blank", rel: "noopener noreferrer", class: "nw-btn nw-btn-ghost nw-btn-sm" }, "Commit ↗"));
            els.admGhCommitsBox.appendChild(row);
          }
        }
      }
    } catch (err) {
      if (!quiet) els.admGhStatus.textContent = `❌ GitHub check failed: ${err.message}`;
    }
  }

  async function githubPullAllLive() {
    const repo = (els.admGhRepo?.value || getGhConfig().repo || "htetofficial/nekofolio").trim();
    const branch = (els.admGhBranch?.value || getGhConfig().branch || "main").trim();
    const token = (els.admGhToken?.value || getGhConfig().token || "").trim();
    els.admGhStatus.textContent = "📥 Reading fresh feed, articles & glossary from GitHub API...";
    try {
      const [feedRes, artRes, glossRes] = await Promise.all([
        githubGetJsonFile({ repo, branch, token, path: "public/wiki/live-feed.json" }),
        githubGetJsonFile({ repo, branch, token, path: "public/wiki/live-articles.json" }),
        githubGetJsonFile({ repo, branch, token, path: "public/wiki/contemporary-glossary.json" }),
      ]);
      if (Array.isArray(artRes.json?.articles)) {
        state.liveArticles = artRes.json.articles;
        localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles));
      }
      if (Array.isArray(glossRes.json?.entries)) {
        state.glossaryData = glossRes.json;
        persistGlossaryData();
      }
      state.liveMeta = { feedVersion: feedRes.json?.feedVersion || "pulled", updatedAt: feedRes.json?.updatedAt || new Date().toISOString(), syncedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta));
      refreshAllViews();
      els.admGhStatus.textContent = `✅ Pulled v${state.liveMeta.feedVersion}: ${state.liveArticles.length} live article(s) & ${state.glossaryData?.entries?.length || 0} glossary terms directly from GitHub!`;
      inspectGithubPublisher({ quiet: true });
    } catch (err) {
      els.admGhStatus.textContent = `❌ Pull failed: ${err.message}`;
    }
  }

  async function broadcastLiveUpdate({ postToPush = null, includeGlossary = true } = {}) {
    const base = getBackendUrl();
    const jwt = sessionStorage.getItem(SESSION_JWT_KEY) || "";
    const gloss = getGlossaryData();
    let backendSynced = false;
    if (base && jwt) {
      try {
        if (postToPush) {
          const clean = { ...postToPush };
          delete clean.isCustom;
          delete clean.isLive;
          const r = await fetch(`${base}/api/admin/articles`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
            body: JSON.stringify(clean),
          });
          if (r.ok) backendSynced = true;
        }
        if (includeGlossary && gloss && Array.isArray(gloss.entries)) {
          const rg = await fetch(`${base}/api/admin/glossary`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
            body: JSON.stringify({ entries: gloss.entries }),
          });
          if (rg.ok) backendSynced = true;
        }
      } catch (_) {}
    }

    const cfg = getGhConfig();
    if (!cfg.token) {
      if (backendSynced) showLiveToast("✅ Synced live to NekoWiki Backend!");
      else if (!base) showLiveToast("Saved locally. Add Backend URL or GitHub Token inside Security Settings to push globally.");
      return backendSynced;
    }

    const origLabel = els.adminPublishGithubBtn.textContent;
    els.adminPublishGithubBtn.textContent = "⏳ Broadcasting...";
    els.adminPublishGithubBtn.disabled = true;
    try {
      const liveArtBundle = buildLiveArticlesBundle();
      const newVer = liveArtBundle.feedVersion;
      await githubPutFile({ repo: cfg.repo, branch: cfg.branch, token: cfg.token, path: "public/wiki/live-articles.json", contentObj: liveArtBundle, message: `content(nekowiki): broadcast v${newVer}` });
      if (includeGlossary && gloss) {
        await githubPutFile({ repo: cfg.repo, branch: cfg.branch, token: cfg.token, path: "public/wiki/contemporary-glossary.json", contentObj: { ...gloss, feedVersion: newVer, totalEntries: gloss.entries.length }, message: `content(nekowiki): broadcast glossary v${newVer}` });
      }
      const [owner, repoName] = cfg.repo.split("/");
      if (els.admGhStatus) els.admGhStatus.textContent = `⏳ Writing live-articles.json, glossary & live-feed.json (v${newVer})...`;
      const feedCommit = await githubPutFile({
        repo: cfg.repo, branch: cfg.branch, token: cfg.token, path: "public/wiki/live-feed.json",
        contentObj: {
          schemaVersion: 1,
          feedVersion: newVer,
          updatedAt: new Date().toISOString(),
          announcementMy: `🌐 NekoWiki Live v${newVer} Update`,
          announcementEn: `🌐 NekoWiki Live v${newVer} synced`,
          articlesUrls: [`https://raw.githubusercontent.com/${cfg.repo}/${cfg.branch}/public/wiki/live-articles.json`, `https://${owner}.github.io/${repoName}/wiki/live-articles.json`, "./live-articles.json"],
          glossaryUrls: [`https://raw.githubusercontent.com/${cfg.repo}/${cfg.branch}/public/wiki/contemporary-glossary.json`, `https://${owner}.github.io/${repoName}/wiki/contemporary-glossary.json`, "./contemporary-glossary.json"],
        },
        message: `chore(nekowiki): bump live-feed v${newVer}`,
      });
      state.liveMeta = { feedVersion: newVer, updatedAt: new Date().toISOString(), syncedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta));
      updateLiveBanner();
      if (els.admGhStatus) {
        els.admGhStatus.textContent = `✅ Published Live v${newVer} to GitHub (${cfg.repo}@${cfg.branch})!`;
      }
      inspectGithubPublisher({ quiet: true });
      els.adminPublishGithubBtn.textContent = "✅ Broadcasted!";
      setTimeout(() => { els.adminPublishGithubBtn.textContent = origLabel; }, 2500);
      return feedCommit;
    } catch (err) {
      alert("Broadcast failed: " + err.message);
      els.adminPublishGithubBtn.textContent = origLabel;
      return false;
    } finally {
      els.adminPublishGithubBtn.disabled = false;
    }
  }

  function renderAdminGlossaryList() {
    if (!els.admGlossList) return;
    const gloss = getGlossaryData();
    if (!gloss || !Array.isArray(gloss.entries)) return;
    populateLinkTargets(els.admGlossLink, "No linked article");
    const q = normalizeMyanmarNMS(els.admGlossFilter?.value || "").trim().toLowerCase();
    const indexed = gloss.entries.map((entry, idx) => ({ entry, idx })).filter(({ entry }) => !q || (entry.en || "").toLowerCase().includes(q) || normalizeMyanmarNMS(entry.my || "").toLowerCase().includes(q) || normalizeMyanmarNMS(entry.definition || "").toLowerCase().includes(q));
    els.admGlossList.replaceChildren();
    for (const { entry, idx } of indexed.slice(0, 60)) {
      const card = el("div", { class: "nw-glossary-card" });
      card.appendChild(el("strong", {}, `${entry.en} — ${entry.my}`));
      card.appendChild(el("span", { class: "nw-pill" }, gloss.categories?.[entry.category] || entry.category));
      card.appendChild(el("p", { style: "margin:0.15rem 0;font-size:0.84rem;" }, entry.definition));
      const row = el("div", { style: "display:flex;gap:0.4rem;margin-top:0.25rem;" });
      row.appendChild(el("button", {
        type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
        onClick: () => {
          els.admGlossEditIndex.value = String(idx);
          els.admGlossEn.value = entry.en || "";
          els.admGlossMy.value = entry.my || "";
          els.admGlossCat.value = entry.category || "politicalScience";
          els.admGlossDef.value = entry.definition || "";
          els.admGlossEx.value = entry.example || "";
          els.admGlossLink.value = entry.linkedArticleId || "";
          els.admGlossEn.focus();
        },
      }, "Edit"));
      row.appendChild(el("button", {
        type: "button", class: "nw-btn nw-btn-danger nw-btn-sm",
        onClick: () => {
          if (!state.glossaryData) state.glossaryData = structuredClone(gloss);
          state.glossaryData.entries.splice(idx, 1);
          state.glossaryData.totalEntries = state.glossaryData.entries.length;
          persistGlossaryData();
          refreshAllViews();
        },
      }, "Delete"));
      card.appendChild(row);
      els.admGlossList.appendChild(card);
    }
  }

  /* Export / Import & Handoff */
  function buildMarkdownForArticle(art) {
    const lines = [`# ${art.titleMy} (${art.titleEn})`, `> Category: ${getCategoryMeta(art.category).nameEn} | ID: ${art.id}`, "", art.leadMy || "", "", art.leadEn || "", ""];
    if (art.simpleMy) lines.push(`**Simple Myanmar:** ${art.simpleMy}`, "");
    for (const s of art.sections || []) {
      lines.push(`## ${s.headingMy || s.headingEn}`);
      if (s.bodyMy) lines.push(s.bodyMy, "");
      if (s.bodyEn) lines.push(s.bodyEn, "");
    }
    if (art.citations?.length) lines.push("## Citations", ...art.citations.map((c, idx) => `${idx + 1}. ${c}`));
    return lines.join("\n");
  }

  function triggerDownload(filename, mime, content) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function exportPackJson(packId = null) {
    const all = getAllArticles();
    const subset = packId ? all.filter((a) => a.offlinePackId === packId || state.seed?.offlinePacks?.find((p) => p.id === packId)?.articleIds.includes(a.id)) : all;
    triggerDownload(`neko-wiki-${packId || "vault"}.nekowiki.json`, "application/json", JSON.stringify({ schema: "nekowiki-pack-v1", exportedAt: new Date().toISOString(), packId: packId || "full-vault", articles: subset }, null, 2));
  }

  async function sendToNekoFolio(art) {
    const md = buildMarkdownForArticle(art);
    try {
      const ch = new BroadcastChannel("neko-ecosystem-handoff");
      ch.postMessage({ type: "neko-handoff-document", source: "nekowiki", title: `${art.titleMy} (${art.titleEn})`, content: md, timestamp: Date.now() });
      ch.close();
    } catch (_) {}
    try {
      localStorage.setItem("neko-connect-handoff-v1", JSON.stringify({ source: "nekowiki", title: `${art.titleMy} (${art.titleEn})`, content: md, updatedAt: Date.now() }));
      await navigator.clipboard.writeText(md);
    } catch (_) {}
    els.sendFolioBtn.textContent = "Sent ✓";
    setTimeout(() => { els.sendFolioBtn.textContent = "✍️ NekoFolio"; }, 2200);
  }

  /* Bind Events */
  function bindEvents() {
    els.homeBtn.addEventListener("click", openPortal);
    els.navExplore.addEventListener("click", openPortal);
    els.backPortalBtn.addEventListener("click", openPortal);
    els.openGlossaryBtn.addEventListener("click", openGlossary);
    els.chipGlossaryBtn.addEventListener("click", openGlossary);
    els.openAdminBtn.addEventListener("click", () => openAdminStudio());
    els.openAdminInlineBtn.addEventListener("click", () => openAdminStudio());

    // Drawer open / close
    els.toggleSidebarBtn.addEventListener("click", () => setDrawerOpen(els.sidebar.hidden));
    els.openIndexLink.addEventListener("click", () => setDrawerOpen(true));
    els.closeSidebarBtn.addEventListener("click", () => setDrawerOpen(false));
    els.drawerBackdrop.addEventListener("click", () => setDrawerOpen(false));

    // Apps Dropdown Menu (Explicit reliable toggle + light dismiss)
    els.appsMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.ecosystemMenu.hidden;
      els.ecosystemMenu.hidden = !willOpen;
      els.appsMenuBtn.setAttribute("aria-expanded", String(willOpen));
    });
    document.addEventListener("click", (e) => {
      if (!els.ecosystemMenu.hidden && !els.ecosystemMenu.contains(e.target) && e.target !== els.appsMenuBtn) {
        els.ecosystemMenu.hidden = true;
        els.appsMenuBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!els.ecosystemMenu.hidden) { els.ecosystemMenu.hidden = true; els.appsMenuBtn.setAttribute("aria-expanded", "false"); }
        if (!els.sidebar.hidden) setDrawerOpen(false);
      }
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        els.searchInput.focus();
      }
    });

    els.toastDismissBtn.addEventListener("click", () => { els.liveToast.hidden = true; });
    els.liveSyncBtn.addEventListener("click", () => syncLiveFeed({ silent: false }));

    // Search
    els.searchForm.addEventListener("submit", (e) => { e.preventDefault(); runSearch(els.searchInput.value); });
    els.searchInput.addEventListener("input", () => runSearch(els.searchInput.value));
    els.clearSearchBtn.addEventListener("click", () => { els.searchInput.value = ""; runSearch(""); els.searchInput.focus(); });
    els.loadDictsBtn.addEventListener("click", loadOfflineDictionaries);

    document.querySelectorAll("[data-open-article]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.getAttribute("data-open-article")));
    });

    // Scroll Progress
    window.addEventListener("scroll", () => {
      if (document.body.dataset.view !== "reader" || !els.progressFill) return;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      els.progressFill.style.inlineSize = `${docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)).toFixed(1) : 0}%`;
    }, { passive: true });

    els.langMode.addEventListener("change", () => {
      state.langMode = els.langMode.value;
      try { localStorage.setItem(STORAGE_LANG_KEY, state.langMode); } catch (_) {}
      renderFeaturedAndPacks();
      if (state.activeArticleId) openArticle(state.activeArticleId, { skipTrack: true });
    });

    els.fontScaleBtn.addEventListener("click", () => {
      const order = ["sm", "md", "lg"];
      state.fontScale = order[(order.indexOf(state.fontScale) + 1) % order.length];
      document.body.dataset.fontScale = state.fontScale;
      try { localStorage.setItem(STORAGE_FONT_SCALE_KEY, state.fontScale); } catch (_) {}
      els.fontScaleBtn.textContent = `Aa (${state.fontScale.toUpperCase()})`;
    });

    els.themeToggleBtn.addEventListener("click", () => {
      const meta = document.querySelector('meta[name="color-scheme"]');
      const next = meta.content === "dark" ? "light" : meta.content === "light" ? "light dark" : "dark";
      meta.content = next;
      try {
        if (next === "light dark") localStorage.removeItem(STORAGE_THEME_KEY);
        else localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch (_) {}
    });

    document.querySelectorAll(".nw-scope-btn[data-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scope = btn.getAttribute("data-scope") || "all";
        document.querySelectorAll(".nw-scope-btn[data-scope]").forEach((b) => {
          b.classList.toggle("active", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });
        renderSidebarIndex();
      });
    });

    els.catFilter.addEventListener("change", () => {
      state.categoryFilter = els.catFilter.value;
      renderCategories();
      renderSidebarIndex();
      renderFeaturedAndPacks();
    });

    // Reader Tabs
    const tabs = [...document.querySelectorAll('.nw-reader-segmented [role="tab"]')];
    const panels = [...document.querySelectorAll('.nw-tabs-wrap [role="tabpanel"]')];
    function selectTab(tab) {
      tabs.forEach((t, idx) => {
        t.setAttribute("aria-selected", String(t === tab));
        if (panels[idx]) panels[idx].hidden = t !== tab;
      });
    }
    tabs.forEach((t) => t.addEventListener("click", () => selectTab(t)));

    els.bookmarkBtn.addEventListener("click", () => {
      if (!state.activeArticleId) return;
      if (state.bookmarks.has(state.activeArticleId)) state.bookmarks.delete(state.activeArticleId);
      else state.bookmarks.add(state.activeArticleId);
      saveBookmarks();
      openArticle(state.activeArticleId, { skipTrack: true });
    });

    els.ttsBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (!art || !("speechSynthesis" in window)) return;
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); els.ttsBtn.textContent = "🔊 Listen"; return; }
      const u = new SpeechSynthesisUtterance(state.langMode === "en" ? `${art.titleEn}. ${art.leadEn}` : `${art.titleMy}. ${art.simpleMy || art.leadMy}`);
      u.lang = state.langMode === "en" ? "en-US" : "my-MM";
      u.onend = () => { els.ttsBtn.textContent = "🔊 Listen"; };
      speechSynthesis.speak(u);
      els.ttsBtn.textContent = "⏹ Stop";
    });

    els.editBtn.addEventListener("click", () => {
      if (state.activeArticleId) openAdminStudio(state.activeArticleId);
    });

    els.deleteBtn.addEventListener("click", async () => {
      const art = getArticleById(state.activeArticleId);
      if (!art || !art.isCustom) return;
      state.customArticles = state.customArticles.filter((c) => c.id !== art.id);
      await persistCustomArticles();
      refreshAllViews();
      openPortal();
    });

    els.sendFolioBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (art) sendToNekoFolio(art);
    });

    els.exportMdBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (art) triggerDownload(`${art.id}.md`, "text/markdown", buildMarkdownForArticle(art));
    });

    // Glossary
    els.glossarySearchInput.addEventListener("input", renderGlossaryGrid);
    els.glossaryCatSelect.addEventListener("change", renderGlossaryGrid);

    // Quick Composer Modal
    els.authorNewBtn.addEventListener("click", () => { els.ecosystemMenu.hidden = true; openComposer(); });
    els.authorInlineBtn.addEventListener("click", () => openComposer());
    els.cancelComposerBtn.addEventListener("click", () => els.composerDialog.close("cancel"));
    els.compTitleEn.addEventListener("input", () => { if (!els.compOriginalId.value && !els.compSlug.matches(":focus")) els.compSlug.value = slugify(els.compTitleEn.value); });
    els.nmsFixBtn.addEventListener("click", () => {
      els.compTitleMy.value = normalizeMyanmarNMS(els.compTitleMy.value);
      els.compLeadMy.value = normalizeMyanmarNMS(els.compLeadMy.value);
      els.compSimpleMy.value = normalizeMyanmarNMS(els.compSimpleMy.value);
      els.compBodyMy.value = normalizeMyanmarNMS(els.compBodyMy.value);
    });
    els.insertWikilinkBtn.addEventListener("click", () => {
      const targetId = els.compLinkTarget.value;
      if (!targetId) return;
      const target = getArticleById(targetId);
      const token = `[[${targetId}|${target ? target.titleMy : targetId}]]`;
      const ta = els.compBodyMy;
      const st = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, st) + token + ta.value.slice(st);
    });
    els.composerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const slug = slugify(els.compSlug.value || els.compTitleEn.value || "custom") || `custom-${Date.now()}`;
      const newArt = {
        id: slug,
        titleMy: normalizeMyanmarNMS(els.compTitleMy.value.trim()),
        titleEn: els.compTitleEn.value.trim(),
        subtitleMy: "Community / Custom Entry",
        category: els.compCat.value || "social-science",
        readingMinutes: Math.max(2, Math.ceil((els.compBodyMy.value.length + els.compLeadMy.value.length) / 600)),
        difficulty: "Community",
        tags: els.compTags.value.split(",").map((t) => normalizeMyanmarNMS(t.trim())).filter(Boolean),
        leadMy: normalizeMyanmarNMS(els.compLeadMy.value.trim()),
        leadEn: els.compLeadEn.value.trim(),
        simpleMy: normalizeMyanmarNMS(els.compSimpleMy.value.trim()),
        wiktionary: { term: els.compTitleEn.value.trim(), rootLanguage: els.compWikRoot.value.trim() || "Custom", etymologyMy: normalizeMyanmarNMS(els.compWikRoot.value.trim() || els.compLeadMy.value.trim()), wordParts: [] },
        sections: parseSectionsFromMarkdown(normalizeMyanmarNMS(els.compBodyMy.value), els.compBodyEn.value),
        citations: els.compCitations.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
        isCustom: true,
        updatedAt: new Date().toISOString(),
      };
      const origId = els.compOriginalId.value;
      state.customArticles = [newArt, ...state.customArticles.filter((c) => c.id !== slug && c.id !== origId)];
      await persistCustomArticles();
      els.composerDialog.close("saved");
      refreshAllViews();
      openArticle(slug);
    });

    // Admin Auth
    els.adminDemoFillBtn.addEventListener("click", () => {
      els.adminUserInput.value = "admin";
      els.adminPassInput.value = "NekoWiki#2026";
      els.adminPinInput.value = "202608";
    });

    els.adminUnlockForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (state.loginLockedUntil > Date.now()) {
        els.adminAuthError.textContent = `Locked for ${Math.ceil((state.loginLockedUntil - Date.now()) / 1000)}s due to failed attempts.`;
        els.adminAuthError.hidden = false;
        return;
      }
      const user = els.adminUserInput.value.trim();
      const pass = els.adminPassInput.value;
      const pin = els.adminPinInput.value;
      const base = getBackendUrl();

      let ok = false;
      if (base) {
        try {
          const resp = await fetch(`${base}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: user, password: pass, passcode: pin }),
          });
          if (resp.ok) {
            const data = await resp.json();
            sessionStorage.setItem(SESSION_JWT_KEY, data.token);
            ok = true;
          }
        } catch (_) {}
      }

      if (!ok) {
        const rec = await getLocalCredRecord();
        const passDigest = await sha256Hex(`${rec.passwordSalt}:${pass}`);
        const pinDigest = await sha256Hex(`${rec.pinSalt}:${pin}`);
        if (user === rec.username && passDigest === rec.passwordHashHex && pinDigest === rec.pinHashHex) {
          ok = true;
        }
      }

      if (ok) {
        state.failedLoginCount = 0;
        state.adminUnlocked = true;
        els.adminAuthError.hidden = true;
        els.adminPassInput.value = "";
        els.adminPinInput.value = "";
        try { sessionStorage.setItem(SESSION_ADMIN_KEY, "1"); } catch (_) {}
        updateAdminAuthUi();
        if (state.pendingEditArticleId) {
          const art = getArticleById(state.pendingEditArticleId);
          if (art) loadArticleIntoAdminEditor(art);
          state.pendingEditArticleId = null;
        } else {
          switchAdminTab("analytics");
        }
      } else {
        state.failedLoginCount += 1;
        if (state.failedLoginCount >= 5) {
          state.loginLockedUntil = Date.now() + 60 * 1000;
          state.failedLoginCount = 0;
        }
        els.adminAuthError.textContent = "Invalid Username, Password, or Passcode.";
        els.adminAuthError.hidden = false;
      }
    });

    els.adminLockBtn.addEventListener("click", () => {
      state.adminUnlocked = false;
      try { sessionStorage.removeItem(SESSION_ADMIN_KEY); sessionStorage.removeItem(SESSION_JWT_KEY); } catch (_) {}
      updateAdminAuthUi();
    });

    document.querySelectorAll("[data-admin-tab]").forEach((b) => {
      b.addEventListener("click", () => switchAdminTab(b.getAttribute("data-admin-tab")));
    });

    els.refreshAnalyticsBtn.addEventListener("click", refreshAnalyticsDashboard);
    els.adminNewPostBtn.addEventListener("click", () => loadArticleIntoAdminEditor(null, { isNew: true }));
    els.adminPublishGithubBtn.addEventListener("click", () => broadcastLiveUpdate({ includeGlossary: true }));
    els.adminPostSearch.addEventListener("input", renderAdminPostsTable);
    els.adminPostFilter.addEventListener("change", renderAdminPostsTable);

    els.admTitleEn.addEventListener("input", () => {
      if (!els.admEditOriginalId.value && !els.admSlug.matches(":focus")) els.admSlug.value = slugify(els.admTitleEn.value);
      updateAdminPreview();
    });
    [els.admTitleMy, els.admSubtitleMy, els.admLeadMy, els.admLeadEn, els.admSimpleMy].forEach((i) => i?.addEventListener("input", updateAdminPreview));
    els.addInfoboxRowBtn.addEventListener("click", () => { state.admInfobox.push({ labelMy: "", labelEn: "", value: "" }); renderAdminInfoboxRows(); });
    els.addChapterBtn.addEventListener("click", () => { state.admSections.push({ headingMy: `${state.admSections.length + 1}။ ခေါင်းစဉ်ခွဲ`, headingEn: `${state.admSections.length + 1}. Section`, bodyMy: "", bodyEn: "" }); renderAdminChapters(); });
    els.addFlashcardBtn.addEventListener("click", () => { state.admFlashcards.push({ qMy: "", qEn: "", aMy: "", aEn: "" }); renderAdminFlashcards(); });
    els.admNmsFixBtn.addEventListener("click", () => {
      els.admTitleMy.value = normalizeMyanmarNMS(els.admTitleMy.value);
      els.admLeadMy.value = normalizeMyanmarNMS(els.admLeadMy.value);
      els.admSimpleMy.value = normalizeMyanmarNMS(els.admSimpleMy.value);
      state.admSections = state.admSections.map((s) => ({ ...s, headingMy: normalizeMyanmarNMS(s.headingMy || ""), bodyMy: normalizeMyanmarNMS(s.bodyMy || "") }));
      renderAdminChapters();
      updateAdminPreview();
    });
    els.admPreviewBtn.addEventListener("click", () => {
      state.admPreviewOpen = !state.admPreviewOpen;
      els.admPreviewPane.hidden = !state.admPreviewOpen;
      els.admEditorSplit.classList.toggle("split", state.admPreviewOpen);
      updateAdminPreview();
    });
    els.admExportLiveBtn.addEventListener("click", () => triggerDownload("live-articles.json", "application/json", JSON.stringify(buildLiveArticlesBundle(), null, 2)));

    els.admEditorForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const post = collectAdminEditorArticle();
      const origId = els.admEditOriginalId.value;
      state.customArticles = [post, ...state.customArticles.filter((c) => c.id !== post.id && c.id !== origId)];
      if (state.liveArticles.some((l) => l.id === post.id)) {
        state.liveArticles = state.liveArticles.map((l) => (l.id === post.id ? post : l));
        try { localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles)); } catch (_) {}
      }
      await persistCustomArticles();
      await broadcastLiveUpdate({ postToPush: post, includeGlossary: false });
      refreshAllViews();
      openArticle(post.id);
    });

    // Admin Glossary
    els.admGlossFilter.addEventListener("input", renderAdminGlossaryList);
    els.admResetTermBtn.addEventListener("click", () => { els.admGlossaryForm.reset(); els.admGlossEditIndex.value = "-1"; });
    els.admGlossaryForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const gloss = getGlossaryData();
      if (!gloss) return;
      if (!state.glossaryData) state.glossaryData = structuredClone(gloss);
      const item = {
        category: els.admGlossCat.value || "politicalScience",
        en: els.admGlossEn.value.trim(),
        my: normalizeMyanmarNMS(els.admGlossMy.value.trim()),
        definition: normalizeMyanmarNMS(els.admGlossDef.value.trim()),
        example: normalizeMyanmarNMS(els.admGlossEx.value.trim()),
        linkedArticleId: els.admGlossLink.value || undefined,
      };
      const editIdx = Number(els.admGlossEditIndex.value);
      if (editIdx >= 0 && editIdx < state.glossaryData.entries.length) state.glossaryData.entries[editIdx] = item;
      else state.glossaryData.entries.unshift(item);
      state.glossaryData.totalEntries = state.glossaryData.entries.length;
      persistGlossaryData();
      els.admGlossaryForm.reset();
      els.admGlossEditIndex.value = "-1";
      refreshAllViews();
    });
    els.admExportGlossaryBtn.addEventListener("click", () => { const g = getGlossaryData(); if (g) triggerDownload("contemporary-glossary.json", "application/json", JSON.stringify(g, null, 2)); });
    els.admPushGlossaryBtn.addEventListener("click", () => broadcastLiveUpdate({ includeGlossary: true }));

    // Backend & Security Settings
    els.admSaveBackendBtn.addEventListener("click", () => {
      const url = els.admBackendUrl.value.trim().replace(/\/+$/, "");
      try { localStorage.setItem(STORAGE_BACKEND_URL_KEY, url || "none"); } catch (_) {}
      connectLiveEventStream();
      updateLiveBanner();
      updateAdminAuthUi();
      els.admBackendStatus.textContent = url ? `Saved Backend URL: ${url}` : "Disconnected Backend URL (using Standalone Mode).";
    });
    els.admTestBackendBtn.addEventListener("click", async () => {
      const url = els.admBackendUrl.value.trim().replace(/\/+$/, "");
      if (!url) return (els.admBackendStatus.textContent = "Enter a Backend API URL first.");
      els.admBackendStatus.textContent = "Testing /api/health...";
      try {
        const res = await fetch(`${url}/api/health`);
        const json = await res.json();
        els.admBackendStatus.textContent = res.ok ? `✅ Online: ${json.service} (Feed v${json.feedVersion}, Streams: ${json.sseClients ?? 0})` : `❌ HTTP ${res.status}`;
      } catch (err) {
        els.admBackendStatus.textContent = `❌ Connection failed: ${err.message}`;
      }
    });

    els.admSaveGhBtn.addEventListener("click", () => {
      try { localStorage.setItem(STORAGE_ADMIN_GH_KEY, JSON.stringify({ repo: els.admGhRepo.value.trim() || "htetofficial/nekofolio", branch: els.admGhBranch.value.trim() || "main", token: els.admGhToken.value.trim() })); } catch (_) {}
      inspectGithubPublisher({ quiet: false });
    });
    if (els.admPullGhBtn) els.admPullGhBtn.addEventListener("click", githubPullAllLive);
    if (els.admPushGhAllBtn) els.admPushGhAllBtn.addEventListener("click", () => broadcastLiveUpdate({ includeGlossary: true }));

    els.admUpdatePinBtn.addEventListener("click", async () => {
      const curPass = els.admCurPass.value;
      const newPass = els.admNewPass.value;
      const newPin = els.admNewPin.value.trim();
      const base = getBackendUrl();
      const jwt = sessionStorage.getItem(SESSION_JWT_KEY);
      if (base && jwt) {
        const resp = await fetch(`${base}/api/admin/change-credentials`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
          body: JSON.stringify({ currentPassword: curPass, newPassword: newPass, newPasscode: newPin }),
        });
        const data = await resp.json();
        if (!resp.ok) return (els.admCredStatus.textContent = `❌ ${data.error}`);
      }
      const rec = await getLocalCredRecord();
      if ((await sha256Hex(`${rec.passwordSalt}:${curPass}`)) !== rec.passwordHashHex) {
        return (els.admCredStatus.textContent = "❌ Current password does not match.");
      }
      if (newPass.length >= 6) rec.passwordHashHex = await sha256Hex(`${rec.passwordSalt}:${newPass}`);
      if (newPin.length >= 4) rec.pinHashHex = await sha256Hex(`${rec.pinSalt}:${newPin}`);
      try { localStorage.setItem(STORAGE_CRED_HASH_KEY, JSON.stringify(rec)); } catch (_) {}
      els.admCurPass.value = "";
      els.admNewPass.value = "";
      els.admNewPin.value = "";
      els.admCredStatus.textContent = "✅ Password & Passcode updated cleanly.";
    });

    els.admExportAllBtn.addEventListener("click", () => exportPackJson(null));
    els.exportPackBtn.addEventListener("click", () => exportPackJson(null));
    els.importPackInput.addEventListener("change", async () => {
      const file = els.importPackInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        if (file.name.endsWith(".md")) {
          const title = (text.match(/^#\s+(.+)/m)?.[1] || file.name.replace(/\.md$/, "")).trim();
          const slug = slugify(title) || `md-${Date.now()}`;
          state.customArticles = [{ id: slug, titleMy: normalizeMyanmarNMS(title), titleEn: title, category: "education", leadMy: normalizeMyanmarNMS(text.slice(0, 260)), sections: parseSectionsFromMarkdown(normalizeMyanmarNMS(text), ""), isCustom: true, updatedAt: new Date().toISOString() }, ...state.customArticles.filter((a) => a.id !== slug)];
        } else {
          const parsed = JSON.parse(text);
          for (const item of Array.isArray(parsed) ? parsed : parsed.articles || []) {
            if (item?.id) state.customArticles = [{ ...item, isCustom: true, updatedAt: new Date().toISOString() }, ...state.customArticles.filter((a) => a.id !== item.id)];
          }
        }
        await persistCustomArticles();
        refreshAllViews();
      } catch (err) {
        alert("Import failed: " + err.message);
      } finally {
        els.importPackInput.value = "";
      }
    });
  }

  async function init() {
    loadBookmarks();
    try {
      const savedLang = localStorage.getItem(STORAGE_LANG_KEY);
      if (savedLang) { state.langMode = savedLang; els.langMode.value = savedLang; }
      const savedScale = localStorage.getItem(STORAGE_FONT_SCALE_KEY);
      if (savedScale && ["sm", "md", "lg"].includes(savedScale)) { state.fontScale = savedScale; document.body.dataset.fontScale = savedScale; }
      if (sessionStorage.getItem(SESSION_ADMIN_KEY) === "1") state.adminUnlocked = true;
    } catch (_) {}

    await loadPersistedCustomArticles();
    loadPersistedLiveCache();
    state.seed = await fetch("./wiki-seed.json").then((r) => r.json());

    refreshAllViews();
    bindEvents();

    const hashId = window.location.hash.replace(/^#/, "").trim();
    if (hashId === "glossary") openGlossary();
    else if (hashId === "admin") openAdminStudio();
    else if (hashId && getArticleById(hashId)) openArticle(hashId);
    else { setView("portal"); recordAnalyticsHit("portal"); }

    connectLiveEventStream();
    syncLiveFeed({ silent: true });
    window.addEventListener("online", () => syncLiveFeed({ silent: true }));
    setInterval(() => syncLiveFeed({ silent: true }), 20000);
    setInterval(() => recordAnalyticsHit(state.activeArticleId ? `article:${state.activeArticleId}` : "portal", true), 120000);
  }

  init().catch((err) => console.error("NekoWiki init failed:", err));
})();
