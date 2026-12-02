import { useEffect, useRef, useState } from "react";
import {
  REQUIRED_OFFLINE_MODULES,
  applyPendingAppUpdate,
  createInitialOfflineProgress,
  downloadAllOfflineModules,
  downloadOfflineModuleGroup,
  formatBytes,
  getEnabledOfflineModules,
  getStoredOfflineReady,
  removeOfflineModuleGroup,
  startSmartOfflineSync,
  subscribeOfflineProgress,
  withBase,
  type OfflineDownloadProgress,
  type OfflineGroupKey,
} from "../services/offlineWebPack";
import "./WebOfflinePortal.css";
import {
  DmgUpdateCheckerCard,
  SupportDonateCard,
} from "./SupportAndUpdatePanels";
import { SUPPORT_MAILTO_URL } from "../services/updateChecker";

export interface WebOfflinePortalProps {
  onLaunchStudio: () => void;
  launchedBefore?: boolean;
  onReturnToStudio?: () => void;
}

type PortalLang = "bi" | "en" | "my";
type PortalPalette = "sakura" | "midnight" | "transgirl" | "lesbian";
type PreviewTab = "editor" | "dictionary" | "grammar" | "themes";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const VERCEL_URL = "https://inkwell-studio-ten.vercel.app";
const GITHUB_REPO_URL = "https://github.com/htetofficial/nekofolio";
const GITHUB_RELEASE_URL = "https://github.com/htetofficial/nekofolio/releases/latest";
const GITHUB_PAGES_URL = "https://htetofficial.github.io/nekofolio/";
const CLOUDFLARE_URL = "https://nekofolio.pages.dev";

const GROUP_META: {
  key: OfflineGroupKey;
  icon: string;
  en: string;
  my: string;
  descEn: string;
  descMy: string;
}[] = [
  {
    key: "core",
    icon: "✨",
    en: "Core Studio & Word/Markdown Engine",
    my: "အဓိက စာစီစာရိုက် Studio နှင့် Word/MD စနစ်",
    descEn: "Paginated A4/Book canvas, Tiptap + CodeMirror, DOCX/HTML/PDF export, 28 Styles, 20 Themes",
    descMy: "A4/စာအုပ် စာမျက်နှာစနစ်၊ Word/MD Editor၊ DOCX/PDF ထုတ်ယူမှု၊ Style ၂၈ မျိုးနှင့် Theme ၂၀ မျိုး",
  },
  {
    key: "fonts",
    icon: "🔤",
    en: "All 17 Publication & Myanmar Unicode Fonts",
    my: "မြန်မာ Unicode နှင့် စာအုပ်ထုတ်ဝေရေး ဖောင့် ၁၇ မျိုး",
    descEn: "Pyidaungsu, Padauk, Noto Myanmar, Myanmar3, EB Garamond, Lora, Inter, JetBrains Mono & KaTeX",
    descMy: "Pyidaungsu, Padauk, Noto Myanmar, Myanmar3, EB Garamond, Lora, Inter, JetBrains Mono နှင့် KaTeX",
  },
  {
    key: "neko",
    icon: "🐱",
    en: "14 Live Neko Voices, Previews & PWA Assets",
    my: "Neko အသံဖိုင် ၁၄ မျိုးနှင့် Offline Assets များ",
    descEn: "Interactive desk cat voice clips, app screenshots, icons & standalone PWA assets",
    descMy: "စားပွဲတင် ကြောင်လေး၏ Neko အသံ ၁၄ မျိုး၊ Screenshot များနှင့် Offline App ဖိုင်များ",
  },
  {
    key: "dictionary",
    icon: "📚",
    en: "All 5 Offline Dictionaries (957,710 Entries)",
    my: "ဘာသာ ၅ မျိုး Offline အဘိဓာန် (၉၅၇,၇၁၀ လုံး)",
    descEn: "Ornagai EN↔MY, Open English WordNet (+ Synonyms), Thai, Chinese (CC-CEDICT) & Japanese (EDICT2)",
    descMy: "အင်္ဂလိပ်-မြန်မာ (Ornagai)၊ WordNet (+ Synonyms)၊ ထိုင်း၊ တရုတ် နှင့် ဂျပန် အဘိဓာန် ၅ မျိုးလုံး အစုံအလင်",
  },
  {
    key: "nlp",
    icon: "🛡️",
    en: "Harper WASM Grammar, Paraphraser & MY Spell",
    my: "မြန်မာစာလုံးပေါင်းစစ်၊ Paraphraser နှင့် Grammar",
    descEn: "68,506-word Myanmar lexicon, Zawgyi auto-fix, English Paraphraser & Harper WASM",
    descMy: "စကားလုံး ၆၈,၅၀၆ လုံးပါ မြန်မာစာလုံးပေါင်းစစ်၊ ဇော်ဂျီပြောင်းစနစ်၊ Paraphraser နှင့် Grammar",
  },
  {
    key: "ocr",
    icon: "🔍",
    en: "Offline Myanmar + English OCR Engine (WASM)",
    my: "မြန်မာ + အင်္ဂလိပ် ဓာတ်ပုံမှ စာဖတ် OCR စနစ်",
    descEn: "Bundled Tesseract v7 WASM (Standard, SIMD & Relaxed-SIMD) + mya & eng traineddata",
    descMy: "Tesseract v7 WASM + မြန်မာ (mya) နှင့် အင်္ဂလိပ် (eng) OCR မော်ဒယ်များ (ဓာတ်ပုံမှ Offline စာဖတ်နိုင်)",
  },
  {
    key: "ai",
    icon: "🧠",
    en: "On-Device Local Neural AI (SmolLM2-135M GGUF)",
    my: "Browser အတွင်း 100% Offline AI (SmolLM2-135M)",
    descEn: "Real local SmolLM2-135M-Instruct Q4_K_M GGUF + llama.cpp WASM (Chrome, Safari, Mobile & Desktop)",
    descMy: "SmolLM2-135M-Instruct GGUF မော်ဒယ်နှင့် llama.cpp WASM (အင်တာနက်/API Key မလိုဘဲ စက်ထဲတင် AI သုံးနိုင်)",
  },
];

const AUDIENCE_CARDS = [
  {
    emoji: "🌍",
    badge: "GLOBAL WRITERS",
    titleEn: "Novelists, Journalists & Everyday Writers Worldwide",
    titleMy: "ကမ္ဘာတစ်ဝှမ်းရှိ စာရေးဆရာများနှင့် ဆောင်းပါးရှင်များ",
    bodyEn:
      "Write books, articles, and clean Word .docx documents with true A4/Book pagination, distraction-free Zen Focus, built-in offline English grammar (Harper WASM), and multi-tone paraphrasing — no subscription ever.",
    bodyMy:
      "စာအုပ်များ၊ ဆောင်းပါးများနှင့် .docx စာတမ်းများကို A4/စာအုပ် စာမျက်နှာအစစ်အမှန်၊ Zen Focus၊ Offline English Grammar နှင့် Paraphraser တို့ဖြင့် လစဉ်ကြေးမလိုဘဲ ရေးသားနိုင်သည်။",
  },
  {
    emoji: "🎓",
    badge: "STUDENTS & ACADEMICS",
    titleEn: "Thesis, Research Papers & Academic Publishing",
    titleMy: "ကျောင်းသား/သူများနှင့် သုတေသနစာတမ်းပြုစုသူများ",
    bodyEn:
      "Built-in Footnotes & Endnotes Studio (Arabic, Roman, Burmese numerals), 3-Zone Headers & Footers, BibTeX/APA/MLA/Chicago/IEEE Citations, KaTeX math equations, and 24 independent table designs.",
    bodyMy:
      "Footnotes/Endnotes Studio (မြန်မာဂဏန်းပါဝင်)၊ 3-Zone Header & Footer၊ APA/MLA/IEEE ကိုးကားစနစ်၊ KaTeX သင်္ချာညီမျှခြင်းနှင့် ဇယားဒီဇိုင်း ၂၄ မျိုး တစ်ပါတည်းပါဝင်သည်။",
  },
  {
    emoji: "🇲🇲",
    badge: "MYANMAR & BILINGUAL",
    titleEn: "First-Class Myanmar Unicode & Bilingual Craft",
    titleMy: "မြန်မာစာနှင့် ဘာသာစုံ စာစီစာရိုက် စနစ်အစစ်အမှန်",
    bodyEn:
      "Bundled Pyidaungsu, Padauk & Noto Myanmar fonts with automatic script-aware font pairing, 68,506-word Myanmar spellchecking, Zawgyi-to-Unicode repair, and a 111,232-entry offline EN↔MY dictionary.",
    bodyMy:
      "Pyidaungsu, Padauk, Noto ဖောင့် ၁၁ မျိုးအသင့်ပါဝင်ပြီး ၆၈,၅၀၆ လုံးပါ မြန်မာစာလုံးပေါင်းစစ်၊ ဇော်ဂျီ→ယူနီကုဒ် ပြောင်းစနစ်နှင့် ၁၁၁,၂၃၂ လုံးပါ Offline အဘိဓာန်တို့ အစုံပါဝင်သည်။",
  },
  {
    emoji: "✈️",
    badge: "TRUE OFFLINE & TRAVEL",
    titleEn: "Airplane Mode, Cafes & Low-Bandwidth Ready",
    titleMy: "လေယာဉ်ပေါ်နှင့် အင်တာနက်မရှိသောနေရာများအတွက်",
    bodyEn:
      "Download once over Wi-Fi, then write for months with zero internet. Every editor engine, font, dictionary, and voice file lives permanently inside your browser's Service Worker cache.",
    bodyMy:
      "Wi-Fi ရှိတုန်း တစ်ကြိမ်ဒေါင်းထားရုံဖြင့် အင်တာနက်ပြတ်တောက်နေချိန်၊ ခရီးသွားနေချိန်များတွင်လည်း Browser ကိုဖွင့်ပြီး အပြည့်အဝ Offline စာရေးနိုင်သည်။",
  },
  {
    emoji: "🔒",
    badge: "PRIVACY & OPEN SOURCE",
    titleEn: "Zero Account · Zero Tracking · 100% Yours",
    titleMy: "အကောင့်မလို · ကိုယ်ရေးလုံခြုံမှု 100% · Open Source",
    bodyEn:
      "No sign-up wall, no cloud lock-in, no AI training on your manuscripts. All documents, backups, and styles stay locally inside your device's IndexedDB — with public auditable source code on GitHub.",
    bodyMy:
      "အကောင့်ဖွင့်စရာမလို၊ Cloud ပေါ်မတင်ဘဲ သင့်စာမူအားလုံးကို စက်ထဲရှိ IndexedDB တွင်သာ သိမ်းဆည်းပေးပြီး GitHub တွင် Public Open Source အဖြစ် ပွင့်လင်းမြင်သာစွာ ကြည့်ရှုနိုင်သည်။",
  },
  {
    emoji: "🎀",
    badge: "JOYFUL & INCLUSIVE",
    titleEn: "20 Themes, Pride Palettes & Live Neko Desk Cat",
    titleMy: "Theme ၂၀ မျိုး၊ ချစ်စရာဒီဇိုင်းနှင့် Live Neko ကြောင်လေး",
    bodyEn:
      "Personalize your studio with Sakura Milk, Matcha Latte, Midnight Aurora, Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷, and Pride 🏳️‍🌈 — plus an optional animated desk cat with 14 Neko voices.",
    bodyMy:
      "Sakura Milk, Matcha Latte, Midnight Aurora, Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷, Pride 🏳️‍🌈 Theme များနှင့် ချစ်စရာ Live ကြောင်လေး (Neko အသံ ၁၄ မျိုး) ပါဝင်သည်။",
  },
];

