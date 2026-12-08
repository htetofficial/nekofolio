/**
 * Neko Ecosystem — About & Partnership Portal Client Logic
 * - Responsive Single-Tree Navbar (ResizeObserver + Popover sync)
 * - 3-State Color Scheme Override (<meta name="color-scheme"> + cross-tab sync)
 * - Bilingual Myanmar / English / Both Switcher + Independent Manifesto Reader Toggle
 * - Live 10-App Showcase Filter + 6 Planned Future Apps + Upgrades + Future Initiatives
 * - Copyable Official Intro & Short/Long Pitch Kit (<dialog closedby="any"> + Safari fallback)
 * - Accessible Inquiry Form (:user-invalid + ARIA live sync + WeakMap fallback)
 */

const SCHEME_KEY = "neko-partner-scheme";
const LANG_KEY = "neko-partner-lang";
const CONTACT_EMAIL = "htethtet2025ideahub@gmail.com";

const APPS_DATA = [
  {
    id: "neko-hub",
    group: "mobile",
    name: "Neko Hub & Launcher",
    version: "v1.1.0",
    icon: "../hub/app-icons/neko-hub.png",
    platforms: "Android M3 · iPad (.ipa) · Win · macOS · Linux · Web",
    descBi: "Native Material 3 Android + iPad (.ipa) + Desktop App Manager · Auto-Discovery & Push Noti",
    descMy: "App အားလုံးကို Android, iPad, Windows, macOS, Linux & Web မှ Install, Auto-Update နှင့် Noti ရယူနိုင်",
    descEn: "Native Material 3 Android, iPad (.ipa) & desktop app manager with live new-app discovery, push alerts & SHA-256 verification.",
    url: "../hub/",
  },
  {
    id: "neko-mobile",
    group: "mobile",
    name: "NekoMobile",
    version: "v1.1.0",
    icon: "../hub/app-icons/nekomobile.png",
    platforms: "Android Phone (Native Kotlin)",
    descBi: "ဖုန်းသီးသန့် Mobile-First App · Live Rich Styles · Desktop Dicts · Databases · Page-Flip Reader",
    descMy: "Keyboard ရိုက်နေရင်း Live Styles, အဘိဓာန် 957K+, Database နှင့် စာရွက်လှန် Ebook Reader ပါဝင်",
    descEn: "Ground-up mobile-first writer with live styles above Neko Keyboard, offline dictionaries, databases & page-flip reader.",
    url: "https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-neko-mobile",
  },
  {
    id: "neko-keyboard",
    group: "mobile",
    name: "Neko Keyboard",
    version: "v1.9.0",
    icon: "../hub/app-icons/neko-keyboard.jpg",
    platforms: "Android Phone IME (0 Internet Perm)",
    descBi: "Online Shop Seller Mode 🛍️ · Myanglish Phonetic · 335k Offline Dict · 650+ Emojis · SoundPool",
    descMy: "100% Offline Online Shop Seller Mode (Reply 311+, Calc, ;mg), Myanglish, 335k အဘိဓာန် & Voice STT/TTS",
    descEn: "Zero-network-permission Android IME with Online Shop Seller Mode, Myanglish Phonetic, 335k offline dict & 650+ emojis.",
    url: "https://htetofficial.github.io/nekofolio/keyboard/",
  },
  {
    id: "neko-lite",
    group: "office",
    name: "Neko Desktop Lite",
    version: "v0.3.2 / Linux Nightly",
    icon: "../hub/app-icons/neko-lite.svg",
    platforms: "macOS · Win · Linux Nightly · Android Tablet · iPad",
    descBi: "~18–22 MiB Office App ၆ ခုလုံးပါ · Linux Nightly (.deb 19.2M / .AppImage) ပါထွက်ရှိပြီး",
    descMy: "ပေါ့ပါးမြန်ဆန်ပြီး Office App ၆ ခုလုံးနှင့် မြန်မာဖောင့် ၁၇ မျိုးပါဝင် (Linux Nightly ပါရရှိ)",
    descEn: "Compact native bundle shipping all 6 Office apps across macOS, Windows, Linux (Alpha Nightly), Android Tablet & iPad.",
    url: "https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite",
  },
  {
    id: "nekofolio",
    group: "office",
    name: "NekoFolio",
    version: "v0.3.1",
    icon: "../hub/app-icons/nekofolio.svg",
    platforms: "macOS Full · Lite · Web PWA",
    descBi: "500-Page Word & Book Studio (.docx/.pdf/.epub) · 957K Offline Dicts · Zotero & Local AI",
    descMy: "စာမျက်နှာ ၅၀၀ အထိ မြန်ဆန်သော စာရေးနှင့် စာအုပ်ဖန်တီးရေး Studio · အဘိဓာန် ၉.၅ သိန်းပါဝင်",
    descEn: "High-performance bilingual manuscript & Word processor with ICU Myanmar segmentation, 957K dicts & academic citations.",
    url: "../?app=folio",
  },
  {
    id: "nekogrid",
    group: "office",
    name: "NekoGrid",
    version: "Suite",
    icon: "../hub/app-icons/nekogrid.svg",
    platforms: "Desktop · Tablet · Web",
    descBi: "Spreadsheets · 35+ Excel & 7 Myanmar Formulas · Offline SVG Charts · .xlsx",
    descMy: "ဇယားတွက်ချက်မှု၊ မြန်မာဖော်မြူလာ ၇ မျိုး၊ Offline ဂရပ်ဖ်များနှင့် XLSX",
    descEn: "Offline spreadsheet studio with 35+ Excel formulas, 7 Myanmar functions (MMWORDS, VISS2KG, MMKFORMAT) & SVG charts.",
    url: "../?app=grid",
  },
  {
    id: "nekoframe",
    group: "office",
    name: "NekoFrame",
    version: "Suite",
    icon: "../hub/app-icons/nekoframe.svg",
    platforms: "Desktop · Tablet · Web",
    descBi: "Presentations · Slide Master · Layers · Symmetry Snap · Presenter View · .pptx",
    descMy: "Slide Master, Layers, Animation နှင့် Speaker Notes ပါဝင်သော Slide တင်ဆက်မှု",
    descEn: "Bilingual slide studio with Slide Master, layers, magnetic symmetry snap guides, presenter view & .pptx export.",
    url: "../?app=frame",
  },
  {
    id: "nekopress",
    group: "office",
    name: "NekoPress",
    version: "Suite",
    icon: "../hub/app-icons/nekopress.svg",
    platforms: "Desktop · Tablet · Web",
    descBi: "Book Typesetting · Paged.js Print Proof (6 Trim Sizes) · Offline EPUB 3.3 Validator",
    descMy: "စာအုပ်ပုံနှိပ်စစ်ဆေးခြင်း (Paged.js) နှင့် EPUB 3.3 စာအုပ်ထုတ်ဝေရေး Studio",
    descEn: "Dedicated book typesetting & print-proof studio with 6 trim sizes, Burmese page counters & 6-point EPUB 3.3 validator.",
    url: "../?app=press",
  },
  {
    id: "nekoreader",
    group: "office",
    name: "NekoReader",
    version: "Suite",
    icon: "../hub/app-icons/nekoreader.svg",
    platforms: "Desktop · Tablet · Web",
    descBi: "Offline E-Book Library (.epub/.cbz/.fb2/.mobi) · Paper/Sepia/Night · Quote Saver",
    descMy: "အင်တာနက်မလို E-Book စာအုပ်စင်နှင့် စာဖတ်စက် · Quote များကို မှတ်စုသို့ တိုက်ရိုက်သိမ်းနိုင်",
    descEn: "Offline e-book & comic library powered by foliate-js with IndexedDB bookshelf and 1-click Quote-to-Note capture.",
    url: "../?app=reader",
  },
  {
    id: "nekonote",
    group: "mobile",
    name: "Neko Note",
    version: "v1.0.0-nightly",
    icon: "../hub/app-icons/neko-note.png",
    platforms: "Android Phone & Tablet · iPad (.ipa) · Desktop · Web",
    descBi: "Standalone Phone/Tablet/iPad Nightly Apps · Live Styles · Sketch Canvas · [[Wiki-Links]] · AES-256 Lock",
    descMy: "Android ဖုန်း/Tablet APK & iPad IPA (Alpha Nightly) · ပုံဆွဲ Canvas · [[Wiki-Links]] · AES-256 Lock · Templates",
    descEn: "Standalone Android Phone, Tri-Pane Android Tablet & Apple Pencil iPad (.ipa) Alpha Nightly apps with Sketch Canvas, Wiki-Links & AES-256 lock.",
    url: "../neko-note/",
  },
  {
    id: "neko-connect",
    group: "desktop",
    name: "Neko Connect",
    version: "v0.1.0-nightly",
    icon: "../hub/app-icons/neko-connect.png",
    platforms: "Web PWA · macOS · Windows · Linux · Android · iPad",
    descBi: "Cross-Platform Device Ecosystem (Share, Clipboard Guard, Handoff, Sync Queue, Remote, Screen & AES-256 Backup)",
    descMy: "Device များကြား ဖိုင်ပို့ (Share)၊ Clipboard Guard၊ Handoff၊ Remote နှင့် AES-256 Backup စနစ် (Alpha Nightly)",
    descEn: "Zero-cloud cross-platform continuity uniting Share, Clipboard Guard, Handoff, Offline Sync Queue, Remote, Notifications, Screen & Encrypted Backup.",
    url: "../connect/",
  },
  {
    id: "neko-wiki",
    group: "desktop",
    name: "NekoWiki",
    version: "v0.1.0-nightly",
    icon: "../hub/app-icons/neko-wiki.png",
    platforms: "Web PWA · Android Phone & Tablet · macOS · Windows · Linux",
    descBi: "Wikipedia + Wiktionary + Academic Concept Dictionary + Custom Wiki Composer + Offline Packs (NMS-1.0)",
    descMy: "စွယ်စုံကျမ်း + Wiktionary + ပညာရပ်ဆိုင်ရာ အဘိဓာန် + ကိုယ်ပိုင်ဆောင်းပါးပြုစုစနစ် (Web · APK · Desktop · Tablet)",
    descEn: "Offline bilingual encyclopedia, Wiktionary etymology, academic concept dictionary, local Wiki composer & knowledge packs across Web, Android, Tablet & Desktop.",
    url: "../wiki/",
  },
];

const PLATFORMS_COVERAGE = [
  {
    nameBi: "📲 Android Tablet",
    nameMy: "📲 Android Tablet",
    nameEn: "📲 Android Tablet",
    nativeCount: 10,
    webExtra: 0,
    noteBi: "10/10 Native (Lite 6 + Hub + Mobile + KB + Note Tablet 🧪)",
    noteMy: "၁၀/၁၀ Native (Lite ၆ + Hub + Mobile + KB + Note Tablet 🧪)",
    noteEn: "10/10 Native (Lite 6 + Hub + Mobile + KB + Note Tablet 🧪)",
  },
  {
    nameBi: "📲 Apple iPad",
    nameMy: "📲 Apple iPad",
    nameEn: "📲 Apple iPad",
    nativeCount: 8,
    webExtra: 0,
    noteBi: "8/10 Native (.ipa: Hub + Lite 6 + Neko Note 🧪) / Safari PWA",
    noteMy: "၈/၁၀ Native (.ipa: Hub + Lite ၆ + Note 🧪) / Safari PWA",
    noteEn: "8/10 Native (.ipa: Hub + Lite 6 + Neko Note 🧪) / Safari PWA",
  },
  {
    nameBi: "🍎 macOS (M1–M4)",
    nameMy: "🍎 macOS (M1–M4)",
    nameEn: "🍎 macOS (M1–M4)",
    nativeCount: 8,
    webExtra: 0,
    noteBi: "8/10 Native (Full 489M + Lite + Hub)",
    noteMy: "၈/၁၀ Native (Full 489M + Lite + Hub)",
    noteEn: "8/10 Native (Full 489M + Lite + Hub)",
  },
  {
    nameBi: "💻 Windows PC (x64)",
    nameMy: "💻 Windows PC (x64)",
    nameEn: "💻 Windows PC (x64)",
    nativeCount: 8,
    webExtra: 0,
    noteBi: "8/10 Native (Lite 6 + Hub · .exe/.msi)",
    noteMy: "၈/၁၀ Native (Lite ၆ + Hub · .exe/.msi)",
    noteEn: "8/10 Native (Lite 6 + Hub · .exe/.msi)",
  },
  {
    nameBi: "🐧 Linux (x64)",
    nameMy: "🐧 Linux (x64)",
    nameEn: "🐧 Linux (x64)",
    nativeCount: 8,
    webExtra: 0,
    noteBi: "8/10 Native (Hub + Lite Nightly 🧪 .deb/.AppImage) + PWA",
    noteMy: "၈/၁၀ Native (Hub + Lite Nightly 🧪 .deb/.AppImage) + PWA",
    noteEn: "8/10 Native (Hub + Lite Nightly 🧪 .deb/.AppImage) + PWA",
  },
  {
    nameBi: "📱 Android Phone",
    nameMy: "📱 Android ဖုန်း",
    nameEn: "📱 Android Phone",
    nativeCount: 4,
    webExtra: 5,
    noteBi: "4 Native Phone (Hub + Mobile + KB + Note 🧪) + 5 Web PWA",
    noteMy: "ဖုန်း Native ၄ ခု (Hub + Mobile + KB + Note 🧪) + Web ၅ ခု",
    noteEn: "4 Native Phone (Hub + Mobile + KB + Note 🧪) + 5 Web PWA",
  },
  {
    nameBi: "🌐 Web Browser (PWA)",
    nameMy: "🌐 Web Browser (PWA)",
    nameEn: "🌐 Web Browser (PWA)",
    nativeCount: 0,
    webExtra: 7,
    noteBi: "7/10 Zero-Install Offline PWA (+ /neko-note/ Studio)",
    noteMy: "၇/၁၀ Install မလို Offline PWA (+ /neko-note/ Studio)",
    noteEn: "7/10 Zero-Install Offline PWA (+ /neko-note/ Studio)",
  },
];

const INSTALLER_SIZES = [
  { labelBi: "🌐 Web PWA First Boot (Gzip JS)", labelMy: "🌐 Web PWA စတင်ဖွင့်ချိန် (Gzip JS)", labelEn: "🌐 Web PWA Initial Boot (Gzip JS)", sizeMiB: 0.1, display: "0.10 MiB (102 KB)", tier: "tiny" },
  { labelBi: "📝 iPad Neko Note Nightly (.ipa) 🧪", labelMy: "📝 iPad Neko Note Nightly (.ipa) 🧪", labelEn: "📝 iPad Neko Note Nightly (.ipa) 🧪", sizeMiB: 1.71, display: "1.71 MiB", tier: "tiny" },
  { labelBi: "🐱 iPad Neko Hub (.ipa)", labelMy: "🐱 iPad Neko Hub (.ipa)", labelEn: "🐱 iPad Neko Hub (.ipa)", sizeMiB: 2.74, display: "2.74 MiB", tier: "tiny" },
  { labelBi: "💻 Windows Neko Hub (.exe/.msi)", labelMy: "💻 Windows Neko Hub (.exe/.msi)", labelEn: "💻 Windows Neko Hub (.exe/.msi)", sizeMiB: 2.83, display: "2.83 MiB", tier: "tiny" },
  { labelBi: "🐧 Linux Neko Hub (.deb)", labelMy: "🐧 Linux Neko Hub (.deb)", labelEn: "🐧 Linux Neko Hub (.deb)", sizeMiB: 3.30, display: "3.30 MiB", tier: "tiny" },
  { labelBi: "📝 Neko Note Phone & Tablet (.apk) 🧪", labelMy: "📝 Neko Note ဖုန်း & Tablet (.apk) 🧪", labelEn: "📝 Neko Note Phone & Tablet (.apk) 🧪", sizeMiB: 4.81, display: "4.81 MiB", tier: "tiny" },
  { labelBi: "📱 NekoMobile Android (.apk)", labelMy: "📱 NekoMobile Android ဖုန်း (.apk)", labelEn: "📱 NekoMobile Android (.apk)", sizeMiB: 4.98, display: "4.98 MiB", tier: "tiny" },
  { labelBi: "🐱 Neko Hub Android M3 (.apk)", labelMy: "🐱 Neko Hub Android M3 (.apk)", labelEn: "🐱 Neko Hub Android M3 (.apk)", sizeMiB: 5.28, display: "5.28 MiB", tier: "tiny" },
  { labelBi: "🎀 Neko Keyboard Android (.apk)", labelMy: "🎀 Neko Keyboard Android (.apk)", labelEn: "🎀 Neko Keyboard Android (.apk)", sizeMiB: 5.50, display: "5.50 MiB", tier: "tiny" },
  { labelBi: "🍎 macOS Neko Hub (.dmg)", labelMy: "🍎 macOS Neko Hub (.dmg)", labelEn: "🍎 macOS Neko Hub (.dmg)", sizeMiB: 5.90, display: "5.90 MiB", tier: "tiny" },
  { labelBi: "💻 Windows Desktop Lite (All 6 Apps)", labelMy: "💻 Windows Desktop Lite (App ၆ ခုလုံး)", labelEn: "💻 Windows Desktop Lite (All 6 Apps)", sizeMiB: 17.69, display: "17.69 MiB", tier: "lite" },
  { labelBi: "📲 iPad Desktop Lite (.ipa)", labelMy: "📲 iPad Desktop Lite (.ipa)", labelEn: "📲 iPad Desktop Lite (.ipa)", sizeMiB: 18.90, display: "18.90 MiB", tier: "lite" },
  { labelBi: "🐧 Linux Desktop Lite Nightly (.deb) 🧪", labelMy: "🐧 Linux Desktop Lite Nightly (.deb) 🧪", labelEn: "🐧 Linux Desktop Lite Nightly (.deb) 🧪", sizeMiB: 19.16, display: "19.16 MiB (.AppImage 94.2M)", tier: "lite" },
  { labelBi: "🍎 macOS Desktop Lite (All 6 Apps)", labelMy: "🍎 macOS Desktop Lite (App ၆ ခုလုံး)", labelEn: "🍎 macOS Desktop Lite (All 6 Apps)", sizeMiB: 20.65, display: "20.65 MiB", tier: "lite" },
  { labelBi: "📲 Android Tablet Lite (.apk)", labelMy: "📲 Android Tablet Lite (.apk)", labelEn: "📲 Android Tablet Lite (.apk)", sizeMiB: 21.88, display: "21.88 MiB", tier: "lite" },
  { labelBi: "✨ macOS Full Offline (AI 360M + Dicts + Pandoc/Typst)", labelMy: "✨ macOS Full Offline (AI + Dict ၉.၅ သိန်း + Pandoc/Typst)", labelEn: "✨ macOS Full Offline (AI 360M + 957K Dicts + Pandoc/Typst)", sizeMiB: 488.62, display: "488.62 MiB", tier: "full" },
];

