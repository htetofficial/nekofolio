# NekoFolio Roadmap

> NekoFolio is currently in **Alpha (`v0.2.0-alpha`)** — free, open-source, and actively evolving for Myanmar and global writers.

---

## ✅ Shipped — `v0.2.0-alpha` (Current)

- **Smart Delta Resumable Offline Web PWA v2**: Single persistent cache (`nekofolio-smart-assets-v2`), per-file SHA-256 delta updates (~98% bandwidth saved), zero-restart resume, Tier-1 Editor-first instant launch, and SW v2.0.0 Network-First HTML auto-updates.
- **500-Page Performance Architecture**: ProseMirror JSON-first model, Incremental Pagination (`WeakMap` + prefix reuse), CSS `content-visibility` virtualization, Dexie v4 incremental IndexedDB saves, dedicated Dictionary & Proofing Web Workers, and live Core Web Vitals (`INP`, `LCP`, `CLS`) Benchmark Inspector.
- **Redesigned 10-Category Settings UI/UX**: Native `<dialog closedby="any">`, 3-level progressive disclosure, bilingual Myanmar+English `MiniSearch` (keyboard-order tolerant), Visual Theme Cards vs Workspace Profiles, Offline & Backup Manager, Undo & Deep Links (`#setting=<key>`).
- **Linguistic & Academic Accuracy**: WordNet Synset-Based Sense Disambiguation (separating modern & archaic senses across Web, Desktop Rust SQLite & Paraphraser), UN legal-precision `ethnic cleansing` refinement, Browser-native ICU `Intl.Segmenter("my")` Myanmar Word & Sentence Segmentation, Offline EPUB 3.3 6-point validator, and Zotero Local API + native `.ris` / `.bib` / `.csl.json` import/export.
- **Clean Margin Focus Fix**: Disabled full-canvas `.ProseMirror` blue focus outline by default with an optional 1-click **View → Show Margin Guides** toggle.
- **Transparent Open-Source Governance & Support**: Apache-2.0 `LICENSE`, complete `THIRD_PARTY_NOTICES.md`, `PRIVACY.md`, `SECURITY.md`, `ARCHITECTURE.md`, and transparent Support/Donate/Share panel.

---

## 🔜 Near-Term — `v0.3.0-alpha` (Publishing & Print Craft)

- **Paged.js Print Preview Mode**: Dedicated book-layout print preview (running headers/footers, page counters, footnotes, bleed/crop marks) without replacing live editor speed.
- **Foliate.js Built-In E-Book Preview**: Inspect exported `.epub` books live inside NekoFolio before publishing.
- **Expanded Research Workspace**: Literature review tags, citation notes, and PDF highlight/annotation panel.
- **Myanmar NLP Benchmarking**: Evaluate `myWord` and `mmTokenizer` segmentation benchmarks alongside ICU `Intl.Segmenter("my")` and Rust `ICU4X`.

---

## 🔭 Mid-Term — `v0.4.0-beta` (Cross-Platform & DOCX Fidelity)

- **Experimental DOCX Fidelity Branch**: Benchmark `OpenOOXML` / `OpenDoc` against current Mammoth + `docx` round-trip engine specifically for Myanmar scripts, complex tables, images, and footnotes.
- **Typst.ts (Web WASM)**: Bring desktop-grade Typst academic PDF typesetting directly into the offline Web App.
- **Windows & Linux Desktop Installers**: Native Tauri v2 `.exe` / `.msi` and `.AppImage` / `.deb` builds.
- **Apple Developer Notarization & Windows Code Signing**: Funded by community donations to eliminate Gatekeeper / SmartScreen warnings.

---

## 🌟 Long-Term — `v1.0.0` (Stable Production Release)

- Real-world usability testing with Myanmar writers, students, and academic authors.
- Optional local semantic search / manuscript embeddings (evaluated carefully for model license, Myanmar accuracy, RAM, and download footprint).
- Automated CI regression suite (500-page pagination, Myanmar NLP, DOCX round-trip, EPUB3 validation, WCAG 2.2 accessibility).

---

## 🌐 Future Vision — Decentralized Distribution & Resilient Access

NekoFolio aims to remain accessible even when individual hosting providers, domains, or download servers become unavailable, while preserving its free, offline-first and privacy-focused identity.

- **BitTorrent & Magnet Links**: Explore peer-to-peer distribution of official desktop installers, source archives, and redistributable offline resource bundles.
- **IPFS & Independent Mirrors**: Evaluate content-addressed distribution of the Web App and public release assets, supported by independent seeders and pinning nodes.
- **WebTorrent & Resumable Offline Packs**: Explore optional peer-assisted downloads for dictionaries, fonts, OCR and AI resources to reduce dependence on centralized bandwidth.
- **Signed Releases & Secure Updates**: Require authenticated release manifests, digital signatures and integrity verification before installing peer-distributed software or resources.
- **Privacy & User Control**: Keep private manuscripts and personal data outside public distribution networks; make seeding opt-in and disclose peer IP exposure and bandwidth usage.
- **Standalone Offline Editions**: Preserve local installation and sharing options for communities facing unreliable connectivity or hosting disruptions.

These are planned research and development goals, not currently shipped features. Availability will depend on peer participation, browser compatibility, security testing, resource licensing and community support. No fixed release date is promised.
