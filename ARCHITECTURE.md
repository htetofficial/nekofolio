# NekoFolio Software Architecture

NekoFolio is an **offline-first bilingual (Myanmar + English) Word Processor & Book Publishing Studio** engineered to run identically as both a **100% Offline Web PWA** and a **macOS Native Desktop App (Tauri v2 + Rust)**, capable of smoothly editing 500+ page manuscripts.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    UI["React 18 UI Layer (Ribbon, StartScreen, Redesigned 10-Category Settings, Zen HUD)"]
    Editor["ProseMirror JSON-First Core (TiptapEditor + CodeMirror 6)"]
    Pag["Incremental Pagination & CSS Virtualization (src/pagination/)"]
    NLP["Myanmar ICU Intl.Segmenter + 68.5k Lexicon & Zawgyi NLP"]
    Store["Dexie v4 Incremental IndexedDB Store (src/persistence/)"]
    DictW["Dedicated Dictionary Web Worker (957,710 entries + Synset Disambiguation)"]
    ProofW["Dedicated Proofing Web Worker (Harper WASM + Myanmar Spell)"]
    Pub["Publishing Pipeline (DOCX, Print-PDF, EPUB3 + 6-Point Validator, Zotero/RIS)"]
    SW["Smart Delta Resumable PWA SW v2 (nekofolio-smart-assets-v2)"]
    Rust["macOS Desktop Rust Backend (Tauri v2 + SQLite FTS5 + Typst/Pandoc/llama.cpp)"]

    UI --> Editor
    Editor --> Pag
    Editor --> Store
    Editor --> NLP
    UI --> DictW
    Editor --> ProofW
    UI --> Pub
    UI --> SW
    UI -.->|Desktop Runtime| Rust
```

---

## 2. Core Engineering Modules

### A. ProseMirror JSON-First Document Model (`src/editor-core/`)
- Stores canonical ProseMirror JSON (`pmJson`) during active editing instead of repeatedly serializing the entire manuscript to HTML and Markdown on every keystroke.
- HTML, Markdown, DOCX, and EPUB representations are generated **lazily on demand** (`resolveDocHtml`, `resolveDocMarkdown`, `src/publishing/lazyExporter.ts`).
- Live word counts execute directly over `pmJson` using Browser-native ICU `Intl.Segmenter("my")` (`src/services/myanmarSegmenter.ts`).

### B. 500-Page Incremental Pagination & Virtualization (`src/pagination/`)
- `IncrementalPaginationEngine` caches block height measurements in a `WeakMap` keyed by ProseMirror node reference and reuses unchanged prefix page layouts when editing deep in a manuscript (verified ~4 ms p95 on 640-page mixed Myanmar + English books).
- Automatically activates CSS `content-visibility: auto; contain-intrinsic-size` virtualization above 120 blocks to keep 60 FPS scrolling and low DOM paint cost.

### C. Non-Blocking Incremental Persistence (`src/persistence/`)
- Normalized **Dexie v4 IndexedDB** schema storing project metadata and individual documents separately (`saveProjectIncremental`), writing only dirty documents instead of dumping the entire book synchronously to `localStorage`.
- Visible `SaveRecoveryBanner` surfaces any storage quota or write error immediately with a 1-click `.nekofolio.json` emergency backup download.

### D. Off-Main-Thread Workers (`src/workers/`, `src/dictionary/`, `src/proofing/`)
- **`dictionary.worker.ts`**: Decompresses and indexes all 5 offline dictionary packs (`957,710` entries) using O(1) exact hash maps + 2-character prefix buckets off the main UI thread.
- **`proofing.worker.ts`**: Runs Myanmar spellchecking & English grammar checks off-main-thread.
- **WordNet Synset-Based Sense Disambiguation**: Maps synonyms strictly by `synsetId` (`DictSenseSynonymGroup`) and classifies archaic/restricted WordNet glosses separately from modern academic definitions across both Web Worker and Desktop Rust SQLite (`src-tauri/src/lib.rs`).

### E. Myanmar Language Engine (`src/services/myanmarSegmenter.ts`, `src/services/myanmarNlp.ts`)
- Pipeline: `Input → Unicode Normalization (NFC + canonical \u103A\u1037 order) & Zawgyi Detection (Rabbit) → Hybrid Segmentation (Browser-native ICU Intl.Segmenter("my") + 68,506-word Lexicon Maximum Matching) → Word Count / Sentence Count / Spellcheck / Dictionary Search`.

### F. Smart Delta Resumable Offline PWA v2 (`public/sw.js`, `src/services/offlineWebPack.ts`, `vite.config.ts`)
- Build-time Vite plugin stamps every asset in `offline-manifest.json` (`schema: 2`) with a **12-char SHA-256 content hash** and a priority **Tier (`1` Editor Core + 17 Fonts `17.5 MB`, `2` Dictionaries + NLP + Neko `62.7 MB`, `3` OCR + SmolLM2 Local AI `155.7 MB`)**, plus embeds `<meta name="nekofolio-version">` into `dist/index.html`.
- Single persistent cache bucket (`nekofolio-smart-assets-v2`) with local hash index:
  - Downloads full studio **only once**; future updates fetch **only changed files (~2–3 MB delta, ~98% bandwidth savings)** and prune obsolete chunks.
  - Zero-bandwidth local migration from legacy `nekofolio-offline-*` caches.
  - Per-file commit makes downloads **100% resumable** across network drops.
  - **Editor-First**: Unlocks writing immediately once Tier 1 finishes while Tier 2/3 sync quietly in background at throttled concurrency (`2` streams).
  - **Service Worker v2.0.0**: Network-First (2.8s fast timeout) for `index.html` and `no-store` for `offline-manifest.json` prevents stale 100% cached clients from getting stuck on outdated builds.

### G. Publishing, Research & Telemetry (`src/publishing/`, `src/services/`)
- **Offline EPUB 3.3 Validator (`epubValidator.ts`)**: 6-point structural & XML well-formedness check before every `.epub` download.
- **Academic Citations (`CitationPanel.tsx`, `zoteroImport.ts`)**: Citation.js (APA, Chicago, MLA, IEEE, Vancouver, Harvard), Crossref DOI lookup, Zotero 7 Local API (`127.0.0.1:23119`), and native offline `.ris` / `.bib` / `.csl.json` import/export.
- **Core Web Vitals (`webVitalsMonitor.ts`, `PerfBenchmarkModal.tsx`)**: Zero-dependency `PerformanceObserver` measuring live `INP`, `LCP`, `CLS`, `FCP`, `TTFB`, and 500-page benchmark suite.

### H. macOS Native Desktop Runtime (`src-tauri/`)
- Built with **Tauri v2 + Rust** (`src-tauri/src/lib.rs`), bundling native `rusqlite` FTS5 dictionary search, native Finder Open/Save, `pandoc`, `typst`, `wordcraft-cli`, `llama-cli` (`SmolLM2-360M`), and Apple Speech dictation (`nekofolio-dictate`).