const EDITION_PROFILES = [
  {
    icon: "🌐",
    nameBi: "Web / Offline PWA",
    nameMy: "Web / Offline PWA",
    nameEn: "Web / Offline PWA",
    size: "102 KB boot · 11.7 MiB core",
    metrics: [
      { labelBi: "Zero-Install Ease", labelMy: "Install မလို လွယ်ကူမှု", labelEn: "Zero-Install Ease", pct: 100 },
      { labelBi: "Offline Readiness", labelMy: "Offline အသုံးပြုနိုင်မှု", labelEn: "Offline Readiness", pct: 92 },
      { labelBi: "Small Footprint", labelMy: "ဖိုင်ဆိုဒ် ပေါ့ပါးမှု", labelEn: "Small Footprint", pct: 96 },
      { labelBi: "Local AI / Dict Power", labelMy: "Local AI & အဘိဓာန်", labelEn: "Local AI / Dict Power", pct: 78 },
    ],
  },
  {
    icon: "📱",
    nameBi: "Native Android Suite",
    nameMy: "Native Android ဖုန်း Suite",
    nameEn: "Native Android Suite",
    size: "4.98–5.50 MiB / app",
    metrics: [
      { labelBi: "Thumb-First UX", labelMy: "ဖုန်းသီးသန့် အဆင်ပြေမှု", labelEn: "Thumb-First UX", pct: 100 },
      { labelBi: "Offline Readiness", labelMy: "Offline အသုံးပြုနိုင်မှု", labelEn: "Offline Readiness", pct: 100 },
      { labelBi: "Small Footprint", labelMy: "ဖိုင်ဆိုဒ် ပေါ့ပါးမှု", labelEn: "Small Footprint", pct: 95 },
      { labelBi: "OS Keyboard & Noti", labelMy: "OS Keyboard & Noti", labelEn: "OS Keyboard & Noti", pct: 100 },
    ],
  },
  {
    icon: "🪶",
    nameBi: "Neko Desktop Lite",
    nameMy: "Neko Desktop Lite",
    nameEn: "Neko Desktop Lite",
    size: "17.7–21.9 MiB (6 Apps)",
    metrics: [
      { labelBi: "Cross-Platform Reach", labelMy: "စက်အမျိုးစုံ ရရှိနိုင်မှု", labelEn: "Cross-Platform Reach", pct: 95 },
      { labelBi: "Offline Readiness", labelMy: "Offline အသုံးပြုနိုင်မှု", labelEn: "Offline Readiness", pct: 95 },
      { labelBi: "Small Footprint", labelMy: "ဖိုင်ဆိုဒ် ပေါ့ပါးမှု", labelEn: "Small Footprint", pct: 88 },
      { labelBi: "Modular Dict / OCR / AI", labelMy: "လိုမှဒေါင်း Dict/OCR/AI", labelEn: "Modular Dict / OCR / AI", pct: 86 },
    ],
  },
  {
    icon: "✨",
    nameBi: "Full Offline macOS",
    nameMy: "Full Offline macOS",
    nameEn: "Full Offline macOS",
    size: "488.62 MiB All-in-One",
    metrics: [
      { labelBi: "Out-of-Box Offline", labelMy: "တန်းသုံး ၁၀၀% Offline", labelEn: "Out-of-Box Offline", pct: 100 },
      { labelBi: "Native SQLite / Pandoc", labelMy: "Rust SQLite / Pandoc / Typst", labelEn: "Rust SQLite / Pandoc / Typst", pct: 100 },
      { labelBi: "Local AI (360M)", labelMy: "Local AI 360M & Speech", labelEn: "Local AI (360M & Speech)", pct: 100 },
      { labelBi: "Small Footprint", labelMy: "ဖိုင်ဆိုဒ် ပေါ့ပါးမှု", labelEn: "Small Footprint", pct: 24 },
    ],
  },
];

const PLATFORM_SPEC_ROWS = [
  {
    platform: "📱 Android Phone",
    appsBi: "Neko Hub, NekoMobile, Neko Keyboard + Neko Note Phone 🧪 (4 Native) + Web PWA",
    appsMy: "Neko Hub, NekoMobile, Neko Keyboard + Neko Note ဖုန်း 🧪 (Native ၄) + Web",
    appsEn: "Neko Hub, NekoMobile, Neko Keyboard + Neko Note Phone 🧪 (4 Native) + Web PWA",
    format: ".apk (4.81 – 5.50 MiB)",
    engineBi: "Native Kotlin 2.0 · Material Design 3 · SDK 35",
    engineMy: "Native Kotlin 2.0 · Material Design 3 · SDK 35",
    engineEn: "Native Kotlin 2.0 · Material Design 3 · SDK 35",
    offlineBi: "100% Offline · Keyboard & Note 0 Internet Perm · 957K Dict Packs · AES-256 Lock",
    offlineMy: "100% Offline · Keyboard/Note အင်တာနက်မယူ · Dict 957K · AES-256 Lock",
    offlineEn: "100% Offline · Zero-Net Keyboard & Note · 957K Dicts · AES-256 Lock",
    bestBi: "ဖုန်းသီးသန့် စာရေး၊ မှတ်စု/ပုံဆွဲ၊ မြန်မာ Keyboard နှင့် Page-Flip စာဖတ်ခြင်း",
    bestMy: "ဖုန်းသီးသန့် စာရေး၊ မှတ်စု/ပုံဆွဲ၊ မြန်မာ Keyboard နှင့် စာရွက်လှန်စာဖတ်ခြင်း",
    bestEn: "Daily phone writing, rich sketching notes, system Myanmar IME & pocket reading",
  },
  {
    platform: "📲 Android Tablet",
    appsBi: "Desktop Lite (6 Office) + Neko Note Tablet 🧪 (Tri-Pane) + Hub, Mobile & KB",
    appsMy: "Desktop Lite (Office ၆ ခု) + Neko Note Tablet 🧪 + Hub, Mobile နှင့် KB",
    appsEn: "Desktop Lite (6 Office) + Neko Note Tablet 🧪 (Tri-Pane) + Hub, Mobile & KB",
    format: ".apk ARM64 (4.81M Note / 21.88M Lite)",
    engineBi: "Tauri v2 Tablet Suite + Native Kotlin Tri-Pane Studio",
    engineMy: "Tauri v2 Tablet Suite + Native Kotlin Tri-Pane Studio",
    engineEn: "Tauri v2 Tablet Suite + Native Kotlin Tri-Pane Studio",
    offlineBi: "All 10 Apps Offline · Split Sketch Pad · On-demand Dict / OCR / AI",
    offlineMy: "App ၁၀ ခုလုံး Offline · Split Sketch Pad · Dict / OCR / AI လိုမှဒေါင်း",
    offlineEn: "All 10 apps offline · Side-by-side Split Sketch · Modular Dict / OCR / AI",
    bestBi: "Tablet မျက်နှာပြင်ကျယ်ဖြင့် စာမူ၊ ဇယား၊ Slide၊ ပုံဆွဲမှတ်စုနှင့် စာအုပ်ဖန်တီးခြင်း",
    bestMy: "Tablet မျက်နှာပြင်ကျယ်ဖြင့် ရုံးသုံး ၆ မျိုး + Tri-Pane မှတ်စု အသုံးပြုခြင်း",
    bestEn: "Wide-screen tablet workstation combining Office Suite, Tri-Pane Note & Keyboard",
  },
  {
    platform: "📲 Apple iPad / iOS",
    appsBi: "Safari Offline PWA (လူတိုင်းအတွက် အကောင်းဆုံး) · Advanced Sideload .ipa ၃ ခု (Hub / Lite / Note 🧪)",
    appsMy: "Safari Offline PWA (သာမန် User တိုင်းအတွက်) · Advanced Sideload .ipa ၃ ခု",
    appsEn: "Safari Offline PWA (Recommended for everyone) · 3 Advanced Sideload .ipa builds (Hub / Lite / Note 🧪)",
    format: "Safari PWA (Instant) · .ipa Pro Only (1.71 / 2.74 / 18.9 MiB)",
    engineBi: "Audited Safari 15–18 Offline PWA · Tauri v2 iPadOS (.ipa Sideload)",
    engineMy: "Safari 15–18 Offline PWA · Tauri v2 iPadOS (.ipa Sideload)",
    engineEn: "Audited Safari 15–18 Offline PWA · Tauri v2 iPadOS (.ipa Sideload)",
    offlineBi: "iOS/iPadOS ≠ Android — .ipa ကို နှိပ်ရုံနဲ့မသွင်းနိုင် (AltStore/SideStore လို) · Safari PWA က အလွယ်ဆုံး",
    offlineMy: "iOS/iPadOS သည် Android နှင့်မတူ၍ .ipa ကို နှိပ်ရုံဖြင့်မသွင်းနိုင် — Safari Add to Home Screen သုံးပါ",
    offlineEn: "iOS/iPadOS ≠ Android: .ipa cannot tap-to-install like Android .apk (needs AltStore/Xcode); use Safari PWA!",
    bestBi: "သာမန် User များ Safari → Add to Home Screen · .ipa သည် Sideload တတ်သူ/Developer များအတွက်သာ",
    bestMy: "လူတိုင်းအတွက် Safari Offline PWA · .ipa သည် နည်းပညာကျွမ်းကျင်သူ/Sideload သမားများအတွက်သာ",
    bestEn: "Safari Add-to-Home-Screen for everyday users; .ipa strictly for sideloaders & developers",
  },
  {
    platform: "💻 Windows PC (x64)",
    appsBi: "Neko Hub + Neko Desktop Lite (All 6 Office Apps)",
    appsMy: "Neko Hub + Neko Desktop Lite (Office App ၆ ခုလုံး)",
    appsEn: "Neko Hub + Neko Desktop Lite (All 6 Office Apps)",
    format: ".exe / .msi (2.83 + 17.69 MiB)",
    engineBi: "Rust / Tauri v2 + Windows WebView2 Native Shell",
    engineMy: "Rust / Tauri v2 + Windows WebView2 Native App",
    engineEn: "Rust / Tauri v2 + Windows WebView2 Native Shell",
    offlineBi: "All 6 Apps + 17 Fonts Offline · Modular Dict / OCR / AI",
    offlineMy: "App ၆ ခု + ဖောင့် ၁၇ မျိုး Offline · Dict/OCR/AI လိုမှဒေါင်း",
    offlineEn: "All 6 apps + 17 fonts offline · On-demand Dict / OCR / AI",
    bestBi: "Windows ကွန်ပျူတာအားလုံးတွင် ပေါ့ပါးမြန်ဆန်စွာ ရုံးသုံး/စာရေးခြင်း",
    bestMy: "Windows PC တွင် ဖိုင်ဆိုဒ်အသေးဆုံးဖြင့် ရုံးသုံး ၆ မျိုးသုံးခြင်း",
    bestEn: "Smallest native desktop installers (.exe/.msi) for schools & offices",
  },
  {
    platform: "🍎 macOS (M1–M4)",
    appsBi: "Neko Hub + Desktop Lite + Full Offline Edition (6 Office Apps)",
    appsMy: "Neko Hub + Desktop Lite + Full Offline Edition (Office ၆ ခု)",
    appsEn: "Neko Hub + Desktop Lite + Full Offline Edition (All 6 Office Apps)",
    format: ".dmg (5.9 / 20.65 / 488.62 MiB)",
    engineBi: "Rust / Tauri v2 + Native SQLite FTS5 + llama.cpp + Pandoc/Typst",
    engineMy: "Rust / Tauri v2 + Native SQLite FTS5 + llama.cpp + Pandoc/Typst",
    engineEn: "Rust / Tauri v2 + Rust SQLite FTS5 + llama.cpp + Pandoc/Typst",
    offlineBi: "Full Edition: 957K Dicts, AI 360M, OCR, Pandoc, Typst, Apple Speech",
    offlineMy: "Full Edition တွင် Dict ၉.၅ သိန်း၊ AI 360M, OCR, Pandoc, Typst အကုန်ပါ",
    offlineEn: "Full .dmg pre-bundles 957K SQLite dicts, AI 360M, OCR, Pandoc & Typst",
    bestBi: "တစ်ခါဒေါင်းရုံဖြင့် ဘာမှထပ်မလိုသော အပြည့်စုံဆုံး Pro Offline Studio",
    bestMy: "အင်တာနက်လုံးဝမရှိဘဲ Pro စာအုပ်ထုတ်ဝေရေးနှင့် Local AI အပြည့်အစုံသုံးခြင်း",
    bestEn: "Most complete all-in-one offline academic & book publishing workstation",
  },
  {
    platform: "🐧 Linux (x64)",
    appsBi: "Native Neko Hub + Native Neko Desktop Lite Nightly 🧪 (All 6 Office Apps)",
    appsMy: "Native Neko Hub + Native Desktop Lite Nightly 🧪 (Office ၆ ခုလုံး)",
    appsEn: "Native Neko Hub + Native Neko Desktop Lite Nightly 🧪 (All 6 Office Apps)",
    format: ".deb (3.3 / 19.16 MiB) · .AppImage (78.3 / 94.2 MiB)",
    engineBi: "Rust / Tauri v2 GTK + WebKitGTK Native Packages + PWA",
    engineMy: "Rust / Tauri v2 Native (.deb & .AppImage) + Offline PWA",
    engineEn: "Rust / Tauri v2 Native (.deb & portable .AppImage) + Offline PWA",
    offlineBi: "Native Hub Stable + Native Desktop Lite Alpha Nightly (.deb/.AppImage) + PWA",
    offlineMy: "Native Hub (Stable) + Native Desktop Lite (Alpha Nightly) + Offline PWA",
    offlineEn: "Native Hub (Stable) + Native Desktop Lite (Alpha Nightly) + Offline PWA",
    bestBi: "Ubuntu / Debian / Mint / Arch အသုံးပြုသူများအတွက် Native .deb & .AppImage",
    bestMy: "Ubuntu / Debian နှင့် Linux သုံးသူများအတွက် Native .deb & .AppImage",
    bestEn: "Open-source Linux desktops with native Hub + Alpha Nightly Desktop Lite",
  },
  {
    platform: "🌐 Web / PWA",
    appsBi: "Neko Hub Web + All 6 Office Apps + Standalone /neko-note/ Nightly Studio",
    appsMy: "Neko Hub Web + Office ၆ ခုလုံး + /neko-note/ Nightly Studio (Install မလို)",
    appsEn: "Neko Hub Web + All 6 Office Apps + Standalone /neko-note/ Nightly Studio",
    format: "URL · 102 KB Boot · 11.66 MiB Core",
    engineBi: "Smart Delta SW v2 · Web Workers · WebAssembly (wllama / OCR)",
    engineMy: "Smart Delta SW v2 · Web Workers · WebAssembly (AI / OCR)",
    engineEn: "Smart Delta PWA v2 · Off-Main-Thread Workers · WASM AI & OCR",
    offlineBi: "Airplane Mode Ready · ~98% Delta Savings · Web Christmas Edition",
    offlineMy: "တစ်ခါဖွင့်ပြီး Offline သုံးနိုင် · Update ဒေတာ 98% သက်သာ · Christmas UI",
    offlineEn: "Works offline after first visit · 3 No-VPN Mirrors · Web Christmas UI",
    bestBi: "ဘယ်စက်မဆို Admin ခွင့်ပြုချက်မလိုဘဲ တစ်ချက်နှိပ် တန်းစမ်းသုံးခြင်း",
    bestMy: "Chromebook, iPhone နှင့် ကျောင်းကွန်ပျူတာများတွင် ဘာမှမသွင်းဘဲ တန်းသုံးခြင်း",
    bestEn: "Instant zero-install access on Chromebooks, lab PCs & Myanmar No-VPN",
  },
];

const MATRIX_ROWS = [
  { app: "🐱 Neko Hub v1.1.0", cells: ["native", "native", "native", "native", "native", "native", "web"] },
  { app: "📱 NekoMobile v1.1.0", cells: ["native", "native", "none", "none", "none", "none", "none"] },
  { app: "🎀 Neko Keyboard v1.9.0", cells: ["native", "native", "none", "none", "none", "none", "none"] },
  { app: "📝 Neko Note (v1.0.0 🧪)", cells: ["nightly", "nightly", "nightly", "lite", "native", "nightly", "web"] },
  { app: "🪶 Neko Desktop Lite", cells: ["none", "native", "lite", "native", "native", "nightly", "web"] },
  { app: "✍️ NekoFolio", cells: ["web", "lite", "lite", "lite", "native", "nightly", "web"] },
  { app: "📊 NekoGrid", cells: ["web", "lite", "lite", "lite", "native", "nightly", "web"] },
  { app: "🎞️ NekoFrame", cells: ["web", "lite", "lite", "lite", "native", "nightly", "web"] },
  { app: "📖 NekoPress", cells: ["web", "lite", "lite", "lite", "native", "nightly", "web"] },
  { app: "📚 NekoReader", cells: ["web", "lite", "lite", "lite", "native", "nightly", "web"] },
];

