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
    tagBi: "Planned · အနာဂတ်",
    tagMy: "အနာဂတ်အစီအစဉ်",
    tagEn: "Planned",
    focusBi: "Local / P2P Sync · LAN Sharing · Offline Collaboration",
    focusMy: "Local / P2P Sync · စာသင်ခန်း LAN မျှဝေမှု",
    focusEn: "Encrypted Device Sync · Classroom LAN · Zero-Cloud",
    descBi: "Cloud Server မလိုဘဲ ဖုန်း၊ Tablet နှင့် ကွန်ပျူတာများအကြား Local Wi-Fi / LAN / Peer-to-Peer ဖြင့် လုံခြုံစွာ Sync နှင့် ဖိုင်မျှဝေရေးစနစ်။",
    descMy: "Cloud Server ကို မှီခိုစရာမလိုဘဲ စက်ပစ္စည်းအချင်းချင်းနှင့် စာသင်ခန်း Local LAN အတွင်း လုံခြုံစွာ Sync လုပ်ပြီး ဖိုင်မျှဝေနိုင်မည့်စနစ်။",
    descEn: "Privacy-first encrypted local Wi-Fi, classroom LAN, and peer-to-peer sync connecting phones, tablets & laptops without requiring cloud servers.",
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
- Neko Keyboard v1.2.2 (100% Offline · Gboard Default · 83K Words · Eng Grammar · Theme ၁၆ မျိုး)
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
- Native Android Suite (Kotlin 2.0 · Material Design 3 · SDK 35): Neko Hub v1.1.0 (live auto-discovery, WorkManager background sync & push notifications), NekoMobile v1.1.0 (mobile-first live WYSIWYG writer, 957K offline dictionary packs, databases & page-flip EPUB reader), and Neko Keyboard v1.2.2 (zero internet permission, 6 Myanmar layouts, 83K words & English grammar engine).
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
    navApps: "App ၁၀ ခု",
    navFuture: "Future · အနာဂတ်",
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
    navAbout: "About Neko",
    navApps: "10 Live Apps",
    navFuture: "Future Vision",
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
  renderFutureVision();
  requestAnimationFrame(() => syncNavLayout(true));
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
