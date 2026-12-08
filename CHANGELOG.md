# Changelog

All notable changes to **NekoFolio** are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [NekoFolio Web — Fancy Fonts, Live Typing, DOC/DOCX & Suite Upgrades] — 2026-12-09

### Added & Fixed — Fancy Fonts, Live Auto-Convert & Text Tools
- **Fancy & Live Convert Studio (`src/components/FancyConvertStudio.tsx`):** Added 3-tab Studio (`✨ Live Typing`, `🔄 Convert Text`, `🧰 Writer Tools & Stamps`) linked directly from Home Ribbon **Font** (`✨ Fancy · Live` & `Convert` pills, plus `Aa Case` dropdown Fancy/Normal/Zawgyi actions in `WordRibbon.tsx`).
- **Live Typing Auto-Convert (`TiptapEditor.tsx`):** Real-time physical & batch `handleTextInput` conversion inside the main editor supporting `✨ Live Fancy` (11 Unicode styles), `💬 Live Myanglish → မြန်မာ`, `☸️ Live Roman Pāḷi`, and `🌊 Neko Flow Duo EN/MY`, with a centered floating status pill (`Switch` / `✕ Off`) clear of the Desk Cat Companion widget.
- **Multilingual Keyboard Dock Fix (`MultilingualKeyboardDock.tsx`, `nekoKeyboardModes.ts`):** Fixed Fancy font conversion failing outside the Content Writer tray and on physical keyboard `onKeyDown`; added 1-tap `✨ Fancy ON · Tap→Normal` toggle chip in suggestions and `normalizeFancyToPlain` round-trip styling; fixed price/number false-positives in `detectSensitiveClipboardSecret`.

### Added & Fixed — Legacy `.doc` + `.docx` Support, Double DOCX & Notes Engine
- **Pure-TypeScript Browser `.doc` / `.rtf` / `.odt` Engine (`src/services/legacyDocParser.ts`, `bridge.ts`):** Removed the desktop-only `.doc` alert block in Web/PWA — now parses Word 97–2003 OLE2/CFBF binaries (`WordDocument` Piece Table with compressed CP1252 & UTF-16LE Myanmar script), `.rtf` / RTF-as-`.doc`, Word HTML/XML, and `.odt`/`.ott` offline in the browser, plus **Word 97–2003 `.doc` Export** (`ExportModal.tsx`, `webExportEngine.ts`).
- **Upgraded `.docx` Round-Trip (`docxRoundTrip.ts`, `docxEngine.ts`):** Proper `<ol>` decimal numbering (nested depths 0–3), `<pre>` monospace code blocks, `<span style="background-color">` highlights, `<td rowspan>` merges, aspect-ratio image scaling, and real `.docx` binary blob exports.
- **Double DOCX & OOXML Preview Fixes (`DoubleDocxStudio.tsx`, `DocxOnlyOfficeView.tsx`, `App.tsx`):** Fixed `.docx.docx` double extension and `Export Both` lock bugs, fixed `MD Source` Sync Scroll, added HTML sanitization (`sanitizeDocumentHtml`) + debounced Markdown sync, cleared stale `docxBase64` on document edits, and compiled `richHtml` live inside `DocxOnlyOfficeView`.
- **Notes & Header/Footer Engine (`notesEngine.ts`):** Fixed attribute-order-sensitive `parseDocumentNotes` + HTML entity decoding, `$`-replacement handling in `resolveHeaderFooterTemplate`, and Roman numerals up to `3999`.