const PLATFORM_LIST_CARDS = [
  {
    name: "📱 Android Phone (Android ဖုန်း)",
    countBi: "4 Native Phone Apps (3 Stable + 1 Nightly 🧪)",
    countMy: "ဖုန်း Native ၄ ခု (Stable ၃ + Nightly ၁ 🧪)",
    countEn: "4 Native Phone Apps (3 Stable + 1 Nightly 🧪)",
    summaryBi: "Desktop ကို ဖုန်းပေါ်ချုံ့တင်ထားတာ မဟုတ်ဘဲ ဖုန်းလက်မတစ်ချောင်းတည်းနဲ့ အဆင်ပြေအောင် Kotlin ဖြင့် သီးသန့်တည်ဆောက်ထားသော Suite ဖြစ်ပါသည်။",
    summaryMy: "Desktop ကို ချုံ့ထားတာမဟုတ်ဘဲ ဖုန်းအတွက် အစမှအဆုံး Native Kotlin ဖြင့် သီးသန့်တည်ဆောက်ထားပါသည်။",
    summaryEn: "Purpose-built native Kotlin smartphone experience — never a cramped desktop shrink-down.",
    bulletsBi: [
      "NekoMobile v1.1.0 (4.98 MiB): Keyboard အပေါ် Live Text Styles, 957K Desktop Dicts, Databases, File System & Page-Flip Reader",
      "Neko Keyboard v1.9.0 (21.61 MiB): Zero Internet · Seller Mode 🛍️ · Myanglish · 335k Dict · 650+ Emojis",
      "Neko Hub v1.1.0 (5.28 MiB): Native Material 3 Auto-Updater, App အသစ် Auto-Discovery & Push Notifications",
      "🧪 Neko Note Phone v1.0.0-nightly (4.81 MiB · Alpha Nightly): Zero-Net standalone notes with Sketch Canvas, [[Wiki-Links]], AES-256 PIN Lock & Templates",
    ],
    bulletsMy: [
      "NekoMobile v1.1.0 (4.98 MiB): Live Text Styles, 957K အဘိဓာန်၊ Database, File System နှင့် စာရွက်လှန် E-Book Reader",
      "Neko Keyboard v1.9.0 (21.61 MiB): Offline Seller Mode 🛍️ · Myanglish · 335k အဘိဓာန် · 650+ Emojis",
      "Neko Hub v1.1.0 (5.28 MiB): Material 3 Auto-Updater, App အသစ် Auto-Discovery နှင့် Android Push Noti",
      "🧪 Neko Note ဖုန်း v1.0.0-nightly (4.81 MiB · Alpha Nightly): ပုံဆွဲ Canvas, [[Wiki-Links]], AES-256 Lock & Template ၅ မျိုး",
    ],
    bulletsEn: [
      "NekoMobile v1.1.0 (4.98 MiB): Live WYSIWYG styles above keyboard, 957K offline dicts, databases & finger-drag page-flip reader",
      "Neko Keyboard v1.9.0 (21.61 MiB): Zero network, Online Shop Seller Mode, Myanglish Phonetic, 335k offline dict & 650+ emojis",
      "Neko Hub v1.1.0 (5.28 MiB): Native Material 3 app manager with WorkManager background sync & push alerts",
      "🧪 Neko Note Phone v1.0.0-nightly (4.81 MiB · Alpha Nightly): Zero-internet standalone notes with Sketch Canvas, Wiki-Links, AES-256 lock & voice notes",
    ],
    caveatBi: "⚠️ သိထားရန် — ဖုန်းတွင် .apk တိုက်ရိုက်သွင်းရန် 'Install unknown apps' ဖွင့်ပေးရပါမည် (Neko Note Phone သည် Alpha Nightly စမ်းသပ်အဆင့်ဖြစ်သည်)။",
    caveatMy: "⚠️ သိထားရန် — .apk သွင်းရန် 'Install unknown apps' ဖွင့်ပေးရပါမည် (Neko Note Phone သည် Alpha Nightly ဖြစ်သည်)။",
    caveatEn: "⚠️ Note: Direct .apk install requires allowing 'Install unknown apps'; Neko Note Phone is currently Alpha Nightly (Experimental).",
  },
  {
    name: "📲 Android Tablet (Android တက်ဘလက်)",
    countBi: "All 10 Apps Native (+ Note Tablet 🧪)",
    countMy: "App ၁၀ ခုလုံး Native (+ Note Tablet 🧪)",
    countEn: "All 10 Apps Native (+ Note Tablet 🧪)",
    summaryBi: "တက်ဘလက်မျက်နှာပြင်ကျယ်အတွက် Office App ၆ ခုလုံးပါသော Neko Desktop Lite APK အပြင် Tri-Pane Neko Note Tablet Nightly နှင့် Android Phone App များကိုပါ တွဲသုံးနိုင်ပါသည်။",
    summaryMy: "မျက်နှာပြင်ကျယ်အတွက် Office ၆ ခုလုံးပါ Desktop Lite အပြင် Tri-Pane Neko Note Tablet Nightly နှင့် Phone App များပါ တွဲသုံးနိုင်ပါသည်။",
    summaryEn: "Combines the full 6-app desktop-grade Office suite with the dedicated Tri-Pane Neko Note Tablet app, Neko Hub & Neko Keyboard.",
    bulletsBi: [
      "Neko Desktop Lite v0.3.2-lite (21.88 MiB ARM64 APK): NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote",
      "🧪 Neko Note Tablet v1.0.0-nightly (4.81 MiB · Alpha Nightly): Tri-Pane Studio + Live Split-Screen Sketch Pad + Ctrl+B/I/U/S shortcuts",
      "Pairs seamlessly with system Neko Keyboard & Neko Hub Material 3 Android mode switcher (Phone / Tablet)",
    ],
    bulletsMy: [
      "Neko Desktop Lite v0.3.2-lite (21.88 MiB APK): Office App ၆ ခုလုံး + မြန်မာဖောင့် ၁၇ မျိုး + ဘာသာ ၆ မျိုး Keyboard",
      "🧪 Neko Note Tablet v1.0.0-nightly (4.81 MiB · Alpha Nightly): Tri-Pane Studio + Split Sketch Canvas + Keyboard Shortcuts",
      "Neko Keyboard နှင့် Neko Hub (Phone / Tablet Mode) တို့နှင့် တွဲဖက်သုံးနိုင်",
    ],
    bulletsEn: [
      "Neko Desktop Lite v0.3.2-lite (21.88 MiB ARM64 APK): All 6 Office & publishing apps + 17 Myanmar fonts + 6-script keyboard",
      "🧪 Neko Note Tablet v1.0.0-nightly (4.81 MiB · Alpha Nightly): Dedicated Tri-Pane layout with side-by-side Split Sketch Canvas & keyboard shortcuts",
      "Fully compatible with Neko Keyboard IME and Neko Hub's Tablet/Phone catalog switcher",
    ],
    caveatBi: "⚠️ သိထားရန် — Local AI, OCR နှင့် အဘိဓာန်ကြီးများကို Lite ထဲမှ လိုအပ်မှသာ Download ဆွဲရပါမည် (Neko Note Tablet သည် Alpha Nightly ဖြစ်သည်)။",
    caveatMy: "⚠️ သိထားရန် — Local AI, OCR နှင့် အဘိဓာန်ကြီးများကို လိုအပ်မှသာ App ထဲမှ ထပ်ဒေါင်းရပါမည်။",
    caveatEn: "⚠️ Note: Large AI, OCR, and dictionary packs download on demand in Lite; standalone Neko Note Tablet is Alpha Nightly.",
  },
  {
    name: "🍎 macOS (Apple Silicon M1–M4)",
    countBi: "Full 488.6M + Lite 20.7M + Hub 5.9M",
    countMy: "Full 488.6M + Lite 20.7M + Hub 5.9M",
    countEn: "Full 488.6M + Lite 20.7M + Hub 5.9M",
    summaryBi: "လက်ရှိတွင် အပြည့်စုံဆုံး Desktop Platform ဖြစ်ပြီး Lite Edition နှင့် အကုန်ပါ Full Offline Edition နှစ်မျိုးလုံး ရွေးချယ်နိုင်ပါသည်။",
    summaryMy: "Lite Edition ရော အကုန်ပါ Full Offline Edition ပါ နှစ်မျိုးလုံးရရှိနိုင်သော အပြည့်စုံဆုံး Desktop Platform ဖြစ်ပါသည်။",
    summaryEn: "The richest workstation platform — the only OS shipping both compact Lite and all-in-one Full Offline editions.",
    bulletsBi: [
      "Full Offline macOS v0.3.1 (488.62 MiB .dmg): Rust SQLite FTS5 957K dicts, llama.cpp SmolLM2-360M, OCR, Pandoc, Typst & Apple Speech",
      "Neko Desktop Lite v0.3.2-lite (20.65 MiB .dmg): Fast ~20 MB modular edition for smaller storage",
      "Neko Hub v1.1.0 (5.90 MiB .dmg): Manage channels (Stable/Beta/Nightly) and versions",
    ],
    bulletsMy: [
      "Full Offline macOS v0.3.1 (488.62 MiB .dmg): SQLite အဘိဓာန် ၉.၅ သိန်း၊ AI 360M, OCR, Pandoc, Typst, Apple Speech အကုန်ပါပြီး",
      "Neko Desktop Lite v0.3.2-lite (20.65 MiB .dmg): ဖိုင်ဆိုဒ်သေးသေးလိုချင်သူများအတွက် Modular Lite",
      "Neko Hub v1.1.0 (5.90 MiB .dmg): Channel နှင့် ဗားရှင်းစီမံခန့်ခွဲမှု",
    ],
    bulletsEn: [
      "Full Offline macOS v0.3.1 (488.62 MiB .dmg): Pre-bundles Rust SQLite 957K dicts, SmolLM2-360M, OCR, Pandoc, Typst & Apple Speech",
      "Neko Desktop Lite v0.3.2-lite (20.65 MiB .dmg): 95.8% smaller bundle with on-demand packs",
      "Neko Hub v1.1.0 (5.90 MiB .dmg): One-place version & channel manager",
    ],
    caveatBi: "⚠️ သိထားရန် — Apple Silicon (aarch64) အတွက် ထုတ်ဝေထားပြီး Apple Notarization Sponsor မရမီ Gatekeeper ခွင့်ပြုချက် တစ်ကြိမ်ပေးရနိုင်ပါသည်။",
    caveatMy: "⚠️ သိထားရန် — Apple Silicon (M1–M4) အတွက်ဖြစ်ပြီး Notarization မရမီ Gatekeeper ခွင့်ပြုချက် တစ်ကြိမ်ပေးရနိုင်ပါသည်။",
    caveatEn: "⚠️ Note: Built for Apple Silicon (M1–M4); unsigned open-source builds require one-time Gatekeeper approval until notarization is funded.",
  },
  {
    name: "💻 Windows PC (x64)",
    countBi: "Hub 2.83M + Lite 17.69M (.exe/.msi)",
    countMy: "Hub 2.83M + Lite 17.69M (.exe/.msi)",
    countEn: "Hub 2.83M + Lite 17.69M (.exe/.msi)",
    summaryBi: "Desktop Platform များအနက် ဖိုင်ဆိုဒ်အသေးဆုံး Native Installer (.exe & .msi) များဖြင့် Office App ၆ ခုလုံးကို အင်တာနက်မလို သုံးနိုင်ပါသည်။",
    summaryMy: "ဖိုင်ဆိုဒ်အသေးဆုံး .exe / .msi Installer များဖြင့် Office App ၆ ခုလုံးကို Offline အပြည့်အဝ သုံးနိုင်ပါသည်။",
    summaryEn: "Ultra-compact native Rust/Tauri (.exe & .msi) installers delivering all 6 Office apps plus Neko Hub.",
    bulletsBi: [
      "Neko Desktop Lite v0.3.2-lite: 17.69 MiB (.exe) / 18.09 MiB (.msi) — all 6 Office apps + 17 Myanmar fonts + 6-script keyboard",
      "Neko Hub v1.1.0: 2.83 MiB (.exe / .msi) — lightweight desktop launcher & version manager",
      "On-demand Modular Manager downloads Dictionaries (~15–23 MiB), OCR (~22 MiB) & Local AI (~128 MiB) into local storage",
    ],
    bulletsMy: [
      "Neko Desktop Lite v0.3.2-lite (17.69 MiB .exe / 18.09 MiB .msi): Office ၆ ခုလုံး + မြန်မာဖောင့် ၁၇ မျိုး",
      "Neko Hub v1.1.0 (2.83 MiB .exe / .msi): အလွန်ပေါ့ပါးသော App Manager",
      "အဘိဓာန်၊ OCR နှင့် Local AI ကို လိုအပ်မှသာ တစ်ခုချင်း ရွေးဒေါင်းနိုင်",
    ],
    bulletsEn: [
      "Neko Desktop Lite v0.3.2-lite (17.69 MiB .exe / 18.09 MiB .msi): All 6 Office apps + 17 fonts + 6-script keyboard",
      "Neko Hub v1.1.0 (2.83 MiB .exe / .msi): Ultra-light desktop launcher & version switcher",
      "Modular offline downloader for EN-MY/WordNet, TH/ZH/JA dicts, OCR & SmolLM2-135M AI",
    ],
    caveatBi: "⚠️ သိထားရန် — Self-signed Open-Source ဖြစ်၍ Windows SmartScreen ပေါ်လာလျှင် 'More info → Run anyway' နှိပ်ပါ (Full 489 MiB macOS-only bundle မဟုတ်ဘဲ Modular Lite ဖြစ်သည်)။",
    caveatMy: "⚠️ သိထားရန် — Self-signed ဖြစ်၍ SmartScreen ပေါ်လာပါက 'More info → Run anyway' နှိပ်ရပါမည်။",
    caveatEn: "⚠️ Note: Self-signed open-source installer triggers SmartScreen ('More info → Run anyway') until Windows Code Signing is sponsored.",
  },
  {
    name: "📲 Apple iPad / iOS (iOS & iPadOS 15–18)",
    countBi: "Safari Offline PWA (Everyone) · 3 .ipa (Advanced Only)",
    countMy: "Safari PWA (လူတိုင်း) · .ipa ၃ ခု (Pro / Sideload သီးသန့်)",
    countEn: "Safari Offline PWA (Everyone) · 3 .ipa (Advanced Only)",
    summaryBi: "iOS / iPadOS ၏ စနစ်သည် Android နှင့် လုံးဝမတူပါ! သာမန်အသုံးပြုသူတိုင်းအတွက် Safari → Add to Home Screen (Offline PWA) သည် အလွယ်ဆုံးနှင့် အကောင်းဆုံးဖြစ်ပြီး .ipa ဖိုင်များသည် Sideloading နည်းပညာတတ်သူများအတွက်သာ ဖြစ်ပါသည်။",
    summaryMy: "iOS / iPadOS စနစ်သည် Android နှင့် မတူပါ — .ipa သည် လူတိုင်းအတွက် မဟုတ်ပါ! သာမန်အသုံးပြုသူတိုင်း Safari → Add to Home Screen ဖြင့် အလွယ်တကူ Offline သုံးနိုင်ပါသည်။",
    summaryEn: "iOS & iPadOS work very differently from Android — .ipa files are NOT for everyday users! Everyday iPhone/iPad users should use Safari → Add to Home Screen (zero sideloading, full offline PWA).",
    bulletsBi: [
      "✅ လူတိုင်းအတွက် အကောင်းဆုံး (Recommended for Everyone): Safari မှ Web Studio / Neko Note / Neko Hub ကိုဖွင့်ပြီး Share → Add to Home Screen နှိပ်ပါ (App အစစ်လို Offline သုံးနိုင် · ၇ ရက်တစ်ခါ Refresh မလို)",
      "⚠️ .ipa သည် လူတိုင်းအတွက် မဟုတ်ပါ (Advanced / Sideloaders Only): Apple စနစ်က App Store ပြင်ပ .ipa ကို တိုက်ရိုက် Install ခွင့်မပြု၍ AltStore, SideStore, Sideloadly, TrollStore (သို့) Mac/Xcode ဖြင့် Sign လုပ်သွင်းရပါသည်",
      "Available .ipa builds for advanced users: Neko Hub (2.74 MiB), Neko Desktop Lite (18.9 MiB) & Apple Pencil Neko Note Nightly (1.71 MiB 🧪)",
    ],
    bulletsMy: [
      "✅ လူတိုင်းအတွက် အကောင်းဆုံး — Safari မှ ဖွင့်ပြီး Share → Add to Home Screen နှိပ်ရုံဖြင့် App အစစ်လို Offline သုံးနိုင် (Sideload လုံးဝမလို)",
      "⚠️ .ipa သည် လူတိုင်းအတွက် မဟုတ်ပါ — iOS/iPadOS သည် Android လို ဖိုင်နှိပ်ရုံဖြင့် Install မရဘဲ AltStore / SideStore / Sideloadly / TrollStore / Xcode လိုအပ်ပါသည်",
      "Advanced .ipa ၃ ခု: Neko Hub (2.74 MiB), Desktop Lite (18.9 MiB) နှင့် Neko Note Nightly (1.71 MiB 🧪)",
    ],
    bulletsEn: [
      "✅ Recommended for Everyone: Open Web Studio, Neko Note, or Neko Hub in Safari → Share → Add to Home Screen (full offline app, zero 7-day re-signing)",
      "⚠️ .ipa Is NOT for Everyday Users: Unlike Android .apk, Apple iOS/iPadOS blocks direct tap-to-install outside the App Store — .ipa requires AltStore, SideStore, Sideloadly, TrollStore, or Xcode signing",
      "Advanced .ipa builds: Neko Hub (2.74 MiB), Desktop Lite (18.9 MiB) & Apple Pencil Neko Note Nightly (1.71 MiB 🧪)",
    ],
    caveatBi: "⚠️ အရေးကြီးသတိပြုရန် — Android တွင် .apk ကိုနှိပ်ရုံဖြင့် သွင်းနိုင်သော်လည်း Apple iOS/iPadOS စနစ်သည် Closed System ဖြစ်၍ .ipa ကို နှိပ်ရုံဖြင့် Install မရပါ (Free Apple ID Sideload သည် ၇ ရက်တစ်ခါ Refresh လိုပါသည်)။ ထို့ကြောင့် သာမန် iPhone/iPad အသုံးပြုသူတိုင်း Safari Offline PWA ကိုသာ သုံးပါ!",
    caveatMy: "⚠️ အရေးကြီးသတိပြုရန် — Apple iOS/iPadOS စနစ်သည် Android နှင့်မတူ၍ .ipa ကို ဖိုင်နှိပ်ရုံဖြင့် မသွင်းနိုင်ပါ (Free Apple ID ဖြင့် Sideload လျှင် ၇ ရက်တစ်ခါ Refresh လို)။ သာမန် User တိုင်း Safari Add to Home Screen ကိုသာ သုံးပါ!",
    caveatEn: "⚠️ Important: iOS/iPadOS is a closed system unlike Android — tapping an .ipa file will NOT install it, and free Apple ID sideloading expires every 7 days. Everyday users should always use Safari → Add to Home Screen!",
  },
  {
    name: "🐧 Linux (x64 · Ubuntu / Debian / Any Distro)",
    countBi: "Native Hub + Native Lite Nightly 🧪 (.deb / .AppImage)",
    countMy: "Native Hub + Native Lite Nightly 🧪 (.deb / .AppImage)",
    countEn: "Native Hub + Native Lite Nightly 🧪 (.deb / .AppImage)",
    summaryBi: "Linux အတွက် Native Neko Hub (Stable) အပြင် Office App ၆ ခုလုံးပါဝင်သော Native Neko Desktop Lite Linux (Alpha Nightly .deb & .AppImage) ကိုပါ ထုတ်ဝေပြီးဖြစ်ပါသည်။",
    summaryMy: "Native Neko Hub (Stable) အပြင် Office ၆ ခုလုံးပါ Native Neko Desktop Lite Linux (Alpha Nightly .deb & .AppImage) ထွက်ရှိပြီးဖြစ်ပါသည်။",
    summaryEn: "Ships native .deb and portable .AppImage for both Neko Hub (Stable) and Neko Desktop Lite (Alpha Nightly) plus Offline PWA.",
    bulletsBi: [
      "🐱 Neko Hub v1.1.0 (Stable): Native .deb (3.30 MiB) & portable .AppImage (78.25 MiB)",
      "🧪 Neko Desktop Lite Linux v0.3.3-nightly (Alpha Nightly): Native .deb (19.16 MiB) & portable .AppImage (94.17 MiB) with all 6 Office apps + 17 Myanmar fonts",
      "Also launches all 6 Office apps & /neko-note/ Studio immediately offline via Linux browsers (PWA)",
    ],
    bulletsMy: [
      "🐱 Neko Hub v1.1.0 (Stable): Ubuntu/Debian .deb (3.30 MiB) နှင့် Universal .AppImage (78.25 MiB)",
      "🧪 Neko Desktop Lite Linux v0.3.3-nightly (Alpha Nightly): .deb (19.16 MiB) နှင့် .AppImage (94.17 MiB) — Office ၆ ခုလုံးပါ",
      "Browser Offline PWA မှလည်း တိုက်ရိုက်သုံးနိုင်ပြီး GitHub မှ ကိုယ်တိုင် Build လုပ်နိုင် (Apache-2.0)",
    ],
    bulletsEn: [
      "🐱 Neko Hub v1.1.0 (Stable): Native .deb (3.30 MiB) & universal .AppImage (78.25 MiB)",
      "🧪 Neko Desktop Lite Linux v0.3.3-nightly (Alpha Nightly): Native .deb (19.16 MiB) & .AppImage (94.17 MiB) bundling all 6 Office apps + 17 fonts",
      "All 6 Office apps also work offline in Chromium/Firefox via Smart Delta PWA",
    ],
    caveatBi: "⚠️ သိထားရန် — Neko Desktop Lite Linux သည် လက်ရှိ Alpha Nightly (Experimental) ဖြစ်၍ အရေးကြီးစာမူများကို Backup လုပ်ထားပါ။",
    caveatMy: "⚠️ သိထားရန် — Neko Desktop Lite Linux သည် Alpha Nightly စမ်းသပ်အဆင့်ဖြစ်၍ အရေးကြီးဖိုင်များ Backup လုပ်ထားပါ။",
    caveatEn: "⚠️ Note: Native Neko Desktop Lite Linux is currently Alpha Nightly (Experimental) — keep regular backups while testing.",
  },
  {
    name: "🌐 Web Browser / Offline PWA (Any Device)",
    countBi: "7/10 Apps · Zero Install · 3 Mirrors",
    countMy: "App ၇ ခု · ဘာမှမသွင်းရ · Mirror ၃ ခု",
    countEn: "7/10 Apps · Zero Install · 3 Mirrors",
    summaryBi: "မည်သည့်စက်မဆို Link နှိပ်ရုံဖြင့် ချက်ချင်းပွင့်ပြီး ပထမဆုံးတစ်ကြိမ်ဖွင့်ပြီးနောက် အင်တာနက်ပိတ်ထားလည်း အပြည့်အဝ သုံးနိုင်ပါသည်။",
    summaryMy: "ဘာမှမသွင်းဘဲ Link နှိပ်ရုံဖြင့် တန်းသုံးနိုင်ပြီး တစ်ခါဖွင့်ပြီးနောက် Airplane Mode မှာပါ Offline သုံးနိုင်ပါသည်။",
    summaryEn: "Universal instant entry across Chromebooks, school PCs, iPhones & locked computers — zero admin rights needed.",
    bulletsBi: [
      "3 Resilient Mirrors: Vercel (Myanmar No-VPN Primary), GitHub Pages & Cloudflare Pages",
      "Smart Delta PWA v2: 102 KB gzip boot, 11.66 MiB Tier-1 core, ~98% bandwidth saved on updates",
      "Exclusive Web-Only Christmas Seasonal Overlay + Offline WebAssembly AI (SmolLM2-135M) & OCR",
    ],
    bulletsMy: [
      "Mirror ၃ ခု — Vercel (မြန်မာ VPN မလို), GitHub Pages နှင့် Cloudflare Pages",
      "Smart Delta PWA v2: 102 KB ဖြင့် အမြန်ပွင့်ပြီး Update လုပ်တိုင်း ဒေတာ 98% သက်သာ",
      "Web သီးသန့် Christmas Edition အပြင်အဆင် + Browser WASM AI & OCR ပါဝင်",
    ],
    bulletsEn: [
      "3 Resilient Mirrors: Vercel (Myanmar No-VPN primary), GitHub Pages & Cloudflare Pages",
      "Smart Delta PWA v2: 102 KB gzip entry, 11.66 MiB offline core, ~98% delta bandwidth savings",
      "Includes Web-only Christmas Edition overlay plus on-demand WASM AI (135M) & Tesseract OCR",
    ],
    caveatBi: "⚠️ သိထားရန် — Browser storage limits ကြောင့် အလွန်ကြီးမားသော AI 360M / Pandoc / Typst CLI များအတွက် Native macOS Full Edition က ပိုမိုစွမ်းဆောင်နိုင်ပါသည်။",
    caveatMy: "⚠️ သိထားရန် — Pandoc, Typst CLI နှင့် 360M AI ကဲ့သို့ Native Tool ကြီးများကိုမူ Native macOS Full တွင်သာ တိုက်ရိုက်ပါဝင်ပါသည်။",
    caveatEn: "⚠️ Note: Browser sandbox cannot run native OS IME keyboards or CLI binaries (Pandoc/Typst); uses WASM & IndexedDB instead.",
  },
];

