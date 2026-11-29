# NekoFolio

**100% Offline-First Bilingual Myanmar (မြန်မာ) & English Word Processor, Book Publishing Studio, Dictionary & Live Neko Workspace**

[![Status: Alpha](https://img.shields.io/badge/Status-Alpha%20v0.1.0--alpha%20(Work%20in%20Progress)-f59e0b)](#)
[![Vercel Web App (Myanmar No-VPN)](https://img.shields.io/badge/Vercel%20Web%20App%20(🇲🇲%20No--VPN)-inkwell--studio--ten.vercel.app-000000?logo=vercel&logoColor=white)](https://inkwell-studio-ten.vercel.app)
[![Cloudflare Web App](https://img.shields.io/badge/Cloudflare%20Web%20App%20(Mirror)-nekofolio.pages.dev-F38020?logo=cloudflarepages&logoColor=white)](https://nekofolio.pages.dev)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Website%20(Mirror)-htetofficial.github.io%2Fnekofolio-24292F?logo=github&logoColor=white)](https://htetofficial.github.io/nekofolio/)
[![macOS Release](https://img.shields.io/badge/macOS%20Desktop%20App-Alpha%20Releases-000000?logo=apple&logoColor=white)](https://github.com/htetofficial/nekofolio/releases/latest)
[![License](https://img.shields.io/badge/Open%20Source-Public%20Repo-ec4899)](#)

> [!NOTE]
> **🧪 Early Alpha Version (`v0.1.0-alpha`) — Work in Progress / မပြည့်စုံသေးသော စမ်းသပ်အဆင့်**
>
> **English:** NekoFolio is currently in **Alpha** and still actively under development. It is not yet complete — minor bugs, layout quirks, or unfinished features may still appear. Please keep exported backups (`.docx` / `.md`) of important work and report issues or ideas via [GitHub Issues](https://github.com/htetofficial/nekofolio/issues).
>
> **မြန်မာ:** NekoFolio သည် လက်ရှိတွင် **Alpha စမ်းသပ်ဗားရှင်း (`v0.1.0-alpha`)** အဆင့်သာဖြစ်ပြီး အပြည့်အစုံ မပြီးပြတ်သေးပါ။ တည်ဆောက်ပြုပြင်နေဆဲဖြစ်၍ မပြည့်စုံသေးသော အပိုင်းများနှင့် Error အသေးစားများ ရှိနိုင်ပါသဖြင့် အရေးကြီးစာဖိုင်များကို Backup/Export ပုံမှန်သိမ်းထားပေးပြီး အကြံပြုချက်များ ပေးပို့နိုင်ပါသည်။

---

## 🌐 Live 100% Offline Web App & Website

- **🇲🇲 Primary Web App — Myanmar No-VPN (Vercel):** **[https://inkwell-studio-ten.vercel.app](https://inkwell-studio-ten.vercel.app)** — *မြန်မာနိုင်ငံမှ VPN မပါဘဲ တိုက်ရိုက်ဝင်သုံးနိုင်သည် (Direct access in Myanmar without VPN · 100% Offline PWA)*
- **☁️ Global Mirror (Cloudflare Pages):** **[https://nekofolio.pages.dev](https://nekofolio.pages.dev)** *(VPN may be required in Myanmar)*
- **🐙 Global Mirror (GitHub Pages):** **[https://htetofficial.github.io/nekofolio/](https://htetofficial.github.io/nekofolio/)** *(VPN may be required in Myanmar)*
- **🍎 macOS Desktop Installer (Apple Silicon `.dmg`):** **[Download `NekoFolio_0.1.0_aarch64.dmg`](https://github.com/htetofficial/nekofolio/releases/latest)**

---

## 📸 Screenshots

<p align="center">
  <img src="public/screenshots/01-dashboard-start.jpg" alt="NekoFolio Start Screen Dashboard" width="100%" />
  <br />
  <em>Start Screen Dashboard — 20 Instant Themes, Quick Formats (.docx/.odt/.rtf/.txt/.md/.html), Quick Access Folders &amp; Templates</em>
</p>

| Writing Desk (14-Tab Word Ribbon + Live Neko) | 284-Page Novel Proofing (78,449 Words + Inline Spell/Grammar) |
| :---: | :---: |
| ![NekoFolio Writing Desk](public/screenshots/02-writing-studio.jpg) | ![284-Page Novel Proofing](public/screenshots/03-novel-proofing.jpg) |

| 5-Language Offline Dictionary (957,710 Entries + Synonyms) | Floating Quick-Format, Lookup & Paraphrase Bar |
| :---: | :---: |
| ![Offline 5-Language Dictionary](public/screenshots/04-offline-dictionary.jpg) | ![Floating Selection Toolbar](public/screenshots/05-selection-toolbar.jpg) |

| 30-Category Settings & 20 Visual Themes (Matcha Milk) | Cozy Kitty Startup Splash |
| :---: | :---: |
| ![Studio Settings & Themes](public/screenshots/06-settings-themes.jpg) | ![Cozy Startup Splash](public/screenshots/07-cozy-splash.png) |

---

When you visit the Website for the first time, **NekoFolio** displays a live **Offline Download Progress Screen (`0% → 100%`)** alongside real screenshots and an interactive guide explaining the Studio. Once all 5 offline packs reach **100%**, everything is stored inside your browser's **Service Worker Cache + IndexedDB** — you can turn off Wi-Fi / Mobile Data and continue writing completely offline:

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
- **🍎 macOS Native Desktop Build (Tauri v2 + Rust)**: Bundles **Typst 0.15.1**, **Pandoc 3.14**, **WordCraft CLI**, **SmolLM2 GGUF Local AI**, native Finder Save/Save As, local Git versioning, and a built-in **macOS `.dmg` Version Update Checker** (`Help → Check for New .dmg Update…`). Download from **[GitHub Releases](https://github.com/htetofficial/nekofolio/releases/latest)**.

---

## 💝 Support & Donate (ငွေအလှူခံ / Support ပေးရန်)

- **မြန်မာ:** **NekoFolio** ကို လစဉ်ကြေးမရှိ၊ ကြော်ငြာမရှိဘဲ အခမဲ့ ဖန်တီးပေးထားပါသည်။ App ဆက်လက်ဖွံ့ဖြိုးတိုးတက်စေရန် စေတနာအလျောက် **ငွေအလှူ (Support)** ပံ့ပိုးလိုပါက **Email (`htethtet2025ideahub@gmail.com`)** မှတစ်ဆင့် လှမ်းမေးမြန်းနိုင်ပါသည် *(ပြည်တွင်း KPay / Wave / Bank သို့မဟုတ် နိုင်ငံတကာမှ လွှဲနိုင်မည့် အချက်အလက်များကို Email မှ ပြန်လည်ပေးပို့ပေးပါမည်)*။
- **English:** **NekoFolio** is crafted independently and stays **100% free with zero ads or subscriptions**. If you would like to support ongoing development with a voluntary donation, please **email [`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com?subject=Support%20%2F%20Donate%20to%20NekoFolio)** to ask for donation details.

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
