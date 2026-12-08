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
  const STORAGE_ADMIN_PIN_KEY = "nekowiki-admin-pin-v1";
  const STORAGE_ADMIN_GH_KEY = "nekowiki-admin-gh-config-v1";
  const SESSION_ADMIN_KEY = "nekowiki-admin-unlocked-v1";
  const IDB_NAME = "NekoWikiVaultDB";
  const IDB_STORE = "custom_articles";
  const DEFAULT_ADMIN_PIN = "neko2026";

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
    adminTab: "posts",
    pendingEditArticleId: null,
    admInfobox: [],
    admSections: [],
    admFlashcards: [],
    admPreviewOpen: false,
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    live: $("wiki-live"),
    toggleSidebarBtn: $("btn-toggle-sidebar"),
    closeSidebarBtn: $("btn-close-sidebar"),
    homeBtn: $("btn-home"),
    headerSearchForm: $("header-search-form"),
    headerSearchInput: $("header-search-input"),
    liveSyncBtn: $("btn-live-sync"),
    liveSyncLabel: $("live-sync-label"),
    liveFeedText: $("live-feed-text"),
    openGlossaryBtn: $("btn-open-glossary"),
    chipGlossaryBtn: $("btn-chip-glossary"),
    openAdminBtn: $("btn-open-admin"),
    openAdminInlineBtn: $("btn-open-admin-inline"),
    authorNewBtn: $("btn-author-new"),
    authorInlineBtn: $("btn-open-composer-inline"),
    langMode: $("lang-mode"),
    appsMenuBtn: $("btn-apps-menu"),
    ecosystemMenu: $("ecosystem-menu"),
    themeToggleBtn: $("btn-theme-toggle"),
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
    glossaryBackBtn: $("btn-glossary-back"),
    glossaryCountBadge: $("glossary-count-badge"),
    glossarySearchInput: $("glossary-search-input"),
    glossaryCatSelect: $("glossary-cat-select"),
    glossaryEntriesGrid: $("glossary-entries-grid"),
    glossaryFurtherReading: $("glossary-further-reading"),
    exportPackBtn: $("btn-export-pack"),
    importPackInput: $("input-import-pack"),
    // Quick Composer Modal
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
    // Admin CMS Elements
    adminBackBtn: $("btn-admin-back"),
    adminStatusBadge: $("admin-status-badge"),
    adminLockBtn: $("btn-admin-lock"),
    adminAuthGate: $("admin-auth-gate"),
    adminUnlockForm: $("admin-unlock-form"),
    adminPinInput: $("admin-pin-input"),
    adminDemoFillBtn: $("btn-admin-demo-fill"),
    adminAuthError: $("admin-auth-error"),
    adminWorkspace: $("admin-workspace"),
    adminNewPostBtn: $("btn-admin-new-post"),
    adminPublishGithubBtn: $("btn-admin-publish-github"),
    adminStatsBar: $("admin-stats-bar"),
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
    admGhRepo: $("adm-gh-repo"),
    admGhBranch: $("adm-gh-branch"),
    admGhToken: $("adm-gh-token"),
    admSaveGhBtn: $("btn-adm-save-gh"),
    admTestGhBtn: $("btn-adm-test-gh"),
    admGhStatus: $("adm-gh-status"),
    admNewPin: $("adm-new-pin"),
    admUpdatePinBtn: $("btn-adm-update-pin"),
    admExportAllBtn: $("btn-adm-export-all"),
  };

  function announce(msg) {
    if (els.live) els.live.textContent = msg;
  }

  function setView(viewName) {
    document.body.dataset.view = viewName;
    document.body.classList.remove("sidebar-open");
    if (els.toggleSidebarBtn) els.toggleSidebarBtn.setAttribute("aria-expanded", "false");
    els.portalView.hidden = viewName !== "portal";
    els.readerView.hidden = viewName !== "reader";
    if (els.glossaryView) els.glossaryView.hidden = viewName !== "glossary";
    if (els.adminView) els.adminView.hidden = viewName !== "admin";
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
      for (const art of state.customArticles) {
        store.put(art);
      }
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
    for (const a of state.seed?.articles || []) {
      map.set(a.id, { ...a, isCustom: false, isLive: false });
    }
    for (const l of state.liveArticles || []) {
      if (l && l.id) map.set(l.id, { ...l, isCustom: false, isLive: true });
    }
    for (const c of state.customArticles) {
      map.set(c.id, { ...c, isCustom: true, isLive: false });
    }
    return [...map.values()];
  }

  function getGlossaryData() {
    return state.glossaryData || state.seed?.contemporaryGlossary || null;
  }

  function persistGlossaryData() {
    if (!state.glossaryData) return;
    try {
      localStorage.setItem(STORAGE_LIVE_GLOSSARY_KEY, JSON.stringify(state.glossaryData));
    } catch (_) {}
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
      if (rawMeta) {
        state.liveMeta = JSON.parse(rawMeta);
      }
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
    if (state.liveMeta?.feedVersion) {
      els.liveFeedText.textContent = `Live Feed v${state.liveMeta.feedVersion} · ${totalArticles} Articles · ${glossCount} Glossary Terms`;
    } else {
      els.liveFeedText.textContent = `Online Auto-Update + Offline Vault · ${totalArticles} Articles · ${glossCount} Glossary Terms`;
    }
  }

  async function syncLiveFeed({ silent = false } = {}) {
    if (state.syncInProgress) return false;
    state.syncInProgress = true;
    if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Syncing...";
    if (els.liveSyncBtn) els.liveSyncBtn.disabled = true;

    try {
      const feed = await fetchJsonWithFallback(LIVE_FEED_URLS);
      if (!feed) {
        if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Offline";
        if (!silent) announce("Unable to reach live feed; using cached offline vault.");
        return false;
      }

      const [articlesResp, glossaryResp] = await Promise.all([
        Array.isArray(feed.articlesUrls) ? fetchJsonWithFallback(feed.articlesUrls) : null,
        Array.isArray(feed.glossaryUrls) ? fetchJsonWithFallback(feed.glossaryUrls) : null,
      ]);

      if (articlesResp && Array.isArray(articlesResp.articles)) {
        state.liveArticles = articlesResp.articles;
        try {
          localStorage.setItem(STORAGE_LIVE_ARTICLES_KEY, JSON.stringify(state.liveArticles));
        } catch (_) {}
      }
      if (glossaryResp && Array.isArray(glossaryResp.entries)) {
        state.glossaryData = glossaryResp;
        persistGlossaryData();
      }

      state.liveMeta = {
        feedVersion: feed.feedVersion || "live",
        updatedAt: feed.updatedAt || new Date().toISOString(),
        syncedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta));
      } catch (_) {}

      refreshAllViews();
      if (els.liveSyncLabel) els.liveSyncLabel.textContent = "Synced ✓";
      announce(feed.announcementEn || `NekoWiki synced live feed ${state.liveMeta.feedVersion}`);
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
    if (els.glossaryView && !els.glossaryView.hidden) {
      renderGlossaryGrid();
    }
    if (state.activeArticleId && els.readerView && !els.readerView.hidden) {
      openArticle(state.activeArticleId);
    }
    if (state.adminUnlocked && els.adminView && !els.adminView.hidden) {
      renderAdminStats();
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
      while ((m = re.exec(chunk)) !== null) {
        slugs.add(m[1].toLowerCase());
      }
    }
    slugs.delete(article.id);
    return [...slugs];
  }

  function computeBacklinks(targetId) {
    const incoming = [];
    for (const art of getAllArticles()) {
      if (art.id === targetId) continue;
      const out = extractWikiLinkSlugs(art);
      if (out.includes(targetId)) incoming.push(art);
    }
    return incoming;
  }

  /* Safe Rich Paragraph Renderer supporting [[slug|Label]] */
  function renderLinkedText(container, text) {
    const normalized = String(text || "");
    const re = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/gi;
    let last = 0;
    let m;
    while ((m = re.exec(normalized)) !== null) {
      if (m.index > last) {
        container.appendChild(document.createTextNode(normalized.slice(last, m.index)));
      }
      const slug = m[1].toLowerCase();
      const target = getArticleById(slug);
      const label = m[2] || (target ? target.titleMy : slug);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = target ? "nw-wikilink" : "nw-wikilink nw-wikilink-missing";
      btn.textContent = target ? label : `${label} (+ Create)`;
      btn.addEventListener("click", () => {
        if (target) {
          openArticle(slug);
        } else {
          openComposer({ prefillSlug: slug, prefillTitleEn: label });
        }
      });
      container.appendChild(btn);
      last = m.index + m[0].length;
    }
    if (last < normalized.length) {
      container.appendChild(document.createTextNode(normalized.slice(last)));
    }
  }

  function el(tag, attrs = {}, text = "") {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v !== undefined && v !== null) {
        node.setAttribute(k, v);
      }
    }
    if (text) node.textContent = text;
    return node;
  }

  /* Rendering Portal & Sidebar */
  function renderCategories() {
    els.catGrid.replaceChildren();
    els.catFilter.replaceChildren(el("option", { value: "all" }, "🌐 All 8 Categories"));
    els.compCat.replaceChildren();
    if (els.admCategory) els.admCategory.replaceChildren();

    const articles = getAllArticles();
    for (const cat of state.seed?.categories || []) {
      const count = articles.filter((a) => a.category === cat.id).length;

      els.catFilter.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} (${count})`));
      els.compCat.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} — ${cat.nameEn}`));
      if (els.admCategory) {
        els.admCategory.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} — ${cat.nameEn}`));
      }

      const card = el("button", { type: "button", class: "nw-cat-card" });
      card.appendChild(el("span", { class: "nw-cat-icon", "aria-hidden": "true" }, cat.icon));
      const meta = el("div", { class: "nw-cat-meta" });
      meta.appendChild(el("strong", {}, cat.nameMy));
      meta.appendChild(el("span", {}, `${cat.nameEn} · ${count} articles`));
      card.appendChild(meta);
      card.addEventListener("click", () => {
        state.categoryFilter = cat.id;
        els.catFilter.value = cat.id;
        renderSidebarIndex();
        const first = articles.find((a) => a.category === cat.id);
        if (first) openArticle(first.id);
      });
      els.catGrid.appendChild(card);
    }
    els.catFilter.value = state.categoryFilter;
  }

  function getFilteredSidebarArticles() {
    let list = getAllArticles();
    if (state.scope === "custom") {
      list = list.filter((a) => a.isCustom);
    } else if (state.scope === "bookmarks") {
      list = list.filter((a) => state.bookmarks.has(a.id));
    }
    if (state.categoryFilter !== "all") {
      list = list.filter((a) => a.category === state.categoryFilter);
    }
    return list;
  }

  function renderSidebarIndex() {
    const all = getAllArticles();
    els.totalCount.textContent = String(all.length);
    const filtered = getFilteredSidebarArticles();
    els.indexList.replaceChildren();

    if (filtered.length === 0) {
      els.indexList.appendChild(
        el("li", { class: "nw-muted", style: "padding:0.75rem;font-size:0.84rem;" }, "ဆောင်းပါး မရှိသေးပါ။")
      );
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
    const list = getAllArticles()
      .sort((a, b) => Number(b.isCustom) - Number(a.isCustom) || Number(b.isLive) - Number(a.isLive))
      .slice(0, 9);

    for (const art of list) {
      const cat = getCategoryMeta(art.category);
      const card = el("div", { class: "nw-article-card" });
      const meta = el("div", { style: "display:flex;justify-content:space-between;gap:0.4rem;flex-wrap:wrap;" });
      meta.appendChild(el("span", { class: "nw-pill" }, `${cat.icon} ${cat.nameEn}`));
      if (art.isCustom) meta.appendChild(el("span", { class: "nw-pill nw-pill-custom" }, "✍️ Admin / Custom"));
      else if (art.isLive) meta.appendChild(el("span", { class: "nw-pill nw-pill-custom" }, "🌐 Live Essay"));
      card.appendChild(meta);
      card.appendChild(el("h3", {}, `${art.titleMy} (${art.titleEn})`));
      card.appendChild(el("p", {}, state.langMode === "en" ? art.leadEn || art.leadMy : art.leadMy));
      const footer = el("div", { class: "nw-card-actions" });
      footer.appendChild(el("small", { class: "nw-muted" }, `⏱ ${art.readingMinutes || 4} min`));
      const btn = el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm" }, "ဖတ်ရှုမည် →");
      btn.addEventListener("click", () => openArticle(art.id));
      footer.appendChild(btn);
      card.appendChild(footer);
      els.featuredGrid.appendChild(card);
    }

    els.packsGrid.replaceChildren();
    for (const pack of state.seed?.offlinePacks || []) {
      const card = el("div", { class: "nw-pack-card" });
      card.appendChild(el("span", { class: "nw-pill" }, pack.sizeLabel));
      card.appendChild(el("strong", {}, pack.titleMy));
      card.appendChild(el("small", { class: "nw-muted" }, pack.titleEn));
      card.appendChild(el("p", { class: "nw-muted", style: "margin:0.2rem 0 0.5rem;" }, pack.descMy));
      const dl = el(
        "button",
        { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm" },
        `⬇ Download Pack (${pack.articleIds.length} Articles)`
      );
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

  /* Unified Search & Glossary/Dictionary Lookup */
  function runSearch(rawQuery) {
    const q = normalizeMyanmarNMS(rawQuery).trim();
    state.searchQuery = q;
    if (els.searchInput && els.searchInput.value !== rawQuery) els.searchInput.value = rawQuery;
    if (els.headerSearchInput && els.headerSearchInput.value !== rawQuery) els.headerSearchInput.value = rawQuery;
    if (els.clearSearchBtn) els.clearSearchBtn.hidden = !q;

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
        if (normalizeMyanmarNMS(String(val)).toLowerCase().includes(qLower)) {
          score += weight;
        }
      }
      if (score > 0) matches.push({ art, score });
    }
    matches.sort((a, b) => b.score - a.score);

    els.resultsSection.hidden = false;
    els.resultsList.replaceChildren();
    if (matches.length === 0) {
      const empty = el("div", { class: "nw-muted" });
      empty.textContent = `'${q}' နှင့် ကိုက်ညီသော ဆောင်းပါး မတွေ့သေးပါ — `;
      const createBtn = el("button", { type: "button", class: "nw-btn nw-btn-primary nw-btn-sm" }, `+ Create "${q}" Article`);
      createBtn.addEventListener("click", () => openComposer({ prefillTitleMy: q, prefillTitleEn: q, prefillSlug: slugify(q) || `topic-${Date.now()}` }));
      empty.appendChild(createBtn);
      els.resultsList.appendChild(empty);
    } else {
      for (const { art } of matches.slice(0, 12)) {
        const cat = getCategoryMeta(art.category);
        const card = el("button", { type: "button", class: "nw-result-card", role: "listitem" });
        card.appendChild(el("span", { class: "nw-pill" }, `${cat.icon} ${cat.nameMy}`));
        card.appendChild(el("strong", {}, `${art.titleMy} — ${art.titleEn}`));
        card.appendChild(el("small", { class: "nw-muted" }, (art.leadMy || art.leadEn || "").slice(0, 110) + "..."));
        card.addEventListener("click", () => {
          openArticle(art.id);
          els.resultsSection.hidden = true;
        });
        els.resultsList.appendChild(card);
      }
    }

    const dictMatches = [];
    const gloss = getGlossaryData();
    if (gloss && Array.isArray(gloss.entries)) {
      for (const g of gloss.entries) {
        const myNorm = normalizeMyanmarNMS(g.my || "").toLowerCase();
        const defNorm = normalizeMyanmarNMS(g.definition || "").toLowerCase();
        if (
          (g.en || "").toLowerCase().includes(qLower) ||
          myNorm.includes(qLower) ||
          defNorm.includes(qLower)
        ) {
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
          el(
            "button",
            {
              type: "button",
              class: "nw-btn nw-btn-outline nw-btn-sm",
              style: "margin-left:0.45rem;",
              onClick: () => {
                openArticle(d.linkedArticleId);
                els.resultsSection.hidden = true;
              },
            },
            "📖 Open Article"
          )
        );
      }
      div.appendChild(el("div", {}, d.def));
      els.dictResultsList.appendChild(div);
    }
    announce(`Found ${matches.length} articles and ${dictMatches.length} glossary/dictionary entries matching ${q}`);
  }

  async function fetchGunzipText(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    if ("DecompressionStream" in window && resp.body) {
      const ds = new DecompressionStream("gzip");
      const decompressedStream = resp.body.pipeThrough(ds);
      return await new Response(decompressedStream).text();
    }
    throw new Error("DecompressionStream unsupported");
  }

  async function loadOfflineDictionaries() {
    if (state.dictsLoaded) return;
    els.loadDictsBtn.textContent = "⏳ Loading EN↔MY & Pāḷi...";
    els.loadDictsBtn.disabled = true;
    try {
      const [ornagaiText, paliText] = await Promise.all([
        fetchGunzipText("../offline-data/ornagai-en-my.tsv.gz").catch(() => ""),
        fetchGunzipText("../offline-data/dictionaries/pali-words.json.gz").catch(() => ""),
      ]);
      const dictList = [];
      if (ornagaiText) {
        for (const line of ornagaiText.split(/\r?\n/)) {
          if (!line) continue;
          const parts = line.split("\t");
          if (parts.length >= 2) {
            dictList.push({ word: parts[0], def: parts.slice(1).join(" · "), source: "Ornagai EN→MY" });
          }
        }
      }
      const paliList = [];
      if (paliText) {
        const parsed = JSON.parse(paliText);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === "string") {
              paliList.push({ word: item, def: "Tipiṭaka Pāḷi canonical lexicon entry", source: "Pāḷi Canon" });
            } else if (item && item.word) {
              paliList.push({ word: item.word, def: item.meaning || item.def || "Pāḷi entry", source: "Pāḷi Canon" });
            }
          }
        } else if (parsed && typeof parsed === "object") {
          for (const [k, v] of Object.entries(parsed)) {
            paliList.push({ word: k, def: typeof v === "string" ? v : JSON.stringify(v), source: "Pāḷi Canon" });
          }
        }
      }
      state.dictEntries = dictList;
      state.paliEntries = paliList;
      state.dictsLoaded = true;
      els.loadDictsBtn.textContent = `✅ Loaded ${(dictList.length + paliList.length).toLocaleString()} Dictionary Entries`;
      if (state.searchQuery) runSearch(state.searchQuery);
    } catch (_) {
      els.loadDictsBtn.textContent = "⚠️ Offline Pack Unavailable Here";
      els.loadDictsBtn.disabled = false;
    }
  }

  /* Views: Portal / Glossary / Reader / Admin */
  function openPortal() {
    state.activeArticleId = null;
    setView("portal");
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    renderSidebarIndex();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hydrateGlossaryControls() {
    const gloss = getGlossaryData();
    if (!gloss || !els.glossaryCatSelect) return;
    const prev = els.glossaryCatSelect.value || "all";
    els.glossaryCatSelect.replaceChildren(
      el("option", { value: "all" }, `All Categories (${gloss.entries?.length || 0} Terms)`)
    );
    const counts = {};
    for (const e of gloss.entries || []) {
      counts[e.category] = (counts[e.category] || 0) + 1;
    }
    if (els.admGlossCat) els.admGlossCat.replaceChildren();
    for (const [key, label] of Object.entries(gloss.categories || {})) {
      els.glossaryCatSelect.appendChild(
        el("option", { value: key }, `${label} (${counts[key] || 0})`)
      );
      if (els.admGlossCat) {
        els.admGlossCat.appendChild(el("option", { value: key }, label));
      }
    }
    if ([...els.glossaryCatSelect.options].some((o) => o.value === prev)) {
      els.glossaryCatSelect.value = prev;
    }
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
    if (els.glossaryCountBadge) {
      els.glossaryCountBadge.textContent = `${filtered.length} / ${gloss.entries?.length || 0} Terms`;
    }
    els.glossaryEntriesGrid.replaceChildren();
    if (!filtered.length) {
      els.glossaryEntriesGrid.appendChild(
        el("p", { class: "nw-muted" }, "ကိုက်ညီသော ဝေါဟာရ မတွေ့ရှိပါ။ အခြားစာလုံးဖြင့် ရှာကြည့်ပါ။")
      );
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
        card.appendChild(el("p", { style: "margin:0.15rem 0 0;font-size:0.9rem;line-height:1.55;" }, entry.definition));
        if (entry.example) {
          card.appendChild(el("div", { class: "nw-glossary-example" }, `💬 ဥပမာ: ${entry.example}`));
        }
        const actions = el("div", { style: "display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:0.35rem;" });
        actions.appendChild(
          el(
            "button",
            {
              type: "button",
              class: "nw-btn nw-btn-outline nw-btn-sm",
              onClick: () => {
                if ("speechSynthesis" in window) {
                  speechSynthesis.cancel();
                  const u = new SpeechSynthesisUtterance(entry.en);
                  u.lang = "en-US";
                  speechSynthesis.speak(u);
                }
              },
            },
            "🔊 EN"
          )
        );
        if (entry.linkedArticleId && getArticleById(entry.linkedArticleId)) {
          actions.appendChild(
            el(
              "button",
              {
                type: "button",
                class: "nw-btn nw-btn-outline nw-btn-sm",
                onClick: () => openArticle(entry.linkedArticleId),
              },
              "📖 ဆောင်းပါးဖတ်ရန် →"
            )
          );
        }
        card.appendChild(actions);
        els.glossaryEntriesGrid.appendChild(card);
      }
    };
    appendCards(filtered.slice(0, maxRender));
    if (filtered.length > maxRender) {
      els.glossaryEntriesGrid.appendChild(
        el(
          "button",
          {
            type: "button",
            class: "nw-btn nw-btn-primary",
            onClick: () => {
              els.glossaryEntriesGrid.replaceChildren();
              appendCards(filtered);
            },
          },
          `Show all ${filtered.length} terms`
        )
      );
    }
  }

  function openGlossary() {
    state.activeArticleId = null;
    setView("glossary");
    hydrateGlossaryControls();
    renderGlossaryGrid();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.location.hash !== "#glossary") {
      history.replaceState(null, "", "#glossary");
    }
    announce("Opened Contemporary English-Myanmar Academic Glossary");
  }

  function openArticle(id) {
    const art = getArticleById(id);
    if (!art) return;
    state.activeArticleId = id;
    setView("reader");

    const cat = getCategoryMeta(art.category);
    els.articleBreadcrumb.textContent = `${cat.icon} ${cat.nameMy} (${cat.nameEn}) · ${art.difficulty || "General"}`;

    els.articleBadges.replaceChildren();
    els.articleBadges.appendChild(el("span", { class: "nw-pill" }, `⏱ ${art.readingMinutes || 4} min`));
    els.articleBadges.appendChild(
      el(
        "span",
        { class: art.isCustom || art.isLive ? "nw-pill nw-pill-custom" : "nw-pill" },
        art.isCustom ? "✍️ Admin / Custom" : art.isLive ? "🌐 Live Synced" : "📚 Curated Core"
      )
    );

    els.articleTitle.textContent =
      state.langMode === "en" ? art.titleEn : `${art.titleMy} — ${art.titleEn}`;
    els.articleSubtitle.textContent =
      state.langMode === "en"
        ? art.subtitleEn || ""
        : `${art.subtitleMy || ""}${art.subtitleEn ? " · " + art.subtitleEn : ""}`;

    const isBookmarked = state.bookmarks.has(art.id);
    els.bookmarkBtn.setAttribute("aria-pressed", String(isBookmarked));
    els.bookmarkBtn.textContent = isBookmarked ? "⭐ Saved" : "☆ Save";
    els.deleteBtn.hidden = !art.isCustom;

    renderArticleTabsContent(art);
    renderSidebarIndex();

    if (window.location.hash !== `#${id}`) {
      history.replaceState(null, "", `#${id}`);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    announce(`Opened article ${art.titleMy} ${art.titleEn}`);
  }

  function renderArticleProseInto(container, tocListEl, tocRailEl, bodyGridEl, art) {
    const mode = state.langMode;
    container.replaceChildren();
    if (tocListEl) tocListEl.replaceChildren();

    // Right-Floated Infobox (Classic Wikipedia layout)
    if (Array.isArray(art.infobox) && art.infobox.length > 0) {
      const tbl = el("table", { class: "nw-infobox", "aria-label": "Article Quick Facts" });
      const thead = el("thead");
      const thr = el("tr");
      thr.appendChild(el("th", { colspan: "2" }, `${art.titleMy} (${art.titleEn})`));
      thead.appendChild(thr);
      tbl.appendChild(thead);
      const tbody = el("tbody");
      for (const row of art.infobox) {
        const tr = el("tr");
        const label =
          mode === "en"
            ? row.labelEn || row.labelMy
            : `${row.labelMy || ""}${row.labelEn && mode === "bilingual" ? ` (${row.labelEn})` : ""}`;
        tr.appendChild(el("th", { scope: "row" }, label));
        tr.appendChild(el("td", {}, row.value || ""));
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody);
      container.appendChild(tbl);
    }

    if (mode === "simple" && art.simpleMy) {
      const box = el("div", { class: "nw-callout nw-callout-simple" });
      box.appendChild(el("strong", {}, "💡 Simple Myanmar Mode (အလွယ်ကူဆုံး ရှင်းလင်းချက်)"));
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
        box.appendChild(el("strong", {}, "💡 Simple Myanmar (အတိုချုပ် နားလည်ရန်)"));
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
      const heading =
        mode === "en"
          ? sec.headingEn || sec.headingMy
          : mode === "my" || mode === "simple"
          ? sec.headingMy || sec.headingEn
          : `${sec.headingMy || ""}${sec.headingEn ? " · " + sec.headingEn : ""}`;
      block.appendChild(el("h2", {}, heading));

      if (hasToc) {
        const li = el("li");
        const a = el("a", { href: `#${secId}` }, sec.headingMy || sec.headingEn);
        a.addEventListener("click", (e) => {
          e.preventDefault();
          block.scrollIntoView({ behavior: "smooth", block: "start" });
        });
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
      citBox.appendChild(el("h2", {}, "📚 Citations & Further Reading"));
      const ol = el("ol", { style: "margin:0.4rem 0 0;padding-inline-start:1.25rem;" });
      for (const c of art.citations) {
        ol.appendChild(el("li", { style: "font-size:0.86rem;" }, c));
      }
      citBox.appendChild(ol);
      container.appendChild(citBox);
    }
  }

  function renderArticleTabsContent(art) {
    // 1. Encyclopedia Tab + Floating TOC + Right-Floated Infobox
    renderArticleProseInto(els.wikiBodyContent, els.tocList, els.tocRail, els.readerBodyGrid, art);

    // 2. Wiktionary Tab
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
    wBox.appendChild(el("strong", {}, `🔤 ${wik.term} ${wik.ipa ? "(" + wik.ipa + ")" : ""}`));
    wBox.appendChild(el("div", { class: "nw-muted" }, `${wik.posMy || ""} · ${wik.posEn || ""} · Root: ${wik.rootLanguage || ""}`));
    if (wik.etymologyMy) wBox.appendChild(el("p", { style: "margin:0.5rem 0 0.25rem;" }, wik.etymologyMy));
    if (wik.etymologyEn) wBox.appendChild(el("p", { class: "nw-muted", style: "margin:0;" }, wik.etymologyEn));
    els.wiktionaryContent.appendChild(wBox);

    if (wik.wordParts && wik.wordParts.length > 0) {
      const table = el("table", { class: "nw-table" });
      const thead = el("thead");
      const thr = el("tr");
      thr.appendChild(el("th", { scope: "col" }, "Root / Morpheme"));
      thr.appendChild(el("th", { scope: "col" }, "မြန်မာအဓိပ္ပာယ်"));
      thr.appendChild(el("th", { scope: "col" }, "English Meaning"));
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
    if (wik.synonymsMy) {
      els.wiktionaryContent.appendChild(el("p", {}, `မြန်မာ ဝေါဟာရတူ (Synonyms): ${wik.synonymsMy}`));
    }

    // 3. Local AI & Flashcards Tab
    els.aiContent.replaceChildren();
    const aiCard = el("div", { class: "nw-callout nw-callout-simple" });
    aiCard.appendChild(el("strong", {}, "🧠 Local AI Grounded Summary"));
    aiCard.appendChild(
      el("p", { style: "margin:0.45rem 0 0;" }, art.simpleMy || art.leadMy || art.leadEn || "Extractive study digest generated offline.")
    );
    const citationCopy = el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", style: "margin-top:0.55rem;" }, "📋 Copy Citation");
    citationCopy.addEventListener("click", async () => {
      const citText = `NekoWiki Contributors. "${art.titleEn} (${art.titleMy})". NekoWiki Knowledge Library (${getCategoryMeta(art.category).nameEn}), NMS-1.0.`;
      try {
        await navigator.clipboard.writeText(citText);
        citationCopy.textContent = "✅ Citation Copied!";
        setTimeout(() => { citationCopy.textContent = "📋 Copy Citation"; }, 1800);
      } catch (_) {}
    });
    aiCard.appendChild(citationCopy);
    els.aiContent.appendChild(aiCard);

    els.aiContent.appendChild(el("h3", { style: "margin:0.35rem 0;" }, "🎴 Study Flashcards (NekoLearn Prep)"));
    const cards = art.flashcards && art.flashcards.length > 0 ? art.flashcards : [
      {
        qMy: `'${art.titleMy}' ၏ အဓိက အဓိပ္ပာယ်ကို အတိုချုပ် ရှင်းပြပါ။`,
        qEn: `Summarize '${art.titleEn}' in one sentence.`,
        aMy: art.simpleMy || art.leadMy,
        aEn: art.leadEn || art.leadMy,
      },
    ];
    for (const fc of cards) {
      const det = el("details", { class: "nw-flashcard" });
      det.appendChild(el("summary", {}, `${fc.qMy} / ${fc.qEn}`));
      det.appendChild(el("p", { style: "margin:0.55rem 0 0.2rem;" }, fc.aMy));
      if (fc.aEn) det.appendChild(el("p", { class: "nw-muted", style: "margin:0;" }, fc.aEn));
      els.aiContent.appendChild(det);
    }

    // 4. Wiki-Links & Backlinks Tab
    els.linksContent.replaceChildren();
    const outSlugs = extractWikiLinkSlugs(art);
    const inArticles = computeBacklinks(art.id);

    els.linksContent.appendChild(el("h3", { style: "margin:0;" }, `➡️ Outgoing [[Wiki-Links]] (${outSlugs.length})`));
    const outWrap = el("div", { class: "nw-quick-pills", style: "justify-content:flex-start;" });
    if (outSlugs.length === 0) {
      outWrap.appendChild(el("span", { class: "nw-muted" }, "No outgoing [[links]] yet."));
    } else {
      for (const s of outSlugs) {
        const target = getArticleById(s);
        const btn = el("button", { type: "button", class: "nw-chip" }, target ? `📖 ${target.titleMy} (${target.titleEn})` : `+ Create [[${s}]]`);
        btn.addEventListener("click", () => (target ? openArticle(s) : openComposer({ prefillSlug: s, prefillTitleEn: s })));
        outWrap.appendChild(btn);
      }
    }
    els.linksContent.appendChild(outWrap);

    els.linksContent.appendChild(el("h3", { style: "margin:0.75rem 0 0;" }, `⬅️ Automatic Incoming Backlinks (${inArticles.length})`));
    const inWrap = el("div", { class: "nw-quick-pills", style: "justify-content:flex-start;" });
    if (inArticles.length === 0) {
      inWrap.appendChild(el("span", { class: "nw-muted" }, "Other articles linking here will appear automatically."));
    } else {
      for (const src of inArticles) {
        const btn = el("button", { type: "button", class: "nw-chip" }, `🔗 ${src.titleMy} (${src.titleEn})`);
        btn.addEventListener("click", () => openArticle(src.id));
        inWrap.appendChild(btn);
      }
    }
    els.linksContent.appendChild(inWrap);
  }

  /* Quick Composer Dialog */
  function populateLinkTargets(selectEl, defaultLabel = "Select [[Article Link]]...") {
    if (!selectEl) return;
    selectEl.replaceChildren(el("option", { value: "" }, defaultLabel));
    for (const a of getAllArticles()) {
      selectEl.appendChild(el("option", { value: a.id }, `${a.titleMy} (${a.id})`));
    }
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
      sections.push({
        headingMy: mb.heading || "၁။ အသေးစိတ် ရှင်းလင်းချက်",
        headingEn: eb.heading || "1. Overview",
        bodyMy: mb.body,
        bodyEn: eb.body,
      });
    }
    return sections;
  }

  /* =========================================================
     ADMIN CMS STUDIO LOGIC
     ========================================================= */
  function getAdminPin() {
    try {
      return localStorage.getItem(STORAGE_ADMIN_PIN_KEY) || DEFAULT_ADMIN_PIN;
    } catch (_) {
      return DEFAULT_ADMIN_PIN;
    }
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
        switchAdminTab(state.adminTab || "posts");
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    announce("Opened NekoWiki Admin CMS Studio");
  }

  function updateAdminAuthUi() {
    els.adminAuthGate.hidden = state.adminUnlocked;
    els.adminWorkspace.hidden = !state.adminUnlocked;
    els.adminLockBtn.hidden = !state.adminUnlocked;
    els.adminStatusBadge.textContent = state.adminUnlocked ? "🔓 Admin Active" : "🔒 Locked";
    if (state.adminUnlocked) {
      const gh = getGhConfig();
      if (els.admGhRepo) els.admGhRepo.value = gh.repo || "htetofficial/nekofolio";
      if (els.admGhBranch) els.admGhBranch.value = gh.branch || "main";
      if (els.admGhToken) els.admGhToken.value = gh.token || "";
      renderAdminStats();
      renderAdminPostsTable();
      renderAdminGlossaryList();
    }
  }

  function switchAdminTab(tabName) {
    state.adminTab = tabName;
    document.querySelectorAll("[data-admin-tab]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-admin-tab") === tabName);
    });
    $("admin-panel-posts").hidden = tabName !== "posts";
    $("admin-panel-editor").hidden = tabName !== "editor";
    $("admin-panel-glossary").hidden = tabName !== "glossary";
    $("admin-panel-settings").hidden = tabName !== "settings";
    if (tabName === "posts") renderAdminPostsTable();
    if (tabName === "glossary") renderAdminGlossaryList();
  }

  function renderAdminStats() {
    if (!els.adminStatsBar) return;
    const all = getAllArticles();
    const customCount = all.filter((a) => a.isCustom).length;
    const liveCount = all.filter((a) => a.isLive).length;
    const glossCount = getGlossaryData()?.entries?.length || 0;
    const items = [
      ["Total Articles", String(all.length)],
      ["Live Online Feed", String(liveCount)],
      ["Admin / Custom", String(customCount)],
      ["Glossary Terms", String(glossCount)],
      ["Feed Version", state.liveMeta?.feedVersion || "Bundled Seed"],
    ];
    els.adminStatsBar.replaceChildren();
    for (const [label, val] of items) {
      const box = el("div", { class: "nw-stat-box" });
      box.appendChild(el("small", {}, label));
      box.appendChild(el("strong", {}, val));
      els.adminStatsBar.appendChild(box);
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
      return (
        normalizeMyanmarNMS(a.titleMy).toLowerCase().includes(q) ||
        (a.titleEn || "").toLowerCase().includes(q) ||
        (a.id || "").toLowerCase().includes(q)
      );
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
      const badge = art.isCustom ? "✍️ Admin/Custom" : art.isLive ? "🌐 Live Online" : "📚 Core Seed";
      tdStatus.appendChild(el("span", { class: art.isCustom || art.isLive ? "nw-pill nw-pill-custom" : "nw-pill" }, badge));
      tr.appendChild(tdStatus);

      tr.appendChild(el("td", { style: "font-size:0.8rem;" }, `${art.sections?.length || 0} Chapters · ${art.infobox?.length || 0} Facts`));

      const tdAct = el("td");
      const btnGroup = el("div", { style: "display:flex;gap:0.35rem;flex-wrap:wrap;" });
      btnGroup.appendChild(
        el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => loadArticleIntoAdminEditor(art) }, "✏️ Edit")
      );
      btnGroup.appendChild(
        el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => openArticle(art.id) }, "👁️ View")
      );
      btnGroup.appendChild(
        el(
          "button",
          {
            type: "button",
            class: "nw-btn nw-btn-outline nw-btn-sm",
            onClick: () => {
              const clone = structuredClone(art);
              clone.id = `${art.id}-copy`;
              clone.titleEn = `${art.titleEn} (Draft)`;
              loadArticleIntoAdminEditor(clone, { isNew: true });
            },
          },
          "📋 Duplicate"
        )
      );
      if (art.isCustom) {
        btnGroup.appendChild(
          el(
            "button",
            {
              type: "button",
              class: "nw-btn nw-btn-danger nw-btn-sm",
              onClick: async () => {
                state.customArticles = state.customArticles.filter((c) => c.id !== art.id);
                await persistCustomArticles();
                refreshAllViews();
              },
            },
            "🗑️"
          )
        );
      }
      tdAct.appendChild(btnGroup);
      tr.appendChild(tdAct);
      els.adminPostsTbody.appendChild(tr);
    }
  }

  function renderAdminInfoboxRows() {
    if (!els.admInfoboxRows) return;
    els.admInfoboxRows.replaceChildren();
    state.admInfobox.forEach((row, idx) => {
      const box = el("div", { class: "nw-repeater-item" });
      const top = el("div", { class: "nw-form-row" });
      const inMy = el("input", { type: "text", placeholder: "Label (မြန်မာ) e.g. ကာလ", value: row.labelMy || "" });
      const inEn = el("input", { type: "text", placeholder: "Label (EN) e.g. Period", value: row.labelEn || "" });
      const inVal = el("input", { type: "text", placeholder: "Value e.g. 1789–1799", value: row.value || "" });
      inMy.addEventListener("input", () => { row.labelMy = inMy.value; updateAdminPreview(); });
      inEn.addEventListener("input", () => { row.labelEn = inEn.value; updateAdminPreview(); });
      inVal.addEventListener("input", () => { row.value = inVal.value; updateAdminPreview(); });
      const rem = el("button", { type: "button", class: "nw-btn nw-btn-danger nw-btn-sm", onClick: () => {
        state.admInfobox.splice(idx, 1);
        renderAdminInfoboxRows();
        updateAdminPreview();
      } }, "✕");

      const f1 = el("div", { class: "nw-field" }); f1.appendChild(inMy);
      const f2 = el("div", { class: "nw-field" }); f2.appendChild(inEn);
      const f3 = el("div", { class: "nw-field", style: "flex:2 1 200px;" }); f3.appendChild(inVal);
      top.appendChild(f1); top.appendChild(f2); top.appendChild(f3); top.appendChild(rem);
      box.appendChild(top);
      els.admInfoboxRows.appendChild(box);
    });
  }

  function renderAdminChapters() {
    if (!els.admChaptersList) return;
    els.admChaptersList.replaceChildren();
    state.admSections.forEach((sec, idx) => {
      const card = el("div", { class: "nw-repeater-item" });
      const head = el("div", { class: "nw-repeater-row-head" });
      head.appendChild(el("strong", {}, `Chapter ${idx + 1}`));
      const btns = el("div", { style: "display:flex;gap:0.35rem;flex-wrap:wrap;" });
      const bodyMyArea = el("textarea", { rows: "4", placeholder: "Myanmar Chapter Body..." }, sec.bodyMy || "");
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

      if (idx > 0) {
        btns.appendChild(el("button", {
          type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
          onClick: () => {
            [state.admSections[idx - 1], state.admSections[idx]] = [state.admSections[idx], state.admSections[idx - 1]];
            renderAdminChapters();
            updateAdminPreview();
          },
        }, "↑"));
      }
      if (idx < state.admSections.length - 1) {
        btns.appendChild(el("button", {
          type: "button", class: "nw-btn nw-btn-outline nw-btn-sm",
          onClick: () => {
            [state.admSections[idx + 1], state.admSections[idx]] = [state.admSections[idx], state.admSections[idx + 1]];
            renderAdminChapters();
            updateAdminPreview();
          },
        }, "↓"));
      }
      btns.appendChild(el("button", {
        type: "button", class: "nw-btn nw-btn-danger nw-btn-sm",
        onClick: () => {
          state.admSections.splice(idx, 1);
          renderAdminChapters();
          updateAdminPreview();
        },
      }, "🗑️"));
      head.appendChild(btns);
      card.appendChild(head);

      const hRow = el("div", { class: "nw-form-row" });
      const hMy = el("input", { type: "text", placeholder: "Heading (မြန်မာ)", value: sec.headingMy || "" });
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
    if (!els.admFlashcardsList) return;
    els.admFlashcardsList.replaceChildren();
    state.admFlashcards.forEach((fc, idx) => {
      const item = el("div", { class: "nw-repeater-item" });
      const row = el("div", { class: "nw-form-row" });
      const qMy = el("input", { type: "text", placeholder: "Question (MY)", value: fc.qMy || "" });
      const aMy = el("input", { type: "text", placeholder: "Answer (MY)", value: fc.aMy || "" });
      qMy.addEventListener("input", () => { fc.qMy = qMy.value; });
      aMy.addEventListener("input", () => { fc.aMy = aMy.value; });
      const rem = el("button", {
        type: "button", class: "nw-btn nw-btn-danger nw-btn-sm",
        onClick: () => { state.admFlashcards.splice(idx, 1); renderAdminFlashcards(); },
      }, "✕");
      const f1 = el("div", { class: "nw-field" }); f1.appendChild(qMy);
      const f2 = el("div", { class: "nw-field" }); f2.appendChild(aMy);
      row.appendChild(f1); row.appendChild(f2); row.appendChild(rem);
      item.appendChild(row);
      els.admFlashcardsList.appendChild(item);
    });
  }

  function loadArticleIntoAdminEditor(art, opts = {}) {
    switchAdminTab("editor");
    populateLinkTargets(els.admLinkTarget, "Pick [[Wiki-Link]] to insert...");
    const isNew = Boolean(opts.isNew || !art);
    els.admEditorHeading.textContent = isNew
      ? "✍️ Create New Post"
      : `✏️ Editing: ${art.titleMy} (${art.id})`;
    els.admEditOriginalId.value = isNew ? "" : art.id;
    els.admTitleMy.value = art?.titleMy || "";
    els.admTitleEn.value = art?.titleEn || "";
    els.admSlug.value = art?.id || "";
    els.admCategory.value = art?.category || state.seed?.categories?.[0]?.id || "history-culture";
    els.admReadingMin.value = String(art?.readingMinutes || 6);
    els.admSubtitleMy.value = art?.subtitleMy || "";
    els.admDifficulty.value = art?.difficulty || "Long-Form Encyclopedia Essay";
    els.admTags.value = (art?.tags || []).join(", ");
    els.admLeadMy.value = art?.leadMy || "";
    els.admLeadEn.value = art?.leadEn || "";
    els.admSimpleMy.value = art?.simpleMy || "";
    els.admWikTerm.value = art?.wiktionary?.term || "";
    els.admWikRoot.value = art?.wiktionary?.rootLanguage || "";
    els.admWikEtym.value = art?.wiktionary?.etymologyMy || "";
    els.admCitations.value = (art?.citations || []).join("\n");

    state.admInfobox = Array.isArray(art?.infobox) ? structuredClone(art.infobox) : [];
    state.admSections = Array.isArray(art?.sections) && art.sections.length
      ? structuredClone(art.sections)
      : [{ headingMy: "၁။ နိဒါန်း", headingEn: "1. Introduction", bodyMy: "", bodyEn: "" }];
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
      infobox: state.admInfobox
        .filter((r) => r.labelMy || r.labelEn || r.value)
        .map((r) => ({
          labelMy: normalizeMyanmarNMS(r.labelMy || ""),
          labelEn: r.labelEn || "",
          value: normalizeMyanmarNMS(r.value || ""),
        })),
      leadMy: normalizeMyanmarNMS(els.admLeadMy.value.trim()),
      leadEn: els.admLeadEn.value.trim(),
      simpleMy: normalizeMyanmarNMS(els.admSimpleMy.value.trim()),
      wiktionary: {
        term: els.admWikTerm.value.trim() || els.admTitleEn.value.trim(),
        posMy: "အဓိကဝေါဟာရ",
        posEn: "Encyclopedia Entry",
        rootLanguage: els.admWikRoot.value.trim() || "NekoWiki CMS",
        etymologyMy: normalizeMyanmarNMS(els.admWikEtym.value.trim() || els.admLeadMy.value.trim()),
        etymologyEn: els.admLeadEn.value.trim(),
        wordParts: [],
        synonymsMy: "",
      },
      sections: state.admSections
        .filter((s) => s.headingMy || s.bodyMy || s.headingEn || s.bodyEn)
        .map((s) => ({
          headingMy: normalizeMyanmarNMS(s.headingMy || ""),
          headingEn: s.headingEn || "",
          bodyMy: normalizeMyanmarNMS(s.bodyMy || ""),
          bodyEn: s.bodyEn || "",
        })),
      links: [],
      citations: els.admCitations.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      flashcards: state.admFlashcards
        .filter((f) => f.qMy || f.aMy)
        .map((f) => ({
          qMy: normalizeMyanmarNMS(f.qMy || ""),
          qEn: f.qEn || f.qMy || "",
          aMy: normalizeMyanmarNMS(f.aMy || ""),
          aEn: f.aEn || "",
        })),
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
    for (const a of state.liveArticles || []) {
      if (a && a.id) map.set(a.id, a);
    }
    for (const c of state.customArticles || []) {
      if (c && c.id) {
        const clean = { ...c };
        delete clean.isCustom;
        delete clean.isLive;
        map.set(c.id, clean);
      }
    }
    return {
      schemaVersion: 1,
      feedVersion: bumpFeedVersion(),
      updatedAt: new Date().toISOString(),
      articles: [...map.values()],
    };
  }

  function bumpFeedVersion() {
    const d = new Date();
    const ymd = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
    const prev = state.liveMeta?.feedVersion || "";
    if (prev.startsWith(ymd + ".")) {
      const n = Number(prev.split(".").pop() || "1");
      return `${ymd}.${n + 1}`;
    }
    return `${ymd}.1`;
  }

  async function githubPutFile({ repo, branch, token, path, contentObj, message }) {
    const apiBase = `https://api.github.com/repos/${repo}/contents/${path}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };
    let sha = undefined;
    const getResp = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getResp.ok) {
      const info = await getResp.json();
      sha = info.sha;
    }
    const jsonStr = JSON.stringify(contentObj, null, 2);
    const bytes = new TextEncoder().encode(jsonStr);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const putResp = await fetch(apiBase, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message,
        content: btoa(binary),
        branch,
        ...(sha ? { sha } : {}),
      }),
    });
    if (!putResp.ok) {
      const errText = await putResp.text();
      throw new Error(`GitHub HTTP ${putResp.status}: ${errText.slice(0, 140)}`);
    }
    return await putResp.json();
  }

  async function pushLiveToGithub({ includeGlossary = true } = {}) {
    const cfg = getGhConfig();
    if (!cfg.token) {
      switchAdminTab("settings");
      alert("Please add & save your GitHub Personal Access Token inside Admin Settings first.");
      return;
    }
    const origLabel = els.adminPublishGithubBtn.textContent;
    els.adminPublishGithubBtn.textContent = "⏳ Publishing to GitHub...";
    els.adminPublishGithubBtn.disabled = true;

    try {
      const liveArtBundle = buildLiveArticlesBundle();
      const newVer = liveArtBundle.feedVersion;
      await githubPutFile({
        repo: cfg.repo,
        branch: cfg.branch,
        token: cfg.token,
        path: "public/wiki/live-articles.json",
        contentObj: liveArtBundle,
        message: `content(nekowiki): publish live-articles v${newVer} via Admin Studio`,
      });

      const gloss = getGlossaryData();
      if (includeGlossary && gloss) {
        const glossBundle = { ...gloss, feedVersion: newVer, totalEntries: gloss.entries.length };
        await githubPutFile({
          repo: cfg.repo,
          branch: cfg.branch,
          token: cfg.token,
          path: "public/wiki/contemporary-glossary.json",
          contentObj: glossBundle,
          message: `content(nekowiki): publish contemporary-glossary (${gloss.entries.length} terms) v${newVer}`,
        });
      }

      const [owner, repoName] = cfg.repo.split("/");
      const feedBundle = {
        schemaVersion: 1,
        feedVersion: newVer,
        updatedAt: new Date().toISOString(),
        announcementMy: `🌐 NekoWiki Live v${newVer}: ဆောင်းပါး ${liveArtBundle.articles.length} ပုဒ်နှင့် ခေတ်ပြိုင်ဝေါဟာရ ${gloss?.entries?.length || 520} ခု Live Update ဝင်ပြီးပါပြီ။`,
        announcementEn: `🌐 NekoWiki Live v${newVer}: Updated ${liveArtBundle.articles.length} live essays & ${gloss?.entries?.length || 520} glossary terms.`,
        articlesUrls: [
          `https://raw.githubusercontent.com/${cfg.repo}/${cfg.branch}/public/wiki/live-articles.json`,
          `https://${owner}.github.io/${repoName}/wiki/live-articles.json`,
          "./live-articles.json",
        ],
        glossaryUrls: [
          `https://raw.githubusercontent.com/${cfg.repo}/${cfg.branch}/public/wiki/contemporary-glossary.json`,
          `https://${owner}.github.io/${repoName}/wiki/contemporary-glossary.json`,
          "./contemporary-glossary.json",
        ],
      };
      await githubPutFile({
        repo: cfg.repo,
        branch: cfg.branch,
        token: cfg.token,
        path: "public/wiki/live-feed.json",
        contentObj: feedBundle,
        message: `chore(nekowiki): bump live-feed v${newVer}`,
      });

      state.liveMeta = { feedVersion: newVer, updatedAt: feedBundle.updatedAt, syncedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta));
      updateLiveBanner();
      renderAdminStats();
      els.adminPublishGithubBtn.textContent = "✅ Published Live!";
      setTimeout(() => { els.adminPublishGithubBtn.textContent = origLabel; }, 2800);
      announce(`Published NekoWiki Live v${newVer} to GitHub`);
    } catch (err) {
      alert("GitHub publish failed: " + err.message);
      els.adminPublishGithubBtn.textContent = origLabel;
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
    const indexed = gloss.entries.map((entry, idx) => ({ entry, idx })).filter(({ entry }) => {
      if (!q) return true;
      return (
        (entry.en || "").toLowerCase().includes(q) ||
        normalizeMyanmarNMS(entry.my || "").toLowerCase().includes(q) ||
        normalizeMyanmarNMS(entry.definition || "").toLowerCase().includes(q)
      );
    });

    els.admGlossList.replaceChildren();
    for (const { entry, idx } of indexed.slice(0, 80)) {
      const card = el("div", { class: "nw-glossary-card" });
      card.appendChild(el("strong", {}, `${entry.en} — ${entry.my}`));
      card.appendChild(el("span", { class: "nw-pill" }, gloss.categories?.[entry.category] || entry.category));
      card.appendChild(el("p", { style: "margin:0.15rem 0;font-size:0.84rem;" }, entry.definition));
      const row = el("div", { style: "display:flex;gap:0.4rem;margin-top:0.25rem;" });
      row.appendChild(
        el("button", {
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
        }, "✏️ Edit")
      );
      row.appendChild(
        el("button", {
          type: "button", class: "nw-btn nw-btn-danger nw-btn-sm",
          onClick: () => {
            if (!state.glossaryData) state.glossaryData = structuredClone(gloss);
            state.glossaryData.entries.splice(idx, 1);
            state.glossaryData.totalEntries = state.glossaryData.entries.length;
            persistGlossaryData();
            refreshAllViews();
          },
        }, "🗑️ Delete")
      );
      card.appendChild(row);
      els.admGlossList.appendChild(card);
    }
  }

  /* Export / Import & Neko Ecosystem Handoff */
  function buildMarkdownForArticle(art) {
    const lines = [
      `# ${art.titleMy} (${art.titleEn})`,
      `> Category: ${getCategoryMeta(art.category).nameEn} | ID: ${art.id}`,
      "",
      art.leadMy || "",
      "",
      art.leadEn || "",
      "",
    ];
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
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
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
    const subset = packId
      ? all.filter((a) => a.offlinePackId === packId || state.seed?.offlinePacks?.find((p) => p.id === packId)?.articleIds.includes(a.id))
      : all;
    const bundle = {
      schema: "nekowiki-pack-v1",
      exportedAt: new Date().toISOString(),
      packId: packId || "full-vault",
      articles: subset,
    };
    triggerDownload(`neko-wiki-${packId || "vault"}.nekowiki.json`, "application/json", JSON.stringify(bundle, null, 2));
    announce(`Exported ${subset.length} NekoWiki articles`);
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
    els.sendFolioBtn.textContent = "✅ Sent!";
    setTimeout(() => { els.sendFolioBtn.textContent = "✍️ NekoFolio"; }, 2200);
  }

  /* Bind Events */
  function bindEvents() {
    // Search Inputs (Hero + Topbar Header synchronized)
    els.searchForm.addEventListener("submit", (e) => { e.preventDefault(); runSearch(els.searchInput.value); });
    els.searchInput.addEventListener("input", () => runSearch(els.searchInput.value));
    if (els.headerSearchForm) {
      els.headerSearchForm.addEventListener("submit", (e) => { e.preventDefault(); runSearch(els.headerSearchInput.value); });
    }
    if (els.headerSearchInput) {
      els.headerSearchInput.addEventListener("input", () => runSearch(els.headerSearchInput.value));
    }
    els.clearSearchBtn.addEventListener("click", () => {
      els.searchInput.value = "";
      if (els.headerSearchInput) els.headerSearchInput.value = "";
      runSearch("");
      els.searchInput.focus();
    });

    // Global `/` shortcut to focus search
    window.addEventListener("keydown", (e) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        (els.headerSearchInput?.offsetParent ? els.headerSearchInput : els.searchInput)?.focus();
      }
    });

    // Reading Progress Scroll Bar
    window.addEventListener("scroll", () => {
      if (document.body.dataset.view !== "reader" || !els.progressFill) return;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
      els.progressFill.style.inlineSize = `${pct.toFixed(1)}%`;
    }, { passive: true });

    // Mobile Sidebar Drawer
    if (els.toggleSidebarBtn) {
      els.toggleSidebarBtn.addEventListener("click", () => {
        const next = !document.body.classList.contains("sidebar-open");
        document.body.classList.toggle("sidebar-open", next);
        els.toggleSidebarBtn.setAttribute("aria-expanded", String(next));
      });
    }
    if (els.closeSidebarBtn) {
      els.closeSidebarBtn.addEventListener("click", () => {
        document.body.classList.remove("sidebar-open");
        els.toggleSidebarBtn?.setAttribute("aria-expanded", "false");
      });
    }

    // Popover fallback positioning when CSS Anchor Positioning isn't supported
    if (els.ecosystemMenu && els.appsMenuBtn) {
      els.ecosystemMenu.addEventListener("toggle", (e) => {
        if (e.newState === "open" && !CSS.supports("anchor-name", "--x")) {
          const r = els.appsMenuBtn.getBoundingClientRect();
          els.ecosystemMenu.style.position = "fixed";
          els.ecosystemMenu.style.top = `${Math.round(r.bottom + 6)}px`;
          els.ecosystemMenu.style.right = `${Math.max(8, Math.round(window.innerWidth - r.right))}px`;
          els.ecosystemMenu.style.left = "auto";
        }
      });
    }

    document.querySelectorAll("[data-open-article]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.getAttribute("data-open-article")));
    });

    els.loadDictsBtn.addEventListener("click", loadOfflineDictionaries);
    if (els.liveSyncBtn) els.liveSyncBtn.addEventListener("click", () => syncLiveFeed({ silent: false }));
    if (els.openGlossaryBtn) els.openGlossaryBtn.addEventListener("click", openGlossary);
    if (els.chipGlossaryBtn) els.chipGlossaryBtn.addEventListener("click", openGlossary);
    if (els.glossaryBackBtn) els.glossaryBackBtn.addEventListener("click", openPortal);
    if (els.glossarySearchInput) els.glossarySearchInput.addEventListener("input", renderGlossaryGrid);
    if (els.glossaryCatSelect) els.glossaryCatSelect.addEventListener("change", renderGlossaryGrid);

    els.langMode.addEventListener("change", () => {
      state.langMode = els.langMode.value;
      try { localStorage.setItem(STORAGE_LANG_KEY, state.langMode); } catch (_) {}
      renderFeaturedAndPacks();
      if (state.activeArticleId) openArticle(state.activeArticleId);
    });

    if (els.fontScaleBtn) {
      els.fontScaleBtn.addEventListener("click", () => {
        const order = ["sm", "md", "lg"];
        state.fontScale = order[(order.indexOf(state.fontScale) + 1) % order.length];
        document.body.dataset.fontScale = state.fontScale;
        try { localStorage.setItem(STORAGE_FONT_SCALE_KEY, state.fontScale); } catch (_) {}
        els.fontScaleBtn.textContent = `Aa (${state.fontScale.toUpperCase()})`;
      });
    }

    els.themeToggleBtn.addEventListener("click", () => {
      const meta = document.querySelector('meta[name="color-scheme"]');
      const next = meta.content === "dark" ? "light" : meta.content === "light" ? "light dark" : "dark";
      meta.content = next;
      try {
        if (next === "light dark") localStorage.removeItem(STORAGE_THEME_KEY);
        else localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch (_) {}
      announce(`Color scheme set to ${next}`);
    });

    els.homeBtn.addEventListener("click", openPortal);
    els.backPortalBtn.addEventListener("click", openPortal);

    document.querySelectorAll(".nw-scope-btn[data-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scope = btn.getAttribute("data-scope") || "all";
        document.querySelectorAll(".nw-scope-btn[data-scope]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        renderSidebarIndex();
      });
    });

    els.catFilter.addEventListener("change", () => {
      state.categoryFilter = els.catFilter.value;
      renderSidebarIndex();
    });

    // Accessible Reader Tabs
    const tabs = [...document.querySelectorAll('.nw-tablist [role="tab"]')];
    const panels = [...document.querySelectorAll('.nw-tabs-wrap [role="tabpanel"]')];
    function selectTab(tab) {
      tabs.forEach((t, idx) => {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        const p = panels[idx];
        if (p) {
          p.hidden = !selected;
          if (selected) p.setAttribute("tabindex", "0");
          else p.removeAttribute("tabindex");
        }
      });
      tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    tabs.forEach((t, idx) => {
      t.addEventListener("click", () => selectTab(t));
      t.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
        else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); next.focus(); selectTab(next); }
      });
    });

    // Reader Actions
    els.bookmarkBtn.addEventListener("click", () => {
      if (!state.activeArticleId) return;
      if (state.bookmarks.has(state.activeArticleId)) state.bookmarks.delete(state.activeArticleId);
      else state.bookmarks.add(state.activeArticleId);
      saveBookmarks();
      openArticle(state.activeArticleId);
    });

    els.ttsBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (!art || !("speechSynthesis" in window)) return;
      if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
        els.ttsBtn.textContent = "🔊 Listen (TTS)";
        return;
      }
      const utter = new SpeechSynthesisUtterance(
        state.langMode === "en" ? `${art.titleEn}. ${art.leadEn}` : `${art.titleMy}. ${art.simpleMy || art.leadMy}`
      );
      utter.lang = state.langMode === "en" ? "en-US" : "my-MM";
      utter.onend = () => { els.ttsBtn.textContent = "🔊 Listen (TTS)"; };
      speechSynthesis.speak(utter);
      els.ttsBtn.textContent = "⏹ Stop TTS";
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
      announce(`Deleted custom article ${art.titleMy}`);
    });

    els.sendFolioBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (art) sendToNekoFolio(art);
    });

    els.exportMdBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (art) triggerDownload(`${art.id}.md`, "text/markdown", buildMarkdownForArticle(art));
    });

    // Quick Composer Dialog Events
    els.authorNewBtn.addEventListener("click", () => openComposer());
    els.authorInlineBtn.addEventListener("click", () => openComposer());
    els.cancelComposerBtn.addEventListener("click", () => els.composerDialog.close("cancel"));
    els.composerDialog.addEventListener("close", () => { els.composerDialog.returnValue = ""; });

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let downOutside = false;
      const isOutside = (e) => {
        const r = els.composerDialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      els.composerDialog.addEventListener("pointerdown", (e) => { downOutside = isOutside(e); });
      els.composerDialog.addEventListener("pointerup", (e) => { if (downOutside && isOutside(e)) els.composerDialog.close("cancel"); });
    }

    els.compTitleEn.addEventListener("input", () => {
      if (!els.compOriginalId.value && !els.compSlug.matches(":focus")) {
        els.compSlug.value = slugify(els.compTitleEn.value);
      }
    });

    els.nmsFixBtn.addEventListener("click", () => {
      els.compTitleMy.value = normalizeMyanmarNMS(els.compTitleMy.value);
      els.compLeadMy.value = normalizeMyanmarNMS(els.compLeadMy.value);
      els.compSimpleMy.value = normalizeMyanmarNMS(els.compSimpleMy.value);
      els.compBodyMy.value = normalizeMyanmarNMS(els.compBodyMy.value);
      announce("Normalized Myanmar text using Neko Myanmar Standard (NMS-1.0)");
    });

    els.insertWikilinkBtn.addEventListener("click", () => {
      const targetId = els.compLinkTarget.value;
      if (!targetId) return;
      const target = getArticleById(targetId);
      const token = `[[${targetId}|${target ? target.titleMy : targetId}]]`;
      const ta = els.compBodyMy;
      const st = ta.selectionStart ?? ta.value.length;
      const en = ta.selectionEnd ?? ta.value.length;
      ta.value = ta.value.slice(0, st) + token + ta.value.slice(en);
      ta.focus();
      ta.setSelectionRange(st + token.length, st + token.length);
    });

    els.composerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const rawSlug = slugify(els.compSlug.value || els.compTitleEn.value || "custom-article");
      const slug = rawSlug || `custom-${Date.now()}`;
      const newArticle = {
        id: slug,
        titleMy: normalizeMyanmarNMS(els.compTitleMy.value.trim()),
        titleEn: els.compTitleEn.value.trim(),
        subtitleMy: "ကိုယ်ပိုင်/ရပ်ရွာပြုစုထည့်သွင်းသည့် ဆောင်းပါး",
        subtitleEn: "Community / User-Authored NekoWiki Entry",
        category: els.compCat.value || "social-science",
        readingMinutes: Math.max(2, Math.ceil((els.compBodyMy.value.length + els.compLeadMy.value.length) / 600)),
        difficulty: "Community & Custom",
        tags: els.compTags.value.split(",").map((t) => normalizeMyanmarNMS(t.trim())).filter(Boolean),
        leadMy: normalizeMyanmarNMS(els.compLeadMy.value.trim()),
        leadEn: els.compLeadEn.value.trim(),
        simpleMy: normalizeMyanmarNMS(els.compSimpleMy.value.trim()),
        wiktionary: {
          term: els.compTitleEn.value.trim(),
          posMy: "ကိုယ်ပိုင်ဝေါဟာရ",
          posEn: "Custom Wiki Entry",
          rootLanguage: els.compWikRoot.value.trim() || "User Contributed",
          etymologyMy: normalizeMyanmarNMS(els.compWikRoot.value.trim() || els.compLeadMy.value.trim()),
          etymologyEn: els.compLeadEn.value.trim(),
          wordParts: [],
        },
        sections: parseSectionsFromMarkdown(normalizeMyanmarNMS(els.compBodyMy.value), els.compBodyEn.value),
        citations: els.compCitations.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
        isCustom: true,
        updatedAt: new Date().toISOString(),
      };
      const origId = els.compOriginalId.value;
      state.customArticles = [newArticle, ...state.customArticles.filter((c) => c.id !== slug && c.id !== origId)];
      await persistCustomArticles();
      els.composerDialog.close("saved");
      refreshAllViews();
      openArticle(slug);
      announce(`Saved custom article ${newArticle.titleMy}`);
    });

    // Admin CMS Studio Events
    if (els.openAdminBtn) els.openAdminBtn.addEventListener("click", () => openAdminStudio());
    if (els.openAdminInlineBtn) els.openAdminInlineBtn.addEventListener("click", () => openAdminStudio());
    if (els.adminBackBtn) els.adminBackBtn.addEventListener("click", openPortal);

    if (els.adminDemoFillBtn) {
      els.adminDemoFillBtn.addEventListener("click", () => {
        els.adminPinInput.value = getAdminPin();
        els.adminPinInput.focus();
      });
    }

    if (els.adminUnlockForm) {
      els.adminUnlockForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (els.adminPinInput.value === getAdminPin()) {
          state.adminUnlocked = true;
          els.adminAuthError.hidden = true;
          els.adminPinInput.value = "";
          try { sessionStorage.setItem(SESSION_ADMIN_KEY, "1"); } catch (_) {}
          updateAdminAuthUi();
          if (state.pendingEditArticleId) {
            const art = getArticleById(state.pendingEditArticleId);
            if (art) loadArticleIntoAdminEditor(art);
            state.pendingEditArticleId = null;
          } else {
            switchAdminTab("posts");
          }
        } else {
          els.adminAuthError.textContent = "Passcode မှားယွင်းနေပါသည် (Default: neko2026)";
          els.adminAuthError.hidden = false;
        }
      });
    }

    if (els.adminLockBtn) {
      els.adminLockBtn.addEventListener("click", () => {
        state.adminUnlocked = false;
        try { sessionStorage.removeItem(SESSION_ADMIN_KEY); } catch (_) {}
        updateAdminAuthUi();
      });
    }

    document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchAdminTab(btn.getAttribute("data-admin-tab")));
    });

    if (els.adminNewPostBtn) {
      els.adminNewPostBtn.addEventListener("click", () => loadArticleIntoAdminEditor(null, { isNew: true }));
    }
    if (els.adminPublishGithubBtn) {
      els.adminPublishGithubBtn.addEventListener("click", () => pushLiveToGithub({ includeGlossary: true }));
    }
    if (els.adminPostSearch) els.adminPostSearch.addEventListener("input", renderAdminPostsTable);
    if (els.adminPostFilter) els.adminPostFilter.addEventListener("change", renderAdminPostsTable);

    if (els.admTitleEn) {
      els.admTitleEn.addEventListener("input", () => {
        if (!els.admEditOriginalId.value && !els.admSlug.matches(":focus")) {
          els.admSlug.value = slugify(els.admTitleEn.value);
        }
        updateAdminPreview();
      });
    }

    [els.admTitleMy, els.admSubtitleMy, els.admLeadMy, els.admLeadEn, els.admSimpleMy].forEach((input) => {
      if (input) input.addEventListener("input", updateAdminPreview);
    });

    if (els.addInfoboxRowBtn) {
      els.addInfoboxRowBtn.addEventListener("click", () => {
        state.admInfobox.push({ labelMy: "", labelEn: "", value: "" });
        renderAdminInfoboxRows();
      });
    }
    if (els.addChapterBtn) {
      els.addChapterBtn.addEventListener("click", () => {
        state.admSections.push({
          headingMy: `${state.admSections.length + 1}။ ခေါင်းစဉ်ခွဲ`,
          headingEn: `${state.admSections.length + 1}. Section`,
          bodyMy: "",
          bodyEn: "",
        });
        renderAdminChapters();
      });
    }
    if (els.addFlashcardBtn) {
      els.addFlashcardBtn.addEventListener("click", () => {
        state.admFlashcards.push({ qMy: "", qEn: "", aMy: "", aEn: "" });
        renderAdminFlashcards();
      });
    }

    if (els.admNmsFixBtn) {
      els.admNmsFixBtn.addEventListener("click", () => {
        els.admTitleMy.value = normalizeMyanmarNMS(els.admTitleMy.value);
        els.admSubtitleMy.value = normalizeMyanmarNMS(els.admSubtitleMy.value);
        els.admLeadMy.value = normalizeMyanmarNMS(els.admLeadMy.value);
        els.admSimpleMy.value = normalizeMyanmarNMS(els.admSimpleMy.value);
        state.admSections = state.admSections.map((s) => ({
          ...s,
          headingMy: normalizeMyanmarNMS(s.headingMy || ""),
          bodyMy: normalizeMyanmarNMS(s.bodyMy || ""),
        }));
        renderAdminChapters();
        updateAdminPreview();
        announce("Applied NMS-1.0 normalization to Admin post draft");
      });
    }

    if (els.admPreviewBtn) {
      els.admPreviewBtn.addEventListener("click", () => {
        state.admPreviewOpen = !state.admPreviewOpen;
        els.admPreviewPane.hidden = !state.admPreviewOpen;
        els.admEditorSplit.classList.toggle("split", state.admPreviewOpen);
        els.admPreviewBtn.textContent = state.admPreviewOpen ? "✕ Hide Preview" : "👁️ Live Preview";
        updateAdminPreview();
      });
    }

    if (els.admExportLiveBtn) {
      els.admExportLiveBtn.addEventListener("click", () => {
        const bundle = buildLiveArticlesBundle();
        triggerDownload("live-articles.json", "application/json", JSON.stringify(bundle, null, 2));
      });
    }

    if (els.admEditorForm) {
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
        refreshAllViews();
        openArticle(post.id);
        announce(`Admin saved & published post: ${post.titleMy}`);
      });
    }

    // Admin Glossary CMS
    if (els.admGlossFilter) els.admGlossFilter.addEventListener("input", renderAdminGlossaryList);
    if (els.admResetTermBtn) {
      els.admResetTermBtn.addEventListener("click", () => {
        els.admGlossaryForm.reset();
        els.admGlossEditIndex.value = "-1";
      });
    }
    if (els.admGlossaryForm) {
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
        if (editIdx >= 0 && editIdx < state.glossaryData.entries.length) {
          state.glossaryData.entries[editIdx] = item;
        } else {
          state.glossaryData.entries.unshift(item);
        }
        state.glossaryData.totalEntries = state.glossaryData.entries.length;
        persistGlossaryData();
        els.admGlossaryForm.reset();
        els.admGlossEditIndex.value = "-1";
        refreshAllViews();
        announce(`Saved glossary term ${item.en}`);
      });
    }
    if (els.admExportGlossaryBtn) {
      els.admExportGlossaryBtn.addEventListener("click", () => {
        const gloss = getGlossaryData();
        if (gloss) triggerDownload("contemporary-glossary.json", "application/json", JSON.stringify(gloss, null, 2));
      });
    }
    if (els.admPushGlossaryBtn) {
      els.admPushGlossaryBtn.addEventListener("click", () => pushLiveToGithub({ includeGlossary: true }));
    }

    // Admin Settings Events
    if (els.admSaveGhBtn) {
      els.admSaveGhBtn.addEventListener("click", () => {
        const cfg = {
          repo: els.admGhRepo.value.trim() || "htetofficial/nekofolio",
          branch: els.admGhBranch.value.trim() || "main",
          token: els.admGhToken.value.trim(),
        };
        try { localStorage.setItem(STORAGE_ADMIN_GH_KEY, JSON.stringify(cfg)); } catch (_) {}
        els.admGhStatus.textContent = "✅ Saved GitHub publisher configuration locally.";
      });
    }
    if (els.admTestGhBtn) {
      els.admTestGhBtn.addEventListener("click", async () => {
        const repo = els.admGhRepo.value.trim() || "htetofficial/nekofolio";
        const token = els.admGhToken.value.trim();
        els.admGhStatus.textContent = "Testing connection...";
        try {
          const resp = await fetch(`https://api.github.com/repos/${repo}`, {
            headers: token ? { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } : {},
          });
          const data = await resp.json();
          els.admGhStatus.textContent = resp.ok
            ? `✅ Connected to ${data.full_name} (Push permission: ${data.permissions?.push ? "Yes" : "Read-only"})`
            : `❌ Error ${resp.status}: ${data.message || "Check repo/token"}`;
        } catch (err) {
          els.admGhStatus.textContent = `❌ Network error: ${err.message}`;
        }
      });
    }
    if (els.admUpdatePinBtn) {
      els.admUpdatePinBtn.addEventListener("click", () => {
        const nextPin = els.admNewPin.value.trim();
        if (nextPin.length < 4) return alert("Passcode must be at least 4 characters.");
        try { localStorage.setItem(STORAGE_ADMIN_PIN_KEY, nextPin); } catch (_) {}
        els.admNewPin.value = "";
        alert("✅ Updated NekoWiki Admin Passcode.");
      });
    }
    if (els.admExportAllBtn) {
      els.admExportAllBtn.addEventListener("click", () => exportPackJson(null));
    }

    els.exportPackBtn.addEventListener("click", () => exportPackJson(null));
    els.importPackInput.addEventListener("change", async () => {
      const file = els.importPackInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        let importedCount = 0;
        if (file.name.endsWith(".md")) {
          const titleLine = (text.match(/^#\s+(.+)/m)?.[1] || file.name.replace(/\.md$/, "")).trim();
          const slug = slugify(titleLine) || `md-${Date.now()}`;
          const customArt = {
            id: slug,
            titleMy: normalizeMyanmarNMS(titleLine),
            titleEn: titleLine,
            category: "education",
            leadMy: normalizeMyanmarNMS(text.slice(0, 260)),
            leadEn: "",
            sections: parseSectionsFromMarkdown(normalizeMyanmarNMS(text), ""),
            isCustom: true,
            updatedAt: new Date().toISOString(),
          };
          state.customArticles = [customArt, ...state.customArticles.filter((a) => a.id !== slug)];
          importedCount = 1;
        } else {
          const parsed = JSON.parse(text);
          const arr = Array.isArray(parsed) ? parsed : parsed.articles || [];
          for (const item of arr) {
            if (!item || !item.id) continue;
            const clean = { ...item, isCustom: true, updatedAt: new Date().toISOString() };
            state.customArticles = [clean, ...state.customArticles.filter((a) => a.id !== clean.id)];
            importedCount++;
          }
        }
        await persistCustomArticles();
        refreshAllViews();
        announce(`Imported ${importedCount} article(s) into NekoWiki`);
      } catch (err) {
        alert("Could not parse pack file: " + err.message);
      } finally {
        els.importPackInput.value = "";
      }
    });
  }

  async function init() {
    loadBookmarks();
    try {
      const savedLang = localStorage.getItem(STORAGE_LANG_KEY);
      if (savedLang) {
        state.langMode = savedLang;
        els.langMode.value = savedLang;
      }
      const savedScale = localStorage.getItem(STORAGE_FONT_SCALE_KEY);
      if (savedScale && ["sm", "md", "lg"].includes(savedScale)) {
        state.fontScale = savedScale;
        document.body.dataset.fontScale = savedScale;
        if (els.fontScaleBtn) els.fontScaleBtn.textContent = `Aa (${savedScale.toUpperCase()})`;
      }
      if (sessionStorage.getItem(SESSION_ADMIN_KEY) === "1") {
        state.adminUnlocked = true;
      }
    } catch (_) {}

    await loadPersistedCustomArticles();
    loadPersistedLiveCache();
    const resp = await fetch("./wiki-seed.json");
    state.seed = await resp.json();

    refreshAllViews();
    bindEvents();

    const hashId = window.location.hash.replace(/^#/, "").trim();
    if (hashId === "glossary") {
      openGlossary();
    } else if (hashId === "admin") {
      openAdminStudio();
    } else if (hashId && getArticleById(hashId)) {
      openArticle(hashId);
    } else {
      setView("portal");
    }

    syncLiveFeed({ silent: true });
    window.addEventListener("online", () => syncLiveFeed({ silent: true }));
    setInterval(() => syncLiveFeed({ silent: true }), 15 * 60 * 1000);
  }

  init().catch((err) => {
    console.error("NekoWiki init failed:", err);
  });
})();