const PLATFORM_DIFFS = [
  {
    numBi: "DIFFERENCE 01 · PHONE VS TABLET",
    numMy: "မတူညီချက် ၁ · ဖုန်း နှင့် တက်ဘလက်",
    numEn: "DIFFERENCE 01 · ANDROID PHONE VS TABLET",
    titleBi: "Android ဖုန်းနှင့် Android Tablet ဘာကြောင့် App မတူတာလဲ?",
    titleMy: "Android ဖုန်းနှင့် Android Tablet ဘာကြောင့် App မတူတာလဲ?",
    titleEn: "Why Android Phone and Android Tablet Run Different Apps",
    bodyBi: "Desktop ဆော့ဖ်ဝဲကြီးကို ဖုန်းမျက်နှာပြင်သေးသေးထဲ အတင်းချုံ့ထည့်လိုက်လျှင် ခလုတ်များသေးလွန်းပြီး စာရိုက်ရခက်ပါသည်။ ထို့ကြောင့် ဖုန်းအတွက် Native Mobile-First App များ သီးသန့်တည်ဆောက်ထားပြီး Tablet မျက်နှာပြင်ကျယ်အတွက်မူ Desktop Office Suite အပြည့်အစုံကို ပေးထားပါသည်။",
    bodyMy: "Desktop မျက်နှာပြင်ကြီးကို ဖုန်းထဲချုံ့ထည့်လျှင် သုံးရခက်သောကြောင့် ဖုန်းအတွက် Native Mobile-First App များ သီးသန့်ဖန်တီးထားပြီး Tablet အတွက်မူ Office Suite အပြည့်အစုံ ပေးထားပါသည်။",
    bodyEn: "Shrinking a 14-tab desktop ribbon onto a 6-inch phone hurts readability and typing speed. That's why phones run ground-up native Kotlin apps while tablets unlock the full desktop-class Office suite.",
    leftTitle: "📱 Android Phone",
    leftBi: "NekoMobile (လက်မတစ်ချောင်းတည်းသုံး Live Styles + Page-Flip Reader) + Neko Keyboard (OS IME) + Neko Hub M3",
    leftMy: "NekoMobile (ဖုန်းသီးသန့် Live Styles + စာရွက်လှန်ဖတ်စက်) + Neko Keyboard + Neko Hub M3",
    leftEn: "NekoMobile (thumb-first live styles + page-flip reader) + Neko Keyboard (system IME) + Neko Hub M3",
    rightTitle: "📲 Android Tablet",
    rightBi: "Neko Desktop Lite (Office ၆ ခုလုံး · 14-Tab Ribbon · Spreadsheets · Slides · Book Print Proof) + Phone Apps ပါတွဲသုံးနိုင်",
    rightMy: "Neko Desktop Lite (Office ၆ ခုလုံး · ဇယား · Slide · စာအုပ်ပုံနှိပ်) + ဖုန်း App များပါ တွဲသုံးနိုင်",
    rightEn: "Neko Desktop Lite (all 6 wide-screen Office & publishing apps) + optional Neko Keyboard & Hub",
  },
  {
    numBi: "DIFFERENCE 02 · FULL VS LITE EDITION",
    numMy: "မတူညီချက် ၂ · FULL နှင့် LITE ဗားရှင်း",
    numEn: "DIFFERENCE 02 · FULL OFFLINE VS DESKTOP LITE",
    titleBi: "Full Offline macOS (488.6 MiB) နှင့် Neko Desktop Lite (~20 MiB) ဘာကွာလဲ?",
    titleMy: "Full Offline macOS (488.6 MiB) နှင့် Neko Desktop Lite (~20 MiB) ဘာကွာလဲ?",
    titleEn: "Full Offline macOS (488.6 MiB) vs Neko Desktop Lite (~20 MiB)",
    bodyBi: "နှစ်ခုလုံးတွင် Office App ၆ ခုလုံး (NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote) အတူတူပါဝင်ပါသည်။ အဓိကကွာခြားချက်မှာ ကြီးမားသော Offline AI/အဘိဓာန်/CLI ဖိုင်များကို တစ်ခါတည်းထည့်ပေးထားခြင်းနှင့် လိုအပ်မှ ရွေးဒေါင်းခြင်းတို့ ဖြစ်ပါသည်။",
    bodyMy: "နှစ်ခုလုံးတွင် Office App ၆ ခုလုံး တူတူပါဝင်ပြီး အဓိကကွာခြားချက်မှာ AI, OCR နှင့် အဘိဓာန်ကြီးများ တစ်ခါတည်းပါပြီးသား နှင့် လိုမှဒေါင်းခြင်းသာ ဖြစ်ပါသည်။",
    bodyEn: "Both editions contain the exact same 6 Office & publishing apps. The difference is bundling everything upfront versus keeping the installer 95.8% smaller with modular on-demand packs.",
    leftTitle: "✨ Full Offline macOS (488.6 MiB)",
    leftBi: "တစ်ခါဒေါင်းရုံဖြင့် Rust SQLite 957K အဘိဓာန်၊ SmolLM2-360M AI, OCR, Pandoc, Typst နှင့် Apple Speech အကုန်အသင့်ပါပြီး",
    leftMy: "တစ်ခါဒေါင်းရုံဖြင့် SQLite အဘိဓာန် ၉.၅ သိန်း၊ AI 360M, OCR, Pandoc, Typst, Apple Speech အကုန်ပါပြီး",
    leftEn: "Pre-bundles Rust SQLite FTS5 957K dicts, SmolLM2-360M AI, OCR, Pandoc, Typst & Apple Speech out of the box",
    rightTitle: "🪶 Neko Desktop Lite (17.7–21.9 MiB)",
    rightBi: "95.8% ပိုသေးငယ်ပြီး Windows/macOS/Tablet/iPad အားလုံးရ — Dict (~15–23M), OCR (~22M), AI (~128M) ကို လိုမှရွေးဒေါင်းနိုင်",
    rightMy: "95.8% ပိုသေးငယ်ပြီး Windows/macOS/Tablet/iPad အကုန်ရ — Dict, OCR, AI ကို လိုအပ်မှသာ သီးသန့်ဒေါင်းနိုင်",
    rightEn: "95.8% smaller across Windows, macOS, Android Tablet & iPad — download Dicts, OCR & AI modularly only if wanted",
  },
  {
    numBi: "DIFFERENCE 03 · WEB PWA VS NATIVE DESKTOP",
    numMy: "မတူညီချက် ၃ · WEB/PWA နှင့် NATIVE DESKTOP",
    numEn: "DIFFERENCE 03 · WEB / PWA VS NATIVE DESKTOP",
    titleBi: "Web App (PWA) နဲ့ Native Desktop App ဘာကွာခြားလဲ?",
    titleMy: "Web App (PWA) နဲ့ Native Desktop App ဘာကွာခြားလဲ?",
    titleEn: "Web / Offline PWA vs Native Desktop Installers",
    bodyBi: "Web App သည် အင်တာနက်ရှိမှသုံးရသော သာမန် Website မဟုတ်ဘဲ Smart Delta PWA v2 ဖြင့် Offline အပြည့်အဝသုံးနိုင်ပါသည်။ သို့သော် OS အဆင့် လုပ်ဆောင်ချက်များတွင် Native Desktop နှင့် ကွာခြားချက်ရှိပါသည်။",
    bodyMy: "Web App သည်လည်း Offline အပြည့်အဝသုံးနိုင်သော်လည်း Installer မလိုမှု၊ OS Warning နှင့် Local Native Tool များတွင် ကွာခြားပါသည်။",
    bodyEn: "Both work completely offline in Airplane Mode — the tradeoff is zero-install convenience and zero OS warnings on Web versus deeper native OS performance and self-contained installers on Desktop.",
    leftTitle: "🌐 Web / Offline PWA",
    leftBi: "Install မလို · OS Warning လုံးဝမရှိ · ~98% Delta Update · Web-Only Christmas UI · Chromebook/iPhone ပါသုံးနိုင်",
    leftMy: "Install လုံးဝမလို · OS သတိပေးချက်မရှိ · Update ဒေတာ 98% သက်သာ · Web-Only Christmas UI ပါဝင်",
    leftEn: "Zero install, zero SmartScreen/Gatekeeper prompts, ~98% delta updates, Web-only Christmas UI & 3 No-VPN mirrors",
    rightTitle: "💻 Native Desktop (Tauri v2)",
    rightBi: "သီးသန့် OS App Window · USB ဖြင့် အင်တာနက်မရှိသောစက်သို့ ဖြန့်ဝေနိုင် · ပိုကြီးသော Local Storage & Native Speed",
    rightMy: "သီးသန့် App ဖြစ်ပြီး USB ဖြင့် Offline စက်များသို့ ကူးသွင်းနိုင် · Native စွမ်းဆောင်ရည်ပိုမိုမြန်ဆန်",
    rightEn: "Standalone OS app window, shareable via offline USB kits, deeper local storage & native Rust acceleration",
  },
  {
    numBi: "DIFFERENCE 04 · WINDOWS & MACOS VS LINUX",
    numMy: "မတူညီချက် ၄ · WINDOWS / MACOS နှင့် LINUX",
    numEn: "DIFFERENCE 04 · WINDOWS & MACOS VS LINUX",
    titleBi: "Windows, macOS နှင့် Linux အကြား Native Package နှင့် Channel ကွာခြားချက်",
    titleMy: "Windows, macOS နှင့် Linux အကြား Native Package နှင့် Channel ကွာခြားချက်",
    titleEn: "Native Packaging & Channel Maturity: Windows & macOS vs Linux",
    bodyBi: "Desktop OS ၃ ခုလုံးတွင် ယခုအခါ Native Neko Hub (Stable) နှင့် Native Neko Desktop Lite နှစ်ခုလုံး ရရှိနေပြီဖြစ်သော်လည်း Release Channel အဆင့်နှင့် Edition ရွေးချယ်မှု ကွာခြားပါသည်။",
    bodyMy: "Desktop ၃ ခုလုံးတွင် Native Neko Hub နှင့် Native Desktop Lite နှစ်ခုလုံး ရရှိနေပြီဖြစ်ပြီး Release Channel နှင့် Full Edition ရွေးချယ်မှု ကွာခြားပါသည်။",
    bodyEn: "All three desktop OSes now ship native installers for both Neko Hub and Neko Desktop Lite — the difference is release-channel maturity and macOS's optional Full Offline edition.",
    leftTitle: "💻 Windows & 🍎 macOS (Alpha Stable)",
    leftBi: "Native Neko Hub v1.1.0 + Native Desktop Lite v0.3.2-lite (Stable · .exe/.msi/.dmg) + macOS Full Offline 488.6 MiB (.dmg)",
    leftMy: "Native Neko Hub v1.1.0 + Native Desktop Lite v0.3.2-lite (Stable) + macOS Full Offline 488.6 MiB (.dmg)",
    leftEn: "Ship Alpha Stable native Neko Hub & Desktop Lite (.exe/.msi/.dmg), plus macOS's all-in-one 488.6 MiB Full Offline edition",
    rightTitle: "🐧 Linux x64 (Hub Stable · Lite Nightly 🧪)",
    rightBi: "Native Neko Hub v1.1.0 (Stable · .deb 3.3M / .AppImage 78.3M) + Native Desktop Lite v0.3.3-nightly (🧪 Alpha Nightly · .deb 19.2M / .AppImage 94.2M)",
    rightMy: "Native Neko Hub v1.1.0 (Stable · .deb / .AppImage) + Native Desktop Lite v0.3.3-nightly (🧪 Alpha Nightly · .deb 19.2M / .AppImage 94.2M)",
    rightEn: "Ships Stable native Neko Hub (.deb/.AppImage) + Alpha Nightly native Desktop Lite (.deb 19.16 MiB & portable .AppImage 94.17 MiB)",
  },
  {
    numBi: "DIFFERENCE 05 · ANDROID VS IOS / IPADOS",
    numMy: "မတူညီချက် ၅ · ANDROID နှင့် APPLE IOS / IPADOS",
    numEn: "DIFFERENCE 05 · ANDROID VS APPLE IOS / IPADOS",
    titleBi: "iOS / iPadOS စနစ်သည် Android နှင့် လုံးဝမတူ — ဘာကြောင့် .ipa သည် လူတိုင်းအတွက် မဟုတ်တာလဲ?",
    titleMy: "iOS / iPadOS စနစ်သည် Android နှင့် လုံးဝမတူ — ဘာကြောင့် .ipa သည် လူတိုင်းအတွက် မဟုတ်တာလဲ?",
    titleEn: "Why iOS / iPadOS Differs From Android — And Why .ipa Is NOT for Everyday Users",
    bodyBi: "Android သည် Open System ဖြစ်၍ .apk ဖိုင်ကို ဒေါင်းလုဒ်ဆွဲပြီး နှိပ်ရုံဖြင့် လူတိုင်း အလွယ်တကူ Install လုပ်နိုင်ပါသည်။ Apple ၏ iOS / iPadOS စနစ်မှာမူ Closed System (App Store ပြင်ပမှ တိုက်ရိုက် Install ပိတ်ထားသောစနစ်) ဖြစ်သောကြောင့် .ipa ဖိုင်ကို နှိပ်ရုံဖြင့် သွင်း၍မရဘဲ AltStore / SideStore / Sideloadly / TrollStore / Xcode လိုအပ်ပါသည်။ ထို့ကြောင့် .ipa သည် နည်းပညာကျွမ်းကျင်သူများအတွက်သာဖြစ်ပြီး သာမန် iPhone/iPad User တိုင်းအတွက် Safari → Add to Home Screen (Offline PWA) က အလွယ်ဆုံးနှင့် အကောင်းဆုံးဖြစ်ပါသည်။",
    bodyMy: "Android တွင် .apk ကို ဖိုင်နှိပ်ရုံဖြင့် လူတိုင်းသွင်းနိုင်သော်လည်း Apple iOS/iPadOS သည် App Store ပြင်ပမှ တိုက်ရိုက် Install ခွင့်မပြုသော စနစ်ဖြစ်ပါသည်။ ထို့ကြောင့် .ipa သည် Sideload တတ်သူ/Developer များအတွက်သာဖြစ်ပြီး သာမန် iPhone/iPad User တိုင်း Safari → Add to Home Screen ကိုသာ သုံးသင့်ပါသည်။",
    bodyEn: "Android is an open platform where anyone can tap an .apk to install directly. Apple's iOS and iPadOS enforce a closed App Store sandbox that blocks direct tap-to-install — installing an .ipa requires sideloading tools (AltStore, SideStore, Sideloadly, TrollStore, or Xcode) and free Apple IDs expire every 7 days. That is why .ipa builds are strictly for advanced users, while Safari → Add to Home Screen (Offline PWA) is the recommended zero-hassle path for everyone else.",
    leftTitle: "🤖 Android (Open System · Tap-to-Install)",
    leftBi: ".apk ဒေါင်းပြီး နှိပ်ရုံဖြင့် လူတိုင်းတိုက်ရိုက်သွင်းနိုင် · Neko Hub Auto-Update & Push Noti · System Neko Keyboard IME (0 Internet Perm)",
    leftMy: ".apk ကို နှိပ်ရုံဖြင့် လူတိုင်းတိုက်ရိုက်သွင်းနိုင် · Neko Hub Auto-Update · System Neko Keyboard IME ပါရရှိ",
    leftEn: "Anyone can tap .apk to install directly · Neko Hub 1-tap APK updates & push alerts · System-wide Neko Keyboard IME",
    rightTitle: "🍎 iOS / iPadOS (Closed System · .ipa ≠ .apk)",
    rightBi: "လူတိုင်းအတွက် → Safari Add to Home Screen (Offline PWA · Refresh မလို) · Pro/Sideloaders သီးသန့် → .ipa ၃ ခု (AltStore/SideStore လို · ၇ ရက် Refresh)",
    rightMy: "လူတိုင်းအတွက် → Safari Add to Home Screen (Offline PWA) · Pro/Sideload သီးသန့် → .ipa ၃ ခု (AltStore/SideStore လို)",
    rightEn: "For everyone → Safari Add to Home Screen (Offline PWA, no expiry) · Advanced/Pro only → 3 .ipa files (needs AltStore/SideStore/Xcode)",
  },
];

