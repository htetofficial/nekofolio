# Changelog

All notable changes to **NekoFolio** are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
