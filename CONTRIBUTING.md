# Contributing to NekoFolio

Thank you for your interest in contributing to **NekoFolio** — a free, offline-first bilingual Myanmar (မြန်မာ) & English six-app productivity ecosystem!

NekoFolio ကို ပိုမိုကောင်းမွန်စေရန် Bug Report တင်ခြင်း၊ မြန်မာဘာသာပြန် ညှိနှိုင်းပေးခြင်း၊ အဘိဓာန်နှင့် စာလုံးပေါင်းတိကျမှု စစ်ဆေးပေးခြင်း သို့မဟုတ် Code PR ပို့ခြင်းဖြင့် ပါဝင်ကူညီနိုင်ပါသည်။

---

## 1. Ways to Contribute

- **Report Bugs & UI Issues**: Open a [GitHub Issue](https://github.com/htetofficial/nekofolio/issues) with steps to reproduce, OS/browser version, and screenshots.
- **Linguistic & Academic Accuracy**: Flag inaccurate Myanmar spellcheck suggestions, Zawgyi edge cases, WordNet cross-sense synonym mismatches, or academic/legal definition errors.
- **Documentation & Translations**: Improve bilingual Myanmar + English labels, FAQ entries, and guides.
- **Code & Architecture**: Submit clean, focused Pull Requests for bug fixes, performance improvements, or roadmap milestones.

---

## 2. Local Development Setup

### Prerequisites
- **Node.js 20+** and **`pnpm`**
- *(Optional, for Desktop Tauri builds)* **Rust (`rustup`)**, Xcode Command Line Tools (macOS), and Tauri v2 CLI
- *(Optional, for Native Android Kotlin apps)* **JDK 17**, **Gradle 8.9**, and **Android SDK 35** (`platforms;android-35`, `build-tools;35.0.0`)

### Quick Start (Web App)
```bash
git clone https://github.com/htetofficial/nekofolio.git
cd nekofolio
pnpm install
pnpm dev
```

### Build & Verify Web Production Bundle
```bash
pnpm build       # Runs `tsc && vite build` + generates v2 Smart Delta offline-manifest.json
pnpm preview     # Serves production dist/ locally (required to test Service Worker v2)
```

### Lite development

The [published v0.3.2-lite release](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite) provides five installers for macOS, Windows, Android tablets and iPad. Compare fixes against the relevant release and device.

Run `pnpm build:lite` to verify the Lite frontend. See [Lite native configuration](src-tauri-lite) and [cross-platform CI](.github/workflows/build-neko-lite.yml) for platform build details. Test the base workspace without optional resources, then test module installation, offline use and removal.

### Verify Rust Desktop Backend
```bash
cd src-tauri
cargo check
```

To build a full macOS `.dmg` locally, place optional desktop binaries/models/dictionaries in `src-tauri/resources/` (see [src-tauri/resources/README.md](./src-tauri/resources/README.md)), then run:
```bash
pnpm tauri build --bundles dmg,app
```

### Native Android Kotlin Apps (`NekoMobile`, `Neko Hub`, `Neko Keyboard`)
All three Android smartphone apps are standalone native Kotlin Gradle projects targeting Android SDK 35 (`minSdk = 26`):
```bash
# NekoMobile (com.nekofolio.mobile)
cd android-neko-mobile && gradle assembleRelease

# Material 3 Neko Hub Android (com.nekofolio.hub)
cd android-neko-hub && gradle assembleRelease

# Neko Keyboard Android IME (com.nekofolio.keyboard)
cd android-neko-keyboard && gradle assembleRelease
```

### Neko Hub Web & Automated Catalog Sync
- Hub frontend lives in `public/hub/` (`index.html`, `hub.css`, `hub.js`, `channels.json`).
- Desktop Neko Hub Tauri wrapper lives in `src-tauri-hub/`.
- Run `node scripts/sync-hub-catalog.mjs` to sync published GitHub Releases into `public/hub/channels.json` (also automated by `.github/workflows/sync-hub-catalog.yml`).

---

## 3. Coding & Architecture Guidelines

1. **Preserve 100% Offline-First Guarantee**: Never add required external CDN fonts, scripts, analytics, or network calls that break Airplane Mode.
2. **Keep Main Thread Responsive (500-Page Target)**:
   - Run heavy dictionary indexing, spellchecking, and NLP work inside Web Workers (`src/workers/`) or Rust `spawn_blocking`.
   - Use ProseMirror JSON (`pmJson`) as the canonical editing model (`src/editor-core/documentModel.ts`); derive HTML/Markdown lazily on demand.
   - Persist documents incrementally via Dexie v4 (`src/persistence/incrementalStore.ts`) — never write full manuscripts synchronously to `localStorage`.
3. **Linguistic & Cultural Respect**:
   - Canonicalize Myanmar Unicode (`NFC` + `\u1037\u103A` → `\u103A\u1037`) so Keyman, macOS Myanmar QWERTY, Gboard, and Frozen Keyboard inputs behave identically.
   - Keep WordNet synonyms strictly disambiguated by `synsetId` and separate archaic/restricted senses from modern academic usage.
4. **License Hygiene**:
   - Do **not** add datasets or binaries without clear, verified open licenses.
   - Update [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) whenever adding a new bundled asset, font, dictionary, model, or dependency.
5. **Cloudflare Pages 25 MiB File Limit**:
   - Keep every individual asset under `dist/` strictly `< 25 MiB` (shard larger AI models under `public/offline-ai/`).

---

## 4. Pull Request Checklist

- [ ] `pnpm build` (`tsc && vite build`) passes with zero TypeScript errors
- [ ] `cd src-tauri && cargo check` passes (if Rust files were touched)
- [ ] Tested in Light & Dark themes and responsive Desktop/Mobile viewports
- [ ] Verified affected ecosystem app and edition (Web/PWA, Full macOS or Lite); checked offline behavior and import/export if relevant
- [ ] `pnpm test:webkit` passes for affected WebKit/PWA changes
- [ ] No API keys, tokens, or personal data committed
- [ ] Updated [CHANGELOG.md](./CHANGELOG.md) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) if applicable

---

## 5. Community Standards

NekoFolio is an **inclusive, welcoming community** built in Myanmar for writers of all backgrounds, identities, and languages. Harassment, hate speech, or discrimination of any kind is strictly not tolerated.