const FUTURE_APPS_DATA = [
  {
    id: "neko-canvas",
    name: "NekoCanvas",
    icon: "🎨",
    tagBi: "Planned · အနာဂတ်",
    tagMy: "အနာဂတ်အစီအစဉ်",
    tagEn: "Planned",
    focusBi: "Visual Design · Diagrams · Infinite Whiteboard",
    focusMy: "ပုံဆွဲခြင်း · Diagram · Poster · Whiteboard",
    focusEn: "Vector Drawing · Diagrams · Posters · Whiteboard",
    descBi: "အင်တာနက်မလို ပုံဆွဲခြင်း၊ Mind Map & Diagram ဖန်တီးခြင်း၊ စာအုပ်အဖုံး/Poster ဒီဇိုင်းနှင့် အဆုံးမဲ့ Whiteboard ဖန်တီးရေး Studio။",
    descMy: "အင်တာနက်မလို ပုံဆွဲခြင်း၊ Mind Map နှင့် Diagram ဖန်တီးခြင်း၊ စာအုပ်အဖုံး/Poster ဒီဇိုင်းနှင့် Whiteboard ဖန်တီးရေး App။",
    descEn: "Offline-first visual studio for vector drawing, mind maps, diagrams, book covers, posters, and infinite whiteboard brainstorming.",
  },
  {
    id: "neko-learn",
    name: "NekoLearn",
    icon: "🎓",
    tagBi: "Planned · အနာဂတ်",
    tagMy: "အနာဂတ်အစီအစဉ်",
    tagEn: "Planned",
    focusBi: "Offline Learning · Flashcards · Classroom Packs",
    focusMy: "အင်တာနက်မလို သင်ယူရေး · Flashcards · သင်ခန်းစာ",
    focusEn: "Interactive Courses · Spaced Repetition · Teacher Kits",
    descBi: "ကျောင်းသားနှင့် ဆရာ/ဆရာမများအတွက် အင်တာနက်မလို သင်ခန်းစာဖန်တီးခြင်း၊ Spaced-Repetition Flashcards နှင့် Quiz လေ့လာရေးစနစ်။",
    descMy: "ကျောင်းသားနှင့် ဆရာ/ဆရာမများအတွက် အင်တာနက်မလို သင်ခန်းစာများ၊ Flashcards နှင့် Quiz လေ့လာဖန်တီးနိုင်သော ပညာရေး Studio။",
    descEn: "Offline-first learning studio for students and teachers featuring interactive study packs, spaced-repetition flashcards, quizzes & lesson authoring.",
  },
  {
    id: "neko-library",
    name: "NekoLibrary",
    icon: "🏛️",
    tagBi: "Planned · အနာဂတ်",
    tagMy: "အနာဂတ်အစီအစဉ်",
    tagEn: "Planned",
    focusBi: "Open Digital Library · Textbooks · Research Archive",
    focusMy: "ဒစ်ဂျစ်တယ်စာကြည့်တိုက် · ကျောင်းသုံးစာအုပ် · သုတေသန",
    focusEn: "Community & Personal Offline Knowledge Catalog",
    descBi: "ပညာရေးစာအုပ်များ၊ Open Educational Resources (OER) နှင့် သုတေသနမော်ကွန်းများကို Offline စုစည်းမျှဝေနိုင်သော ဒစ်ဂျစ်တယ်စာကြည့်တိုက်။",
    descMy: "ကျောင်းသုံးစာအုပ်များ၊ အခမဲ့ပညာရေးစာအုပ်များနှင့် သုတေသနမော်ကွန်းများကို Offline စုစည်းရှာဖွေနိုင်သော ဒစ်ဂျစ်တယ်စာကြည့်တိုက်။",
    descEn: "Open personal and community offline digital library for organizing public-domain books, open textbooks (OERs), and research archives.",
  },
  {
    id: "neko-lingo",
    name: "NekoLingo",
    icon: "🗣️",
    tagBi: "Planned · အနာဂတ်",
    tagMy: "အနာဂတ်အစီအစဉ်",
    tagEn: "Planned",
    focusBi: "Myanmar · Ethnic Scripts · Translation & Corpus",
    focusMy: "မြန်မာ · တိုင်းရင်းသားနှင့် နိုင်ငံတကာဘာသာစကား",
    focusEn: "Multilingual Learning · Offline Dictionaries · Corpus",
    descBi: "မြန်မာ၊ တိုင်းရင်းသားဘာသာစကားများ (ရှမ်း၊ ကရင်၊ မွန် စသည်) နှင့် နိုင်ငံတကာဘာသာစကားများ လေ့လာရန်၊ ဘာသာပြန်ရန်နှင့် Corpus စုဆောင်းရေးစနစ်။",
    descMy: "မြန်မာ၊ တိုင်းရင်းသားဘာသာစကားများနှင့် နိုင်ငံတကာဘာသာစကားများ သင်ယူခြင်း၊ အသံထွက်လေ့ကျင့်ခြင်းနှင့် Offline ဘာသာပြန်/Corpus စနစ်။",
    descEn: "Dedicated language-learning, pronunciation, offline translation, and open linguistic corpus tools spanning Myanmar, ethnic scripts & global languages.",
  },
  {
    id: "neko-stories",
    name: "NekoStories",
    icon: "✨",
    tagBi: "Planned · အနာဂတ်",
    tagMy: "အနာဂတ်အစီအစဉ်",
    tagEn: "Planned",
    focusBi: "Creative Fiction · Serials · Community Literature",
    focusMy: "ဝတ္ထုတို/ရှည် · အခန်းဆက်စာပေ · စာပေမျှဝေမှု",
    focusEn: "Serialized Storytelling · Interactive Fiction · Indie Books",
    descBi: "စာရေးဆရာများနှင့် စာဖတ်သူများအတွက် ဝတ္ထုတို/ရှည်၊ အခန်းဆက်စာပေနှင့် ဖန်တီးမှုစာပေများကို လွတ်လပ်စွာ ရေးသားဖတ်ရှုထုတ်ဝေရာ ပလက်ဖောင်း။",
    descMy: "မြန်မာစာရေးဆရာများနှင့် စာဖတ်သူများအတွက် ဝတ္ထုတို/ရှည်၊ အခန်းဆက်စာပေနှင့် ဖန်တီးမှုစာပေများ ရေးသားဖတ်ရှုထုတ်ဝေရာ စာပေပလက်ဖောင်း။",
    descEn: "Creative storytelling hub for Myanmar and global writers to craft, serialize, read, and independently publish fiction and interactive literature.",
  },
  {
    id: "neko-connect",
    name: "NekoConnect",
    icon: "🔗",
    tagBi: "🧪 Alpha Nightly Live!",
    tagMy: "🧪 Alpha Nightly ထွက်ရှိပြီး!",
    tagEn: "🧪 Alpha Nightly Live",
    focusBi: "10 Modules · Local Wi-Fi / WebRTC P2P · Handoff & AES-256 Backup",
    focusMy: "Share · Clipboard · Handoff · Sync · Remote · Screen · Backup",
    focusEn: "Cross-Platform Device Continuity · Zero-Cloud · LAN & P2P",
    descBi: "macOS, Windows, Linux, Android, iPadOS/iOS နှင့် Web တို့ကို Cloud မလိုဘဲ Local Wi-Fi, WebRTC P2P နှင့် Rust Core ဖြင့် ချိတ်ဆက်ပေးသည့် Neko Connect v0.1.0-nightly (/connect/) ကို ယခု စတင်အသုံးပြုနိုင်ပါပြီ။",
    descMy: "Neko Share, Clipboard Guard, Handoff, Sync Queue, Remote, Notifications, Screen, AES-256 Backup, Devices နှင့် Library Sync ၁၀ မျိုးစုံပါဝင်သော Neko Connect ကို ယခုပင် စတင်အသုံးပြုနိုင်ပါပြီ။",
    descEn: "Now live in Alpha Nightly (/connect/): 10 unified continuity modules (Share, Clipboard Guard, Handoff, Sync Queue, Remote, Notifications, Screen, Backup, Devices & Library Sync) powered by WebRTC P2P, Neko SDK & Rust LAN Core.",
  },
];

const UPGRADES_DATA = [
  {
    titleBi: "📄 Office Fidelity & Typst Academic Typesetting",
    titleMy: "📄 Office ဖိုင်တိကျမှုနှင့် Typst စာစီစာရိုက်",
    titleEn: "📄 Office Fidelity & Typst Academic Typesetting",
    descBi: "NekoFolio, NekoGrid, NekoFrame, NekoPress တို့တွင် .docx/.xlsx/.pptx ကိုက်ညီမှု ပိုမိုတိကျစေရန်နှင့် Offline Web WASM Typst PDF စာစီစာရိုက် ထည့်သွင်းရန်။",
    descMy: "NekoFolio, NekoGrid, NekoFrame, NekoPress တို့၏ .docx/.xlsx/.pptx ဖိုင်တိကျမှု မြှင့်တင်ခြင်းနှင့် Offline Typst PDF စာစီစာရိုက် ထည့်သွင်းခြင်း။",
    descEn: "Deepen .docx/.xlsx/.pptx round-trip accuracy across Myanmar tables & footnotes, and bring offline Typst WASM academic typesetting into the Web & Desktop suite.",
  },
  {
    titleBi: "🇲🇲 Deeper Myanmar & Ethnic-Language NLP",
    titleMy: "🇲🇲 မြန်မာနှင့် တိုင်းရင်းသားဘာသာ NLP မြှင့်တင်ခြင်း",
    titleEn: "🇲🇲 Deeper Myanmar & Ethnic-Language NLP",
    descBi: "Neko Keyboard, NekoMobile နှင့် NekoFolio တို့တွင် စကားလုံးခွဲခြားမှု (ICU4X / myWord)၊ စာလုံးပေါင်းစစ်ဆေးမှု၊ အဘိဓာန်နှင့် တိုင်းရင်းသားဘာသာစကား ပံ့ပိုးမှု ချဲ့ထွင်ရန်။",
    descMy: "Neko Keyboard, NekoMobile နှင့် NekoFolio တို့၏ စကားလုံးခွဲခြားမှု၊ စာလုံးပေါင်းစစ်ဆေးမှုနှင့် တိုင်းရင်းသားဘာသာစကား ပံ့ပိုးမှုများ တိုးချဲ့ခြင်း။",
    descEn: "Benchmark ICU4X/myWord segmentation, expand 83K+ keyboard predictions & offline grammar, and enrich Shan, Karen, Mon & regional dictionaries.",
  },
  {
    titleBi: "⚡ Low-RAM Speed, Mobile Polish & Cross-App Sync",
    titleMy: "⚡ RAM နည်းစက်များအတွက် မြန်နှုန်းနှင့် App ချိတ်ဆက်မှု",
    titleEn: "⚡ Low-RAM Speed, Mobile Polish & Cross-App Sync",
    descBi: "စက်ဟောင်းနှင့် RAM နည်း Android ဖုန်း/ကွန်ပျူတာများတွင် ပိုမိုပေါ့ပါးမြန်ဆန်စေရန်၊ NekoMobile နှင့် Neko Keyboard ချိတ်ဆက်မှု ပိုမိုချောမွေ့စေရန်။",
    descMy: "RAM နည်းသော ဖုန်းနှင့် ကွန်ပျူတာများတွင် ပိုမိုမြန်ဆန်ပေါ့ပါးစေရန်နှင့် NekoMobile, Neko Keyboard, Neko Hub တို့၏ အသုံးပြုရလွယ်ကူမှု မြှင့်တင်ခြင်း။",
    descEn: "Optimize startup, storage footprint, and battery life on older phones and low-RAM laptops while refining NekoMobile, Neko Keyboard & Neko Hub workflows.",
  },
  {
    titleBi: "🛡️ Official Code Signing, Stores & Automated QA",
    titleMy: "🛡️ တရားဝင် Code Signing, Store နှင့် Automated QA",
    titleEn: "🛡️ Official Code Signing, Stores & Automated QA",
    descBi: "Apple Notarization, Windows Code Signing, Google Play & F-Droid တရားဝင်ထုတ်ဝေမှုများနှင့် စာမျက်နှာ ၅၀၀ / WCAG 2.2 အလိုအလျောက် စမ်းသပ်မှုများ။",
    descMy: "OS သတိပေးချက်များ ပပျောက်စေရန် Apple / Windows Code Signing, Google Play / F-Droid ဖြန့်ဝေမှုနှင့် အလိုအလျောက် အရည်အသွေးစစ်ဆေးမှုများ။",
    descEn: "Eliminate OS install warnings via Apple Notarization, Windows Signing, Google Play & F-Droid releases backed by automated 500-page & WCAG 2.2 CI tests.",
  },
];

const INITIATIVES_DATA = [
  {
    icon: "🌐",
    titleBi: "Decentralized & Resilient Distribution (ဗဟိုချုပ်ကိုင်မှုမရှိသော ဖြန့်ဝေစနစ်)",
    titleMy: "ဗဟိုချုပ်ကိုင်မှုမရှိသော ဖြန့်ဝေစနစ် (IPFS · BitTorrent · WebTorrent)",
    titleEn: "Decentralized & Resilient Software Distribution",
    descBi: "Hosting Provider သို့မဟုတ် Server တစ်ခု ရပ်ဆိုင်းသွားလျှင်ပင် BitTorrent/Magnet, IPFS Mirrors နှင့် Opt-in WebTorrent Offline Packs များဖြင့် ဆော့ဖ်ဝဲနှင့် အဘိဓာန်များကို ဆက်လက်ရယူနိုင်ရန် (Digital Signature စစ်ဆေးမှုဖြင့်)။",
    descMy: "Server သို့မဟုတ် Domain တစ်ခု ရပ်ဆိုင်းသွားလျှင်ပင် BitTorrent/Magnet, IPFS နှင့် Opt-in WebTorrent စနစ်များဖြင့် ဆော့ဖ်ဝဲများကို ဒစ်ဂျစ်တယ်လက်မှတ်စစ်ဆေးပြီး ဆက်လက်ရယူနိုင်ရန်။",
    descEn: "Explore BitTorrent/Magnet links, IPFS content-addressed mirrors, and opt-in WebTorrent offline resource packs with verified digital signatures so Neko stays accessible even if individual servers go offline.",
  },
  {
    icon: "🎒",
    titleBi: "Offline School, Library & Community USB / LAN Kits",
    titleMy: "ကျောင်းနှင့် လူထုအတွက် Offline USB / LAN ဖြန့်ဝေမှုအစုများ",
    titleEn: "Offline School, Library & Community USB / LAN Kits",
    descBi: "အင်တာနက်မရှိသော ကျောင်းများ၊ စာကြည့်တိုက်များနှင့် ဒေသခံအသိုင်းအဝိုင်းများအတွက် Installer များ၊ မြန်မာဖောင့်များ၊ အဘိဓာန်များနှင့် ပညာရေး Template များပါဝင်သော အသင့်သုံး Offline Kit များ။",
    descMy: "အင်တာနက်အခက်အခဲရှိသော ကျောင်းများနှင့် လူမှုအသိုင်းအဝိုင်းများအတွက် Installer, ဖောင့်၊ အဘိဓာန်နှင့် ပညာရေး Template များ စုစည်းထားသော USB / LAN Offline Kit များ။",
    descEn: "Curated, SHA-256 verified offline USB & local-LAN bundles containing installers, open fonts, dictionaries, and curriculum/book templates for schools and low-connectivity communities.",
  },
  {
    icon: "🧠",
    titleBi: "Optional On-Device Semantic Search & Local AI",
    titleMy: "စက်တွင်း၌သာ အလုပ်လုပ်သော Local AI နှင့် ရှာဖွေရေးစနစ်",
    titleEn: "Privacy-First On-Device Semantic Search & Local AI",
    descBi: "ကိုယ်ပိုင်စာမူများကို မည်သည့် Cloud သို့မျှ မပို့ဘဲ စက်ထဲမှာတင် အဓိပ္ပာယ်အခြေပြု ရှာဖွေနိုင်ခြင်းနှင့် RAM နည်းစက်များအတွက် ပေါ့ပါးသော Open-Weight မြန်မာဘာသာ AI ပံ့ပိုးမှုများ လေ့လာရန်။",
    descMy: "ကိုယ်ပိုင်စာမူများကို Cloud သို့ မပို့ဘဲ စက်ထဲမှာတင် အဓိပ္ပာယ်အခြေပြု ရှာဖွေမှုနှင့် ပေါ့ပါးသော Open-Weight Local AI များကို ရွေးချယ်အသုံးပြုနိုင်ရန် လေ့လာခြင်း။",
    descEn: "Evaluate lightweight, open-license local embeddings and on-device Myanmar-capable models so research search and writing assistance stay strictly private on your hardware.",
  },
  {
    icon: "🤝",
    titleBi: "Open-Source Governance & Community Sustainability",
    titleMy: "ပွင့်လင်းသော စီမံခန့်ခွဲမှုနှင့် ရေရှည်တည်တံ့ရေး",
    titleEn: "Transparent Open-Source Governance & Sustainability",
    descBi: "Apache-2.0 လိုင်စင်၊ အများပြည်သူစစ်ဆေးနိုင်သော Release Manifest များ၊ Contributor လမ်းညွှန်များနှင့် ပညာရှင်/အဖွဲ့အစည်းများ ပူးပေါင်းပါဝင်နိုင်သည့် ရေရှည်တည်တံ့သော Open-Source ဂေဟစနစ် တည်ဆောက်ရန်။",
    descMy: "Apache-2.0 ပွင့်လင်းလိုင်စင်၊ စစ်ဆေးနိုင်သော Release များနှင့် လူထုပူးပေါင်းပါဝင်မှုဖြင့် Neko Ecosystem ကို ရေရှည်အခမဲ့ ဆက်လက်ထိန်းသိမ်းနိုင်ရန်။",
    descEn: "Grow contributor-friendly documentation, public security/checksum transparency, and community-backed stewardship so every core Neko app remains permanently free and independent.",
  },
];

const OFFICIAL_INTRO_MY = `၂၀၂၆ ခုနှစ်၊ ဒီဇင်ဘာ ၃ ရက်

Neko အကြောင်း

Neko သည် မြန်မာနိုင်ငံ၏ ပညာရေး၊ ဘာသာစကား၊ လူမှုစီးပွားရေးအခြေအနေနှင့် နည်းပညာလက်လှမ်းမီမှုဆိုင်ရာ လိုအပ်ချက်များကို အခြေခံ၍ လွတ်လပ်စွာ ဖန်တီးတည်ဆောက်နေသော အခမဲ့၊ ပွင့်လင်းရင်းမြစ် ဒစ်ဂျစ်တယ်နည်းပညာဂေဟစနစ်တစ်ခု ဖြစ်ပါသည်။

Neko သည် သာမန် Office Software တစ်ခုမဟုတ်ဘဲ စာရေးသားခြင်း၊ သုတေသနပြုလုပ်ခြင်း၊ အချက်အလက်စီမံခန့်ခွဲခြင်း၊ တင်ဆက်မှုများဖန်တီးခြင်း၊ စာအုပ်ထုတ်ဝေခြင်း၊ ဒစ်ဂျစ်တယ်စာဖတ်ရှုခြင်း၊ ဘာသာစကားနည်းပညာနှင့် Software ဖြန့်ဝေခြင်းတို့ကို အပြန်အလှန် ချိတ်ဆက်ထားသည့် နည်းပညာစနစ်တစ်ခု ဖြစ်ပါသည်။

လက်ရှိတွင် Neko Ecosystem အတွင်း App ၁၀ ခု ပါဝင်ပြီး Android ဖုန်းများ၊ Android Tablet များ၊ iPad၊ Windows၊ macOS၊ Linux နှင့် Web Browser အသုံးပြုသူများထံ ရောက်ရှိနိုင်ရန် Native Application၊ Web Application နှင့် Progressive Web App နည်းပညာများကို ပေါင်းစပ်အသုံးပြုထားပါသည်။

Neko သည် မြန်မာနိုင်ငံအတွက် ဦးစားပေးတည်ဆောက်သော်လည်း ကမ္ဘာတစ်ဝန်းရှိ မည်သူမဆို အသုံးပြုနိုင်သော ပွင့်လင်းသည့် နည်းပညာစီမံကိန်းတစ်ခု ဖြစ်ပါသည်။

၁။ Neko ကို ဘာကြောင့် တည်ဆောက်ရသလဲ။

ယနေ့ခေတ်တွင် နည်းပညာသည် ပညာရေး၊ အလုပ်အကိုင်၊ သုတေသန၊ လူမှုဖွံ့ဖြိုးရေးနှင့် အသိပညာဖန်တီးမှုတို့အတွက် အခြေခံလိုအပ်ချက်တစ်ခု ဖြစ်လာပါသည်။

သို့သော် မြန်မာနိုင်ငံတွင်—
- အင်တာနက်ဖြတ်တောက်မှုနှင့် ကွန်ရက်မတည်ငြိမ်မှုများ။
- နိုင်ငံတကာ Software များ၏ မြင့်မားသော အသုံးပြုခများ။
- နိုင်ငံတကာငွေပေးချေမှုဆိုင်ရာ အကန့်အသတ်များ။
- စက်ပစ္စည်းနှင့် သိုလှောင်မှုဆိုင်ရာ အခက်အခဲများ။
- မြန်မာစာနှင့် ဒေသတွင်းဘာသာစကားများအတွက် နည်းပညာပံ့ပိုးမှု နည်းပါးခြင်း။
- ဒစ်ဂျစ်တယ်ပညာရေးဆိုင်ရာ အရင်းအမြစ်များ တန်းတူညီမျှ မရရှိနိုင်ခြင်း။
စသည့် အတားအဆီးများ ရှိနေဆဲဖြစ်ပါသည်။

Neko သည် အဆိုပါပြဿနာများကို နည်းပညာဖြင့် တစ်စိတ်တစ်ပိုင်း ဖြေရှင်းနိုင်ရန် ကြိုးပမ်းနေခြင်း ဖြစ်ပါသည်။

ငွေကြေးမတတ်နိုင်ခြင်းကြောင့် ကျောင်းသားတစ်ဦးသည် ပညာရေးအတွက် လိုအပ်သော Software ကို အသုံးမပြုနိုင်သည့် အခြေအနေမျိုး မဖြစ်သင့်ပါ။
အင်တာနက်မရှိခြင်းကြောင့် ဆရာ၊ ဆရာမတစ်ဦးသည် သင်ကြားရေးအရင်းအမြစ်များ မဖန်တီးနိုင်သည့် အခြေအနေမျိုး မဖြစ်သင့်ပါ။
ဘာသာစကားအတွက် နည်းပညာပံ့ပိုးမှု မရှိခြင်းကြောင့် စာရေးဆရာ၊ သုတေသီနှင့် ဒေသခံလူမှုအသိုင်းအဝိုင်းများ၏ ဖန်တီးနိုင်စွမ်းများ ကန့်သတ်မခံရသင့်ပါ။

နည်းပညာသည် လူအနည်းစုအတွက်သာ ရရှိနိုင်သော အထူးအခွင့်အရေးတစ်ခု မဟုတ်ဘဲ လူတိုင်းလက်လှမ်းမီနိုင်သည့် အရင်းအမြစ်တစ်ခု ဖြစ်သင့်သည်ဟု Neko က ယုံကြည်ပါသည်။

Free. Open-source. Offline-first. Local-first. Myanmar-first.

🌐 Website: https://htetofficial.github.io/nekofolio/partnership/
🐱 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
💻 GitHub: https://github.com/htetofficial/nekofolio`;

