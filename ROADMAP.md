# NekoFolio Roadmap

**Language / ဘာသာစကား:** [English](#nekofolio-roadmap) · [မြန်မာဘာသာ](#myanmar-roadmap)

> NekoFolio & the **Neko Ecosystem** are actively evolving, open-source bilingual apps for Myanmar and global users. Latest shipped releases: **[Neko Keyboard `v2.3.0`](https://github.com/htetofficial/nekofolio/releases/tag/v2.3.0-neko-keyboard)** (Android Phone), **[Neko Hub `v1.1.0`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-hub)** (Material 3 Android, Windows, macOS, Linux, Web), **[NekoMobile `v1.1.0`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-neko-mobile)** (Android Phone), **[NekoWiki (`/wiki/`)](https://htetofficial.github.io/nekofolio/wiki/)**, **[Neko Desktop Lite `v0.3.2-lite`](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite)**, and **Full macOS / Web `v0.3.1`**. Roadmap targets are provisional.

---

## ✅ Historical foundation — `v0.2.0-alpha`

- **Smart Delta Resumable Offline Web PWA v2**: Single persistent cache (`nekofolio-smart-assets-v2`), per-file SHA-256 delta updates (~98% bandwidth saved), zero-restart resume, Tier-1 Editor-first instant launch, and SW v2.0.0 Network-First HTML auto-updates.
- **500-Page Performance Architecture**: ProseMirror JSON-first model, Incremental Pagination (`WeakMap` + prefix reuse), CSS `content-visibility` virtualization, Dexie v4 incremental IndexedDB saves, dedicated Dictionary & Proofing Web Workers, and live Core Web Vitals (`INP`, `LCP`, `CLS`) Benchmark Inspector.
- **Redesigned 10-Category Settings UI/UX**: Native `<dialog closedby="any">`, 3-level progressive disclosure, bilingual Myanmar+English `MiniSearch` (keyboard-order tolerant), Visual Theme Cards vs Workspace Profiles, Offline & Backup Manager, Undo & Deep Links (`#setting=<key>`).
- **Linguistic & Academic Accuracy**: WordNet Synset-Based Sense Disambiguation (separating modern & archaic senses across Web, Desktop Rust SQLite & Paraphraser), UN legal-precision `ethnic cleansing` refinement, Browser-native ICU `Intl.Segmenter("my")` Myanmar Word & Sentence Segmentation, Offline EPUB 3.3 6-point validator, and Zotero Local API + native `.ris` / `.bib` / `.csl.json` import/export.
- **Clean Margin Focus Fix**: Disabled full-canvas `.ProseMirror` blue focus outline by default with an optional 1-click **View → Show Margin Guides** toggle.
- **Transparent Open-Source Governance & Support**: Apache-2.0 `LICENSE`, complete `THIRD_PARTY_NOTICES.md`, `PRIVACY.md`, `SECURITY.md`, `ARCHITECTURE.md`, and transparent Support/Donate/Share panel.

---

## ✅ Shipped — Mobile Suite, Neko Hub v1.1.0 (incl. iPad `.ipa`), Keyboard v1.9.0 & Alpha Nightly Releases

- **🤖 Neko Hub & Launcher `v1.1.0`**: Native Material Design 3 Android app + **iPad / iOS `.ipa` (`2.74 MiB`)** + Windows (`.exe`/`.msi`), macOS (`.dmg`), Linux (`.deb`/`.AppImage`), and Live Web Hub (`/hub/`) featuring Alpha Stable/Beta/Nightly channels, live Auto-Discovery, automated GitHub Releases catalog sync, Android push notifications (`WorkManager`), and in-app APK installer with SHA-256 verification.
- **📱 NekoMobile `v1.1.0`**: Ground-up native mobile-first Android smartphone app with live WYSIWYG Text Styles right above Neko Keyboard, Desktop-compatible offline dictionary packs (957K+ entries), mobile databases (Card & Table + CSV), full folder/file import/export & backup, realistic page-flip E-Book Reader, smart back navigation, and Settings.
- **🎀 Neko Keyboard `v1.9.0`**: Native Android Myanmar + Pāḷi + English + Online Shop Seller keyboard with 311 Myanmar shop replies (`👩 ရှင့်` / `👨 ခင်ဗျာ` / Neutral), 31 `;` shortcuts, Seller Invoice Calculator, Hybrid Phonetic Myanglish IME + tables, 335,891 offline dictionary entries, UTN #11 visual/logical repair, 650+ EN/MY searchable emojis, `SoundPool` audio, Voice STT/TTS, App-Aware tools, 16 themes, and live NekoMobile sync bridge.
- **🧪 Alpha Nightly (Experimental) Shipped:**
  - **🐧 Neko Desktop Lite Linux (`v0.3.3-nightly-lite`)**: Native Linux x86_64 `.deb` (`19.16 MiB`) and portable `.AppImage` (`94.17 MiB`) shipping all 6 Office apps + 17 Myanmar fonts.
  - **📝 Standalone Neko Note (`v1.0.0-nightly-neko-note`)**: Dedicated Android Phone APK (`4.81 MiB`), Tri-Pane Android Tablet APK (`4.81 MiB`), Apple Pencil iPad `.ipa` (`1.71 MiB`), and Live Nightly Studio (`/neko-note/`) with Sketch Canvas, `[[Wiki-Links]]` & Backlinks, AES-256-GCM Note Lock, 5 bilingual templates, and zero Internet permission on Android.

---

## ✅ Shipped — Full/Web v0.3.1 and Lite v0.3.2-lite

- Six dedicated workspace apps: NekoFolio, NekoGrid (experimental), NekoFrame (experimental), NekoPress, NekoReader and NekoNote.
- Paged.js book print proof and foliate-js e-book reader; cross-app EPUB, quote and note workflows.
- Spreadsheet formulas and charts, slide master, layers and presenter view; improved Office-format round trips (not universal fidelity).
- Multilingual keyboard for English, Myanmar, Shan, Sgaw Karen, Geba Karen and Mon.
- Safari/iPad PWA recovery, modular offline packs, local vault encryption, document import guards and backup verification.
- Published Lite v0.3.2-lite installers for macOS ARM64, Windows x64 (EXE/MSI), Android ARM64 tablets and iPad (IPA), plus checksums; optional dictionary/OCR/AI downloads. Device-level validation continues.
- Web-only Christmas Edition and searchable website FAQ.

## 🔜 Near-Term — Ecosystem quality and distribution

- Validate Lite build artifacts, signing, installation and upgrades across each target device; document platform-specific limitations.
- Improve file-format fidelity, data recovery, low-memory performance and accessibility across all six apps.
- **Expanded Research Workspace**: Literature review tags, citation notes, and PDF highlight/annotation panel.
- **Myanmar NLP Benchmarking**: Evaluate `myWord` and `mmTokenizer` segmentation benchmarks alongside ICU `Intl.Segmenter("my")` and Rust `ICU4X`.

---

## 🔭 Mid-Term — `v0.4.0-beta` (Cross-Platform & DOCX Fidelity)

- **Experimental DOCX Fidelity Branch**: Benchmark `OpenOOXML` / `OpenDoc` against current Mammoth + `docx` round-trip engine specifically for Myanmar scripts, complex tables, images, and footnotes.
- **Typst.ts (Web WASM)**: Bring desktop-grade Typst academic PDF typesetting directly into the offline Web App.
- **Native distribution**: Complete Windows Lite installer validation and explore Linux `.AppImage` / `.deb` builds.
- **Apple Developer Notarization & Windows Code Signing**: Funded by community donations to eliminate Gatekeeper / SmartScreen warnings.

---

## 🌟 Long-Term — `v1.0.0` (Stable Production Release)

- Real-world usability testing with Myanmar writers, students, and academic authors.
- Optional local semantic search / manuscript embeddings (evaluated carefully for model license, Myanmar accuracy, RAM, and download footprint).
- Automated CI regression suite (500-page pagination, Myanmar NLP, DOCX round-trip, EPUB3 validation, WCAG 2.2 accessibility).

---

## 🚀 Future Ecosystem Expansion — 6 Planned Applications & Ongoing Upgrades

Alongside continuously upgrading all **10 currently shipped applications** (`NekoFolio`, `NekoGrid`, `NekoFrame`, `NekoPress`, `NekoReader`, `NekoNote`, `Neko Desktop Lite`, `NekoMobile`, `Neko Keyboard`, and `Neko Hub`), the long-term **Neko Ecosystem** vision (`Free. Open-source. Offline-first. Local-first. Myanmar-first.`) plans six additional interconnected apps:

- **🎨 NekoCanvas** — Offline-first visual design studio for vector drawing, diagrams, mind maps, book covers, posters, and an infinite whiteboard.
- **🎓 NekoLearn** — Offline-first learning studio for students and teachers featuring interactive courses, spaced-repetition flashcards, quizzes, and lesson packs.
- **🏛️ NekoLibrary** — Open personal and community offline digital library catalog for public-domain books, open textbooks (OERs), and research archives.
- **🗣️ NekoLingo** — Myanmar, ethnic-language (Shan, Karen, Mon & more), and global language learning, pronunciation, offline translation, and open linguistic corpus tools.
- **✨ NekoStories** — Creative fiction, serialized storytelling, interactive literature, and independent publishing hub.
- **🔗 NekoConnect (`🧪 Alpha Nightly Live!`)** — Now live in Web PWA (`/connect/`) & Rust Tauri v2 (`src-tauri-connect/`) uniting Neko Share, Clipboard Guard, Handoff, Offline Sync Queue, Remote, Notifications, Screen (+ scrcpy guide), AES-256 Backup, QR Devices & Library Sync without cloud servers.

> *Planned long-term ecosystem goals — clearly distinct from the 10 applications already live today. See [PARTNERSHIP.md](./PARTNERSHIP.md) and the [About & Partnership Portal](https://htetofficial.github.io/nekofolio/partnership/) for full details.*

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

---

<a id="myanmar-roadmap"></a>

# NekoFolio ဖွံ့ဖြိုးတိုးတက်ရေး လမ်းပြမြေပုံ (မြန်မာဘာသာ)

> NekoFolio သည် မြန်မာနှင့် ကမ္ဘာတစ်ဝန်းရှိ စာရေးသူများအတွက် အခမဲ့၊ ပွင့်လင်းရင်းမြစ် (Open Source) ဆော့ဖ်ဝဲတစ်ခုဖြစ်ပြီး Alpha စမ်းသပ်အဆင့်တွင် ဆက်လက်တည်ဆောက်နေပါသည်။

## ✅ ယခင်က တည်ဆောက်ခဲ့သော အခြေခံစနစ် — `v0.2.0-alpha`

- **Smart Delta Offline Web PWA v2** — Offline ဖိုင်များကို Cache တစ်ခုတည်းတွင် သိမ်းဆည်းခြင်း၊ SHA-256 ဖြင့် စစ်ဆေး၍ ပြောင်းလဲသည့်ဖိုင်များကိုသာ အပ်ဒိတ်လုပ်ခြင်း (ဒေတာအသုံးပြုမှု ၉၈% ခန့် သက်သာခြင်း)၊ ပြတ်တောက်သွားသော ဒေါင်းလုဒ်ကို အစမှပြန်မစဘဲ ဆက်လက်ရယူခြင်း၊ အခြေခံစာတည်းဖြတ်စနစ်ကို ဦးစွာဖွင့်နိုင်ခြင်းနှင့် Service Worker v2.0.0 ဖြင့် HTML အလိုအလျောက် အပ်ဒိတ်လုပ်ခြင်း။
- **စာမျက်နှာ ၅၀၀ အထိ စွမ်းဆောင်ရည်မြှင့်တင်ထားသော စနစ်** — ProseMirror JSON၊ Incremental Pagination (WeakMap နှင့် ရှေ့ပိုင်းရလဒ်များ ပြန်လည်အသုံးပြုခြင်း)၊ CSS content-visibility၊ Dexie v4 IndexedDB၊ သီးခြား Dictionary နှင့် Proofing Web Workers၊ Core Web Vitals (INP, LCP, CLS) တိုင်းတာမှုတို့ဖြင့် စာမူရှည်များကို ထိရောက်စွာ တည်းဖြတ်နိုင်ရန် တည်ဆောက်ထားခြင်း။
- **အမျိုးအစား ၁၀ မျိုးပါ ဆက်တင်မျက်နှာပြင်** — Native dialog၊ အဆင့်သုံးဆင့်ဖြင့် ဆက်တင်များပြသခြင်း၊ မြန်မာ/အင်္ဂလိပ် နှစ်ဘာသာ MiniSearch (စာရိုက်အစီအစဉ် ကွဲလွဲမှုကို ခံနိုင်ရည်ရှိခြင်း)၊ Theme နှင့် Workspace Profile ရွေးချယ်မှု၊ Offline နှင့် Backup စီမံခန့်ခွဲမှု၊ Undo နှင့် ဆက်တင်တစ်ခုချင်းသို့ တိုက်ရိုက်ဝင်နိုင်သော လင့်ခ်များ။
- **ဘာသာစကားနှင့် ပညာရပ်ဆိုင်ရာ တိကျမှု** — WordNet Synset ဖြင့် ခေတ်သစ်နှင့် ရှေးအသုံးအနှုန်းများကို ခွဲခြားခြင်း (Web၊ Desktop Rust SQLite နှင့် Paraphraser)၊ ethnic cleansing ဝေါဟာရကို ကုလသမဂ္ဂဆိုင်ရာ ဥပဒေအသုံးအနှုန်းနှင့်အညီ ပြင်ဆင်ခြင်း၊ ICU Intl.Segmenter("my") ဖြင့် မြန်မာစကားလုံးနှင့် ဝါကျခွဲခြားခြင်း၊ EPUB 3.3 စစ်ဆေးချက် ၆ ချက်နှင့် Zotero Local API၊ .ris / .bib / .csl.json ဖိုင်များ အဝင်အထွက်လုပ်နိုင်ခြင်း။
- **စာမျက်နှာမြင်ကွင်း ပြင်ဆင်မှု** — စာတည်းဖြတ်မျက်နှာပြင်တစ်ခုလုံးတွင် အပြာရောင် Focus ဘောင် မပေါ်စေဘဲ View → Show Margin Guides မှ လိုအပ်သလို အနားသတ်မျဉ်းများ ပြသနိုင်ခြင်း။
- **ပွင့်လင်းမြင်သာသော စီမံခန့်ခွဲမှု** — Apache-2.0 လိုင်စင်၊ ပြင်ပနည်းပညာများ၏ လိုင်စင်နှင့် အသိအမှတ်ပြုချက်များ၊ ကိုယ်ရေးအချက်အလက်မူဝါဒ၊ လုံခြုံရေးနှင့် နည်းပညာဖွဲ့စည်းပုံ မှတ်တမ်းများ၊ ပံ့ပိုးလှူဒါန်းခြင်းနှင့် မျှဝေခြင်းစနစ်။

## ✅ ထုတ်ဝေပြီး — NekoMobile v1.1.0, Neko Hub v1.1.0 (+ iPad `.ipa`), Keyboard v1.9.0 နှင့် Alpha Nightly အသစ်များ

- **🤖 Neko Hub & Launcher `v1.1.0`**: Android Material Design 3 Native App + **iPad / iOS `.ipa` (`2.74 MiB`)** + Windows / macOS / Linux / Web — Alpha Stable/Beta/Nightly စနစ်၊ App အသစ် Auto-Discovery၊ Android Push Notification နှင့် ဗားရှင်းစိတ်ကြိုက်ပြောင်းလဲနိုင်မှု။
- **📱 NekoMobile `v1.1.0`**: ဖုန်းအတွက် သီးသန့် Native Mobile-First App — Keyboard စာရိုက်နေရင်း Live Rich Text Styles၊ Desktop NekoFolio အဘိဓာန်များ (Ornagai 50K+, WordNet 155K+)၊ Mobile Databases (Card/Table + CSV)၊ File/Folder စနစ်၊ စာရွက်လှန် E-Book Reader၊ Smart Back နှင့် Settings အပြည့်အစုံ။
- **🎀 Neko Keyboard `v1.9.0`**: Online Shop Seller Mode (`🛍️` Reply ၃၁၁ ခု, ရှင့်/ခင်ဗျာ, `;mg`, Invoice Calc)၊ Phonetic Myanglish IME + ဇယားများ၊ Offline အဘိဓာန် 335,891 ခု၊ Emoji ၆၅၀+ ရှာဖွေမှု၊ SoundPool အသံ၊ Voice STT/TTS၊ App Tools နှင့် Pāḷi/UTN #11 စနစ်။
- **🧪 Alpha Nightly (Experimental) ထုတ်ဝေပြီး:**
  - **🐧 Neko Desktop Lite Linux (`v0.3.3-nightly-lite`)**: Office App ၆ ခုလုံးပါဝင်သော Native Linux `.deb` (`19.16 MiB`) နှင့် `.AppImage` (`94.17 MiB`)။
  - **📝 Standalone Neko Note (`v1.0.0-nightly-neko-note`)**: Android ဖုန်း APK (`4.81 MiB`), Tri-Pane Android Tablet APK (`4.81 MiB`), Apple Pencil iPad `.ipa` (`1.71 MiB`) နှင့် Web Studio (`/neko-note/`) — ပုံဆွဲ Canvas, `[[Wiki-Links]]` & Backlinks, AES-256 Lock နှင့် Template ၅ မျိုး ပါဝင်။

## ✅ ထုတ်ဝေပြီး — Full/Web v0.3.1 နှင့် Lite v0.3.2-lite

- NekoFolio (စာရေး)၊ NekoGrid (ဇယားတွက်ချက်၊ စမ်းသပ်အဆင့်)၊ NekoFrame (တင်ဆက်မှု၊ စမ်းသပ်အဆင့်)၊ NekoPress (စာအုပ်ထုတ်ဝေ)၊ NekoReader (စာဖတ်) နှင့် NekoNote (မှတ်စု) စုစုပေါင်း App ၆ ခု။
- Paged.js ပုံနှိပ်အကြိုမြင်ကွင်း၊ foliate-js E-book ဖတ်ရှုစနစ်နှင့် App အချင်းချင်း စာမူ၊ မှတ်စု၊ ကိုးကားစာသားများ ပေးပို့နိုင်မှု။
- အင်္ဂလိပ်၊ မြန်မာ၊ ရှမ်း၊ စကောကရင်၊ ဂေဘားကရင်နှင့် မွန် ဘာသာစကားသုံး Keyboard။
- Offline ဖိုင်အစုများ၊ Safari/iPad ပြန်လည်ဖွင့်နိုင်ရေး၊ စကားဝှက်ကုဒ်ဝှက်ခြင်း၊ ဖိုင်အဝင် လုံခြုံရေးနှင့် Backup စစ်ဆေးခြင်း။
- [Lite v0.3.2-lite](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite) ကို ၂၀၂၆ ဒီဇင်ဘာ ၂ ရက်တွင် ထုတ်ဝေပြီးဖြစ်သည်။ macOS DMG၊ Windows EXE/MSI၊ Android Tablet APK နှင့် iPad IPA၊ checksum ဖိုင်တို့ ရယူနိုင်သည်။ အဘိဓာန်၊ OCR နှင့် AI ကို လိုအပ်မှသာ ဒေါင်းလုဒ်လုပ်နိုင်သည်။ စက်တစ်ခုချင်းစီတွင် ထည့်သွင်းအသုံးပြုနိုင်မှုကို ဆက်လက်စမ်းသပ်မည်။
- Web သီးသန့် ခရစ္စမတ်အပြင်အဆင်နှင့် Website FAQ။

## 🔜 မကြာမီ ရည်မှန်းချက်များ — Ecosystem အရည်အသွေးနှင့် ဖြန့်ဝေမှု

- Lite Installer များ၏ build၊ လက်မှတ်ရေးထိုးမှု၊ ထည့်သွင်းမှုနှင့် update စနစ်ကို စက်အမျိုးအစားအလိုက် စမ်းသပ်ရန်။
- App ၆ ခုလုံး၏ ဖိုင်ကိုက်ညီမှု၊ ဒေတာပြန်လည်ရယူနိုင်မှု၊ RAM နည်းသော စက်များအတွက် စွမ်းဆောင်ရည်နှင့် အားလုံးအသုံးပြုနိုင်မှု မြှင့်တင်ရန်။
- **သုတေသနလုပ်ငန်းခွင် တိုးချဲ့ခြင်း** — စာပေသုံးသပ်ချက် အမျိုးအစားသတ်မှတ်ခြင်း၊ ကိုးကားချက်မှတ်စုများနှင့် PDF တွင် စာသားအမှတ်အသားပြုခြင်း၊ မှတ်ချက်ရေးခြင်း။
- **မြန်မာဘာသာစကား နည်းပညာစမ်းသပ်မှု** — myWord၊ mmTokenizer၊ ICU Intl.Segmenter("my") နှင့် Rust ICU4X တို့၏ စကားလုံးခွဲခြားနိုင်စွမ်းကို နှိုင်းယှဉ်စမ်းသပ်ရန်။

## 🔭 အလယ်အလတ်ကာလ ရည်မှန်းချက်များ — `v0.4.0-beta` (စက်အမျိုးမျိုးနှင့် DOCX တိကျမှု)

- **DOCX ဖိုင်အရည်အသွေး မြှင့်တင်ခြင်း** — မြန်မာစာ၊ ရှုပ်ထွေးသောဇယားများ၊ ပုံများနှင့် အောက်ခြေမှတ်စုများအတွက် OpenOOXML / OpenDoc နှင့် လက်ရှိ Mammoth + docx ဖိုင်အဝင်အထွက်စနစ်ကို နှိုင်းယှဉ်စမ်းသပ်ရန်။
- **Typst.ts (Web WASM)** — ပညာရပ်ဆိုင်ရာ PDF စာတမ်းများကို အဆင့်မြင့် စာစီစာရိုက်ပုံစံဖြင့် Offline Web App အတွင်း ထုတ်လုပ်နိုင်ရန်။
- **Native App ဖြန့်ဝေမှု** — Windows Lite Installer ကို စမ်းသပ်အတည်ပြုပြီး Linux .AppImage / .deb တို့ကို ဆက်လက်လေ့လာရန်။
- **Apple Notarization နှင့် Windows Code Signing** — လူထုပံ့ပိုးလှူဒါန်းငွေဖြင့် တရားဝင်ဆော့ဖ်ဝဲ လက်မှတ်ရေးထိုးမှုများ ဆောင်ရွက်ကာ Gatekeeper / SmartScreen သတိပေးချက်များ လျော့နည်းစေရန်။

## 🌟 ရေရှည်ရည်မှန်းချက်များ — `v1.0.0` (တည်ငြိမ်သော တရားဝင်ဗားရှင်း)

- မြန်မာစာရေးဆရာများ၊ ကျောင်းသားများနှင့် ပညာရပ်ဆိုင်ရာ စာရေးသူများနှင့် လက်တွေ့အသုံးပြုမှု စမ်းသပ်ရန်။
- စက်အတွင်း၌သာ အလုပ်လုပ်သော အဓိပ္ပာယ်အခြေပြု ရှာဖွေမှုနှင့် စာမူ Embedding စနစ်များကို ရွေးချယ်အသုံးပြုနိုင်ရန် လေ့လာရန်။ AI Model လိုင်စင်၊ မြန်မာစာတိကျမှု၊ RAM နှင့် ဒေါင်းလုဒ်အရွယ်အစားတို့ကို သေချာစစ်ဆေးမည်။
- စာမျက်နှာ ၅၀၀ စာမူ၊ မြန်မာ NLP၊ DOCX အဝင်အထွက်၊ EPUB3 နှင့် WCAG 2.2 အသုံးပြုနိုင်မှု စံနှုန်းများအတွက် အလိုအလျောက် CI စမ်းသပ်မှုများ ပြုလုပ်ရန်။

## 🚀 အနာဂတ် Ecosystem တိုးချဲ့ခြင်း — လာမည့် App ၆ ခုနှင့် လက်ရှိ App များ အဆင့်မြှင့်တင်ခြင်း

လက်ရှိထုတ်ဝေပြီး Application ၁၀ ခုလုံး (`NekoFolio`, `NekoGrid`, `NekoFrame`, `NekoPress`, `NekoReader`, `NekoNote`, `Neko Desktop Lite`, `NekoMobile`, `Neko Keyboard`, `Neko Hub`) ကို စဉ်ဆက်မပြတ် အဆင့်မြှင့်တင်သွားမည့်အပြင် `Free. Open-source. Offline-first. Local-first. Myanmar-first.` မူဝါဒဖြင့် အနာဂတ်တွင် အောက်ပါ App ၆ ခုကို ဆက်လက်တည်ဆောက်ရန် ရည်မှန်းထားပါသည် —

- **🎨 NekoCanvas** — အင်တာနက်မလို ပုံဆွဲခြင်း၊ Diagram နှင့် Mind Map ဖန်တီးခြင်း၊ စာအုပ်အဖုံး/Poster ဒီဇိုင်းနှင့် Infinite Whiteboard Studio။
- **🎓 NekoLearn** — ကျောင်းသားနှင့် ဆရာ/ဆရာမများအတွက် အင်တာနက်မလို သင်ခန်းစာများ၊ Flashcards နှင့် Quiz လေ့လာဖန်တီးရေး Studio။
- **🏛️ NekoLibrary** — ကျောင်းသုံးစာအုပ်များ၊ Open Educational Resources (OER) နှင့် သုတေသနမော်ကွန်းများ စုစည်းရာ Offline ဒစ်ဂျစ်တယ်စာကြည့်တိုက်။
- **🗣️ NekoLingo** — မြန်မာ၊ တိုင်းရင်းသားဘာသာစကားများ (ရှမ်း၊ ကရင်၊ မွန် စသည်) နှင့် နိုင်ငံတကာဘာသာစကား သင်ယူရေး၊ ဘာသာပြန်နှင့် Corpus စနစ်။
- **✨ NekoStories** — ဝတ္ထုတို/ရှည်၊ အခန်းဆက်စာပေနှင့် ဖန်တီးမှုစာပေများ ရေးသားဖတ်ရှုထုတ်ဝေရာ စာပေပလက်ဖောင်း။
- **🔗 NekoConnect** — Cloud Server မလိုဘဲ Local Wi-Fi / စာသင်ခန်း LAN / Peer-to-Peer ဖြင့် လုံခြုံစွာ Sync နှင့် ဖိုင်မျှဝေရေးစနစ်။

> *ဤ App ၆ ခုသည် အနာဂတ် ဖွံ့ဖြိုးတိုးတက်ရေး ရည်မှန်းချက်များဖြစ်ပြီး လက်ရှိထုတ်ဝေပြီး App ၁၀ ခုနှင့် ရှင်းလင်းစွာ ခွဲခြားဖော်ပြထားပါသည်။ အသေးစိတ်ကို [PARTNERSHIP.md](./PARTNERSHIP.md) နှင့် [About & Partnership Website](https://htetofficial.github.io/nekofolio/partnership/) တွင် ဖတ်ရှုနိုင်ပါသည်။*

## 🌐 အနာဂတ်မျှော်မှန်းချက် — ဗဟိုချုပ်ကိုင်မှုမရှိသော ဖြန့်ဝေစနစ်နှင့် ရေရှည်အသုံးပြုနိုင်ရေး

NekoFolio သည် Hosting Provider တစ်ခု၊ Domain တစ်ခု သို့မဟုတ် Download Server တစ်ခု ရပ်ဆိုင်းသွားသည့်အခါတွင်ပင် ဆော့ဖ်ဝဲကို အခြားလမ်းကြောင်းများမှ ဆက်လက်ရယူအသုံးပြုနိုင်စေရန် ရည်ရွယ်ပါသည်။ အခမဲ့ဖြစ်ခြင်း၊ အင်တာနက်မရှိဘဲ အသုံးပြုနိုင်ခြင်းနှင့် အသုံးပြုသူတို့၏ ကိုယ်ရေးအချက်အလက်ကို ဦးစားပေးကာကွယ်ခြင်းတို့ကို ဆက်လက်ထိန်းသိမ်းမည်ဖြစ်သည်။

- **BitTorrent နှင့် Magnet Links** — တရားဝင် Desktop Installer များ၊ Source Code မော်ကွန်းဖိုင်များနှင့် ပြန်လည်ဖြန့်ဝေခွင့်ရှိသော Offline ဖိုင်အစုများကို စက်အချင်းချင်း (Peer-to-Peer) ဖြန့်ဝေနိုင်မည့် နည်းလမ်းများ လေ့လာရန်။
- **IPFS နှင့် လွတ်လပ်သော Mirror များ** — Web App နှင့် အများပြည်သူရယူနိုင်သော Release ဖိုင်များကို ဖိုင်အကြောင်းအရာအလိုက် သတ်မှတ်ထားသော လိပ်စာဖြင့် ဖြန့်ဝေနိုင်ရန်၊ သီးခြား Seeder နှင့် Pinning Node များဖြင့် ဖိုင်များ ရေရှည်ရရှိနိုင်စေရန် လေ့လာရန်။
- **WebTorrent နှင့် ဆက်လက်ရယူနိုင်သော Offline Package များ** — အဘိဓာန်၊ ဖောင့်၊ OCR နှင့် AI ဖိုင်များကို အသုံးပြုသူရွေးချယ်မှုဖြင့် စက်အချင်းချင်း ရယူနိုင်ရန် လေ့လာပြီး ဗဟို Server ၏ ဒေတာဖြန့်ဝေနိုင်စွမ်းအပေါ် မှီခိုမှု လျှော့ချရန်။
- **ဒစ်ဂျစ်တယ်လက်မှတ်ပါ Release နှင့် လုံခြုံသော Update များ** — Peer များမှရရှိလာသော ဆော့ဖ်ဝဲနှင့် ဖိုင်များကို မထည့်သွင်းမီ တရားဝင် Release Manifest၊ Digital Signature နှင့် ဖိုင်မပြောင်းလဲကြောင်း စစ်ဆေးနိုင်ရန်။
- **ကိုယ်ရေးအချက်အလက် ကာကွယ်ရေးနှင့် အသုံးပြုသူ၏ ထိန်းချုပ်ခွင့်** — ကိုယ်ပိုင်စာမူများနှင့် ကိုယ်ရေးအချက်အလက်များကို အများသုံးဖြန့်ဝေကွန်ရက်များတွင် မတင်ရန်၊ ဖိုင်ပြန်လည်မျှဝေခြင်း (Seeding) ကို သဘောတူရွေးချယ်မှသာ လုပ်ဆောင်ရန်၊ Peer များထံ IP လိပ်စာ ပေါ်နိုင်ခြင်းနှင့် ဒေတာအသုံးပြုမှုကို ရှင်းလင်းအသိပေးရန်။
- **သီးခြား Offline Edition များ** — အင်တာနက်မတည်ငြိမ်မှု၊ ဖြတ်တောက်မှု သို့မဟုတ် Hosting ရပ်ဆိုင်းမှုများ ကြုံတွေ့ရသော လူမှုအသိုင်းအဝိုင်းများအတွက် စက်တွင်းထည့်သွင်းခြင်းနှင့် အင်တာနက်မလိုဘဲ ဒေသတွင်းမျှဝေခြင်းတို့ကို ဆက်လက်ပံ့ပိုးရန်။

> ဤအချက်များသည် အနာဂတ် သုတေသနနှင့် ဖွံ့ဖြိုးတိုးတက်ရေး ရည်မှန်းချက်များသာဖြစ်ပြီး လက်ရှိဗားရှင်းတွင် ပါဝင်ပြီးသား လုပ်ဆောင်ချက်များ မဟုတ်ပါ။ အကောင်အထည်ဖော်နိုင်မှုသည် Peer များ၏ ပူးပေါင်းပါဝင်မှု၊ Browser ကိုက်ညီမှု၊ လုံခြုံရေးစမ်းသပ်ချက်များ၊ ဖိုင်များ၏ လိုင်စင်နှင့် လူထုပံ့ပိုးမှုတို့အပေါ် မူတည်မည်ဖြစ်သည်။ အတိအကျ ထုတ်ဝေမည့်ရက်ကို သတ်မှတ်ထားခြင်း မရှိသေးပါ။
