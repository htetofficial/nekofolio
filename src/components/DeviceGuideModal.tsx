import { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Laptop,
  Tablet,
  Smartphone,
  Monitor,
  Keyboard,
  Maximize2,
  Search,
  Sparkles,
  WifiOff,
  CheckCircle2,
  Compass,
  Settings,
} from "lucide-react";
import { detectHostOs, type AdaptiveDisplayMetrics } from "../services/displayAdaptive";
import { isTauriRuntime } from "../services/runtime";

export type DetectedDeviceKind =
  | "ipad"
  | "iphone"
  | "macos-desktop"
  | "macos-web"
  | "windows"
  | "android-tablet"
  | "android-phone"
  | "linux";

interface DeviceGuideInfo {
  kind: DetectedDeviceKind;
  detectedLabelEn: string;
  detectedLabelMy: string;
  badge: string;
  browserName: string;
  isStandalonePwa: boolean;
  isTouch: boolean;
  viewportLabel: string;
}

interface DeviceGuideContent {
  titleEn: string;
  titleMy: string;
  subtitleEn: string;
  subtitleMy: string;
  cards: Array<{
    icon: string;
    headingEn: string;
    headingMy: string;
    bulletsEn: string[];
    bulletsMy: string[];
  }>;
  shortcuts: Array<{ keys: string; labelEn: string; labelMy: string }>;
}

