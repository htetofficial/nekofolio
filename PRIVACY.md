# Privacy Policy — NekoFolio

*Effective Date: November 30, 2026 (`v0.2.0-alpha`)*

**Short Version (အကျဉ်းချုပ်):**
**NekoFolio collects ZERO personal data, requires ZERO accounts, displays ZERO ads, and NEVER uploads your manuscripts to any server.**
NekoFolio သည် သင့်စာမူများကို မည်သည့် Server သို့မျှ လုံးဝမပို့ပါ။ အကောင့်ဖွင့်ရန်မလိုဘဲ စက်ထဲတွင်သာ 100% သိမ်းဆည်းပေးပါသည်။

---

## 1. Where Your Data Lives (100% Local)

- **Manuscripts, Chapters, Notes & Styles**: Stored locally on your device inside browser **IndexedDB** (Dexie v4 incremental store) or on your local filesystem when saving `.docx` / `.md` / `.nekofolio.json` files on macOS Desktop.
- **Offline Dictionaries, Fonts, OCR & Local AI Models**: Stored locally inside your browser's **Cache Storage (`nekofolio-smart-assets-v2`)** on Web, or inside the macOS `.app` bundle on Desktop.
- **Preferences & Settings**: Stored locally in `localStorage` on your device. You can export, import, or reset all settings anytime in **Settings → Advanced**.

## 2. Zero Tracking & Zero AI Training

- **No Analytics / Telemetry**: NekoFolio does not use Google Analytics, Mixpanel, Sentry, advertising SDKs, or behavioral tracking pixels. Core Web Vitals (`INP`, `LCP`, `CLS`) measured in the Benchmark Inspector stay strictly in your device's RAM.
- **No AI Training on Your Writing**: Built-in Local AI (`SmolLM2-135M` on Web, `SmolLM2-360M` on Desktop), Harper Grammar WASM, Myanmar Spellcheck, and Tesseract OCR all execute **100% locally on your CPU/WASM** — your text never leaves your device.

## 3. Optional User-Initiated Network Connections

NekoFolio works completely offline in Airplane Mode. Network requests happen **only** in the following transparent cases:

| Action | Destination | Data Sent | Required? |
| --- | --- | --- | --- |
| **Web App First Load / Smart Delta Update** | Static host (`vercel.app`, `pages.dev`, `github.io`) | Standard HTTP asset requests (`offline-manifest.json`, static files) | Only for Web PWA updates |
| **Check `.dmg` Update** | `api.github.com/repos/htetofficial/nekofolio/releases` | Public GET request (no user data) | Optional |
| **Crossref DOI Lookup** | `api.crossref.org/works/<doi>` | Only the DOI you explicitly type and click Fetch | Optional |
| **Zotero Local Sync** | `http://127.0.0.1:23119` (your own machine) | Stays on `localhost`, never leaves your computer | Optional |
| **Web Speech Dictation (Browser)** | Browser vendor's Web Speech engine (Chrome/Edge/Safari) | Audio handled by your browser vendor only when you click Dictate. *(macOS Desktop uses Apple's native Speech framework with on-device offline support.)* | Optional |
| **Custom External AI API / Yjs Sync** | User-configured endpoint only | Only if you manually enter your own Ollama/API URL or collaboration server | Optional |

## 4. Deleting Your Data

- **Web App**: Click **Settings → Offline & Backup → Advanced → Clear Offline Cache**, or clear site data in your browser settings. Export `.docx` or `.nekofolio.json` backups first!
- **macOS Desktop**: Delete your local workspace/exported files and remove `NekoFolio.app` from `/Applications`.

## 5. Contact

Questions about privacy or local data handling? Email [`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com).
