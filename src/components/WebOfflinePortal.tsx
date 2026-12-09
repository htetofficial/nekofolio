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
type PortalPalette = "christmas" | "sakura" | "midnight" | "transgirl" | "lesbian";
type PreviewTab = "editor" | "dictionary" | "grammar" | "themes";
type FaqCategory = "all" | "lite" | "modules" | "apps" | "myanmar" | "offline";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const HTET_UK_URL = "https://nekofolio.htet.uk";
const VERCEL_URL = "https://inkwell-studio-ten.vercel.app";
const GITHUB_REPO_URL = "https://github.com/htetofficial/nekofolio";
const GITHUB_RELEASE_URL = "https://github.com/htetofficial/nekofolio/releases/latest";
const GITHUB_LITE_RELEASE_URL = "https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite";
const GITHUB_PAGES_URL = "https://htetofficial.github.io/nekofolio/";
const CLOUDFLARE_URL = "https://nekofolio.pages.dev";

const LITE_PLATFORM_DOWNLOADS = [
  {
    id: "macos",
    icon: "🍎",
    platform: "macOS",
    arch: "Apple Silicon (.dmg)",
    size: "20.65 MiB",
    badge: "95.8% Smaller",
    url: "https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_macOS_aarch64.dmg",
    noteEn: "Drag to Applications · All 6 apps + 17 fonts built-in",
    noteMy: "Applications ထဲဆွဲထည့်ရုံ · App ၆ ခု + ဖောင့် ၁၇ မျိုးပါဝင်",
  },
  {
    id: "windows",
    icon: "🪟",
    platform: "Windows 10 / 11",
    arch: "x64 Setup (.exe)",
    size: "17.69 MiB",
    badge: "Also .msi (18.1 MiB)",
    url: "https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_Windows_x64-setup.exe",
    secondaryUrl: "https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_Windows_x64.msi",
    noteEn: "Native NSIS & MSI installers · Ctrl+S Word shortcuts",
    noteMy: "Windows NSIS/MSI Installer အစစ် · Word Shortcuts အစုံ",
  },
  {
    id: "android",
    icon: "🤖",
    platform: "Android Tablets",
    arch: "Signed ARM64 (.apk)",
    size: "21.88 MiB",
    badge: "Multi-Window Ready",
    url: "https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_Android-Tablet_arm64.apk",
    noteEn: "Verified signed APK · Split-screen & tablet keyboard ready",
    noteMy: "Sign လုပ်ပြီးသား APK · Tablet မျက်နှာပြင်ကျယ် အသင့်သုံး",
  },
  {
    id: "ipad",
    icon: "📱",
    platform: "iPad (iPadOS 15+)",
    arch: "ARM64 Sideload (.ipa)",
    size: "17.98 MiB",
    badge: "Stage Manager Ready",
    url: "https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_iPad.ipa",
    noteEn: "Install via AltStore, SideStore, Sideloadly, TrollStore or Xcode",
    noteMy: "AltStore / SideStore / Sideloadly / TrollStore ဖြင့် ထည့်သွင်းနိုင်",
  },
];

const HOLIDAY_SNOWFLAKES = [
  { id: 1, left: "3%", size: "13px", dur: "11s", delay: "-1.2s", drift: "18px", glyph: "❄" },
  { id: 2, left: "8%", size: "9px", dur: "14s", delay: "-6.4s", drift: "-14px", glyph: "✦" },
  { id: 3, left: "14%", size: "15px", dur: "12.5s", delay: "-3.1s", drift: "24px", glyph: "❄" },
  { id: 4, left: "19%", size: "8px", dur: "9.8s", delay: "-7.5s", drift: "-10px", glyph: "•" },
  { id: 5, left: "25%", size: "12px", dur: "15.2s", delay: "-2.0s", drift: "20px", glyph: "❅" },
  { id: 6, left: "31%", size: "10px", dur: "11.6s", delay: "-9.1s", drift: "-18px", glyph: "❄" },
  { id: 7, left: "37%", size: "14px", dur: "13.4s", delay: "-4.5s", drift: "16px", glyph: "✦" },
  { id: 8, left: "43%", size: "9px", dur: "10.6s", delay: "-0.8s", drift: "-12px", glyph: "•" },
  { id: 9, left: "49%", size: "16px", dur: "14.8s", delay: "-5.7s", drift: "22px", glyph: "❄" },
  { id: 10, left: "55%", size: "11px", dur: "12.0s", delay: "-8.3s", drift: "-20px", glyph: "❅" },
  { id: 11, left: "61%", size: "13px", dur: "13.8s", delay: "-2.9s", drift: "15px", glyph: "❄" },
  { id: 12, left: "67%", size: "8px", dur: "9.6s", delay: "-6.0s", drift: "-14px", glyph: "✦" },
  { id: 13, left: "73%", size: "15px", dur: "14.2s", delay: "-1.8s", drift: "24px", glyph: "❄" },
  { id: 14, left: "79%", size: "10px", dur: "11.2s", delay: "-10.1s", drift: "-16px", glyph: "•" },
  { id: 15, left: "85%", size: "14px", dur: "13.0s", delay: "-4.0s", drift: "18px", glyph: "❅" },
  { id: 16, left: "91%", size: "12px", dur: "12.2s", delay: "-7.2s", drift: "-22px", glyph: "❄" },
  { id: 17, left: "96%", size: "9px", dur: "10.4s", delay: "-3.6s", drift: "12px", glyph: "✦" },
  { id: 18, left: "28%", size: "11px", dur: "16.0s", delay: "-11.4s", drift: "14px", glyph: "❄" },
  { id: 19, left: "64%", size: "12px", dur: "15.4s", delay: "-9.7s", drift: "-15px", glyph: "❅" },
  { id: 20, left: "82%", size: "13px", dur: "14.5s", delay: "-5.1s", drift: "16px", glyph: "❄" },
];

const HOLIDAY_WISHES = [
  {
    badge: "🎄 Holiday Gift #1",
    en: "Merry Christmas! May your December nights be warm with cocoa, quiet snowfall, and chapters that flow effortlessly — completely offline, completely yours.",
    my: "ပျော်ရွှင်ဖွယ် ခရစ္စမတ်ဖြစ်ပါစေ! ဒီဇင်ဘာဆောင်းညလေးတွေမှာ ကော်ဖီပူပူလေးနဲ့ သင့်စိတ်ကူးစာမူတွေ အင်တာနက်မလိုဘဲ အေးချမ်းစွာ စီးဆင်းနိုင်ပါစေ 🎄🐱✨",
  },
  {
    badge: "🎁 Holiday Gift #2 · Winter Story Prompt",
    en: "Writing Prompt: A small bookshop in Yangon receives a mysterious handwritten letter every December 25th with no return address — until this year, when a white cat follows the mail carrier inside.",
    my: "ခရစ္စမတ် စာရေးစိတ်ကူး: နှစ်စဉ် ဒီဇင်ဘာ ၂၅ ရက်တိုင်း ပြန်စာလိပ်စာမပါတဲ့ လက်ရေးစာတစ်စောင် ရောက်လာတတ်တဲ့ စာအုပ်ဆိုင်လေးထဲ ဒီနှစ်မှာတော့ ကြောင်ဖြူလေးတစ်ကောင် ပါလာခဲ့တယ်...",
  },
  {
    badge: "🌟 Holiday Gift #3 · Free Forever Promise",
    en: "Our Christmas gift to Myanmar & global writers: NekoFolio & Neko Desktop Lite (macOS, Windows, Android Tablet, iPad) stay 100% free, open source, and subscription-free forever!",
    my: "မြန်မာနှင့် ကမ္ဘာတစ်ဝှမ်း စာရေးသူများအတွက် ခရစ္စမတ်လက်ဆောင် — NekoFolio နှင့် Neko Desktop Lite (Mac, Windows, Android Tablet, iPad) သည် ထာဝရ ၁၀၀% အခမဲ့၊ လစဉ်ကြေးမရှိ Open Source ဖြစ်ပါသည် 🎁",
  },
  {
    badge: "❄️ Holiday Gift #4 · Cozy Tip",
    en: "Cozy Winter Tip: Switch to Zen Focus + Midnight Aurora or Matcha Milk inside NekoFolio, open the Neko Keyboard with soft click sounds, and set a gentle 300-word holiday journal goal!",
    my: "ဆောင်းရာသီ အကြံပြုချက်: NekoFolio ထဲမှာ Zen Focus + နှစ်သက်ရာ Theme ပြောင်းပြီး တစ်နေ့ စကားလုံး ၃၀၀ ခရစ္စမတ် နေ့စဉ်မှတ်တမ်းလေး စရေးကြည့်ပါ 🐾❄️",
  },
];