const PITCH_TEXTS = {
  introMy: OFFICIAL_INTRO_MY,

  shortMy: `🐱 Neko Ecosystem — Free. Open-source. Offline-first. Local-first. Myanmar-first.

မင်္ဂလာပါရှင့်။ ကျွန်မက Neko Ecosystem ကို လွတ်လပ်စွာ ဖန်တီးတည်ဆောက်နေသူ Htet ဖြစ်ပါတယ်။

မြန်မာနိုင်ငံ၏ ပညာရေး၊ ဘာသာစကားနှင့် နည်းပညာလက်လှမ်းမီမှု လိုအပ်ချက်များအတွက် ကြော်ငြာမပါ၊ အကောင့်မလို၊ အင်တာနက်မရှိလည်း အပြည့်အဝသုံးနိုင်သော အခမဲ့ Open-Source App ၁၀ ခုကို Android ဖုန်း၊ Tablet၊ iPad၊ Windows၊ macOS၊ Linux နှင့် Web အတွက် ထုတ်ဝေထားပါတယ်။

• လက်ရှိ App ၁၀ ခု: NekoMobile, Neko Keyboard, Neko Hub, NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote နှင့် ~20 MB Neko Desktop Lite
• အနာဂတ်အစီအစဉ်: လက်ရှိ App ၁၀ ခုလုံး အဆင့်မြှင့်တင်ခြင်းနှင့် NekoCanvas, NekoLearn, NekoLibrary, NekoLingo, NekoStories, NekoConnect တို့ကို ဆက်လက်တည်ဆောက်သွားမည်။

🤝 Partnership ဖိတ်ခေါ်ခြင်း: Developer များ၊ မြန်မာ/တိုင်းရင်းသား ဘာသာစကား/NLP ပညာရှင်များ၊ စာအုပ်တိုက်/ပညာရေးအဖွဲ့အစည်းများနှင့် Hosting / Code-Signing Sponsor များအား လက်တွဲပူးပေါင်းရန် ဖိတ်ခေါ်အပ်ပါသည်။

📖 About & Partnership Website: https://htetofficial.github.io/nekofolio/partnership/
🐱 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
✨ Web App: https://inkwell-studio-ten.vercel.app
💻 GitHub (Apache-2.0): https://github.com/htetofficial/nekofolio
✉️ Contact: htethtet2025ideahub@gmail.com`,

  shortEn: `🐱 Neko Ecosystem — Free. Open-source. Offline-first. Local-first. Myanmar-first.

Hi! I'm Htet, the independent creator of the Neko Ecosystem — an open-source (Apache-2.0), zero-login, offline-first digital technology ecosystem built Myanmar-first and open to everyone worldwide.

• 10 Shipped Apps (7 Platforms): NekoMobile, Neko Keyboard (zero network permission), Neko Hub (Material 3 auto-updater), NekoFolio (500-page Word/book studio with 957K offline dict entries), NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote, and compact ~20 MB Neko Desktop Lite.
• Future Roadmap: Continuous upgrades to all 10 live apps, resilient decentralized distribution (IPFS/BitTorrent), plus 6 planned ecosystem apps: NekoCanvas, NekoLearn, NekoLibrary, NekoLingo, NekoStories & NekoConnect.

🤝 Partnership Invitation: We welcome open-source engineers, Myanmar/ethnic-language NLP researchers, educators, publishers, digital-inclusion NGOs, and code-signing/infrastructure sponsors.

📖 About & Partnership Portal: https://htetofficial.github.io/nekofolio/partnership/
🐱 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
✨ Live Web Studio: https://inkwell-studio-ten.vercel.app
💻 GitHub: https://github.com/htetofficial/nekofolio
✉️ Contact: htethtet2025ideahub@gmail.com`,

  longMy: `အကြောင်းအရာ — Neko Ecosystem ပရောဂျက် မိတ်ဆက်ခြင်းနှင့် မိတ်ဖက်ပူးပေါင်းဆောင်ရွက်ရန် ဖိတ်ခေါ်ခြင်း
Free. Open-source. Offline-first. Local-first. Myanmar-first.

လေးစားအပ်ပါသော မိတ်ဆွေ / အဖွဲ့အစည်း တာဝန်ရှိသူများခင်ဗျား/ရှင့် —

${OFFICIAL_INTRO_MY}

၂။ လက်ရှိ ထုတ်ဝေပြီးစီးထားသော App ၁၀ ခု (7 Platforms):
- Neko Hub v1.1.0 (Native Material 3 Android + Desktop + Web · Auto-Discovery + Push Notifications)
- NekoMobile v1.1.0 (Android ဖုန်းသီးသန့် Live Styles စာရေး · 957K Offline Dictionaries · Databases · Page-Flip E-Book Reader)
- Neko Keyboard v1.9.0 (100% Offline · Seller Mode 🛍️ · Myanglish · 335k Dict · 650+ Emojis · SoundPool)
- NekoFolio Suite & Neko Desktop Lite (~20 MB · NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote · ဘာသာ ၆ မျိုး Keyboard)

၃။ အနာဂတ်မျှော်မှန်းချက်နှင့် လာမည့် App များ:
- လက်ရှိ Application ၁၀ ခုလုံး အဆင့်မြှင့်တင်ခြင်း (DOCX/XLSX/PPTX တိကျမှု၊ Typst WASM၊ မြန်မာ/တိုင်းရင်းသား NLP၊ RAM နည်းစက်များအတွက် စွမ်းဆောင်ရည်နှင့် Official Code Signing)
- အနာဂတ် App ၆ ခု: NekoCanvas, NekoLearn, NekoLibrary, NekoLingo, NekoStories, NekoConnect
- အခြားအနာဂတ်ရေးရာများ: IPFS / BitTorrent / WebTorrent ဗဟိုချုပ်ကိုင်မှုမရှိသော ဖြန့်ဝေစနစ်နှင့် ကျောင်း/လူထု Offline USB/LAN Kit များ

၄။ ပူးပေါင်းဆောင်ရွက်နိုင်မည့် ကဏ္ဍများ:
(၁) Engineering & QA Partners (TypeScript, Rust/Tauri, Android Kotlin)
(၂) Myanmar & Ethnic Language / NLP Partners (မြန်မာ၊ ရှမ်း၊ ကရင်၊ မွန် အဘိဓာန်နှင့် Lexicon များ)
(၃) Education, Book Publishing & Community Distribution (Templates, Workshops, Offline USB Kits)
(၄) Grants, Code Signing & Infrastructure Sponsors (Apple Notarization, Google Play, Windows Signing, No-VPN & IPFS Mirrors)

✉️ ဆက်သွယ်ရန်: Htet (She/Her) — htethtet2025ideahub@gmail.com`,

  longEn: `Subject: Project Introduction & Partnership Invitation — Neko Ecosystem
Free. Open-source. Offline-first. Local-first. Myanmar-first.

Dear Partner / Team,

I am writing to introduce the Neko Ecosystem — an independent, free, open-source (Apache-2.0) digital technology ecosystem built in response to Myanmar's needs in education, language, socioeconomic conditions, and equitable access to technology — and to invite your organization to partner with us.

1. Why Neko Exists:
No student should lose access to essential educational software due to subscription fees. No teacher should be unable to prepare lessons without internet. No writer, researcher, or local community should have their creativity limited by lack of language support. Technology should be a resource accessible to everyone, not a privilege for a few.

2. Already Built & Shipped (10 Live Apps Across 7 Platforms):
- Native Android Suite (Kotlin 2.0 · Material Design 3 · SDK 35): Neko Hub v1.1.0 (live auto-discovery, WorkManager background sync & push notifications), NekoMobile v1.1.0 (mobile-first live WYSIWYG writer, 957K offline dictionary packs, databases & page-flip EPUB reader), and Neko Keyboard v1.9.0 (zero internet permission, Online Shop Seller Mode, Myanglish Phonetic, 335k offline dictionary & 650+ searchable emojis).
- Desktop, Tablet & Web Office Suite (React · ProseMirror · Rust/Tauri v2): NekoFolio (500-page Word/book studio), NekoGrid, NekoFrame, NekoPress (Paged.js + EPUB 3.3 validator), NekoReader, NekoNote, and compact ~20 MB Neko Desktop Lite, plus a 6-script keyboard (English, Myanmar, Shan, Sgaw Karen, Geba Karen & Mon).

3. Future Vision & Roadmap:
- Continuous Upgrades to All 10 Live Apps (Office format fidelity, Typst WASM, deeper Myanmar & ethnic NLP, low-RAM optimization, official Apple/Windows code signing & Play/F-Droid publishing).
- 6 Planned Ecosystem Apps: NekoCanvas (visual design & whiteboard), NekoLearn (offline courses & flashcards), NekoLibrary (open offline digital library), NekoLingo (Myanmar/ethnic/global language & corpus studio), NekoStories (creative fiction & publishing), and NekoConnect (encrypted local/LAN/P2P sync).
- Other Future Initiatives: Decentralized resilient distribution (BitTorrent/Magnet, IPFS mirrors, opt-in WebTorrent packs), offline school/community USB/LAN kits, and privacy-first on-device semantic search.

4. Partnership Opportunities:
- Engineering & QA Partners (React/TS, Rust/Tauri, Android Kotlin)
- Linguistics, NLP & Ethnic-Script Researchers
- Education, Publishing & Civil-Society Distribution
- Grants, Code Signing & Infrastructure Sponsors

📖 About & Partnership Portal: https://htetofficial.github.io/nekofolio/partnership/
🐱 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
✨ Live Web Studio: https://inkwell-studio-ten.vercel.app
💻 GitHub: https://github.com/htetofficial/nekofolio
✉️ Contact: Htet (She/Her) — htethtet2025ideahub@gmail.com`,
};