### Upgraded — NekoReader, NekoFrame (.PPTX) & NekoNote
- **📚 NekoReader (`NekoReaderStudio.tsx`, `incrementalStore.ts`):** Fixed `0%` progress reset by saving/restoring `lastCfi` & `lastChapterIdx`, fixed CBZ/scroll progress, added Bookmark CFI jump + delete, fixed Foliate iframe text selection for `Save Quote`, fixed EPUB relative paths & embedded images in Smooth Chapter mode, and added **In-Book Search (`Find`)**, **Read Aloud (`TTS`)**, and **`.pdf` / `.docx` / `.doc` / `.rtf` / `.odt` reading**.
- **🎞️ NekoFrame & `.pptx` (`NekoFrameStudio.tsx`, `nekoFramePptx.ts`):** Fixed drag/resize/blur/keyboard (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`) Undo/Redo stack (`StrictMode`-safe), fixed drag-vs-click-edit & textarea auto-focus, enforced `locked` layers across inspector inputs & groups, preserved multi-select group spacing at slide edges, added Text Color (`A`) & Box Fill (`Bg`) pickers, bumped `.nf-presenter-overlay` z-index (`2750`), and added `slideMaster1.xml` / `slideLayout1.xml` / `theme1.xml` + SVG/non-PNG image rasterization to `.pptx` export alongside `sldIdLst` & color/background preservation on `.pptx` import.
- **📝 NekoNote (`NekoNoteStudio.tsx`, `markdown.ts`):** Added debounced IndexedDB persistence + storage warning banner, `.nekonote.json` / `.md` / `.txt` **Import**, custom **Folders (`+`)**, clickable `#tag` filters, **Preview** toggle, quick Markdown format bar (`H2`/`B`/`Quote`/`Task`), **Insert in Doc** into active NekoFolio doc, 6-second **Undo Delete**, mobile responsive folder drawer, and `[ ]`/`[x]` task-list round-trip in `markdown.ts`.

---

## [Neko Keyboard `v2.0.0` → `v2.3.0-neko-keyboard`] — 2026-12-08 – 2026-12-09

- **[v2.3.0 (`v2.3.0-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v2.3.0-neko-keyboard):** Fixed Clipboard auto-sync & fallback paste, integrated real **ML Kit OCR** + `FileProvider` camera scanning, added **Liquid Water & Forest themes**, and shipped the **Neko Flow Duo** high-speed home-row bilingual layout + desktop physical keymap.
- **[v2.2.1 (`v2.2.1-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v2.2.1-neko-keyboard):** Fixed Live Translate freeze/crash, improved Content Writer + Fancy Text ON/OFF toggle & fast Fancy+Normal mix, refined inline Seller strip + larger Numpad Calculator, Focus Workspaces, and 3-step onboarding.
- **[v2.2.0 (`v2.2.0-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v2.2.0-neko-keyboard):** Streamlined minimal 4–5 icon toolbar, Live Translate (`User Selected Language → Others`), 102k context streaming prediction, leading `ေ` reordering fix, Roman Pāḷi typing, Harper grammar engine, and First-Run Onboarding.
- **[v2.0.0 – v2.1.0 (`v2.1.0-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v2.1.0-neko-keyboard):** Modular Modes (`Student`, `Writer`, `Researcher`, `Developer`, `Language Learner`, `Social`, `Monastic`, `Office`, `Seller`, `Content Writer`), Liquid Glass styling, CLDR cross-syllable guard, tiered toolbar, and Android Autofill support.

---

## [NekoWiki — Offline + Live Knowledge Library & Admin CMS] — 2026-12-08

- **Live Knowledge Portal (`public/wiki/`):** Launched offline-first bilingual Myanmar + English **NekoWiki** library (`24+` curated essays including French Revolution long essay & `520+` contemporary academic glossary terms) with network-first cache refresh and offline knowledge packs.
- **Admin CMS Studio & Auth:** Apple + Google editorial UI/UX redesign with Password + Passcode authentication, visitor/read analytics, and full Read+Write **GitHub Live Feed Publisher** with conflict retry.
- **Cloudflare Workers + KV Backend:** Connected live Cloudflare Workers + KV sync API and automated Worker deployment workflow (`.github/workflows/deploy-nekowiki-worker.yml`) plus cross-platform NekoWiki release workflow (`.github/workflows/build-neko-wiki.yml`).

---

## [Neko Keyboard v1.9.0 & Web Keyboard Studio] — 2026-12-07

### Added — Online Shop Seller Mode (`🛍️ Seller Mode`, Web & Android `v1.9.0`)
- [Official published release (`v1.9.0-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.9.0-neko-keyboard) — **100% Offline Online Shop Assistant** synced between Web (`nekoSellerEngine.ts`) and Native Android (`SellerAssistantEngine.kt` + bundled `neko_seller_data.json`).
- **311 Ready Myanmar Replies (16 Categories) + Tone Switcher:** Switch instantly between **👩 `ရှင့်`**, **👨 `ခင်ဗျာ`**, and **⚪ Neutral** across all templates, `;` shortcuts, forms, and invoices.
- **31 Quick `;shortcut` Expansions (`;mg`, `;ty`, `;price`, `;ss`, `;form`, `;bye`) + Custom Shortcuts:** Expand cleanly on `Space` (or Suggestion Bar chip tap) in any language mode.
- **Interactive Seller Invoice Calculator (`🧮 Calc`):** Computes `Unit Price × Qty − Discount % + Delivery Fee − Deposit = Total & Balance Due` and inserts formatted Myanmar receipts in 1 tap.
- **Order Forms, Promo Captions, Bilingual Vocab & Seller Word Banks:** Includes 101 Shop/Fashion/Cosmetics terms, 12 payment abbreviations (`COD`, `KPay`, `Wave`…), festival promo packs, local Shop Profile storage, and predictive Seller word enrichment.

---

## [Neko Keyboard v1.8.0] — 2026-12-06

### Fixed & Added — Offline 335k Dictionary, Myanglish Phonetic, Guides & 650+ Emojis
- [Official published release (`v1.8.0-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.8.0-neko-keyboard) — Retired broken intermediate builds (`v1.3.0`, `v1.4.0–v1.7.0`).
- **Resolved Android `aapt2` `.gz`-Stripping Root Cause (`AssetDataOpener.kt`):** Fixed "Not Found" dictionary lookups and broken Myanglish assets so all **335,891** offline entries (**Ornagai EN↔MY** `111,232`, **Yuttadhammo Pāḷi** `12,000`, **Open English WordNet** `212,659`) and **Hybrid Phonetic Myanglish** (`3,349` entries / `7,541` aliases) load reliably on Android.
- **Complete Guides, Arrow-Key Picker & SoundPool Audio:** Added built-in Phonetic Myanglish tables, `↓ / → / ← + Enter` candidate navigation, `CuteSoundEngine` WAV `SoundPool` audio, ANSI/ISO/JIS/Numpad hardware support, `650+` EN/MY searchable emojis, App-Aware tools, Voice STT/TTS, and Apache-2.0 **Neko Myanmar Standard (`NMS-1.0`)**.

---

## [Neko Keyboard v1.3.1] — 2026-12-04

### Added — Universal Myanmar & Pāḷi Upgrade
- [Official published release (`v1.3.1-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.3.1-neko-keyboard) — Dedicated Pāḷi Monastic (`ပါဠိ`) & Roman Pāḷi (IAST + Velthuis) layouts, 17-script Pāḷi converter, Unicode UCD 331 codepoints, SIL Myanmar3 ligatures, Yuttadhammo 12k lexicon, Ornagai+WordNet bundles, and Apple Liquid Glass companion app UI.

---

## [🧪 Alpha Nightly: Neko Connect — Cross-Platform Device Ecosystem (`v0.1.0-nightly`)] — 2026-12-04

### Added — Neko Connect (`public/connect/`, `src-tauri-connect/`, `src/services/nekoConnectSdk.ts`)
- **Unified 10-Module Continuity App (Offline-First · Zero Cloud Account):**
  1. **Neko Devices:** ECDSA P-256 cryptographic device identity, offline ISO-18004 SVG QR pairing, serverless WebRTC P2P Offer/Answer handshake, 1-click Device Revocation, and per-feature permission toggles.
  2. **Neko Share:** AirDrop-style local file and bilingual text transfer with SHA-256 verification and **Classroom / Organization Mode** broadcast.
  3. **Neko Clipboard + Privacy Guard:** Native OS clipboard bridge on macOS/Windows/Linux via Rust `arboard`, automatic OTP/token/password blocking, plus honest OS guidance for Android IME (`Neko Keyboard`) and iPadOS/iOS in-app sync.
  4. **Neko Handoff (`nekoConnectSdk.ts`):** Live continuity checkpoints synced automatically from `NekoFolio`, `NekoFrame`, `NekoGrid`, `NekoPress`, `NekoReader`, and `Neko Note` (`/neko-note/`).
  5. **Neko Sync & Offline Queue:** Conflict-free line-based document merge lab (Yjs/Automerge pattern) and persistent Offline Queue with 1-click flush on reconnect.
  6. **Neko Remote:** Presentation slide remote (`Prev`/`Next`/`Blackout`), virtual touch trackpad (`ΔX, ΔY`), media controls, and bilingual remote keyboard text relay.
  7. **Neko Notifications:** Cross-device alert feed with Do-Not-Disturb filtering and transparent Android `NotificationListenerService` vs iOS capability notice.
  8. **Neko Screen:** Live WebRTC `getDisplayMedia` screen capture & sharing plus copy-ready `scrcpy` ADB mirroring helpers for Android.
  9. **Neko Backup (Personal Cloud):** AES-256-GCM PBKDF2 encrypted ecosystem snapshot export & verified restore (`.nekoconnect.enc.json` / `.nekoconnect.json`).
  10. **Neko Library Sync & Open-Source Blueprint:** Reading progress & Neko Keyboard dictionary sync, honest 6-OS Feasibility Matrix, OWASP-aligned Security Core, 12-layer Tech Stack, 8 studied open-source projects, 4-phase rollout & hardware test matrix.
- **Native Rust & Tauri v2 LAN Engine (`src-tauri-connect/`):** Compiles cleanly for desktop & mobile targets with native UDP LAN discovery (`:47320`), HTTP LAN Relay (`:47321`), `arboard` OS clipboard, `sha2` checksums, and Downloads backup persistence — plus automated 6-OS GitHub Actions release workflow (`.github/workflows/build-neko-connect.yml`).
- **Offline PWA Service Worker Hardening (`public/sw.js`):** Isolated sub-app navigation caches so `/connect/`, `/hub/`, `/neko-note/`, and `/partnership/` cache offline independently without overwriting the root NekoFolio shell.

---

## [Neko Hub iPad `.ipa`] · [🧪 Alpha Nightly: Neko Desktop Lite Linux & Standalone Neko Note] — 2026-12-03

### Added — Neko Hub iPad / iOS (`v1.1.0`, `com.nekofolio.hub`)
- Added native Tauri v2 iPadOS / iOS package **`Neko-Hub_1.1.0_iPad.ipa`** (`2.74 MiB`, `UIRequiresFullScreen=false` Split View / Slide Over) directly to [`v1.1.0-hub`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-hub) alongside Android, Windows, macOS & Linux installers, with automated CI builds (`.github/workflows/build-neko-hub.yml` & `.github/workflows/build-neko-hub-ipa.yml`).

### Added — 🧪 Alpha Nightly (Experimental): Neko Desktop Lite Linux (`v0.3.3-nightly-lite`)
- [Official Alpha Nightly Pre-Release (`v0.3.3-nightly-lite`)](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.3-nightly-lite) — First native Linux x86_64 builds of **Neko Desktop Lite** shipping all 6 Office apps + 17 Myanmar fonts + 6-script keyboard:
  - `Neko-Desktop-Lite_0.3.3-nightly_Linux_amd64.deb` (`19.16 MiB`)
  - `Neko-Desktop-Lite_0.3.3-nightly_Linux_x86_64.AppImage` (`94.17 MiB`)

### Added — 🧪 Alpha Nightly (Experimental): Standalone Neko Note App (`v1.0.0-nightly-neko-note`)
- [Official Alpha Nightly Pre-Release (`v1.0.0-nightly-neko-note`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.0.0-nightly-neko-note) & [Live Standalone Web Studio (`/neko-note/`)](https://htetofficial.github.io/nekofolio/neko-note/):
  - **📱 Android Phone (`NekoNote_1.0.0-nightly_Android-Phone.apk`, `4.81 MiB`, `com.nekofolio.note`):** Thumb-first Material 3 Bottom Navigation (`Notes · Tasks · Sketch · Vault`), Quick Capture FAB, Android 15 safe insets, Live WYSIWYG Styles bar above Neko Keyboard, **zero Internet permission**.
  - **📲 Android Tablet (`NekoNote_1.0.0-nightly_Android-Tablet.apk`, `4.81 MiB`, `com.nekofolio.note.tablet`):** Dedicated wide-screen **Tri-Pane Studio** with side-by-side Live Editor + Split-Screen Sketch Pad and hardware keyboard shortcuts (`Ctrl+B/I/U/Z/S/N`).
  - **📲 Apple iPad (`NekoNote_1.0.0-nightly_iPad.ipa`, `1.71 MiB`, `com.nekofolio.note.ipad`):** Native Tauri v2 iPadOS Tri-Pane Studio with Split View / Slide Over and pressure-aware **Apple Pencil Sketch Canvas**.
  - **Upgraded Feature Set:** Freehand Sketch & Handwriting Canvas, Interactive Checklists + live progress bar, `[[Wiki-Links]]` & automatic Backlinks, local **AES-256-GCM Per-Note PIN Lock**, 5 Smart Bilingual Templates, Voice-to-Note dictation, Due Dates, Revision History snapshots, Archive & Recoverable Trash, `.nekonote.json` portability, and 1-tap Neko Keyboard Snippet Sync.

### Added — About & Partnership Portal Website (`/partnership/`)
- Launched interactive bilingual [About & Partnership Portal](https://htetofficial.github.io/nekofolio/partnership/) featuring the official `Neko အကြောင်း` manifesto (`Free. Open-source. Offline-first. Local-first. Myanmar-first.`), 3 visual platform comparison charts, 2 responsive `@container` tables, 7 platform lists, 5 key-difference breakdowns, Future Vision (`NekoCanvas`, `NekoLearn`, `NekoLibrary`, `NekoLingo`, `NekoStories`, `NekoConnect`), and 1-click pitch & inquiry tools.

---

## [NekoMobile v1.1.0] · [Neko Hub v1.1.0] · [Neko Keyboard v1.2.2] — 2026-12-03

### Added — NekoMobile (`v1.1.0`, `com.nekofolio.mobile`)
- [Official published release (`v1.1.0-neko-mobile`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-neko-mobile) — Native Kotlin mobile-first smartphone app for Android phones (NOT a shrunken desktop UI).
- **Live WYSIWYG Text Styles While Typing (`RichEditorController`)**: 2-tier Floating Styles Accessory Bar anchored cleanly right above Neko Keyboard (`Aa Styles`, `B`, `I`, `U`, `S̶`, `H1–H3`, `Quote`, `Code`, `Pyidaungsu/Serif/Sans/Mono`, Alignment, 8 Text Colors, 6 Pastel Highlights, Lists, Undo/Redo, Quick Dictionary Lookup & Pin to Neko Keyboard) without dismissing the keyboard.
- **Desktop-Grade Offline Dictionary Engine (`DictionaryEngine`)**: Instant starter EN↔MM dictionary + 1-tap download of all 5 Official Desktop NekoFolio Offline Packs (Ornagai EN↔MM 50K+, Open English WordNet 155K+, CC-CEDICT, JMdict, Volubilis) + custom `.tsv/.tsv.gz/.csv/.json/.txt` import + personal dictionary sync to Neko Keyboard.
- **Mobile-First Structured Databases**: Card View ↔ Horizontal Table View switcher, typed fields (`Text`, `Number`, `Select`, `Checkbox`, `Date`, `Rating ⭐`), starter templates (Reading Log, Story Cast, Expense Tracker) + CSV Import & Export.
- **Full File & Folder System**: Folders, global search, Android SAF Import (`.md`, `.txt`, `.html`, `.epub`, `.csv`) & Export (`.md`, `.html`, `.txt`, `.csv`), plus Full Vault JSON Backup & Restore.
- **Realistic Page-Flip E-Book Reader (`PageTurnReaderView`)**: Dynamic `StaticLayout` pagination, interactive finger-drag paper-peel animation with spine shadow, tap edges to flip, Scroll mode toggle, 5 eye-comfort themes (Paper/Sepia/Rose/Sage/Night), TOC, Bookmarks, Brightness slider & Quote-to-Note.
- **Smart Back Stack & Full Settings Screen**: `OnBackPressedDispatcher` navigation stack with auto-save and double-back exit confirmation + comprehensive Appearance, Writer, Reader, Keyboard Sync & Storage/Backup Settings.
- **Live Neko Keyboard OS Bridge**: Real-time OS detection, 1-tap 8-theme sync, 6-layout sync, Quick Snippet pinning & Personal Word sync.

### Added — Neko Hub & Launcher (`v1.1.0`, `com.nekofolio.hub`)
- [Official published release (`v1.1.0-hub`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-hub) — Native Material 3 Android APK + macOS `.dmg` + Windows `.exe`/`.msi` + Linux `.deb`/`.AppImage` + [Live Web Hub](https://htetofficial.github.io/nekofolio/hub/).
- **100% Native Material Design 3 Android App (`android-neko-hub/`)**: Rebuilt from scratch in Kotlin following Android Design Language (Material 3 Top App Bar, Capsule-Pill NavigationBar, Segmented Phone/Tablet switcher, Filter Chips, Pull-to-Refresh, Material Bottom Sheet Version Switcher, Android 12+ Material You Dynamic Color & 6 seasonal themes).
- **Live Auto-Discovery of New Apps**: Dynamically refreshes remote `channels.json` and scans GitHub Releases API to auto-discover brand-new Neko apps (`✨ NEW APP` badge) across Android, Web, Windows, macOS & Linux — backed by automated CI catalog sync (`.github/workflows/sync-hub-catalog.yml` + `scripts/sync-hub-catalog.mjs`).
- **Notification System**: Real Android Status Bar Push Notifications (`NotificationCompat`) + `WorkManager` periodic background sync (`1h`/`6h`/`12h`/`24h`) + In-App Notification Center (`🔔 Alerts`) + Web Browser Notification alerts for new apps and version updates.
- **Native Android PackageManager & In-App APK Installer**: Live installed-version detection, progress-bar APK downloader, SHA-256 verification & `FileProvider` system Package Installer launch.
- **3 Clear Release Channels**: `Alpha Stable` (Recommended), `Alpha Beta` (Early Preview), and `Alpha Nightly` (Experimental) with plain-language Myanmar + English user guides.

### Added & Fixed — Neko Keyboard (`v1.0.0` → `v1.2.2`, `com.nekofolio.keyboard`)
- [Official published release (`v1.2.2-neko-keyboard`)](https://github.com/htetofficial/nekofolio/releases/tag/v1.2.2-neko-keyboard) — Native Kotlin Android Phone IME Keyboard.
- **Gboard Myanmar Default + 6 Complete Layouts (0 missing characters)**: Gboard Standard (Default), Neko Smart (`ဟ ရ ဝ ယ` base row), Frozen Phone, Zawgyi-Feel Unicode Output, Phonetic ABC, and Big Cozy Keys.
- **Visual-Order Myanmar Reordering Fix (`ပ+ါ+ေ+စ = ပါစေ`)**: Leading visual `ေ` and `ြ` are never pulled backward into previous syllables while supporting both visual and logical typing orders.
- **83,000+ Offline Words Predictor + English Grammar Engine**: 65,000 Myanmar words + 4,500 bigrams (continuous space-free prediction) + 18,000 English words + offline `EnglishGrammarEngine` (`a`/`an`, subject–verb agreement, `-ing`/`V3`, modals & typo recovery).
- **16 Girly Pastel & Dark Themes + Kawaii Extras**: Animated Mini Neko Mascot, floating heart bursts, live height/font/cushion sliders, multi-touch rollover, swipe-up shift, cursor pad, fancy fonts, mini calculator & 1-tap Zawgyi→Unicode paste.
- **Live NekoMobile Bridge (`NekoMobileBridgeReceiver`)**: Strictly validated `ACTION_NEKO_SYNC` receiver for instant Theme Sync, Layout Sync, Quick Snippets & Personal Words.

### Fixed — Android 15 Edge-to-Edge Safe Insets (All 3 Android Apps)
- Fixed status bar, camera cutout/notch, bottom navigation bar, and IME keyboard overlap across **NekoMobile `v1.1.0`**, **Neko Hub `v1.1.0`**, and **Neko Keyboard `v1.2.2`** via `WindowCompat.setDecorFitsSystemWindows(window, false)` + `ViewCompat.setOnApplyWindowInsetsListener`.

---

## [Web Seasonal Updates] — 2026-12-03

### Added
- Web/PWA-only Christmas Edition: Cozy Christmas palette, snowfall, fairy lights, Santa Neko, holiday controls, bilingual holiday letter and winter journal template.
- Web portal & GitHub Pages deployment: Christmas decorations, four-platform Lite showcase, searchable 18-question FAQ, and Neko Hub Web Portal (`/hub/`).

---

## [0.3.2-lite] — 2026-12-02

[Official published release](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite) — 16:44 UTC / 23:14 Myanmar time.

### Added
- Separate Tauri Lite runtime and app identifier with six ecosystem apps and essential fonts; heavy dictionaries, OCR and SmolLM2-135M are optional downloads.
- IndexedDB-backed module storage, Vercel/Cloudflare resource fallback and in-app module manager.
- Published native installers: Apple Silicon macOS DMG, Windows x64 EXE/MSI, Android ARM64 APK and iPad IPA, plus SHA256SUMS.txt.
- CI adjustments to Tauri CLI versions and native Android/iOS build invocation. All five installers are published; installation and signing compatibility depend on the platform.

---

## [0.3.1] — 2026-12-02

### Added
- Six-app Neko Ecosystem: NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader and NekoNote.
- Start screen hub and Bento app switcher; manuscript to EPUB reader, reading quote to notes, and notes to document workflows.
- Dedicated book typesetting and e-book library, bilingual notes with checklists, tags and Markdown export.

### Fixed
- Paged.js WKWebView stylesheet/CSP compatibility, foliate-js loading and progress handling, and EPUB XHTML serialization.

---

## [0.3.0] — 2026-12-02

### Added
- Paged.js print proof and foliate-js e-book reader.
- NekoGrid charts, 35+ formula functions and improved XLSX formatting preservation.
- NekoFrame slide master, transitions, layers, object grouping, presenter notes and improved PPTX round trips.
- Modular offline packs; AES-GCM password vault, opt-in external clipboard detection, sensitive-field learning pause, HTML sanitization, ZIP safety checks and backup checksum verification.

---

## [0.2.9-alpha] — 2026-12-02 (Myanmar local date)

### Added
- Experimental NekoGrid and NekoFrame, contextual saving and floating calculator.
- Multilingual keyboard v3: English, Myanmar, Shan, Sgaw Karen, Geba Karen and Mon; visual/logical Unicode input, configurable layouts and opt-in local personal dictionary.
- Extended document formats, fonts, research browser, Track Changes and Zawgyi migration.

### Fixed
- Smart Delta shell-cache handling, CDN-transformed HTML checks, touch layout and keyboard ergonomics.

---

## [0.2.2-alpha] — 2026-12-01

### Added
- **Supercharged Find & Replace Studio (`FindReplaceStudio.tsx` + `FindHighlightExtension`)**:
  - Live inline ProseMirror match highlights (`.pm-find-match` & `.pm-find-match-active`, capped cleanly for 500-page 60fps writing), live match counter, and clickable match context list preview.
  - Myanmar Unicode Smart Match (`မြန် Smart` handling both combining-order sequences with 1:1 offset fidelity), Match Case (`Aa`), Whole Word (EN + MY), Safe Regular Expressions with capture groups (`$1`), **In Selection Only** (`✂ Selection` with live selection-bounds delta tracking), **Preserve Case** (`AB→ab`), Quick Cleanup Presets, and Recent Searches.
  - Atomic single-step-undoable (`⌘Z` / `Ctrl+Z`) ProseMirror Replace & Replace All preserving all rich formatting, plus automatic selection seeding from both `⌘F`/`⌘H` and `Edit → Find & Replace`.
- **Rich Single-Row Web Bottom Status Bar**:
  - Brought the full macOS Studio status bar (`Page 1 of N | Paper · Orientation · Margins | +Page | Words | Chars | Language | ✓ MY+EN OK | 🐱 Cozy Buddy | ✓ A11y OK | Save | Dock | Comfort | View Modes | Zen | Full Display | ? Guide | Zoom Slider`) cleanly to all Web versions (Desktop, Laptop, iPad, Tablet, Phone) in a single non-wrapping, touch-swipeable bar with zero overlap.
- **Calm, Uncluttered Zen Writing Sanctuary**:
  - Fixed Zen Mode chrome selectors so `.ribbon-wrap`, `.page-ruler`, `.word-statusbar`, `.doc-tabs-strip`, `.page-header-bar`, and `.page-footer-bar` truly hide for pure distraction-free writing.
  - Added **Narrow / Book / Wide** reading widths, live reading time (`~Xm`), unified 4-tone paper & backdrop palettes (**Cream / White / Sepia / Night**), Full Display toggle, and auto-fading HUD.
- **True Full Display Mode + Floating Exit Pill**:
  - Requests native Browser Fullscreen (`requestFullscreen` / `webkitRequestFullscreen`) or Tauri native window fullscreen (`setFullscreen`) with graceful immersive fallback on iPhone Safari, `F11` / `⇧⌘F` / `Esc` shortcuts, and a glass floating **`● Full Display | ↙ Exit Full Display · ထွက်မည် [Esc]`** pill nested cleanly in the tab bar with zero overlap.
- **Device-Aware "User Guide for This Device" Modal (`DeviceGuideModal.tsx`)**:
  - Automatically detects 8 device profiles (`Apple iPad`, `Apple iPhone`, `macOS Desktop App`, `macOS Web`, `Windows`, `Android Tablet`, `Android Phone`, `Linux`), browser, viewport, touch/keyboard capabilities, and PWA install status.
  - Bilingual (Both / မြန်မာ / EN) switcher, device preview tabs, tailored shortcuts, 1-click Try buttons, and native `<dialog closedby="any">` with Safari 15–18 fallbacks.
- **Live Web/PWA Update Notification Banner & Quick Recovery Tips (`SW v2.2.0`)**:
  - Older cached Web/PWA sessions automatically detect newer server builds via `offline-manifest.json` + `SW v2.2.0` (`NEKO_SW_UPDATE_READY`) and display a bilingual **New Update Ready** banner with 1-tap non-destructive `🔄 Update Now` (preserves IndexedDB manuscripts/settings while refreshing shell caches).
  - Added bilingual PWA recovery guidance (swipe-close from Recent Apps & reopen, or remove and re-add to Home Screen) in the Update Banner, About Modal, Device Guide, and HTML Boot Shield.

### Fixed — Real iPad PWA & Cross-Modal Ergonomics Audit
- **iPad Touch Keyboard Workspace & Never-Stuck Floating Quick Bar**: Fixed stale `--vk-offset` leaving `.tablet-quick-bar` floating under the ruler after keyboard dismissal; auto-compacts non-essential top chrome while the iPad Touch Keyboard is actively open and auto-scrolls the caret into view so multiple paragraphs stay clearly visible above the keyboard.
- **iPad `File | Edit | Insert | View | Tools | Help` MenuBar Clipping**: Portaled `MenuBar` dropdowns, tablet backdrop, and phone bottom sheet (plus `TiptapEditor` Built-in Context Menu) via `createPortal(..., document.body)` so WebKit `overflow-y: hidden` / `-webkit-overflow-scrolling: touch` never clips dropdowns inside the menubar capsule.
- **iPad PWA Viewport & Safe-Area Lock**: Locked tablet/phone `.studio-layout` to `position: fixed; inset: 0; max-height: 100dvh` with `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` and outer `window.scrollTo(0, 0)` guard so text selection never pushes `.topbar` under the iPadOS clock bar or clips `.word-statusbar`.
- **Multi-Size Tablet Layouts & Built-in Touch Editing Dock**: Fixed iPad 7th Gen Landscape (`1080×810`) ribbon scroll chevron overlap, Clean UI icon contrast, tablet tier sizing (`mini`/`standard`/`pro`), and iOS system callout collision avoidance.
- **StartScreen Sidebar Overlap on iPad**: Prevented horizontal overflow inside `.backstage-main` and constrained `.theme-quick-strip` so the left pink sidebar never covers Dashboard content.
- **Global Modal Scrolling & Z-Index Layering (30+ Modals)**: Fixed `AboutModal` and all `.modal-card` / `.modal-body-stack` modals failing to scroll on iPad/mobile screens; raised `.modal-backdrop` (`z-index: 1200`), `.dict-modal-backdrop` (`1250`), `.showcase-screen` (`1180`), and all Ribbon/Editor popovers (`1420–1450`) above tablet overlay drawers, Find Studio, and Zen HUD; fixed `WordRibbon` `View → Reading Comfort` click bubbling.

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