function getChristmasCountdown(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed (11 = Dec)
  const day = now.getDate();

  if (month === 11 && day === 25) {
    return { mode: "today" as const, days: 0, hours: 0, targetYear: year };
  }
  if (month === 11 && day > 25) {
    return { mode: "newyear" as const, days: 31 - day + 1, hours: 23 - now.getHours(), targetYear: year + 1 };
  }
  const target = new Date(year, 11, 25, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return { mode: "countdown" as const, days, hours, targetYear: year };
}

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

const FAQ_CATEGORIES: { id: FaqCategory; icon: string; en: string; my: string }[] = [
  { id: "all", icon: "✨", en: "All Questions", my: "အားလုံး" },
  { id: "lite", icon: "🪶", en: "Desktop Lite", my: "Desktop Lite" },
  { id: "modules", icon: "🧩", en: "Dictionaries · AI · OCR", my: "အဘိဓာန် · AI · OCR" },
  { id: "apps", icon: "📦", en: "6 Ecosystem Apps", my: "App ၆ ခု & ဖိုင်များ" },
  { id: "myanmar", icon: "🇲🇲", en: "Myanmar & Keyboard", my: "မြန်မာစာ & Keyboard" },
  { id: "offline", icon: "🔒", en: "Offline & Privacy", my: "Offline & လုံခြုံမှု" },
];

interface FaqItem {
  category: Exclude<FaqCategory, "all">;
  badgeEn: string;
  badgeMy: string;
  qEn: string;
  qMy: string;
  aEn: string;
  aMy: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    category: "modules",
    badgeEn: "Dictionaries",
    badgeMy: "အဘိဓာန်",
    qEn: "Where do I add or download Dictionaries in Neko Desktop Lite?",
    qMy: "Neko Desktop Lite မှာ Dictionaries တွေလိုရင် ဘယ်ကနေ ထည့်ရမှာလဲ?",
    aEn: "No manual files needed! Open the built-in On-Demand Modules Manager directly inside the app from any of 3 places: (1) Start Screen → '🧩 Modules (AI · Dict · OCR)', (2) Topbar → '🧩 Modules', or (3) Settings → Offline & Storage → '🧩 Manage AI · Dict · OCR'. Click Download on 'Myanmar ↔ English & WordNet (~15 MB)' or 'Asian Dictionaries TH/ZH/JA (~23 MB)'. They download directly via Myanmar No-VPN CDN into local IndexedDB and work 100% offline forever — and can be removed in 1 click anytime.",
    aMy: "ပြင်ပကနေ ဖိုင်ရှာထည့်စရာမလိုပါ! Neko Desktop Lite App အတွင်း နေရာ ၃ ခုမှ ဝင်ဒေါင်းနိုင်ပါသည် — (၁) Start Screen ရှိ '🧩 AI · Dict · OCR ဒေါင်းမည်' ခလုတ်၊ (၂) အပေါ် Topbar ရှိ '🧩 Modules' ခလုတ်၊ သို့မဟုတ် (၃) Settings → Offline & Storage → '🧩 Manage AI · Dict · OCR'။ ပြီးလျှင် Myanmar ↔ English + WordNet (~15 MB) သို့မဟုတ် ထိုင်း/တရုတ်/ဂျပန် (~23 MB) ဘေးက Download ကိုနှိပ်ရုံဖြင့် 100% Offline အမြဲသုံးနိုင်ပြီး မလိုတော့ပါက Remove ပြန်လုပ်နိုင်ပါသည်။",
  },
  {
    category: "lite",
    badgeEn: "Lite vs Full",
    badgeMy: "Lite နှင့် Full",
    qEn: "What is the difference between Full NekoFolio and Neko Desktop Lite (v0.3.2-lite)?",
    qMy: "Full NekoFolio နဲ့ Neko Desktop Lite (v0.3.2-lite) ဘာကွာခြားလဲ?",
    aEn: "Neko Desktop Lite (~18–22 MiB) is 95.8% smaller and available natively for macOS (.dmg), Windows (.exe/.msi), Android Tablets (.apk), and iPad (.ipa). It includes all 6 writing & office apps, 17 fonts, the Multilingual Keyboard, and Calculator offline out of the box — while heavy Local AI (~128 MB), Dictionaries (~15–23 MB), and OCR (~22 MB) are downloaded strictly on demand. Full NekoFolio bundles all heavy assets upfront.",
    aMy: "Neko Desktop Lite (~18–22 MiB) သည် Full ဗားရှင်းထက် 95.8% ပိုသေးပြီး macOS (.dmg), Windows (.exe/.msi), Android Tablet (.apk), iPad (.ipa) ၄ မျိုးလုံးအတွက် ထုတ်ထားပါသည်။ App ၆ ခုလုံး၊ ဖောင့် ၁၇ မျိုး၊ Multilingual Keyboard နှင့် Calculator တို့ တစ်ပါတည်းပါဝင်ပြီး ဖိုင်ကြီးသော AI, Dictionary နှင့် OCR ကိုသာ လိုအပ်မှ App အတွင်း Download ဆွဲသုံးနိုင်ပါသည်။",
  },
  {
    category: "lite",
    badgeEn: "iPad & Android",
    badgeMy: "iPad & Android",
    qEn: "How do I install the native iPad (.ipa) and Android Tablet (.apk) Lite apps?",
    qMy: "iPad (.ipa) နဲ့ Android Tablet (.apk) တွေကို ဘယ်လို Install လုပ်ရမလဲ?",
    aEn: "On Android Tablets (ARM64), download Neko-Desktop-Lite_0.3.2_Android-Tablet_arm64.apk, tap it, allow 'Install unknown apps', and install — it is zipaligned, signed, verified, and supports tablet multi-window mode. On iPad (iPadOS 15+), download Neko-Desktop-Lite_0.3.2_iPad.ipa and install it using AltStore, SideStore, Sideloadly, TrollStore, or Xcode (supports Split View & Stage Manager). Or use the Web PWA via Safari Share → Add to Home Screen with zero sideloading!",
    aMy: "Android Tablet တွင် Neko-Desktop-Lite_0.3.2_Android-Tablet_arm64.apk ကို ဒေါင်းပြီး နှိပ်ဖွင့်ကာ 'Install unknown apps' ခွင့်ပြု၍ တိုက်ရိုက် Install လုပ်နိုင်ပါသည် (Tablet Multi-Window ပါဝင်)။ iPad (iPadOS 15+) တွင် Neko-Desktop-Lite_0.3.2_iPad.ipa ကို AltStore, SideStore, Sideloadly, TrollStore သို့မဟုတ် Xcode ဖြင့် ထည့်သွင်းနိုင်ပြီး Sideload မလုပ်လိုပါက Safari → Share → 'Add to Home Screen' ဖြင့်လည်း Offline Web App အဖြစ် သုံးနိုင်ပါသည်။",
  },
  {
    category: "apps",
    badgeEn: "6 Standalone Apps",
    badgeMy: "App ၆ ခု",
    qEn: "What are the 6 standalone apps inside the Neko Ecosystem?",
    qMy: "Neko Ecosystem ထဲမှာ ပါဝင်တဲ့ သီးခြား App ၆ ခုက ဘာတွေလဲ?",
    aEn: "Every edition ships 6 integrated yet standalone apps switchable from the Start Screen or Topbar: (1) NekoFolio — MS Word-grade Bilingual Word & Book Studio (.docx, .md, .odt, .rtf), (2) NekoGrid — Spreadsheets with Charts, 35+ Formulas & lossless .xlsx, (3) NekoFrame — Slide Master, Layers, Transitions, Presenter View & .pptx, (4) NekoPress — Book Typesetting & Paged.js Print Proof PDF/EPUB, (5) NekoReader — Offline E-Book Library (.epub, .cbz, .fb2, .mobi via foliate-js), and (6) NekoNote — Fast bilingual notes, checklists & quotes.",
    aMy: "Start Screen မှ တိုက်ရိုက်ရွေးဖွင့်နိုင်သော App ၆ ခုပါဝင်ပါသည် — (၁) NekoFolio (Word နှင့် စာအုပ်ရေး Studio), (၂) NekoGrid (Spreadsheet, Charts, Formula ၃၅+ နှင့် .xlsx), (၃) NekoFrame (Slide Master, Layers, Presenter View နှင့် .pptx), (၄) NekoPress (စာအုပ်စီစဉ်မှုနှင့် Paged.js Print PDF/EPUB), (၅) NekoReader (.epub, .cbz, .fb2, .mobi စာအုပ်ဖတ် App) နှင့် (၆) NekoNote (အမြန်မှတ်စုနှင့် Checklist) တို့ဖြစ်ပါသည်။",
  },
  {
    category: "myanmar",
    badgeEn: "No-VPN Myanmar",
    badgeMy: "VPN မလို",
    qEn: "How can Myanmar users open NekoFolio without a VPN?",
    qMy: "မြန်မာနိုင်ငံမှ VPN မပါဘဲ ဘယ် Link နဲ့ တိုက်ရိုက်ဝင်သုံးနိုင်မလဲ?",
    aEn: `Use our official custom domain ${HTET_UK_URL} (or ${VERCEL_URL}) — both work directly in Myanmar with no VPN needed! Personal archive: htet.uk · NekoType: type.htet.uk. Once the 0% → 100% offline cache finishes (or after downloading Neko Desktop Lite), you can turn off mobile data or Wi-Fi completely. Cloudflare Pages (nekofolio.pages.dev) and GitHub Pages (htetofficial.github.io/nekofolio) remain available as global mirrors.`,
    aMy: `မြန်မာနိုင်ငံမှ VPN မလိုဘဲ တိုက်ရိုက်ဝင်သုံးရန် Official Custom Domain (${HTET_UK_URL} သို့မဟုတ် ${VERCEL_URL}) ကို အသုံးပြုပါ။ ကိုယ်ပိုင် Website: htet.uk · NekoType: type.htet.uk။ ပထမအကြိမ် 0% → 100% ဒေါင်းပြီးသည်နှင့် နောက်ပိုင်းတွင် အင်တာနက်လုံးဝမဖွင့်ဘဲ Offline သုံးနိုင်ပါသည်။`,
  },
  {
    category: "myanmar",
    badgeEn: "Multilingual Keyboard",
    badgeMy: "မြန်မာ Keyboard",
    qEn: "What makes the built-in Neko Multilingual Keyboard special for Myanmar & English typing?",
    qMy: "Neko Multilingual Keyboard နဲ့ မြန်မာစာရိုက်စနစ်က ဘယ်လိုထူးခြားလဲ?",
    aEn: "It works like a real OS-class keyboard on tablets & laptops: supports English + Myanmar (both Phonetic and Visual/Logical typing), automatically fixes visual-order typing (e.g. ေအာင် → အောင်, ြ + မ + င + ် → မြင်), includes real Keyman lexical-model predictive text & next-word suggestions, long-press alternate characters, Floating/Split/One-handed layouts, clipboard paste history, mechanical typing sounds, physical laptop keyboard passthrough, and disables learning inside password fields.",
    aMy: "Tablet နှင့် Laptop များတွင် Keyboard အစစ်လို အသုံးပြုနိုင်ပါသည် — အင်္ဂလိပ် + မြန်မာ (အသံထွက်ရိုက်နည်းနှင့် လက်ရေးအတိုင်းရိုက်နည်း ၂ မျိုးလုံး) ပါဝင်ပြီး ေအာင် → အောင်၊ ြ+မ+င+် → မြင် အလိုအလျောက် ပြင်ပေးခြင်း၊ Keyman Lexical Predictive Text အကြံပြုချက်၊ Long-press အက္ခရာ၊ Floating/Split/One-handed mode၊ Clipboard Copy/Paste နှင့် Keyboard အသံတို့ အစုံပါဝင်ပါသည်။",
  },
  {
    category: "modules",
    badgeEn: "On-Device AI",
    badgeMy: "Offline AI",
    qEn: "Does the Local Neural AI (SmolLM2-135M) really run 100% offline with zero API key?",
    qMy: "Local AI (SmolLM2-135M) က အင်တာနက်နဲ့ API Key မလိုဘဲ တကယ်အလုပ်လုပ်လား?",
    aEn: "Yes! It runs the real quantized SmolLM2-135M-Instruct GGUF model locally inside your device via llama.cpp WebAssembly — zero OpenAI/Gemini API key, zero subscription, and your drafts never leave your device. In Neko Desktop Lite it is optional (~128 MB) so you can download it when needed or remove it anytime to reclaim storage.",
    aMy: "ဟုတ်ကဲ့! SmolLM2-135M-Instruct GGUF AI မော်ဒယ်ကို llama.cpp WebAssembly ဖြင့် သင့်စက်အတွင်း၌သာ တိုက်ရိုက် run ပေးသောကြောင့် အင်တာနက်၊ API Key နှင့် လစဉ်ကြေး လုံးဝမလိုဘဲ သင့်စာမူများလည်း ပြင်ပသို့ မရောက်ပါ။ Neko Desktop Lite တွင် လိုအပ်မှ (~128 MB) ဒေါင်းနိုင်ပြီး မလိုလျှင် ပြန်ဖျက်နိုင်ပါသည်။",
  },
  {
    category: "modules",
    badgeEn: "Offline OCR",
    badgeMy: "ဓာတ်ပုံမှ စာဖတ် OCR",
    qEn: "How does Offline OCR scan Myanmar and English text from photos or book pages?",
    qMy: "ဓာတ်ပုံနဲ့ စာအုပ်စာမျက်နှာတွေကနေ မြန်မာ+အင်္ဂလိပ်စာ OCR ဘယ်လိုဖတ်မလဲ?",
    aEn: "NekoFolio bundles Tesseract v7 WASM with Myanmar (mya) and English (eng) traineddata models. Open Tools → Offline OCR, drop any photo, screenshot, or scanned page, choose Myanmar / English / Bilingual, and insert recognized text straight into your document — completely offline without uploading images to any cloud server.",
    aMy: "Tesseract v7 WASM နှင့် မြန်မာ (mya) + အင်္ဂလိပ် (eng) OCR မော်ဒယ်များ ပါဝင်ပါသည်။ Tools → Offline OCR ကိုဖွင့်ပြီး ဓာတ်ပုံ သို့မဟုတ် Scan စာရွက်တင်လိုက်ရုံဖြင့် အင်တာနက်မလိုဘဲ စာသားအဖြစ် ပြောင်းလဲကာ စာမျက်နှာထဲ တိုက်ရိုက်ထည့်သွင်းနိုင်ပါသည်။",
  },
  {
    category: "apps",
    badgeEn: "Office & E-Books",
    badgeMy: "Office & E-Book",
    qEn: "Can I open and export Microsoft Office files (.docx, .xlsx, .pptx) and e-books (.epub, PDF)?",
    qMy: "Microsoft Word (.docx), Excel (.xlsx), PowerPoint (.pptx) နဲ့ E-Book (.epub, PDF) တွေ ဖွင့်/သိမ်းလို့ရလား?",
    aEn: "Yes! NekoFolio imports & exports true .docx, .md, .html, .odt, .rtf, and Print/Book PDF; NekoGrid exports & preserves formatting in .xlsx spreadsheets with charts and formulas; NekoFrame exports .pptx presentations preserving slides, text, images, and speaker notes; NekoPress typesets print-ready books with Paged.js; and NekoReader opens .epub, .cbz, .fb2, and .mobi e-books offline.",
    aMy: "ရပါသည်! NekoFolio တွင် .docx, .md, .html, .odt, .rtf, PDF၊ NekoGrid တွင် .xlsx (Charts & Formulas အပါအဝင်)၊ NekoFrame တွင် .pptx (Slide Layout, ပုံများနှင့် Speaker Notes မပျောက်စေဘဲ)၊ NekoPress တွင် Paged.js စာအုပ် PDF/EPUB နှင့် NekoReader တွင် .epub, .cbz, .fb2, .mobi စာအုပ်များအားလုံး ဖွင့်/ထုတ်နိုင်ပါသည်။",
  },
  {
    category: "myanmar",
    badgeEn: "Zawgyi & Fonts",
    badgeMy: "ဇော်ဂျီ & ဖောင့် ၁၇ မျိုး",
    qEn: "Does NekoFolio fix old Zawgyi files into Myanmar Unicode automatically?",
    qMy: "ဇော်ဂျီ (Zawgyi) နဲ့ ရေးထားတဲ့ ဖိုင်ဟောင်းတွေကို ယူနီကုဒ် အလိုအလျောက် ပြောင်းပေးလား?",
    aEn: "Yes! NekoFolio automatically detects Zawgyi-encoded pasted text or imported documents and offers 1-click Zawgyi → Myanmar Unicode migration, paired with 17 bundled Myanmar & book fonts (Pyidaungsu, Padauk, Noto Serif/Sans Myanmar, Myanmar3, EB Garamond, Lora, Inter, JetBrains Mono) and a 68,506-word Myanmar spellchecker.",
    aMy: "ဟုတ်ကဲ့! ဇော်ဂျီဖြင့် ရေးထားသော စာသား သို့မဟုတ် ဖိုင်ဟောင်းများကို အလိုအလျောက် သိရှိပြီး တစ်ချက်နှိပ်ရုံဖြင့် မြန်မာယူနီကုဒ်သို့ ပြောင်းပေးနိုင်ပါသည်။ Pyidaungsu, Padauk, Noto Myanmar အပါအဝင် ဖောင့် ၁၇ မျိုးနှင့် စကားလုံး ၆၈,၅၀၆ လုံးပါ မြန်မာစာလုံးပေါင်းစစ်လည်း တစ်ပါတည်းပါဝင်ပါသည်။",
  },
  {
    category: "offline",
    badgeEn: "Smart Delta",
    badgeMy: "Smart Delta Update",
    qEn: "How does Smart Offline Download work on the Web App? Do updates re-download 236 MB?",
    qMy: "Web App ရဲ့ Smart Offline Download က ဘယ်လိုအလုပ်လုပ်လဲ? Update တက်တိုင်း 236 MB ပြန်ဒေါင်းရမှာလား?",
    aEn: "No! You download the full web offline bundle ONLY ONCE. Start writing immediately as soon as Core Editor & Fonts (~17.5 MB) finish while Dictionaries, OCR & Local AI sync quietly in the background. If your connection drops, it resumes right where it stopped (never from 0%). On future updates, Smart Delta downloads ONLY changed files (~2–3 MB), saving ~98% bandwidth!",
    aMy: "ပြန်ဒေါင်းစရာမလိုပါ! အပြည့်အစုံကို တစ်ကြိမ်သာ ဒေါင်းရန်လိုအပ်ပါသည်။ Core Editor နှင့် ဖောင့် (~17.5 MB) ပြီးသည်နှင့် ချက်ချင်းစာစရေးနိုင်ပြီး ကျန်အဘိဓာန်၊ OCR နှင့် Local AI များကို နောက်ကွယ်မှ ဆက်ဒေါင်းပေးပါသည်။ လိုင်းပြတ်သွားပါက ကျန်နေရာမှ ဆက်ဒေါင်းပြီး Update အသစ်တွင် ပြောင်းလဲသောဖိုင် (~2–3 MB) ကိုသာ Smart Delta ဖြင့် ရယူပေးပါသည်။",
  },
  {
    category: "lite",
    badgeEn: "All Devices",
    badgeMy: "စက်အားလုံး",
    qEn: "Does it work on iPad, Android tablets, phones, Windows laptops, and Macs?",
    qMy: "iPad, Android Tablet, ဖုန်း, Windows Laptop နှင့် Mac တွေအားလုံးမှာ သုံးလို့ရလား?",
    aEn: "Yes! Both the Web App and Neko Desktop Lite adapt automatically to your device: phones get a thumb-friendly Bottom Sheet menu; iPads & Android tablets get a 44px touch bar, overlay drawers, and built-in tablet keyboard; Windows laptops get native .exe/.msi installers + Ctrl+S shortcuts; and macOS Apple Silicon users can run either Neko Desktop Lite (20.6 MiB) or the Full macOS Studio.",
    aMy: "အားလုံးမှာ အပြည့်အဝ အသုံးပြုနိုင်ပါသည်။ ဖုန်းတွင် Bottom Sheet Menu၊ iPad/Android Tablet တွင် 44px Touch Bar နှင့် Neko Keyboard၊ Windows Laptop တွင် .exe/.msi Installer နှင့် Ctrl+S Shortcut များ၊ Mac တွင် Lite (.dmg 20.6 MiB) ရော Full Desktop App ပါ ရွေးချယ်သုံးနိုင်ပါသည်။",
  },
  {
    category: "apps",
    badgeEn: "Global English",
    badgeMy: "English သီးသန့်",
    qEn: "Can international writers use NekoFolio purely in English?",
    qMy: "နိုင်ငံတကာမှ အင်္ဂလိပ်စာရေးသူများအတွက်ရော အဆင်ပြေပါသလား?",
    aEn: "Absolutely. Switch the UI to pure English anytime with one click. You get true MS Word-style A4/Letter/Book pagination, 28 styles, 22 cover pages, 24 table themes, Footnotes/Endnotes, BibTeX/APA/MLA/Chicago/IEEE citations, KaTeX math, offline Harper WASM grammar checking, an offline English Paraphraser, WordNet synonyms, and lossless .docx / HTML / Markdown / Print-to-PDF export.",
    aMy: "အလွန်အဆင်ပြေပါသည်။ UI ကို English သီးသန့် တစ်ချက်နှိပ်ပြောင်းနိုင်ပြီး MS Word စတိုင် A4/Letter/Book စာမျက်နှာစနစ်၊ Style ၂၈ မျိုး၊ Offline Harper English Grammar၊ Offline English Paraphraser၊ Citations၊ KaTeX နှင့် .docx / PDF ထုတ်ယူမှုများ အစုံအလင်ပါဝင်ပါသည်။",
  },
  {
    category: "offline",
    badgeEn: "Local Storage",
    badgeMy: "ကိုယ်ပိုင်စက်ထဲသိမ်း",
    qEn: "Where are my documents saved? Are they ever uploaded to any server?",
    qMy: "ကျွန်တော်/ကျွန်မ ရေးထားတဲ့ စာဖိုင်တွေ ဘယ်မှာသိမ်းတာလဲ? Server ပေါ်ပို့လား?",
    aEn: "Nothing is ever uploaded. Every manuscript, spreadsheet, presentation, note, backup snapshot, and custom setting stays strictly inside your own device's local IndexedDB storage. You can save and export standard .docx, .xlsx, .pptx, .html, .md, or PDF files directly to your local folders anytime.",
    aMy: "မည်သည့် Server သို့မျှ လုံးဝမပို့ပါ။ သင်ရေးသားသော စာမူ၊ ဇယား၊ Slide၊ မှတ်စုနှင့် Backup များအားလုံးသည် သင့်စက်ထဲရှိ IndexedDB တွင်သာ သိမ်းဆည်းထားပြီး .docx, .xlsx, .pptx, .html, .md, PDF ဖိုင်များအဖြစ် Local ထဲသို့ အချိန်မရွေး သိမ်းထုတ်နိုင်ပါသည်။",
  },
  {
    category: "offline",
    badgeEn: "Autosave & Safety",
    badgeMy: "Autosave & Recovery",
    qEn: "What happens if my battery dies or the browser closes while I am writing?",
    qMy: "စာရေးနေတုန်း ဘက်ထရီကုန်သွားရင် / Browser မတော်တဆ ပိတ်မိရင် စာတွေပျောက်သွားမလား?",
    aEn: "NekoFolio includes continuous local autosave, incremental IndexedDB snapshots, and crash recovery protection. Imported documents are sanitized with DOMPurify and ZIP safety guards, and password inputs never record keyboard learning data. For extra peace of mind during alpha releases, we also recommend exporting periodic .docx or full JSON backups.",
    aMy: "မပျောက်ပါ — NekoFolio တွင် Continuous Autosave နှင့် Crash Recovery Backup စနစ် ပါဝင်သောကြောင့် ပြန်ဖွင့်လိုက်သည်နှင့် နောက်ဆုံးရေးလက်စအတိုင်း ပြန်ရနိုင်ပါသည်။ Import ဖိုင်များကိုလည်း HTML Sanitization & ZIP Safety ဖြင့် စစ်ဆေးကာကွယ်ပေးထားပြီး အရေးကြီးစာအုပ်များအတွက် .docx / JSON Backup ပုံမှန်ထုတ်သိမ်းထားရန် အကြံပြုပါသည်။",
  },
  {
    category: "lite",
    badgeEn: "Install Web PWA",
    badgeMy: "PWA ထည့်သွင်းနည်း",
    qEn: "How do I install the Web App onto my Home Screen or Desktop without downloading an installer?",
    qMy: "Installer မဒေါင်းဘဲ Browser ကနေ App အစစ်လို ဘယ်လို Install လုပ်မလဲ?",
    aEn: "In Chrome or Edge on Windows, macOS, or Android, click 'Install Offline App' (or the install icon in the address bar). On iPad/iPhone Safari, tap Share → 'Add to Home Screen'. It opens full-screen without browser bars and works 100% offline.",
    aMy: "Windows/Mac/Android ရှိ Chrome/Edge တွင် 'Install Offline App' ခလုတ် (သို့မဟုတ် Address bar မှ Install icon) ကိုနှိပ်ပါ။ iPad/iPhone Safari တွင် Share → 'Add to Home Screen' နှိပ်ရုံဖြင့် App အစစ်လို မျက်နှာပြင်အပြည့် Offline ဖွင့်သုံးနိုင်ပါသည်။",
  },
  {
    category: "apps",
    badgeEn: "Calculator & Tools",
    badgeMy: "ဂဏန်းပေါင်းစက် & Tools",
    qEn: "Are there built-in productivity tools like a Calculator, Citations, and Book Print Proof?",
    qMy: "ဂဏန်းပေါင်းစက်၊ ကိုးကားစနစ် (Citations) နဲ့ စာအုပ်ပုံနှိပ်စစ်ဆေးစနစ်တွေ ပါဝင်လား?",
    aEn: "Yes! Every edition includes an easy floating Calculator right in the workspace, a 3-Zone Header/Footer & Footnotes Studio, BibTeX/APA/MLA/Chicago/IEEE Citations, KaTeX Math Equations, Paged.js Book Print Proof (in NekoPress) with real trade trim sizes, and 20 cozy themes plus Live Neko desk companion.",
    aMy: "ပါဝင်ပါသည်! အသုံးပြုရလွယ်ကူသော ဂဏန်းပေါင်းစက် (Calculator)၊ Footnotes/Endnotes၊ APA/MLA/IEEE ကိုးကားစနစ်၊ KaTeX သင်္ချာညီမျှခြင်း၊ စာအုပ်ပုံနှိပ်အရွယ်အစားအစစ်ဖြင့် ကြည့်နိုင်သော Paged.js Print Proof (NekoPress) နှင့် Theme ၂၀ မျိုး + ချစ်စရာ Live Neko တို့ တစ်ပါတည်းပါဝင်ပါသည်။",
  },
  {
    category: "offline",
    badgeEn: "Free & Open Source",
    badgeMy: "အခမဲ့ & Open Source",
    qEn: "Why is NekoFolio 100% free and open source? How can I report bugs or support the project?",
    qMy: "NekoFolio ဘာလို့ ၁၀၀% အခမဲ့ဖြစ်နေတာလဲ? Bug တွေ့ရင် သို့မဟုတ် Support ပေးချင်ရင် ဘယ်လိုလုပ်မလဲ?",
    aEn: "NekoFolio is an independent open-source gift crafted in Myanmar by Htet (She/Her) so students, authors, and everyday writers everywhere can own a distraction-free offline studio without paywalls. Inspect the code or report bugs on GitHub (github.com/htetofficial/nekofolio/issues), or check the Support & Donate section below if you wish to help sustain free hosting and Apple/Windows developer signing.",
    aMy: "ကျောင်းသား/သူများနှင့် စာရေးသူတိုင်း လစဉ်ကြေးမပေးရဘဲ အဆင့်မြင့် Offline စာစီစာရိုက် App ပိုင်ဆိုင်နိုင်စေရန် မြန်မာနိုင်ငံမှ Htet (She/Her) က Open Source အဖြစ် ဖန်တီးမျှဝေထားခြင်းဖြစ်ပါသည်။ Source Code ကြည့်ရန်နှင့် Bug တင်ပြရန် GitHub (github.com/htetofficial/nekofolio) သို့ ဝင်ရောက်နိုင်ပြီး ဆက်လက်ပံ့ပိုးလိုပါက အောက်ပါ Support ကဏ္ဍမှ ဆက်သွယ်နိုင်ပါသည်။",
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
  const [palette, setPalette] = useState<PortalPalette>("christmas");
  const [snowEnabled, setSnowEnabled] = useState<boolean>(true);
  const [wishIdx, setWishIdx] = useState<number>(-1);
  const [countdown, setCountdown] = useState(() => getChristmasCountdown());
  const [faqCategory, setFaqCategory] = useState<FaqCategory>("all");
  const [faqQuery, setFaqQuery] = useState<string>("");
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
    "Merry Christmas, Nyaa~ 🎄🐾 Start writing offline right away or grab Neko Desktop Lite (~18 MB) for Mac, Windows, Android & iPad! · ပျော်ရွှင်ဖွယ် ခရစ္စမတ်ဖြစ်ပါစေ 🎁"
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

  // Keep Christmas countdown fresh every minute
  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getChristmasCountdown()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const normalizedFaqQuery = faqQuery.trim().toLowerCase();
  const faqQueryTerms = normalizedFaqQuery
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => (t.endsWith("ies") && t.length > 4 ? t.slice(0, -3) : t.endsWith("y") && t.length > 4 ? t.slice(0, -1) : t));
  const filteredFaqItems = FAQ_ITEMS.filter((item) => {
    if (faqCategory !== "all" && item.category !== faqCategory) return false;
    if (faqQueryTerms.length === 0) return true;
    const haystack = `${item.qEn} ${item.qMy} ${item.aEn} ${item.aMy} ${item.badgeEn} ${item.badgeMy}`.toLowerCase();
    return faqQueryTerms.every((term) => haystack.includes(term));
  });

  // Keep Expand/Collapse All button synced when individual FAQ <details> toggle or filter changes
  useEffect(() => {
    const sec = faqSectionRef.current;
    if (!sec) return;
    const syncState = () => {
      const items = Array.from(sec.querySelectorAll<HTMLDetailsElement>("details.wop-faq-item"));
      setAllFaqExpanded(items.length > 0 && items.every((d) => d.open));
    };
    syncState();
    sec.addEventListener("toggle", syncState, { capture: true });
    return () => sec.removeEventListener("toggle", syncState, { capture: true });
  }, [faqCategory, normalizedFaqQuery]);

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
    setNekoBubble(
      palette === "christmas"
        ? "Merry Christmas, Nyaa~ 🎅🎄 May your stories sparkle all winter long! · ပျော်ရွှင်ဖွယ် ခရစ္စမတ် ဖြစ်ပါစေ 🐱🎁"
        : "Nyaa~ 🐾 Offline Neko voice ready! · Offline Neko အသံလေး အသင့်ဖြစ်နေပါပြီ!"
    );
    try {
      const audio = new Audio(src);
      audio.volume = 0.65;
      void audio.play().catch(() => undefined);
    } catch {
      // ignore autoplay block
    }
  };

  const handleOpenHolidayGift = () => {
    setWishIdx((prev) => (prev + 1) % HOLIDAY_WISHES.length);
    setNekoMood("celebrate");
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

  const activeWish = wishIdx >= 0 ? HOLIDAY_WISHES[wishIdx % HOLIDAY_WISHES.length] : null;
  const isChristmasTheme = palette === "christmas";

  return (
    <div
      className={`wop-root wop-palette-${palette} ${motionPaused ? "wop-motion-paused" : ""} ${
        snowEnabled ? "wop-snow-on" : "wop-snow-off"
      }`}
      data-ready={isReady ? "true" : "false"}
    >
      <a href="#wop-main-content" className="wop-skip-link">
        {lang === "my" ? "အဓိကအကြောင်းအရာသို့ ကျော်သွားမည်" : "Skip to main content"}
      </a>

      <div className="wop-bg-orb wop-bg-orb-1" aria-hidden="true" />
      <div className="wop-bg-orb wop-bg-orb-2" aria-hidden="true" />
      <div className="wop-bg-orb wop-bg-orb-3" aria-hidden="true" />

      {/* Gentle Compositor-Only Holiday Snowfall Layer (Pauseable & Reduced-Motion Respecting) */}
      {snowEnabled && (
        <div className="wop-snow-layer" aria-hidden="true">
          {HOLIDAY_SNOWFLAKES.map((flake) => (
            <span
              key={flake.id}
              className="wop-snowflake"
              style={
                {
                  "--sf-left": flake.left,
                  "--sf-size": flake.size,
                  "--sf-dur": flake.dur,
                  "--sf-delay": flake.delay,
                  "--sf-drift": flake.drift,
                } as React.CSSProperties
              }
            >
              {flake.glyph}
            </span>
          ))}
        </div>
      )}

      {/* Sticky Global Flagship Header */}
      <header className="wop-header">
        <div className="wop-brand">
          <div className="wop-brand-icon-wrap">
            <img
              src={withBase("icons/icon-192.png")}
              alt="NekoFolio"
              className="wop-brand-icon"
              width={36}
              height={36}
            />
            {isChristmasTheme && (
              <span className="wop-brand-santa-badge" aria-hidden="true">
                🎅
              </span>
            )}
          </div>
          <div>
            <div className="wop-brand-name">
              NekoFolio <span className="wop-alpha-tag">v0.3.2 🎄</span>
            </div>
            <div className="wop-brand-sub">
              {lang === "my"
                ? "100% Offline မြန်မာ-အင်္ဂလိပ် စာစီစာရိုက်စနစ် · Christmas Edition"
                : lang === "en"
                ? "100% Offline Bilingual Office & Book Ecosystem · Holiday Edition"
                : "Offline Neko Ecosystem · မြန်မာ + English 🎄"}
            </div>
          </div>
        </div>

        {/* Website Section Navigation Links */}
        <nav className="wop-nav-links" aria-label="Website Sections">
          <a
            href={withBase("hub/")}
            style={{
              textDecoration: "none",
              fontWeight: 800,
              color: "inherit",
              padding: "6px 11px",
              borderRadius: "999px",
              background: "rgba(236, 72, 153, 0.14)",
              border: "1px solid rgba(236, 72, 153, 0.32)",
            }}
          >
            {lang === "my" ? "🐱 Neko Hub (Launcher)" : "🐱 Neko Hub"}
          </a>
          <a
            href={withBase("connect/")}
            style={{
              textDecoration: "none",
              fontWeight: 800,
              color: "inherit",
              padding: "6px 11px",
              borderRadius: "999px",
              background: "rgba(13, 148, 136, 0.14)",
              border: "1px solid rgba(13, 148, 136, 0.32)",
            }}
          >
            {lang === "my" ? "🔗 Neko Connect" : "🔗 Neko Connect"}
          </a>
          <button type="button" onClick={() => scrollTo("wop-lite-downloads")}>
            {lang === "my" ? "🎁 Desktop Lite" : "🎁 Desktop Lite"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-screenshots")}>
            {lang === "my" ? "📸 ပုံများ" : "📸 Screenshots"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-audience")}>
            {lang === "my" ? "ဘယ်သူတွေအတွက်လဲ" : "For Writers"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-compare")}>
            {lang === "my" ? "နှိုင်းယှဉ်ချက်" : "Compare"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-faq")}>
            {lang === "my" ? "❓ မေးခွန်းများ (၁၈)" : "❓ FAQ (18)"}
          </button>
          <button type="button" onClick={() => scrollTo("wop-support-updates")}>
            {lang === "my" ? "💝 Support / အလှူ" : "💝 Support"}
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
                ["christmas", "🎄", "Cozy Christmas"],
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
            className={`wop-ghost-btn ${snowEnabled ? "wop-snow-btn-on" : ""}`}
            onClick={() => setSnowEnabled((v) => !v)}
            title={snowEnabled ? "Turn off snowfall" : "Turn on snowfall"}
          >
            {snowEnabled ? "❄️ Snow" : "❄️ Off"}
          </button>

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

        {/* Delicate Holiday Fairy Lights Garland along Header Bottom */}
        <div className="wop-garland-wrap" aria-hidden="true">
          <svg
            viewBox="0 0 1200 28"
            preserveAspectRatio="none"
            className="wop-garland-svg"
            aria-hidden="true"
          >
            <path
              d="M0 4 Q75 20 150 6 T300 6 T450 6 T600 6 T750 6 T900 6 T1050 6 T1200 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              opacity="0.34"
            />
            {[
              { cx: 45, cy: 13, c: "#ef4444", d: "0s" },
              { cx: 112, cy: 12, c: "#f59e0b", d: "0.7s" },
              { cx: 195, cy: 13, c: "#10b981", d: "1.4s" },
              { cx: 265, cy: 12, c: "#38bdf8", d: "2.1s" },
              { cx: 345, cy: 13, c: "#ec4899", d: "0.4s" },
              { cx: 418, cy: 12, c: "#f59e0b", d: "1.1s" },
              { cx: 495, cy: 13, c: "#ef4444", d: "1.8s" },
              { cx: 568, cy: 12, c: "#10b981", d: "2.5s" },
              { cx: 645, cy: 13, c: "#38bdf8", d: "0.3s" },
              { cx: 718, cy: 12, c: "#f59e0b", d: "1.0s" },
              { cx: 795, cy: 13, c: "#ef4444", d: "1.7s" },
              { cx: 868, cy: 12, c: "#ec4899", d: "2.3s" },
              { cx: 945, cy: 13, c: "#10b981", d: "0.6s" },
              { cx: 1018, cy: 12, c: "#f59e0b", d: "1.3s" },
              { cx: 1095, cy: 13, c: "#ef4444", d: "2.0s" },
              { cx: 1160, cy: 11, c: "#38bdf8", d: "0.9s" },
            ].map((b, i) => (
              <g key={i} className="wop-fairy-bulb" style={{ animationDelay: b.d }}>
                <circle cx={b.cx} cy={b.cy + 4} r="5.5" fill={b.c} opacity="0.22" />
                <ellipse cx={b.cx} cy={b.cy + 4} rx="3.1" ry="4.4" fill={b.c} />
                <rect x={b.cx - 1.5} y={b.cy - 1.5} width="3" height="2.4" rx="0.6" fill="#475569" />
              </g>
            ))}
          </svg>
        </div>
      </header>

      <main className="wop-main" id="wop-main-content" tabIndex={-1}>
        {/* DEVELOPER PAUSE, EMAIL ERROR REPORT & ONGOING COMMUNITY NOTICE */}
        <section className="wop-dev-notice-banner" aria-label="Developer Status & Community Notice">
          <div className="wop-dev-notice-main">
            <span className="wop-dev-notice-pill">
              ⏸️ {lang === "en" ? "DEVELOPER STATUS · TEMPORARY PAUSE" : "DEVELOPER NOTICE · ခဏယာယီရပ်နားမှု"}
            </span>
            <h3>
              {lang === "my"
                ? "ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများကြောင့် Feature အသစ်ပြုစုမှု ခဏယာယီရပ်နားထားပါမည်"
                : lang === "en"
                ? "Active Feature Development Temporarily Paused — Community & Outreach Continue"
                : "Developer ခဏယာယီရပ်နားမှု · App Community & User Outreach Continue"}
            </h3>
            <p>
              {lang === "my" ? (
                <>
                  Developer အနေဖြင့် <strong>ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများ</strong> ကြောင့်
                  ယခု Project အသစ်ပြုစုမှုကို ခဏယာယီရပ်နားထားပါမည် (လက်ရှိ Web နှင့် App များအားလုံး ပုံမှန်အတိုင်း အခမဲ့ ဆက်လက်သုံးနိုင်ပါသည်)။{" "}
                  <strong>Error များရှိပါက Email သို့ လာပြောနိုင်ပြီး</strong>{" "}
                  <strong>App Community တည်ဆောက်ခြင်းနှင့် သုံးစွဲသူရှာခြင်း</strong> တို့ကို ဆက်လက်လုပ်ဆောင်နေမည် ဖြစ်ပါသည်။
                </>
              ) : lang === "en" ? (
                <>
                  Active feature development is temporarily paused while the developer focuses on{" "}
                  <strong>article writing and education preparation</strong> (all existing Web &amp; Native apps remain live and free).{" "}
                  If you find any <strong>errors or bugs, please reach out via Email</strong> — building our{" "}
                  <strong>App Community &amp; welcoming new users</strong> continues actively!
                </>
              ) : (
                <>
                  Developer အနေဖြင့် <strong>ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများ</strong> ကြောင့်
                  Feature အသစ်ပြုစုမှုကို ခဏယာယီရပ်နားထားပါမည် (Web နှင့် App များ ပုံမှန်အတိုင်း ဆက်သုံးနိုင်ပါသည်)။{" "}
                  <strong>Error များရှိပါက Email သို့ လာပြောနိုင်ပြီး</strong>{" "}
                  <strong>App Community တည်ဆောက်ခြင်းနှင့် သုံးစွဲသူရှာခြင်း</strong> ကို ဆက်လက်လုပ်ဆောင်နေမည်ဖြစ်ပါသည်။
                  {" "}<em>(Development is temporarily paused for article writing &amp; education prep — bug reports via Email &amp; community building stay active.)</em>
                </>
              )}
            </p>
          </div>
          <div className="wop-dev-notice-actions">
            <a href={SUPPORT_MAILTO_URL} className="wop-dev-notice-btn">
              📧 {lang === "my" ? "Error များ Email ပို့ပြောမည်" : lang === "en" ? "Report Error via Email" : "Email Error / Contact"}
            </a>
            <span className="wop-dev-notice-email">htethtet2025ideahub@gmail.com</span>
          </div>
        </section>

        {/* FESTIVE CHRISTMAS 2026 HOLIDAY GIFT BANNER */}
        <section className="wop-xmas-banner" aria-label="Christmas Holiday Edition Notice">
          <div className="wop-xmas-banner-top">
            <div className="wop-xmas-greeting">
              <span className="wop-xmas-pill">🎄 MERRY CHRISTMAS {countdown.targetYear} · HOLIDAY GIFT</span>
              <h2>
                {lang === "my"
                  ? "ပျော်ရွှင်ဖွယ် ခရစ္စမတ်နှင့် Neko Desktop Lite (v0.3.2-lite) လက်ဆောင် 🎁"
                  : lang === "en"
                  ? "Merry Christmas! Unwrap Neko Desktop Lite (v0.3.2-lite) for Every Device 🎁"
                  : "Merry Christmas! 🎄 Neko Desktop Lite (v0.3.2-lite) ခရစ္စမတ်လက်ဆောင် 🎁"}
              </h2>
              <p>
                {lang === "my"
                  ? "Mac (.dmg), Windows (.exe/.msi), Android Tablet (.apk) နှင့် iPad (.ipa) ၄ မျိုးလုံးအတွက် ~18–22 MB သာရှိသော Neko Desktop Lite ထွက်ရှိပါပြီ။ App ၆ ခုလုံး အသင့်ပါဝင်ပြီး AI, Dictionaries နှင့် OCR ကို လိုအပ်မှ Download ဆွဲသုံးနိုင်ပါသည်။"
                  : lang === "en"
                  ? "Now available natively (~18–22 MiB) for macOS (.dmg), Windows (.exe/.msi), Android Tablets (.apk), and iPad (.ipa) — all 6 writing & office apps offline immediately, with on-demand Dictionaries, AI & OCR."
                  : "macOS, Windows, Android Tablet & iPad ၄ မျိုးလုံးအတွက် ~18–22 MiB သာရှိသော Neko Desktop Lite ထွက်ရှိပါပြီ — App ၆ ခုလုံး Offline အသင့်ပါဝင်ပြီး Dictionaries/AI/OCR ကို လိုအပ်မှ ဒေါင်းသုံးနိုင်ပါသည်။"}
              </p>
            </div>

            <div className="wop-xmas-right">
              <div className="wop-xmas-countdown" aria-live="off">
                {countdown.mode === "today" ? (
                  <div className="wop-xmas-today">🎄 Merry Christmas Day! 🎅✨</div>
                ) : countdown.mode === "newyear" ? (
                  <>
                    <span className="wop-xmas-cd-lbl">✨ {lang === "my" ? "နှစ်သစ်ကူးရန်" : "New Year"} {countdown.targetYear}</span>
                    <div className="wop-xmas-cd-nums">
                      <strong>{countdown.days}d</strong>
                      <span>·</span>
                      <strong>{countdown.hours}h</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="wop-xmas-cd-lbl">
                      ❄️ {lang === "my" ? "ခရစ္စမတ်ရောက်ရန်" : "Countdown to Dec 25"}
                    </span>
                    <div className="wop-xmas-cd-nums">
                      <strong>
                        {countdown.days}
                        <small>{lang === "my" ? " ရက်" : "d"}</small>
                      </strong>
                      <span aria-hidden="true">·</span>
                      <strong>
                        {countdown.hours}
                        <small>{lang === "my" ? " နာရီ" : "h"}</small>
                      </strong>
                    </div>
                  </>
                )}
              </div>

              <div className="wop-xmas-actions">
                <button
                  type="button"
                  className="wop-xmas-gift-btn"
                  onClick={handleOpenHolidayGift}
                >
                  🎁{" "}
                  {wishIdx < 0
                    ? lang === "my"
                      ? "ခရစ္စမတ် ဆုတောင်းကတ်ဖွင့်မည်"
                      : "Open Holiday Gift Card"
                    : lang === "my"
                    ? "နောက်တစ်ကတ် ဖတ်မည်"
                    : "Next Holiday Wish"}
                </button>
                <button
                  type="button"
                  className="wop-xmas-lite-btn"
                  onClick={() => scrollTo("wop-lite-downloads")}
                >
                  🪶 {lang === "my" ? "Lite ၄ မျိုး ဒေါင်းမည်" : "Get Desktop Lite"}
                </button>
              </div>
            </div>
          </div>

          {activeWish && (
            <div className="wop-xmas-wish-card" role="status" aria-live="polite">
              <div className="wop-xmas-wish-head">
                <span>{activeWish.badge}</span>
                <button
                  type="button"
                  className="wop-xmas-wish-close"
                  onClick={() => setWishIdx(-1)}
                  aria-label="Close holiday gift card"
                >
                  ✕
                </button>
              </div>
              {lang !== "my" && <p>{activeWish.en}</p>}
              {lang !== "en" && <p className="wop-xmas-wish-my">{activeWish.my}</p>}
            </div>
          )}
        </section>

        {/* TRANSPARENT ALPHA VERSION NOTICE */}
        <aside className="wop-alpha-banner" role="note" aria-label="Alpha Version Notice">
          <span className="wop-alpha-banner-pill">✨ v0.3.2 · NEKO ECOSYSTEM</span>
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
                🎄 {pick("v0.3.2-lite · Neko Ecosystem (App ၆ ခု)", "v0.3.2-lite · Neko Ecosystem (6 Standalone Apps)")}
              </span>
              <span className="wop-pill-badge">
                🌍 {pick("အခမဲ့ · 100% Offline", "Free Forever · 100% Offline Studio")}
              </span>
              <span className="wop-pill-badge soft">
                🇲🇲 {pick("မြန်မာ VPN မလို (Vercel)", "Myanmar No-VPN Ready")}
              </span>
              <span className="wop-pill-badge soft">
                📱 iPad · Android · Windows · Mac · Web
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
                Write books, spreadsheets, presentations, and Microsoft Word <strong>.docx</strong> documents
                directly in your browser — or with <strong>Neko Desktop Lite (~18 MB)</strong> on{" "}
                <strong>Windows, Mac, iPad, Android tablets, and phones</strong> — with
                zero login, zero subscriptions, and zero cloud tracking. Includes{" "}
                <strong>6 standalone apps</strong>, <strong>17 publication fonts</strong>,{" "}
                <strong>SmolLM2-135M on-device WASM AI</strong>,{" "}
                <strong>Myanmar+English OCR</strong>, Harper WASM grammar, all 5 offline dictionaries
                (957,710 entries), and 68,506-word Myanmar spellchecking.
              </p>
            )}

            {lang !== "en" && (
              <p className="wop-hero-desc wop-hero-desc-my">
                စာအုပ်ထုတ်ဝေရေးဖောင့် ၁၇ မျိုး၊ App ၆ ခု (Folio, Grid, Frame, Press, Reader, Note)၊ ဘာသာ ၅ မျိုး Offline အဘိဓာန် ၉၅၇,၇၁၀ လုံး၊ မြန်မာစာလုံးပေါင်းစစ်
                ၆၈,၅၀၆ လုံး၊ မြန်မာ+အင်္ဂလိပ် Offline OCR၊ Browser အတွင်း SmolLM2-135M Offline AI၊
                Harper Grammar နှင့် Neko အသံ ၁၄ မျိုးအားလုံးကို အင်တာနက်မလိုဘဲ အပြည့်အဝ Offline သုံးနိုင်ပါသည်။
              </p>
            )}

            {/* Global Trust Metrics Strip */}
            <div className="wop-trust-strip">
              <div className="wop-trust-stat">
                <strong>$0</strong>
                <span>{lang === "my" ? "အခမဲ့ · Login မလို" : "Free · Zero Login"}</span>
              </div>
              <div className="wop-trust-stat">
                <strong>6 Apps</strong>
                <span>{lang === "my" ? "Neko Ecosystem အစုံ" : "Office & Book Suite"}</span>
              </div>
              <div className="wop-trust-stat">
                <strong>957,710</strong>
                <span>{lang === "my" ? "ဘာသာ ၅ မျိုး အဘိဓာန်" : "5-Lang Offline Dicts"}</span>
              </div>
              <div className="wop-trust-stat">
                <strong>~18 MB</strong>
                <span>{lang === "my" ? "Desktop Lite ၄ မျိုး" : "Lite (Mac·Win·Tab·iPad)"}</span>
              </div>
            </div>

            {/* Cute Interactive Santa-Hat Neko Mascot Banner */}
            <div className={`wop-neko-card mood-${nekoMood}`}>
              <button
                type="button"
                className="wop-neko-avatar-btn"
                onClick={handlePlayNekoPreview}
                title="Pet Santa Neko & preview offline voice!"
                aria-label="Pet NekoFolio Holiday Companion"
              >
                <svg viewBox="0 0 96 100" className="wop-neko-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="wopCatFur" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fff8fb" />
                      <stop offset="100%" stopColor="#ffe1ef" />
                    </linearGradient>
                    <linearGradient id="wopSantaRed" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#ef4444" />
                      <stop offset="100%" stopColor="#b91c1c" />
                    </linearGradient>
                  </defs>
                  <path d="M22 48 L18 20 L41 33 Z" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M74 48 L78 20 L55 33 Z" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M24 42 L22 26 L36 34 Z" fill="#f9a8d4" />
                  <path d="M72 42 L74 26 L60 34 Z" fill="#f9a8d4" />
                  <ellipse cx="48" cy="58" rx="31" ry="27" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" />
                  {/* Cozy Santa Hat with Fluffy Trim & Pom-Pom */}
                  <path
                    d="M24 34 Q46 4 74 22 Q64 26 70 36 Z"
                    fill="url(#wopSantaRed)"
                    stroke="#991b1b"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <rect x="21" y="30" width="52" height="10" rx="5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                  <circle cx="77" cy="23" r="6" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                  {/* Festive Holly Sprig on Hat Brim */}
                  <ellipse cx="32" cy="34" rx="4.5" ry="2.2" transform="rotate(-24 32 34)" fill="#15803d" />
                  <ellipse cx="39" cy="34" rx="4.5" ry="2.2" transform="rotate(24 39 34)" fill="#15803d" />
                  <circle cx="35.5" cy="35" r="2.1" fill="#dc2626" />
                  {nekoMood === "celebrate" ? (
                    <>
                      <path d="M32 55 Q37 49 42 55" fill="none" stroke="#3b1d36" strokeWidth="3" strokeLinecap="round" />
                      <path d="M54 55 Q59 49 64 55" fill="none" stroke="#3b1d36" strokeWidth="3" strokeLinecap="round" />
                    </>
                  ) : (
                    <>
                      <circle cx="37" cy="55" r="4.3" fill="#3b1d36" />
                      <circle cx="59" cy="55" r="4.3" fill="#3b1d36" />
                      <circle cx="38.5" cy="53.5" r="1.5" fill="#ffffff" />
                      <circle cx="60.5" cy="53.5" r="1.5" fill="#ffffff" />
                    </>
                  )}
                  <ellipse cx="28" cy="62" rx="5" ry="2.8" fill="#f472b6" opacity="0.55" />
                  <ellipse cx="68" cy="62" rx="5" ry="2.8" fill="#f472b6" opacity="0.55" />
                  <polygon points="48,59 45.5,62 50.5,62" fill="#ec4899" />
                  <path d="M43 65 Q48 69 53 65" fill="none" stroke="#3b1d36" strokeWidth="2" strokeLinecap="round" />
                  {/* Cozy Gold Bell Collar */}
                  <path d="M30 82 Q48 89 66 82" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
                  <circle cx="48" cy="87" r="4.2" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
                  <circle cx="48" cy="87.6" r="1" fill="#92400e" />
                  {isReady && (
                    <>
                      <text x="4" y="20" fontSize="12">❄️</text>
                      <text x="80" y="16" fontSize="12">✨</text>
                    </>
                  )}
                </svg>
              </button>
              <div className="wop-neko-bubble-body">
                <div className="wop-neko-title">
                  <span>🎅🐱 Santa Neko Companion</span>
                  <button
                    type="button"
                    className="wop-neko-voice-btn"
                    onClick={handlePlayNekoPreview}
                  >
                    🔊 Nyaa~ 🎄
                  </button>
                </div>
                <p className="wop-neko-speech">{nekoBubble}</p>
              </div>
            </div>

            {/* External Action Links */}
            <div className="wop-secondary-actions">
              <button
                type="button"
                className="wop-link-pill wop-link-pill-festive"
                onClick={() => scrollTo("wop-lite-downloads")}
              >
                🎁 {pick("Neko Desktop Lite (4 Platforms)", "Neko Desktop Lite (~18 MB)")}
              </button>
              <a href={GITHUB_RELEASE_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                🍎 {pick("macOS Full App", "macOS Full App")}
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

        {/* NEKO DESKTOP LITE (v0.3.2-lite) 4-PLATFORM HOLIDAY SHOWCASE */}
        <section
          className="wop-section wop-lite-section"
          id="wop-lite-downloads"
          aria-labelledby="wop-lite-heading"
        >
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">
              🎁 HOLIDAY RELEASE · NEKO DESKTOP LITE v0.3.2-LITE (~18–22 MIB)
            </span>
            <h2 id="wop-lite-heading">
              {pick(
                "macOS, Windows, Android Tablet & iPad ၄ မျိုးလုံးအတွက် ပေါ့ပါးသော Native App",
                "Ultra-Light Native Apps for macOS, Windows, Android Tablets & iPad"
              )}
            </h2>
            <p className="wop-sec-lead">
              {lang === "my"
                ? "Neko Ecosystem App ၆ ခုလုံး (Folio · Grid · Frame · Press · Reader · Note)၊ ဖောင့် ၁၇ မျိုး၊ Multilingual Keyboard နှင့် ဂဏန်းပေါင်းစက် အသင့်ပါဝင်ပြီး AI, Dictionaries နှင့် OCR ကို App အတွင်း 🧩 Modules မှ လိုအပ်မှ Download ထည့်သွင်းနိုင်ပါသည်။"
                : "Includes all 6 Neko Ecosystem apps, 17 Myanmar & publication fonts, OS-class Multilingual Keyboard & Calculator immediately offline — download Dictionaries (~15–23 MB), OCR (~22 MB) & Local AI (~128 MB) strictly on demand inside 🧩 Modules."}
            </p>
          </div>

          <div className="wop-lite-grid">
            {LITE_PLATFORM_DOWNLOADS.map((item) => (
              <article key={item.id} className="wop-lite-card">
                <div className="wop-lite-card-head">
                  <span className="wop-lite-ico" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="wop-lite-size-badge">{item.size}</span>
                </div>
                <h3>{item.platform}</h3>
                <div className="wop-lite-arch">{item.arch}</div>
                <span className="wop-lite-pill">{item.badge}</span>
                <p>{lang === "my" ? item.noteMy : item.noteEn}</p>
                <div className="wop-lite-actions">
                  <a href={item.url} className="wop-lite-dl-btn" rel="noreferrer">
                    ⬇ {lang === "my" ? "Download ဆွဲမည်" : `Download ${item.platform}`}
                  </a>
                  {item.secondaryUrl && (
                    <a href={item.secondaryUrl} className="wop-lite-sub-link" rel="noreferrer">
                      .msi
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="wop-lite-foot-bar">
            <span>
              🧩{" "}
              {lang === "my"
                ? "Dictionaries လိုအပ်ပါက App ဖွင့်ပြီး 🧩 Modules မှ ၁ ချက်နှိပ်ရုံဖြင့် ထည့်သွင်းနိုင်ပါသည်။"
                : "Need Dictionaries, OCR, or Local AI? Open 🧩 Modules inside Neko Desktop Lite for 1-click offline packs."}
            </span>
            <a href={GITHUB_LITE_RELEASE_URL} target="_blank" rel="noreferrer" className="wop-lite-release-link">
              🔒 {lang === "my" ? "SHA-256 & Release Notes ကြည့်မည်" : "View SHA-256 & Release Notes →"}
            </a>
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
            <span className="wop-sec-kicker">
              🎄 FREQUENTLY ASKED QUESTIONS · {FAQ_ITEMS.length} COMPLETE ANSWERS
            </span>
            <h2 id="wop-faq-heading">
              {pick("မေးလေ့ရှိသော မေးခွန်းနှင့် အဖြေများ", "Questions & Answers")}
            </h2>
            <p className="wop-sec-lead">
              {lang === "my"
                ? "Neko Desktop Lite, Dictionaries ထည့်သွင်းနည်း, iPad/Android Install, မြန်မာ Keyboard, Offline AI/OCR နှင့် ဖိုင်လုံခြုံမှုအကြောင်း အသေးစိတ် ရှာဖွေဖတ်ရှုနိုင်ပါသည်။"
                : "Everything about Neko Desktop Lite, adding Dictionaries/AI/OCR, iPad & Android setup, Myanmar Keyboard, 6 Ecosystem Apps, and 100% offline privacy."}
            </p>
          </div>

          {/* Search & Category Filter Controls */}
          <div className="wop-faq-toolbar">
            <div className="wop-faq-search-box">
              <label htmlFor="wop-faq-search" className="wop-sr-only">
                {lang === "my" ? "မေးခွန်းရှာရန်" : "Search questions and answers"}
              </label>
              <span className="wop-faq-search-ico" aria-hidden="true">
                🔍
              </span>
              <input
                id="wop-faq-search"
                type="search"
                className="wop-faq-search-input"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder={
                  lang === "my"
                    ? "မေးခွန်းရှာရန် (ဥပမာ- Dictionary, iPad, AI, Zawgyi, Lite)..."
                    : "Search Q&A (e.g. Dictionary, iPad, Lite, Keyboard, AI, OCR, .docx)…"
                }
              />
              {faqQuery && (
                <button
                  type="button"
                  className="wop-faq-clear-btn"
                  onClick={() => setFaqQuery("")}
                  aria-label="Clear FAQ search"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="wop-faq-toolbar-right">
              <span className="wop-faq-count-pill" aria-live="polite">
                {filteredFaqItems.length} / {FAQ_ITEMS.length}
              </span>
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
          </div>

          <div className="wop-faq-cats" role="group" aria-label="Filter FAQ by topic">
            {FAQ_CATEGORIES.map((cat) => {
              const count =
                cat.id === "all"
                  ? FAQ_ITEMS.length
                  : FAQ_ITEMS.filter((i) => i.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`wop-faq-cat-btn ${faqCategory === cat.id ? "active" : ""}`}
                  aria-pressed={faqCategory === cat.id}
                  onClick={() => setFaqCategory(cat.id)}
                >
                  <span aria-hidden="true">{cat.icon}</span>{" "}
                  {lang === "my" ? cat.my : cat.en}{" "}
                  <span className="wop-faq-cat-num">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="wop-faq-list">
            {filteredFaqItems.length === 0 ? (
              <div className="wop-faq-empty">
                <p>
                  {lang === "my"
                    ? `"${faqQuery}" နှင့် ကိုက်ညီသော မေးခွန်း မတွေ့ပါ — အားလုံးပြန်ကြည့်ရန် Reset နှိပ်ပါ။`
                    : `No matching questions for "${faqQuery}".`}
                </p>
                <button
                  type="button"
                  className="wop-faq-toggle-all"
                  onClick={() => {
                    setFaqQuery("");
                    setFaqCategory("all");
                  }}
                >
                  {lang === "my" ? "အားလုံးပြန်ပြမည်" : "Show all questions"}
                </button>
              </div>
            ) : (
              filteredFaqItems.map((item) => (
                <details key={item.qEn} className="wop-faq-item">
                  <summary className="wop-faq-summary">
                    <span className="wop-faq-q-text">
                      {lang === "my"
                        ? item.qMy
                        : lang === "en"
                        ? item.qEn
                        : `${item.qEn} — ${item.qMy}`}
                    </span>
                    <span className="wop-faq-tag">
                      {lang === "my" ? item.badgeMy : item.badgeEn}
                    </span>
                  </summary>
                  <div className="wop-faq-body">
                    {lang !== "my" && <p>{item.aEn}</p>}
                    {lang !== "en" && <p className="wop-faq-my">{item.aMy}</p>}
                  </div>
                </details>
              ))
            )}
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
              🍎 DESKTOP RELEASES &amp; 💝 COMMUNITY SUPPORT
            </span>
            <h2>
              {pick(
                "Desktop ဗားရှင်းသစ် စစ်ဆေးရန် နှင့် NekoFolio ကို အလှူငွေဖြင့် Support ပံ့ပိုးရန်",
                "Check Latest Desktop Releases & Support NekoFolio"
              )}
            </h2>
            <p>
              {lang === "my"
                ? "macOS, Windows, Android Tablet & iPad ဗားရှင်းအသစ် ထွက်မထွက် တိုက်ရိုက်စစ်ဆေးနိုင်ပြီး NekoFolio ဆက်လက်တိုးတက်ရန် စေတနာအလျောက် Support ပေးလိုပါက Email မှတစ်ဆင့် လှမ်းမေးမြန်းနိုင်ပါသည်။"
                : "Verify the latest Desktop & Lite installers directly from GitHub Releases, or reach out via Email if you'd like to support NekoFolio's independent development."}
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

        {/* FINAL FESTIVE CONVERSION CTA BANNER */}
        <section className="wop-section wop-cta-banner" aria-label="Start Using NekoFolio">
          <div className="wop-cta-content">
            <span className="wop-cta-holiday-badge">
              🎄 {lang === "my" ? "ပျော်ရွှင်ဖွယ် ခရစ္စမတ် ၂၀၂၆ · ၁၀၀% အခမဲ့" : "Merry Christmas & Happy Writing 2026 · 100% Free Forever"} 🎁
            </span>
            <h2>
              {pick(
                "အခမဲ့ 100% Offline စာစီစာရိုက် Studio ကို အခုပဲ စသုံးကြည့်လိုက်ပါ ✨",
                "Ready to Own Your Cozy Offline Writing Desk?"
              )}
            </h2>
            <p>
              {lang === "my"
                ? "အကောင့်ဖွင့်စရာမလို၊ လစဉ်ကြေးမရှိဘဲ မြန်မာနှင့် နိုင်ငံတကာစာရေးသူတိုင်းအတွက် ချစ်ခင်စွာ ဖန်တီးထားပါသည်။"
                : "Zero sign-up, zero cloud lock-in, full Word/Excel/PowerPoint compatibility, and 100% offline freedom on every device you own."}
            </p>
            <div className="wop-cta-actions">
              <button
                type="button"
                className={`wop-launch-btn wop-cta-primary ${canLaunchEditor ? "unlocked" : "locked"}`}
                onClick={() => {
                  if (canLaunchEditor) onLaunchStudio();
                  else scrollTo("wop-download-console");
                }}
              >
                {isReady
                  ? `✨ ${lang === "my" ? "NekoFolio ဖွင့်မည် (Offline ✓)" : "Open NekoFolio Now (100% Offline)"}`
                  : canLaunchEditor
                  ? `⚡ ${lang === "my" ? "Web Studio ချက်ချင်းဖွင့်မည်" : "Open Web Studio Now"}`
                  : `⬇ ${lang === "my" ? `ဒေါင်းနေဆဲ — ${roundedPct}%` : `Downloading Offline Pack — ${roundedPct}%`}`}
              </button>
              <a href={GITHUB_LITE_RELEASE_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                🎁 Neko Desktop Lite (v0.3.2)
              </a>
              <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="wop-link-pill">
                ⭐ Star on GitHub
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
        <div className="wop-footer-holiday-line">
          🎄 {lang === "my" ? "ပျော်ရွှင်ဖွယ် ခရစ္စမတ်နှင့် နှစ်သစ်ဖြစ်ပါစေ ✨" : "Warm Christmas Wishes & Peaceful Offline Writing ❄️"} 🎁
        </div>
        <div>
          <strong>NekoFolio</strong> <span className="wop-alpha-tag">v0.3.2</span> ·{" "}
          {lang === "my"
            ? "Neko Ecosystem & Desktop Lite · Htet (She/Her) မှ မြန်မာနှင့် နိုင်ငံတကာအတွက် ဖန်တီးထားပါသည် 🎀🐱🏳️‍⚧️"
            : "Neko Ecosystem & Desktop Lite · Crafted in Myanmar by Htet (She/Her) 🎀🐱🏳️‍⚧️"}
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
          <a href={GITHUB_LITE_RELEASE_URL} target="_blank" rel="noreferrer">
            🎁 Desktop Lite (4 OS)
          </a>
          <span>·</span>
          <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
            GitHub Repo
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