const DEVICE_CARDS = [
  {
    icon: "📱",
    nameEn: "iPad & Android Tablets",
    nameMy: "iPad နှင့် Android Tablet များ",
    tag: "44px Touch UI",
    descEn:
      "Touch-scrollable File · Edit · Insert · View · Tools · Help pill bar, spacious 44px tap popovers with quick category tabs, slide-over panels, and crisp Apple Pencil / touch canvas control.",
    descMy:
      "လက်ဖြင့်နှိပ်ရလွယ်ကူသော 44px File · Edit · Insert · View · Tools · Help Bar၊ Popover Menu အကျယ်၊ Slide-over Panel များဖြင့် iPad/Tablet များတွင် အထူးအဆင်ပြေသည်။",
  },
  {
    icon: "📲",
    nameEn: "iPhone & Android Phones",
    nameMy: "iPhone နှင့် Android ဖုန်းများ",
    tag: "Bottom Sheet Menu",
    descEn:
      "Clean single-tap ☰ Menu opens a thumb-reachable full-width Bottom Sheet for File, Edit, Insert, View, Tools & Help — paired with fluid mobile paper width and notch safe-area spacing.",
    descMy:
      "ဖုန်းမျက်နှာပြင်အတွက် ☰ Menu တစ်ချက်နှိပ်ရုံဖြင့် အောက်မှတက်လာသော Bottom Sheet Drawer ဖြင့် File/Edit/Insert/View/Tools/Help အားလုံးကို လက်မတစ်ချောင်းတည်းဖြင့် လွယ်ကူစွာ သုံးနိုင်သည်။",
  },
  {
    icon: "💻",
    nameEn: "Windows Laptops & Desktops",
    nameMy: "Windows Laptop နှင့် Desktop များ",
    tag: "Smart Ctrl Shortcuts",
    descEn:
      "Automatically switches shortcuts to Ctrl+S, Ctrl+Shift+S, Alt+Ctrl+H, adapts cleanly to 1366×768 laptops through 4K monitors with zero menu clipping, thin scrollbars, and instant PWA install.",
    descMy:
      "Windows စက်များတွင် Ctrl+S, Ctrl+Shift+S, Alt+Ctrl+H Shortcut များအဖြစ် အလိုအလျောက်ပြောင်းပြပေးပြီး 1366×768 Laptop မှ 4K Desktop အထိ ခလုတ်မပြတ်ဘဲ ကြည်လင်စွာ သုံးနိုင်သည်။",
  },
  {
    icon: "🍎",
    nameEn: "macOS Desktop & Apple Silicon",
    nameMy: "macOS Desktop App (.dmg)",
    tag: "Typst + SmolLM2 + 5 Dicts",
    descEn:
      "Run in Safari/Chrome or download the native Tauri v2 + Rust macOS app for bundled Typst 0.15.1, Pandoc 3.14, 5 full SQLite dictionaries (300+ MB), local SmolLM2 AI, and Finder Save.",
    descMy:
      "Browser မှာသာမက macOS Native Desktop App ဖြင့် Typst 0.15.1, Pandoc 3.14, SQLite အဘိဓာန် ၅ မျိုး (300+ MB), SmolLM2 Local AI နှင့် Finder Save တို့ကိုပါ အသုံးပြုနိုင်သည်။",
  },
];

const COMPARE_ROWS = [
  {
    featureEn: "100% Offline in Browser (Zero Wi-Fi after 1st load)",
    featureMy: "တစ်ကြိမ်ဒေါင်းပြီး Browser မှာ 100% Offline သုံးနိုင်မှု",
    inkwell: "✓ Built-in PWA",
    wordWeb: "✕ Online Only",
    gdocs: "△ Chrome Ext",
    pages: "✕ Mac/iCloud",
    notion: "✕ Online Only",
  },
  {
    featureEn: "Free Forever · Zero Account / Zero Subscription",
    featureMy: "အခမဲ့ · အကောင့်ဖွင့်ရန် / လစဉ်ကြေး မလိုအပ်မှု",
    inkwell: "✓ $0 · No Login",
    wordWeb: "Microsoft 365",
    gdocs: "Google Login",
    pages: "Apple ID Only",
    notion: "Login + Paid AI",
  },
  {
    featureEn: "Cross-Device (Phone, iPad/Tablet, Windows, Mac, Linux)",
    featureMy: "ဖုန်း၊ iPad/Tablet၊ Windows Laptop၊ Desktop၊ Mac အားလုံးသုံးနိုင်မှု",
    inkwell: "✓ Adaptive All OS",
    wordWeb: "Web Only",
    gdocs: "Web + App",
    pages: "Apple Only",
    notion: "Web + App",
  },
  {
    featureEn: "Offline English Grammar (Harper WASM) & Paraphraser",
    featureMy: "Offline English Grammar (Harper WASM) နှင့် Paraphraser",
    inkwell: "✓ 100% Offline",
    wordWeb: "Paid Online AI",
    gdocs: "Paid Gemini",
    pages: "Basic Spell",
    notion: "Paid Online AI",
  },
  {
    featureEn: "Myanmar 68,506-Word Spellcheck + Zawgyi Auto-Repair",
    featureMy: "မြန်မာစာလုံးပေါင်းစစ် ၆၈,၅၀၆ လုံး + ဇော်ဂျီပြင်စနစ်",
    inkwell: "✓ Native Built-in",
    wordWeb: "✕ None",
    gdocs: "✕ None",
    pages: "✕ None",
    notion: "✕ None",
  },
  {
    featureEn: "All 5 Offline Dictionaries (EN↔MY, WordNet, TH, ZH, JA)",
    featureMy: "Offline ဘာသာ ၅ မျိုး အဘိဓာန် (စကားလုံး ၉၅၇,၇၁၀ လုံး)",
    inkwell: "✓ 5 Packs (957K)",
    wordWeb: "✕ None",
    gdocs: "✕ None",
    pages: "△ EN macOS Only",
    notion: "✕ None",
  },
  {
    featureEn: "Privacy — Documents Stay Strictly on Your Device",
    featureMy: "ကိုယ်ရေးလုံခြုံမှု (စာဖိုင်များ စက်ထဲမှာသာ သိမ်းမှု)",
    inkwell: "✓ Local IndexedDB",
    wordWeb: "OneDrive Cloud",
    gdocs: "Google Cloud",
    pages: "iCloud / Mac",
    notion: "Notion Cloud",
  },
  {
    featureEn: "20 Themes (Cute, Pride, Transgirl, Lesbian) + Live Neko",
    featureMy: "Theme ၂၀ မျိုး + ချစ်စရာ Live Neko အဖော်နှင့် အသံ ၁၄ မျိုး",
    inkwell: "✓ 20 Themes + 14 SFX",
    wordWeb: "Light / Dark",
    gdocs: "Light Only",
    pages: "System Only",
    notion: "Light / Dark",
  },
];

const FAQ_ITEMS = [
  {
    qEn: "How can Myanmar users open NekoFolio without a VPN?",
    qMy: "မြန်မာနိုင်ငံမှ VPN မပါဘဲ ဘယ် Link နဲ့ တိုက်ရိုက်ဝင်သုံးနိုင်မလဲ?",
    aEn: "Use our primary Vercel domain: inkwell-studio-ten.vercel.app — it loads directly in Myanmar with no VPN needed! Once the 0% → 100% offline cache finishes, you can even turn off mobile data or Wi-Fi completely. Cloudflare Pages (nekofolio.pages.dev) and GitHub Pages (htetofficial.github.io/nekofolio) remain available as global mirrors.",
    aMy: "မြန်မာနိုင်ငံမှ VPN မလိုဘဲ တိုက်ရိုက်ဝင်သုံးရန် inkwell-studio-ten.vercel.app (Vercel) ကို အသုံးပြုပါ။ ပထမအကြိမ် 0% → 100% ဒေါင်းပြီးသည်နှင့် နောက်ပိုင်းတွင် အင်တာနက်လုံးဝမဖွင့်ဘဲ Offline သုံးနိုင်ပါသည်။ Cloudflare Pages နှင့် GitHub Pages တို့ကိုမူ နိုင်ငံတကာ Mirror များအဖြစ် ထားရှိပေးထားပါသည်။",
  },
  {
    qEn: "How does NekoFolio's Smart Offline Download work? Do I have to re-download 236 MB on updates?",
    qMy: "Smart Offline Download စနစ်က ဘယ်လိုအလုပ်လုပ်လဲ? Update တက်တိုင်း 236 MB ပြန်ဒေါင်းရမှာလား?",
    aEn: "No! You download the full offline bundle ONLY ONCE. Start writing immediately as soon as Core Editor & Fonts (~17.5 MB) finish while Dictionaries, OCR & Local AI sync quietly in the background. If your connection drops, it resumes right where it stopped (never from 0%). On future updates, Smart Delta downloads ONLY changed files (~2–3 MB), saving ~98% bandwidth!",
    aMy: "ပြန်ဒေါင်းစရာမလိုပါ! အပြည့်အစုံကို တစ်ကြိမ်သာ ဒေါင်းရန်လိုအပ်ပါသည်။ Core Editor နှင့် ဖောင့် (~17.5 MB) ပြီးသည်နှင့် ချက်ချင်းစာစရေးနိုင်ပြီး ကျန်အဘိဓာန်၊ OCR နှင့် Local AI များကို နောက်ကွယ်မှ အလိုအလျောက် ဆက်ဒေါင်းပေးပါသည်။ လိုင်းပြတ်သွားပါက အစမှပြန်မစဘဲ ကျန်နေရာမှ ဆက်ဒေါင်းပေးပြီး နောက်ပိုင်း Update များတွင် ပြောင်းလဲသောဖိုင် (~2–3 MB) ကိုသာ Smart Delta ဖြင့် ရယူပေးပါသည်။",
  },
  {
    qEn: "Does it work on iPad, Android tablets, phones, Windows laptops, and Macs?",
    qMy: "iPad, Android Tablet, ဖုန်း, Windows Laptop နှင့် Mac တွေအားလုံးမှာ သုံးလို့ရလား?",
    aEn: "Yes! NekoFolio detects your screen and OS automatically: phones get a thumb-friendly Bottom Sheet for File/Edit/Insert/View/Tools/Help menus; iPads and tablets get a 44px touch-optimized bar and overlay drawers; Windows laptops & desktops get native Ctrl+S / Ctrl+Shift+S shortcuts; and macOS users can run either the Web App or the native .dmg desktop studio.",
    aMy: "အားလုံးမှာ အပြည့်အဝ အသုံးပြုနိုင်ပါသည်။ ဖုန်းတွင် Bottom Sheet Menu၊ iPad/Tablet တွင် 44px Touch Bar၊ Windows Laptop/Desktop တွင် Ctrl+S Shortcut များအဖြစ် အလိုအလျောက် ပြောင်းလဲပေးပြီး Mac တွင် Web App ရော Native Desktop App ပါ သုံးနိုင်ပါသည်။",
  },
  {
    qEn: "Can international writers use NekoFolio purely in English?",
    qMy: "နိုင်ငံတကာမှ အင်္ဂလိပ်စာရေးသူများအတွက်ရော အဆင်ပြေပါသလား?",
    aEn: "Absolutely. Switch the UI to pure English anytime with one click. You get true MS Word-style A4/Letter/Book pagination, 28 styles, 22 cover pages, 24 table themes, Footnotes/Endnotes, BibTeX/CSL citations, KaTeX math, offline Harper WASM grammar checking, an offline English Paraphraser, and lossless .docx / HTML / Markdown / Print-to-PDF export.",
    aMy: "အလွန်အဆင်ပြေပါသည်။ UI ကို English သီးသန့် တစ်ချက်နှိပ်ပြောင်းနိုင်ပြီး MS Word စတိုင် A4/Letter/Book စာမျက်နှာစနစ်၊ Style ၂၈ မျိုး၊ Offline Harper English Grammar၊ Offline English Paraphraser၊ Citations၊ KaTeX နှင့် .docx / PDF ထုတ်ယူမှုများ အစုံအလင်ပါဝင်ပါသည်။",
  },
  {
    qEn: "Where are my documents saved? Are they uploaded to any server?",
    qMy: "ကျွန်တော်/ကျွန်မ ရေးထားတဲ့ စာဖိုင်တွေ ဘယ်မှာသိမ်းတာလဲ? Server ပေါ်ပို့လား?",
    aEn: "Nothing is ever uploaded. Every chapter, note, backup snapshot, and custom setting is stored locally in your device's IndexedDB browser storage. You can export standard .docx, .html, .md, or PDF files to your computer or phone anytime.",
    aMy: "မည်သည့် Server သို့မျှ လုံးဝမပို့ပါ။ သင်ရေးသားသော စာမူများနှင့် Backup များအားလုံးသည် သင့်စက်ထဲရှိ IndexedDB တွင်သာ သိမ်းဆည်းထားပြီး .docx, .html, .md, PDF ဖိုင်များအဖြစ် အချိန်မရွေး သိမ်းထုတ်နိုင်ပါသည်။",
  },
  {
    qEn: "How do I install NekoFolio as a standalone app on Windows, iPad, or Android?",
    qMy: "Windows, iPad, Android တွေမှာ App အစစ်လို ဘယ်လို Install လုပ်မလဲ?",
    aEn: "In Chrome or Edge on Windows/Android, click the 'Install Offline App' button (or the install icon in the address bar). On iPad/iPhone Safari, tap Share → 'Add to Home Screen'. NekoFolio launches full-screen like a native app and works offline.",
    aMy: "Windows/Android ရှိ Chrome/Edge တွင် 'Install Offline App' ခလုတ် (သို့မဟုတ် Address bar မှ Install icon) ကိုနှိပ်ပါ။ iPad/iPhone Safari တွင် Share → 'Add to Home Screen' နှိပ်ရုံဖြင့် App အစစ်လို မျက်နှာပြင်အပြည့် Offline ဖွင့်သုံးနိုင်ပါသည်။",
  },
  {
    qEn: "Is NekoFolio open source? Can I inspect or contribute to the code?",
    qMy: "Open Source ဖြစ်ပါသလား? Source Code ကို ကြည့်လို့ရလား?",
    aEn: "Yes! The full public repository is hosted on GitHub (github.com/htetofficial/nekofolio) and deployed transparently to Vercel (Myanmar No-VPN primary: inkwell-studio-ten.vercel.app), Cloudflare Pages, and GitHub Pages.",
    aMy: "ဟုတ်ကဲ့! Public Repository အဖြစ် GitHub (github.com/htetofficial/nekofolio) တွင် အပြည့်အစုံ တင်ထားပြီး Vercel (မြန်မာနိုင်ငံ VPN မလိုဘဲ တိုက်ရိုက်ဝင်နိုင်)၊ Cloudflare Pages နှင့် GitHub Pages ၃ နေရာလုံးမှ အသုံးပြုနိုင်ပါသည်။",
  },
];

