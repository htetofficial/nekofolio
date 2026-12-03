/**
 * Neko Ecosystem Partnership Portal — Client Logic
 * - Responsive Single-Tree Navbar (ResizeObserver + Popover sync)
 * - 3-State Color Scheme Override (<meta name="color-scheme"> + cross-tab sync)
 * - Bilingual Myanmar / English / Both Switcher
 * - Live 10-App Showcase Filter
 * - Copyable Short & Long Pitch Kit (<dialog closedby="any"> + Safari fallback)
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
    platforms: "Android M3 · Win · macOS · Linux · Web",
    descBi: "Native Material 3 App Manager · App အသစ် Auto-Discovery · Push Noti & Version Switcher",
    descMy: "App အားလုံးကို တစ်နေရာတည်းမှ Install, Auto-Update နှင့် App အသစ် Noti ရယူနိုင်",
    descEn: "Native Material 3 Android & desktop app manager with live new-app discovery, push alerts & SHA-256 verification.",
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
    version: "v1.2.2",
    icon: "../hub/app-icons/neko-keyboard.jpg",
    platforms: "Android Phone IME (0 Internet Perm)",
    descBi: "Gboard Myanmar Default · Layout ၆ မျိုး · စကားလုံး ၈၃,၀၀၀+ · Eng Grammar · Theme ၁၆ မျိုး",
    descMy: "100% Offline မြန်မာ + English Keyboard · ပါစေ reorder fix · NekoMobile တိုက်ရိုက်ချိတ်ဆက်",
    descEn: "Zero-network-permission Android IME with 6 Myanmar layouts, 83K+ offline predictions, English grammar & 16 themes.",
    url: "https://github.com/htetofficial/nekofolio/releases/tag/v1.2.2-neko-keyboard",
  },
  {
    id: "neko-lite",
    group: "office",
    name: "Neko Desktop Lite",
    version: "v0.3.2-lite",
    icon: "../hub/app-icons/neko-lite.svg",
    platforms: "macOS · Windows · Android Tablet · iPad",
    descBi: "~20 MB Office App ၆ ခုလုံးပါ · AI, OCR နှင့် Dictionaries ကို လိုမှ Download လုပ်နိုင်",
    descMy: "ပေါ့ပါးမြန်ဆန် (~20 MB) ပြီး Office App ၆ ခုလုံးနှင့် မြန်မာဖောင့် ၁၇ မျိုးပါဝင်",
    descEn: "Compact ~20 MB native bundle shipping all 6 Office apps with on-demand Dictionaries, OCR & Local AI.",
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
    group: "office",
    name: "NekoNote",
    version: "Suite",
    icon: "../hub/app-icons/nekonote.svg",
    platforms: "Desktop · Tablet · Web",
    descBi: "Fast Bilingual Notes, Interactive Checklists, Folders, Tags & Send to NekoFolio",
    descMy: "အမြန်မှတ်စု၊ Checklist၊ Folders နှင့် NekoFolio စာမူသို့ တိုက်ရိုက်ပို့နိုင်သော Vault",
    descEn: "Fast offline notes, checklists, tags, color labels, Markdown export, and 1-click promotion into full manuscripts.",
    url: "../?app=note",
  },
];

const PITCH_TEXTS = {
  shortMy: `🐱 NekoFolio & Neko Ecosystem — မြန်မာစာအတွက် အခမဲ့၊ အင်တာနက်မလို Open-Source App ၁၀ ခု

မင်္ဂလာပါရှင့်။ ကျွန်မက NekoFolio & Neko Ecosystem ကို တည်ဆောက်နေသူ Htet ဖြစ်ပါတယ်။

မြန်မာစာရေးဆရာများ၊ ကျောင်းသား/သူများနှင့် ရုံးသုံးသူများအတွက် အခမဲ့၊ ကြော်ငြာမပါ၊ အကောင့်ဖွင့်စရာမလိုဘဲ အင်တာနက်မရှိလည်း အပြည့်အဝသုံးနိုင်တဲ့ နှစ်ဘာသာ (မြန်မာ + English) App ၁၀ ခုပါ Ecosystem တစ်ခုကို Android ဖုန်း၊ Tablet၊ Windows၊ macOS၊ Linux နှင့် Web အတွက် တည်ဆောက်ထုတ်ဝေထားပါတယ်။

• ဖုန်းအတွက်: NekoMobile (စာရေး Live Styles · မှတ်စု · အဘိဓာန် · Database · စာရွက်လှန် Ebook Reader) · Neko Keyboard (Gboard Default · 83K Words · Eng Grammar) · Neko Hub (Material 3 Auto-Updater)
• Desktop / Tablet / Web အတွက်: NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote နှင့် ~20 MB Neko Desktop Lite

🤝 Partnership ဖိတ်ခေါ်ခြင်း: Developer များ၊ မြန်မာဘာသာစကား/NLP ပညာရှင်များ၊ စာအုပ်တိုက်/ပညာရေးအဖွဲ့အစည်းများနှင့် Hosting / Code-Signing Sponsor များအား လက်တွဲပူးပေါင်းရန် ဖိတ်ခေါ်အပ်ပါသည်။

🤝 Partnership Portal: https://htetofficial.github.io/nekofolio/partnership/
🌐 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
✨ Web App: https://inkwell-studio-ten.vercel.app
💻 GitHub (Apache-2.0): https://github.com/htetofficial/nekofolio
✉️ Contact: htethtet2025ideahub@gmail.com`,

  shortEn: `🐱 NekoFolio & the Neko Ecosystem — Free, Offline-First Myanmar + English Productivity Suite (10 Apps)

Hi! I'm Htet, the independent creator of NekoFolio & the Neko Ecosystem — a free, open-source (Apache-2.0), zero-login, offline-first suite of 10 bilingual Myanmar & English apps built for Android Phones, Android Tablets, Windows, macOS, Linux, iPad, and the Web.

• Mobile Suite: NekoMobile (mobile-first rich writer, databases, desktop-grade offline dictionaries & page-flip EPUB reader), Neko Keyboard (6 Myanmar layouts, 83K+ offline words & English grammar engine), and Neko Hub (native Material 3 Android & desktop auto-updater with live app discovery & notifications).
• Desktop, Tablet & Web Suite: NekoFolio (500-page Word/book studio with 957K offline dict entries), NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote, and compact ~20 MB Neko Desktop Lite.

🤝 Partnership Invitation: We welcome open-source engineers, Myanmar/ethnic-language NLP researchers, educators, publishers, digital-inclusion NGOs, and code-signing/infrastructure sponsors.

🤝 Partnership Portal: https://htetofficial.github.io/nekofolio/partnership/
🌐 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
✨ Live Web App: https://inkwell-studio-ten.vercel.app
💻 GitHub: https://github.com/htetofficial/nekofolio
✉️ Contact: htethtet2025ideahub@gmail.com`,

  longMy: `အကြောင်းအရာ — NekoFolio & Neko Ecosystem ပရောဂျက် မိတ်ဆက်ခြင်းနှင့် မိတ်ဖက်ပူးပေါင်းဆောင်ရွက်ရန် ဖိတ်ခေါ်ခြင်း

လေးစားအပ်ပါသော မိတ်ဆွေ / အဖွဲ့အစည်း တာဝန်ရှိသူများခင်ဗျား/ရှင့် —

ကျွန်မသည် မြန်မာနိုင်ငံမှ တစ်ဦးတည်း လွတ်လပ်စွာ တည်ဆောက်နေသည့် Open-Source (Apache-2.0) ပရောဂျက်ဖြစ်သော NekoFolio & Neko Ecosystem ကို မိတ်ဆက်တင်ပြပြီး ရေရှည်တိုးတက်မှုအတွက် မိတ်ဖက်အဖြစ် လက်တွဲပူးပေါင်းရန် လေးစားစွာ ဖိတ်ခေါ်အပ်ပါသည်။

၁။ ရည်မှန်းချက်: စျေးကြီးသော Subscription များနှင့် အင်တာနက်/VPN ကန့်သတ်ချက်များကြားမှ မြန်မာကျောင်းသား/သူများ၊ စာရေးဆရာများနှင့် ရုံးသုံးသူများအတွက် 100% အခမဲ့၊ ကြော်ငြာမပါ၊ အကောင့်မလို၊ အင်တာနက်မလိုဘဲ စက်ထဲမှာတင် လုံခြုံစွာသုံးနိုင်သော ဆော့ဖ်ဝဲများ ပံ့ပိုးပေးရန်ဖြစ်ပါသည်။

၂။ ထုတ်ဝေပြီးစီးထားသော App ၁၀ ခု (7 Platforms):
- Neko Hub v1.1.0 (Native Material 3 Android + Desktop + Web · Auto-Discovery + Push Notifications)
- NekoMobile v1.1.0 (Android ဖုန်းသီးသန့် Live Styles စာရေး · 957K Offline Dictionaries · Databases · Page-Flip E-Book Reader)
- Neko Keyboard v1.2.2 (100% Offline · Gboard Default · 83K Words · Eng Grammar · Theme ၁၆ မျိုး)
- NekoFolio Suite & Neko Desktop Lite (~20 MB · Word, Spreadsheets, Slides, Book Typesetting, E-Book Library & Notes · 6-script ethnic keyboard)

၃။ ပူးပေါင်းဆောင်ရွက်နိုင်မည့် ကဏ္ဍများ:
(၁) Engineering & QA Partners (TypeScript, Rust/Tauri, Android Kotlin)
(၂) Myanmar & Ethnic Language / NLP Partners (မြန်မာ၊ ရှမ်း၊ ကရင်၊ မွန် အဘိဓာန်နှင့် Lexicon များ)
(၃) Education, Book Publishing & Community Distribution (Templates, Workshops, Offline USB Kits)
(၄) Grants, Code Signing & Infrastructure Sponsors (Apple Notarization, Google Play, Windows Signing, No-VPN Mirrors)

🤝 Partnership Portal: https://htetofficial.github.io/nekofolio/partnership/
🌐 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
💻 GitHub: https://github.com/htetofficial/nekofolio
✉️ ဆက်သွယ်ရန်: Htet (She/Her) — htethtet2025ideahub@gmail.com`,

  longEn: `Subject: Project Introduction & Partnership Invitation — NekoFolio & the Neko Ecosystem (Free, Offline-First Myanmar + English Productivity Suite)

Dear Partner / Team,

I am writing to introduce NekoFolio & the Neko Ecosystem — an independent, open-source (Apache-2.0) bilingual Myanmar & English productivity ecosystem — and to invite your team or organization to explore partnering with us.

1. Mission: Students, writers, researchers, and communities across Myanmar face subscription barriers, unreliable connectivity, VPN restrictions, and limited Myanmar/ethnic-script software support. Our mission is 100% free, ad-free, zero-login, local-first software that works completely offline.

2. Already Built & Live (10 Apps Across 7 Platforms):
- Native Android Suite (Kotlin 2.0 · Material Design 3 · SDK 35): Neko Hub v1.1.0 (live auto-discovery, WorkManager background sync & push alerts), NekoMobile v1.1.0 (mobile-first live WYSIWYG writer, 957K offline dictionary packs, databases & page-flip EPUB reader), and Neko Keyboard v1.2.2 (zero internet permission, 6 Myanmar layouts, 83K words & English grammar engine).
- Desktop, Tablet & Web Office Suite (React · ProseMirror · Rust/Tauri v2): NekoFolio (500-page Word/book studio), NekoGrid, NekoFrame, NekoPress (Paged.js + EPUB 3.3 validator), NekoReader, NekoNote, and compact ~20 MB Neko Desktop Lite, plus a 6-script keyboard (English, Myanmar, Shan, Sgaw Karen, Geba Karen & Mon).

3. Partnership Opportunities:
- Engineering & QA Partners (React/TS, Rust/Tauri, Android Kotlin, Office format fidelity)
- Linguistics, NLP & Ethnic-Script Researchers (open dictionaries, spellcheck lexicons, Unicode typography)
- Education, Publishing & Civil-Society Distribution (academic/book templates, workshops, offline campus kits)
- Grants, Code Signing & Infrastructure Sponsors (Apple Notarization, Google Play, Windows signing, resilient No-VPN mirrors)

🤝 Partnership Portal: https://htetofficial.github.io/nekofolio/partnership/
🌐 Neko Hub: https://htetofficial.github.io/nekofolio/hub/
✨ Live Web Studio: https://inkwell-studio-ten.vercel.app
💻 GitHub: https://github.com/htetofficial/nekofolio
✉️ Contact: Htet (She/Her) — htethtet2025ideahub@gmail.com`,
};

const I18N = {
  bi: {
    navMission: "Mission · ရည်မှန်းချက်",
    navApps: "10 Live Apps",
    navTracks: "Partnership Tracks",
    navInquire: "Connect · ဆက်သွယ်ရန်",
    heroEyebrow: "🤝 OPEN-SOURCE PARTNERSHIP INVITATION · APACHE-2.0 · MADE IN MYANMAR",
    heroTitle: "မြန်မာနှင့် ကမ္ဘာအတွက် အခမဲ့၊ အင်တာနက်မလို Open-Source ဆော့ဖ်ဝဲများကို အတူတကွ တည်ဆောက်ကြပါစို့",
    heroSub: "Building free, privacy-first, offline-ready Myanmar & English software across <strong>10 shipped apps</strong> and <strong>7 platforms</strong> — zero login, zero ads, zero tracking. We invite engineers, linguists, educators, publishers &amp; sponsors to partner with us.",
    heroCtaPrimary: "🤝 Start a Partnership",
    heroCtaPitch: "📋 Copy Short / Long Pitch",
    proofHead: "Already Built, Open-Source & Live",
    mApps: "Shipped Apps",
    mPlatforms: "Platforms",
    mDict: "Offline Dict Entries",
    mCost: "User Cost / Ads",
    missionKicker: "WHY WE BUILD · ဘာကြောင့် တည်ဆောက်ရတာလဲ",
    missionTitle: "Digital Independence for Myanmar Writers, Students & Communities",
    appsKicker: "LIVE PRODUCT PROOF · ထုတ်ဝေပြီး App ၁၀ ခု",
    appsTitle: "10 Real Applications Ready to Test Today",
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
    navMission: "ရည်မှန်းချက်",
    navApps: "App ၁၀ ခု",
    navTracks: "ပူးပေါင်းကဏ္ဍများ",
    navInquire: "ဆက်သွယ်ရန်",
    heroEyebrow: "🤝 OPEN-SOURCE မိတ်ဖက်ပူးပေါင်းဆောင်ရွက်မှု ဖိတ်ခေါ်ခြင်း · APACHE-2.0",
    heroTitle: "မြန်မာလူထုအတွက် အခမဲ့၊ အင်တာနက်မလို Open-Source ဆော့ဖ်ဝဲများကို အတူတကွ ဖန်တီးကြပါစို့",
    heroSub: "Android ဖုန်း၊ Tablet၊ Windows၊ macOS၊ Linux နှင့် Web ပေါ်တွင် <strong>ထုတ်ဝေပြီးသား App ၁၀ ခု</strong> ဖြင့် ကြော်ငြာမပါ၊ အကောင့်မလို အသုံးပြုနိုင်သော Neko Ecosystem ကို ပိုမိုကျယ်ပြန့်စေရန် မိတ်ဖက်များအား ဖိတ်ခေါ်အပ်ပါသည်။",
    heroCtaPrimary: "🤝 မိတ်ဖက်အဖြစ် ဆက်သွယ်မယ်",
    heroCtaPitch: "📋 မိတ်ဆက်စာ (တို/ရှည်) ကူးယူမယ်",
    proofHead: "တကယ်တည်ဆောက်ထုတ်ဝေပြီးသား Open-Source",
    mApps: "ထုတ်ဝေပြီး Apps",
    mPlatforms: "Platforms",
    mDict: "Offline အဘိဓာန်",
    mCost: "အခကြေးငွေ / ကြော်ငြာ",
    missionKicker: "ဘာကြောင့် တည်ဆောက်ရတာလဲ",
    missionTitle: "မြန်မာစာရေးဆရာ၊ ကျောင်းသားနှင့် လူထုအတွက် လွတ်လပ်သော ဒစ်ဂျစ်တယ်ကိရိယာများ",
    appsKicker: "ထုတ်ဝေပြီး App ၁၀ ခု",
    appsTitle: "ယနေ့တင် တိုက်ရိုက်စမ်းသုံးနိုင်သော App ၁၀ ခု",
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
    navMission: "Mission",
    navApps: "10 Live Apps",
    navTracks: "Partnership Tracks",
    navInquire: "Connect",
    heroEyebrow: "🤝 OPEN-SOURCE PARTNERSHIP INVITATION · APACHE-2.0 · BUILT IN MYANMAR",
    heroTitle: "Let's Build Free, Offline-First Open-Source Software for Myanmar & Beyond",
    heroSub: "10 shipped bilingual Myanmar & English apps across <strong>7 platforms</strong> — zero login, zero ads, zero tracking. We invite open-source engineers, linguists, educators, publishers &amp; sponsors to partner with us.",
    heroCtaPrimary: "🤝 Start a Partnership",
    heroCtaPitch: "📋 Copy Short / Long Pitch",
    proofHead: "Already Built, Open-Source & Live",
    mApps: "Shipped Apps",
    mPlatforms: "Platforms",
    mDict: "Offline Dict Entries",
    mCost: "User Cost / Ads",
    missionKicker: "WHY WE BUILD",
    missionTitle: "Digital Independence for Myanmar Writers, Students & Communities",
    appsKicker: "LIVE PRODUCT PROOF",
    appsTitle: "10 Real Applications Ready to Test Today",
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
let currentAppFilter = "all";
let currentPitchKey = "shortMy";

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

  // Close mobile popover when clicking a nav link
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

// ==================== 4. LANGUAGE & 10-APP ECOSYSTEM GRID ====================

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

  renderAppsGrid();
}

function renderAppsGrid() {
  const grid = document.getElementById("ecosystemGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const visible = APPS_DATA.filter((a) => currentAppFilter === "all" || a.group === currentAppFilter);

  for (const app of visible) {
    const desc = currentLang === "my" ? app.descMy : currentLang === "en" ? app.descEn : app.descBi;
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
    if (previewBox) previewBox.value = PITCH_TEXTS[currentPitchKey] || PITCH_TEXTS.shortMy;
    document.querySelectorAll("[data-pitch-key]").forEach((b) => {
      const active = b.dataset.pitchKey === currentPitchKey;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  };

  const openPitch = () => {
    currentPitchKey = currentLang === "en" ? "shortEn" : "shortMy";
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
      showToast("📋 Pitch letter copied to clipboard!");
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

  // Language switcher
  document.querySelectorAll("[data-lang-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyLanguage(btn.dataset.langPick));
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