const I18N = {
  bi: {
    navAbout: "Neko အကြောင်း",
    navPlatforms: "Platforms",
    navApps: "Apps",
    navFuture: "Future",
    navTracks: "Partner",
    navInquire: "Connect",
    heroEyebrow: "🐱 NEKO ECOSYSTEM · APACHE-2.0 · MADE IN MYANMAR",
    heroTitle: "မြန်မာနှင့် ကမ္ဘာအတွက် အခမဲ့၊ အင်တာနက်မလို Open-Source ဒစ်ဂျစ်တယ်ဂေဟစနစ်",
    heroSub: "<strong>ထုတ်ဝေပြီး App ၁၀ ခု</strong> ဖြင့် Android ဖုန်း၊ Tablet၊ iPad၊ Windows၊ macOS၊ Linux နှင့် Web ပေါ်တွင် ကြော်ငြာမပါ၊ အကောင့်မလို အသုံးပြုနိုင်ပြီး အနာဂတ်တွင် <code>NekoCanvas</code>, <code>NekoLearn</code>, <code>NekoLibrary</code>, <code>NekoLingo</code>, <code>NekoStories</code>, <code>NekoConnect</code> တို့ဖြင့် ပိုမိုကျယ်ပြန့်စွာ တည်ဆောက်သွားမည်။",
    heroCtaRead: "📖 Neko အကြောင်း ဖတ်မယ်",
    heroCtaPrimary: "🤝 Start a Partnership",
    heroCtaPitch: "📋 Copy Pitch / Intro",
    proofHead: "Already Built, Open-Source & Growing",
    mApps: "Shipped Live Apps",
    mFuture: "Planned Future Apps",
    mDict: "Offline Dict Entries",
    mCost: "User Cost / Ads",
    manifestoKicker: "OFFICIAL PROJECT INTRODUCTION · တရားဝင် မိတ်ဆက်စာ",
    manifestoDate: "၂၀၂၆ ခုနှစ်၊ ဒီဇင်ဘာ ၃ ရက် · December 3, 2026",
    pilFree: "100% အခမဲ့ · ကြော်ငြာမပါ · Subscription မရှိ",
    pilOpen: "Apache-2.0 · ပွင့်လင်းမြင်သာသော ကုဒ်နှင့် SHA-256",
    pilOffline: "အင်တာနက်မရှိလည်း Airplane Mode မှာ အပြည့်အဝသုံးနိုင်",
    pilLocal: "ဒေတာအားလုံး ကိုယ့်စက်ထဲမှာသာ · Zero Tracking",
    pilMm: "မြန်မာစာနှင့် တိုင်းရင်းသားဘာသာစကားများကို ဦးစားပေး",
    appsKicker: "LIVE TODAY · ထုတ်ဝေပြီး App ၁၀ ခု",
    appsTitle: "10 Real Applications Ready to Test Today",
    platKicker: "7 LIVE PLATFORMS · လက်ရှိရနေသော Platforms ၇ မျိုး အသေးစိတ်",
    platTitle: "Platform Coverage, Visual Charts, Comparison Tables & Key Differences",
    platLead: "Neko Ecosystem ကို <strong>Android ဖုန်း၊ Android Tablet၊ Apple iPad၊ Windows၊ macOS၊ Linux နှင့် Web/PWA</strong> စသည့် Platform ၇ မျိုးတွင် ယနေ့တင် အသုံးပြုနိုင်ပါသည်။ စက်တစ်မျိုးချင်းစီ၏ ဖိုင်ဆိုဒ်၊ ရရှိနိုင်သော App အရေအတွက်၊ နည်းပညာဖွဲ့စည်းပုံနှင့် မတူညီချက်များကို ဂရပ်များ၊ ဇယားများ၊ စာရင်းများဖြင့် အသေးစိတ် နှိုင်းယှဉ်ဖော်ပြထားပါသည်။",
    chart1Badge: "CHART 01 · APP COVERAGE",
    chart1Title: "Platform အလိုက် ရရှိနိုင်သော App အရေအတွက် (Native vs Offline Web)",
    chart1Sub: "အစိမ်းရောင် = Native Install ရသော Apps · ပန်းရောင် = Offline Web/PWA မှ တန်းသုံးနိုင်သော Apps (စုစုပေါင်း ၁၀ ခု)",
    legNative: "Native App Installed",
    legWeb: "Via Offline Web / PWA",
    chart2Badge: "CHART 02 · DOWNLOAD FOOTPRINT",
    chart2Title: "Installer ဖိုင်ဆိုဒ် နှိုင်းယှဉ်ဂရပ် (Logarithmic Visual Scale)",
    chart2Sub: "မြန်မာနိုင်ငံ၏ အင်တာနက်နှင့် Storage အခြေအနေအတွက် Lite (~20 MiB) သည် Full Edition (488.6 MiB) ထက် 95.8% ပိုသေးငယ်ပါသည်",
    legTiny: "Ultra-Light (< 6 MiB)",
    legLite: "Lite Suite (18–22 MiB)",
    legFull: "Full Offline (488.6 MiB)",
    chart3Badge: "CHART 03 · EDITION CAPABILITY PROFILE",
    chart3Title: "Neko ဗားရှင်းအမျိုးအစား ၄ ခု၏ စွမ်းဆောင်ရည် နှိုင်းယှဉ်ဂရပ်",
    chart3Sub: "Web/PWA · Native Android Suite · Neko Desktop Lite · Full Offline macOS တို့၏ အားသာချက်များ နှိုင်းယှဉ်ချက်",
    tbl1Heading: "📊 ဇယား ၁ — Platform ၇ မျိုး၏ နည်းပညာနှင့် ဖိုင်ဆိုဒ် အသေးစိတ်ဇယား",
    tbl1Caption: "Detailed technical comparison of all 7 supported platforms across Neko Ecosystem",
    thPlatform: "Platform",
    thApps: "Available Apps",
    thFormat: "Package & Size",
    thEngine: "Engine & UI",
    thOfflineAi: "Offline / Dicts / AI",
    thBestFor: "Best For / Distinction",
    tbl2Heading: "🗂️ ဇယား ၂ — App ၁၀ ခု × Platform ၇ ခု ရရှိနိုင်မှု ဇယား (App-by-Platform Matrix)",
    tbl2Caption: "Exact availability of all 10 live Neko apps across every supported platform",
    thApp: "Application",
    platListHeading: "📋 စာရင်း — Platform တစ်ခုချင်းစီတွင် ဘာတွေရပြီး ဘာတွေသိထားရမလဲ",
    diffHeading: "🔍 Platform များနှင့် ဗားရှင်းများအကြား အဓိက မတူညီချက် ၅ ချက်",
    futureKicker: "FUTURE VISION & ROADMAP · အနာဂတ်မျှော်မှန်းချက်",
    futureTitle: "Expanding the Neko Ecosystem: 6 Planned Apps, Continuous Upgrades & Resilient Access",
    futureLead: "လက်ရှိထုတ်ဝေပြီး App ၁၀ ခုကို အဆက်မပြတ် အဆင့်မြှင့်တင်သွားမည့်အပြင် ပညာရေး၊ ဘာသာစကား၊ စာကြည့်တိုက်၊ ဖန်တီးမှုနှင့် အချင်းချင်းချိတ်ဆက်မှုတို့အတွက် အနာဂတ် App ၆ ခုနှင့် နည်းပညာအစီအစဉ်များကို ဆက်လက်တည်ဆောက်သွားမည် ဖြစ်ပါသည်။",
    futureAppsTitle: "🚀 အနာဂတ်တွင် ပါဝင်လာမည့် Application ၆ ခု (Planned Ecosystem Apps)",
    plannedBadge: "Roadmap · အနာဂတ်အစီအစဉ်",
    upgradeKicker: "CONTINUOUS IMPROVEMENT · စဉ်ဆက်မပြတ် အဆင့်မြှင့်တင်ခြင်း",
    upgradeTitle: "လက်ရှိ Application ၁၀ ခုလုံးကို အဆင့်မြှင့်တင်ခြင်း (Upgrading All 10 Live Apps)",
    upgradeIntro: "App အသစ်များ တည်ဆောက်နေချိန်တွင်ပင် လက်ရှိအသုံးပြုနေသော <code>NekoFolio</code>, <code>NekoGrid</code>, <code>NekoFrame</code>, <code>NekoPress</code>, <code>NekoReader</code>, <code>NekoNote</code>, <code>Neko Desktop Lite</code>, <code>NekoMobile</code>, <code>Neko Keyboard</code> နှင့် <code>Neko Hub</code> တို့ကို ပိုမိုတည်ငြိမ်၊ မြန်ဆန်ပြီး စွမ်းဆောင်ရည်ပြည့်ဝအောင် အဆက်မပြတ် အဆင့်မြှင့်တင်သွားပါမည်။",
    initiativesTitle: "🌐 အခြားအနာဂတ်ရေးရာများ (Other Future Initiatives)",
    futureDisclaimer: "ℹ️ မှတ်ချက် — ဤကဏ္ဍရှိ App ၆ ခုနှင့် အနာဂတ်အစီအစဉ်များသည် ရေရှည်ဖွံ့ဖြိုးတိုးတက်ရေး ရည်မှန်းချက်များ (Planned Roadmap) ဖြစ်ပြီး လက်ရှိထုတ်ဝေပြီးသား App ၁၀ ခုနှင့် ရှင်းလင်းစွာ ခွဲခြားဖော်ပြထားပါသည်။",
    tracksKicker: "WAYS TO COLLABORATE · ပူးပေါင်းဆောင်ရွက်နိုင်မည့် ကဏ္ဍ ၄ ခု",
    tracksTitle: "How Your Organization or Team Can Partner With Us",
    impactKicker: "100% TRANSPARENCY · ပွင့်လင်းမြင်သာသော ရည်မှန်းချက်",
    impactTitle: "What Partnership & Sponsorship Directly Unlocks",
    inqKicker: "GET IN TOUCH · တိုက်ရိုက်ဆက်သွယ်ရန်",
    inqTitle: "Let's Start a Conversation",
    inqDesc: "Fill out this quick inquiry builder to generate a structured email ready for your mail client — or copy it with 1 click to send via email, LinkedIn, or Telegram.",
    faqKicker: "PARTNER FAQ · မေးလေ့ရှိသော မေးခွန်းများ",
    faqTitle: "Common Questions From Prospective Partners",
  },
  my: {
    navAbout: "Neko အကြောင်း",
    navPlatforms: "Platforms",
    navApps: "App ၁၀ ခု",
    navFuture: "အနာဂတ်",
    navTracks: "ပူးပေါင်းရန်",
    navInquire: "ဆက်သွယ်ရန်",
    heroEyebrow: "🐱 NEKO ECOSYSTEM · APACHE-2.0 · မြန်မာနိုင်ငံမှ ဖန်တီးသည်",
    heroTitle: "မြန်မာနှင့် ကမ္ဘာအတွက် အခမဲ့၊ ပွင့်လင်းရင်းမြစ် ဒစ်ဂျစ်တယ်နည်းပညာဂေဟစနစ်",
    heroSub: "Android ဖုန်း၊ Tablet၊ iPad၊ Windows၊ macOS၊ Linux နှင့် Web ပေါ်တွင် <strong>ထုတ်ဝေပြီး App ၁၀ ခု</strong> ကို အခမဲ့ အသုံးပြုနိုင်ပြီး အနာဂတ်တွင် <code>NekoCanvas</code>, <code>NekoLearn</code>, <code>NekoLibrary</code>, <code>NekoLingo</code>, <code>NekoStories</code>, <code>NekoConnect</code> တို့ ဆက်လက်ပါဝင်လာမည်ဖြစ်ပါသည်။",
    heroCtaRead: "📖 Neko အကြောင်း ဖတ်မယ်",
    heroCtaPrimary: "🤝 မိတ်ဖက်အဖြစ် ဆက်သွယ်မယ်",
    heroCtaPitch: "📋 မိတ်ဆက်စာ ကူးယူမယ်",
    proofHead: "တကယ်တည်ဆောက်ထုတ်ဝေပြီးသား Open-Source",
    mApps: "ထုတ်ဝေပြီး Apps",
    mFuture: "လာမည့် Apps",
    mDict: "Offline အဘိဓာန်",
    mCost: "အခကြေးငွေ / ကြော်ငြာ",
    manifestoKicker: "တရားဝင် ပရောဂျက် မိတ်ဆက်စာ",
    manifestoDate: "၂၀၂၆ ခုနှစ်၊ ဒီဇင်ဘာ ၃ ရက်",
    pilFree: "၁၀၀% အခမဲ့ · ကြော်ငြာမပါ · လစဉ်ကြေးမရှိ",
    pilOpen: "Apache-2.0 ပွင့်လင်းရင်းမြစ် · SHA-256 စစ်ဆေးနိုင်",
    pilOffline: "အင်တာနက်မရှိလည်း အပြည့်အဝ အသုံးပြုနိုင်",
    pilLocal: "ကိုယ်ပိုင်ဒေတာ စက်ထဲမှာသာ · ခြေရာခံမှုလုံးဝမရှိ",
    pilMm: "မြန်မာစာနှင့် တိုင်းရင်းသားဘာသာစကားများ ဦးစားပေး",
    appsKicker: "ထုတ်ဝေပြီး App ၁၀ ခု",
    appsTitle: "ယနေ့တင် တိုက်ရိုက်စမ်းသုံးနိုင်သော App ၁၀ ခု",
    platKicker: "လက်ရှိရနေသော PLATFORMS ၇ မျိုး အသေးစိတ်",
    platTitle: "Platform ၇ မျိုး အသေးစိတ် — ဂရပ်များ၊ ဇယားများ၊ စာရင်းများနှင့် မတူညီချက်များ",
    platLead: "<strong>Android ဖုန်း၊ Android Tablet၊ Apple iPad၊ Windows၊ macOS၊ Linux နှင့် Web/PWA</strong> စသည့် Platform ၇ မျိုးတွင် မည်သည့် App များရရှိနိုင်သည်၊ ဖိုင်ဆိုဒ်မည်မျှရှိသည်နှင့် တစ်ခုနှင့်တစ်ခု ဘာတွေကွာခြားသည်ကို အသေးစိတ် ရှင်းပြထားပါသည်။",
    chart1Badge: "ဂရပ် ၁ · APP ရရှိနိုင်မှု",
    chart1Title: "Platform အလိုက် ရရှိနိုင်သော App အရေအတွက် (Native vs Offline Web)",
    chart1Sub: "အစိမ်းရောင် = စက်ထဲ Native သွင်းနိုင်သော Apps · ပန်းရောင် = Offline Web/PWA မှ သုံးနိုင်သော Apps",
    legNative: "Native App သွင်းနိုင်",
    legWeb: "Offline Web / PWA မှသုံးနိုင်",
    chart2Badge: "ဂရပ် ၂ · ဖိုင်ဆိုဒ် နှိုင်းယှဉ်ချက်",
    chart2Title: "Installer ဖိုင်ဆိုဒ် နှိုင်းယှဉ်ဂရပ် (Logarithmic Scale)",
    chart2Sub: "Lite (~20 MiB) သည် Full Offline macOS (488.6 MiB) ထက် 95.8% ပိုသေးငယ်ပြီး မြန်မာအင်တာနက်အတွက် အလွန်အဆင်ပြေပါသည်",
    legTiny: "အလွန်ပေါ့ပါး (< 6 MiB)",
    legLite: "Lite Suite (18–22 MiB)",
    legFull: "Full Offline (488.6 MiB)",
    chart3Badge: "ဂရပ် ၃ · ဗားရှင်း ၄ မျိုး နှိုင်းယှဉ်ချက်",
    chart3Title: "Neko ဗားရှင်းအမျိုးအစား ၄ ခု၏ စွမ်းဆောင်ရည် နှိုင်းယှဉ်ဂရပ်",
    chart3Sub: "Web/PWA · Native Android ဖုန်း · Neko Desktop Lite · Full Offline macOS တို့၏ အားသာချက် နှိုင်းယှဉ်မှု",
    tbl1Heading: "📊 ဇယား ၁ — Platform ၇ မျိုး၏ နည်းပညာနှင့် ဖိုင်ဆိုဒ် အသေးစိတ်ဇယား",
    tbl1Caption: "Neko Ecosystem ၏ လက်ရှိရနေသော Platform ၇ မျိုး အသေးစိတ် နှိုင်းယှဉ်ဇယား",
    thPlatform: "Platform",
    thApps: "ရရှိနိုင်သော Apps",
    thFormat: "ဖိုင်အမျိုးအစားနှင့် ဆိုဒ်",
    thEngine: "နည်းပညာ Engine",
    thOfflineAi: "Offline / အဘိဓာန် / AI",
    thBestFor: "အသင့်တော်ဆုံး အသုံးပြုမှု",
    tbl2Heading: "🗂️ ဇယား ၂ — App ၁၀ ခု × Platform ၇ ခု ရရှိနိုင်မှု ဇယား",
    tbl2Caption: "ထုတ်ဝေပြီး App ၁၀ ခုစလုံး Platform တစ်ခုချင်းစီတွင် မည်သို့ရရှိနိုင်ကြောင်း ဇယား",
    thApp: "Application",
    platListHeading: "📋 စာရင်း — Platform တစ်ခုချင်းစီတွင် ဘာတွေရပြီး ဘာတွေသိထားရမလဲ",
    diffHeading: "🔍 Platform များနှင့် ဗားရှင်းများအကြား အဓိက မတူညီချက် ၅ ချက်",
    futureKicker: "အနာဂတ်မျှော်မှန်းချက်နှင့် လမ်းပြမြေပုံ",
    futureTitle: "အနာဂတ် Neko Ecosystem — App အသစ် ၆ ခု၊ လက်ရှိ App များ အဆင့်မြှင့်တင်ခြင်းနှင့် အနာဂတ်ရေးရာများ",
    futureLead: "လက်ရှိထုတ်ဝေပြီး Application ၁၀ ခုလုံးကို အဆက်မပြတ် အဆင့်မြှင့်တင်သွားမည့်အပြင် ပညာရေး၊ ဘာသာစကား၊ စာကြည့်တိုက်၊ ဖန်တီးမှုနှင့် Offline ချိတ်ဆက်မှုတို့အတွက် အနာဂတ် App ၆ ခုကို ဆက်လက်တည်ဆောက်သွားမည် ဖြစ်ပါသည်။",
    futureAppsTitle: "🚀 အနာဂတ်တွင် ပါဝင်လာမည့် Application ၆ ခု",
    plannedBadge: "အနာဂတ်အစီအစဉ်",
    upgradeKicker: "စဉ်ဆက်မပြတ် အဆင့်မြှင့်တင်ခြင်း",
    upgradeTitle: "လက်ရှိ Application ၁၀ ခုလုံး အဆင့်မြှင့်တင်ခြင်း",
    upgradeIntro: "App အသစ်များ တည်ဆောက်နေချိန်တွင်ပင် လက်ရှိအသုံးပြုနေသော <code>NekoFolio</code>, <code>NekoGrid</code>, <code>NekoFrame</code>, <code>NekoPress</code>, <code>NekoReader</code>, <code>NekoNote</code>, <code>Neko Desktop Lite</code>, <code>NekoMobile</code>, <code>Neko Keyboard</code> နှင့် <code>Neko Hub</code> တို့ကို ပိုမိုမြန်ဆန်တည်ငြိမ်အောင် အဆက်မပြတ် အဆင့်မြှင့်တင်သွားပါမည်။",
    initiativesTitle: "🌐 အခြားအနာဂတ်ရေးရာများ",
    futureDisclaimer: "ℹ️ မှတ်ချက် — ဤကဏ္ဍရှိ App ၆ ခုနှင့် အနာဂတ်အစီအစဉ်များသည် ရေရှည်ဖွံ့ဖြိုးတိုးတက်ရေး ရည်မှန်းချက်များဖြစ်ပြီး လက်ရှိထုတ်ဝေပြီး App ၁၀ ခုနှင့် ရှင်းလင်းစွာ ခွဲခြားဖော်ပြထားပါသည်။",
    tracksKicker: "ပူးပေါင်းဆောင်ရွက်နိုင်မည့် ကဏ္ဍ ၄ ခု",
    tracksTitle: "သင့်အဖွဲ့အစည်း သို့မဟုတ် အဖွဲ့သားများနှင့် လက်တွဲနိုင်မည့် နည်းလမ်းများ",
    impactKicker: "ပွင့်လင်းမြင်သာမှု ၁၀၀%",
    impactTitle: "ပူးပေါင်းပံ့ပိုးမှုများက တိုက်ရိုက်ဖွင့်လှစ်ပေးမည့် ရလဒ်များ",
    inqKicker: "တိုက်ရိုက်ဆက်သွယ်ရန်",
    inqTitle: "စတင်ဆွေးနွေးကြပါစို့",
    inqDesc: "အောက်ပါ Form ကို ဖြည့်ပြီး အီးမေးလ်တိုက်ရိုက်ဖွင့်ပို့နိုင်သလို စာသားကို တစ်ချက်နှိပ် Copy ကူးပြီး Telegram / Messenger / Email မှလည်း ပို့နိုင်ပါသည်။",
    faqKicker: "မေးလေ့ရှိသော မေးခွန်းများ",
    faqTitle: "မိတ်ဖက်အဖွဲ့အစည်းများ မေးလေ့ရှိသည့် အချက်များ",
  },
  en: {
    navAbout: "About",
    navPlatforms: "Platforms",
    navApps: "Apps",
    navFuture: "Future",
    navTracks: "Partner",
    navInquire: "Connect",
    heroEyebrow: "🐱 NEKO ECOSYSTEM · APACHE-2.0 · BUILT IN MYANMAR",
    heroTitle: "A Free, Open-Source, Offline-First Digital Ecosystem for Myanmar & the World",
    heroSub: "<strong>10 shipped apps</strong> live today across Android, Windows, macOS, Linux, iPad &amp; Web — with continuous upgrades and 6 planned future apps: <code>NekoCanvas</code>, <code>NekoLearn</code>, <code>NekoLibrary</code>, <code>NekoLingo</code>, <code>NekoStories</code> &amp; <code>NekoConnect</code>.",
    heroCtaRead: "📖 Read About Neko",
    heroCtaPrimary: "🤝 Start a Partnership",
    heroCtaPitch: "📋 Copy Pitch / Intro",
    proofHead: "Already Built, Open-Source & Growing",
    mApps: "Shipped Live Apps",
    mFuture: "Planned Future Apps",
    mDict: "Offline Dict Entries",
    mCost: "User Cost / Ads",
    manifestoKicker: "OFFICIAL PROJECT INTRODUCTION",
    manifestoDate: "December 3, 2026",
    pilFree: "100% free forever — zero ads, zero paywalls",
    pilOpen: "Apache-2.0 source code & verifiable SHA-256 builds",
    pilOffline: "Works completely offline in Airplane Mode",
    pilLocal: "Your data stays on your device — zero tracking",
    pilMm: "Built Myanmar-first for Burmese & ethnic scripts",
    appsKicker: "LIVE PRODUCT PROOF",
    appsTitle: "10 Real Applications Ready to Test Today",
    platKicker: "7 LIVE PLATFORMS IN DETAIL",
    platTitle: "Platform Coverage, Visual Charts, Comparison Tables & Key Differences",
    platLead: "The Neko Ecosystem runs today across <strong>7 platforms: Android Phone, Android Tablet, Apple iPad, Windows, macOS, Linux, and Web/PWA</strong>. Explore visual charts, responsive specification tables, per-platform lists, and clear explanations of how each platform and edition differs.",
    chart1Badge: "CHART 01 · APP COVERAGE",
    chart1Title: "Available Apps by Platform (Native Installed vs Offline Web / PWA)",
    chart1Sub: "Teal = Native installed applications · Rose = Instant Offline Web / PWA apps (out of 10 shipped apps)",
    legNative: "Native App Installed",
    legWeb: "Via Offline Web / PWA",
    chart2Badge: "CHART 02 · DOWNLOAD FOOTPRINT",
    chart2Title: "Installer Size Comparison (Logarithmic Visual Scale)",
    chart2Sub: "Designed for Myanmar bandwidth & storage: Desktop Lite (~20 MiB) is 95.8% smaller than Full Offline macOS (488.6 MiB)",
    legTiny: "Ultra-Light (< 6 MiB)",
    legLite: "Lite Suite (18–22 MiB)",
    legFull: "Full Offline (488.6 MiB)",
    chart3Badge: "CHART 03 · EDITION CAPABILITY PROFILE",
    chart3Title: "Comparing All 4 Neko Architecture Tiers",
    chart3Sub: "Visual side-by-side strengths across Web/PWA, Native Android Suite, Neko Desktop Lite & Full Offline macOS",
    tbl1Heading: "📊 Table 1 — Complete 7-Platform Technical & Packaging Specification",
    tbl1Caption: "Detailed comparison of all 7 supported platforms across Neko Ecosystem",
    thPlatform: "Platform",
    thApps: "Available Apps",
    thFormat: "Package & Size",
    thEngine: "Engine & UI",
    thOfflineAi: "Offline / Dicts / AI",
    thBestFor: "Best For / Distinction",
    tbl2Heading: "🗂️ Table 2 — 10 Live Apps × 7 Platforms Availability Matrix",
    tbl2Caption: "Exact availability of all 10 live Neko apps across every supported platform",
    thApp: "Application",
    platListHeading: "📋 Platform-by-Platform Lists — What Works Today & Honest Notes",
    diffHeading: "🔍 5 Key Differences Between Platforms & Editions Explained",
    futureKicker: "FUTURE VISION & ROADMAP",
    futureTitle: "Growing the Ecosystem: 6 Planned Apps, Existing-App Upgrades & Resilient Access",
    futureLead: "Alongside continuous upgrades to all 10 live applications, we are designing 6 new ecosystem apps and resilient offline-first initiatives spanning creativity, education, libraries, language, literature, and local P2P sync.",
    futureAppsTitle: "🚀 6 Planned Future Applications",
    plannedBadge: "Planned Roadmap",
    upgradeKicker: "CONTINUOUS IMPROVEMENT",
    upgradeTitle: "Upgrading All 10 Existing Applications",
    upgradeIntro: "Building new tools never comes at the expense of what users rely on today — <code>NekoFolio</code>, <code>NekoGrid</code>, <code>NekoFrame</code>, <code>NekoPress</code>, <code>NekoReader</code>, <code>NekoNote</code>, <code>Neko Desktop Lite</code>, <code>NekoMobile</code>, <code>Neko Keyboard</code>, and <code>Neko Hub</code> will receive ongoing quality, speed, and language upgrades.",
    initiativesTitle: "🌐 Other Future Initiatives",
    futureDisclaimer: "ℹ️ Transparency note: These 6 future apps and ecosystem initiatives are planned long-term roadmap goals, clearly distinguished from the 10 applications already live today. Delivery scales with open-source contributors and community support.",
    tracksKicker: "FOUR WAYS TO COLLABORATE",
    tracksTitle: "How Your Organization or Team Can Partner With Us",
    impactKicker: "100% TRANSPARENT ROADMAP",
    impactTitle: "What Partnership & Sponsorship Directly Unlocks",
    inqKicker: "GET IN TOUCH",
    inqTitle: "Let's Start a Conversation",
    inqDesc: "Complete this quick inquiry builder to open a pre-formatted email in your mail client, or copy the text in one click for LinkedIn, Telegram, or email. Zero backend tracking.",
    faqKicker: "PARTNER FAQ",
    faqTitle: "Common Questions From Prospective Partners",
  },
};

let currentLang = safeGet(LANG_KEY) || "bi";
let currentManifestoLang = currentLang === "en" ? "en" : "my";
let currentAppFilter = "all";
let currentPitchKey = "introMy";
let syncNavLayout = () => {};

function safeGet(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}
function safeSet(k, v) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch { /* ignore */ }
}

function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 3200);
}

// ==================== 1. RESPONSIVE SINGLE-TREE NAVBAR ====================

function initResponsiveNavbar() {
  const header = document.getElementById("siteHeader");
  const inner = document.getElementById("headerInner");
  const menu = document.getElementById("site-menu");
  if (!header || !inner || !menu) return;

  let lastCollapsedWidth = 0;

  function syncLayout(force = false) {
    const wasWide = header.classList.contains("is-wide");
    if (!force && !wasWide && header.clientWidth <= lastCollapsedWidth) return;

    const wasOpen = !wasWide && menu.matches?.(":popover-open");
    header.classList.add("is-measuring", "is-wide");
    menu.removeAttribute("popover");

    const fits = inner.scrollWidth <= inner.clientWidth + 1;
    if (!fits) {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = header.clientWidth;
      if (wasOpen && typeof menu.showPopover === "function") {
        try { menu.showPopover(); } catch { /* ignore */ }
      }
    }
    requestAnimationFrame(() => header.classList.remove("is-measuring"));
  }

  syncNavLayout = syncLayout;

  menu.addEventListener("click", (e) => {
    if (e.target.closest("a") && !header.classList.contains("is-wide") && typeof menu.hidePopover === "function") {
      try { menu.hidePopover(); } catch { /* ignore */ }
    }
  });

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => syncLayout(false));
    ro.observe(header);
    ro.observe(menu);
  }
  window.addEventListener("resize", () => syncLayout(true));
  syncLayout(true);
}

