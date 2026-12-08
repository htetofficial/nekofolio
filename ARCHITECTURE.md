# NekoFolio & Neko Ecosystem Architecture

The **Neko Ecosystem** spans **11 coordinated bilingual Myanmar + English apps** across four native and web runtimes:
1. **Web / PWA & Tauri Desktop/Tablet Office Suite** (`src/`, `src-tauri/`, `src-tauri-lite/`): React 18 + TypeScript + ProseMirror/Tiptap + Rust Tauri v2 powering `NekoFolio`, `NekoGrid`, `NekoFrame`, `NekoPress`, `NekoReader`, `NekoNote`, and `Neko Desktop Lite`.
2. **Native Kotlin Android Smartphone Suite** (`android-neko-mobile/`, `android-neko-keyboard/`, `android-neko-hub/`, `android-neko-note/`): Ground-up mobile-first native Android apps (Kotlin 2.0 + Material Design 3 + Android SDK 35 edge-to-edge WindowInsets) — NOT shrunken web/desktop wrappers!
3. **Unified Neko Hub & Automated Discovery Pipeline** (`public/hub/`, `src-tauri-hub/`, `android-neko-hub/`, `scripts/sync-hub-catalog.mjs`, `.github/workflows/sync-hub-catalog.yml`): Cross-platform installer, auto-updater, live GitHub Releases new-app auto-discovery engine, and push notification system.
4. **Neko Connect Cross-Platform Device Ecosystem** (`public/connect/`, `src-tauri-connect/`, `src/services/nekoConnectSdk.ts`, `.github/workflows/build-neko-connect.yml`): Offline-first local Wi-Fi UDP discovery (:47320), HTTP LAN relay (:47321), serverless WebRTC P2P + QR pairing, Rust `arboard` clipboard bridge, AES-256-GCM personal backups, Neko SDK continuity bus (`BroadcastChannel` + Offline Queue), and honest 6-OS capability matrix.
5. **NekoWiki Knowledge Library & Cloudflare Backend** (`public/wiki/`, `.github/workflows/build-neko-wiki.yml`, `.github/workflows/deploy-nekowiki-worker.yml`): Bilingual Myanmar + English encyclopedia, 520-term glossary, Admin CMS Studio with password/passcode auth, GitHub Live Feed Publisher, and Cloudflare Workers + KV sync.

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

    Suite["Six-app registry and Bento switcher"]
    Grid["NekoGrid · NekoFrame (experimental)"]
    Books["NekoPress · NekoReader · NekoNote"]
    Lite["Lite runtime · IndexedDB module blobs"]
    UI --> Suite
    Suite --> Grid
    Suite --> Books
    Suite --> Editor
    UI -.-> Lite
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
- Vite generates the versioned offline manifest with content hashes and priority tiers. Pack sizes vary with build; the current manifest is authoritative.
- Web/PWA Smart Delta stores assets in a persistent cache and resumes per-file downloads; online editor entry does not wait for the core offline pack.
- Service Worker v2.3.1 (current source constant) uses adaptive timeouts, WebKit navigation response handling, safe shell-cache transitions and non-destructive recovery. Heavy optional downloads may be paused on constrained devices.
- Lite uses a separate IndexedDB blob store rather than relying on Cache API support in native WebViews.

### G. Publishing, Research & Local Performance Diagnostics (`src/publishing/`, `src/services/`)
- **Offline EPUB 3.3 Validator (`epubValidator.ts`)**: 6-point structural & XML well-formedness check before every `.epub` download.
- **Academic Citations (`CitationPanel.tsx`, `zoteroImport.ts`)**: Citation.js (APA, Chicago, MLA, IEEE, Vancouver, Harvard), Crossref DOI lookup, Zotero 7 Local API (`127.0.0.1:23119`), and native offline `.ris` / `.bib` / `.csl.json` import/export.
- **Core Web Vitals (`webVitalsMonitor.ts`, `PerfBenchmarkModal.tsx`)**: Zero-dependency `PerformanceObserver` measuring live `INP`, `LCP`, `CLS`, `FCP`, `TTFB`, and 500-page benchmark suite.

### H. macOS Native Desktop Runtime (`src-tauri/`)
- Built with **Tauri v2 + Rust** (`src-tauri/src/lib.rs`), bundling native `rusqlite` FTS5 dictionary search, native Finder Open/Save, `pandoc`, `typst`, `wordcraft-cli`, `llama-cli` (`SmolLM2-360M`), and Apple Speech dictation (`nekofolio-dictate`).

### I. Six-app ecosystem and edition boundaries
- [App registry and shared helpers](src/services/nekoEcosystem.ts) define six app IDs and cross-app EPUB workflows. Grid and Frame retain experimental flags.
- NekoPress uses Paged.js print proof; NekoReader uses foliate-js and a chapter reader. NekoNote provides local notes/checklists and quote capture.
- [Runtime helpers](src/services/runtime.ts) distinguish browser/PWA, full Tauri and Lite builds. The Christmas overlay is browser/PWA-only.
- [Lite module manager](src/services/liteModuleManager.ts) uses IndexedDB blobs and object URLs, with Vercel and Cloudflare resource endpoints. Native Lite configuration lives in [src-tauri-lite](src-tauri-lite); the [CI workflow](.github/workflows/build-neko-lite.yml) targets macOS, Windows, Android and iPad. The [v0.3.2-lite release](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite) published five native installers and SHA256SUMS.txt on December 2, 2026; device-level validation remains distinct from publication.
- [Security guard](src/services/securityGuard.ts) provides DOMPurify sanitization, ZIP limits/path checks, AES-GCM vault encryption and release checksum helpers. These controls do not replace independent security testing.


