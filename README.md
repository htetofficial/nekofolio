# NekoFolio

**100% Offline-First Bilingual Myanmar (မြန်မာ) & English Word Processor, Book Publishing Studio, Academic Research Workspace & Live Neko Companion**

[![Status: Alpha](https://img.shields.io/badge/Status-Alpha%20v0.2.0--alpha%20(Work%20in%20Progress)-f59e0b)](#)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-7162D9)](./LICENSE)
[![Vercel Web App (Myanmar No-VPN)](https://img.shields.io/badge/Vercel%20Web%20App%20(🇲🇲%20No--VPN)-inkwell--studio--ten.vercel.app-000000?logo=vercel&logoColor=white)](https://inkwell-studio-ten.vercel.app)
[![Cloudflare Web App](https://img.shields.io/badge/Cloudflare%20Web%20App%20(Mirror)-nekofolio.pages.dev-F38020?logo=cloudflarepages&logoColor=white)](https://nekofolio.pages.dev)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Website%20(Mirror)-htetofficial.github.io%2Fnekofolio-24292F?logo=github&logoColor=white)](https://htetofficial.github.io/nekofolio/)
[![macOS Release](https://img.shields.io/badge/macOS%20Desktop-v0.2.0--alpha%20.dmg-000000?logo=apple&logoColor=white)](https://github.com/htetofficial/nekofolio/releases)

> [!NOTE]
> **🧪 Alpha Preview (`v0.2.0-alpha`) — Work in Progress / စမ်းသပ်အဆင့်**
>
> **English:** NekoFolio is actively being developed and is still in **Alpha**. Minor bugs or unfinished edges may occur — please keep exported backups (`.docx` / `.nekofolio.json`) of important manuscripts and share feedback on [GitHub Issues](https://github.com/htetofficial/nekofolio/issues).
>
> **မြန်မာ:** NekoFolio သည် လက်ရှိတွင် **Alpha စမ်းသပ်ဗားရှင်း (`v0.2.0-alpha`)** အဆင့်သာဖြစ်ပြီး တည်ဆောက်တိုးချဲ့နေဆဲဖြစ်ပါသည်။ အရေးကြီးစာဖိုင်များကို `.docx` သို့မဟုတ် `.nekofolio.json` Backup ပုံမှန်သိမ်းထားပေးပြီး အကြံပြုချက်များ ပေးပို့နိုင်ပါသည်။

---

## 🌐 Live 100% Offline Web App & Desktop Downloads

- **🇲🇲 Primary Web App — Myanmar No-VPN (Vercel):** **[https://inkwell-studio-ten.vercel.app](https://inkwell-studio-ten.vercel.app)** — *မြန်မာနိုင်ငံမှ VPN မပါဘဲ တိုက်ရိုက်ဝင်သုံးနိုင်သည် (Smart Delta Offline PWA v2)*
- **☁️ Global Mirror (Cloudflare Pages):** **[https://nekofolio.pages.dev](https://nekofolio.pages.dev)** *(VPN may be required in Myanmar)*
- **🐙 Global Mirror (GitHub Pages):** **[https://htetofficial.github.io/nekofolio/](https://htetofficial.github.io/nekofolio/)** *(VPN may be required in Myanmar)*
- **🍎 macOS Desktop Installers (Apple Silicon `.dmg`):**
  - Latest: **[Download `NekoFolio_0.2.0_aarch64.dmg` (`v0.2.0-alpha`)](https://github.com/htetofficial/nekofolio/releases/tag/v0.2.0)**
  - Previous Releases Archive (Preserved): **[All Releases (`v0.1.0-alpha`, `v0.2.0-alpha`)](https://github.com/htetofficial/nekofolio/releases)**

---

## ⚡ Smart Delta Resumable Offline System (New in `v0.2.0-alpha`)

NekoFolio keeps its **Full Offline Studio identity** while making downloads fast, gentle on bandwidth, and non-blocking:

1. **Editor Ready First (~17.5 MB Tier 1)**: Writing unlocks **immediately** as soon as Core Editor + all 17 publication & Myanmar Unicode fonts finish caching — no waiting for heavy models before typing!
2. **Background Auto-Sync (Tier 2 & Tier 3)**: All 5 offline dictionaries (`957,710` entries), Myanmar 68.5k spellcheck, Harper WASM grammar, 14 Neko voices, Tesseract v7 Myanmar+English OCR, and SmolLM2-135M GGUF Local AI finish silently in the background (with Data Saver awareness).
3. **Download Once · Delta-Only Updates (~98% Bandwidth Saved)**: Every file is tracked by SHA-256 hash inside one persistent cache (`nekofolio-smart-assets-v2`). Future updates fetch **only changed files (~2–3 MB)** instead of re-downloading 236 MB!
4. **100% Resumable & Auto-Updating**: Interrupted downloads resume exactly where they stopped (never restarting from 0%), and Service Worker v2.0.0 guarantees cached users automatically receive new builds via a 1-click Reload notice.

---

## 📸 🍎 macOS Desktop App Screenshots (`v0.2.0-alpha`)

> **Note / မှတ်ချက်:** All 12 screenshots below are captured directly from the **native macOS Desktop App (`NekoFolio_0.2.0_aarch64.dmg`)** — *not* the Web App.
> ဤပုံ ၁၂ ပုံအားလုံးသည် **macOS Desktop App (`v0.2.0-alpha`)** မှ တိုက်ရိုက်ရိုက်ကူးထားသော ပုံများဖြစ်ပါသည် (Web App ပုံများမဟုတ်ပါ)။

<p align="center">
  <img src="public/screenshots/01-macos-dashboard-cozy.jpg" alt="NekoFolio macOS Desktop Start Screen Dashboard (Matcha Milk)" width="100%" />
  <br />
  <em>🍎 macOS Desktop App — Start Screen Dashboard (Matcha Milk Theme · 20 Swatches · Quick Formats · 5 SQLite Dicts 304.8 MB)</em>
</p>

| 🍎 macOS App — Clean Minimal UI Dashboard | 🍎 macOS App — Myanmar Writing Desk + Live Neko |
| :---: | :---: |
| ![macOS Clean Minimal UI Dashboard](public/screenshots/02-macos-dashboard-clean-ui.jpg) | ![macOS Myanmar Writing Desk](public/screenshots/03-macos-myanmar-writing-desk.jpg) |

| 🍎 macOS App — Clean Minimal Editor Canvas | 🍎 macOS App — 5-Language Dictionary (Sense-Disambiguated Synonyms) |
| :---: | :---: |
| ![macOS Clean Minimal Editor](public/screenshots/04-macos-clean-editor.jpg) | ![macOS Offline Dictionary By Word Sense](public/screenshots/05-macos-dictionary-sense-disambiguation.jpg) |

| 🍎 macOS App — Floating Quick-Format & Lookup Bar | 🍎 macOS App — Two-Column Word-Grade Context Menu |
| :---: | :---: |
| ![macOS Floating Selection Toolbar](public/screenshots/06-macos-selection-toolbar.jpg) | ![macOS Rich Context Menu](public/screenshots/07-macos-context-menu.jpg) |

| 🍎 macOS App — 500-Page Performance Benchmarks (`1.00 ms` p95 Edit!) | 🍎 macOS App — Bilingual Welcome Tutorial & Finder Integration |
| :---: | :---: |
| ![macOS 500-Page Benchmarks](public/screenshots/08-macos-performance-benchmarks.jpg) | ![macOS Welcome Tutorial](public/screenshots/09-macos-welcome-tutorial.jpg) |

| 🍎 macOS App — Cozy Desk with Floating Studio Bar | 🍎 macOS App — Built-in Interactive Guide & Comparisons |
| :---: | :---: |
| ![macOS Cozy Desk & Floating Dock](public/screenshots/10-macos-cozy-dock-desk.jpg) | ![macOS Interactive App Guide](public/screenshots/11-macos-app-guide-showcase.jpg) |

<p align="center">
  <img src="public/screenshots/12-macos-support-donate-share.jpg" alt="NekoFolio macOS Support, Donate & Share Panel" width="580" />
  <br />
  <em>🍎 macOS Desktop App — Transparent Support, Voluntary Donation &amp; 1-Click Share Panel</em>
</p>

---

## ✨ Key Highlights (`v0.2.0-alpha`)

- **🇲🇲 Myanmar Language Engine (ICU `Intl.Segmenter("my")` + 68.5k Lexicon)**: Browser-native ICU Myanmar word & sentence segmentation for accurate bilingual word counts, canonical Myanmar Unicode combining normalization, 68,506-word spellcheck, Zawgyi → Unicode auto-repair, and 17 bundled publication & Myanmar Unicode fonts (`Pyidaungsu`, `Padauk`, `Noto Myanmar`, `Myanmar3`, `EB Garamond`, `Lora`, `Inter`, `JetBrains Mono`, `KaTeX`).
- **📖 5-Language Offline Dictionaries (`957,710` Entries) with WordNet Synset Disambiguation**:
  - Ornagai EN↔MY, Open English WordNet 2025+, Volubilis TH↔EN, CC-CEDICT ZH↔EN, and EDICT2 JA↔EN.
  - Synonyms are strictly separated by WordNet word sense (`synsetId`), isolating archaic/historical senses from modern academic usage, with UN-aligned legal precision in academic examples.
- **🚀 500-Page Manuscript Performance Architecture**: ProseMirror JSON-first model, Incremental Pagination (`WeakMap` + prefix reuse), CSS `content-visibility` virtualization, off-main-thread Dictionary & Proofing Web Workers, Dexie v4 incremental IndexedDB saves, and live **Core Web Vitals (`INP`, `LCP`, `CLS`, `FCP`)** Benchmark Inspector.
- **🎓 Academic Research & Publishing Studio**:
  - 14-tab Word Ribbon, 28 Styles, 22 Cover Pages, 24 Table Themes, Footnotes & Endnotes, 3-Zone Headers & Footers, KaTeX Math, and 10 offline export formats (`.docx`, `.pdf`, `.epub`, `.odt`, `.rtf`, `.tex`, `.html`, `.md`, `.txt`, `.xml`).
  - **Offline EPUB 3.3 6-Point Validator** runs automatically on every `.epub` export.
  - **Zotero 7 Local API (`127.0.0.1:23119`)** sync, Crossref DOI lookup, APA/Chicago/MLA/IEEE/Vancouver/Harvard CSL styles, and native offline `.ris` / `.bib` / `.csl.json` import & export.
- **⚙️ Redesigned 10-Category Settings**: Native `<dialog closedby="any">`, bilingual Myanmar+English `MiniSearch`, Visual Theme Preview Cards vs Workspace Profiles, Undo Last Change, Deep Links (`#setting=<key>`), Safe Mode, and optional **View → Show Margin Guides** toggle.
- **🧠 Local Offline AI, OCR & Speech Dictation**: Bundled `SmolLM2-135M` (Web `wllama`) / `SmolLM2-360M` (macOS `llama.cpp`), Tesseract v7 Myanmar+English OCR WASM, and Speech-to-Text dictation.
- **🌈 Inclusive, Adaptive & Joyful**: 20 accessible themes (including Coquette, Matcha, Midnight Aurora, Pride 🏳️‍🌈, Transgirl Blossom 🏳️‍⚧️), optional Clean Minimal UI, adaptive Phone / Tablet / Windows / macOS layouts, and animated Neko desk companion (14 offline voices).

---

## 📚 Project Documentation

| Document | Purpose |
| --- | --- |
| **[LICENSE](./LICENSE)** | Apache License 2.0 for NekoFolio's original source code |
| **[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)** | Complete license audit & attributions for bundled binaries (Pandoc GPL-2.0+, Typst, llama.cpp), fonts (SIL OFL), dictionaries (CC BY / CC BY-SA), and AI/OCR models |
| **[PRIVACY.md](./PRIVACY.md)** | 100% Local-First Privacy Policy & transparent list of optional network actions |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | Modular system design (ProseMirror JSON, Incremental Pagination, Workers, Smart Delta PWA v2, Rust Desktop) |
| **[ROADMAP.md](./ROADMAP.md)** | Shipped features & future milestones (`Paged.js`, `Typst.ts`, `Foliate.js`, `OpenOOXML`, Windows/Linux builds) |
| **[CHANGELOG.md](./CHANGELOG.md)** | Detailed release notes per version |
| **[CONTRIBUTING.md](./CONTRIBUTING.md)** | Developer setup, PR checklist & Myanmar linguistic accuracy guidelines |
| **[SECURITY.md](./SECURITY.md)** | Private security reporting & local-first security boundaries |

---

## 💝 Support, Donate & Share NekoFolio (အလှူခံနှင့် မျှဝေပေးရန်)

NekoFolio is built independently in Myanmar by **Htet (She/Her)** and stays **100% Free, Ad-Free, Zero Subscription, and Zero Login**.

- **Why voluntary support helps (လိုအပ်ချက်များ)**:
  - 🌐 **Web Hosting & Bandwidth** for Myanmar No-VPN access and offline AI/OCR/font delivery
  - 🍎 **Apple Developer Account (\$99/year) & Windows Code Signing** to notarize official desktop installers
  - 💻 **Cross-Device Testing Hardware** (macOS, Windows, Android phones & tablets)
  - 📚 **Myanmar NLP, Dictionaries & Book Publishing Templates**
- **How to donate (Email မှ လှမ်းမေးမြန်းရန်)**: Email **[`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com?subject=Support%20%2F%20Donate%20to%20NekoFolio)** for KBZPay / WavePay / Bank / International transfer details.
- **Can't donate? Share & Spread the Word! (မျှဝေ/ကြော်ငြာပေးခြင်းဖြင့် ကူညီနိုင်ပါသည် 📣)**: Share NekoFolio on Facebook, Telegram, Messenger, or with students, writers & book clubs — and ⭐ star this repository on GitHub!

---

## 🛠️ Local Development & Build

```bash
# 1. Install dependencies & run Web dev server
pnpm install
pnpm dev

# 2. Build production Web PWA (generates v2 Smart Delta offline-manifest.json)
pnpm build
pnpm preview

# 3. Build macOS Desktop App (.dmg + .app)
# (Place optional binaries/models/dicts in src-tauri/resources/ — see src-tauri/resources/README.md)
pnpm tauri build --bundles dmg,app
```