const NEKO_PREVIEW_CLIPS = [
  withBase("sounds/neko/neko-greet.mp3"),
  withBase("sounds/neko/neko-happy.mp3"),
  withBase("sounds/neko/neko-sweet.mp3"),
  withBase("sounds/neko/neko-celebrate.mp3"),
];

interface AppScreenshotItem {
  id: string;
  src: string;
  width: number;
  height: number;
  tag: string;
  titleEn: string;
  titleMy: string;
  captionEn: string;
  captionMy: string;
}

const APP_SCREENSHOTS: AppScreenshotItem[] = [
  {
    id: "macos-dashboard-cozy",
    src: withBase("screenshots/01-macos-dashboard-cozy.jpg"),
    width: 1024,
    height: 602,
    tag: "🍎 macOS App · Start Dashboard",
    titleEn: "macOS Desktop Start Dashboard & 20 Instant Themes (v0.2.0-alpha)",
    titleMy: "macOS Desktop App ၏ Start Screen Dashboard နှင့် Theme ၂၀ မျိုး",
    captionEn:
      "Captured from the native macOS Desktop App (not Web App): Matcha Milk theme, 1-click palette swatches, DOCX/ODT/RTF/TXT/MD/HTML creation, Quick Access Finder folders, live word stats & 5 native SQLite dictionaries (304.8 MB).",
    captionMy:
      "macOS Desktop App (Web App မဟုတ်ပါ) မှ တိုက်ရိုက်ရိုက်ကူးထားသည် — Matcha Milk Theme၊ Theme ၂၀ မျိုး တစ်ချက်နှိပ်ပြောင်းမှု၊ DOCX/ODT/RTF/TXT/MD/HTML ဖန်တီးမှု၊ Quick Access Folders နှင့် Native SQLite အဘိဓာန် ၅ မျိုး။",
  },
  {
    id: "macos-dashboard-clean",
    src: withBase("screenshots/02-macos-dashboard-clean-ui.jpg"),
    width: 1024,
    height: 602,
    tag: "🍎 macOS App · Clean Minimal UI",
    titleEn: "Clean Minimal UI Dashboard (Distraction-Free Mode)",
    titleMy: "Clean Minimal UI ရှင်းလင်းသော Start Dashboard",
    captionEn:
      "macOS Desktop App in Clean Minimal UI mode — hides extra visual pills and swatches for a calm, focused professional workspace.",
    captionMy:
      "macOS Desktop App ၏ Clean Minimal UI ပုံစံ — အာရုံမရှုပ်အောင် ရိုးရှင်းသပ်ရပ်စွာ အသုံးပြုလိုသူများအတွက် တစ်ချက်နှိပ် ပြောင်းလဲနိုင်သည်။",
  },
  {
    id: "macos-myanmar-desk",
    src: withBase("screenshots/03-macos-myanmar-writing-desk.jpg"),
    width: 1024,
    height: 600,
    tag: "🍎 macOS App · Myanmar Desk",
    titleEn: "Myanmar Writing Desk: 14-Tab Word Ribbon, Spellcheck & Live Neko",
    titleMy: "macOS Desktop App · မြန်မာစာရေးသားမှု၊ 14-Tab Ribbon နှင့် Live Neko",
    captionEn:
      "Native macOS Desktop App editing Myanmar Unicode prose on a crisp A4 page with live Myanmar spellchecking, Floating Studio Dock (Dictate, Read, Zen, Spell), daily word goal tracker, and animated desk cat.",
    captionMy:
      "macOS Desktop App တွင် A4 စာမျက်နှာပေါ် မြန်မာစာလုံးပေါင်းစစ်၊ Floating Studio Dock (Dictate, Read, Zen, Spell)၊ နေ့စဉ်စကားလုံးရည်မှန်းချက်နှင့် ချစ်စရာ Live Neko ကြောင်လေးတို့ဖြင့် ရေးသားနေပုံ။",
  },
  {
    id: "macos-clean-editor",
    src: withBase("screenshots/04-macos-clean-editor.jpg"),
    width: 1024,
    height: 601,
    tag: "🍎 macOS App · Clean Editor",
    titleEn: "Clean Minimal Writing Canvas (Zero Margin Clutter)",
    titleMy: "macOS Desktop App · Clean Minimal စာရေးမျက်နှာပြင်",
    captionEn:
      "Native macOS Desktop App in Clean Editor mode — crisp A4 canvas, centimeter ruler, 14-Tab Word Ribbon, and zero unwanted blue margin outline.",
    captionMy:
      "macOS Desktop App ၏ Clean Minimal Editor ပုံစံ — ဘေးမျဉ်းအရှုပ်အထွေးမရှိဘဲ A4 စာရွက်အကြည်၊ ပေတံနှင့် 14-Tab Word Ribbon ဖြင့် သပ်ရပ်စွာ ရေးသားနိုင်သည်။",
  },
  {
    id: "macos-dictionary-sense",
    src: withBase("screenshots/05-macos-dictionary-sense-disambiguation.jpg"),
    width: 1024,
    height: 940,
    tag: "🍎 macOS App · 5-Lang Dictionary",
    titleEn: "Offline Dictionary with WordNet Sense-Disambiguated Synonyms",
    titleMy: "macOS Desktop App · ဘာသာ ၅ မျိုး အဘိဓာန်နှင့် Sense အလိုက် Synonyms",
    captionEn:
      "macOS Desktop native SQLite dictionary showing Ornagai EN↔MY IPA + Burmese pronunciation, highlighted usage examples, and sense-disambiguated WordNet synonyms (grouped accurately by word sense).",
    captionMy:
      "macOS Desktop App ၏ Native SQLite အဘိဓာန် — IPA အသံထွက်၊ မြန်မာအသံထွက်၊ ဥပမာစာကြောင်းများနှင့် WordNet အဓိပ္ပာယ်အလိုက် တိကျစွာခွဲခြားထားသော Synonyms (By Word Sense)။",
  },
  {
    id: "macos-selection-toolbar",
    src: withBase("screenshots/06-macos-selection-toolbar.jpg"),
    width: 1024,
    height: 832,
    tag: "🍎 macOS App · Quick Bubble Bar",
    titleEn: "Floating Selection Bar: Format, Define, Read Aloud & Rewrite",
    titleMy: "macOS Desktop App · စာသားရွေးလိုက်တာနဲ့ ပေါ်လာသော Quick Bar",
    captionEn:
      "Highlighting any word in the macOS Desktop App reveals instant Style, Bold/Italic/Underline, text colors, dictionary lookup, voice read-aloud, comment, offline paraphraser, and AI rewrite controls.",
    captionMy:
      "macOS Desktop App တွင် စာသား Select လုပ်လိုက်ရုံဖြင့် Style/Color ပြောင်းခြင်း၊ အဘိဓာန်ရှာခြင်း၊ အသံဖတ်ပြခြင်း၊ Comment မှတ်ခြင်း၊ Paraphrase နှင့် AI ပြင်ဆင်ခြင်း ချက်ချင်းလုပ်နိုင်သည်။",
  },
  {
    id: "macos-context-menu",
    src: withBase("screenshots/07-macos-context-menu.jpg"),
    width: 1024,
    height: 937,
    tag: "🍎 macOS App · Context Menu",
    titleEn: "Two-Column Word-Grade Right-Click Context Menu",
    titleMy: "macOS Desktop App · Right-Click Context Menu အစုံအလင်",
    captionEn:
      "Right-click inside the macOS Desktop editor for instant Cut/Copy/Paste Plain, Font & Paragraph dialogs, Style editing, Format Painter, Insert Footnote, Translate, Define, Synonyms, Offline Paraphrase, AI Rewrite & Text-to-Speech.",
    captionMy:
      "macOS Desktop App တွင် Right-Click နှိပ်ရုံဖြင့် Font/Paragraph/Style ပြင်ဆင်မှု၊ Format Painter၊ Footnote ထည့်ခြင်း၊ ဘာသာပြန်၊ အဘိဓာန်၊ Synonyms၊ Offline Paraphrase၊ AI နှင့် Text-to-Speech အားလုံး ချက်ချင်းသုံးနိုင်သည်။",
  },
  {
    id: "macos-perf-benchmarks",
    src: withBase("screenshots/08-macos-performance-benchmarks.jpg"),
    width: 1024,
    height: 601,
    tag: "🍎 macOS App · 500p Benchmarks",
    titleEn: "500-Page Performance Benchmarks & Live Core Web Vitals",
    titleMy: "macOS Desktop App · စာမျက်နှာ ၅၀၀ Performance Benchmark ရလဒ်များ",
    captionEn:
      "Real macOS Desktop telemetry: 629 ms startup, 26 ms warm dictionary worker, 1.00 ms p95 incremental edit across 461 pages (4,200 blocks), 189,299 words counted via Native ICU Intl.Segmenter('my') in 47 ms, INP 184 ms & CLS 0.",
    captionMy:
      "macOS Desktop App ၏ တကယ့်စမ်းသပ်ရလဒ် — 629 ms Startup၊ 26 ms Dictionary Worker၊ စာမျက်နှာ ၄၆၁ မျက်နှာတွင် 1.00 ms Incremental Edit၊ စကားလုံး ၁၈၉,၂၉၉ လုံး 47 ms အတွင်းရေတွက်နိုင်မှုနှင့် CLS 0။",
  },
  {
    id: "macos-welcome-tutorial",
    src: withBase("screenshots/09-macos-welcome-tutorial.jpg"),
    width: 1024,
    height: 722,
    tag: "🍎 macOS App · Onboarding",
    titleEn: "Bilingual Welcome Tutorial & Finder Integration Guide",
    titleMy: "macOS Desktop App · မြန်မာ + English လမ်းညွှန်နှင့် Finder ချိတ်ဆက်မှု",
    captionEn:
      "Interactive 6-step bilingual guide inside the macOS Desktop App covering multi-format document creation (wordcraft-cli), Finder Right-Click Open With → NekoFolio, and batch export.",
    captionMy:
      "macOS Desktop App အတွင်း မြန်မာ-အင်္ဂလိပ် နှစ်ဘာသာဖြင့် စာရွက်ဖန်တီးမှု၊ Finder Right-Click Open With → NekoFolio နှင့် Batch Export လမ်းညွှန် အဆင့် ၆ ဆင့်။",
  },
  {
    id: "macos-cozy-dock",
    src: withBase("screenshots/10-macos-cozy-dock-desk.jpg"),
    width: 1024,
    height: 601,
    tag: "🍎 macOS App · Cozy Desk",
    titleEn: "Cozy Writing Desk with Floating Studio Bar & Live Kitty",
    titleMy: "macOS Desktop App · Floating Studio Bar နှင့် Live Neko ကြောင်လေး",
    captionEn:
      "macOS Desktop App featuring the bottom Floating Studio Bar (Word Goal, Spell, TOC, Stickers, Cute Mode, MY/EN, Dictate, Read Aloud, Zen Focus) alongside the animated Neko companion.",
    captionMy:
      "macOS Desktop App ၏ အောက်ခြေ Floating Studio Bar (Word Goal, Spell, TOC, Stickers, Cute, Dictate, Read, Zen) နှင့် ချစ်စရာ Live ကြောင်လေး။",
  },
  {
    id: "macos-app-guide",
    src: withBase("screenshots/11-macos-app-guide-showcase.jpg"),
    width: 1024,
    height: 601,
    tag: "🍎 macOS App · Built-in Guide",
    titleEn: "In-App Interactive Guide, Mascots & Feature Comparisons",
    titleMy: "macOS Desktop App · အတွင်းပါ UI လမ်းညွှန်နှင့် Feature နှိုင်းယှဉ်ချက်",
    captionEn:
      "Explore NekoFolio's full Story, 13 core features, 20-row comparison matrix, and inclusive themes directly inside the macOS Desktop App.",
    captionMy:
      "macOS Desktop App ထဲတင် Feature ၁၃ မျိုး၊ အခြား Word Processor များနှင့် နှိုင်းယှဉ်ချက် ၂၀ ချက်နှင့် UI လမ်းညွှန်အပြည့်အစုံကို အချိန်မရွေး ဖတ်ရှုနိုင်သည်။",
  },
  {
    id: "macos-support-share",
    src: withBase("screenshots/12-macos-support-donate-share.jpg"),
    width: 957,
    height: 1024,
    tag: "🍎 macOS App · Support & Share",
    titleEn: "Transparent Voluntary Donation & 1-Click Share Panel",
    titleMy: "macOS Desktop App · အလှူခံနှင့် မျှဝေပေးရန် (Support & Share)",
    captionEn:
      "Transparent breakdown of how voluntary donations sustain free hosting, Apple Developer signing, testing hardware & Myanmar NLP — plus 1-click Share & Copy Share Post buttons.",
    captionMy:
      "NekoFolio အခမဲ့ဆက်လက်ရပ်တည်နိုင်ရန် လိုအပ်ချက်များ၊ Email မှတစ်ဆင့် အလှူငွေပံ့ပိုးမှုနှင့် Facebook/Telegram မျှဝေရန် ခလုတ်များ။",
  },
];