---

## 3. Native Android Mobile Suite & Unified Neko Hub Architecture (`v1.1.0` / `v1.9.0`)

```mermaid
flowchart LR
    GH["GitHub Releases & channels.json"] --> SyncCI["sync-hub-catalog.yml (Auto-Register New Apps)"]
    GH --> HubAnd["Neko Hub Android (Kotlin Material 3 + WorkManager)"]
    GH --> HubWeb["Neko Hub Web & Desktop (public/hub + src-tauri-hub)"]
    HubAnd -->|FileProvider APK Install + Push Noti| Mob["NekoMobile v1.1.0 (com.nekofolio.mobile)"]
    HubAnd -->|FileProvider APK Install + Push Noti| KB["Neko Keyboard v1.9.0 (com.nekofolio.keyboard)"]
    Mob <-->|ACTION_NEKO_SYNC Live Bridge| KB
    PagesDict["Official Offline Packs (.tsv.gz, 957K entries)"] -.->|On-Demand Download| Mob
```

### J. NekoMobile Native Android (`android-neko-mobile/`, `com.nekofolio.mobile`)
- **Android 15 Edge-to-Edge Insets**: `WindowCompat.setDecorFitsSystemWindows(window, false)` + `ViewCompat.setOnApplyWindowInsetsListener` handles `systemBars()`, `displayCutout()`, and `ime()` so top bars clear camera notches and the floating styles bar sits flush above Neko Keyboard while auto-hiding bottom navigation during typing.
- **Live WYSIWYG Styles (`RichEditorController.kt`)**: Applies `Spannable` formatting (`StyleSpan`, `UnderlineSpan`, `StrikethroughSpan`, `RelativeSizeSpan`, `ForegroundColorSpan`, `BackgroundColorSpan`, `QuoteSpan`, `AlignmentSpan`, `TypefaceSpan`) live while typing via `TextWatcher`, serializes via `HtmlCompat`, and exports cleanly to `.md`/`.html`/`.txt`.
- **Desktop-Compatible Dictionary (`DictionaryEngine.kt`)**: Streams and gunzips the exact same 5 `.tsv.gz` offline packs hosted for Desktop NekoFolio (`ornagai-en-my`, `oewn-en`, `cedict-zh-en`, `edict2-ja-en`, `volubilis-th-en`) plus SAF custom `.tsv/.csv/.json/.txt` imports on background threads.
- **Page-Turn E-Book Reader (`PageTurnReaderView.kt`)**: Dynamically paginates EPUB/TXT/MD chapters with Android `StaticLayout` and renders interactive finger-drag paper-peel curl shadows on `Canvas`, with optional scroll mode, TOC, bookmarks, and 5 eye-comfort themes.
- **Structured Mobile Databases & Vault (`MobileVaultRepository.kt`)**: Local JSON vault for folders, rich docs, sticky notes/checklists, databases (Card + Table + CSV import/export), books, settings, and full JSON vault backup/restore.

### K. Neko Keyboard Native Android IME (`android-neko-keyboard/`, `com.nekofolio.keyboard`)
- System-wide `InputMethodService` (`v1.9.0`) with **Online Shop Seller Mode (`SellerAssistantEngine`)**, Hybrid **Phonetic Myanglish IME**, `AssetDataOpener` (`aapt2` `.gz`-safe) loading `335,891` offline dictionary entries, `MyanmarReorderEngine` (UTN #11 `မနြ်မာ → မြန်မာ` & Pāḷi stacking), 481-pattern + 421-verb `EnglishGrammarEngine`, `CuteSoundEngine` (`SoundPool`), `SpeechAndVoiceEngine` (STT/TTS), App-Aware Tools, `650+` EN/MY searchable emojis, 16 themes, and exported `NekoMobileBridgeReceiver` (`ACTION_NEKO_SYNC`).

### L. Native Material 3 Neko Hub & Zero-Touch Auto-Discovery (`android-neko-hub/`, `public/hub/`, `src-tauri-hub/`)
- **Native Android Material 3 (`android-neko-hub/`)**: Uses `Theme.Material3.DayNight.NoActionBar`, optional Android 12+ Material You Dynamic Color, `HubCatalogRepository` (remote `channels.json` + GitHub Releases auto-discovery + `PackageManager` installed version lookup), `ApkDownloaderInstaller` (SHA-256 verification + `FileProvider`), `HubNotificationHelper` (`NotificationCompat`), and `HubSyncWorker` (`WorkManager` periodic background checks).
- **Automated Catalog Sync (`scripts/sync-hub-catalog.mjs` + `.github/workflows/sync-hub-catalog.yml`)**: Automatically updates `public/hub/channels.json` whenever any GitHub Release is published or edited so newly shipped apps immediately register across Web, Desktop, and Android Hubs.
