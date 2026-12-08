(() => {
  "use strict";

  const STORAGE_CUSTOM_KEY = "nekowiki-custom-articles-v1";
  const STORAGE_BOOKMARKS_KEY = "nekowiki-bookmarks-v1";
  const STORAGE_LANG_KEY = "nekowiki-lang-mode-v1";
  const STORAGE_THEME_KEY = "nekowiki-color-scheme";
  const STORAGE_LIVE_ARTICLES_KEY = "nekowiki-live-articles-v1";
  const STORAGE_LIVE_GLOSSARY_KEY = "nekowiki-live-glossary-v1";
  const STORAGE_LIVE_META_KEY = "nekowiki-live-feed-meta-v1";
  const IDB_NAME = "NekoWikiVaultDB";
  const IDB_STORE = "custom_articles";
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
    // Fix common visual-order / swapped medial+coda spellings
    s = s.replace(/မနြ်မာ|မန်ြမာ/g, "မြန်မာ");
    s = s.replace(/ပည်ြထောင်စု/g, "ပြည်ထောင်စု");
    // Normalize common misordered medial/vowel-e sequences: e-vowel U+1031 before medials
    s = s.replace(/\u1031([\u103B\u103C\u103D\u103E]+)/g, "$1\u1031");
    // Normalize out-of-order medials toward canonical ya(3B) -> ra(3C) -> wa(3D) -> ha(3E)
    s = s.replace(/\u103C\u103B/g, "\u103B\u103C");
    s = s.replace(/\u103D([\u103B\u103C])/g, "$1\u103D");
    s = s.replace(/\u103E([\u103B\u103C\u103D])/g, "$1\u103E");
    // Normalize Asat + Dot-below ordering
    s = s.replace(/\u103A\u1037/g, "\u1037\u103A");
    // Fix common inverted asat + medial in rapid typing
    s = s.replace(/\u103A([\u103B-\u103E])/g, "$1\u103A");
    // Standardize anusvara + dot-below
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

  function escapeCsvCell(text) {
    return String(text || "").trim();
  }

  const state = {
    seed: null,
    liveArticles: [],
    liveMeta: null,
    glossaryData: null,
    customArticles: [],
    bookmarks: new Set(),
    langMode: "bilingual",
    scope: "all",
    categoryFilter: "all",
    activeArticleId: null,
    searchQuery: "",
    dictsLoaded: false,
    dictEntries: [], // { word, def, source }
    paliEntries: [],
    syncInProgress: false,
  };

  const els = {
    live: document.getElementById("wiki-live"),
    liveSyncBtn: document.getElementById("btn-live-sync"),
    liveSyncLabel: document.getElementById("live-sync-label"),
    liveFeedText: document.getElementById("live-feed-text"),
    openGlossaryBtn: document.getElementById("btn-open-glossary"),
    chipGlossaryBtn: document.getElementById("btn-chip-glossary"),
    glossaryView: document.getElementById("glossary-view"),
    glossaryBackBtn: document.getElementById("btn-glossary-back"),
    glossaryCountBadge: document.getElementById("glossary-count-badge"),
    glossarySearchInput: document.getElementById("glossary-search-input"),
    glossaryCatSelect: document.getElementById("glossary-cat-select"),
    glossaryEntriesGrid: document.getElementById("glossary-entries-grid"),
    glossaryFurtherReading: document.getElementById("glossary-further-reading"),
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("wiki-search-input"),
    clearSearchBtn: document.getElementById("btn-clear-search"),
    resultsSection: document.getElementById("search-results-section"),
    resultsList: document.getElementById("search-results-list"),
    dictResultsBox: document.getElementById("dict-results-box"),
    dictResultsList: document.getElementById("dict-results-list"),
    loadDictsBtn: document.getElementById("btn-load-dicts"),
    langMode: document.getElementById("lang-mode"),
    themeToggleBtn: document.getElementById("btn-theme-toggle"),
    homeBtn: document.getElementById("btn-home"),
    backPortalBtn: document.getElementById("btn-back-portal"),
    totalCount: document.getElementById("total-articles-count"),
    catFilter: document.getElementById("sidebar-cat-filter"),
    indexList: document.getElementById("article-index-list"),
    portalView: document.getElementById("portal-view"),
    readerView: document.getElementById("reader-view"),
    catGrid: document.getElementById("category-grid"),
    featuredGrid: document.getElementById("featured-grid"),
    packsGrid: document.getElementById("packs-grid"),
    stackGrid: document.getElementById("ecosystem-stack-grid"),
    comparisonTbody: document.getElementById("comparison-tbody"),
    articleBreadcrumb: document.getElementById("article-breadcrumb"),
    articleBadges: document.getElementById("article-badges"),
    articleTitle: document.getElementById("article-title"),
    articleSubtitle: document.getElementById("article-subtitle"),
    bookmarkBtn: document.getElementById("btn-bookmark"),
    ttsBtn: document.getElementById("btn-tts-read"),
    editBtn: document.getElementById("btn-edit-article"),
    deleteBtn: document.getElementById("btn-delete-article"),
    sendFolioBtn: document.getElementById("btn-send-folio"),
    exportMdBtn: document.getElementById("btn-export-md"),
    wikiBodyContent: document.getElementById("wiki-body-content"),
    wiktionaryContent: document.getElementById("wiktionary-content"),
    aiContent: document.getElementById("ai-flashcards-content"),
    linksContent: document.getElementById("graph-links-content"),
    authorNewBtn: document.getElementById("btn-author-new"),
    authorInlineBtn: document.getElementById("btn-open-composer-inline"),
    exportPackBtn: document.getElementById("btn-export-pack"),
    importPackInput: document.getElementById("input-import-pack"),
    composerDialog: document.getElementById("composer-dialog"),
    composerForm: document.getElementById("composer-form"),
    composerTitle: document.getElementById("composer-title"),
    compOriginalId: document.getElementById("comp-edit-original-id"),
    compTitleMy: document.getElementById("comp-title-my"),
    compTitleEn: document.getElementById("comp-title-en"),
    compSlug: document.getElementById("comp-slug"),
    compCat: document.getElementById("comp-category"),
    compLinkTarget: document.getElementById("comp-link-target"),
    compLeadMy: document.getElementById("comp-lead-my"),
    compLeadEn: document.getElementById("comp-lead-en"),
    compSimpleMy: document.getElementById("comp-simple-my"),
    compWikRoot: document.getElementById("comp-wik-root"),
    compTags: document.getElementById("comp-tags"),
    compBodyMy: document.getElementById("comp-body-my"),
    compBodyEn: document.getElementById("comp-body-en"),
    compCitations: document.getElementById("comp-citations"),
    nmsFixBtn: document.getElementById("btn-nms-fix"),
    insertWikilinkBtn: document.getElementById("btn-insert-wikilink"),
    cancelComposerBtn: document.getElementById("btn-cancel-composer"),
  };

  function announce(msg) {
    if (els.live) els.live.textContent = msg;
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
      els.liveFeedText.textContent = `Live Feed v${state.liveMeta.feedVersion} · ${totalArticles} Articles · ${glossCount} Glossary Terms (Online + Offline)`;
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
        try {
          localStorage.setItem(STORAGE_LIVE_GLOSSARY_KEY, JSON.stringify(glossaryResp));
        } catch (_) {}
      }

      state.liveMeta = {
        feedVersion: feed.feedVersion || "live",
        updatedAt: feed.updatedAt || new Date().toISOString(),
        syncedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(STORAGE_LIVE_META_KEY, JSON.stringify(state.liveMeta));
      } catch (_) {}

      renderCategories();
      renderSidebarIndex();
      renderFeaturedAndPacks();
      hydrateGlossaryControls();
      if (els.glossaryView && !els.glossaryView.hidden) {
        renderGlossaryGrid();
      }
      if (state.activeArticleId && els.readerView && !els.readerView.hidden) {
        openArticle(state.activeArticleId);
      }
      updateLiveBanner();
      if (els.liveSyncLabel) els.liveSyncLabel.textContent = `Synced ✓`;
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
      } else if (v !== undefined && v !== null) node.setAttribute(k, v);
    }
    if (text) node.textContent = text;
    return node;
  }

  /* Rendering Portal & Sidebar */
  function renderCategories() {
    els.catGrid.replaceChildren();
    els.catFilter.replaceChildren(el("option", { value: "all" }, "🌐 ဘာသာရပ်အားလုံး (All 8 Categories)"));
    els.compCat.replaceChildren();

    const articles = getAllArticles();
    for (const cat of state.seed?.categories || []) {
      const count = articles.filter((a) => a.category === cat.id).length;

      els.catFilter.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} (${count})`));
      els.compCat.appendChild(el("option", { value: cat.id }, `${cat.icon} ${cat.nameMy} — ${cat.nameEn}`));

      const card = el("button", { type: "button", class: "nw-cat-card" });
      const top = el("div", { class: "nw-cat-top" });
      top.appendChild(el("span", { class: "nw-cat-icon", "aria-hidden": "true" }, cat.icon));
      top.appendChild(el("span", { class: "nw-pill" }, `${count} Articles`));
      card.appendChild(top);
      card.appendChild(el("strong", {}, cat.nameMy));
      card.appendChild(el("span", { class: "nw-muted" }, cat.nameEn));
      card.appendChild(el("small", { class: "nw-muted" }, cat.descMy));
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
    // Put custom authored articles first so users see their contributions right away
    return list.sort((a, b) => Number(b.isCustom) - Number(a.isCustom));
  }

  function renderSidebarIndex() {
    const all = getAllArticles();
    els.totalCount.textContent = String(all.length);
    const filtered = getFilteredSidebarArticles();
    els.indexList.replaceChildren();

    if (filtered.length === 0) {
      const li = el("li", { class: "nw-muted", style: "padding: 0.5rem;" });
      li.textContent =
        state.scope === "custom"
          ? "ကိုယ်ပိုင်ဆောင်းပါး မရှိသေးပါ။ '✍️ ကိုယ်ပိုင်ဆောင်းပါး ရေးရန်' ကို နှိပ်၍ စတင်ရေးနိုင်ပါသည်။"
          : "စစ်ထုတ်ထားသော ဆောင်းပါး မတွေ့ပါ။";
      els.indexList.appendChild(li);
      return;
    }

    for (const art of filtered) {
      const cat = getCategoryMeta(art.category);
      const li = el("li");
      const btn = el("button", {
        type: "button",
        class: `nw-index-btn ${state.activeArticleId === art.id ? "active" : ""}`,
      });
      const prefix = art.isCustom ? "✍️ " : `${cat.icon} `;
      btn.appendChild(el("strong", {}, `${prefix}${art.titleMy}`));
      btn.appendChild(el("small", {}, `${art.titleEn} · ${cat.nameEn}`));
      btn.addEventListener("click", () => openArticle(art.id));
      li.appendChild(btn);
      els.indexList.appendChild(li);
    }
  }

  function renderFeaturedAndPacks() {
    els.featuredGrid.replaceChildren();
    const list = getAllArticles().sort((a, b) => Number(b.isCustom) - Number(a.isCustom)).slice(0, 9);
    for (const art of list) {
      const cat = getCategoryMeta(art.category);
      const card = el("div", { class: "nw-article-card" });
      const meta = el("div", { style: "display:flex;justify-content:space-between;gap:0.4rem;flex-wrap:wrap;" });
      meta.appendChild(el("span", { class: "nw-pill" }, `${cat.icon} ${cat.nameEn}`));
      if (art.isCustom) meta.appendChild(el("span", { class: "nw-pill nw-pill-custom" }, "✍️ Custom / Authored"));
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
      const dl = el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm" }, `⬇ Download Pack (${pack.articleIds.length} Articles)`);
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
      const th = el("th", { scope: "row" }, `${row.dimensionMy} (${row.dimensionEn})`);
      tr.appendChild(th);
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
      empty.textContent = `"${q}" နှင့်ကိုက်ညီသော ဆောင်းပါး မတွေ့သေးပါ။ ကိုယ်တိုင် အသစ်ရေးသားထည့်သွင်းနိုင်ပါသည်။`;
      const createBtn = el("button", { type: "button", class: "nw-btn nw-btn-primary nw-btn-sm", style: "margin-top:0.5rem;" }, `✍️ Create "${q}" Article`);
      createBtn.addEventListener("click", () => openComposer({ prefillTitleEn: q, prefillTitleMy: q }));
      empty.appendChild(el("br"));
      empty.appendChild(createBtn);
      els.resultsList.appendChild(empty);
    } else {
      for (const { art } of matches.slice(0, 12)) {
        const cat = getCategoryMeta(art.category);
        const card = el("button", { type: "button", class: "nw-result-card", role: "listitem" });
        card.appendChild(el("small", { class: "nw-muted" }, `${cat.icon} ${cat.nameMy} · ${art.wiktionary?.term || ""}`));
        card.appendChild(el("strong", {}, `${art.titleMy} (${art.titleEn})`));
        card.appendChild(el("span", { class: "nw-muted", style: "font-size:0.84rem;" }, (art.leadMy || "").slice(0, 120) + "..."));
        card.addEventListener("click", () => {
          els.resultsSection.hidden = true;
          openArticle(art.id);
        });
        els.resultsList.appendChild(card);
      }
    }

    // Unified Dictionary + Contemporary 520-Term Academic Glossary matches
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
        const linkBtn = el(
          "button",
          {
            type: "button",
            class: "nw-btn nw-btn-outline nw-btn-sm",
            style: "margin-left:0.45rem;",
            onClick: () => openArticle(d.linkedArticleId),
          },
          "📖 Open Article"
        );
        div.appendChild(linkBtn);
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
    } catch (err) {
      els.loadDictsBtn.textContent = "⚠️ Offline Pack Unavailable Here";
      els.loadDictsBtn.disabled = false;
    }
  }

  /* Open & Render Portal / Article / Glossary Explorer */
  function openPortal() {
    state.activeArticleId = null;
    els.readerView.hidden = true;
    if (els.glossaryView) els.glossaryView.hidden = true;
    els.portalView.hidden = false;
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    renderSidebarIndex();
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
    for (const [key, label] of Object.entries(gloss.categories || {})) {
      els.glossaryCatSelect.appendChild(
        el("option", { value: key }, `${label} (${counts[key] || 0})`)
      );
    }
    if ([...els.glossaryCatSelect.options].some((o) => o.value === prev)) {
      els.glossaryCatSelect.value = prev;
    }
    if (els.glossaryFurtherReading && Array.isArray(gloss.furtherReading)) {
      els.glossaryFurtherReading.replaceChildren();
      for (const url of gloss.furtherReading) {
        const li = el("li");
        li.appendChild(
          el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, url)
        );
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
    const subset = filtered.slice(0, maxRender);
    for (const entry of subset) {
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
    if (filtered.length > maxRender) {
      const moreBtn = el(
        "button",
        {
          type: "button",
          class: "nw-btn nw-btn-primary",
          onClick: () => {
            els.glossaryEntriesGrid.replaceChildren();
            for (const entry of filtered) {
              const card = el("article", { class: "nw-glossary-card" });
              const head = el("div", { style: "display:flex;justify-content:space-between;gap:0.5rem;align-items:flex-start;flex-wrap:wrap;" });
              head.appendChild(el("strong", {}, entry.en));
              head.appendChild(el("span", { class: "nw-pill" }, gloss.categories?.[entry.category] || entry.category));
              card.appendChild(head);
              card.appendChild(el("div", { class: "nw-glossary-my" }, entry.my));
              card.appendChild(el("p", { style: "margin:0.15rem 0 0;font-size:0.9rem;line-height:1.55;" }, entry.definition));
              if (entry.example) card.appendChild(el("div", { class: "nw-glossary-example" }, `💬 ဥပမာ: ${entry.example}`));
              if (entry.linkedArticleId && getArticleById(entry.linkedArticleId)) {
                card.appendChild(
                  el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", onClick: () => openArticle(entry.linkedArticleId) }, "📖 ဆောင်းပါးဖတ်ရန် →")
                );
              }
              els.glossaryEntriesGrid.appendChild(card);
            }
          },
        },
        `Show all ${filtered.length} terms`
      );
      els.glossaryEntriesGrid.appendChild(moreBtn);
    }
  }

  function openGlossary() {
    state.activeArticleId = null;
    els.portalView.hidden = true;
    els.readerView.hidden = true;
    if (els.glossaryView) {
      els.glossaryView.hidden = false;
      hydrateGlossaryControls();
      renderGlossaryGrid();
      els.glossaryView.scrollIntoView({ behavior: "smooth", block: "start" });
      if (window.location.hash !== "#glossary") {
        history.replaceState(null, "", "#glossary");
      }
      announce("Opened Contemporary English-Myanmar Academic Glossary");
    }
  }

  function openArticle(id) {
    const art = getArticleById(id);
    if (!art) return;
    state.activeArticleId = id;
    els.portalView.hidden = true;
    if (els.glossaryView) els.glossaryView.hidden = true;
    els.readerView.hidden = false;

    const cat = getCategoryMeta(art.category);
    els.articleBreadcrumb.textContent = `${cat.icon} ${cat.nameMy} (${cat.nameEn}) · ${art.difficulty || "General"}`;

    els.articleBadges.replaceChildren();
    els.articleBadges.appendChild(el("span", { class: "nw-pill" }, `⏱ ${art.readingMinutes || 4} min`));
    els.articleBadges.appendChild(
      el(
        "span",
        { class: art.isCustom ? "nw-pill nw-pill-custom" : "nw-pill" },
        art.isCustom
          ? "✍️ User / Community Authored"
          : art.isLive
          ? "🌐 Live Synced Article"
          : "📚 Curated Core"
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
    els.bookmarkBtn.textContent = isBookmarked ? "⭐ မှတ်ထားပြီး (Saved)" : "☆ မှတ်ထားရန်";
    els.deleteBtn.hidden = !art.isCustom;

    renderArticleTabsContent(art);
    renderSidebarIndex();

    if (window.location.hash !== `#${id}`) {
      history.replaceState(null, "", `#${id}`);
    }
    els.readerView.scrollIntoView({ behavior: "smooth", block: "start" });
    announce(`Opened article ${art.titleMy} ${art.titleEn}`);
  }

  function renderArticleTabsContent(art) {
    const mode = state.langMode;

    // 1. Encyclopedia Tab
    els.wikiBodyContent.replaceChildren();
    if (Array.isArray(art.infobox) && art.infobox.length > 0) {
      const tbl = el("table", { class: "nw-infobox", "aria-label": "Article Quick Facts" });
      const thead = el("thead");
      const thr = el("tr");
      thr.appendChild(el("th", { colspan: "2" }, `${art.titleMy} (${art.titleEn}) — Quick Facts`));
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
      els.wikiBodyContent.appendChild(tbl);
    }
    if (mode === "simple" && art.simpleMy) {
      const box = el("div", { class: "nw-callout nw-callout-simple" });
      box.appendChild(el("strong", {}, "💡 Simple Myanmar Mode (အလွယ်ကူဆုံး ရှင်းလင်းချက်)"));
      const p = el("p", { style: "margin:0.4rem 0 0;" });
      renderLinkedText(p, art.simpleMy);
      box.appendChild(p);
      els.wikiBodyContent.appendChild(box);
    } else {
      if (mode !== "en" && art.leadMy) {
        const box = el("div", { class: "nw-callout" });
        const p = el("p", { style: "margin:0;" });
        renderLinkedText(p, art.leadMy);
        box.appendChild(p);
        els.wikiBodyContent.appendChild(box);
      }
      if (mode !== "my" && mode !== "simple" && art.leadEn) {
        const pEn = el("p", { class: "nw-muted", style: "margin:0;" });
        renderLinkedText(pEn, art.leadEn);
        els.wikiBodyContent.appendChild(pEn);
      }
      if (art.simpleMy && mode === "bilingual") {
        const box = el("div", { class: "nw-callout nw-callout-simple" });
        box.appendChild(el("strong", {}, "💡 Simple Myanmar (အတိုချုပ် နားလည်ရန်)"));
        const p = el("p", { style: "margin:0.35rem 0 0;" });
        renderLinkedText(p, art.simpleMy);
        box.appendChild(p);
        els.wikiBodyContent.appendChild(box);
      }
    }

    for (const sec of art.sections || []) {
      const block = el("section", { class: "nw-section-block" });
      const heading =
        mode === "en"
          ? sec.headingEn || sec.headingMy
          : mode === "my" || mode === "simple"
          ? sec.headingMy || sec.headingEn
          : `${sec.headingMy || ""} ${sec.headingEn ? "· " + sec.headingEn : ""}`;
      if (heading) block.appendChild(el("h3", {}, heading));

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
      els.wikiBodyContent.appendChild(block);
    }

    if (art.citations && art.citations.length > 0) {
      const citBox = el("div", { class: "nw-callout" });
      citBox.appendChild(el("strong", {}, "📚 References & Academic Citations"));
      const ol = el("ol", { style: "margin:0.45rem 0 0; padding-inline-start:1.25rem;" });
      for (const c of art.citations) {
        ol.appendChild(el("li", { style: "font-size:0.86rem;" }, c));
      }
      citBox.appendChild(ol);
      els.wikiBodyContent.appendChild(citBox);
    }

    // 2. Wiktionary Tab
    els.wiktionaryContent.replaceChildren();
    const wik = art.wiktionary || {
      term: art.titleEn || art.titleMy,
      posMy: "အဓိကဝေါဟာရ",
      posEn: "Concept Entry",
      rootLanguage: "Community / Academic Lexicon",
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
      table.appendChild(el("caption", {}, "Morphology & Word Roots (စကားလုံး အစိတ်အပိုင်း ခွဲခြမ်းစိတ်ဖြာမှု)"));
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
    aiCard.appendChild(el("strong", {}, "🧠 Local AI Grounded Summary (Zero-Cloud / Zero-Hallucination)"));
    aiCard.appendChild(
      el(
        "p",
        { style: "margin:0.45rem 0 0;" },
        art.simpleMy || art.leadMy || art.leadEn || "Extractive study digest generated offline."
      )
    );
    const citationCopy = el("button", { type: "button", class: "nw-btn nw-btn-outline nw-btn-sm", style: "margin-top:0.55rem;" }, "📋 Copy Citation (NekoWiki Offline Pack)");
    citationCopy.addEventListener("click", async () => {
      const citText = `NekoWiki Contributors. "${art.titleEn} (${art.titleMy})". NekoWiki Offline Knowledge Library (${getCategoryMeta(art.category).nameEn}), NMS-1.0.`;
      try {
        await navigator.clipboard.writeText(citText);
        citationCopy.textContent = "✅ Citation Copied!";
        setTimeout(() => { citationCopy.textContent = "📋 Copy Citation (NekoWiki Offline Pack)"; }, 1800);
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

    const outHead = el("h3", { style: "margin:0;" }, `➡️ Outgoing [[Wiki-Links]] (${outSlugs.length})`);
    els.linksContent.appendChild(outHead);
    const outWrap = el("div", { class: "nw-quick-pills", style: "justify-content:flex-start;" });
    if (outSlugs.length === 0) {
      outWrap.appendChild(el("span", { class: "nw-muted" }, "No outgoing [[links]] yet — edit article to link concepts."));
    } else {
      for (const s of outSlugs) {
        const target = getArticleById(s);
        const btn = el(
          "button",
          { type: "button", class: "nw-chip" },
          target ? `📖 ${target.titleMy} (${target.titleEn})` : `+ Create [[${s}]]`
        );
        btn.addEventListener("click", () => (target ? openArticle(s) : openComposer({ prefillSlug: s, prefillTitleEn: s })));
        outWrap.appendChild(btn);
      }
    }
    els.linksContent.appendChild(outWrap);

    const inHead = el("h3", { style: "margin:0.75rem 0 0;" }, `⬅️ Automatic Incoming Backlinks (${inArticles.length})`);
    els.linksContent.appendChild(inHead);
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

  /* Article Composer Dialog */
  function populateComposerLinkTargets() {
    els.compLinkTarget.replaceChildren(el("option", { value: "" }, "Select [[Article Link]]..."));
    for (const a of getAllArticles()) {
      els.compLinkTarget.appendChild(el("option", { value: a.id }, `${a.titleMy} (${a.id})`));
    }
  }

  function openComposer(opts = {}) {
    populateComposerLinkTargets();
    els.composerForm.reset();

    if (opts.editArticle) {
      const a = opts.editArticle;
      els.composerTitle.textContent = a.isCustom
        ? "✏️ Edit Custom NekoWiki Article"
        : "📝 Remix / Customize Curated Article";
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
      els.compBodyMy.value = (a.sections || [])
        .map((s) => `${s.headingMy ? "## " + s.headingMy + "\n" : ""}${s.bodyMy || ""}`)
        .join("\n\n");
      els.compBodyEn.value = (a.sections || [])
        .map((s) => `${s.headingEn ? "## " + s.headingEn + "\n" : ""}${s.bodyEn || ""}`)
        .join("\n\n");
      els.compCitations.value = (a.citations || []).join("\n");
    } else {
      els.composerTitle.textContent = "✍️ ကိုယ်ပိုင်ဆောင်းပါး ပြုစုထည့်သွင်းရန်";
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
          if (curLines.length || curHead) {
            blocks.push({ heading: curHead, body: curLines.join("\n").trim() });
          }
          curHead = line.replace(/^#{1,3}\s+/, "").trim();
          curLines = [];
        } else {
          curLines.push(line);
        }
      }
      if (curLines.length || curHead) {
        blocks.push({ heading: curHead, body: curLines.join("\n").trim() });
      }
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
    if (art.simpleMy) {
      lines.push(`**Simple Myanmar:** ${art.simpleMy}`, "");
    }
    for (const s of art.sections || []) {
      lines.push(`## ${s.headingMy || s.headingEn}`);
      if (s.bodyMy) lines.push(s.bodyMy, "");
      if (s.bodyEn) lines.push(s.bodyEn, "");
    }
    if (art.citations?.length) {
      lines.push("## Citations", ...art.citations.map((c, idx) => `${idx + 1}. ${c}`));
    }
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
    const jsonStr = JSON.stringify(bundle, null, 2);
    const fname = `neko-wiki-${packId || "vault"}.nekowiki.json`;

    // Optional native Tauri Rust backend save
    if (window.__TAURI_INTERNALS__?.invoke) {
      try {
        const res = await window.__TAURI_INTERNALS__.invoke("save_wiki_pack", {
          filename: fname,
          jsonContent: jsonStr,
        });
        announce(`Saved pack natively to ${res.savedPath}`);
        alert(`Saved Offline Pack natively:\n${res.savedPath}`);
        return;
      } catch (_) {}
    }
    triggerDownload(fname, "application/json", jsonStr);
    announce(`Exported ${subset.length} articles to ${fname}`);
  }

  async function sendToNekoFolio(art) {
    const md = buildMarkdownForArticle(art);
    try {
      const ch = new BroadcastChannel("neko-connect-bus-v1");
      ch.postMessage({
        kind: "nekowiki-handoff",
        title: `${art.titleMy} (${art.titleEn})`,
        markdown: md,
        timestamp: Date.now(),
      });
      ch.close();
    } catch (_) {}
    try {
      localStorage.setItem(
        "neko-connect-handoff-v1",
        JSON.stringify({
          source: "nekowiki",
          title: `${art.titleMy} (${art.titleEn})`,
          content: md,
          updatedAt: Date.now(),
        })
      );
      await navigator.clipboard.writeText(md);
    } catch (_) {}
    els.sendFolioBtn.textContent = "✅ Sent & Copied MD!";
    setTimeout(() => { els.sendFolioBtn.textContent = "✍️ NekoFolio"; }, 2200);
  }

  /* Wiring Event Listeners */
  function bindEvents() {
    els.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      runSearch(els.searchInput.value);
    });
    els.searchInput.addEventListener("input", () => {
      runSearch(els.searchInput.value);
    });
    els.clearSearchBtn.addEventListener("click", () => {
      els.searchInput.value = "";
      runSearch("");
      els.searchInput.focus();
    });

    document.querySelectorAll("[data-open-article]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.getAttribute("data-open-article")));
    });

    els.loadDictsBtn.addEventListener("click", loadOfflineDictionaries);

    if (els.liveSyncBtn) {
      els.liveSyncBtn.addEventListener("click", () => syncLiveFeed({ silent: false }));
    }
    if (els.openGlossaryBtn) {
      els.openGlossaryBtn.addEventListener("click", openGlossary);
    }
    if (els.chipGlossaryBtn) {
      els.chipGlossaryBtn.addEventListener("click", openGlossary);
    }
    if (els.glossaryBackBtn) {
      els.glossaryBackBtn.addEventListener("click", openPortal);
    }
    if (els.glossarySearchInput) {
      els.glossarySearchInput.addEventListener("input", renderGlossaryGrid);
    }
    if (els.glossaryCatSelect) {
      els.glossaryCatSelect.addEventListener("change", renderGlossaryGrid);
    }

    els.langMode.addEventListener("change", () => {
      state.langMode = els.langMode.value;
      try { localStorage.setItem(STORAGE_LANG_KEY, state.langMode); } catch (_) {}
      renderFeaturedAndPacks();
      if (state.activeArticleId) openArticle(state.activeArticleId);
    });

    els.themeToggleBtn.addEventListener("click", () => {
      const meta = document.querySelector('meta[name="color-scheme"]');
      const current = meta.content;
      const next = current === "dark" ? "light" : current === "light" ? "light dark" : "dark";
      meta.content = next;
      try {
        if (next === "light dark") localStorage.removeItem(STORAGE_THEME_KEY);
        else localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch (_) {}
      announce(`Color scheme set to ${next}`);
    });

    els.homeBtn.addEventListener("click", openPortal);
    els.backPortalBtn.addEventListener("click", openPortal);

    document.querySelectorAll(".nw-scope-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scope = btn.getAttribute("data-scope") || "all";
        document.querySelectorAll(".nw-scope-btn").forEach((b) => {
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

    // Accessible Tabs (Selection follows focus on Arrow keys + click)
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
        if (next) {
          e.preventDefault();
          next.focus();
          selectTab(next);
        }
      });
    });

    // Reader actions
    els.bookmarkBtn.addEventListener("click", () => {
      if (!state.activeArticleId) return;
      if (state.bookmarks.has(state.activeArticleId)) {
        state.bookmarks.delete(state.activeArticleId);
      } else {
        state.bookmarks.add(state.activeArticleId);
      }
      saveBookmarks();
      openArticle(state.activeArticleId);
    });

    els.ttsBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (!art || !("speechSynthesis" in window)) return;
      if (speechSynthesis.speaking) {
        speechSynthesis.cancel();
        els.ttsBtn.textContent = "🔊 နားထောင်ရန် (TTS)";
        return;
      }
      const utter = new SpeechSynthesisUtterance(
        state.langMode === "en"
          ? `${art.titleEn}. ${art.leadEn}`
          : `${art.titleMy}. ${art.simpleMy || art.leadMy}`
      );
      utter.lang = state.langMode === "en" ? "en-US" : "my-MM";
      utter.onend = () => {
        els.ttsBtn.textContent = "🔊 နားထောင်ရန် (TTS)";
      };
      speechSynthesis.speak(utter);
      els.ttsBtn.textContent = "⏹ Stop TTS";
    });

    els.editBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (art) openComposer({ editArticle: art });
    });

    els.deleteBtn.addEventListener("click", async () => {
      const art = getArticleById(state.activeArticleId);
      if (!art || !art.isCustom) return;
      state.customArticles = state.customArticles.filter((c) => c.id !== art.id);
      await persistCustomArticles();
      renderCategories();
      renderFeaturedAndPacks();
      openPortal();
      announce(`Deleted custom article ${art.titleMy}`);
    });

    els.sendFolioBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (art) sendToNekoFolio(art);
    });

    els.exportMdBtn.addEventListener("click", () => {
      const art = getArticleById(state.activeArticleId);
      if (!art) return;
      triggerDownload(`${art.id}.md`, "text/markdown", buildMarkdownForArticle(art));
    });

    // Composer Dialog Events
    els.authorNewBtn.addEventListener("click", () => openComposer());
    els.authorInlineBtn.addEventListener("click", () => openComposer());
    els.cancelComposerBtn.addEventListener("click", () => els.composerDialog.close("cancel"));
    els.composerDialog.addEventListener("close", () => {
      els.composerDialog.returnValue = "";
    });

    // Safari / Firefox fallback for closedby="any"
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let downOutside = false;
      const isOutside = (e) => {
        const r = els.composerDialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      els.composerDialog.addEventListener("pointerdown", (e) => {
        downOutside = isOutside(e);
      });
      els.composerDialog.addEventListener("pointerup", (e) => {
        if (downOutside && isOutside(e)) els.composerDialog.close("cancel");
      });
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
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      ta.value = ta.value.slice(0, start) + token + ta.value.slice(end);
      ta.focus();
      ta.setSelectionRange(start + token.length, start + token.length);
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
        tags: els.compTags.value
          .split(",")
          .map((t) => normalizeMyanmarNMS(t.trim()))
          .filter(Boolean),
        leadMy: normalizeMyanmarNMS(els.compLeadMy.value.trim()),
        leadEn: els.compLeadEn.value.trim(),
        simpleMy: normalizeMyanmarNMS(els.compSimpleMy.value.trim()),
        wiktionary: {
          term: els.compTitleEn.value.trim(),
          posMy: "ကိုယ်ပိုင်ဝေါဟာရ",
          posEn: "Custom Wiki Entry",
          rootLanguage: els.compWikRoot.value.trim() || "Author Notes",
          etymologyMy: els.compWikRoot.value.trim(),
        },
        sections: parseSectionsFromMarkdown(
          normalizeMyanmarNMS(els.compBodyMy.value),
          els.compBodyEn.value
        ),
        citations: els.compCitations.value
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        isCustom: true,
        updatedAt: new Date().toISOString(),
      };

      const origId = els.compOriginalId.value;
      state.customArticles = state.customArticles.filter((a) => a.id !== slug && a.id !== origId);
      state.customArticles.unshift(newArticle);
      await persistCustomArticles();

      renderCategories();
      renderFeaturedAndPacks();
      els.composerDialog.close("saved");
      openArticle(slug);
      announce(`Saved custom article ${newArticle.titleMy}`);
    });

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
        renderCategories();
        renderFeaturedAndPacks();
        renderSidebarIndex();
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
    } catch (_) {}

    await loadPersistedCustomArticles();
    loadPersistedLiveCache();
    const resp = await fetch("./wiki-seed.json");
    state.seed = await resp.json();

    renderCategories();
    renderSidebarIndex();
    renderFeaturedAndPacks();
    hydrateGlossaryControls();
    updateLiveBanner();
    bindEvents();

    const hashId = window.location.hash.replace(/^#/, "").trim();
    if (hashId === "glossary") {
      openGlossary();
    } else if (hashId && getArticleById(hashId)) {
      openArticle(hashId);
    }

    // Background online auto-sync (non-blocking) + reconnect listener + 15-min interval
    syncLiveFeed({ silent: true });
    window.addEventListener("online", () => syncLiveFeed({ silent: true }));
    setInterval(() => syncLiveFeed({ silent: true }), 15 * 60 * 1000);
  }

  init().catch((err) => {
    console.error("NekoWiki init failed:", err);
  });
})();