export function WebOfflinePortal({
  onLaunchStudio,
  launchedBefore = false,
  onReturnToStudio,
}: WebOfflinePortalProps) {
  const [lang, setLang] = useState<PortalLang>("bi");
  const [palette, setPalette] = useState<PortalPalette>("sakura");
  const [previewTab, setPreviewTab] = useState<PreviewTab>("editor");
  const [activeShotIdx, setActiveShotIdx] = useState<number>(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [galleryInView, setGalleryInView] = useState<boolean>(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [allFaqExpanded, setAllFaqExpanded] = useState(false);
  const [progress, setProgress] = useState<OfflineDownloadProgress>(() =>
    createInitialOfflineProgress()
  );
  const [enabledModules, setEnabledModules] = useState<OfflineGroupKey[]>(() =>
    getEnabledOfflineModules()
  );
  const [moduleBusyKey, setModuleBusyKey] = useState<OfflineGroupKey | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [nekoMood, setNekoMood] = useState<"idle" | "happy" | "celebrate">("idle");
  const [nekoBubble, setNekoBubble] = useState<string>(
    "Nyaa~ Smart Offline Download: Start writing as soon as Core Editor is ready — remaining features sync quietly in background! 🐾"
  );
  const [installStatus, setInstallStatus] = useState<string>("");
  const [installBusy, setInstallBusy] = useState<boolean>(false);
  const [canInstallWebApp, setCanInstallWebApp] = useState<boolean>(() =>
    typeof Navigator !== "undefined" &&
    typeof (Navigator.prototype as unknown as { install?: unknown }).install === "function"
  );
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const progressRingRef = useRef<HTMLProgressElement | null>(null);
  const faqSectionRef = useRef<HTMLElement | null>(null);
  const shotsSectionRef = useRef<HTMLElement | null>(null);
  const lightboxDialogRef = useRef<HTMLDialogElement | null>(null);
  const audioIdxRef = useRef(0);
  const lastStoredRecord = getStoredOfflineReady();

  const pick = (my: string, en: string) => {
    if (lang === "my") return my;
    if (lang === "en") return en;
    return `${en} · ${my}`;
  };

  useEffect(() => {
    const el = shotsSectionRef.current;
    if (!el || galleryInView) return;
    if (typeof IntersectionObserver !== "function") {
      setGalleryInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.15)) {
          setGalleryInView(true);
          observer.disconnect();
        }
      },
      { threshold: [0.15, 0.35] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [galleryInView]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onModulesChanged = () => setEnabledModules(getEnabledOfflineModules());
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("inkwell:offline-modules-changed", onModulesChanged);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("inkwell:offline-modules-changed", onModulesChanged);
    };
  }, []);

  useEffect(() => {
    const supportsNativeInstall =
      typeof (Navigator.prototype as unknown as { install?: unknown }).install === "function";
    const handler = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      if (!supportsNativeInstall) {
        setCanInstallWebApp(true);
      }
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    const el = progressRingRef.current;
    if (el) {
      el.style.setProperty("--value", String(Math.round(progress.percent)));
    }
  }, [progress.percent]);

  // Native <dialog closedby="any"> lightbox lifecycle + Safari 15.0-15.3 & light-dismiss fallbacks
  useEffect(() => {
    const dialog = lightboxDialogRef.current;
    if (!dialog) return;
    if (lightboxIdx !== null) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute("open", "");
          }
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open || dialog.hasAttribute("open")) {
      if (typeof dialog.close === "function") {
        try {
          dialog.close();
        } catch {
          dialog.removeAttribute("open");
        }
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [lightboxIdx]);

  useEffect(() => {
    const dialog = lightboxDialogRef.current;
    if (!dialog) return;
    const onClose = () => setLightboxIdx(null);
    dialog.addEventListener("close", onClose);

    // Safari fallback for browsers without native closedBy support (modern-web-guidance: light-dismiss-a-dialog)
    const onBackdropClick = (event: MouseEvent) => {
      if (typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype) {
        return;
      }
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        if (typeof dialog.close === "function") dialog.close();
        else {
          dialog.removeAttribute("open");
          setLightboxIdx(null);
        }
      }
    };
    dialog.addEventListener("click", onBackdropClick);
    return () => {
      dialog.removeEventListener("close", onClose);
      dialog.removeEventListener("click", onBackdropClick);
    };
  }, []);

  // Keep Expand/Collapse All button synced when individual FAQ <details> toggle
  useEffect(() => {
    const sec = faqSectionRef.current;
    if (!sec) return;
    const onToggle = () => {
      const items = Array.from(sec.querySelectorAll<HTMLDetailsElement>("details.wop-faq-item"));
      setAllFaqExpanded(items.length > 0 && items.every((d) => d.open));
    };
    sec.addEventListener("toggle", onToggle, { capture: true });
    return () => sec.removeEventListener("toggle", onToggle, { capture: true });
  }, []);

  const toggleAllFaq = () => {
    const sec = faqSectionRef.current;
    if (!sec) return;
    const expand = !allFaqExpanded;
    sec.querySelectorAll<HTMLDetailsElement>("details.wop-faq-item").forEach((d) => {
      d.open = expand;
    });
    setAllFaqExpanded(expand);
  };

  const startDownload = (forceRedownload = false, includeHeavyOnSaveData = false) => {
    void startSmartOfflineSync({
      forceRedownload,
      includeHeavyOnSaveData,
      background: false,
    });
  };

  useEffect(() => {
    const unsub = subscribeOfflineProgress((next) => {
      setProgress(next);
      if (next.updateReadyToReload) {
        setNekoMood("celebrate");
        setNekoBubble(
          "New update cached via Smart Delta! Tap Reload Now to switch to the latest version · ဗားရှင်းအသစ် ဒေါင်းပြီးပါပြီ၊ Reload နှိပ်ပြီး အသစ်ပြောင်းနိုင်ပါပြီ 🎉"
        );
      } else if (next.phase === "ready" && !next.pausedForSaveData) {
        setNekoMood("celebrate");
        setNekoBubble(
          next.reusedBytes > 0
            ? `Yay! 100% Offline Ready! Smart Delta saved ${formatBytes(next.reusedBytes)} bandwidth · အကုန်အသင့်ဖြစ်ပါပြီ 🎉🐾`
            : "Yay! 100% Offline Ready! Turn off Wi-Fi anytime and start writing · အကုန်ဒေါင်းပြီးပါပြီ၊ အင်တာနက်မလိုဘဲ သုံးလို့ရပြီနော် 🎉🐾"
        );
      } else if (next.phase === "error") {
        setNekoMood("idle");
        setNekoBubble(
          "Connection paused — tap Resume to continue right where you left off (never restarts from 0%) · အစမှပြန်မစဘဲ ကျန်နေရာမှ ဆက်ဒေါင်းပေးပါမယ် 🐱"
        );
      } else if (next.editorReady) {
        setNekoMood("happy");
        setNekoBubble(
          "Editor is READY now! Click Launch to start writing immediately while Dictionaries, OCR & AI finish in background · စာစရေးလို့ရပါပြီ၊ ကျန်တာတွေ နောက်ကွယ်မှ ဆက်ဒေါင်းပေးမယ် ✨"
        );
      } else if (next.percent >= 28) {
        setNekoBubble(
          "Saving Core Editor & 17 publication fonts first so you can write right away · အဓိက Editor နဲ့ ဖောင့် ၁၇ မျိုး အရင်သိမ်းနေတယ် 🎀"
        );
      }
    });
    startDownload(false);
    // IMPORTANT: Do NOT abort background sync on unmount so user can write while Tier 2/3 finish!
    return unsub;
  }, []);

  const isReady = progress.phase === "ready" && progress.percent >= 100;
  const isOfflineCoreReady = isReady || progress.editorReady;
  // Never lock users out of the Core Editor when online — allow instant entry while offline cache syncs quietly
  const canLaunchEditor = isOfflineCoreReady || isOnline;
  const roundedPct = Math.min(100, Math.max(0, Math.round(progress.percent)));

  const handleInstallWebApp = async () => {
    if (installBusy) return;
    setInstallBusy(true);
    try {
      const navInstall = (navigator as unknown as { install?: () => Promise<void> }).install;
      if (typeof navInstall === "function") {
        await navInstall.call(navigator);
        setInstallStatus(pick("App ကို ထည့်သွင်းပြီးပါပြီ!", "NekoFolio was installed or opened."));
        setCanInstallWebApp(false);
      } else if (deferredPromptRef.current) {
        const promptEvent = deferredPromptRef.current;
        deferredPromptRef.current = null;
        await promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        setInstallStatus(
          outcome === "accepted"
            ? pick("App အဖြစ် ထည့်သွင်းပြီးပါပြီ!", "App installed to your device.")
            : pick("ထည့်သွင်းမှုကို ပယ်ဖျက်လိုက်ပါသည်။", "Installation canceled.")
        );
        if (!deferredPromptRef.current) {
          setCanInstallWebApp(false);
        }
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      setInstallStatus(
        name === "AbortError"
          ? pick("ထည့်သွင်းမှုကို ပယ်ဖျက်လိုက်ပါသည်။", "Installation was canceled.")
          : pick("ထည့်သွင်း၍ မရနိုင်သေးပါ။", "Installation could not start.")
      );
    } finally {
      setInstallBusy(false);
    }
  };

  const handlePlayNekoPreview = () => {
    const src = NEKO_PREVIEW_CLIPS[audioIdxRef.current % NEKO_PREVIEW_CLIPS.length];
    audioIdxRef.current += 1;
    setNekoMood("celebrate");
    setNekoBubble("Nyaa~ 🐾 Offline Neko voice ready! · Offline Neko အသံလေး အသင့်ဖြစ်နေပါပြီ!");
    try {
      const audio = new Audio(src);
      audio.volume = 0.65;
      void audio.play().catch(() => undefined);
    } catch {
      // ignore autoplay block
    }
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const statusAnnouncement =
    progress.phase === "ready"
      ? "NekoFolio offline download complete: 100 percent ready to use offline."
      : progress.phase === "error"
      ? `Download paused with error: ${progress.errorMessage || "Network error"}`
      : progress.phase === "verifying"
      ? "Verifying cached offline studio files."
      : "";

  return (
    <div
      className={`wop-root wop-palette-${palette} ${motionPaused ? "wop-motion-paused" : ""}`}
      data-ready={isReady ? "true" : "false"}
    >
      <div className="wop-bg-orb wop-bg-orb-1" aria-hidden="true" />
      <div className="wop-bg-orb wop-bg-orb-2" aria-hidden="true" />
      <div className="wop-bg-orb wop-bg-orb-3" aria-hidden="true" />

      {/* Sticky Global Flagship Header */}
      <header className="wop-header">
        <div className="wop-brand">
          <img
            src={withBase("icons/icon-192.png")}
            alt="NekoFolio"
            className="wop-brand-icon"
            width={36}
            height={36}
          />
          <div>
            <div className="wop-brand-name">
              NekoFolio <span className="wop-alpha-tag">ALPHA</span>
            </div>
            <div className="wop-brand-sub">
              {lang === "my"
                ? "100% Offline မြန်မာ-အင်္ဂလိပ် စာစီစာရိုက်စနစ်"
                : lang === "en"
                ? "100% Offline Bilingual Word & Book Studio"
                : "Offline Word & Book Studio · မြန်မာ + English"}
            </div>
          </div>
        </div>

        {/* Website Section Navigation Links */}
        <nav className="wop-nav-links" aria-label="Website Sections">
          <button type="button" onClick={() => scrollTo("wop-screenshots")}>
            {lang === "my" ? "📸 ပုံများ" : "📸 Screenshots"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-audience")}>
            {lang === "my" ? "ဘယ်သူတွေအတွက်လဲ" : "For Writers"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-devices")}>
            {lang === "my" ? "စက်အားလုံး" : "All Devices"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-compare")}>
            {lang === "my" ? "နှိုင်းယှဉ်ချက်" : "Compare"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-faq")}>
            FAQ
          </button>
          <button type="button" onClick={() => scrollTo("wop-support-updates")}>
            {lang === "my" ? "💝 Support / အလှူ" : "💝 Support & .dmg"}
          </button>
        </nav>

        <div className="wop-header-controls">
          <span
            className={`wop-net-pill ${isOnline ? "online" : "offline"}`}
            title={isOnline ? "Connected to Internet" : "Running 100% Offline"}
          >
            <span className="wop-net-dot" aria-hidden="true" />
            {isOnline ? "Online" : "Offline ✓"}
          </span>

          <div className="wop-seg" role="group" aria-label="Website Language">
            {(
              [
                ["bi", "EN+မြန်မာ"],
                ["en", "🌍 EN"],
                ["my", "🇲🇲 မြန်မာ"],
              ] as const
            ).map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                className={lang === code ? "active" : ""}
                onClick={() => setLang(code)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="wop-palette-dots" role="group" aria-label="Theme Preview">
            {(
              [
                ["sakura", "🌸", "Sakura Milk"],
                ["transgirl", "🏳️‍⚧️", "Transgirl Blossom"],
                ["lesbian", "🧡", "Lesbian Sunset"],
                ["midnight", "🌙", "Midnight Aurora"],
              ] as const
            ).map(([key, icon, title]) => (
              <button
                key={key}
                type="button"
                className={`wop-dot-btn ${palette === key ? "active" : ""}`}
                onClick={() => setPalette(key)}
                title={title}
                aria-label={title}
              >
                {icon}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="wop-ghost-btn"
            onClick={() => setMotionPaused((v) => !v)}
            title={motionPaused ? "Resume ambient animations" : "Pause ambient animations"}
          >
            {motionPaused ? "▶ Play" : "⏸ Pause"}
          </button>

          <button
            type="button"
            className={`wop-mini-launch-btn ${canLaunchEditor ? "ready" : "pending"}`}
            onClick={() => {
              if (canLaunchEditor) {
                if (launchedBefore && onReturnToStudio) onReturnToStudio();
                else onLaunchStudio();
              } else {
                scrollTo("wop-download-console");
              }
            }}
          >
            {canLaunchEditor
              ? launchedBefore
                ? `✨ ${lang === "my" ? "Studio ပြန်သွားမည်" : "Back to Studio"}`
                : isReady
                ? `✨ ${lang === "my" ? "Studio ဖွင့်မည်" : "Launch Studio"}`
                : isOfflineCoreReady
                ? `✨ ${lang === "my" ? `စာစရေးမည် (${roundedPct}%)` : `Start Writing (${roundedPct}%)`}`
                : `⚡ ${lang === "my" ? "အွန်လိုင်းဖြင့် ချက်ချင်းဖွင့်မည်" : "Open Editor Now"}`
              : `⬇ Core ${progress.tier1Percent}%`}
          </button>
        </div>
      </header>

      <main className="wop-main">
        {/* TRANSPARENT ALPHA VERSION NOTICE */}
        <aside className="wop-alpha-banner" role="note" aria-label="Alpha Version Notice">
          <span className="wop-alpha-banner-pill">✨ v0.3.1 · NEKO ECOSYSTEM</span>
          <div className="wop-alpha-banner-copy">
            {lang !== "my" && (
              <p>
                <strong>Early Alpha Preview (Work in Progress):</strong> NekoFolio is actively being
                built and is not yet feature-complete — minor bugs or unfinished edges may occur.
                Please export backups of important manuscripts and share feedback on{" "}
                <a href={`${GITHUB_REPO_URL}/issues`} target="_blank" rel="noreferrer">
                  GitHub Issues
                </a>
                .
              </p>
            )}
            {lang !== "en" && (
              <p className="wop-alpha-banner-my">
                <strong>Alpha စမ်းသပ်ဗားရှင်း (တည်ဆောက်နေဆဲ):</strong> NekoFolio သည် အစောပိုင်း Alpha
                အဆင့်သာဖြစ်ပြီး အပြည့်အစုံ မပြီးပြတ်သေးပါ။ မပြည့်စုံသေးသော အပိုင်းများနှင့် Error
                အသေးစားများ ရှိနိုင်ပါသဖြင့် အရေးကြီးစာဖိုင်များကို Backup / Export ပုံမှန်သိမ်းထားပေးပါ။
              </p>
            )}
          </div>
        </aside>

        {/* HERO + LIVE OFFLINE DOWNLOAD GATE */}
        <section className="wop-hero-grid" aria-label="Hero and Offline Download">
          <div className="wop-hero-copy">
            <div className="wop-badge-row">
              <span className="wop-pill-badge wop-pill-alpha">
                ✨ {pick("NekoFolio v0.3.1 · Neko Ecosystem (App ၆ ခု)", "NekoFolio v0.3.1 · Neko Ecosystem (6 Standalone Apps)")}
              </span>
              <span className="wop-pill-badge">
                🌍 {pick("အခမဲ့ · 100% Offline PWA", "Free Forever · 100% Offline Studio")}
              </span>
              <span className="wop-pill-badge soft">
                🇲🇲 {pick("မြန်မာ VPN မလို (Vercel)", "Myanmar No-VPN Ready")}
              </span>
              <span className="wop-pill-badge soft">
                📱 Phone · iPad · Windows · Mac · Linux
              </span>
            </div>

            <h1 className="wop-hero-title">
              {lang === "my" ? (
                <>
                  တစ်ကြိမ်ဒေါင်းရုံနဲ့
                  <span className="wop-grad-text"> အင်တာနက်မလိုဘဲ အမြဲသုံးနိုင်မယ့်</span>
                  <br />
                  ကမ္ဘာ့အဆင့်မီ မြန်မာ-အင်္ဂလိပ် စာစီစာရိုက် Studio
                </>
              ) : lang === "en" ? (
                <>
                  The Cozy, <span className="wop-grad-text">100% Offline</span> Word Processor
                  <br />
                  Built for Global &amp; Myanmar Writers
                </>
              ) : (
                <>
                  The <span className="wop-grad-text">100% Offline</span> Word &amp; Book Studio
                  <span className="wop-title-sub">
                    တစ်ကြိမ်ဒေါင်းရုံနဲ့ အင်တာနက်မလိုဘဲ စက်အားလုံးမှာ သုံးနိုင်မယ့် မြန်မာ + English စာစီစာရိုက် App
                  </span>
                </>
              )}
            </h1>

            {lang !== "my" && (
              <p className="wop-hero-desc">
                Write books, academic papers, and Microsoft Word <strong>.docx</strong> documents
                directly in your browser — on <strong>Windows, Mac, iPad, Android tablets, and phones</strong> — with
                zero login, zero subscriptions, and zero cloud tracking. Download the complete offline
                package once (0% → 100%), then turn off Wi-Fi and keep writing with{" "}
                <strong>17 publication fonts</strong>, <strong>SmolLM2-135M on-device WASM AI</strong>,{" "}
                <strong>Myanmar+English OCR</strong>, Harper WASM grammar, all 5 offline dictionaries
                (957,710 entries), and 68,506-word Myanmar spellchecking.
              </p>
            )}

            {lang !== "en" && (
              <p className="wop-hero-desc wop-hero-desc-my">
                စာအုပ်ထုတ်ဝေရေးဖောင့် ၁၇ မျိုး၊ ဘာသာ ၅ မျိုး Offline အဘိဓာန် ၉၅၇,၇၁၀ လုံး၊ မြန်မာစာလုံးပေါင်းစစ်
                ၆၈,၅၀၆ လုံး၊ မြန်မာ+အင်္ဂလိပ် Offline OCR၊ Browser အတွင်း SmolLM2-135M Offline AI၊
                Harper Grammar နှင့် Neko အသံ ၁၄ မျိုးအားလုံးကို Browser Cache ထဲ တစ်ခါတည်း အပြည့်အစုံ
                သိမ်းဆည်းပေးနေပါသည်။ 100% ပြည့်သည်နှင့် အင်တာနက်ပိတ်ထားလည်း အပြည့်အဝ Offline သုံးနိုင်ပါပြီ။
              </p>
            )}

            {/* Global Trust Metrics Strip */}
            <div className="wop-trust-strip">
              <div className="wop-trust-stat">
                <strong>$0</strong>
                <span>{lang === "my" ? "အခမဲ့ · Login မလို" : "Free · Zero Login"}</span>
              </div>
              <div className="wop-trust-stat">
                <strong>957,710</strong>
                <span>{lang === "my" ? "ဘာသာ ၅ မျိုး အဘိဓာန်" : "5-Lang Offline Dicts"}</span>
              </div>
              <div className="wop-trust-stat">
                <strong>68,506</strong>
                <span>{lang === "my" ? "မြန်မာစာလုံးပေါင်းစစ်" : "MY Spell Lexicon"}</span>
              </div>
              <div className="wop-trust-stat">
                <strong>20</strong>
                <span>{lang === "my" ? "Themes · Neko ၁၄ သံ" : "Themes · 14 Neko SFX"}</span>
              </div>
            </div>

            {/* Cute Interactive Neko Mascot Banner */}
            <div className={`wop-neko-card mood-${nekoMood}`}>
              <button
                type="button"
                className="wop-neko-avatar-btn"
                onClick={handlePlayNekoPreview}
                title="Pet Neko & preview offline voice!"
                aria-label="Pet NekoFolio Companion companion"
              >
                <svg viewBox="0 0 96 96" className="wop-neko-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="wopCatFur" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fff8fb" />
                      <stop offset="100%" stopColor="#ffe1ef" />
                    </linearGradient>
                  </defs>
                  <path d="M22 44 L18 16 L41 29 Z" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M74 44 L78 16 L55 29 Z" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M24 38 L22 22 L36 30 Z" fill="#f9a8d4" />
                  <path d="M72 38 L74 22 L60 30 Z" fill="#f9a8d4" />
                  <ellipse cx="48" cy="54" rx="31" ry="27" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" />
                  <path d="M58 26 L69 20 L66 32 Z M58 26 L48 21 L52 32 Z" fill="#ec4899" />
                  <circle cx="58" cy="27" r="3.5" fill="#fdf2f8" stroke="#ec4899" strokeWidth="1.5" />
                  {nekoMood === "celebrate" ? (
                    <>
                      <path d="M32 51 Q37 45 42 51" fill="none" stroke="#3b1d36" strokeWidth="3" strokeLinecap="round" />
                      <path d="M54 51 Q59 45 64 51" fill="none" stroke="#3b1d36" strokeWidth="3" strokeLinecap="round" />
                    </>
                  ) : (
                    <>
                      <circle cx="37" cy="51" r="4.3" fill="#3b1d36" />
                      <circle cx="59" cy="51" r="4.3" fill="#3b1d36" />
                      <circle cx="38.5" cy="49.5" r="1.5" fill="#ffffff" />
                      <circle cx="60.5" cy="49.5" r="1.5" fill="#ffffff" />
                    </>
                  )}
                  <ellipse cx="28" cy="58" rx="5" ry="2.8" fill="#f472b6" opacity="0.55" />
                  <ellipse cx="68" cy="58" rx="5" ry="2.8" fill="#f472b6" opacity="0.55" />
                  <polygon points="48,55 45.5,58 50.5,58" fill="#ec4899" />
                  <path d="M43 61 Q48 65 53 61" fill="none" stroke="#3b1d36" strokeWidth="2" strokeLinecap="round" />
                  {isReady && (
                    <>
                      <text x="8" y="24" fontSize="13">✨</text>
                      <text x="76" y="24" fontSize="13">🎀</text>
                    </>
                  )}
                </svg>
              </button>
              <div className="wop-neko-bubble-body">
                <div className="wop-neko-title">
                  <span>🐱 NekoFolio Companion Companion</span>
                  <button
                    type="button"
                    className="wop-neko-voice-btn"
                    onClick={handlePlayNekoPreview}
                  >
                    🔊 Nyaa~
                  </button>
                </div>
                <p className="wop-neko-speech">{nekoBubble}</p>
              </div>
            </div>

            {/* External Action Links */}
            <div className="wop-secondary-actions">
              <a href={GITHUB_RELEASE_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                🍎 {pick("macOS Desktop", "macOS Desktop App")}
              </a>
              <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                ⭐ {pick("GitHub Open Source", "GitHub Open Source")}
              </a>
              <button
                type="button"
                className="wop-link-pill"
                onClick={() => scrollTo("wop-support-updates")}
              >
                💝 {pick("Support / ငွေအလှူခံ", "Support & Donate")}
              </button>
              <button
                type="button"
                className="wop-link-pill install-pill"
                hidden={!canInstallWebApp}
                aria-disabled={installBusy ? "true" : undefined}
                onClick={handleInstallWebApp}
              >
                📲 {pick("App အဖြစ် ထည့်သွင်းမည်", "Install Offline App")}
              </button>
            </div>
            {installStatus && (
              <p className="wop-install-status" role="status" aria-live="polite">
                {installStatus}
              </p>
            )}
          </div>

          {/* RIGHT: LIVE 0% -> 100% OFFLINE DOWNLOAD CONSOLE CARD */}
          <div
            id="wop-download-console"
            className={`wop-download-card ${isReady ? "is-ready" : ""}`}
          >
            <div className="wop-dl-card-head">
              <div>
                <span className={`wop-phase-chip phase-${progress.phase}`}>
                  {progress.phase === "ready"
                    ? "✓ 100% OFFLINE READY"
                    : progress.phase === "verifying"
                    ? "🔍 VERIFYING CACHE"
                    : progress.phase === "error"
                    ? "⚠ PAUSED / RETRY"
                    : "⬇ DOWNLOADING OFFLINE STUDIO"}
                </span>
                <h2 className="wop-dl-title">
                  {isReady
                    ? pick("အားလုံးဒေါင်းပြီးပါပြီ!", "100% Cached Offline!")
                    : pick("Offline ဖိုင်များ ဒေါင်းနေပါသည်", "Preparing Offline Web Studio")}
                </h2>
              </div>

              <div className="wop-ring-wrap">
                <progress
                  ref={progressRingRef}
                  className="wop-progress-ring"
                  value={roundedPct}
                  max={100}
                  aria-label="Offline bundle download percentage"
                  aria-valuetext={`${roundedPct}% downloaded (${formatBytes(progress.downloadedBytes)} of ${formatBytes(progress.totalBytes)})`}
                />
                <div className="wop-ring-center" aria-hidden="true">
                  <span className="wop-ring-pct">{roundedPct}%</span>
                  <span className="wop-ring-sub">{isReady ? "OFFLINE ✓" : "CACHING"}</span>
                </div>
              </div>
            </div>

            <div className="wop-bar-block">
              <div className="wop-bar-meta">
                <label htmlFor="wop-linear-progress" className="wop-bar-label">
                  {progress.currentFileLabel}
                </label>
                <span className="wop-bar-stats">
                  {progress.totalBytes > 0
                    ? `${formatBytes(progress.downloadedBytes)} / ${formatBytes(progress.totalBytes)}`
                    : "Checking..."}
                  {progress.phase === "downloading" && progress.speedBytesPerSec > 0
                    ? ` · ${formatBytes(progress.speedBytesPerSec)}/s`
                    : ""}
                </span>
              </div>
              <progress
                id="wop-linear-progress"
                className="wop-progress-bar"
                value={progress.phase === "checking" ? undefined : progress.percent}
                max={100}
                aria-valuetext={`${progress.percent.toFixed(1)}%`}
              />
              <div className="wop-bar-foot">
                <span>
                  {progress.completedFiles} / {Math.max(1, progress.totalFiles)}{" "}
                  {lang === "my" ? "ဖိုင်များ သိမ်းဆည်းပြီး" : "offline assets cached"}
                  {progress.reusedBytes > 0
                    ? ` · ⚡ ${formatBytes(progress.reusedBytes)} ${
                        lang === "my" ? "Bandwidth ချွေတာပြီး" : "reused (Delta)"
                      }`
                    : ""}
                </span>
                <span>{progress.version ? `v${progress.version}` : "Smart Offline v2"}</span>
              </div>
              <div
                style={{
                  marginTop: 8,
                  padding: "7px 10px",
                  borderRadius: 10,
                  background: "rgba(113, 98, 217, 0.08)",
                  border: "1px solid rgba(113, 98, 217, 0.2)",
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  color: "inherit",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 6,
                }}
              >
                <span>
                  {progress.isDeltaUpdate
                    ? lang === "my"
                      ? `⚡ Smart Delta Update · ပြောင်းလဲသောဖိုင် ${formatBytes(progress.deltaBytesTotal)} သာ ဒေါင်းနေသည်`
                      : `⚡ Smart Delta Update · Downloading only ${formatBytes(progress.deltaBytesTotal)} changed files`
                    : lang === "my"
                    ? "♻️ Smart Download · တစ်ကြိမ်သာ အပြည့်ဒေါင်းပြီး ပြတ်တောက်ပါက အစမှပြန်မစဘဲ ဆက်ဒေါင်းပေးသည်"
                    : "♻️ Smart Download · Downloads once, delta-only on updates & resumable if interrupted"}
                </span>
                {progress.editorReady && !isReady && (
                  <strong style={{ color: "#299C79" }}>
                    ✓ {lang === "my" ? "Editor အသင့်ဖြစ်ပါပြီ!" : "Editor Ready Now!"}
                  </strong>
                )}
              </div>
            </div>

            {progress.updateReadyToReload && (
              <div
                className="wop-error-banner"
                role="status"
                style={{
                  background: "rgba(41, 156, 121, 0.12)",
                  borderColor: "rgba(41, 156, 121, 0.35)",
                }}
              >
                <div>
                  <strong>
                    ✨{" "}
                    {pick(
                      "NekoFolio ဗားရှင်းအသစ် ဒေါင်းပြီးပါပြီ!",
                      "New NekoFolio Update Ready!"
                    )}
                  </strong>
                  <p>
                    {lang === "my"
                      ? `ပြောင်းလဲသောဖိုင် ${formatBytes(progress.deltaBytesTotal)} သာ ဒေါင်းယူခဲ့သည်။ ဗားရှင်းအသစ်သို့ ပြောင်းရန် Reload နှိပ်ပါ။`
                      : `Downloaded only ${formatBytes(progress.deltaBytesTotal)} delta update (saved ${formatBytes(progress.reusedBytes)}). Reload to activate!`}
                  </p>
                </div>
                <button
                  type="button"
                  className="wop-retry-btn"
                  onClick={() => applyPendingAppUpdate()}
                >
                  🔄 {lang === "my" ? "အသစ်ပြောင်းမည်" : "Reload Now"}
                </button>
              </div>
            )}

            {progress.pausedForSaveData && (
              <div
                className="wop-error-banner"
                role="status"
                style={{
                  background: "rgba(113, 98, 217, 0.09)",
                  borderColor: "rgba(113, 98, 217, 0.28)",
                }}
              >
                <div>
                  <strong>
                    {progress.pausedReason === "memory-quota" ? "🛡️ " : "📶 "}
                    {progress.pausedReason === "memory-quota"
                      ? pick(
                          "စက်၏ Memory/Storage လုံခြုံစေရန် Heavy OCR/AI ကို ရွေးချယ်ဒေါင်းနိုင်ရန် ခဏရပ်ထားပါသည်",
                          "Heavy OCR & Local AI paused for Device Memory & Storage Safety"
                        )
                      : pick(
                          "Data Saver ဖွင့်ထား၍ Heavy OCR/AI ခဏရပ်ထားပါသည်",
                          "Heavy OCR & Local AI paused (Data Saver ON)"
                        )}
                  </strong>
                  <p>
                    {lang === "my"
                      ? "Core Editor၊ ဖောင့် ၁၇ မျိုးနှင့် ဘာသာ ၅ မျိုး အဘိဓာန်များ Offline အသင့်ဖြစ်ပါပြီ။ OCR နှင့် Local AI (~156 MB) ကို ဒေါင်းလိုပါက နှိပ်ပါ။"
                      : "Core Editor, 17 fonts & all 5 dictionaries are ready offline now. Tap below if you also want Offline OCR & Local AI (~156 MB)."}
                  </p>
                </div>
                <button
                  type="button"
                  className="wop-retry-btn"
                  onClick={() => startDownload(false, true)}
                >
                  ⬇ {lang === "my" ? "AI/OCR ဒေါင်းမည်" : "Download OCR & AI"}
                </button>
              </div>
            )}

            <div className="wop-sr-only" role="status" aria-live="polite">
              {statusAnnouncement}
            </div>

            {/* Modular On-Demand Architecture Header */}
            <div className="wop-modular-bar">
              <span>
                🧩{" "}
                {lang === "my"
                  ? "Modular Offline Architecture — Core Editor (~17 MB) ကိုသာ အရင်ဒေါင်းပြီး Dictionaries, OCR & Local AI ကို လိုအပ်မှ ရွေးချယ်ထည့်/ဖျက်နိုင်ပါသည်။"
                  : "Modular Offline Architecture — Core Editor & Fonts (~17 MB) download first; install or remove Dictionaries, NLP, OCR & Local AI on demand."}
              </span>
              <button
                type="button"
                className="wop-mod-all-btn"
                onClick={() => {
                  void downloadAllOfflineModules().then(() =>
                    setEnabledModules(getEnabledOfflineModules())
                  );
                }}
              >
                ⬇ {lang === "my" ? "အားလုံးထည့်မည်" : "Install All Packs"}
              </button>
            </div>

            <ul className="wop-pack-list" aria-label="Offline package components">
              {GROUP_META.map((item) => {
                const g = progress.groups[item.key];
                const isReq = REQUIRED_OFFLINE_MODULES.includes(item.key);
                const isEnabled = isReq || enabledModules.includes(item.key);
                const gPct = g?.percent ?? (isReq && isReady ? 100 : 0);
                const gStatus = g?.status ?? (isReq && isReady ? "done" : "queued");
                const isDone = gStatus === "done" || gPct >= 100;
                const isBusy = moduleBusyKey === item.key || gStatus === "downloading";
                return (
                  <li key={item.key} className={`wop-pack-row status-${gStatus}`}>
                    <span className="wop-pack-ico" aria-hidden="true">
                      {item.icon}
                    </span>
                    <div className="wop-pack-info">
                      <div className="wop-pack-top">
                        <strong>
                          {lang === "my" ? item.my : item.en}{" "}
                          <span className={`wop-mod-pill ${isReq ? "req" : isDone ? "done" : "opt"}`}>
                            {isReq
                              ? "Core"
                              : isDone
                              ? "Installed"
                              : isEnabled
                              ? `${gPct}%`
                              : "Optional"}
                          </span>
                        </strong>
                        <span className="wop-pack-size">
                          {g && g.totalBytes > 0 ? formatBytes(g.totalBytes) : "—"}
                          {!isReq && (
                            <>
                              {" "}
                              {isDone || isEnabled ? (
                                <button
                                  type="button"
                                  className="wop-mod-action remove"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setModuleBusyKey(item.key);
                                    void removeOfflineModuleGroup(item.key).finally(() => {
                                      setEnabledModules(getEnabledOfflineModules());
                                      setModuleBusyKey(null);
                                    });
                                  }}
                                  title="Remove optional module from cache to free device storage"
                                >
                                  🗑 Remove
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="wop-mod-action install"
                                  disabled={isBusy || !isOnline}
                                  onClick={() => {
                                    setModuleBusyKey(item.key);
                                    void downloadOfflineModuleGroup(item.key).finally(() => {
                                      setEnabledModules(getEnabledOfflineModules());
                                      setModuleBusyKey(null);
                                    });
                                  }}
                                  title="Download this module for offline use"
                                >
                                  ⬇ {isBusy ? "Installing…" : "Install"}
                                </button>
                              )}
                            </>
                          )}
                        </span>
                      </div>
                      <p className="wop-pack-desc">
                        {lang === "my" ? item.descMy : item.descEn}
                      </p>
                      <div className="wop-pack-mini-track" aria-hidden="true">
                        <div
                          className="wop-pack-mini-fill"
                          style={{ transform: `scaleX(${Math.min(1, gPct / 100)})` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {progress.phase === "error" && (
              <div className="wop-error-banner" role="alert">
                <div>
                  <strong>{pick("ဒေါင်းလုဒ် ရပ်တန့်သွားပါသည်", "Download Interrupted")}</strong>
                  <p>{progress.errorMessage}</p>
                </div>
                <button type="button" className="wop-retry-btn" onClick={() => startDownload(false)}>
                  🔄 {lang === "my" ? "ပြန်ဒေါင်းမည်" : "Resume"}
                </button>
              </div>
            )}

            <div className="wop-launch-gate">
              <button
                type="button"
                className={`wop-launch-btn ${canLaunchEditor ? "unlocked" : "locked"}`}
                disabled={!canLaunchEditor}
                onClick={() => {
                  if (canLaunchEditor) onLaunchStudio();
                }}
              >
                {isReady ? (
                  <>
                    <span aria-hidden="true">✨</span>
                    {lang === "my"
                      ? "NekoFolio ကို ဖွင့်မည် (100% Offline Ready)"
                      : lang === "en"
                      ? "Launch NekoFolio (100% Offline Ready)"
                      : "Launch NekoFolio · စတင်အသုံးပြုမည် (100% Offline ✓)"}
                  </>
                ) : isOfflineCoreReady ? (
                  <>
                    <span aria-hidden="true">✍️</span>
                    {lang === "my"
                      ? `စာစရေးမည် — Editor အသင့်ဖြစ်ပါပြီ! (ကျန်ဖိုင်များ နောက်ကွယ်မှ ဆက်ဒေါင်းမည် · ${roundedPct}%)`
                      : lang === "en"
                      ? `Start Writing Now — Editor Ready! (Remaining packs syncing · ${roundedPct}%)`
                      : `Start Writing Now · စာစရေးမည်! (Background Sync ${roundedPct}%)`}
                  </>
                ) : isOnline ? (
                  <>
                    <span aria-hidden="true">⚡</span>
                    {lang === "my"
                      ? `အခုချက်ချင်း Editor ဖွင့်မည် (Online) · Offline Cache ${progress.tier1Percent}%`
                      : lang === "en"
                      ? `Open Core Editor Now (Online) · Offline Cache ${progress.tier1Percent}%`
                      : `Open Core Editor Now · ချက်ချင်းစာစရေးမည် (Cache ${progress.tier1Percent}%)`}
                  </>
                ) : (
                  <>
                    <span aria-hidden="true">📶</span>
                    {lang === "my"
                      ? `Offline ဖြစ်နေပါသည် — Core Cache မပြည့်သေးပါ (${progress.tier1Percent}%)`
                      : `Offline — Core Cache Incomplete (${progress.tier1Percent}%)`}
                  </>
                )}
              </button>

              <div className="wop-gate-footnote">
                {isReady ? (
                  <>
                    <span>
                      ✅{" "}
                      {lang === "my"
                        ? "အခု Wi-Fi / Mobile Data ပိတ်လိုက်လည်း 100% Offline သုံးနိုင်ပါပြီ။ နောက်ပိုင်း Update တွင် ပြောင်းလဲသောဖိုင်များသာ ရယူပေးမည်။"
                        : "Turn off Wi-Fi anytime — 100% offline. Future updates only download changed delta files."}
                    </span>
                    <button
                      type="button"
                      className="wop-redownload-link"
                      onClick={() => startDownload(false)}
                      disabled={!isOnline}
                    >
                      🔄 {lang === "my" ? "Smart Update စစ်မည်" : "Check Smart Update"}
                    </button>
                  </>
                ) : isOfflineCoreReady ? (
                  <span>
                    ⚡{" "}
                    {lang === "my"
                      ? "Core Editor နှင့် ဖောင့် ၁၇ မျိုး အသင့်ဖြစ်ပါပြီ! စာစရေးနေစဉ် အဘိဓာန်နှင့် အခြားဖိုင်များကို နောက်ကွယ်မှ ဆက်ဒေါင်းပေးပါမည်။"
                      : "Core Editor & 17 fonts are cached! Start writing immediately while remaining packs sync quietly in the background."}
                  </span>
                ) : isOnline ? (
                  <span>
                    💡{" "}
                    {lang === "my"
                      ? "အင်တာနက်ချိတ်ထားသဖြင့် မစောင့်ဘဲ ချက်ချင်း Editor ဝင်ရေးနိုင်ပါသည်။ Offline ဖိုင်များကို နောက်ကွယ်မှ အလိုအလျောက် ဆက်သိမ်းပေးပါမည်။"
                      : "You are online — enter the Core Editor immediately without waiting. Offline packs continue caching safely in the background."}
                    {lastStoredRecord ? " (Smart Delta active)" : ""}
                  </span>
                ) : (
                  <span>
                    📶{" "}
                    {lang === "my"
                      ? "ပထမဆုံးအကြိမ် Core Cache သိမ်းရန် အင်တာနက် ခဏချိတ်ဆက်ပေးပါ။"
                      : "Reconnect briefly once to finish caching the offline Core Studio."}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* REAL APP SCREENSHOTS GALLERY (RIGHT AT WEBSITE ENTRY) */}
        <section
          ref={shotsSectionRef}
          className="wop-section wop-shots-section"
          id="wop-screenshots"
          aria-labelledby="wop-shots-heading"
        >
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">🍎 MACOS DESKTOP APP SCREENSHOTS (v0.2.0-alpha) · NOT WEB APP</span>
            <h2 id="wop-shots-heading">
              {pick(
                "🍎 macOS Desktop App မျက်နှာပြင်ပုံများ (Web App မဟုတ်ပါ)",
                "🍎 macOS Desktop App Screenshots (Not Web App)"
              )}
            </h2>
            <p className="wop-sec-lead">
              {lang === "my"
                ? "ဤပုံ ၁၂ ပုံသည် macOS Desktop App (v0.2.0-alpha) မှ တိုက်ရိုက်ရိုက်ကူးထားသော ပုံများဖြစ်ပါသည် (Web App ပုံများမဟုတ်ပါ)။ ကြည်ကြည်လင်လင် ချဲ့ကြည့်ရန် ပုံပေါ်နှိပ်နိုင်ပါသည်။"
                : "All 12 crisp screenshots below are captured directly from the native macOS Desktop App (v0.2.0-alpha) — not the Web App. Click any screenshot to inspect fullscreen."}
            </p>
          </div>

          {(() => {
            const shot = APP_SCREENSHOTS[activeShotIdx] ?? APP_SCREENSHOTS[0];
            return (
              <div className="wop-shots-stage-card">
                <div className="wop-shots-stage-media">
                  <button
                    type="button"
                    className="wop-shot-nav prev"
                    onClick={() =>
                      setActiveShotIdx(
                        (i) => (i - 1 + APP_SCREENSHOTS.length) % APP_SCREENSHOTS.length
                      )
                    }
                    aria-label="Previous screenshot"
                  >
                    ‹
                  </button>

                  <button
                    type="button"
                    className="wop-shot-zoom-trigger"
                    onClick={() => {
                      setGalleryInView(true);
                      setLightboxIdx(activeShotIdx);
                    }}
                    aria-label={`Open ${shot.titleEn} fullscreen`}
                  >
                    {galleryInView ? (
                      <img
                        src={shot.src}
                        alt={shot.titleEn}
                        width={shot.width}
                        height={shot.height}
                        decoding="async"
                        fetchPriority="low"
                        className="wop-shot-main-img"
                      />
                    ) : (
                      <div
                        className="wop-shot-main-img"
                        style={{
                          aspectRatio: `${shot.width} / ${shot.height}`,
                          display: "grid",
                          placeItems: "center",
                          background: "rgba(113, 98, 217, 0.06)",
                          color: "var(--wop-ink-soft)",
                          fontSize: 13,
                        }}
                      >
                        Scroll or tap to view {shot.titleEn}
                      </div>
                    )}
                    <span className="wop-shot-zoom-badge">🔍 Fullscreen</span>
                  </button>

                  <button
                    type="button"
                    className="wop-shot-nav next"
                    onClick={() =>
                      setActiveShotIdx((i) => (i + 1) % APP_SCREENSHOTS.length)
                    }
                    aria-label="Next screenshot"
                  >
                    ›
                  </button>
                </div>

                <div className="wop-shots-stage-caption">
                  <div className="wop-shots-cap-head">
                    <span className="wop-shot-tag">
                      {activeShotIdx + 1} / {APP_SCREENSHOTS.length} · {shot.tag}
                    </span>
                    <h3>{lang === "my" ? shot.titleMy : shot.titleEn}</h3>
                    {lang === "bi" && <div className="wop-feature-sub">{shot.titleMy}</div>}
                  </div>
                  <p>{lang === "my" ? shot.captionMy : shot.captionEn}</p>
                </div>

                {/* 12-Screenshot Selector Strip (zero-bandwidth pills so 12 full-res JPEGs never saturate Safari/iPad startup) */}
                <div className="wop-shots-strip" role="tablist" aria-label="Select screenshot">
                  {APP_SCREENSHOTS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={activeShotIdx === idx}
                      className={`wop-shot-thumb ${activeShotIdx === idx ? "active" : ""}`}
                      onClick={() => {
                        setGalleryInView(true);
                        setActiveShotIdx(idx);
                      }}
                    >
                      <div
                        aria-hidden="true"
                        style={{
                          width: "100%",
                          padding: "8px 6px",
                          borderRadius: 6,
                          background:
                            activeShotIdx === idx
                              ? "linear-gradient(135deg, rgba(113, 98, 217, 0.2), rgba(217, 70, 143, 0.16))"
                              : "rgba(113, 98, 217, 0.07)",
                          color: "var(--wop-ink)",
                          fontWeight: 800,
                          fontSize: 12,
                          textAlign: "center",
                        }}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </div>
                      <span>{item.tag}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </section>

        {/* INTERACTIVE MINIATURE STUDIO SHOWCASE */}
        <section className="wop-section" id="wop-preview" aria-labelledby="wop-preview-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">INTERACTIVE WORKSPACE PREVIEW</span>
            <h2 id="wop-preview-heading">
              {pick("Studio အတွင်းပိုင်း ဘယ်လိုပုံစံရှိသလဲ?", "Peek Inside NekoFolio")}
            </h2>
            <p className="wop-sec-lead">
              {lang === "my"
                ? "အောက်ပါ Tab များကို နှိပ်၍ Word Canvas၊ 111k အဘိဓာန်၊ Grammar AI နှင့် Theme ၂၀ မျိုးကို ကြိုတင်ကြည့်ရှုနိုင်ပါသည်။"
                : "Click through the live workspace tabs below to preview paginated editing, offline dictionaries, grammar proofing, and inclusive themes."}
            </p>
          </div>

          <div className="wop-preview-tabs" role="tablist" aria-label="Studio Preview Modes">
            {(
              [
                ["editor", "📝", "Paginated Word & Book Canvas", "Word & စာအုပ် Canvas"],
                ["dictionary", "📖", "111k Offline Dictionary", "111k Offline အဘိဓာန်"],
                ["grammar", "🛡️", "Harper Grammar & Paraphraser", "Grammar & Paraphraser"],
                ["themes", "🌈", "20 Cozy & Pride Themes", "Theme ၂၀ မျိုး"],
              ] as const
            ).map(([id, ico, en, my]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={previewTab === id}
                className={`wop-preview-tab ${previewTab === id ? "active" : ""}`}
                onClick={() => setPreviewTab(id)}
              >
                <span>{ico}</span>
                <span>{lang === "my" ? my : en}</span>
              </button>
            ))}
          </div>

          <div className="wop-mockup-frame">
            <div className="wop-mockup-chrome">
              <div className="wop-mockup-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="wop-mockup-menubar">
                <span>File</span>
                <span>Edit</span>
                <span>Insert</span>
                <span>View</span>
                <span>Tools</span>
                <span>Help</span>
              </div>
              <div className="wop-mockup-pill">✓ 100% Offline · Auto-Saved</div>
            </div>

            {previewTab === "editor" && (
              <div className="wop-mockup-body editor-grid">
                <div className="wop-mock-sidebar">
                  <div className="wop-mock-label">MANUSCRIPT</div>
                  <div className="wop-mock-doc active">📄 Chapter 1: Dawn</div>
                  <div className="wop-mock-doc">📄 အခန်း (၂) မြန်မာစာ</div>
                  <div className="wop-mock-doc">📑 Citations (APA 7)</div>
                  <div className="wop-mock-doc">🐱 Research Notes</div>
                </div>
                <div className="wop-mock-paper">
                  <div className="wop-mock-hf">
                    <span>NekoFolio Manuscript</span>
                    <span>Page 1 · စာမျက်နှာ ၁</span>
                  </div>
                  <h3>Chapter 1: Stories Without Borders</h3>
                  <p className="wop-mock-my">
                    <strong>မြန်မာနှင့် အင်္ဂလိပ်</strong> စာသားနှစ်မျိုးလုံးကို Pyidaungsu + Charter
                    ဖောင့်စနစ်ဖြင့် ညီညာလှပစွာ တစ်ပြိုင်နက် စီစဉ်ရေးသားနိုင်သည်။
                  </p>
                  <p>
                    Write offline on a flight, polish prose with <span className="wop-u-blue">Harper WASM</span>,
                    attach footnotes<sup>1</sup>, and publish straight to Microsoft Word{" "}
                    <strong>.docx</strong> or print-ready PDF.
                  </p>
                  <div className="wop-mock-fn">
                    ¹ Built-in Footnotes &amp; Endnotes Studio supports Arabic, Roman &amp; Burmese numerals (၁, ၂, ၃).
                  </div>
                </div>
              </div>
            )}

            {previewTab === "dictionary" && (
              <div className="wop-mockup-body single-card">
                <div className="wop-mock-dict-search">🔍 democracy — 111,232 Offline EN↔MY Entries</div>
                <div className="wop-mock-dict-card">
                  <div className="wop-mock-dict-head">
                    <strong>democracy</strong>
                    <span className="wop-mock-pos">noun</span>
                    <span className="wop-mock-ipa">/dɪˈmɒkrəsi/ [ဒိမောကရာဆီ]</span>
                  </div>
                  <p className="wop-mock-my">
                    ဒီမိုကရေစီ၊ ပြည်သူ့အုပ်ချုပ်ရေးစနစ်။ ပြည်သူများက ရွေးကောက်တင်မြှောက်သော အုပ်ချုပ်ရေးစနစ်။
                  </p>
                  <div className="wop-mock-ex">
                    Ex: “Freedom of expression is a cornerstone of democracy.”
                  </div>
                </div>
              </div>
            )}

            {previewTab === "grammar" && (
              <div className="wop-mockup-body single-card">
                <div className="wop-mock-grammar-row">
                  <span className="wop-tag-red">Spell</span>
                  <span>
                    “<strong>recieve</strong>” → <strong>receive</strong> · Myanmar 68,506-word SymSpell + Zawgyi Auto-Fix
                  </span>
                </div>
                <div className="wop-mock-grammar-row">
                  <span className="wop-tag-blue">Harper WASM</span>
                  <span>“an unique” → <strong>a unique</strong> (Instant local WebAssembly grammar check)</span>
                </div>
                <div className="wop-mock-grammar-row">
                  <span className="wop-tag-purple">Paraphraser</span>
                  <span>Academic · Fluent · Concise · Creative rewrites running 100% offline in browser</span>
                </div>
              </div>
            )}

            {previewTab === "themes" && (
              <div className="wop-mockup-body themes-grid">
                {(
                  [
                    ["sakura", "🌸 Sakura Milk", "linear-gradient(135deg,#fff0f6,#fbcfe8)"],
                    ["transgirl", "🏳️‍⚧️🎀 Transgirl Blossom", "linear-gradient(135deg,#bae6fd,#fbcfe8,#ffffff)"],
                    ["lesbian", "🧡🩷 Lesbian Sunset", "linear-gradient(135deg,#fdba74,#f9a8d4,#f472b6)"],
                    ["midnight", "🌌 Midnight Aurora", "linear-gradient(135deg,#1e1b4b,#312e81,#0f172a)"],
                  ] as const
                ).map(([key, lbl, grad]) => (
                  <button
                    key={key}
                    type="button"
                    className={`wop-mock-theme-tile ${palette === key ? "active" : ""}`}
                    onClick={() => setPalette(key)}
                  >
                    <span className="wop-mock-swatch" style={{ background: grad }} />
                    <strong>{lbl}</strong>
                    <small>{lang === "my" ? "နှိပ်ပြီး စမ်းကြည့်ပါ" : "Click to preview live"}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* BUILT FOR GLOBAL WRITERS & MYANMAR CREATORS */}
        <section className="wop-section" id="wop-audience" aria-labelledby="wop-audience-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">MADE FOR THE WORLD · CRAFTED IN MYANMAR</span>
            <h2 id="wop-audience-heading">
              {pick("နိုင်ငံတကာနှင့် မြန်မာစာရေးသူတိုင်းအတွက်", "Built for Global Writers & Myanmar Creators")}
            </h2>
          </div>

          <div className="wop-features-grid">
            {AUDIENCE_CARDS.map((card) => (
              <article key={card.titleEn} className="wop-feature-card">
                <div className="wop-feature-top-row">
                  <span className="wop-feature-emoji" aria-hidden="true">
                    {card.emoji}
                  </span>
                  <span className="wop-feature-kicker">{card.badge}</span>
                </div>
                <h3>{lang === "my" ? card.titleMy : card.titleEn}</h3>
                {lang === "bi" && <div className="wop-feature-sub">{card.titleMy}</div>}
                <p>{lang === "my" ? card.bodyMy : card.bodyEn}</p>
              </article>
            ))}
          </div>
        </section>

        {/* EVERY DEVICE, EVERY OS */}
        <section className="wop-section" id="wop-devices" aria-labelledby="wop-devices-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">ADAPTIVE ACROSS EVERY SCREEN</span>
            <h2 id="wop-devices-heading">
              {pick("iPad, Tablet, ဖုန်း, Windows Laptop & Desktop အားလုံးအတွက်", "Native Comfort on Phone, iPad, Tablet, Windows & Mac")}
            </h2>
            <p className="wop-sec-lead">
              {lang === "my"
                ? "File, Edit, Insert, View, Tools, Help Menu Bar နှင့် Editor Layout သည် သင်သုံးနေသော စက်အမျိုးအစားအလိုက် အလိုအလျောက် အဆင်ပြေဆုံးပုံစံသို့ ပြောင်းလဲပေးပါသည်။"
                : "From thumb-friendly mobile Bottom Sheet menus to 44px iPad touch bars and Windows Ctrl+S desktop ribbons, NekoFolio reshapes itself cleanly for every device."}
            </p>
          </div>

          <div className="wop-devices-grid">
            {DEVICE_CARDS.map((dev) => (
              <article key={dev.nameEn} className="wop-device-card">
                <div className="wop-device-head">
                  <span className="wop-device-ico" aria-hidden="true">
                    {dev.icon}
                  </span>
                  <span className="wop-device-tag">{dev.tag}</span>
                </div>
                <h3>{lang === "my" ? dev.nameMy : dev.nameEn}</h3>
                {lang === "bi" && <div className="wop-feature-sub">{dev.nameMy}</div>}
                <p>{lang === "my" ? dev.descMy : dev.descEn}</p>
              </article>
            ))}
          </div>
        </section>

        {/* COMPARISON TABLE */}
        <section className="wop-section" id="wop-compare" aria-labelledby="wop-compare-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">HONEST SIDE-BY-SIDE COMPARISON</span>
            <h2 id="wop-compare-heading">
              {pick("အခြား Word Processor များနှင့် နှိုင်းယှဉ်ချက်", "How NekoFolio Compares Worldwide")}
            </h2>
          </div>

          <div className="wop-table-wrap">
            <table className="wop-table">
              <thead>
                <tr>
                  <th>{lang === "my" ? "လုပ်ဆောင်ချက်" : "Capability"}</th>
                  <th className="wop-winner-col">👑 NekoFolio</th>
                  <th>Word Web</th>
                  <th>Google Docs</th>
                  <th>Apple Pages</th>
                  <th>Notion</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.featureEn}>
                    <td className="wop-feat-cell">
                      <strong>{lang === "my" ? row.featureMy : row.featureEn}</strong>
                      {lang === "bi" && <small>{row.featureMy}</small>}
                    </td>
                    <td className="wop-winner-cell">
                      <span className="wop-chip-win">{row.inkwell}</span>
                    </td>
                    <td>{row.wordWeb}</td>
                    <td>{row.gdocs}</td>
                    <td>{row.pages}</td>
                    <td>{row.notion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ACCESSIBLE NATIVE <DETAILS> FAQ ACCORDION (modern-web-guidance: accordion) */}
        <section
          ref={faqSectionRef}
          className="wop-section wop-faq-section"
          id="wop-faq"
          aria-labelledby="wop-faq-heading"
        >
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">FREQUENTLY ASKED QUESTIONS</span>
            <h2 id="wop-faq-heading">
              {pick("မေးလေ့ရှိသော မေးခွန်းများ", "Questions & Answers")}
            </h2>
            <button
              type="button"
              className="wop-faq-toggle-all"
              aria-expanded={allFaqExpanded}
              onClick={toggleAllFaq}
            >
              {allFaqExpanded
                ? lang === "my"
                  ? "အားလုံးပိတ်မည်"
                  : "Collapse all"
                : lang === "my"
                ? "အားလုံးဖွင့်ကြည့်မည်"
                : "Expand all"}
            </button>
          </div>

          <div className="wop-faq-list">
            {FAQ_ITEMS.map((item) => (
              <details key={item.qEn} className="wop-faq-item">
                <summary className="wop-faq-summary">
                  <span>
                    {lang === "my"
                      ? item.qMy
                      : lang === "en"
                      ? item.qEn
                      : `${item.qEn} — ${item.qMy}`}
                  </span>
                </summary>
                <div className="wop-faq-body">
                  {lang !== "my" && <p>{item.aEn}</p>}
                  {lang !== "en" && <p className="wop-faq-my">{item.aMy}</p>}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* MACOS .dmg VERSION UPDATE CHECKER + SUPPORT & DONATE (EMAIL INQUIRY) */}
        <section
          id="wop-support-updates"
          className="wop-section"
          aria-label="macOS DMG Version Checker and Support Donations"
        >
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">
              🍎 MACOS .DMG UPDATES &amp; 💝 COMMUNITY SUPPORT
            </span>
            <h2>
              {pick(
                "macOS .dmg ဗားရှင်းသစ် စစ်ဆေးရန် နှင့် NekoFolio ကို အလှူငွေဖြင့် Support ပံ့ပိုးရန်",
                "Check Latest macOS .dmg Version & Support NekoFolio"
              )}
            </h2>
            <p>
              {lang === "my"
                ? "macOS Apple Silicon (.dmg) ဗားရှင်းအသစ် ထွက်မထွက် တိုက်ရိုက်စစ်ဆေးနိုင်ပြီး NekoFolio ဆက်လက်တိုးတက်ရန် စေတနာအလျောက် Support ပေးလိုပါက Email မှတစ်ဆင့် လှမ်းမေးမြန်းနိုင်ပါသည်။"
                : "Verify the latest Apple Silicon .dmg installer directly from GitHub Releases, or reach out via Email if you'd like to support NekoFolio's independent development."}
            </p>
          </div>

          <div className="wop-support-grid">
            <DmgUpdateCheckerCard
              lang={lang === "bi" ? "bilingual" : lang}
              autoCheckOnMount
            />
            <SupportDonateCard lang={lang === "bi" ? "bilingual" : lang} />
          </div>
        </section>

        {/* FINAL CONVERSION CTA BANNER */}
        <section className="wop-section wop-cta-banner" aria-label="Start Using NekoFolio">
          <div className="wop-cta-content">
            <h2>
              {pick(
                "အခမဲ့ 100% Offline စာစီစာရိုက် Studio ကို အခုပဲ စသုံးကြည့်လိုက်ပါ ✨",
                "Ready to Own Your Offline Writing Desk?"
              )}
            </h2>
            <p>
              {lang === "my"
                ? "အကောင့်ဖွင့်စရာမလို၊ လစဉ်ကြေးမရှိဘဲ မြန်မာနှင့် နိုင်ငံတကာစာရေးသူတိုင်းအတွက် ချစ်ခင်စွာ ဖန်တီးထားပါသည်။"
                : "Zero sign-up, zero cloud lock-in, full Word .docx compatibility, and 100% offline freedom on every device you own."}
            </p>
            <div className="wop-cta-actions">
              <button
                type="button"
                className={`wop-launch-btn wop-cta-primary ${isReady ? "unlocked" : "locked"}`}
                onClick={() => {
                  if (isReady) onLaunchStudio();
                  else scrollTo("wop-download-console");
                }}
              >
                {isReady
                  ? `✨ ${lang === "my" ? "NekoFolio ဖွင့်မည် (Offline ✓)" : "Open NekoFolio Now (100% Offline)"}`
                  : `⬇ ${lang === "my" ? `ဒေါင်းနေဆဲ — ${roundedPct}%` : `Downloading Offline Pack — ${roundedPct}%`}`}
              </button>
              <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                ⭐ Star on GitHub
              </a>
              <a href={GITHUB_RELEASE_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                🍎 macOS Desktop Release
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Native Light-Dismiss Fullscreen Screenshot Lightbox (modern-web-guidance: light-dismiss-a-dialog) */}
      <dialog
        ref={lightboxDialogRef}
        className="wop-lightbox-dialog"
        aria-labelledby="wop-lightbox-title"
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {lightboxIdx !== null && APP_SCREENSHOTS[lightboxIdx] && (
          <div className="wop-lightbox-inner">
            <div className="wop-lightbox-head">
              <div>
                <span className="wop-shot-tag">
                  {lightboxIdx + 1} / {APP_SCREENSHOTS.length} · {APP_SCREENSHOTS[lightboxIdx].tag}
                </span>
                <h2 id="wop-lightbox-title">
                  {lang === "my"
                    ? APP_SCREENSHOTS[lightboxIdx].titleMy
                    : APP_SCREENSHOTS[lightboxIdx].titleEn}
                </h2>
              </div>
              <form method="dialog">
                <button type="submit" className="wop-lightbox-close" aria-label="Close fullscreen preview">
                  ✕ Close
                </button>
              </form>
            </div>

            <div className="wop-lightbox-img-wrap">
              <button
                type="button"
                className="wop-shot-nav prev"
                onClick={() =>
                  setLightboxIdx((i) =>
                    i === null ? 0 : (i - 1 + APP_SCREENSHOTS.length) % APP_SCREENSHOTS.length
                  )
                }
                aria-label="Previous screenshot"
              >
                ‹
              </button>
              <img
                src={APP_SCREENSHOTS[lightboxIdx].src}
                alt={APP_SCREENSHOTS[lightboxIdx].titleEn}
                width={APP_SCREENSHOTS[lightboxIdx].width}
                height={APP_SCREENSHOTS[lightboxIdx].height}
                fetchPriority="low"
              />
              <button
                type="button"
                className="wop-shot-nav next"
                onClick={() =>
                  setLightboxIdx((i) => (i === null ? 0 : (i + 1) % APP_SCREENSHOTS.length))
                }
                aria-label="Next screenshot"
              >
                ›
              </button>
            </div>

            <p className="wop-lightbox-cap">
              {lang === "my"
                ? APP_SCREENSHOTS[lightboxIdx].captionMy
                : APP_SCREENSHOTS[lightboxIdx].captionEn}
            </p>
          </div>
        )}
      </dialog>

      <footer className="wop-footer">
        <div>
          <strong>NekoFolio</strong> <span className="wop-alpha-tag">v0.3.1</span> ·{" "}
          {lang === "my"
            ? "Alpha စမ်းသပ်ဗားရှင်း (တည်ဆောက်နေဆဲ) · Htet (She/Her) မှ မြန်မာနှင့် နိုင်ငံတကာအတွက် ဖန်တီးထားပါသည် 🎀🐱🏳️‍⚧️"
            : "Early Alpha Preview (Work in Progress) · Crafted in Myanmar by Htet (She/Her) 🎀🐱🏳️‍⚧️"}
        </div>
        <div className="wop-footer-links">
          <a href={VERCEL_URL} target="_blank" rel="noreferrer">
            🇲🇲 Vercel (No-VPN)
          </a>
          <span>·</span>
          <a href={CLOUDFLARE_URL} target="_blank" rel="noreferrer">
            Cloudflare Mirror
          </a>
          <span>·</span>
          <a href={GITHUB_PAGES_URL} target="_blank" rel="noreferrer">
            GitHub Pages Mirror
          </a>
          <span>·</span>
          <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
            GitHub Repo
          </a>
          <span>·</span>
          <a href={GITHUB_RELEASE_URL} target="_blank" rel="noreferrer">
            macOS Releases
          </a>
          <span>·</span>
          <a href={SUPPORT_MAILTO_URL}>
            💝 Support / Donate (Email)
          </a>
        </div>
      </footer>
    </div>
  );
}
