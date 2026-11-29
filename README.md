# Inkwell Studio

**100% Offline-First Bilingual Myanmar (မြန်မာ) & English Word Processor, Book Publishing Studio, Dictionary & Live Neko Workspace**

[![Vercel Web App (Myanmar No-VPN)](https://img.shields.io/badge/Vercel%20Web%20App%20(🇲🇲%20No--VPN)-inkwell--studio--ten.vercel.app-000000?logo=vercel&logoColor=white)](https://inkwell-studio-ten.vercel.app)
[![Cloudflare Web App](https://img.shields.io/badge/Cloudflare%20Web%20App%20(Mirror)-inkwell--studio--7xh.pages.dev-F38020?logo=cloudflarepages&logoColor=white)](https://inkwell-studio-7xh.pages.dev)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Website%20(Mirror)-htetofficial.github.io%2Finkwell--studio-24292F?logo=github&logoColor=white)](https://htetofficial.github.io/inkwell-studio/)
[![macOS Release](https://img.shields.io/badge/macOS%20Desktop%20App-Releases-000000?logo=apple&logoColor=white)](https://github.com/htetofficial/inkwell-studio/releases/latest)
[![License](https://img.shields.io/badge/Open%20Source-Public%20Repo-ec4899)](#)

---

## 🌐 Live 100% Offline Web App & Website

- **🇲🇲 Primary Web App — Myanmar No-VPN (Vercel):** **[https://inkwell-studio-ten.vercel.app](https://inkwell-studio-ten.vercel.app)** — *မြန်မာနိုင်ငံမှ VPN မပါဘဲ တိုက်ရိုက်ဝင်သုံးနိုင်သည် (Direct access in Myanmar without VPN · 100% Offline PWA)*
- **☁️ Global Mirror (Cloudflare Pages):** **[https://inkwell-studio-7xh.pages.dev](https://inkwell-studio-7xh.pages.dev)** *(VPN may be required in Myanmar)*
- **🐙 Global Mirror (GitHub Pages):** **[https://htetofficial.github.io/inkwell-studio/](https://htetofficial.github.io/inkwell-studio/)** *(VPN may be required in Myanmar)*
- **🍎 macOS Desktop Installer (Apple Silicon `.dmg`):** **[Download `Inkwell-Studio_0.1.0_aarch64.dmg`](https://github.com/htetofficial/inkwell-studio/releases/download/v0.1.0/Inkwell-Studio_0.1.0_aarch64.dmg)**

---

## 📸 Screenshots

<p align="center">
  <img src="public/screenshots/01-dashboard-start.jpg" alt="Inkwell Studio Start Screen Dashboard" width="100%" />
  <br />
  <em>Start Screen Dashboard — 20 Instant Themes, Quick Formats (.docx/.odt/.rtf/.txt/.md/.html), Quick Access Folders &amp; Templates</em>
</p>

| Writing Desk (14-Tab Word Ribbon + Live Neko) | 284-Page Novel Proofing (78,449 Words + Inline Spell/Grammar) |
| :---: | :---: |
| ![Inkwell Studio Writing Desk](public/screenshots/02-writing-studio.jpg) | ![284-Page Novel Proofing](public/screenshots/03-novel-proofing.jpg) |

| 5-Language Offline Dictionary (957,710 Entries + Synonyms) | Floating Quick-Format, Lookup & Paraphrase Bar |
| :---: | :---: |
| ![Offline 5-Language Dictionary](public/screenshots/04-offline-dictionary.jpg) | ![Floating Selection Toolbar](public/screenshots/05-selection-toolbar.jpg) |

| 30-Category Settings & 20 Visual Themes (Matcha Milk) | Cozy Kitty Startup Splash |
| :---: | :---: |
| ![Studio Settings & Themes](public/screenshots/06-settings-themes.jpg) | ![Cozy Startup Splash](public/screenshots/07-cozy-splash.png) |

---

When you visit the Website for the first time, Inkwell Studio displays a live **Offline Download Progress Screen (`0% → 100%`)** alongside real screenshots and an interactive guide explaining the Studio. Once all 5 offline packs reach **100%**, everything is stored inside your browser's **Service Worker Cache + IndexedDB** — you can turn off Wi-Fi / Mobile Data and continue writing completely offline:

1. **Core Studio & Word/MD Editor** (Tiptap + CodeMirror, paginated A4/Book layout, 28 styles, 20 themes, **all 10 real offline export formats**: `.docx`, `.pdf`, `.epub`, `.html`, `.odt`, `.rtf`, `.tex`, `.md`, `.txt`, `.xml`)
2. **11 Myanmar Unicode & Math Fonts** (Pyidaungsu, Padauk, Noto Sans/Serif Myanmar, Myanmar3 + KaTeX)
3. **14 Studio-Normalized Live Neko Voice Clips & Icons**
4. **All 5 Offline Dictionaries (957,710 Entries!)** — Ornagai EN↔MY, Open English WordNet (+ Synonyms), Volubilis TH↔EN, CC-CEDICT ZH↔EN, and EDICT2 JA↔EN
5. **Myanmar 68,506-Word Spellchecker, Zawgyi Auto-Repair, Offline Browser AI Assistant, 3-Engine WordNet Paraphraser, Harper WASM Grammar, Browser Read Aloud TTS & Local Version History**

---

## ✨ Key Highlights

- **🇲🇲 Built for Myanmar & Bilingual Writers**: 68,506-word Myanmar lexicon spellchecker, Zawgyi → Unicode auto-repair, Pyidaungsu/Padauk/Noto Sans/Serif auto-font pairing, and Burmese/English/Bilingual UI switching.
- **📖 Offline Dictionaries (All 5 Languages — 957,710 Entries)**:
  - **Web App**: All 5 compressed offline dictionaries (`957,710` entries: Ornagai EN↔MY, Open English WordNet + Synonyms, Volubilis TH↔EN, CC-CEDICT ZH↔EN, EDICT2 JA↔EN) cached locally inside your browser.
  - **macOS Desktop App**: 5 full native SQLite FTS5 dictionaries (300+ MB: Ornagai EN↔MY, OEWN WordNet, Volubilis TH↔EN, CC-CEDICT ZH↔EN, EDICT2 JA↔EN).
- **✍️ Publishing & Academic Tools**: 14-tab Word Ribbon, 28 Built-in Styles (with double-click Style Studio), 22 Cover Pages, 24 Table Themes (per-table independent styling), Footnotes & Endnotes Studio, 3-Zone Header & Footer Studio, Custom Line Spacing, Watermarks, Text Wrapping, Drag-to-Move Shapes/Objects, Citation Manager, and 43 Keyboard & Trackpad Shortcuts.
- **🌈 20 Curated Themes**: Including **Sakura Milk**, **Matcha Latte**, **Midnight Aurora**, **Transgirl Blossom 🏳️‍⚧️🎀**, **Lesbian Sunset 🧡🩷**, and **Pride 🏳️‍🌈**, all guarded for accessible contrast.
- **🐱 Live Desk Companion Cats & 14 Neko Voices**: Toggleable animated desk cats with 14 offline Neko vocalizations, Zen Mode auto-silence, and volume controls.
- **🍎 macOS Native Desktop Build (Tauri v2 + Rust)**: Bundles **Typst 0.15.1**, **Pandoc 3.14**, **WordCraft CLI**, **SmolLM2 GGUF Local AI**, native Finder Save/Save As, and local Git versioning. Download from **[GitHub Releases](https://github.com/htetofficial/inkwell-studio/releases/latest)**.

---

## 🛠️ Local Development & Build

### Prerequisites
- Node.js 20+ & `pnpm`
- (Optional, for Desktop build) Rust toolchain + Tauri v2 CLI

### Run Web App Locally
```bash
pnpm install
pnpm dev
```

### Build Production Web Bundle (with `offline-manifest.json` + PWA Service Worker)
```bash
pnpm build
pnpm preview
```

### Build macOS Desktop App
Place optional desktop binaries/models/dictionaries in `src-tauri/resources/` (see [src-tauri/resources/README.md](src-tauri/resources/README.md)), then run:
```bash
pnpm tauri build --bundles dmg,app
```
