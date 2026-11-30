# Changelog

All notable changes to **NekoFolio** are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [0.2.1-alpha] — 2026-11-30

### Fixed — Safari & iPadOS 15–18 Production Compatibility Audit (Apple iPad 7th Generation)
- **94% Entry JS Reduction & Portal Connection Relief**:
  - Decoupled `isTauriRuntime()` into `src/services/runtime.ts`, fixed Rollup chunk hoisting (`boot-core`, `vendor-react`, `studio-services`), and lazy-loaded `vendor-myanmar-nlp` (4.56 MB), `CodeMirrorEditor` (508 KB), `pdfjs-dist` (558 KB), `harper.js`, and optional panels behind `OptionalPanelBoundary`.
  - Initial portal entry JS dropped from **~6.0 MB → 357.8 KB raw (~102 KB gzip)**; Tier 1 offline core dropped from **17.54 MB → 11.66 MB**.
  - Replaced simultaneous 12-image gallery downloads on portal load with zero-bandwidth selector tabs loading 1 screenshot on demand.
- **Zero RegExp Lookbehind Crashes (iPadOS 15.0–16.3 / Safari < 16.4)**:
  - Rewrote all 12 source RegExp lookbehind (`(?<=` / `(?<!`) patterns across Myanmar NLP, spellchecking, export, citation parsing, and sidebar modules.
  - Capability-gated & lazy-loaded `write-good` (whose transitive `too-wordy` dependency evaluates a lookbehind at import time) so Safari 15–16.3 retains Hunspell & Myanmar proofing with zero syntax crashes.
- **`pdfjs-dist@6.5.438` & Optional WASM Capability Isolation**:
  - Switched PDF import in `ToolsPanel.tsx` to lazy-loaded `pdfjs-dist/legacy/build/pdf.mjs` + `pdf.worker.min.mjs?url` (bundling `core-js` polyfills for Safari 15–18 without downgrading `pdfjs-dist`).
  - Guarded `harper.js` WASM initialization behind `typeof WebAssembly === "object"` so Safari Lockdown Mode degrades cleanly without crashing the editor.
- **Independent ES5-Safe HTML Boot Shield & Non-Destructive Recovery**:
  - Added `#nf-boot-shell` directly inside `index.html` with capture-phase `<script>`/`<link>` 404 detection, `vite:preloadError` + `unhandledrejection` traps, 5s slow-network guidance / 14s watchdog, Safari capability diagnostics, Retry, and **Repair App Cache** (clears only SW/shell caches while strictly preserving `InkwellStudioDB` manuscripts and user preferences).
- **Immediate Online Editor Entry & Resilient Service Worker v2.1.0**:
  - Unlocked Core Editor launch immediately while online without waiting for Tier 1 downloads; temporarily yields background offline sync during `StudioEntry` chunk load on slow connections.
  - Upgraded `public/sw.js` to `v2.1.0` with adaptive network timeouts (`18s–28s` cold navigation, `9s–16s` manifest), Safari redirect sanitization (`cleanNavigationResponse`), synchronous `.clone()` + `event.waitUntil()`, `{ ignoreVary: true }` Cache API matching, safe version activation without mid-session hijack, and explicit `.mjs`/`.wasm` MIME + `X-Content-Type-Options: nosniff` headers in `vercel.json`.
- **Memory-Aware Smart Delta Sync & Safari 15–17 Fallbacks**:
  - Limited heavy (>2 MB) downloads to 1 stream at a time with single-`ArrayBuffer` writes on constrained/iPad WebKit profiles, auto-pausing Tier 3 (~156 MB OCR + SmolLM2 AI) with 1-click opt-in while preserving SHA-256 verification and per-file resumability.
  - Added pure-JS RFC 1952 Gzip fallback (`gzipDecompress.ts`) for Safari < 16.4 without `DecompressionStream`, `<dialog>` CSS/JS fallbacks for Safari 15.0–15.3, guarded `localStorage`/`IndexedDB`/`PerformanceObserver` failures, and `beforeunload`/`pagehide`/`offline` guards preventing WebKit `"Context is stopped"` Cache API errors.

### Added
- **Automated Playwright WebKit Audit Suite (`pnpm test:webkit`)**: Added `playwright.config.ts` and `tests/webkit-ipad-audit.spec.ts` covering 13 scenarios across `webkit-ipad-gen7` and `webkit-desktop-safari` (25 active passing tests: cold startup, immediate online launch, slow networks, 100% offline mode, interrupted downloads + SHA-256 tamper rejection, storage/SW/IDB/LS failures, stale HTML chunk recovery preserving IndexedDB, iPadOS 15/16/17/18 capability profiles, and memory-aware Tier 3 pause).

---

## [0.2.0-alpha] — 2026-11-30

### Added
- **Smart Delta Resumable Offline Web System (v2)**:
  - Per-file SHA-256 hashes & 3-tier priority grouping (`Tier 1: Core + 17 Fonts 17.5 MB`, `Tier 2: 5 Dicts + NLP + Neko 62.7 MB`, `Tier 3: OCR + SmolLM2 Local AI 155.7 MB`) in `offline-manifest.json` (`schema: 2`).
  - Single persistent cache (`nekofolio-smart-assets-v2`) with local hash index, zero-bandwidth migration from legacy `nekofolio-offline-*` caches, resumable per-file commits, and ~98% bandwidth savings on updates.
  - Editor-First launch: users can start writing immediately once Tier 1 finishes while Tier 2/3 continue syncing in the background (with Data Saver awareness).
