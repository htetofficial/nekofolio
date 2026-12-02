# Privacy Policy — NekoFolio

*Documentation updated: December 3, 2026 (Full/Web v0.3.1; Lite v0.3.2-lite published release).*

**Short Version (အကျဉ်းချုပ်):**
**NekoFolio is local-first: core writing and office features do not require an account or automatic cloud manuscript storage. Optional online features may transmit data to their selected services.**
NekoFolio ၏ အခြေခံလုပ်ဆောင်ချက်များကို အကောင့်မဖွင့်ဘဲ စက်တွင်း အသုံးပြုနိုင်ပါသည်။ အွန်လိုင်းလုပ်ဆောင်ချက်များကို ရွေးချယ်အသုံးပြုပါက သက်ဆိုင်ရာ ဝန်ဆောင်မှုသို့ အချက်အလက် ပေးပို့နိုင်ပါသည်။

---

## 1. Where Your Workspace Data Lives

- **Manuscripts, Chapters, Notes & Styles**: Stored locally on your device inside browser **IndexedDB** (Dexie v4 incremental store) or on your local filesystem when saving `.docx` / `.md` / `.nekofolio.json` files on macOS Desktop.
- **Offline Dictionaries, Fonts, OCR & Local AI Models**: Stored locally inside your browser's **Cache Storage (`nekofolio-smart-assets-v2`)** on Web, or inside the macOS `.app` bundle on Desktop.
- **Preferences & Settings**: Stored locally in `localStorage` on your device. You can export, import, or reset all settings anytime in **Settings → Advanced**.

- **Lite modules**: Downloaded dictionary, OCR and AI resource blobs are stored locally in IndexedDB. Notes, spreadsheet/presentation work and reader data are local workspace data; back them up independently.
- **Keyboard and vault**: Personal dictionary learning is opt-in; external clipboard detection is off by default, and sensitive input fields pause learning. The password vault uses AES-GCM encryption; this does not mean all workspace data is encrypted.

## 2. Local Processing and AI Training

- **No Analytics / Telemetry**: NekoFolio does not use Google Analytics, Mixpanel, Sentry, advertising SDKs, or behavioral tracking pixels. Core Web Vitals (`INP`, `LCP`, `CLS`) measured in the Benchmark Inspector stay strictly in your device's RAM.
- **No AI Training on Your Writing**: Built-in Local AI (`SmolLM2-135M` on Web, `SmolLM2-360M` on Desktop), Harper Grammar WASM, Myanmar Spellcheck, and Tesseract OCR all execute **100% locally on your CPU/WASM** when using the local engines; optional external AI is a separate network feature.

## 3. Optional User-Initiated Network Connections

Core functions are designed for offline use after installation or caching. Optional modules need an initial download. The following are examples of network connections; hosting providers and third-party services may receive standard request metadata such as IP address.

| Action | Destination | Data Sent | Required? |
| --- | --- | --- | --- |
| **Web App First Load / Smart Delta Update** | Static host (`vercel.app`, `pages.dev`, `github.io`) | Standard HTTP asset requests (`offline-manifest.json`, static files) | Only for Web PWA updates |
| **Check `.dmg` Update** | `api.github.com/repos/htetofficial/nekofolio/releases` | Public GET request (no user data) | Optional |
| **Crossref DOI Lookup** | `api.crossref.org/works/<doi>` | Only the DOI you explicitly type and click Fetch | Optional |
| **Zotero Local Sync** | `http://127.0.0.1:23119` (your own machine) | Stays on `localhost`, never leaves your computer | Optional |
| **Web Speech Dictation (Browser)** | Browser vendor's Web Speech engine (Chrome/Edge/Safari) | Audio handled by your browser vendor only when you click Dictate. *(macOS Desktop uses Apple's native Speech framework with on-device offline support.)* | Optional |
| **Custom External AI API / Yjs Sync** | User-configured endpoint | Prompts, selected document content or collaboration updates as required by the feature; remote endpoints can receive this data | Optional |
| **Lite module download** | Vercel or Cloudflare resource host | Resource requests and standard connection metadata | Optional |
| **Online research / linked resources** | Selected websites or search/resource providers | Search terms, URL requests and standard connection metadata | Optional |

## 4. Deleting Your Data

- **Web App**: Clearing the offline asset cache is not the same as deleting manuscripts. To remove local workspace data, clear the relevant browser site's data (including IndexedDB and local storage). Export backups first; clearing site data may permanently remove local projects and installed resources.
- **macOS Desktop**: Delete your local workspace/exported files and application data as appropriate; uninstalling the app alone may leave local data behind. The same caution applies to Lite native editions.

## 5. Contact

Questions about privacy or local data handling? Email [`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com).