function detectBrowserName(): string {
  if (typeof navigator === "undefined") return "Browser";
  const ua = navigator.userAgent || "";
  if (isTauriRuntime()) return "NekoFolio Native App";
  if (/Edg\//i.test(ua)) return "Microsoft Edge";
  if (/SamsungBrowser/i.test(ua)) return "Samsung Internet";
  if (/CriOS|Chrome/i.test(ua) && !/Edg\//i.test(ua)) return "Google Chrome";
  if (/FxiOS|Firefox/i.test(ua)) return "Firefox";
  if (/Safari/i.test(ua)) return "Apple Safari";
  return "Web Browser";
}

export function detectCurrentDeviceGuideInfo(
  metrics: AdaptiveDisplayMetrics
): DeviceGuideInfo {
  const hostOs = metrics.hostOs || detectHostOs();
  const isDesktop = isTauriRuntime();
  const browserName = detectBrowserName();
  const isStandalonePwa =
    typeof window !== "undefined" &&
    (Boolean(window.matchMedia?.("(display-mode: standalone)").matches) ||
      Boolean((navigator as unknown as { standalone?: boolean }).standalone));
  const vw = metrics.width || (typeof window !== "undefined" ? window.innerWidth : 1280);
  const vh = metrics.height || (typeof window !== "undefined" ? window.innerHeight : 800);

  let kind: DetectedDeviceKind = "macos-web";
  let detectedLabelEn = "Mac Web Studio";
  let detectedLabelMy = "Apple Mac (Web ဗားရှင်း)";
  let badge = "💻 macOS Web";

  if (isDesktop && hostOs === "macos") {
    kind = "macos-desktop";
    detectedLabelEn = "Apple Mac · Native Desktop App";
    detectedLabelMy = "Apple Mac · Desktop App (.dmg)";
    badge = "🍎 macOS Desktop";
  } else if (hostOs === "ipados") {
    kind = "ipad";
    const tierTxt =
      metrics.tabletTier === "mini"
        ? "Compact / Portrait"
        : metrics.tabletTier === "pro"
        ? "iPad Pro Wide"
        : "iPad Standard";
    detectedLabelEn = `Apple iPad (iPadOS · ${tierTxt})`;
    detectedLabelMy = `Apple iPad (${tierTxt} · Touch UI)`;
    badge = "📱 Apple iPad";
  } else if (hostOs === "ios") {
    kind = "iphone";
    detectedLabelEn = "Apple iPhone (iOS)";
    detectedLabelMy = "Apple iPhone (iOS Touch UI)";
    badge = "📱 iPhone";
  } else if (hostOs === "windows") {
    kind = "windows";
    detectedLabelEn = isDesktop ? "Windows Desktop App" : "Windows PC / Laptop";
    detectedLabelMy = "Windows ကွန်ပျူတာ / Laptop";
    badge = "🪟 Windows";
  } else if (hostOs === "android") {
    const isTablet = metrics.profile === "tablet" || Math.min(vw, vh) >= 600;
    if (isTablet) {
      kind = "android-tablet";
      detectedLabelEn = "Android Tablet";
      detectedLabelMy = "Android Tablet (Touch UI)";
      badge = "📱 Android Tablet";
    } else {
      kind = "android-phone";
      detectedLabelEn = "Android Phone";
      detectedLabelMy = "Android ဖုန်း (Mobile UI)";
      badge = "📱 Android Phone";
    }
  } else if (hostOs === "linux") {
    kind = "linux";
    detectedLabelEn = "Linux / Chromebook";
    detectedLabelMy = "Linux / Chromebook";
    badge = "🐧 Linux";
  } else {
    kind = "macos-web";
    detectedLabelEn = "Apple Mac (Web Browser)";
    detectedLabelMy = "Apple Mac (Web ဘရောက်ဆာ)";
    badge = "💻 macOS Web";
  }

  return {
    kind,
    detectedLabelEn,
    detectedLabelMy,
    badge,
    browserName,
    isStandalonePwa,
    isTouch: metrics.isTouchFriendly,
    viewportLabel: `${vw}×${vh} (${metrics.isPortrait ? "Portrait" : "Landscape"})`,
  };
}

const GUIDE_LIBRARY: Record<DetectedDeviceKind, DeviceGuideContent> = {
  ipad: {
    titleEn: "Apple iPad Studio Guide",
    titleMy: "Apple iPad အတွက် အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn:
      "Tailored for iPad 7th–10th Gen, iPad Mini, Air & Pro in Safari, Home Screen PWA, Split View, and Magic Keyboard.",
    subtitleMy:
      "iPad 7th–10th Gen, Mini, Air နဲ့ Pro တို့မှာ Safari, Home Screen App, Split View နဲ့ Keyboard တွဲသုံးဖို့ အကောင်းဆုံးလမ်းညွှန်ပါ။",
    cards: [
      {
        icon: "✨",
        headingEn: "Built-in Bottom Editing Dock (No OS Menu Clash)",
        headingMy: "အောက်ခြေ Built-in Editing Dock (System Menu နဲ့ မထပ်စေရန်)",
        bulletsEn: [
          "Select any text and use NekoFolio's blue-outlined bottom Editing Dock for Cut, Copy, Paste, Bold/Italic/Underline, Highlight, Offline EN↔MY Define, WordNet Synonyms, and Paraphrase.",
          "Tap the sticky blue '⋯ More' button anytime to open NekoFolio's full 2-column Edit & Tools popover cleanly centered on screen.",
          "When your iPad on-screen keyboard opens, the Editing Dock glides right above the keyboard automatically.",
        ],
        bulletsMy: [
          "စာသား Select လုပ်လိုက်တာနဲ့ iPadOS bar နဲ့မထပ်ဘဲ အောက်ခြေ Editing Dock မှာ Cut, Copy, Paste, B/I/U, Define (EN↔MY), Synonyms နဲ့ Paraphrase ချက်ချင်းသုံးနိုင်ပါတယ်။",
          "ညာဘက်အစွန်းက အပြာရောင် '⋯ More' ခလုတ်ကိုနှိပ်ပြီး Built-in Edit Menu အပြည့်အစုံကို ၁ ချက်တည်း ဖွင့်နိုင်ပါတယ်။",
          "On-screen Keyboard တက်လာတဲ့အခါ Editing Dock က Keyboard အပေါ်မှာ အလိုအလျောက် ကပ်လိုက်ပေးပါတယ်။",
        ],
      },
      {
        icon: "⛶",
        headingEn: "True Full Display & Add to Home Screen",
        headingMy: "မျက်နှာပြင်အပြည့် (Full Display) နှင့် Home Screen ထည့်နည်း",
        bulletsEn: [
          "Tap the ⛶ Full Display icon in the bottom Status Bar or Zen HUD to expand edge-to-edge; tap 'Exit Full Display' at top-right or press Esc anytime.",
          "Pro Tip: Tap Safari's Share icon → 'Add to Home Screen'. Launching from Home Screen removes Safari tabs/bars AND prevents iPadOS 7-day offline cache eviction!",
        ],
        bulletsMy: [
          "အောက်ခြေ Status Bar သို့မဟုတ် Zen HUD ထဲက ⛶ ခလုတ်ကိုနှိပ်ပြီး မျက်နှာပြင်အပြည့် သုံးနိုင်ကာ ညာဘက်အပေါ်က 'Exit Full Display' ခလုတ်နဲ့ အလွယ်တကူ ပြန်ထွက်နိုင်ပါတယ်။",
          "အကြံပြုချက် — Safari Share ခလုတ် → 'Add to Home Screen' လုပ်ထားရင် App အစစ်လို မျက်နှာပြင်အပြည့်ဖြစ်ပြီး iPadOS 7-day cache ဖျက်မှုကနေပါ ကာကွယ်ပေးပါတယ်။",
        ],
      },
      {
        icon: "📶",
        headingEn: "Smart Offline & 3 GB RAM Safety (iPad 7th Gen Ready)",
        headingMy: "Offline စနစ်နှင့် iPad 3 GB RAM ဘေးကင်းရေး",
        bulletsEn: [
          "You can enter the Core Editor immediately while online — Tier 1 (11.7 MB Core + 17 Fonts) & Tier 2 (5 Dictionaries + Myanmar Spellcheck) sync quietly in background.",
          "Heavy Tier 3 (~156 MB OCR + Local AI) auto-pauses on constrained iPads to prevent Safari reloads; tap 'Download Heavy Packs' on the Portal only if needed.",
        ],
        bulletsMy: [
          "အွန်လိုင်းရှိနေရင် Tier 1 (11.7 MB) မပြီးခင်ကတည်းက Editor ချက်ချင်းဝင်ရေးနိုင်ပြီး ဖောင့် ၁၇ မျိုးနဲ့ အဘိဓာန် ၅ မျိုးက နောက်ကွယ်မှာ အလိုအလျောက် သိမ်းပေးပါတယ်။",
          "ဖိုင်ကြီးတဲ့ Tier 3 (~156 MB OCR + Local AI) ကို RAM 3 GB iPad တွေ မလေးစေဖို့ အလိုအလျောက် ခဏရပ်ထားပေးပြီး လိုမှ ၁ ချက်နှိပ် ဒေါင်းလုဒ်လုပ်နိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "⌘F", labelEn: "Find & Highlight Studio", labelMy: "စာရှာရန် (Live Highlight)" },
      { keys: "⌘H", labelEn: "Find & Replace Studio", labelMy: "ရှာ၍ အစားထိုးရန်" },
      { keys: "⌘S", labelEn: "Save Document", labelMy: "စာဖိုင်သိမ်းရန်" },
      { keys: "⌘B / ⌘I / ⌘U", labelEn: "Bold / Italic / Underline", labelMy: "စာလုံးမည်း / စောင်း / မျဉ်းတား" },
      { keys: "Esc", labelEn: "Exit Zen / Full Display", labelMy: "Zen / Full Display မှ ထွက်ရန်" },
    ],
  },
  iphone: {
    titleEn: "Apple iPhone Writing Guide",
    titleMy: "Apple iPhone အတွက် အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "Thumb-friendly bottom menus, safe-area layout, and Home Screen PWA Full Display for iOS Safari.",
    subtitleMy: "လက်မတစ်ချောင်းတည်းနဲ့ အလွယ်တကူသုံးနိုင်တဲ့ Bottom Sheet Menu နဲ့ iPhone PWA လမ်းညွှန်ပါ။",
    cards: [
      {
        icon: "📱",
        headingEn: "Thumb-Friendly Bottom Menu & Quick Dock",
        headingMy: "အောက်ခြေ Menu နှင့် Built-in Editing Dock",
        bulletsEn: [
          "Tap 'Menu' in the top-left bar to open all File, Edit, Insert, View, Tools & Help actions in a smooth thumb-friendly bottom sheet.",
          "Swipe the bottom Editing Dock horizontally for Cut, Copy, Paste, Define, Synonyms, and tap '⋯ More' for all editing tools.",
        ],
        bulletsMy: [
          "ဘယ်ဘက်အပေါ်က 'Menu' ခလုတ်ကိုနှိပ်ပြီး File/Edit/Insert/View အားလုံးကို အောက်ခြေ Bottom Sheet နဲ့ လွယ်ကူစွာ သုံးနိုင်ပါတယ်။",
          "အောက်ခြေ Editing Dock ကို ဘယ်/ညာဆွဲပြီး Cut, Copy, Paste, Define နဲ့ '⋯ More' ကို ချက်ချင်းသုံးနိုင်ပါတယ်။",
        ],
      },
      {
        icon: "⛶",
        headingEn: "Full Display on iPhone",
        headingMy: "iPhone မှာ မျက်နှာပြင်အပြည့် သုံးနည်း",
        bulletsEn: [
          "Tap ⛶ Full Display in the Status Bar for immersive full-viewport writing (Apple restricts standard Fullscreen API on iPhone Safari).",
          "For true edge-to-edge full screen without Safari address bars, tap Share → 'Add to Home Screen'.",
        ],
        bulletsMy: [
          "Status Bar ထဲက ⛶ ခလုတ်နှိပ်ပြီး Immersive Full Display သုံးနိုင်ပါတယ်။",
          "Safari Address Bar လုံးဝမပါတဲ့ မျက်နှာပြင်အပြည့်အတွက် Share → 'Add to Home Screen' ထည့်ပြီး ဖွင့်ပါ။",
        ],
      },
    ],
    shortcuts: [
      { keys: "Tap ⋯ More", labelEn: "Open Built-in Actions", labelMy: "Built-in တည်းဖြတ်မီနူးဖွင့်ရန်" },
      { keys: "Swipe Bar", labelEn: "Scroll Status & Dock Tools", labelMy: "Status Bar နှင့် Dock ဆွဲကြည့်ရန်" },
      { keys: "Tap 🧘", labelEn: "Calm Zen Writing Mode", labelMy: "Zen Mode ဝင်ရန်" },
    ],
  },
  "macos-desktop": {
    titleEn: "macOS Native Desktop App Guide",
    titleMy: "macOS Desktop App (.dmg) အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "100% native offline power: 5 SQLite dictionaries (304 MB), local SmolLM2-360M AI, Typst/Pandoc publishing & Finder integration.",
    subtitleMy: "အင်တာနက်လုံးဝမလိုဘဲ SQLite အဘိဓာန် ၅ မျိုး၊ SmolLM2 Local AI၊ Typst/Pandoc နဲ့ Finder ချိတ်ဆက်သုံးနိုင်ပါတယ်။",
    cards: [
      {
        icon: "🔍",
        headingEn: "Supercharged Find & Replace Studio",
        headingMy: "အဆင့်မြင့် Find & Replace Studio",
        bulletsEn: [
          "Press ⌘F for live inline match highlighting (with Myanmar Smart Unicode normalization, Regex, Whole Word, In-Selection, and clickable Match List).",
          "Press ⌘H to expand Replace with Preserve Case and single-step ⌘Z Undo across Replace All.",
        ],
        bulletsMy: [
          "⌘F နှိပ်ပြီး စာရွက်ပေါ်တိုက်ရိုက် Highlight ပြတဲ့ Find Studio (မြန်မာ Unicode Smart Match, Regex, Whole Word, Match List) ကို သုံးနိုင်ပါတယ်။",
          "⌘H နှိပ်ပြီး Replace / Replace All လုပ်နိုင်ကာ ⌘Z တစ်ချက်တည်းနဲ့ ပြန် Undo လုပ်နိုင်ပါတယ်။",
        ],
      },
      {
        icon: "🖥️",
        headingEn: "Native Full Display & Calm Zen Sanctuary",
        headingMy: "macOS Full Display နှင့် Zen Mode",
        bulletsEn: [
          "Click ⛶ Full Display in the Status Bar (or press F11) to enter native macOS window fullscreen; hover top-right or press Esc to exit.",
          "Open Zen Mode for a clean borderless canvas with Cream/Sepia/Night tones, Narrow/Book/Wide reading width, Typewriter centering, and Focus spotlight.",
        ],
        bulletsMy: [
          "Status Bar ထဲက ⛶ (သို့ F11) နဲ့ macOS Native Fullscreen ဝင်နိုင်ပြီး ညာဘက်အပေါ်က 'Exit Full Display' သို့ Esc နဲ့ ပြန်ထွက်နိုင်ပါတယ်။",
          "Zen Mode မှာ Cream/Sepia/Night အရောင်၊ စာကြောင်းအကျယ် (Narrow/Book/Wide) နဲ့ Typewriter/Focus စနစ်တွေနဲ့ အေးအေးဆေးဆေး ရေးနိုင်ပါတယ်။",
        ],
      },
      {
        icon: "📂",
        headingEn: "Native macOS Desktop Superpowers",
        headingMy: "macOS Desktop သီးသန့် စွမ်းဆောင်ရည်များ",
        bulletsEn: [
          "Right-click any .docx, .odt, .rtf, .md, or .txt file in Finder → Open With → NekoFolio.",
          "Bundled Typst, Pandoc & Wordcraft CLI export print-ready PDF, DOCX, and validated EPUB 3.3 completely offline.",
        ],
        bulletsMy: [
          "macOS Finder ထဲက .docx, .odt, .rtf, .md, .txt ဖိုင်တွေကို Right-Click → Open With → NekoFolio ဖြင့် တိုက်ရိုက်ဖွင့်နိုင်ပါတယ်။",
          "Typst, Pandoc နဲ့ Wordcraft CLI တို့ပါဝင်လို့ PDF, DOCX, EPUB 3.3 စာအုပ်တွေကို 100% Offline ထုတ်နိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "⌘F / ⌘H", labelEn: "Find / Find & Replace Studio", labelMy: "စာရှာ / အစားထိုး Studio" },
      { keys: "⌘S / ⇧⌘S", labelEn: "Save / Save As .DOCX", labelMy: "သိမ်းရန် / .DOCX သိမ်းရန်" },
      { keys: "F11 / ⇧⌘F", labelEn: "Toggle Full Display", labelMy: "မျက်နှာပြင်အပြည့် အဖွင့်/အပိတ်" },
      { keys: "⌥⌘D", labelEn: "Voice Dictation", labelMy: "အသံဖြင့် စာရိုက်ရန်" },
      { keys: "⌘/", labelEn: "All 43 Shortcuts", labelMy: "Shortcut ၄၃ မျိုးကြည့်ရန်" },
    ],
  },
  "macos-web": {
    titleEn: "Apple Mac (Web Browser) Guide",
    titleMy: "Apple Mac (Web ဗားရှင်း) အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "Full Smart Delta Offline PWA on Safari, Chrome & Firefox with desktop shortcuts, rich Status Bar, and True Fullscreen.",
    subtitleMy: "Safari, Chrome နဲ့ Firefox တို့မှာ Offline PWA အဖြစ် Desktop Shortcut များ၊ Status Bar အပြည့်အစုံနဲ့ သုံးနိုင်ပါတယ်။",
    cards: [
      {
        icon: "🔍",
        headingEn: "Find & Replace + Rich Bottom Status Bar",
        headingMy: "Find & Replace Studio နှင့် အောက်ခြေ Status Bar",
        bulletsEn: [
          "Press ⌘F (Find) or ⌘H (Replace) for live inline highlights, Myanmar Smart Unicode matching, Regex, Quick Presets, and clickable match previews.",
          "The bottom Status Bar gives 1-click access to Page Jump, Margins, +Page, Word Count, MY+EN Proofing, A11y check, Save, Reading Comfort, Zen Mode, Full Display, and Zoom.",
        ],
        bulletsMy: [
          "⌘F (ရှာရန်) သို့ ⌘H (အစားထိုးရန်) နဲ့ Live Highlight, မြန်မာ Smart Match, Regex နဲ့ Quick Presets တွေကို သုံးနိုင်ပါတယ်။",
          "အောက်ခြေ Status Bar ကနေ Page Jump, Margins, +Page, Word Count, MY+EN OK, Save, Comfort, Zen, Full Display နဲ့ Zoom တွေကို ၁ ချက်နှိပ် သုံးနိုင်ပါတယ်။",
        ],
      },
      {
        icon: "⛶",
        headingEn: "Browser Full Display & Offline PWA",
        headingMy: "Browser မျက်နှာပြင်အပြည့် နှင့် Offline သိမ်းဆည်းမှု",
        bulletsEn: [
          "Click ⛶ Full Display in the Status Bar (or press F11 / ⇧⌘F) to request native Browser Fullscreen; exit cleanly with the floating top-right Exit pill or Esc.",
          "Once Tier 1–2 sync finishes, NekoFolio opens 100% offline with SHA-256 verified Smart Delta updates.",
        ],
        bulletsMy: [
          "Status Bar ထဲက ⛶ (သို့ F11 / ⇧⌘F) နှိပ်ပြီး Browser Fullscreen ဝင်နိုင်ကာ ညာဘက်အပေါ်က Exit ခလုတ် သို့ Esc နဲ့ အလွယ်တကူ ပြန်ထွက်နိုင်ပါတယ်။",
          "Smart Delta Offline Cache ပြီးတာနဲ့ အင်တာနက်မရှိချိန်လည်း 100% ဖွင့်ရေးနိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "⌘F / ⌘H", labelEn: "Find / Find & Replace Studio", labelMy: "စာရှာ / အစားထိုး Studio" },
      { keys: "F11 / ⇧⌘F", labelEn: "Full Display Mode", labelMy: "မျက်နှာပြင်အပြည့်" },
      { keys: "⌘S", labelEn: "Save Locally (IndexedDB)", labelMy: "စာဖိုင်သိမ်းရန်" },
      { keys: "⌘Enter", labelEn: "Insert Page Break", labelMy: "စာမျက်နှာအသစ်ခွဲရန်" },
      { keys: "⌘/", labelEn: "All Keyboard Shortcuts", labelMy: "Shortcut အားလုံးကြည့်ရန်" },
    ],
  },
  windows: {
    titleEn: "Windows PC & Laptop Guide",
    titleMy: "Windows ကွန်ပျူတာ / Laptop အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "Automatically uses Windows Ctrl shortcuts, crisp Fluent spacing, Edge/Chrome PWA install, and F11 Full Display.",
    subtitleMy: "Windows Ctrl shortcut များ၊ Edge/Chrome App Install နဲ့ F11 မျက်နှာပြင်အပြည့်စနစ်တို့ကို အလိုအလျောက် ချိန်ညှိပေးထားပါတယ်။",
    cards: [
      {
        icon: "⌨️",
        headingEn: "Windows Shortcuts & Find/Replace Studio",
        headingMy: "Windows Ctrl Shortcut များနှင့် Find & Replace",
        bulletsEn: [
          "Press Ctrl+F to find with live highlights or Ctrl+H to Find & Replace with Regex, Whole Word, Preserve Case, and Myanmar Smart Unicode matching.",
          "All menu shortcuts automatically display Windows notation (Ctrl+S, Ctrl+Z, Ctrl+Enter, Ctrl+/).",
        ],
        bulletsMy: [
          "Ctrl+F နဲ့ Live Highlight စာရှာနိုင်ပြီး Ctrl+H နဲ့ Regex, Whole Word, Preserve Case, မြန်မာ Smart Match ပါတဲ့ Replace Studio ကို ဖွင့်နိုင်ပါတယ်။",
          "မီနူးအားလုံးမှာ Windows Ctrl Shortcut တွေကို အလိုအလျောက် ပြပေးထားပါတယ်။",
        ],
      },
      {
        icon: "🪟",
        headingEn: "Install as Standalone Windows App & Full Display",
        headingMy: "Windows App အဖြစ် ထည့်သွင်းခြင်းနှင့် Full Display",
        bulletsEn: [
          "In Chrome or Microsoft Edge, click the Install App icon in the address bar so NekoFolio runs in its own borderless Windows window offline.",
          "Click ⛶ Full Display in the Status Bar or press F11 for edge-to-edge writing; click the top-right Exit pill or press Esc to return.",
        ],
        bulletsMy: [
          "Chrome သို့ Edge Address Bar ညာဘက်က Install App icon ကိုနှိပ်ထားရင် NekoFolio ကို Windows Desktop App လို သီးသန့် Window နဲ့ Offline သုံးနိုင်ပါတယ်။",
          "Status Bar ထဲက ⛶ (သို့ F11) နဲ့ Full Display ဝင်နိုင်ပြီး ညာဘက်အပေါ်က Exit ခလုတ် သို့ Esc နဲ့ ပြန်ထွက်နိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "Ctrl+F / Ctrl+H", labelEn: "Find / Find & Replace", labelMy: "စာရှာ / အစားထိုးရန်" },
      { keys: "F11 / Ctrl+Shift+F", labelEn: "Full Display Mode", labelMy: "မျက်နှာပြင်အပြည့်" },
      { keys: "Ctrl+S", labelEn: "Save Document", labelMy: "စာဖိုင်သိမ်းရန်" },
      { keys: "Ctrl+Enter", labelEn: "Insert Page Break", labelMy: "စာမျက်နှာခွဲရန်" },
      { keys: "Ctrl+/", labelEn: "All Shortcuts", labelMy: "Shortcut အားလုံး" },
    ],
  },
  "android-tablet": {
    titleEn: "Android Tablet Studio Guide",
    titleMy: "Android Tablet အတွက် အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "Multi-size touch ergonomics, keyboard-aware bottom Editing Dock, Chrome PWA install, and Full Display.",
    subtitleMy: "Android Tablet အရွယ်အစားမျိုးစုံ၊ Keyboard-aware Editing Dock၊ Chrome PWA Install နဲ့ Full Display လမ်းညွှန်ပါ။",
    cards: [
      {
        icon: "✨",
        headingEn: "Built-in Editing Dock & Fullscreen Writing",
        headingMy: "Built-in Editing Dock နှင့် မျက်နှာပြင်အပြည့်",
        bulletsEn: [
          "Select text to turn the bottom Editing Dock into your Cut, Copy, Paste, Highlight, Dictionary, Synonyms, and '⋯ More' hub — riding smoothly above Gboard/Samsung Keyboard.",
          "Tap ⛶ Full Display in the Status Bar to request native Android Chrome fullscreen; tap the floating top-right Exit pill anytime.",
        ],
        bulletsMy: [
          "စာသား Select လုပ်လိုက်ရင် အောက်ခြေ Editing Dock မှာ Cut, Copy, Paste, Define, Synonyms နဲ့ '⋯ More' ချက်ချင်းပေါ်ပြီး Keyboard အပေါ်မှာ ကပ်လိုက်ပေးပါတယ်။",
          "Status Bar ထဲက ⛶ ခလုတ်နဲ့ Android Chrome Fullscreen ဝင်နိုင်ပြီး ညာဘက်အပေါ် Exit ခလုတ်နဲ့ အလွယ်တကူ ထွက်နိုင်ပါတယ်။",
        ],
      },
      {
        icon: "📲",
        headingEn: "Install Offline App on Android",
        headingMy: "Android မှာ Offline App အဖြစ် ထည့်နည်း",
        bulletsEn: [
          "Tap Chrome menu (⋮) → 'Install app' (or 'Add to Home screen') for instant offline launch with zero browser bars.",
          "Swipe the Status Bar left/right to reach Word Count, MY+EN Proofing, Reading Comfort, Zen Mode, and Zoom.",
        ],
        bulletsMy: [
          "Chrome Menu (⋮) → 'Install app' နှိပ်ထားရင် Browser bar မပါဘဲ Android App တစ်ခုလို 100% Offline ဖွင့်သုံးနိုင်ပါတယ်။",
          "အောက်ခြေ Status Bar ကို ဘယ်/ညာဆွဲပြီး Word Count, MY+EN OK, Comfort, Zen နဲ့ Zoom တွေကို သုံးနိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "Ctrl+F / Ctrl+H", labelEn: "Find / Replace (Bluetooth KB)", labelMy: "စာရှာ / အစားထိုး (Keyboard)" },
      { keys: "Tap ⋯ More", labelEn: "Built-in Edit & Tools Menu", labelMy: "Built-in တည်းဖြတ်မီနူး" },
      { keys: "Tap ⛶", labelEn: "Android Full Display", labelMy: "မျက်နှာပြင်အပြည့်" },
    ],
  },
  "android-phone": {
    titleEn: "Android Phone Writing Guide",
    titleMy: "Android ဖုန်းအတွက် အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "Compact single-column canvas, thumb-friendly bottom Menu sheet, keyboard-aware Editing Dock & Fullscreen.",
    subtitleMy: "ဖုန်းစခရင်နဲ့ အံဝင်ခွင်ကျ စာရွက်၊ အောက်ခြေ Menu Sheet၊ Keyboard-aware Editing Dock နဲ့ Fullscreen လမ်းညွှန်ပါ။",
    cards: [
      {
        icon: "📱",
        headingEn: "One-Handed Mobile Writing",
        headingMy: "ဖုန်းပေါ်မှာ လွယ်ကူစွာ စာရေးနည်း",
        bulletsEn: [
          "Tap 'Menu' at top-left for the slide-up Bottom Sheet menu, and swipe the bottom Editing Dock for Cut, Copy, Paste, Define, and '⋯ More'.",
          "Tap ⛶ Full Display in the Status Bar for full-screen Android Chrome writing, or install via Chrome ⋮ → 'Install app'.",
        ],
        bulletsMy: [
          "ဘယ်ဘက်အပေါ် 'Menu' နဲ့ Bottom Sheet ဖွင့်နိုင်ပြီး အောက်ခြေ Editing Dock ကို ဘယ်/ညာဆွဲကာ Cut/Copy/Paste/Define နဲ့ '⋯ More' သုံးနိုင်ပါတယ်။",
          "Status Bar က ⛶ နဲ့ Full Display ဝင်နိုင်ပြီး Chrome ⋮ → 'Install app' နဲ့ App အဖြစ် ထည့်ထားနိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "Tap Menu", labelEn: "Open All Studio Commands", labelMy: "Studio မီနူးအားလုံးဖွင့်ရန်" },
      { keys: "Tap ⋯ More", labelEn: "Built-in Selection Menu", labelMy: "Built-in တည်းဖြတ်မီနူး" },
      { keys: "Tap ⛶", labelEn: "Full Display Mode", labelMy: "မျက်နှာပြင်အပြည့်" },
    ],
  },
  linux: {
    titleEn: "Linux / Chromebook Web Studio Guide",
    titleMy: "Linux / Chromebook အသုံးပြုနည်းလမ်းညွှန်",
    subtitleEn: "Standard Ctrl shortcuts, full Find & Replace Studio, Smart Delta Offline PWA, and F11 Full Display.",
    subtitleMy: "Ctrl Shortcut များ၊ Find & Replace Studio၊ Offline PWA နဲ့ F11 မျက်နှာပြင်အပြည့် လမ်းညွှန်ပါ။",
    cards: [
      {
        icon: "🐧",
        headingEn: "Full Desktop Web Capabilities",
        headingMy: "Desktop Web စွမ်းဆောင်ရည်အပြည့်",
        bulletsEn: [
          "Use Ctrl+F / Ctrl+H for live Find & Replace with Regex & Myanmar Smart Unicode normalization.",
          "Press F11 or click ⛶ in the Status Bar for Full Display; press Esc or click the top-right Exit pill to return.",
        ],
        bulletsMy: [
          "Ctrl+F / Ctrl+H နဲ့ Regex, မြန်မာ Smart Match ပါတဲ့ Find & Replace ကို သုံးနိုင်ပါတယ်။",
          "F11 သို့ Status Bar ထဲက ⛶ နဲ့ Full Display ဝင်နိုင်ပြီး Esc သို့ ညာဘက်အပေါ် Exit ခလုတ်နဲ့ ပြန်ထွက်နိုင်ပါတယ်။",
        ],
      },
    ],
    shortcuts: [
      { keys: "Ctrl+F / Ctrl+H", labelEn: "Find / Replace Studio", labelMy: "စာရှာ / အစားထိုး" },
      { keys: "F11", labelEn: "Full Display", labelMy: "မျက်နှာပြင်အပြည့်" },
      { keys: "Ctrl+S", labelEn: "Save Document", labelMy: "စာဖိုင်သိမ်းရန်" },
    ],
  },
};

const DEVICE_TABS: Array<{ kind: DetectedDeviceKind; label: string }> = [
  { kind: "ipad", label: "iPad" },
  { kind: "iphone", label: "iPhone" },
  { kind: "macos-desktop", label: "Mac App" },
  { kind: "macos-web", label: "Mac Web" },
  { kind: "windows", label: "Windows" },
  { kind: "android-tablet", label: "Android Tab" },
  { kind: "android-phone", label: "Android Phone" },
];

interface DeviceGuideModalProps {
  open: boolean;
  metrics: AdaptiveDisplayMetrics;
  onClose: () => void;
  onTryFindReplace: () => void;
  onTryZenMode: () => void;
  onTryFullDisplay: () => void;
  onOpenSettings: () => void;
}

export function DeviceGuideModal({
  open,
  metrics,
  onClose,
  onTryFindReplace,
  onTryZenMode,
  onTryFullDisplay,
  onOpenSettings,
}: DeviceGuideModalProps) {
  const detected = useMemo(() => detectCurrentDeviceGuideInfo(metrics), [metrics]);
  const [selectedKind, setSelectedKind] = useState<DetectedDeviceKind>(detected.kind);
  const [lang, setLang] = useState<"both" | "my" | "en">("both");
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedKind(detected.kind);
    }
  }, [open, detected.kind]);

  // Native <dialog closedby="any"> lifecycle + Safari 15.0-15.3 & light-dismiss fallbacks
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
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
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    // Safari / fallback light-dismiss when native closedBy is unavailable (modern-web-guidance: dialog)
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        if (typeof dialog.close === "function") dialog.close();
        else {
          dialog.removeAttribute("open");
          onClose();
        }
      }
    };
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onClose]);

  const guide = GUIDE_LIBRARY[selectedKind] || GUIDE_LIBRARY["macos-web"];
  const isViewingDetected = selectedKind === detected.kind;

  const DeviceIcon =
    selectedKind === "ipad" || selectedKind === "android-tablet"
      ? Tablet
      : selectedKind === "iphone" || selectedKind === "android-phone"
      ? Smartphone
      : selectedKind === "windows"
      ? Monitor
      : Laptop;

  return (
    <dialog
      ref={dialogRef}
      className="nf-device-guide-dialog"
      aria-labelledby="nf-device-guide-title"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="nf-dg-shell">
        <header className="nf-dg-head">
          <div className="nf-dg-head-left">
            <div className="nf-dg-icon-badge" aria-hidden="true">
              <DeviceIcon size={20} />
            </div>
            <div>
              <div className="nf-dg-kicker">
                <Compass size={12} /> USER GUIDE FOR THIS DEVICE · သင့်စက်အတွက် လမ်းညွှန်
              </div>
              <h1 id="nf-device-guide-title" className="nf-dg-title">
                {lang === "my" ? guide.titleMy : guide.titleEn}
              </h1>
            </div>
          </div>

          <div className="nf-dg-head-actions">
            <div className="nf-dg-lang-seg" role="group" aria-label="Guide Language">
              {(
                [
                  ["both", "Both"],
                  ["my", "မြန်မာ"],
                  ["en", "EN"],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  className={lang === id ? "active" : ""}
                  onClick={() => setLang(id)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="nf-dg-close-btn"
              onClick={onClose}
              aria-label="Close Device Guide"
              autoFocus
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Live Detected Device Summary Banner */}
        <div className="nf-dg-detect-banner">
          <div className="nf-dg-detect-main">
            <span className="nf-dg-detect-pill">
              <CheckCircle2 size={13} /> Detected Device · ခန့်မှန်းတွေ့ရှိသောစက်
            </span>
            <strong>{detected.detectedLabelEn}</strong>
            <span className="nf-dg-detect-my">{detected.detectedLabelMy}</span>
          </div>
          <div className="nf-dg-detect-meta">
            <span>{detected.browserName}</span>
            <span>·</span>
            <span>{detected.viewportLabel}</span>
            <span>·</span>
            <span>{detected.isTouch ? "Touch + Keyboard" : "Mouse + Keyboard"}</span>
            {detected.isStandalonePwa && (
              <>
                <span>·</span>
                <span className="nf-dg-pwa-tag">✓ Installed PWA</span>
              </>
            )}
          </div>
        </div>

        {/* Switch Device Guide Preview */}
        <div className="nf-dg-tabs" role="tablist" aria-label="Preview Guide for Other Devices">
          {DEVICE_TABS.map((t) => (
            <button
              key={t.kind}
              type="button"
              role="tab"
              aria-selected={selectedKind === t.kind}
              className={`nf-dg-tab ${selectedKind === t.kind ? "active" : ""}`}
              onClick={() => setSelectedKind(t.kind)}
            >
              {t.label}
              {t.kind === detected.kind && <span className="nf-dg-you-dot">●</span>}
            </button>
          ))}
        </div>

        <div className="nf-dg-body">
          <p className="nf-dg-sub">
            {lang !== "my" && <span>{guide.subtitleEn}</span>}
            {lang === "both" && <br />}
            {lang !== "en" && <span className="nf-dg-my-line">{guide.subtitleMy}</span>}
            {!isViewingDetected && (
              <button
                type="button"
                className="nf-dg-back-detected"
                onClick={() => setSelectedKind(detected.kind)}
              >
                ← Back to your detected {detected.badge}
              </button>
            )}
          </p>

          <div className="nf-dg-cards">
            {guide.cards.map((card) => (
              <article key={card.headingEn} className="nf-dg-card">
                <h2>
                  <span className="nf-dg-card-title-row">
                    <span aria-hidden="true">{card.icon}</span>
                    <span>{lang === "my" ? card.headingMy : card.headingEn}</span>
                  </span>
                  {lang === "both" && (
                    <span className="nf-dg-card-sub">{card.headingMy}</span>
                  )}
                </h2>
                <ul>
                  {card.bulletsEn.map((enText, idx) => (
                    <li key={idx}>
                      {lang !== "my" && <div>{enText}</div>}
                      {lang !== "en" && card.bulletsMy[idx] && (
                        <div className="nf-dg-my-line">{card.bulletsMy[idx]}</div>
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <section className="nf-dg-recovery-tip">
            <h3>
              🛠️{" "}
              {lang === "my"
                ? "App အဆင်မပြေဖြစ်နေပါက / Update အသစ်မတက်သေးပါက"
                : "If Anything Looks Stuck or Outdated (Quick Recovery Tip)"}
            </h3>
            <ul>
              <li>
                {lang !== "my" && (
                  <div>
                    <strong>1. Swipe-close from Recent Apps &amp; reopen:</strong> Open your device App Switcher (Recent Apps), swipe NekoFolio away, and open it again to activate the latest update.
                  </div>
                )}
                {lang !== "en" && (
                  <div className="nf-dg-my-line">
                    <strong>၁။ Recent Apps မှ ဖြတ်ပြီး ပြန်ဖွင့်ပါ —</strong> အဆင်မပြေဖြစ်နေလျှင် App Switcher (Recent) ထဲမှ NekoFolio ကို အပေါ်သို့ဆွဲပိတ်ပြီး ပြန်ဖွင့်ကြည့်ပါ။
                  </div>
                )}
              </li>
              <li>
                {lang !== "my" && (
                  <div>
                    <strong>2. Remove &amp; Re-add to Home Screen:</strong> If a Home Screen Web App still shows an older cached layout, export/backup important documents first, delete the Home Screen icon, and re-add it fresh via Share → Add to Home Screen.
                  </div>
                )}
                {lang !== "en" && (
                  <div className="nf-dg-my-line">
                    <strong>၂။ ဖျက်ပြီး အသစ်ပြန်ထည့်ပါ —</strong> မရသေးပါက အရေးကြီးစာဖိုင်များ Export သိမ်းပြီး Home Screen ပေါ်က App ကို ဖျက်ကာ Safari/Chrome မှ <em>Share → Add to Home Screen</em> ဖြင့် အသစ်ပြန်ထည့်ပါ။
                  </div>
                )}
              </li>
            </ul>
          </section>

          <section className="nf-dg-shortcuts">
            <h3>
              <Keyboard size={14} />{" "}
              {lang === "my"
                ? "ဤစက်အတွက် အဓိက Shortcut များ"
                : "Essential Controls & Shortcuts for This Device"}
            </h3>
            <div className="nf-dg-shortcut-grid">
              {guide.shortcuts.map((sc) => (
                <div key={sc.keys} className="nf-dg-sc-item">
                  <kbd>{sc.keys}</kbd>
                  <div>
                    {lang !== "my" && <span>{sc.labelEn}</span>}
                    {lang !== "en" && <small>{sc.labelMy}</small>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="nf-dg-foot">
          <div className="nf-dg-foot-hint">
            <WifiOff size={13} /> 100% Offline-Ready · NekoFolio
          </div>
          <div className="nf-dg-quick-try">
            <button
              type="button"
              className="nf-dg-try-btn"
              onClick={() => {
                onClose();
                onTryFindReplace();
              }}
            >
              <Search size={13} /> Try Find &amp; Replace
            </button>
            <button
              type="button"
              className="nf-dg-try-btn"
              onClick={() => {
                onClose();
                onTryZenMode();
              }}
            >
              <Sparkles size={13} /> Try Zen Mode
            </button>
            <button
              type="button"
              className="nf-dg-try-btn primary"
              onClick={() => {
                onClose();
                onTryFullDisplay();
              }}
            >
              <Maximize2 size={13} /> Enter Full Display
            </button>
            <button
              type="button"
              className="nf-dg-try-btn"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
            >
              <Settings size={13} /> Settings
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