- **Redesigned 10-Category Settings UI/UX**:
  - 3-level progressive disclosure (`10 Main Categories → Subcategories → Calm Grouped Cards`) using native `<dialog closedby="any">` with Safari fallback.
  - Bilingual Myanmar + English `MiniSearch` supporting both Myanmar Unicode keyboard combining orders (`\u1037\u103A` & `\u103A\u1037`).
  - Visual Theme Preview Cards separated from Workspace Profiles, dedicated Offline & Backup panel, App Default vs Current Doc scope indicators, Undo Last Change, Recently Changed strip, Deep Links (`#setting=<key>`), Safe Mode, and Reset & Recovery under `Advanced`.
- **500-Page Long-Form Performance Architecture**:
  - ProseMirror JSON-first document model with lazy HTML/Markdown export.
  - Incremental Pagination Engine (`WeakMap` block cache + prefix reuse) and CSS `content-visibility: auto` virtualization.
  - Normalized Dexie v4 incremental IndexedDB storage + visible `SaveRecoveryBanner` with emergency `.nekofolio.json` backup.
  - Dedicated off-main-thread `dictionary.worker.ts` & `proofing.worker.ts`.
  - Live **Core Web Vitals** (`INP`, `LCP`, `CLS`, `FCP`, `TTFB`) + 500-page Benchmark Inspector (`PerfBenchmarkModal`).
- **Myanmar Language & Academic Research Upgrades**:
  - Browser-native ICU `Intl.Segmenter("my")` hybrid word & sentence segmentation powering accurate Myanmar + English word counts.
  - Offline **W3C EPUB 3.3 6-Point Structural Validator** running automatically before every `.epub` download.
  - **Zotero 7 Local Desktop API** (`127.0.0.1:23119`) sync + native offline `.ris` / `.bib` / `.csl.json` import & export in `CitationPanel`.
- **Transparent Support, Donation Needs & Share/Promote Panel**: Clear breakdown of hosting/bandwidth, Apple Developer signing, testing hardware, and Myanmar NLP needs plus Native Share, Copy Share Post, Facebook, Telegram, and GitHub Star actions.
- **Open-Source Governance Documentation**: Added `LICENSE` (Apache-2.0), `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `PRIVACY.md`, and `CHANGELOG.md`.

### Fixed
- **WordNet Synonym Sense Disambiguation**: Fixed cross-sense synonym mixing where `ethnic` merged cultural synonyms (`cultural`, `ethnical`) with archaic religious synonyms (`heathen`, `heathenish`, `pagan`) across Desktop Rust SQLite, Web Worker, Paraphraser, and `DictionaryCardView`.
- **Contextual Legal Accuracy**: Updated the `ethnic cleansing` example in Desktop SQLite and Web dictionary packs to the UN-aligned wording: *"Acts of ethnic cleansing may constitute crimes against humanity under international law."*
- **Stale 100% Cached Offline Auto-Updates**: Upgraded `public/sw.js` to v2.0.0 (Network-First 2.8s timeout for `index.html`, `no-store` for `offline-manifest.json`, removed alphabetical hex cache sort bug) and added HTTP `no-cache` headers for `/` and `/index.html` on Vercel & Cloudflare Pages, plus a live 1-click Reload Update banner.
- **Settings Modal Layout Clipping**: Switched `.nf-st-content` to a block scroll container with `flex: 0 0 auto` cards and compact sidebar sizing so all 10 categories are simultaneously visible with zero card squashing or truncation.
- **Editor Vertical Blue Focus Lines**: Excluded `.ProseMirror` from `[data-focus-ring="on"] :focus-visible` (default OFF) and added an optional 1-click **View → Show Margin Guides** toggle.

---

## [0.1.0-alpha] — 2026-11-29

### Added
- Initial public Alpha preview of **NekoFolio** (Offline Web PWA + macOS Apple Silicon `.dmg` Desktop App).
- 14-Tab Word Ribbon, A4/Book pagination, 28 Styles, 22 Cover Pages, 24 Table Themes, Footnotes & Endnotes Studio, KaTeX math, Citations Manager, and 10 offline export formats (`.docx`, `.pdf`, `.epub`, `.odt`, `.rtf`, `.tex`, `.html`, `.md`, `.txt`, `.xml`).
- 5 Offline Dictionaries (`957,710` entries), 68,506-word Myanmar spellcheck + Zawgyi auto-repair, Harper WASM English grammar, Offline Myanmar+English OCR (Tesseract v7 WASM), on-device Local AI (`SmolLM2-135M` Web / `SmolLM2-360M` Desktop), Dictation, 20 themes, Clean Minimal UI, adaptive Phone/Tablet/Windows/macOS UI, and live Neko companion with 14 voices.
- Built-in macOS `.dmg` Update Checker and Email-based voluntary donation support.