// ==================== 2. COLOR SCHEME OVERRIDE (<meta name="color-scheme">) ====================

function getStoredScheme() {
  return safeGet(SCHEME_KEY) || "light dark";
}

function applyScheme(scheme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = scheme;
  if (scheme === "light dark") safeSet(SCHEME_KEY, null);
  else safeSet(SCHEME_KEY, scheme);
  syncSchemeButtons();
}

function syncSchemeButtons() {
  const active = getStoredScheme();
  document.querySelectorAll("[data-scheme-pick]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.schemePick === active));
  });
}

// ==================== 3. LIGHT-DISMISS DIALOG SAFARI FALLBACK ====================

function attachDialogFallback(dialog) {
  if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) dialog.close();
  });
}

// ==================== 4. LANGUAGE, MANIFESTO & DYNAMIC GRIDS ====================

function applyManifestoLanguage(mLang) {
  currentManifestoLang = mLang === "en" ? "en" : "my";
  const myEl = document.getElementById("manifestoMy");
  const enEl = document.getElementById("manifestoEn");
  if (myEl) myEl.hidden = currentManifestoLang !== "my";
  if (enEl) enEl.hidden = currentManifestoLang !== "en";

  document.querySelectorAll("[data-manifesto-lang]").forEach((btn) => {
    const active = btn.dataset.manifestoLang === currentManifestoLang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function pickLocalized(item, prefix) {
  if (currentLang === "my") return item[`${prefix}My`];
  if (currentLang === "en") return item[`${prefix}En`];
  return item[`${prefix}Bi`];
}

function applyLanguage(lang) {
  currentLang = lang;
  safeSet(LANG_KEY, lang);
  document.body.dataset.lang = lang;
  document.documentElement.lang = lang === "en" ? "en" : "my";

  const dict = I18N[lang] || I18N.bi;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (dict[key] !== undefined) el.innerHTML = dict[key];
  });

  document.querySelectorAll("[data-lang-pick]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.langPick === lang));
  });

  applyManifestoLanguage(lang === "en" ? "en" : "my");
  renderAppsGrid();
  renderPlatformsDeepDive();
  renderFutureVision();
  requestAnimationFrame(() => syncNavLayout(true));
}

function renderPlatformsDeepDive() {
  const dict = I18N[currentLang] || I18N.bi;

  // 1. Chart 1: App Coverage by Platform (Stacked Horizontal Bars)
  const covEl = document.getElementById("platformCoverageChart");
  if (covEl) {
    covEl.innerHTML = "";
    for (const p of PLATFORMS_COVERAGE) {
      const nativePct = Math.min(100, (p.nativeCount / 10) * 100);
      const webPct = Math.min(100 - nativePct, (p.webExtra / 10) * 100);
      const row = document.createElement("div");
      row.className = "bar-row";
      row.innerHTML = `
        <div class="bar-row-meta">
          <strong>${pickLocalized(p, "name")}</strong>
          <span>${pickLocalized(p, "note")}</span>
        </div>
        <div class="bar-track" role="img" aria-label="${pickLocalized(p, "name")}: ${pickLocalized(p, "note")}">
          ${nativePct > 0 ? `<div class="bar-seg bar-seg-native" style="inline-size:${nativePct}%"></div>` : ""}
          ${webPct > 0 ? `<div class="bar-seg bar-seg-web" style="inline-size:${webPct}%"></div>` : ""}
        </div>
      `;
      covEl.appendChild(row);
    }
  }

  // 2. Chart 2: Installer Footprint Comparison (Logarithmic scale so 0.1 MiB .. 488.6 MiB are all legible)
  const sizeEl = document.getElementById("installerSizeChart");
  if (sizeEl) {
    sizeEl.innerHTML = "";
    const minLog = Math.log10(0.08);
    const maxLog = Math.log10(550);
    for (const item of INSTALLER_SIZES) {
      const pct = Math.max(5, Math.min(100, ((Math.log10(item.sizeMiB) - minLog) / (maxLog - minLog)) * 100));
      const row = document.createElement("div");
      row.className = "bar-row";
      row.innerHTML = `
        <div class="bar-row-meta">
          <strong>${pickLocalized(item, "label")}</strong>
          <span>${item.display}</span>
        </div>
        <div class="bar-track" role="img" aria-label="${pickLocalized(item, "label")}: ${item.display}">
          <div class="bar-seg bar-seg-${item.tier}" style="inline-size:${pct.toFixed(1)}%"></div>
        </div>
      `;
      sizeEl.appendChild(row);
    }
  }

  // 3. Chart 3: 4 Edition Architecture Capability Profiles
  const profEl = document.getElementById("editionProfileChart");
  if (profEl) {
    profEl.innerHTML = "";
    for (const ed of EDITION_PROFILES) {
      const card = document.createElement("div");
      card.className = "edition-card";
      const metersHtml = ed.metrics
        .map(
          (m) => `
          <div class="mini-meter">
            <div class="mini-meter-top">
              <span>${pickLocalized(m, "label")}</span>
              <span>${m.pct}%</span>
            </div>
            <div class="mini-meter-track" role="img" aria-label="${pickLocalized(m, "label")}: ${m.pct}%">
              <div class="mini-meter-fill" style="inline-size:${m.pct}%"></div>
            </div>
          </div>`
        )
        .join("");
      card.innerHTML = `
        <div class="edition-card-head">
          <span aria-hidden="true">${ed.icon}</span>
          <h4>${pickLocalized(ed, "name")}</h4>
        </div>
        <span class="edition-size-pill">${ed.size}</span>
        <div class="mini-meter-list">${metersHtml}</div>
      `;
      profEl.appendChild(card);
    }
  }

  // 4. Responsive Table 1: 7-Platform Specification
  const specBody = document.getElementById("platSpecBody");
  if (specBody) {
    specBody.innerHTML = "";
    for (const r of PLATFORM_SPEC_ROWS) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <th scope="row">${r.platform}</th>
        <td data-label="${dict.thApps}"><span>${pickLocalized(r, "apps")}</span></td>
        <td data-label="${dict.thFormat}"><strong>${r.format}</strong></td>
        <td data-label="${dict.thEngine}"><span>${pickLocalized(r, "engine")}</span></td>
        <td data-label="${dict.thOfflineAi}"><span>${pickLocalized(r, "offline")}</span></td>
        <td data-label="${dict.thBestFor}"><span>${pickLocalized(r, "best")}</span></td>
      `;
      specBody.appendChild(tr);
    }
  }

  // 5. Responsive Table 2: 10 Apps x 7 Platforms Availability Matrix
  const matrixBody = document.getElementById("platMatrixBody");
  if (matrixBody) {
    matrixBody.innerHTML = "";
    const colLabels = [
      "📱 Android Phone",
      "📲 Android Tablet",
      "📲 Apple iPad",
      "💻 Windows",
      "🍎 macOS",
      "🐧 Linux",
      "🌐 Web / PWA",
    ];
    const badgeMap = {
      native: { cls: "cb-native", textBi: "✅ Native", textMy: "✅ Native", textEn: "✅ Native" },
      lite: { cls: "cb-lite", textBi: "🪶 Lite / PWA", textMy: "🪶 Lite / PWA", textEn: "🪶 Via Lite" },
      nightly: { cls: "cb-nightly", textBi: "🧪 Nightly Native", textMy: "🧪 Nightly Native", textEn: "🧪 Nightly Native" },
      web: { cls: "cb-web", textBi: "🌐 Web PWA", textMy: "🌐 Web PWA", textEn: "🌐 Web PWA" },
      none: { cls: "cb-none", textBi: "—", textMy: "—", textEn: "—" },
    };
    for (const row of MATRIX_ROWS) {
      const tr = document.createElement("tr");
      const cellsHtml = row.cells
        .map((code, idx) => {
          const b = badgeMap[code] || badgeMap.none;
          const lbl = currentLang === "my" ? b.textMy : currentLang === "en" ? b.textEn : b.textBi;
          return `<td data-label="${colLabels[idx]}"><span class="cell-badge ${b.cls}">${lbl}</span></td>`;
        })
        .join("");
      tr.innerHTML = `<th scope="row">${row.app}</th>${cellsHtml}`;
      matrixBody.appendChild(tr);
    }
  }

  // 6. Platform-by-Platform Lists
  const listEl = document.getElementById("platformListsGrid");
  if (listEl) {
    listEl.innerHTML = "";
    for (const cardData of PLATFORM_LIST_CARDS) {
      const bullets = pickLocalized(cardData, "bullets") || [];
      const card = document.createElement("article");
      card.className = "plat-list-card";
      card.innerHTML = `
        <div class="plat-list-head">
          <h4>${cardData.name}</h4>
          <span class="plat-count-pill">${pickLocalized(cardData, "count")}</span>
        </div>
        <p class="plat-summary">${pickLocalized(cardData, "summary")}</p>
        <ul class="plat-bullets">
          ${bullets.map((b) => `<li>${b}</li>`).join("")}
        </ul>
        <p class="plat-caveat">${pickLocalized(cardData, "caveat")}</p>
      `;
      listEl.appendChild(card);
    }
  }

  // 7. 5 Key Differences Explained
  const diffsEl = document.getElementById("platformDiffsGrid");
  if (diffsEl) {
    diffsEl.innerHTML = "";
    for (const d of PLATFORM_DIFFS) {
      const card = document.createElement("article");
      card.className = "diff-card";
      card.innerHTML = `
        <span class="diff-num">${pickLocalized(d, "num")}</span>
        <h4>${pickLocalized(d, "title")}</h4>
        <p>${pickLocalized(d, "body")}</p>
        <div class="diff-compare-pills">
          <div class="diff-side">
            <strong>${d.leftTitle}</strong>
            ${pickLocalized(d, "left")}
          </div>
          <div class="diff-side">
            <strong>${d.rightTitle}</strong>
            ${pickLocalized(d, "right")}
          </div>
        </div>
      `;
      diffsEl.appendChild(card);
    }
  }
}

function renderAppsGrid() {
  const grid = document.getElementById("ecosystemGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const visible = APPS_DATA.filter((a) => currentAppFilter === "all" || a.group === currentAppFilter);

  for (const app of visible) {
    const desc = pickLocalized(app, "desc");
    const isExt = app.url.startsWith("http");
    const card = document.createElement("article");
    card.className = "app-tile";
    card.innerHTML = `
      <div class="app-tile-head">
        <img src="${app.icon}" alt="${app.name} Logo" width="44" height="44" loading="lazy" />
        <div>
          <h3>${app.name} <span class="app-ver">${app.version}</span></h3>
        </div>
      </div>
      <p>${desc}</p>
      <div class="app-tile-foot">
        <span>${app.platforms}</span>
        <a href="${app.url}" ${isExt ? 'target="_blank" rel="noopener noreferrer"' : ""}>Explore →</a>
      </div>
    `;
    grid.appendChild(card);
  }
}

function renderFutureVision() {
  const futureGrid = document.getElementById("futureAppsGrid");
  if (futureGrid) {
    futureGrid.innerHTML = "";
    for (const app of FUTURE_APPS_DATA) {
      const card = document.createElement("article");
      card.className = "future-app-card";
      card.innerHTML = `
        <div class="future-app-head">
          <div class="future-app-title">
            <span class="future-app-icon" aria-hidden="true">${app.icon}</span>
            <h4>${app.name}</h4>
          </div>
          <span class="future-tag">${pickLocalized(app, "tag")}</span>
        </div>
        <p>${pickLocalized(app, "desc")}</p>
        <div class="future-app-focus">${pickLocalized(app, "focus")}</div>
      `;
      futureGrid.appendChild(card);
    }
  }

  const upgradesGrid = document.getElementById("upgradesGrid");
  if (upgradesGrid) {
    upgradesGrid.innerHTML = "";
    for (const u of UPGRADES_DATA) {
      const item = document.createElement("div");
      item.className = "upgrade-item";
      item.innerHTML = `
        <strong>${pickLocalized(u, "title")}</strong>
        <p>${pickLocalized(u, "desc")}</p>
      `;
      upgradesGrid.appendChild(item);
    }
  }

  const initGrid = document.getElementById("initiativesGrid");
  if (initGrid) {
    initGrid.innerHTML = "";
    for (const init of INITIATIVES_DATA) {
      const card = document.createElement("article");
      card.className = "initiative-card";
      card.innerHTML = `
        <h4><span aria-hidden="true">${init.icon}</span> ${pickLocalized(init, "title")}</h4>
        <p>${pickLocalized(init, "desc")}</p>
      `;
      initGrid.appendChild(card);
    }
  }
}

// ==================== 5. ACCESSIBLE FORM VALIDATION (:user-invalid + ARIA + WEAKMAP) ====================

function initAccessibleValidation(form) {
  if (!form) return;

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.className = "visually-hidden";
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute("aria-label")}: `));
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const err = document.getElementById(el.dataset.error);
    if (!err) return;
    const lbl = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => { announcer.textContent = lbl + spokenText(err); }, 450);
  };

  const supportsNative = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const syncField = (el, announce = false) => {
    if (!el.matches?.("input, select, textarea")) return;
    let invalid = false;
    const st = dirtyState.get(el);
    if (supportsNative && !(st?.submitAttempted && !el.validity.valid)) {
      invalid = el.matches(":user-invalid");
      if (!invalid) el.classList.remove("user-invalid-fallback");
    } else if (st?.submitAttempted || (st?.hasInteracted && st?.hasBlurred)) {
      invalid = !el.validity.valid;
      el.classList.toggle("user-invalid-fallback", invalid);
      el.classList.toggle("user-valid-fallback", !invalid);
    }
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  form.querySelectorAll("input, select, textarea").forEach((el) => syncField(el));

  form.addEventListener("blur", (e) => {
    const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
    st.hasBlurred = true;
    dirtyState.set(e.target, st);
    syncField(e.target, true);
  }, true);

  form.addEventListener("input", (e) => {
    const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
    st.hasInteracted = true;
    dirtyState.set(e.target, st);
    if (e.target.hasAttribute("aria-invalid")) syncField(e.target);
  });

  form.addEventListener("change", (e) => {
    const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
    st.hasInteracted = true;
    st.hasBlurred = true;
    dirtyState.set(e.target, st);
    syncField(e.target, true);
  }, true);

  form.addEventListener("invalid", (e) => {
    dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
    announced.add(e.target);
    syncField(e.target);
  }, true);

  return {
    validateAll() {
      const fields = Array.from(form.querySelectorAll("input, select, textarea"));
      let firstInvalid = null;
      for (const f of fields) {
        dirtyState.set(f, { hasInteracted: true, hasBlurred: true, submitAttempted: true });
        if (!f.validity.valid) {
          f.classList.add("user-invalid-fallback");
          f.classList.remove("user-valid-fallback");
          f.setAttribute("aria-invalid", "true");
          linkError(f, true);
          flagged.add(f);
          if (!firstInvalid) firstInvalid = f;
        } else {
          f.classList.remove("user-invalid-fallback");
          f.setAttribute("aria-invalid", "false");
          linkError(f, false);
        }
      }
      if (firstInvalid) {
        firstInvalid.focus();
        announceError(firstInvalid);
        return false;
      }
      return true;
    },
  };
}

function buildProposalBody(form) {
  const track = form.track.value || "General Partnership";
  const name = form.name.value.trim();
  const org = form.organization.value.trim() || "Independent";
  const email = form.email.value.trim();
  const msg = form.message.value.trim();
  return [
    `Hello Htet (Neko Ecosystem),`,
    ``,
    `Partnership Track: ${track}`,
    `Name: ${name}`,
    `Organization / Role: ${org}`,
    `Reply Email: ${email}`,
    ``,
    `Message:`,
    msg,
    ``,
    `Sent via Neko Ecosystem Partnership Portal (https://htetofficial.github.io/nekofolio/partnership/)`,
  ].join("\n");
}

// ==================== BOOT ====================

function boot() {
  initResponsiveNavbar();

  const pitchDialog = document.getElementById("pitchDialog");
  const prefsDialog = document.getElementById("prefsDialog");
  attachDialogFallback(pitchDialog);
  attachDialogFallback(prefsDialog);

  // Pitch Kit Dialog controls
  const previewBox = document.getElementById("pitchPreviewBox");
  const syncPitchView = () => {
    if (previewBox) previewBox.value = PITCH_TEXTS[currentPitchKey] || PITCH_TEXTS.introMy;
    document.querySelectorAll("[data-pitch-key]").forEach((b) => {
      const active = b.dataset.pitchKey === currentPitchKey;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  };

  const openPitch = () => {
    currentPitchKey = currentLang === "en" ? "shortEn" : "introMy";
    syncPitchView();
    pitchDialog?.showModal();
  };
  document.getElementById("openPitchBtn")?.addEventListener("click", openPitch);
  document.getElementById("openPitchBtn2")?.addEventListener("click", openPitch);

  document.querySelectorAll("[data-pitch-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentPitchKey = btn.dataset.pitchKey;
      syncPitchView();
    });
  });

  document.getElementById("copyPitchNowBtn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(PITCH_TEXTS[currentPitchKey] || "");
      showToast("📋 Text copied to clipboard!");
    } catch {
      previewBox?.select();
      showToast("Press Ctrl/Cmd + C to copy");
    }
  });

  // Preferences Dialog
  document.getElementById("openPrefsBtn")?.addEventListener("click", () => {
    syncSchemeButtons();
    prefsDialog?.showModal();
  });
  document.querySelectorAll("[data-scheme-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyScheme(btn.dataset.schemePick));
  });
  window.addEventListener("storage", (e) => {
    if (e.key === SCHEME_KEY) {
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = e.newValue || "light dark";
      syncSchemeButtons();
    }
  });

  // Top language switcher
  document.querySelectorAll("[data-lang-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyLanguage(btn.dataset.langPick));
  });

  // Inline Manifesto Reader Language Switcher
  document.querySelectorAll("[data-manifesto-lang]").forEach((btn) => {
    btn.addEventListener("click", () => applyManifestoLanguage(btn.dataset.manifestoLang));
  });

  // Ecosystem filter
  document.querySelectorAll("[data-app-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentAppFilter = btn.dataset.appFilter;
      document.querySelectorAll("[data-app-filter]").forEach((b) => {
        const active = b.dataset.appFilter === currentAppFilter;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderAppsGrid();
    });
  });

  // Track shortcut buttons -> scroll & preselect in Inquiry Form
  const form = document.getElementById("partnerForm");
  document.querySelectorAll(".pick-track-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (form?.track) {
        form.track.value = btn.dataset.track;
        form.track.dispatchEvent(new Event("change", { bubbles: true }));
      }
      document.getElementById("inquire")?.scrollIntoView({ behavior: "smooth" });
      document.getElementById("partnerName")?.focus();
      showToast(`✅ Selected: ${btn.dataset.track}`);
    });
  });

  // Form Validation + Mailto / Copy
  const validator = initAccessibleValidation(form);
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validator?.validateAll()) return;
    const subj = encodeURIComponent(`[Partnership] ${form.track.value} — ${form.name.value.trim()}`);
    const body = encodeURIComponent(buildProposalBody(form));
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subj}&body=${body}`;
    showToast("✉️ Opening your email client…");
  });

  document.getElementById("copyFormMsgBtn")?.addEventListener("click", async () => {
    if (!validator?.validateAll()) return;
    try {
      await navigator.clipboard.writeText(buildProposalBody(form));
      showToast("📋 Formatted partnership proposal copied!");
    } catch {
      showToast("Could not copy automatically — please use Open Email Client");
    }
  });

  applyLanguage(currentLang);
  syncSchemeButtons();
}

boot();
