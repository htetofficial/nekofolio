import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BookA,
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Crown,
  DollarSign,
  Eye,
  FileText,
  Globe,
  Heart,
  Info,
  Keyboard,
  Languages,
  Laptop,
  Layers,
  Layout,
  Lock,
  Mail,
  MapPin,
  Minus,
  Monitor,
  Palette,
  PanelLeft,
  PanelRight,
  Repeat2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { isTauriRuntime } from "../services/bridge";
import { DmgUpdateCheckerCard, SupportDonateCard } from "./SupportAndUpdatePanels";
import {
  CuteBlossomStarSvg,
  CuteErrorBunnySvg,
  CuteKittyLoaderSvg,
  CuteOwlMascotSvg,
} from "./CuteFeedback";
import { LesbianSunsetFlagSvg, TransgirlFlagSvg } from "./CuteLiveCats";
import { playNekoSound } from "../services/nekoSound";
import type { ThemeAccent } from "../types/studio";
import type { UiLang } from "../services/localization";

interface AppShowcaseScreenProps {
  uiLanguage?: UiLang;
  hasActiveSession?: boolean;
  activeDocTitle?: string;
  onClose: () => void;
  onStartWriting: () => void;
  onApplyTheme?: (accent: ThemeAccent) => void;
}

type ShowcaseLang = "bilingual" | "my" | "en";
type PillarCategory = "all" | "writing" | "myanmar-ai" | "publishing" | "design-cozy";
type CompareCategory = "all" | "myanmar" | "ai" | "publishing" | "ui-privacy";
type CompetitorKey = "all" | "msWord" | "googleDocs" | "applePages" | "libreOffice" | "notion";
type CellStatus = "yes" | "partial" | "no" | "paid";
type UiZoneId = "topbar" | "tabs" | "ribbon" | "sidebar" | "canvas" | "inspector" | "dock";

interface UiZoneDetail {
  id: UiZoneId;
  badge: string;
  titleMy: string;
  titleEn: string;
  shortcut: string;
  accent: string;
  descMy: string;
  descEn: string;
  controls: string[];
}

interface UiErgonomicCard {
  id: string;
  emoji: string;
  accent: string;
  titleMy: string;
  titleEn: string;
  descMy: string;
  descEn: string;
  chips: string[];
}

interface PillarDetail {
  id: string;
  category: Exclude<PillarCategory, "all">;
  emoji: string;
  badge: string;
  accent: string;
  titleEn: string;
  titleMy: string;
  summaryEn: string;
  summaryMy: string;
  highlights: string[];
}

interface ComparisonRow {
  id: string;
  category: Exclude<CompareCategory, "all">;
  icon: string;
  featureEn: string;
  featureMy: string;
  inkwell: { status: CellStatus; label: string };
  msWord: { status: CellStatus; label: string };
  googleDocs: { status: CellStatus; label: string };
  applePages: { status: CellStatus; label: string };
  libreOffice: { status: CellStatus; label: string };
  notion: { status: CellStatus; label: string };
}

const UI_WORKSPACE_ZONES: UiZoneDetail[] = [
  {
    id: "topbar",
    badge: "01 · Top Bar",
    titleMy: "အပေါ်ဆုံး Top Bar နှင့် အမြန်ထိန်းချုပ်ခလုတ်များ",
    titleEn: "Top Bar, Smart Save & Instant Studio Controls",
    shortcut: "⌘S · ⇧⌘S · ⌘E · ⌘,",
    accent: "#3b82f6",
    descMy:
      "Start Screen ပြန်သွားရန် Home ခလုတ်၊ Smart Save (ပထမဆုံးအကြိမ်သာ နေရာမေးပြီး နောက်တစ်ခါ တန်းသိမ်းပေးသည်)၊ File/Edit/Insert/View/Tools/Help Menu Bar၊ Word / Markdown / DOCX မုဒ်ပြောင်းခလုတ်၊ 20-Theme Picker၊ မြန်မာ/English ဘာသာပြောင်းခလုတ်နဲ့ Light/Dark ခလုတ်များကို တစ်တန်းတည်း သပ်သပ်ရပ်ရပ် စီစဉ်ထားပါတယ်။",
    descEn:
      "Combines Home dashboard jump, Smart First-Time Save status pill, native-style File/Edit/Insert/View/Tools/Help menus, Rich Word / Markdown / DOCX renderer switcher, 1-click Publish, 20-Theme selector, EN/MY/Bilingual switcher, and Light/Dark mode.",
    controls: [
      "Smart Save Pill (⌘S) + Save As Studio (⇧⌘S)",
      "Word / Markdown / Native DOCX View Switcher",
      "20 Full-App Themes + Bilingual Language + Light/Dark Toggle",
    ],
  },
  {
    id: "tabs",
    badge: "02 · Document Tabs",
    titleMy: "ဖိုင်အများအပြား တစ်ပြိုင်နက်ဖွင့်နိုင်သော Document Tabs Bar",
    titleEn: "Multi-Document Tab Bar (Pills or Classic Style)",
    shortcut: "⌃Tab · ⇧⌃Tab · ⌘W · ⌘N",
    accent: "#8b5cf6",
    descMy:
      "စာတမ်း၊ အခန်း၊ သုတေသနမှတ်စုများကို Browser Tab များကဲ့သို့ တစ်ပြိုင်နက် ဖွင့်ထားကူးပြောင်းနိုင်ပါတယ်။ Tab ပေါ် Double-click နှိပ်ပြီး နာမည်ပြောင်းနိုင်၊ Right-click နှိပ်ပြီး Duplicate / Close Others လုပ်နိုင်ကာ ဖိုင်အမျိုးအစား (.DOCX, .ODT, .MD) Badge များပါ ပြသပေးပါတယ်။",
    descEn:
      "Work across chapters and documents seamlessly with Pill or Classic tab chrome, format badges (.DOCX/.ODT/.MD), unsaved indicators, double-click rename, right-click duplicate/close-others, and instant keyboard tab cycling.",
    controls: [
      "Pill & Classic Tab Styles (Settings → Appearance)",
      "Double-Click Rename & Right-Click Context Menu",
      "Fast Keyboard Cycling (⌃Tab / ⇧⌃Tab / ⌘W)",
    ],
  },
  {
    id: "ribbon",
    badge: "03 · Word Ribbon",
    titleMy: "လုပ်ဆောင်ချက်စုံ ၁၄ မျိုးပါဝင်သော Word Publishing Ribbon",
    titleEn: "14-Tab Word & Publishing Ribbon (Classic + Simplified)",
    shortcut: "⌥⌘F · ⌥⌘H · ⌥⌘L",
    accent: "#ec4899",
    descMy:
      "MS Word သုံးဖူးသူတိုင်း ချက်ချင်းရင်းနှီးစေမယ့် File, Home, Insert, Draw, Layout, Design, References, Review, View, Mailings, Collaborate, AI Tools, Plugins, Help Tab ၁၄ ခု ပါဝင်ပါတယ်။ Style ၂၈ မျိုး (Double-click နှိပ်ရင် Quick Studio ပွင့်)၊ ဇယားဒီဇိုင်း ၂၄ မျိုး၊ H&F Studio၊ Notes Studio၊ Live Cats နှင့် Neko SFX ခလုတ်များကို တစ်ချက်နှိပ်ရုံဖြင့် သုံးနိုင်ပါတယ်။",
    descEn:
      "Familiar Microsoft Word workflow organized cleanly into 14 tabs with Classic or Simplified density: 28 contrast-safe Styles (double-click any style for Quick Action Studio), 24 Table designs, H&F Studio, Footnotes/Endnotes Studio, Stickers Studio, and 1-click Live Cats / Neko SFX toggles.",
    controls: [
      "Classic Multi-Group & Simplified Single-Row Modes",
      "Double-Click Any Style → Quick Style Studio Popover",
      "Collapsible Ribbon + Auto-Hide While Typing Option",
    ],
  },
  {
    id: "sidebar",
    badge: "04 · Left Sidebar",
    titleMy: "ဘယ်ဘက် Navigation Pane (အခန်းများ၊ စာမျက်နှာနှင့် ရှာဖွေမှု)",
    titleEn: "Left Navigation Sidebar (Chapters, Pages, Search & Backups)",
    shortcut: "⌘F · ⌘G",
    accent: "#10b981",
    descMy:
      "စာအုပ်တစ်အုပ်လုံးရဲ့ အခန်း/မှတ်စုများ၊ Heading Outline မာတိကာ (နှိပ်တာနဲ့ တန်းခုန်)၊ Live Paginated Page Thumbnails၊ Find & Replace၊ Bookmarks၊ Review Comments နှင့် Local Backup Snapshots များကို တစ်နေရာတည်း စီမံနိုင်ပြီး မလိုအပ်ချိန် ပိတ်ထားနိုင်ပါတယ်။",
    descEn:
      "Switch smoothly between Manuscript Docs, Live Heading Outline, Page Thumbnails, Find & Replace, Bookmarks, Review Comments, and Local Version Backups — collapsible to a slim toggle rail or overlay drawer on tablets.",
    controls: [
      "Click-to-Jump Heading Outline & Page Thumbnails",
      "Find & Replace All + Bookmarks + Review Comments",
      "1-Click Manual Backup & Snapshot Restore",
    ],
  },
  {
    id: "canvas",
    badge: "05 · Paper Canvas",
    titleMy: "အလယ် စာမျက်နှာအစစ်အမှန် Canvas၊ Ruler နှင့် Live Desk Cat 🐱",
    titleEn: "True Paginated Canvas, Rulers, Views & Live Desk Cat",
    shortcut: "⌥⌘R · ⌘+ · ⌘- · ⌘0",
    accent: "#f43f5e",
    descMy:
      "A4, A5, Letter, Book Trim စတဲ့ စာရွက်အရွယ်အစားအစစ်အမှန်ပေါ်မှာ Enter/စာရိုက်နေရင်း အလိုအလျောက် စာမျက်နှာခွဲပေးပါတယ်။ Retina-sharp Zoom (စာမဝါး)၊ Horizontal Ruler၊ 3-Zone Smart Header/Footer၊ နေရာရွှေ့/လှည့်နိုင်သော Canvas Objects၊ စာအုပ်နှစ်မျက်နှာတွဲ Reading Mode၊ Responsive Web Preview နှင့် ညာအောက်ထောင့်မှာ ချစ်စရာ Live Desk Cat (ပွတ်သပ်ရင် Nyaa~ အသံထွက်၊ 1-click ပိတ်/အသံတိတ်နိုင်) တို့ ပါဝင်ပါတယ်။",
    descEn:
      "True print pagination across 90+ paper sizes with live page breaks, crisp non-blurry CSS zoom, horizontal ruler, 3-zone smart headers/footers, interactive superscript footnotes, free-drag/rotate/wrap canvas objects, 2-page Book Reading Mode, Responsive Web Preview, and your toggleable Live Desk Cat companion.",
    controls: [
      "Print Layout · Responsive Web Preview · Book-Spread Read Mode",
      "Free-Drag, Resize, Rotate & 8 Wrap Modes on Shapes/Images/Stickers",
      "Live Desk Cat (Pet for Nyaa~ Voice · 1-Click Mute or Hide)",
    ],
  },
  {
    id: "inspector",
    badge: "06 · Right Studio",
    titleMy: "ညာဘက် Contextual Format Inspector နှင့် Studio Panel ၈ ခု",
    titleEn: "Contextual Format Inspector & 8 Right-Rail Studio Drawers",
    shortcut: "⌥⌘D · ⌥⌘P",
    accent: "#0ea5e9",
    descMy:
      "Apple Pages စတိုင် Contextual Inspector ဖြစ်တာကြောင့် စာသား၊ ပုံ၊ ဇယား၊ Shape၊ Header/Footer ဘာကိုနှိပ်နှိပ် သက်ဆိုင်ရာ Setting Tab ဆီ အလိုအလျောက် ပြောင်းပေးပါတယ်။ ညာဘက် Icon Rail ကနေ Format, Local AI, English Paraphraser, 5-Language Dictionary, Grammar/Myanmar Spell, Citations, Collab, OCR/PDF Panel ၈ ခုကို ချက်ချင်းဖွင့်နိုင်ပါတယ်။",
    descEn:
      "Auto-switches across 10 object tabs (Text, Para, Image, Shape, Table, Chart, Page, H&F, Doc, A11y) based on what you select — paired with an 8-icon studio rail for AI, Paraphraser, Offline Dictionaries, Grammar/MY Spell, Citations, Collab, and OCR/PDF.",
    controls: [
      "Auto-Switching 10-Tab Format Inspector (Language & Zone Fonts)",
      "8 Instant Side Panels (AI, Rewrite, Dict, Grammar, Cite, Sync, OCR)",
      "Independent Per-Table Styling + Optional Sync All Tables Switch",
    ],
  },
  {
    id: "dock",
    badge: "07 · Floating & Status",
    titleMy: "အောက်ခြေ Floating Studio Bar နှင့် Status Bar",
    titleEn: "Floating Studio Bar, Goal Ring & Live Status Strip",
    shortcut: "⌥⌘Z (Zen Focus)",
    accent: "#d97706",
    descMy:
      "နေ့စဉ်စာလုံးရေ Goal Ring (ပြည့်သွားရင် ချစ်စရာ Neko celebration အသံနှင့်အတူ ဂုဏ်ပြုပေးသည်)၊ Spell/TOC/Stickers/Cute Mode အမြန်ခလုတ်များ၊ မြန်မာ/အင်္ဂလိပ် အသံဖြင့်စာရိုက် (Dictation) နှင့် Read Aloud၊ အောက်ဆုံး Status Bar မှာ စာမျက်နှာနံပါတ်၊ စကားလုံးရေ၊ MY+EN Script indicator၊ Writing Buddy နှင့် Zoom Slider တို့ကို ရှင်းရှင်းလင်းလင်း ပြသပေးပါတယ်။",
    descEn:
      "Minimizable Floating Studio Bar with daily goal progress ring, 1-click Spell/TOC/Stickers/Cute toggles, Dictation & Read Aloud, plus a clean bottom Status Bar showing Page X of Y, paper/margins, word count, MY+EN badge, Writing Buddy, and smooth Zoom controls.",
    controls: [
      "Daily Word Goal Ring + Celebratory Neko Cheer",
      "Dictation (MY/EN) + Native Offline Read Aloud",
      "Live Page Counter · Zoom Slider · Zen Focus Mode (⌥⌘Z)",
    ],
  },
];

const UI_ERGONOMICS_CARDS: UiErgonomicCard[] = [
  {
    id: "adaptive",
    emoji: "📱",
    accent: "#0ea5e9",
    titleMy: "Screen အရွယ်အစားအလိုက် အလိုအလျောက် ညှိပေးသော Adaptive UI",
    titleEn: "Adaptive Display Engine + iPad / Tablet Touch Mode",
    descMy:
      "Split Screen, Laptop (13\"–14\"), Desktop (16\"–24\"), Ultrawide နှင့် iPad/Tablet Touch UI အထိ မျက်နှာပြင်အရွယ်အစားအလိုက် Sidebar, Ribbon နဲ့ ခလုတ်အရွယ်အစား (Tablet မှာ 44px Touch Targets + Overlay Drawers) ကို အလိုအလျောက် ပြောင်းလဲပေးပါတယ်။",
    descEn:
      "Automatically optimizes spacing, ribbon density, and drawer overlays across Split Screen, Laptop, Desktop, Ultrawide, and iPad/Tablet Touch UI (44px tap targets).",
    chips: ["Auto-Detect Screen", "iPad Touch 44px", "Overlay Drawers"],
  },
  {
    id: "contrast",
    emoji: "🎨",
    accent: "#ec4899",
    titleMy: "Theme ၂၀ မျိုး + Dark/Light WCAG Contrast Guard",
    titleEn: "20 Full-App Themes + Automatic Readability Protection",
    descMy:
      "Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷, Coquette Ribbon 🎀, Matcha Milk 🍵, Sakura Blush 🌸, Pride 🏳️‍🌈 နှင့် High Contrast AAA အထိ Light/Dark နှစ်မျိုးလုံးမှာ စာသားနဲ့ ခလုတ်တွေ မမြင်ရတာမဖြစ်အောင် Luminance Contrast Guard စနစ်ဖြင့် အလိုအလျောက် ထိန်းညှိပေးထားပါတယ်။",
    descEn:
      "Every Light, Dark, Pastel, Pride, and High-Contrast theme enforces strict foreground/background contrast and automatically lifts dark style inks on dark UI surfaces.",
    chips: ["20 Themes (Light+Dark)", "Transgirl & Lesbian Themes", "WCAG AAA Guard"],
  },
  {
    id: "typography",
    emoji: "🇲🇲",
    accent: "#6366f1",
    titleMy: "ဘာသာစကား & နေရာအလိုက် Auto Font + မဝါးသော Retina Zoom",
    titleEn: "Script-Aware Auto Fonts & Crisp Zero-Blur Zoom",
    descMy:
      "မြန်မာစာအတွက် Pyidaungsu / Padauk နှင့် အင်္ဂလိပ်စာအတွက် Charter / Lora / EB Garamond တို့ကို စာကြောင်းတစ်ကြောင်းတည်းမှာ အလိုအလျောက် ခွဲတွဲသုံးပေးပြီး၊ Body/Heading/Quote/Code/Cover/UI တစ်နေရာစီ သီးခြား Auto Font သတ်မှတ်နိုင်ကာ Zoom ချဲ့တိုင်း စာလုံးလုံးဝမဝါးပါ။",
    descEn:
      "Pairs Myanmar Unicode and Latin/CJK/Thai/Math scripts automatically inside mixed sentences, supports per-zone fonts, and scales pages natively with crystal-clear Retina text.",
    chips: ["Auto MY + EN Pairing", "7 Independent Font Zones", "Zero-Blur Zoom"],
  },
  {
    id: "motion",
    emoji: "✨",
    accent: "#8b5cf6",
    titleMy: "ချောမွေ့သော 120–220ms Motion နှင့် Accessibility စနစ်",
    titleEn: "120–220ms Natural Motion & Inclusive Accessibility",
    descMy:
      "ခလုတ် Hover/Press, Menu, Dialog, Tab Switching, Sidebar တို့ကို 120–220ms GPU-friendly animation များဖြင့် ချောမွေ့စေပြီး Animation Speed, Reduced Motion, Dyslexia Font, Reading Ruler နှင့် Color-Blind SVG Filter ၄ မျိုးပါ ထည့်သွင်းထားပါတယ်။",
    descEn:
      "Smooth GPU-accelerated micro-interactions tuned to 120–220ms with dedicated Motion Settings, Reduced Motion compliance, Dyslexia font, Reading Ruler, and 4 color-blindness filters.",
    chips: ["120–220ms GPU Motion", "Reduced Motion Ready", "4 Color-Blind Filters"],
  },
  {
    id: "neko",
    emoji: "🐱",
    accent: "#f43f5e",
    titleMy: "အသက်ဝင်နေသော Live Cute Cats နှင့် Offline Neko အသံ ၁၄ မျိုး",
    titleEn: "Interactive Live Cats & 14 Bundled Offline Neko Voices",
    descMy:
      "စာရိုက်နေချိန် နားရွက်ထောင်ပြီး ခဏနားရင် အိပ်ပျော်တတ်တဲ့ ကြောင်လေးကို ပွတ်သပ်လိုက်ရင် Nyaa~ အသံချိုချိုလေးတွေနဲ့ အားပေးပေးပါတယ်။ Zen Mode မှာ အလိုအလျောက် အသံတိတ်ပြီး မလိုချင်ရင် ကြောင်လေးပေါ်က ခလုတ်၊ View Menu သို့မဟုတ် Settings ကနေ တစ်ချက်တည်း ဖယ်/အသံပိတ်နိုင်ပါတယ်။",
    descEn:
      "Blinking, tail-wagging, pettable desk & welcome cats paired with 14 normalized offline Neko voice clips for petting, goals, saves, and stickers — instantly muteable or removable anytime.",
    chips: ["14 Offline Neko SFX", "1-Click Hide or Mute", "Auto-Silent in Zen Mode"],
  },
  {
    id: "ergonomics",
    emoji: "⌨️",
    accent: "#10b981",
    titleMy: "macOS Shortcuts ၄၃ မျိုး နှင့် Double-Click Quick Studios",
    titleEn: "43 Native macOS Shortcuts & Double-Click Popovers",
    descMy:
      "⌘/ နှိပ်ရုံနဲ့ Shortcuts ၄၃ မျိုးလုံးကို ရှာကြည့်နိုင်သလို စာမျက်နှာ Header/Footer, Style Chip, ပုံ၊ ဇယား သို့မဟုတ် စကားလုံးပေါ် Double-click နှိပ်ရုံဖြင့် သက်ဆိုင်ရာ Quick Action Studio / Dictionary Card ချက်ချင်းပွင့်လာပါတယ်။",
    descEn:
      "Searchable 43-command shortcut studio (⌘/), two-finger trackpad pinch-zoom, and instant double-click popovers on styles, tables, images, headers/footers, links, and words.",
    chips: ["43 Working Shortcuts (⌘/)", "Trackpad Pinch-Zoom", "Double-Click Studios"],
  },
];

const FEATURE_PILLARS: PillarDetail[] = [
  {
    id: "word-engine",
    category: "writing",
    emoji: "📄",
    badge: "True Pagination · 10 Formats",
    accent: "#3b82f6",
    titleEn: "True Paginated Word Processor & 10-Format Round-Trip",
    titleMy: "စာမျက်နှာအစစ်အမှန် စီစဉ်ပေးသော Word Processor နှင့် ဖိုင်အမျိုးအစား ၁၀ မျိုး",
    summaryEn:
      "Renders true print-accurate pages across 90+ standard & custom paper sizes (A3–A5, Letter, Legal, Book Trims 5×8 & 6×9) with live auto-pagination as you press Enter or type. Open, edit, round-trip, and export DOCX (WordCraft OOXML), ODT, RTF, TXT, Markdown, HTML, DOTX, OTT, Typst PDF, and EPUB.",
    summaryMy:
      "A4, A5, Letter, Book Trim စတဲ့ စာရွက်အရွယ်အစား ၉၀+ အစစ်အမှန်အတိုင်း Enter နှိပ်/စာရိုက်နေရင်း အလိုအလျောက် စာမျက်နှာခွဲပေးပါတယ်။ DOCX (WordCraft OOXML), ODT, RTF, TXT, Markdown, HTML, DOTX, OTT, Typst PDF နှင့် EPUB အထိ စုံလင်စွာ ဖွင့်/သိမ်း/ထုတ်ဝေနိုင်ပါတယ်။",
    highlights: [
      "90+ Standard & Custom Paper Sizes + Live Multi-Page Spread Overview",
      "Finder 'Open With' Integration, Drag & Drop, Batch Rename & Batch Convert",
      "True DOCX Round-Trip Preserving Styles, Tables, Margins & Images",
    ],
  },
  {
    id: "smart-save-shortcuts",
    category: "writing",
    emoji: "💾",
    badge: "Smart Save · Save As · 43 Shortcuts",
    accent: "#0ea5e9",
    titleEn: "Smart First-Time Save, Save As Studio & 43 macOS Shortcuts",
    titleMy: "ပထမအကြိမ်သာ နေရာမေးသော Smart Save, Save As Studio နှင့် Shortcuts ၄၃ မျိုး",
    summaryEn:
      "For any newly created file in any format (.docx, .odt, .rtf, .md, .html, .txt), your first ⌘S prompts for the exact save location and remembers it — every subsequent ⌘S saves silently straight to that file without nagging. Press ⇧⌘S anytime for the 8-format Save As Studio, or ⌘/ to browse 43 native shortcuts.",
    summaryMy:
      "ဘယ်ဖိုင်အမျိုးအစားမဆို အသစ်ဖန်တီးပြီး ပထမဆုံးအကြိမ် ⌘S နှိပ်တဲ့အခါ ဘယ်နေရာမှာသိမ်းမလဲ မေးပြီး မှတ်ထားပေးကာ နောက်တစ်ခါ Save တိုင်း မမေးတော့ဘဲ တိုက်ရိုက်သိမ်းပေးပါတယ်။ ⇧⌘S Save As Studio (Format ၈ မျိုး + Date Suffix) နှင့် ⌘/ Shortcuts Studio (43 commands) ပါဝင်ပါတယ်။",
    highlights: [
      "First ⌘S Asks Destination Once → Subsequent ⌘S Saves Silently (All Formats)",
      "Save As Studio (⇧⌘S): 8 Formats, Myanmar Unicode Filenames & Copy/Link Toggle",
      "43 Native macOS Shortcuts + Trackpad Pinch-Zoom + Instant Finder Reveal",
    ],
  },
  {
    id: "notes-hf",
    category: "publishing",
    emoji: "📑",
    badge: "Footnotes/Endnotes · 3-Zone H&F",
    accent: "#6366f1",
    titleEn: "Scholarly Footnotes/Endnotes Studio & 3-Zone Smart Headers/Footers",
    titleMy: "Footnotes/Endnotes စတူဒီယို နှင့် Left·Center·Right 3-Zone Header/Footer စနစ်",
    summaryEn:
      "Full interactive Footnotes & Endnotes Studio (⌥⌘F / ⌥⌘E) supporting 5 numbering formats (Arabic, Myanmar numerals ၁/၂/၃, Roman, Alpha, Symbols), clickable superscript preview popovers, inline editing, Re-number All, and 1-click Footnotes ↔ Endnotes conversion. Paired with a 3-Zone Header & Footer Studio (⌥⌘H) featuring 6 templates and 8 dynamic Smart Fields.",
    summaryMy:
      "Footnotes & Endnotes Studio (⌥⌘F / ⌥⌘E) မှာ နံပါတ်ပုံစံ ၅ မျိုး (မြန်မာဂဏန်း ၁, ၂, ၃ အပါအဝင်), စာထဲက နံပါတ်နှိပ်ကြည့် Popover, All Footnotes ↔ Endnotes ပြောင်းလဲခြင်း နှင့် Re-number All ပါဝင်ပါတယ်။ 3-Zone Header & Footer Studio (⌥⌘H) မှာ Left·Center·Right, Template ၆ မျိုးနဲ့ {title}, {burmesePage}, {words} Smart Fields ၈ မျိုး သုံးနိုင်ပါတယ်။",
    highlights: [
      "5 Note Numbering Formats (1, ၁, i, a, *) + Clickable Superscript Preview",
      "3-Zone (Left | Center | Right) H&F + 6 Designer Templates + 8 Smart Fields",
      "Divider Line Styles (Thin, Double, Accent, Dashed) + Different First & Odd/Even",
    ],
  },
  {
    id: "pro-export",
    category: "publishing",
    emoji: "📚",
    badge: "Typst 0.15.1 · Pandoc 3.14 · 17 Fonts",
    accent: "#7c3aed",
    titleEn: "Isolated Single-Doc & Full-Book Publishing (Typst PDF, EPUB3, DOCX, HTML5)",
    titleMy: "မဆိုင်သောဖိုင်မရောသည့် Single-Doc နှင့် စာအုပ်ထုတ်ဝေရေး (Typst PDF, EPUB3, DOCX)",
    summaryEn:
      "Strict scope isolation ensures exporting the active document NEVER mixes unrelated notes or chapters into your PDF or DOCX. Ships with bundled offline Typst 0.15.1, Pandoc 3.14, 17 publication fonts (Pyidaungsu, EB Garamond, Lora, Inter, JetBrains Mono), 4 CSL styles (APA/Chicago/IEEE/MLA), PDF/A-2b archival mode, and styled EPUB3/HTML5 book CSS.",
    summaryMy:
      "Active Document တစ်ခုတည်း ထုတ်တဲ့အခါ မဆိုင်တဲ့ အခြားစာတမ်းတွေ လုံးဝရောမပါအောင် Strict Isolation စနစ် ထည့်ထားပါတယ်။ App ထဲမှာ Offline Typst 0.15.1, Pandoc 3.14, Publishing Font ၁၇ မျိုး, APA/Chicago/IEEE/MLA CSL ၄ မျိုး, PDF/A-2b နှင့် EPUB3/HTML5 Book CSS အသင့်ပါဝင်ပါတယ်။",
    highlights: [
      "Strict Scope Picker: Current Doc Only · Selected Docs · Full Manuscript Book",
      "Bundled Offline Typst 0.15.1 + Pandoc 3.14 + 17 Pro Myanmar & Book Fonts",
      "Instant 1-Click PDF, PDF/A-2b, EPUB 3, Word DOCX, ODT, RTF & HTML5",
    ],
  },
  {
    id: "myanmar-spell",
    category: "myanmar-ai",
    emoji: "🇲🇲",
    badge: "mySpellChecker + mySpellCorrect",
    accent: "#ec4899",
    titleEn: "100% Offline Myanmar Spell, Syllable & Grammar Engine",
    titleMy: "အင်တာနက်မလိုဘဲ အလုပ်လုပ်သော မြန်မာစာလုံးပေါင်းနှင့် သဒ္ဒါစစ်ဆေးရေးစနစ်",
    summaryEn:
      "Purpose-built for Burmese typography where words have no spaces. Merges 68,506 Myanmar words (21,806 corpus-frequency entries from mySpellCorrect + 57K lexicon) with mySpellChecker phonotactic rules: medial confusions (ျ↔ြ, ွ↔ှ), digit ၀ vs letter ဝ, missing asat (်), tense mismatch, register mixing, and Rabbit Zawgyi ↔ Unicode conversion.",
    summaryMy:
      "mySpellCorrect (21,806 corpus frequency) နှင့် 57K Lexicon ပေါင်းစပ်ထားသော စကားလုံး ၆၈,၅၀၆ လုံး SymSpell စနစ်အပြင် ယပင့်/ရရစ် မှားယွင်းမှု (ကြေးဇူး→ကျေးဇူး), သုည ၀ နှင့် ဝလုံး ဝ, အသတ်လိုခြင်း, ကာလ/စာရေးဟန်စစ်ဆေးမှု နှင့် Rabbit Zawgyi→Unicode တို့ကို စာရွက်ထဲ တိုက်ရိုက်စစ်ဆေးပေးပါတယ်။",
    highlights: [
      "68,506 Merged Myanmar Lexicon + 21,806 SymSpell Corpus Frequencies (Offline)",
      "60+ High-Precision Medial, Loanword & Compound Rules + 1-Click Fix All MY",
      "Built-in Pyidaungsu & Padauk + Auto Per-Language & Per-Zone Font Pairing",
    ],
  },
  {
    id: "english-proofing",
    category: "myanmar-ai",
    emoji: "🛡️",
    badge: "Harper WASM + Hunspell + write-good",
    accent: "#4f46e5",
    titleEn: "Inline Color-Coded Bilingual Proofing (Toggleable Anytime)",
    titleMy: "စာထဲတွင် အရောင်ခွဲပြသပေးသော အင်္ဂလိပ် + မြန်မာ စာလုံးပေါင်း/သဒ္ဒါစနစ်",
    summaryEn:
      "Combines offline Harper.js WASM deep grammar analysis, Hunspell (en-US) spell checking, write-good prose clarity hints, and Myanmar NLP directly inside the canvas. Red wavy underlines mark Spelling, Blue mark Grammar, and Purple mark Style — with a Click-to-Fix popover, Custom Dictionary, and instant toggle.",
    summaryMy:
      "အင်္ဂလိပ်စာအတွက် Offline Harper WASM, Hunspell (en-US) နှင့် write-good တို့ကို မြန်မာစာလုံးပေါင်းစစ်စနစ်နဲ့ ပေါင်းစပ်ထားပါတယ်။ စာလုံးပေါင်း (အနီ)၊ သဒ္ဒါ (အပြာ)၊ စာရေးဟန် (ခရမ်း) မျဉ်းတွန့်ဖြင့် ပြသပြီး တစ်ချက်နှိပ်ပြင်နိုင်ကာ မမြင်ချင်ရင် အချိန်မရွေး ပိတ်ထားနိုင်ပါတယ်။",
    highlights: [
      "Color-Coded Inline Underlines: Red (Spell), Blue (Grammar), Purple (Style)",
      "Click-to-Fix Popover with + Dictionary Persistence & Per-Category Toggles",
      "Zero Cloud Uploads — Your Private Drafts Never Leave Your Mac",
    ],
  },
  {
    id: "paraphraser",
    category: "myanmar-ai",
    emoji: "🔄",
    badge: "Ateeqq + Vamsi PAWS + RasaHQ",
    accent: "#8b5cf6",
    titleEn: "Offline English Paraphraser Studio + 52MB WordNet Swapper",
    titleMy: "အင်တာနက်မလိုဘဲ စာကြောင်းပြန်စီပေးသော Offline English Paraphraser စတူဒီယို",
    summaryEn:
      "Combines Ateeqq Text-Rewriter, Vamsi PAWS Paraphrase-Generator, and RasaHQ Diverse Paraphraser completely offline via our bundled 52 MB Open English WordNet synset database, morphological inflection preservation, clause restructuring, and interactive word-level synonym swapping — plus optional local SmolLM2 neural rewrite.",
    summaryMy:
      "Ateeqq, Vamsi PAWS နှင့် RasaHQ နည်းစနစ် ၃ မျိုးလုံးကို 52 MB Open English WordNet နှင့် 100% Offline ပေါင်းစပ်ထားပါတယ်။ Mode ၇ မျိုး (Standard, Fluency, Formal, Academic, Creative, Concise, Simple) ဖြင့် ပြန်စီပေးပြီး ပြောင်းသွားတဲ့ စကားလုံးတိုင်းကို နှိပ်၍ Synonym ပြောင်းရွေးနိုင်ပါတယ်။",
    highlights: [
      "3 Multi-Strategy Engines (Ateeqq, Vamsi PAWS, RasaHQ) + 7 Tone Modes",
      "Interactive Word-Level Synonym Picker + Meaning % & Lexical Change %",
      "Optional Local Neural Rewrite via Bundled SmolLM2-360M (No API Key)",
    ],
  },
  {
    id: "dictionaries",
    category: "myanmar-ai",
    emoji: "📚",
    badge: "5 Offline SQLite FTS5 Packs (300+ MB)",
    accent: "#10b981",
    titleEn: "5 Bundled Offline Multilingual Dictionaries with Color-Coded Cards",
    titleMy: "ဘာသာစကား ၅ မျိုး Offline အဘိဓာန်များ (300+ MB) နှင့် အရောင်ခွဲ Card ဒီဇိုင်း",
    summaryEn:
      "Instant offline full-text lookup across Ornagai (English ↔ Myanmar), Open English WordNet, Volubilis (Thai ↔ English), CC-CEDICT (Chinese ↔ English), and EDICT2 (Japanese ↔ English). Structured cards cleanly separate IPA phonetics, Myanmar pronunciations, color-coded POS badges, examples, and audio pronunciation.",
    summaryMy:
      "Ornagai (EN↔MY), Open English WordNet, Volubilis (ထိုင်း↔EN), CC-CEDICT (တရုတ်↔EN) နှင့် EDICT2 (ဂျပန်↔EN) အဘိဓာန် ၅ ခုလုံး App ထဲ အသင့်ပါဝင်ပါတယ်။ IPA, မြန်မာအသံထွက်, Noun/Verb/Adj အရောင်ခွဲ Badge နှင့် ဥပမာစာကြောင်းများကို ရှင်းလင်းလှပစွာ ကြည့်နိုင်ပါတယ်။",
    highlights: [
      "Double-Click or Press ⌥⌘D on Any Word → Instant Structured Dictionary Card",
      "Works Offline in Both Print Layout & Book-Spread Reading Mode",
      "Drag & Drop Any Definition Card Straight into Your Document",
    ],
  },
  {
    id: "local-ai",
    category: "myanmar-ai",
    emoji: "🤖",
    badge: "Built-in SmolLM2 + Ollama",
    accent: "#0284c7",
    titleEn: "Privacy-First Local AI Editorial Assistant (14 Tasks + Diff Review)",
    titleMy: "ကိုယ်ပိုင်စက်ထဲမှာတင် အလုပ်လုပ်သော Local AI Editorial စနစ် (၁၄ မျိုး)",
    summaryEn:
      "Ships with an embedded offline SmolLM2-360M GGUF model (via local llama-cli) AND connects seamlessly to Ollama (Qwen3, Gemma3, Llama 3.2, ShweYon Burmese). Run 14 editorial tasks always reviewed through a semantic Human-in-the-Loop Accept/Reject diff.",
    summaryMy:
      "App ထဲမှာ SmolLM2-360M Offline AI အသင့်ပါဝင်ပြီး Ollama (Qwen3, Gemma3, ShweYon Burmese စသည်) နဲ့ပါ ချိတ်ဆက်သုံးနိုင်ပါတယ်။ စာပြင်ခြင်း၊ ဆက်ရေးခြင်း၊ အကျဉ်းချုပ်ခြင်း၊ Outline, ဘာသာပြန်ခြင်း၊ Q&A ၁၄ မျိုးကို Accept/Reject Diff ဖြင့် စိတ်ချလက်ချ တည်းဖြတ်နိုင်ပါတယ်။",
    highlights: [
      "Works Out-of-the-Box Offline with Bundled 219 MB SmolLM2-360M",
      "Human-in-the-Loop Red/Green Semantic Diff Before Changing Your Text",
      "Optional Book Character & Research Notes Context Injection",
    ],
  },
  {
    id: "canvas-layout-studios",
    category: "writing",
    emoji: "📐",
    badge: "Movable Objects · Line Spacing · Margins",
    accent: "#f59e0b",
    titleEn: "Free-Movable Canvas Objects, Pro Line Spacing, 4-Side Margins & Watermark",
    titleMy: "ရွှေ့ပြောင်းနိုင်သော Canvas Objects, Line Spacing Pro, Margin နှင့် Watermark စတူဒီယို",
    summaryEn:
      "Drag, resize, rotate, align, and wrap images, shapes, charts, and stickers freely with 8 Word wrap modes (In Line, Square, Tight, Behind, In Front) and live coordinates. Includes MS Word + Pro Line Spacing Studio (Single, 1.15, Golden Ratio φ 1.618, Myanmar 1.85×, Exact/At Least pt, Keep with Next), 4-Side Margin Studio with visual diagram, and Diagonal/Image Watermark Studio.",
    summaryMy:
      "Shape, ပုံ၊ Chart, Sticker များကို စာမျက်နှာပေါ် စိတ်ကြိုက်ရွှေ့၊ အရွယ်ချဲ့/ချုံ့၊ လှည့်နိုင်ပြီး Wrap Text ၈ မျိုး သုံးနိုင်ပါတယ်။ MS Word ထက်သာသော Line Spacing Studio (Golden Ratio 1.618, Myanmar 1.85×, Exact/At Least pt, Keep with Next), 4-Side Margin Studio နှင့် Watermark Studio တို့ ပါဝင်ပါတယ်။",
    highlights: [
      "Free-Drag, Resize, Rotate & 8 Wrap Modes on Every Shape, Image & Sticker",
      "Line Spacing Studio (⌥⌘L): Word Controls + Golden Ratio φ + Myanmar Presets",
      "4-Side Custom Margin Studio (mm/in + Mirror Gutter) + Watermark Designer",
    ],
  },
  {
    id: "styles-tables-objects",
    category: "publishing",
    emoji: "🎨",
    badge: "28 Styles · 24 Tables · 22 Covers · 50K+ Icons",
    accent: "#f43f5e",
    titleEn: "28 Styles (Double-Click Studio), 24 Independent Tables, Stickers, TOC & Math",
    titleMy: "Style ၂၈ မျိုး (Double-Click), ဇယား ၂၄ မျိုး, Stickers Studio, TOC နှင့် သင်္ချာစနစ်",
    summaryEn:
      "28 WCAG contrast-safe Built-in Styles (double-click any style for Quick Action Studio: Apply, Select All Instances, Update to Match Selection, Live Edit, Duplicate). 24 Table Studio designs where each table keeps its own style (with optional Sync All Tables toggle), upgraded Stickers & Objects Studio (search, categories, custom PNG/SVG upload), 50K+ Open-Symbols/Iconify icons, Interactive TOC Studio, 22 Cover Designs, KaTeX Math, CSL Citations & Tesseract OCR.",
    summaryMy:
      "Style ၂၈ မျိုး (Double-click နှိပ်၍ Select All, Live Edit, Duplicate လုပ်နိုင်)၊ ဇယား ၁ ခုချင်း သီးခြားဒီဇိုင်းသုံးနိုင်ပြီး စိတ်ကြိုက် Sync All ဖွင့်/ပိတ်နိုင်သော ဇယား ၂၄ မျိုး၊ Search & Custom Upload ပါ Stickers Studio, Open-Symbols/Iconify 50,000+, TOC Studio, Cover ၂၂ မျိုး, KaTeX သင်္ချာ နှင့် OCR ပါဝင်ပါတယ်။",
    highlights: [
      "28 Built-in Styles (incl. Transgirl Ribbon 🏳️‍⚧️ & Sunset Affirmation 🧡)",
      "Per-Table Independent Styles (24 Designs) + Toggleable Sync All Tables",
      "Upgraded Stickers & Objects Studio with Search, Categories & Custom Upload",
    ],
  },
  {
    id: "themes-neko-inclusive",
    category: "design-cozy",
    emoji: "🌸",
    badge: "20 Themes · Live Cats · 14 Neko SFX",
    accent: "#d946ef",
    titleEn: "20 Inclusive & Kawaii Themes, Book Reading Mode, Live Cute Cats & Neko Voice",
    titleMy: "Theme ၂၀ မျိုး (Transgirl & Lesbian ပါဝင်), Reading Mode, Live ကြောင်လေးနှင့် Neko အသံ",
    summaryEn:
      "20 Light + Dark full-app themes including Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷, Coquette Ribbon 🎀, Cotton Candy ✨, Matcha Milk 🍵, Peachy Kawaii 🍑, Sakura Blush 🌸, Pride 🏳️‍🌈, and High Contrast AAA. Enjoy 2-Page Book Reading Mode (5 paper tones + Reading Ruler), Responsive Web Layout Preview, and adorable animated Live Cute Cats with 14 bundled offline Neko voice clips — 100% removable or muteable anytime.",
    summaryMy:
      "Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷, Coquette Ribbon 🎀, Cotton Candy ✨, Matcha Milk 🍵, Sakura Blush 🌸, Pride 🏳️‍🌈 စတဲ့ Theme ၂၀ မျိုး (Light + Dark)၊ စာအုပ်နှစ်မျက်နှာတွဲ Reading Mode၊ Responsive Web Preview နှင့် ချစ်စရာ Live ကြောင်လေး + Offline Neko အသံ ၁၄ မျိုး (မလိုရင် 1-click ဖယ်/အသံပိတ်နိုင်) ပါဝင်ပါတယ်။",
    highlights: [
      "20 Full-App Themes + Affirming Transgirl & Lesbian Representation Everywhere",
      "Animated Live Desk & Welcome Cats + 14 Normalized Offline Neko Voice Clips",
      "Book-Spread Reading Mode (5 Tones) + Responsive Web Preview (Desktop/Tablet/Mobile)",
    ],
  },
  {
    id: "web-pwa-cross-device",
    category: "design-cozy",
    emoji: "🌐",
    badge: "Offline PWA · All Devices",
    accent: "#0ea5e9",
    titleEn: "100% Offline Web App (PWA) & Adaptive Phone / iPad / Tablet / Windows / Mac Studio",
    titleMy: "100% Offline Web App (PWA) နှင့် ဖုန်း၊ iPad၊ Tablet၊ Windows Laptop နှင့် Desktop စနစ်",
    summaryEn:
      "Hosted publicly on Vercel (inkwell-studio-ten.vercel.app — Myanmar No-VPN primary!), Cloudflare Pages (nekofolio.pages.dev), and GitHub Pages (htetofficial.github.io/nekofolio). First-time visitors get a live 0% → 100% byte-stream offline download console caching all 5 offline dictionaries (957,710 entries: EN↔MY, WordNet + Synonyms, Thai, Chinese, Japanese), 68,506-word Myanmar spellcheck, 11 fonts, Harper WASM grammar, 14 Neko voices, all 10 offline export formats (DOCX/PDF/EPUB3/ODT/RTF/HTML5/LaTeX/XML/MD/TXT), offline browser AI, Read Aloud TTS, and local version history into Service Worker + IndexedDB.",
    summaryMy:
      "မြန်မာနိုင်ငံမှ VPN မပါဘဲ တိုက်ရိုက်ဝင်သုံးနိုင်သော Vercel (inkwell-studio-ten.vercel.app) အပါအဝင် Cloudflare Pages နှင့် GitHub Pages ၃ နေရာလုံးတွင် တင်ထားသော အပြည့်အစုံ 100% Offline Web App (PWA) ဖြစ်ပါသည်။ ဘာသာ ၅ မျိုး Offline အဘိဓာန် ၉၅၇,၇၁၀ လုံး (EN↔MY, WordNet + Synonyms, TH, ZH, JA)၊ Export Format ၁၀ မျိုးလုံး (DOCX, PDF, EPUB3, ODT, RTF, HTML5, LaTeX, XML, MD, TXT)၊ Offline Browser AI၊ Read Aloud အသံဖတ်စနစ်၊ Local Version History နှင့် ဖုန်း/iPad/Tablet/Windows/Mac Adaptive Menu Bar များ အပြည့်အစုံပါဝင်သည်။",
    highlights: [
      "All 5 Offline Dictionaries (957,710 Entries) + WordNet Synonyms right inside Browser",
      "All 10 Offline Export Formats (DOCX, PDF, EPUB3, ODT, RTF, HTML5, LaTeX, XML, MD, TXT)",
      "Phone Bottom-Sheet Menu · iPad/Tablet 44px Touch Bar · Windows Ctrl+S File-Handle Save",
    ],
  },
];

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    id: "offline",
    category: "ui-privacy",
    icon: "✈️",
    featureEn: "100% Full-Featured Offline (Zero Internet Required)",
    featureMy: "အင်တာနက်လုံးဝမလိုဘဲ Feature အားလုံး Offline သုံးနိုင်မှု",
    inkwell: { status: "yes", label: "100% Offline" },
    msWord: { status: "partial", label: "Core Only (AI/Dict Online)" },
    googleDocs: { status: "no", label: "Cloud-First" },
    applePages: { status: "yes", label: "Offline Core" },
    libreOffice: { status: "yes", label: "Offline Core" },
    notion: { status: "no", label: "Cloud Required" },
  },
  {
    id: "price",
    category: "ui-privacy",
    icon: "💎",
    featureEn: "Subscription & Licensing Cost",
    featureMy: "လစဉ်ကြေး / နှစ်စဉ် ဝယ်ယူစရိတ်",
    inkwell: { status: "yes", label: "$0 Free Forever" },
    msWord: { status: "paid", label: "$70–$100/yr + Copilot" },
    googleDocs: { status: "partial", label: "Free (AI Paid)" },
    applePages: { status: "yes", label: "Free (macOS)" },
    libreOffice: { status: "yes", label: "Free Open Source" },
    notion: { status: "paid", label: "$10–$20/mo (+ AI)" },
  },
  {
    id: "my-spell",
    category: "myanmar",
    icon: "🇲🇲",
    featureEn: "Offline Myanmar Spell & Grammar (68.5K + SymSpell + Rules)",
    featureMy: "Offline မြန်မာစာလုံးပေါင်းနှင့် သဒ္ဒါစစ်ဆေးမှု (mySpellChecker + mySpellCorrect)",
    inkwell: { status: "yes", label: "68.5K + Rules + Inline" },
    msWord: { status: "no", label: "Not Built-in" },
    googleDocs: { status: "no", label: "Very Limited" },
    applePages: { status: "no", label: "Not Supported" },
    libreOffice: { status: "partial", label: "Manual Plugin Only" },
    notion: { status: "no", label: "Not Supported" },
  },
  {
    id: "my-dict",
    category: "myanmar",
    icon: "📖",
    featureEn: "Built-in Offline EN↔MY & 5-Language Dictionaries (300+ MB)",
    featureMy: "Offline အင်္ဂလိပ်↔မြန်မာ နှင့် ဘာသာ ၅ မျိုး အဘိဓာန် (300+ MB)",
    inkwell: { status: "yes", label: "5 SQLite Packs Built-in" },
    msWord: { status: "no", label: "Online Lookup Only" },
    googleDocs: { status: "no", label: "EN Online Only" },
    applePages: { status: "partial", label: "macOS EN Only" },
    libreOffice: { status: "no", label: "Not Built-in" },
    notion: { status: "no", label: "None" },
  },
  {
    id: "my-fonts",
    category: "myanmar",
    icon: "🔤",
    featureEn: "Built-in Pyidaungsu + Auto Per-Language & Per-Zone Font Pairing",
    featureMy: "ပြည်ထောင်စု Font အသင့်ပါ + ဘာသာ/နေရာအလိုက် Auto Font + Zawgyi Fix",
    inkwell: { status: "yes", label: "Auto Script + 7 Zones" },
    msWord: { status: "no", label: "Manual Setup" },
    googleDocs: { status: "partial", label: "Web Fonts Only" },
    applePages: { status: "no", label: "Manual Only" },
    libreOffice: { status: "no", label: "Manual Only" },
    notion: { status: "no", label: "3 Fixed Fonts" },
  },
  {
    id: "my-ui",
    category: "myanmar",
    icon: "🌐",
    featureEn: "Full Bilingual Myanmar + English Interface & Burmese Numerals",
    featureMy: "မြန်မာ + အင်္ဂလိပ် Bilingual UI နှင့် မြန်မာဂဏန်း စာမျက်နှာ/Footnote",
    inkwell: { status: "yes", label: "EN / မြန်မာ / Bilingual" },
    msWord: { status: "no", label: "No Burmese UI" },
    googleDocs: { status: "partial", label: "Partial Menu Only" },
    applePages: { status: "no", label: "No Burmese UI" },
    libreOffice: { status: "partial", label: "Community Partial" },
    notion: { status: "no", label: "No Burmese UI" },
  },
  {
    id: "paraphrase",
    category: "ai",
    icon: "🔄",
    featureEn: "Offline English Paraphraser (Ateeqq + Vamsi + RasaHQ + WordNet)",
    featureMy: "Offline English Paraphraser စနစ် (52MB WordNet + Word Swapper)",
    inkwell: { status: "yes", label: "3 Engines · 7 Modes" },
    msWord: { status: "paid", label: "Copilot Paid (Online)" },
    googleDocs: { status: "paid", label: "Gemini Paid (Online)" },
    applePages: { status: "partial", label: "Apple Intel. Only" },
    libreOffice: { status: "no", label: "None" },
    notion: { status: "paid", label: "Notion AI Paid" },
  },
  {
    id: "en-grammar",
    category: "ai",
    icon: "🛡️",
    featureEn: "Offline Color-Coded Inline Spell (Red), Grammar (Blue) & Style (Purple)",
    featureMy: "စာထဲတွင် အရောင်ခွဲပြသော Offline Spell, Grammar နှင့် Style မျဉ်းတွန့်",
    inkwell: { status: "yes", label: "Harper + Hunspell + Style" },
    msWord: { status: "partial", label: "Deep Grammar Online" },
    googleDocs: { status: "partial", label: "Online Required" },
    applePages: { status: "partial", label: "Basic Spell Only" },
    libreOffice: { status: "partial", label: "Hunspell Spell Only" },
    notion: { status: "no", label: "Browser Spell Only" },
  },
  {
    id: "local-ai",
    category: "ai",
    icon: "🤖",
    featureEn: "Private On-Device AI (SmolLM2 + Ollama) with Accept/Reject Diff",
    featureMy: "စက်ထဲမှာတင် အလုပ်လုပ်သော Private Local AI နှင့် Semantic Diff",
    inkwell: { status: "yes", label: "Bundled + Ollama" },
    msWord: { status: "no", label: "Cloud Servers Only" },
    googleDocs: { status: "no", label: "Cloud Servers Only" },
    applePages: { status: "partial", label: "Limited Rewrite" },
    libreOffice: { status: "no", label: "None" },
    notion: { status: "no", label: "Cloud Servers Only" },
  },
  {
    id: "ocr-cite",
    category: "ai",
    icon: "🔬",
    featureEn: "Built-in CSL/BibTeX Citations, KaTeX Math & Offline Tesseract OCR",
    featureMy: "APA/MLA/Chicago/IEEE ကိုးကားစနစ်၊ KaTeX သင်္ချာနှင့် Offline OCR",
    inkwell: { status: "yes", label: "All Built-in Offline" },
    msWord: { status: "partial", label: "Basic (No OCR)" },
    googleDocs: { status: "partial", label: "Basic / Add-ons" },
    applePages: { status: "partial", label: "Needs EndNote" },
    libreOffice: { status: "partial", label: "Needs Zotero Plugin" },
    notion: { status: "no", label: "Math Only" },
  },
  {
    id: "notes-hf",
    category: "publishing",
    icon: "📑",
    featureEn: "Footnotes/Endnotes Studio (5 Formats + Convert) & 3-Zone Smart H&F",
    featureMy: "Footnotes/Endnotes Studio (မြန်မာဂဏန်းပါ) နှင့် 3-Zone Smart H&F",
    inkwell: { status: "yes", label: "Full Studio + Preview" },
    msWord: { status: "yes", label: "Built-in Classic" },
    googleDocs: { status: "partial", label: "No Endnotes / Basic H&F" },
    applePages: { status: "partial", label: "Basic Footnotes" },
    libreOffice: { status: "yes", label: "Built-in Classic" },
    notion: { status: "no", label: "Not Supported" },
  },
  {
    id: "book-export",
    category: "publishing",
    icon: "📚",
    featureEn: "Isolated Single-Doc & Book Export (Typst PDF, PDF/A-2b, EPUB3, DOCX)",
    featureMy: "Single-Doc / စာအုပ်ထုတ်ဝေမှု (Typst PDF, PDF/A-2b, EPUB3, DOCX, ODT)",
    inkwell: { status: "yes", label: "10 Formats + Typst Pro" },
    msWord: { status: "partial", label: "DOCX/PDF (No MD/EPUB)" },
    googleDocs: { status: "partial", label: "Basic Export Only" },
    applePages: { status: "partial", label: "Pages/EPUB (No MD)" },
    libreOffice: { status: "partial", label: "ODT/DOCX (No Typst)" },
    notion: { status: "no", label: "No True Pagination" },
  },
  {
    id: "canvas-spacing",
    category: "publishing",
    icon: "📐",
    featureEn: "Free-Movable Canvas Objects + Pro Line Spacing (Golden Ratio φ / MY)",
    featureMy: "ရွှေ့/လှည့်နိုင်သော Shapes/Stickers နှင့် MS Word + Pro Line Spacing",
    inkwell: { status: "yes", label: "8 Wrap + φ & MY Spacing" },
    msWord: { status: "yes", label: "Full Layout Controls" },
    googleDocs: { status: "partial", label: "Limited Positioning" },
    applePages: { status: "yes", label: "Strong Layout Canvas" },
    libreOffice: { status: "partial", label: "Older UI Controls" },
    notion: { status: "no", label: "Block Stream Only" },
  },
  {
    id: "tables-styles",
    category: "publishing",
    icon: "🎛️",
    featureEn: "28 Styles (Double-Click Quick Studio) & 24 Independent/Syncable Tables",
    featureMy: "Double-Click Style Studio (၂၈ မျိုး) နှင့် သီးခြား/Sync ဇယား ၂၄ မျိုး",
    inkwell: { status: "yes", label: "28 Styles · 24 Tables" },
    msWord: { status: "yes", label: "Built-in Styles/Tables" },
    googleDocs: { status: "partial", label: "Basic Table Styling" },
    applePages: { status: "yes", label: "Clean Styles/Tables" },
    libreOffice: { status: "partial", label: "Manual Styles Only" },
    notion: { status: "no", label: "No Document Styles" },
  },
  {
    id: "views",
    category: "publishing",
    icon: "📖",
    featureEn: "Book-Spread Reading Mode + Responsive Web Preview + Reading Ruler",
    featureMy: "စာအုပ် ၂ မျက်နှာတွဲ Reading Mode + Web Preview + Reading Ruler",
    inkwell: { status: "yes", label: "All 3 + 5 Paper Tones" },
    msWord: { status: "partial", label: "Basic Read Mode" },
    googleDocs: { status: "no", label: "Pageless Only" },
    applePages: { status: "partial", label: "Basic Read View" },
    libreOffice: { status: "partial", label: "Web View Only" },
    notion: { status: "no", label: "Web Scroll Only" },
  },
  {
    id: "save-shortcuts",
    category: "publishing",
    icon: "⚡",
    featureEn: "Smart First-Time Save (All Formats) + Save As Studio + 43 Shortcuts",
    featureMy: "ပထမအကြိမ်သာ မေးသော Smart Save + Save As Studio + Shortcuts ၄၃ မျိုး",
    inkwell: { status: "yes", label: "Smart Save + 43 Keys" },
    msWord: { status: "yes", label: "Native Desktop Save" },
    googleDocs: { status: "partial", label: "Cloud Auto-Only" },
    applePages: { status: "yes", label: "macOS Native Save" },
    libreOffice: { status: "yes", label: "Native Desktop Save" },
    notion: { status: "no", label: "Cloud Only" },
  },
  {
    id: "themes-cute",
    category: "ui-privacy",
    icon: "🎀",
    featureEn: "20 Full Themes (Transgirl, Lesbian, Coquette, Matcha) + Live Neko Cats & Voice",
    featureMy: "Theme ၂၀ မျိုး (Transgirl/Lesbian/Cute) + Live ကြောင်လေးနှင့် Neko အသံ",
    inkwell: { status: "yes", label: "20 Themes + Live Cats 🐱" },
    msWord: { status: "no", label: "4 Office Themes" },
    googleDocs: { status: "no", label: "Light Only" },
    applePages: { status: "no", label: "System Light/Dark" },
    libreOffice: { status: "no", label: "Basic Light/Dark" },
    notion: { status: "no", label: "Light/Dark Only" },
  },
  {
    id: "privacy",
    category: "ui-privacy",
    icon: "🔒",
    featureEn: "Zero Telemetry, Local Crash Auto-Recovery & Built-in Git History",
    featureMy: "ဒေတာလုံးဝမကောက်ယူခြင်း (Zero Tracking) နှင့် Local Git History",
    inkwell: { status: "yes", label: "100% Private + Git" },
    msWord: { status: "no", label: "Cloud Telemetry" },
    googleDocs: { status: "no", label: "Cloud Stored" },
    applePages: { status: "partial", label: "iCloud Sync" },
    libreOffice: { status: "yes", label: "Private (No Git)" },
    notion: { status: "no", label: "Cloud Stored" },
  },
  {
    id: "web-pwa",
    category: "ui-privacy",
    icon: "🌐",
    featureEn: "100% Offline Browser Web App (PWA · Zero Login · Vercel No-VPN + Mirrors)",
    featureMy: "Browser ထဲမှာ အကောင့်မလို / မြန်မာ VPN မလို (Vercel) 100% Offline Web App",
    inkwell: { status: "yes", label: "100% Offline Web PWA" },
    msWord: { status: "no", label: "Online + Login Only" },
    googleDocs: { status: "partial", label: "Chrome Ext + Login" },
    applePages: { status: "no", label: "iCloud Online Only" },
    libreOffice: { status: "no", label: "Desktop Only" },
    notion: { status: "no", label: "Online + Login Only" },
  },
  {
    id: "cross-device-menus",
    category: "ui-privacy",
    icon: "📱",
    featureEn: "Adaptive Menus for Phone (Bottom Sheet), iPad/Tablet (44px), Windows & Mac",
    featureMy: "ဖုန်း (Bottom Sheet)၊ iPad/Tablet (44px Touch)၊ Windows (Ctrl) နှင့် Mac Menu Bar",
    inkwell: { status: "yes", label: "Phone · iPad · Win · Mac" },
    msWord: { status: "partial", label: "Separate Mobile App" },
    googleDocs: { status: "partial", label: "Limited Mobile Web" },
    applePages: { status: "no", label: "Apple Devices Only" },
    libreOffice: { status: "no", label: "Desktop Only" },
    notion: { status: "partial", label: "Web + Mobile App" },
  },
];

const COMPETITORS: { key: Exclude<CompetitorKey, "all">; name: string; short: string; emoji: string }[] = [
  { key: "msWord", name: "MS Word", short: "Word", emoji: "📘" },
  { key: "googleDocs", name: "Google Docs", short: "GDocs", emoji: "☁️" },
  { key: "applePages", name: "Apple Pages", short: "Pages", emoji: "🍎" },
  { key: "libreOffice", name: "LibreOffice", short: "Libre", emoji: "📄" },
  { key: "notion", name: "Notion", short: "Notion", emoji: "⬛" },
];

function StatusChip({ cell }: { cell: { status: CellStatus; label: string } }) {
  return (
    <span className={`cmp-cell-pill status-${cell.status}`}>
      <span className="cmp-pill-ic" aria-hidden="true">
        {cell.status === "yes" ? (
          <Check size={11} strokeWidth={2.8} />
        ) : cell.status === "partial" ? (
          <Minus size={11} strokeWidth={2.6} />
        ) : cell.status === "paid" ? (
          <DollarSign size={10} strokeWidth={2.6} />
        ) : (
          <X size={11} strokeWidth={2.6} />
        )}
      </span>
      <span>{cell.label}</span>
    </span>
  );
}

export function AppShowcaseScreen({
  uiLanguage = "bilingual",
  hasActiveSession = false,
  activeDocTitle,
  onClose,
  onStartWriting,
  onApplyTheme,
}: AppShowcaseScreenProps) {
  const [lang, setLang] = useState<ShowcaseLang>(
    uiLanguage === "my" || uiLanguage === "bilingual" ? uiLanguage : "en"
  );
  const [activeUiZone, setActiveUiZone] = useState<UiZoneId>("canvas");
  const [pillarFilter, setPillarFilter] = useState<PillarCategory>("all");
  const [cmpFilter, setCmpFilter] = useState<CompareCategory>("all");
  const [competitorView, setCompetitorView] = useState<CompetitorKey>("all");

  const showMy = lang === "my" || lang === "bilingual";
  const showEn = lang === "en" || lang === "bilingual";

  const selectedZone = useMemo(
    () => UI_WORKSPACE_ZONES.find((z) => z.id === activeUiZone) ?? UI_WORKSPACE_ZONES[0],
    [activeUiZone]
  );

  const filteredPillars = useMemo(
    () =>
      pillarFilter === "all"
        ? FEATURE_PILLARS
        : FEATURE_PILLARS.filter((p) => p.category === pillarFilter),
    [pillarFilter]
  );

  const filteredComparison = useMemo(
    () =>
      cmpFilter === "all"
        ? COMPARISON_ROWS
        : COMPARISON_ROWS.filter((r) => r.category === cmpFilter),
    [cmpFilter]
  );

  const visibleCompetitors = useMemo(
    () =>
      competitorView === "all"
        ? COMPETITORS
        : COMPETITORS.filter((c) => c.key === competitorView),
    [competitorView]
  );

  // Compute honest dynamic scorecard from COMPARISON_ROWS
  const scorecards = useMemo(() => {
    const total = COMPARISON_ROWS.length;
    const calc = (key: "inkwell" | Exclude<CompetitorKey, "all">) => {
      let full = 0;
      let partial = 0;
      for (const r of COMPARISON_ROWS) {
        const st = r[key].status;
        if (st === "yes") full += 1;
        else if (st === "partial") partial += 1;
      }
      const pct = Math.round(((full + partial * 0.45) / total) * 100);
      return { full, partial, total, pct };
    };
    return {
      inkwell: calc("inkwell"),
      msWord: calc("msWord"),
      googleDocs: calc("googleDocs"),
      applePages: calc("applePages"),
      libreOffice: calc("libreOffice"),
      notion: calc("notion"),
    };
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="showcase-screen" role="dialog" aria-label="About NekoFolio & Comparisons">
      {/* Sticky Cute Pastel Top Nav */}
      <header className="showcase-topbar">
        <div className="showcase-top-left">
          <button type="button" className="showcase-back-btn" onClick={onClose}>
            <ArrowLeft size={14} />
            <span>
              {hasActiveSession
                ? lang === "my"
                  ? `«${activeDocTitle || "စာတမ်း"}» သို့ ပြန်သွားမည်`
                  : `Back to “${activeDocTitle || "Editor"}”`
                : lang === "my"
                ? "ပြန်ထွက်မည်"
                : "Back"}
            </span>
          </button>
          <span className="showcase-brand-chip">
            🌸 NekoFolio · Full Guide, UI &amp; Comparisons
          </span>
        </div>

        <nav className="showcase-jump-nav" aria-label="Guide Sections">
          <button type="button" onClick={() => scrollToSection("sc-story")}>
            🌸 Story
          </button>
          <button type="button" onClick={() => scrollToSection("sc-webapp")}>
            🌐 Web App &amp; Devices
          </button>
          <button type="button" onClick={() => scrollToSection("sc-ui-guide")}>
            🖥️ UI Guide
          </button>
          <button type="button" onClick={() => scrollToSection("sc-pillars")}>
            ✨ Features ({FEATURE_PILLARS.length})
          </button>
          <button type="button" onClick={() => scrollToSection("sc-compare")}>
            📊 Compare ({COMPARISON_ROWS.length})
          </button>
          <button type="button" onClick={() => scrollToSection("sc-replace")}>
            🎀 Value
          </button>
          <button type="button" onClick={() => scrollToSection("sc-maker")}>
            💖 Themes &amp; Maker
          </button>
        </nav>

        <div className="showcase-top-right">
          <div className="showcase-lang-seg" role="group" aria-label="Reading Language">
            {(
              [
                ["bilingual", "မြန်မာ + EN"],
                ["my", "မြန်မာ"],
                ["en", "EN"],
              ] as [ShowcaseLang, string][]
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
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
      </header>

      {/* Main Scrollable Cute Magazine Body */}
      <div className="showcase-scroll">
        {/* SECTION 1: HERO STORY */}
        <section className="showcase-hero" id="sc-story">
          <div className="showcase-pride-strip" aria-hidden="true" />
          <div className="showcase-hero-sparkles" aria-hidden="true">
            <span>✨</span>
            <span>🌸</span>
            <span>🎀</span>
            <span>🐱</span>
          </div>

          <div className="showcase-mascot-parade" aria-hidden="true">
            <div className="sc-mascot-bubble b1">
              <CuteKittyLoaderSvg size={64} />
              <span>Ink-Kitty</span>
            </div>
            <div className="sc-mascot-bubble b2">
              <CuteOwlMascotSvg size={64} />
              <span>Quill-Owl</span>
            </div>
            <div className="sc-mascot-bubble b3">
              <CuteBlossomStarSvg size={64} />
              <span>Blossom</span>
            </div>
            <div className="sc-mascot-bubble b4">
              <CuteErrorBunnySvg size={62} />
              <span>Mochi-Bunny</span>
            </div>
          </div>

          <div className="showcase-hero-badge">
            ✨ Neko Ecosystem (v0.3.1 · 6 Standalone Apps) · Web Offline PWA (Vercel No-VPN + Cloudflare + GitHub) &amp; macOS Desktop
          </div>

          <h1 className="showcase-hero-title">
            {lang === "my"
              ? "NekoFolio — မြန်မာနှင့် နိုင်ငံတကာ စာရေးသူများအတွက် 100% Offline Web & Desktop စာစီစာရိုက် စတူဒီယို ✨"
              : "NekoFolio — Your Cozy, 100% Offline Web & Desktop Word Processor for Global & Myanmar Writers ✨"}
          </h1>

          {showMy && (
            <p className="showcase-hero-lead my">
              <strong>NekoFolio</strong> သည် မြန်မာစာရေးသူများ၊ ကျောင်းသား/ကျောင်းသူများ၊ သုတေသီများ၊ ဘာသာပြန်သူများနှင့် စာအုပ်ထုတ်ဝေလိုသူများအတွက်
              <strong> အင်တာနက်လုံးဝမလိုဘဲ (100% Offline)</strong> အသုံးပြုနိုင်အောင် အသေးစိတ် တည်ဆောက်ထားသော macOS စာစီစာရိုက်နှင့် ထုတ်ဝေရေး App တစ်ခုဖြစ်ပါသည်။
              <strong> မြန်မာစာလုံးပေါင်းစစ်စနစ် (68,506 words)</strong>၊ <strong>English Grammar + 3-Engine Paraphraser</strong>၊
              <strong> ဘာသာ ၅ မျိုး Offline အဘိဓာန် (300+ MB)</strong>၊ <strong>Local AI (SmolLM2 + Ollama)</strong>၊
              <strong> Footnotes/Endnotes + 3-Zone Header/Footer + Typst PDF/EPUB3/DOCX</strong>၊
              <strong> Smart Save + 43 Shortcuts</strong> နဲ့ <strong>Theme ၂၀ မျိုး + Live ကြောင်လေး (Neko အသံ ၁၄ မျိုး)</strong> အားလုံးကို တစ်နေရာတည်းမှာ ပေါင်းစည်းပေးထားပါတယ်။
            </p>
          )}

          {showEn && (
            <p className="showcase-hero-lead en">
              <strong>NekoFolio</strong> unites Microsoft Word–grade true pagination, Grammarly-grade offline English proofing,
              QuillBot-style offline WordNet paraphrasing, 68,506-word Myanmar spelling &amp; Rabbit Zawgyi tools, 5 SQLite dictionaries,
              bundled Typst 0.15.1 &amp; Pandoc 3.14 book publishing, and joyful inclusive design (20 themes + optional Live Cute Cats &amp; 14 Neko voices)
              inside one private, zero-subscription macOS desktop studio.
            </p>
          )}

          <div className="sc-alpha-notice" role="note">
            <strong>✨ NekoFolio v0.3.1 · Neko Ecosystem (6 Standalone Apps)</strong>
            {showMy && (
              <p className="my">
                NekoFolio သည် လက်ရှိတွင် <strong>Alpha စမ်းသပ်ဗားရှင်း</strong> အဆင့်သာဖြစ်ပြီး အပြည့်အစုံ မပြီးပြတ်သေးပါ။
                Feature အသစ်များနှင့် UI/Export ပြုပြင်မှုများ ဆက်တိုက်ထည့်သွင်းနေဆဲဖြစ်သောကြောင့် အရေးကြီးစာမူများကို
                <code>.docx</code> / <code>.md</code> ဖြင့် Backup ပုံမှန်သိမ်းထားပေးပါ။
              </p>
            )}
            {showEn && (
              <p className="en">
                NekoFolio is currently an early <strong>Alpha preview</strong> and is not yet feature-complete.
                Expect ongoing improvements and occasional rough edges — please keep regular exported backups
                of important manuscripts and share feedback on GitHub.
              </p>
            )}
          </div>

          {/* Key Verified Stats Strip */}
          <div className="showcase-stats-grid">
            <div className="sc-stat-card">
              <strong>68,506</strong>
              <span>Offline Myanmar Lexicon &amp; SymSpell Words</span>
            </div>
            <div className="sc-stat-card">
              <strong>300+ MB</strong>
              <span>5 Bundled SQLite FTS5 Dictionaries</span>
            </div>
            <div className="sc-stat-card">
              <strong>20 Themes</strong>
              <span>Transgirl · Lesbian · Coquette · Matcha · Pride</span>
            </div>
            <div className="sc-stat-card">
              <strong>28 Styles · 22 Covers</strong>
              <span>Double-Click Quick Studio · 24 Table Designs</span>
            </div>
            <div className="sc-stat-card">
              <strong>43 Keys · 14 Neko SFX</strong>
              <span>macOS Word Shortcuts + Live Cute Cats 🐱</span>
            </div>
            <div className="sc-stat-card">
              <strong>$0 · Web + Mac</strong>
              <span>100% Offline PWA · Phone, iPad, Win &amp; Mac</span>
            </div>
          </div>

          <div className="showcase-hero-actions">
            <button type="button" className="primary-btn sc-cta-primary" onClick={onStartWriting}>
              <Sparkles size={15} />
              {lang === "my" ? "စာစတင်ရေးသားမည် ✨" : "Open My Cozy Desk & Write ✨"}
            </button>
            <button
              type="button"
              className="secondary-btn sc-cta-sec"
              onClick={() => scrollToSection("sc-webapp")}
            >
              🌐 {lang === "my" ? "Web App & စက်အားလုံး" : "Web App & All Devices"}
            </button>
            <button
              type="button"
              className="secondary-btn sc-cta-sec"
              onClick={() => scrollToSection("sc-ui-guide")}
            >
              🖥️ {lang === "my" ? "UI အသုံးပြုပုံ ရှင်းလင်းချက်" : "Interactive UI Walkthrough"}
            </button>
            <button
              type="button"
              className="secondary-btn sc-cta-sec"
              onClick={() => scrollToSection("sc-compare")}
            >
              📊 {lang === "my" ? "နှိုင်းယှဉ်ချက်ဇယား ကြည့်မည်" : "Comparison Matrix"}
            </button>
          </div>
        </section>

        {/* SECTION 1.5: OFFICIAL 100% OFFLINE WEB APP (PWA) & EVERY-DEVICE ADAPTIVE STUDIO */}
        <section className="showcase-section" id="sc-webapp">
          <div className="showcase-sec-head">
            <span className="sc-kicker">🌐 OFFICIAL OFFLINE WEB APP (PWA) &amp; CROSS-DEVICE STUDIO</span>
            <h2>
              {lang === "my"
                ? "Browser ထဲမှာတင် 100% Offline သုံးနိုင်သော Web App (မြန်မာ VPN မလို Vercel ပါဝင်)"
                : "100% Offline Web App (Vercel Myanmar No-VPN + Global Mirrors) & Every-Device Comfort"}
            </h2>
            {showMy && (
              <p className="my">
                NekoFolio ကို macOS Desktop App အနေနဲ့သာမက <strong>100% Offline Web App (PWA)</strong> အနေနဲ့
                မြန်မာနိုင်ငံမှ <strong>VPN မပါဘဲ တိုက်ရိုက်ဝင်သုံးနိုင်သော Vercel</strong> (<code>inkwell-studio-ten.vercel.app</code>)
                နှင့် နိုင်ငံတကာ Mirror များဖြစ်သော <strong>Cloudflare Pages</strong>၊ <strong>GitHub Pages</strong> တို့တွင် အခမဲ့ တင်ပေးထားပါသည်။
                Website ကို ပထမအကြိမ်ဖွင့်ချိန်တွင် <strong>0% → 100% Live Download Screen</strong> ဖြင့် ဖိုင် ၁၁၀ ခုလုံး
                (ဘာသာ ၅ မျိုး Offline အဘိဓာန် ၉၅၇,၇၁၀ လုံး၊ ၆၈,၅၀၆ လုံးပါ မြန်မာစာလုံးပေါင်းစစ်၊ မြန်မာဖောင့် ၁၁ မျိုး၊ Harper WASM Grammar နှင့် Neko အသံ ၁၄ မျိုး)
                ကို Browser Service Worker Cache ထဲ အပြီးသိမ်းဆည်းပေးပြီး 100% ပြည့်သည်နှင့် အင်တာနက်လုံးဝပိတ်ထားလည်း အပြည့်အဝ Offline သုံးနိုင်ပါသည်။
              </p>
            )}
            {showEn && (
              <p className="en">
                Available in Myanmar with <strong>zero VPN via Vercel</strong> (<code>inkwell-studio-ten.vercel.app</code>)
                and globally via <strong>Cloudflare Pages</strong> &amp; <strong>GitHub Pages</strong> with zero login.
                First-time visitors see a transparent <strong>0% → 100% Offline Download Gate</strong> that caches all 110 assets
                (editor engine, 11 Myanmar Unicode fonts, all 5 offline dictionaries totaling 957,710 entries, 68,506-word Myanmar lexicon,
                Harper WASM grammar, and 14 Neko voices) locally via Service Worker + IndexedDB — unlocking true Airplane-Mode writing
                on phones, iPads, Android tablets, Windows laptops, desktops, Linux, and Macs.
              </p>
            )}
          </div>

          <div className="sc-webapp-links-grid">
            <a
              href="https://nekofolio.htet.uk"
              target="_blank"
              rel="noreferrer"
              className="sc-webapp-link-card vercel"
            >
              <div className="sc-webapp-link-top">
                <Globe size={17} />
                <span className="sc-webapp-badge sc-webapp-badge-primary">🌟 Official Domain · htet.uk</span>
              </div>
              <strong>nekofolio.htet.uk</strong>
              <span>
                {lang === "my"
                  ? "ကိုယ်ပိုင် Domain (htet.uk · type.htet.uk · wiki.htet.uk · hub.htet.uk)"
                  : "Official Custom Domain (Htet Official: htet.uk · NekoType: type.htet.uk)"}
              </span>
            </a>

            <a
              href="https://htet.uk"
              target="_blank"
              rel="noreferrer"
              className="sc-webapp-link-card"
            >
              <div className="sc-webapp-link-top">
                <Sparkles size={17} />
                <span className="sc-webapp-badge">Personal Website</span>
              </div>
              <strong>htet.uk</strong>
              <span>
                {lang === "my"
                  ? "Htet Official ကိုယ်ပိုင် သုတေသနနှင့် စာပေ Website"
                  : "Htet Official Research Archive & Personal Website"}
              </span>
            </a>

            <a
              href="https://inkwell-studio-ten.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="sc-webapp-link-card vercel"
            >
              <div className="sc-webapp-link-top">
                <Globe size={17} />
                <span className="sc-webapp-badge sc-webapp-badge-primary">🇲🇲 Myanmar No-VPN · Vercel</span>
              </div>
              <strong>inkwell-studio-ten.vercel.app</strong>
              <span>
                {lang === "my"
                  ? "မြန်မာနိုင်ငံမှ VPN မပါဘဲ တိုက်ရိုက်ဝင်သုံးနိုင်သော အဓိက Web App"
                  : "Primary Web App · Works directly in Myanmar without VPN"}
              </span>
            </a>

            <a
              href="https://nekofolio.pages.dev"
              target="_blank"
              rel="noreferrer"
              className="sc-webapp-link-card cf"
            >
              <div className="sc-webapp-link-top">
                <Sparkles size={17} />
                <span className="sc-webapp-badge">Cloudflare Mirror</span>
              </div>
              <strong>nekofolio.pages.dev</strong>
              <span>
                {lang === "my"
                  ? "Cloudflare Global Edge Mirror (မြန်မာတွင် VPN လိုအပ်နိုင်)"
                  : "Global Cloudflare Pages Edge CDN Mirror"}
              </span>
            </a>

            <a
              href="https://htetofficial.github.io/nekofolio/"
              target="_blank"
              rel="noreferrer"
              className="sc-webapp-link-card"
            >
              <div className="sc-webapp-link-top">
                <Globe size={17} />
                <span className="sc-webapp-badge">GitHub Pages Mirror</span>
              </div>
              <strong>htetofficial.github.io/nekofolio</strong>
              <span>
                {lang === "my"
                  ? "GitHub Pages Mirror (မြန်မာတွင် VPN လိုအပ်နိုင်)"
                  : "Official GitHub Pages Mirror · Auto-deployed from main"}
              </span>
            </a>

            <a
              href="https://github.com/htetofficial/nekofolio"
              target="_blank"
              rel="noreferrer"
              className="sc-webapp-link-card gh"
            >
              <div className="sc-webapp-link-top">
                <BookOpen size={17} />
                <span className="sc-webapp-badge">Public Source &amp; .dmg</span>
              </div>
              <strong>github.com/htetofficial/nekofolio</strong>
              <span>
                {lang === "my"
                  ? "Public Open-Source Repository နှင့် macOS .dmg Releases"
                  : "Public Open-Source Codebase, Issues & macOS Releases"}
              </span>
            </a>
          </div>

          {!isTauriRuntime() && (
            <div className="sc-webapp-portal-cta">
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  onClose();
                  window.dispatchEvent(new CustomEvent("inkwell:open-web-portal"));
                }}
              >
                <Globe size={14} />{" "}
                {lang === "my"
                  ? "Website & Offline Cache Status စာမျက်နှာ ဖွင့်ကြည့်မည်"
                  : "Open Official Website & Offline Cache Console"}
              </button>
            </div>
          )}

          <div className="sc-devices-adapt-grid">
            <div className="sc-dev-card">
              <div className="sc-dev-head">
                <Tablet size={16} />
                <strong>iPad &amp; Android Tablets</strong>
              </div>
              <p>
                {lang === "my"
                  ? "44px Touch-Scrollable File · Edit · Insert · View · Tools · Help Bar၊ Popover Menu အကျယ်နှင့် Slide-over Sidebars များဖြင့် လက်ဖြင့်ထိသုံးရ အလွန်အဆင်ပြေသည်။"
                  : "Touch-scrollable File · Edit · Insert · View · Tools · Help pill bar, 44px tap popovers with quick category pills, and slide-over panels."}
              </p>
            </div>

            <div className="sc-dev-card">
              <div className="sc-dev-head">
                <Smartphone size={16} />
                <strong>iPhone &amp; Android Phones</strong>
              </div>
              <p>
                {lang === "my"
                  ? "☰ Menu ခလုတ်တစ်ချက်နှိပ်ရုံဖြင့် အောက်မှတက်လာသော Bottom Sheet Drawer ဖြင့် File/Edit/Insert/View/Tools/Help အားလုံးကို လက်မတစ်ချောင်းတည်းဖြင့် သုံးနိုင်သည်။"
                  : "Clean ☰ Menu opens a thumb-reachable full-width Bottom Sheet for all 6 menu groups, plus fluid full-width mobile pages and safe-area padding."}
              </p>
            </div>

            <div className="sc-dev-card">
              <div className="sc-dev-head">
                <Laptop size={16} />
                <strong>Windows Laptops &amp; Desktops</strong>
              </div>
              <p>
                {lang === "my"
                  ? "Ctrl+S, Ctrl+Shift+S, Alt+Ctrl+H Shortcut များအဖြစ် အလိုအလျောက်ပြောင်းပြပြီး 1366×768 Laptop မှ 4K Monitor အထိ Menu မပြတ်အောင် Viewport Clamp လုပ်ထားသည်။"
                  : "Auto-translates shortcuts to Ctrl+S / Ctrl+Shift+S / Alt+Ctrl+H, clamps dropdowns cleanly on 1366×768 laptops through 4K monitors, and supports Edge/Chrome PWA install."}
              </p>
            </div>

            <div className="sc-dev-card">
              <div className="sc-dev-head">
                <Monitor size={16} />
                <strong>macOS Desktop &amp; Linux / Chromebook</strong>
              </div>
              <p>
                {lang === "my"
                  ? "macOS .dmg တွင် Typst 0.15.1, Pandoc 3.14, SQLite အဘိဓာန် ၅ မျိုးနှင့် SmolLM2 Local AI ပါဝင်ပြီး Linux/Chromebook တွင် PWA အဖြစ် Offline သုံးနိုင်သည်။"
                  : "Native macOS .dmg adds Typst 0.15.1, Pandoc 3.14, 5 SQLite dictionaries & SmolLM2 AI; Linux and Chromebooks run the full Offline Web PWA seamlessly."}
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2: NEW INTERACTIVE UI ARCHITECTURE & WORKSPACE GUIDE */}
        <section className="showcase-section" id="sc-ui-guide">
          <div className="sc-section-head">
            <span className="sc-kicker">🖥️ INTERACTIVE UI &amp; WORKSPACE ARCHITECTURE GUIDE</span>
            <h2>
              {lang === "my"
                ? "NekoFolio ၏ UI ဖွဲ့စည်းပုံနှင့် နေရာတစ်ခုချင်းစီ အသုံးပြုပုံ ရှင်းလင်းချက်"
                : "Interactive UI Tour: Inside Every Zone of NekoFolio"}
            </h2>
            <p>
              {lang === "my"
                ? "အောက်ပါ App ပုံစံငယ်ထဲက နေရာတစ်ခုချင်းစီကို နှိပ်ပြီး ဘယ်ခလုတ်တွေ ဘာလုပ်သလဲ၊ ဘယ် Shortcut နဲ့ မြန်မြန်သုံးနိုင်သလဲဆိုတာ အသေးစိတ် ကြည့်ရှုနိုင်ပါတယ်။"
                : "Click any highlighted region of the workspace blueprint below to explore its exact tools, ergonomics, and macOS shortcuts."}
            </p>
          </div>

          {/* Interactive Blueprint + Live Inspector Card */}
          <div className="sc-ui-tour-grid">
            <div className="sc-ui-blueprint" role="region" aria-label="Interactive NekoFolio UI Map">
              <div className="sc-bp-window-bar">
                <span className="sc-bp-dot r" />
                <span className="sc-bp-dot y" />
                <span className="sc-bp-dot g" />
                <span className="sc-bp-caption">
                  NekoFolio Workspace Map — Click any zone ✨
                </span>
              </div>

              <button
                type="button"
                className={`sc-bp-zone z-topbar ${activeUiZone === "topbar" ? "active" : ""}`}
                onClick={() => {
                  setActiveUiZone("topbar");
                  playNekoSound("cute");
                }}
              >
                <span className="sc-bp-num">01</span>
                <span>Top Bar · Smart Save (⌘S) · Menus · Publish · 20 Themes · EN/MY</span>
              </button>

              <button
                type="button"
                className={`sc-bp-zone z-tabs ${activeUiZone === "tabs" ? "active" : ""}`}
                onClick={() => {
                  setActiveUiZone("tabs");
                  playNekoSound("cute");
                }}
              >
                <span className="sc-bp-num">02</span>
                <span>Document Tabs · [Chapter 1.docx] [Thesis.odt] [Notes.md] [+]</span>
              </button>

              <button
                type="button"
                className={`sc-bp-zone z-ribbon ${activeUiZone === "ribbon" ? "active" : ""}`}
                onClick={() => {
                  setActiveUiZone("ribbon");
                  playNekoSound("cute");
                }}
              >
                <span className="sc-bp-num">03</span>
                <span>14-Tab Word Ribbon · Home · Insert · Layout · Design · References · View</span>
              </button>

              <div className="sc-bp-middle">
                <button
                  type="button"
                  className={`sc-bp-zone z-sidebar ${activeUiZone === "sidebar" ? "active" : ""}`}
                  onClick={() => {
                    setActiveUiZone("sidebar");
                    playNekoSound("cute");
                  }}
                >
                  <span className="sc-bp-num">04</span>
                  <PanelLeft size={14} />
                  <strong>Left Nav</strong>
                  <small>Chapters · Pages · Find · Backups</small>
                </button>

                <button
                  type="button"
                  className={`sc-bp-zone z-canvas ${activeUiZone === "canvas" ? "active" : ""}`}
                  onClick={() => {
                    setActiveUiZone("canvas");
                    playNekoSound("cute");
                  }}
                >
                  <span className="sc-bp-num">05</span>
                  <div className="sc-bp-mini-sheet">
                    <div className="sc-bp-hf-line">3-Zone Header</div>
                    <div className="sc-bp-txt-l w75" />
                    <div className="sc-bp-txt-l" />
                    <div className="sc-bp-txt-l w60" />
                    <div className="sc-bp-cat-dot" title="Live Desk Cat">🐱</div>
                    <div className="sc-bp-hf-line bot">Footnotes · Page 1</div>
                  </div>
                  <strong>Paginated Canvas</strong>
                </button>

                <button
                  type="button"
                  className={`sc-bp-zone z-inspector ${activeUiZone === "inspector" ? "active" : ""}`}
                  onClick={() => {
                    setActiveUiZone("inspector");
                    playNekoSound("cute");
                  }}
                >
                  <span className="sc-bp-num">06</span>
                  <PanelRight size={14} />
                  <strong>Inspector &amp; 8 Panels</strong>
                  <small>Format · AI · Dict · Rewrite · Cite</small>
                </button>
              </div>

              <button
                type="button"
                className={`sc-bp-zone z-dock ${activeUiZone === "dock" ? "active" : ""}`}
                onClick={() => {
                  setActiveUiZone("dock");
                  playNekoSound("cute");
                }}
              >
                <span className="sc-bp-num">07</span>
                <span>Floating Studio Bar (Goal Ring · Dictate · Read) &amp; Status Bar (Zoom · MY+EN)</span>
              </button>
            </div>

            {/* Selected Zone Detail Card */}
            <div
              className="sc-ui-detail-card"
              style={{ ["--zone-accent" as string]: selectedZone.accent }}
            >
              <div className="sc-ui-zone-pills">
                {UI_WORKSPACE_ZONES.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    className={`sc-ui-zpill ${activeUiZone === z.id ? "active" : ""}`}
                    onClick={() => setActiveUiZone(z.id)}
                  >
                    {z.badge}
                  </button>
                ))}
              </div>

              <div className="sc-ui-detail-head">
                <span className="sc-ui-detail-badge">
                  <Layout size={12} /> {selectedZone.badge}
                </span>
                <kbd className="sc-kbd-pill">
                  <Keyboard size={11} style={{ marginRight: 4 }} />
                  {selectedZone.shortcut}
                </kbd>
              </div>

              {showMy && <h3 className="sc-pillar-title-my">{selectedZone.titleMy}</h3>}
              {showEn && <h4 className="sc-pillar-title-en">{selectedZone.titleEn}</h4>}
              {showMy && <p className="sc-pillar-desc my">{selectedZone.descMy}</p>}
              {showEn && <p className="sc-pillar-desc en">{selectedZone.descEn}</p>}

              <ul className="sc-pillar-list" style={{ marginTop: 4 }}>
                {selectedZone.controls.map((ctrl) => (
                  <li key={ctrl}>
                    <CheckCircle2 size={13} />
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 6 UI Design & Ergonomics Craft Cards */}
          <div className="sc-ui-ergonomics-grid">
            {UI_ERGONOMICS_CARDS.map((card) => (
              <article
                key={card.id}
                className="sc-ergo-card"
                style={{ ["--ergo-accent" as string]: card.accent }}
              >
                <div className="sc-ergo-top">
                  <span className="sc-ergo-emoji" aria-hidden="true">
                    {card.emoji}
                  </span>
                  <div className="sc-ergo-chips">
                    {card.chips.map((ch) => (
                      <span key={ch}>{ch}</span>
                    ))}
                  </div>
                </div>
                {showMy && <h4 className="sc-ergo-title-my">{card.titleMy}</h4>}
                {showEn && <h5 className="sc-ergo-title-en">{card.titleEn}</h5>}
                {showMy && <p className="sc-ergo-desc my">{card.descMy}</p>}
                {showEn && <p className="sc-ergo-desc en">{card.descEn}</p>}
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 3: DEEP-DIVE 12 PILLARS */}
        <section className="showcase-section" id="sc-pillars">
          <div className="sc-section-head">
            <span className="sc-kicker">✨ EVERYTHING INSIDE NEKOFOLIO (12 ENGINES)</span>
            <h2>
              {lang === "my"
                ? "App ထဲမှာ ဘာတွေပါဝင်ပြီး ဘယ်လိုအလုပ်လုပ်သလဲ? (အသေးစိတ် ၁၂ ကဏ္ဍ)"
                : "Deep-Dive Guide: All 12 Built-In Offline Engines & Studios"}
            </h2>
            <p>
              {lang === "my"
                ? "အင်တာနက်ဖြတ်ထားချိန်မှာတောင် အပြည့်အဝ အလုပ်လုပ်နိုင်အောင် စနစ်တကျ ပေါင်းစည်းတည်ဆောက်ထားတဲ့ အဓိက စနစ်ကြီး ၁၂ ခု"
                : "Every engine below is genuinely bundled, tested, and verified to run offline on your Mac."}
            </p>
          </div>

          <div className="sc-cmp-filters" role="tablist" aria-label="Filter Feature Pillars">
            {(
              [
                ["all", `✨ All Pillars (${FEATURE_PILLARS.length})`],
                ["writing", "📝 Writing, Save & Canvas (3)"],
                ["myanmar-ai", "🇲🇲 Myanmar, Dict & AI (5)"],
                ["publishing", "📚 Notes, H&F, Styles & Export (3)"],
                ["design-cozy", "🌸 Themes & Live Neko (1)"],
              ] as [PillarCategory, string][]
            ).map(([cat, lbl]) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={pillarFilter === cat}
                className={`sc-cmp-filter-btn ${pillarFilter === cat ? "active" : ""}`}
                onClick={() => setPillarFilter(cat)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="sc-pillars-grid">
            {filteredPillars.map((p) => (
              <article
                key={p.id}
                className="sc-pillar-card"
                style={{ ["--pillar-accent" as string]: p.accent }}
              >
                <div className="sc-pillar-top">
                  <span className="sc-pillar-emoji" aria-hidden="true">
                    {p.emoji}
                  </span>
                  <span className="sc-pillar-badge">{p.badge}</span>
                </div>
                {showMy && <h3 className="sc-pillar-title-my">{p.titleMy}</h3>}
                {showEn && <h4 className="sc-pillar-title-en">{p.titleEn}</h4>}
                {showMy && <p className="sc-pillar-desc my">{p.summaryMy}</p>}
                {showEn && <p className="sc-pillar-desc en">{p.summaryEn}</p>}
                <ul className="sc-pillar-list">
                  {p.highlights.map((h) => (
                    <li key={h}>
                      <CheckCircle2 size={13} />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 4: REDESIGNED HEAD-TO-HEAD COMPARISON MATRIX + SCORECARD */}
        <section className="showcase-section" id="sc-compare">
          <div className="sc-section-head">
            <span className="sc-kicker">📊 HONEST HEAD-TO-HEAD COMPARISON ({COMPARISON_ROWS.length} CRITERIA)</span>
            <h2>
              {lang === "my"
                ? "NekoFolio နှင့် နာမည်ကြီး Word Processor များ နှိုင်းယှဉ်ချက်ဇယား"
                : "How NekoFolio Compares Against Major Writing Apps"}
            </h2>
            <p>
              {lang === "my"
                ? "အားလုံး ၆ ခုတွဲကြည့်နိုင်သလို ကိုယ်သိချင်တဲ့ App တစ်ခုချင်းစီ (1-vs-1) ရွေးပြီးလည်း ရှင်းရှင်းလင်းလင်း နှိုင်းယှဉ်ကြည့်နိုင်ပါတယ်။"
                : "View the full 6-app matrix or click any competitor below for a clean zero-scroll 1-vs-1 spotlight comparison."}
            </p>
          </div>

          {/* Visual Scorecard Summary Strip */}
          <div className="sc-scorecard-grid">
            <div className="sc-score-card is-winner">
              <div className="sc-score-top">
                <span className="sc-score-name">
                  <Crown size={14} /> NekoFolio
                </span>
                <strong>
                  {scorecards.inkwell.full}/{scorecards.inkwell.total}
                </strong>
              </div>
              <div className="sc-score-bar">
                <div style={{ width: `${scorecards.inkwell.pct}%` }} />
              </div>
              <small>100% Full Built-in Offline ✨</small>
            </div>

            {COMPETITORS.map((comp) => {
              const sc = scorecards[comp.key];
              const isSpotlight = competitorView === comp.key;
              return (
                <button
                  key={comp.key}
                  type="button"
                  className={`sc-score-card ${isSpotlight ? "is-focused" : ""}`}
                  onClick={() =>
                    setCompetitorView((cur) => (cur === comp.key ? "all" : comp.key))
                  }
                  title={`Click to compare NekoFolio 1-vs-1 against ${comp.name}`}
                >
                  <div className="sc-score-top">
                    <span className="sc-score-name">
                      {comp.emoji} {comp.name}
                    </span>
                    <strong>
                      {sc.full}/{sc.total}
                    </strong>
                  </div>
                  <div className="sc-score-bar muted">
                    <div style={{ width: `${sc.pct}%` }} />
                  </div>
                  <small>
                    {sc.full} full · {sc.partial} partial {isSpotlight ? "· Focused" : "· Click 1v1"}
                  </small>
                </button>
              );
            })}
          </div>

          {/* Filter + 1v1 Spotlight Controls + Legend */}
          <div className="sc-cmp-toolbar">
            <div className="sc-cmp-filters" role="tablist" style={{ marginBottom: 0 }}>
              {(
                [
                  ["all", `✨ All (${COMPARISON_ROWS.length})`],
                  ["myanmar", "🇲🇲 Myanmar (4)"],
                  ["ai", "🧠 AI & Proofing (4)"],
                  ["publishing", "📖 Layout & Export (6)"],
                  ["ui-privacy", "🌸 UI, Themes & Privacy (4)"],
                ] as [CompareCategory, string][]
              ).map(([cat, lbl]) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={cmpFilter === cat}
                  className={`sc-cmp-filter-btn ${cmpFilter === cat ? "active" : ""}`}
                  onClick={() => setCmpFilter(cat)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="sc-cmp-view-row">
              <div className="sc-cmp-vs-picker" role="group" aria-label="Comparison View Mode">
                <button
                  type="button"
                  className={competitorView === "all" ? "active" : ""}
                  onClick={() => setCompetitorView("all")}
                >
                  All 6 Apps
                </button>
                {COMPETITORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className={competitorView === c.key ? "active" : ""}
                    onClick={() => setCompetitorView(c.key)}
                  >
                    vs {c.short}
                  </button>
                ))}
              </div>

              <div className="sc-cmp-legend" aria-label="Status Legend">
                <span className="cmp-cell-pill status-yes">
                  <Check size={10} /> Full Built-in
                </span>
                <span className="cmp-cell-pill status-partial">
                  <Minus size={10} /> Partial
                </span>
                <span className="cmp-cell-pill status-paid">
                  <DollarSign size={10} /> Paid
                </span>
                <span className="cmp-cell-pill status-no">
                  <X size={10} /> No
                </span>
              </div>
            </div>
          </div>

          <div
            className={`sc-cmp-table-wrap upgraded ${
              competitorView !== "all" ? "is-spotlight" : ""
            }`}
          >
            <table className="sc-cmp-table upgraded">
              <thead>
                <tr>
                  <th className="col-feat sticky-col">
                    {lang === "my" ? "စွမ်းဆောင်ရည် / Feature" : "Feature / စွမ်းဆောင်ရည်"}
                  </th>
                  <th className="col-inkwell">
                    <span className="cmp-th-winner">
                      <Crown size={13} /> NekoFolio
                    </span>
                  </th>
                  {visibleCompetitors.map((comp) => (
                    <th key={comp.key} className="col-comp">
                      <span>
                        {comp.emoji} {comp.name}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredComparison.map((row) => (
                  <tr key={row.id}>
                    <td className="col-feat sticky-col">
                      <div className="cmp-feat-row">
                        <span className="cmp-feat-icon" aria-hidden="true">
                          {row.icon}
                        </span>
                        <div>
                          {showMy && <div className="cmp-feat-my">{row.featureMy}</div>}
                          {showEn && <div className="cmp-feat-en">{row.featureEn}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="col-inkwell">
                      <StatusChip cell={row.inkwell} />
                    </td>
                    {visibleCompetitors.map((comp) => (
                      <td key={comp.key} className="col-comp">
                        <StatusChip cell={row[comp.key]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 5: 5-IN-1 REPLACEMENT STORIES */}
        <section className="showcase-section" id="sc-replace">
          <div className="sc-section-head">
            <span className="sc-kicker">🎀 ONE COZY STUDIO INSTEAD OF 5 PAID SUBSCRIPTIONS</span>
            <h2>
              {lang === "my"
                ? "ဘာကြောင့် App အများကြီး ဖွင့်ထားစရာမလိုတော့တာလဲ?"
                : "Why Writers Switch from 5 Separate Tools to NekoFolio"}
            </h2>
          </div>

          <div className="sc-vs-cards">
            <div className="sc-vs-card pink">
              <div className="sc-vs-head">
                <ShieldCheck size={18} />
                <strong>NekoFolio vs Grammarly + QuillBot</strong>
              </div>
              {showMy && (
                <p className="my">
                  Grammarly Premium နဲ့ QuillBot Pro ကို တွဲသုံးရင် တစ်နှစ်ကို ဒေါ်လာရာချီကုန်ပြီး အင်တာနက်အမြဲလိုအပ်သလို ကိုယ့်စာတွေကို Cloud Server တွေဆီ ပို့ရပါတယ်။
                  NekoFolio ထဲမှာတော့ <strong>Harper WASM + Hunspell + write-good + Ateeqq/Vamsi/RasaHQ Paraphraser + 52MB WordNet</strong> အားလုံး <strong>100% Offline နဲ့ အခမဲ့</strong> ပါဝင်ပြီးသားပါ။
                </p>
              )}
              {showEn && (
                <p className="en">
                  Grammarly + QuillBot require expensive subscriptions and upload every keystroke to cloud servers.
                  NekoFolio combines offline Harper grammar, Hunspell spelling, write-good clarity, and 3-engine WordNet paraphrasing right on your Mac with zero cloud dependency.
                </p>
              )}
            </div>

            <div className="sc-vs-card blue">
              <div className="sc-vs-head">
                <Languages size={18} />
                <strong>NekoFolio vs MS Word (for Myanmar Writers)</strong>
              </div>
              {showMy && (
                <p className="my">
                  MS Word မှာ မြန်မာစာရိုက်တဲ့အခါ Font တွေမကိုက်တာ၊ စာလုံးပေါင်းမစစ်ပေးတာ၊ Zawgyi ဖိုင်တွေ ဖွင့်မရတာ၊ အင်္ဂလိပ်-မြန်မာ အဘိဓာန်ရှာဖို့ Browser ပြန်ထွက်ရတာတွေ ကြုံရတတ်ပါတယ်။
                  NekoFolio မှာတော့ <strong>Pyidaungsu Built-in Font + Auto Font Pairing + 68.5K mySpellChecker/mySpellCorrect + Rabbit Converter + Ornagai 70MB Dictionary</strong> အားလုံး တစ်စုတစ်စည်းတည်း ပါဝင်ပါတယ်။
                </p>
              )}
              {showEn && (
                <p className="en">
                  Standard word processors treat Burmese as an afterthought — broken line-heights, no spell checker, no Zawgyi converter, and no EN↔MY dictionary.
                  NekoFolio treats Myanmar Unicode as a first-class publishing language with built-in Pyidaungsu, automatic script-aware fonts, 68.5K spell checking, and offline Ornagai lookups.
                </p>
              )}
            </div>

            <div className="sc-vs-card purple">
              <div className="sc-vs-head">
                <BookOpen size={18} />
                <strong>NekoFolio vs Scrivener + LaTeX + Browser Tabs</strong>
              </div>
              {showMy && (
                <p className="my">
                  စာအုပ်တစ်အုပ်၊ သုတေသနစာတမ်းတစ်စောင် ရေးဖို့ Scrivener (Chapter စီရန်), Zotero (ကိုးကား), LaTeX (PDF စီရန်), Google Translate/Dict စသဖြင့် App တွေကူးပြောင်းနေစရာမလိုဘဲ
                  <strong> Manuscript Chapters + Footnotes/Endnotes + 3-Zone H&amp;F + Citations + KaTeX Math + Typst PDF + EPUB3 + DOCX</strong> ကို တစ်နေရာတည်းမှာ ချောချောမွေ့မွေ့ ပြီးမြောက်စေပါတယ်။
                </p>
              )}
              {showEn && (
                <p className="en">
                  Organize book chapters, footnotes/endnotes, 3-zone headers/footers, BibTeX/CSL citations, KaTeX equations, and export directly to publication-grade Typst PDF, EPUB3, or Word DOCX without leaving one serene desk.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 6: CUTE THEME PLAYGROUND + NEKO PREVIEW + MAKER CARD */}
        <section className="showcase-section" id="sc-maker">
          <div className="sc-maker-grid">
            <div className="sc-theme-sampler">
              <div className="sc-mini-title">
                <Palette size={16} />
                <span>Try a Cozy Theme &amp; Neko Voice Right Now! 🎀</span>
              </div>
              <p className="sc-mini-sub">
                {lang === "my"
                  ? "အောက်က Theme လေးတွေကို တစ်ချက်နှိပ်ပြီး App တစ်ခုလုံးရဲ့ အရောင်ကို ချက်ချင်းပြောင်းကြည့်နိုင်ပါတယ် ✨"
                  : "Click any swatch below to transform the entire studio immediately ✨"}
              </p>
              <div className="sc-theme-pills">
                {(
                  [
                    ["transgirl-blossom", "🏳️‍⚧️🎀 Transgirl Blossom", "linear-gradient(135deg,#5bcefa,#f5a9b8)"],
                    ["lesbian-sunset", "🧡🩷 Lesbian Sunset", "linear-gradient(135deg,#d52d00,#ff9a56,#d162a4)"],
                    ["coquette-ribbon", "🎀 Coquette Ribbon", "#ec4899"],
                    ["cotton-candy", "✨ Cotton Candy", "#a855f7"],
                    ["matcha-milk", "🍵 Matcha Milk", "#65a30d"],
                    ["peachy-kawaii", "🍑 Peachy Kawaii", "#f97316"],
                    ["sakura-blush", "🌸 Sakura Blush", "#f472b6"],
                    ["midnight-aurora", "🌌 Midnight Aurora", "#6366f1"],
                    ["pride", "🏳️‍🌈 Pride Spectrum", "#e11d48"],
                    ["trans-pastel", "🏳️‍⚧️ Pastel Horizon", "#38bdf8"],
                  ] as [ThemeAccent, string, string][]
                ).map(([accent, label, dot]) => (
                  <button
                    key={accent}
                    type="button"
                    className="sc-theme-btn"
                    onClick={() => {
                      playNekoSound("cute");
                      onApplyTheme?.(accent);
                    }}
                  >
                    <span className="sc-theme-dot" style={{ background: dot }} />
                    <span>{label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className="sc-theme-btn neko-test-pill"
                  onClick={() => playNekoSound("pet", { force: true })}
                  title="Play a random cute Nyaa~ from the bundled 14-clip offline Neko pack!"
                >
                  <Volume2 size={12} />
                  <span>🐱 Play Nyaa~ (14 Clips)</span>
                </button>
              </div>

              <div className="sc-tech-pills">
                <span><Cpu size={12} /> Tauri v2 + Rust</span>
                <span><FileText size={12} /> TipTap + WordCraft OOXML</span>
                <span><BookA size={12} /> SQLite FTS5 (5 Dicts)</span>
                <span><Repeat2 size={12} /> Open English WordNet</span>
                <span><Layers size={12} /> Typst 0.15.1 + Pandoc 3.14</span>
                <span><Monitor size={12} /> Adaptive &amp; Tablet Touch UI</span>
                <span><SlidersHorizontal size={12} /> 28 Styles · 24 Tables</span>
                <span><Lock size={12} /> 100% Local Privacy</span>
                <span><Eye size={12} /> WCAG Accessibility</span>
                <span><Wand2 size={12} /> Harper + mySpellChecker</span>
              </div>
            </div>

            <div className="sc-maker-card">
              <div className="pride-ribbon-bar" aria-hidden="true" />
              <div className="sc-maker-top">
                <div className="sc-maker-avatar">N</div>
                <div>
                  <div className="sc-maker-name">
                    <strong>Developed by Htet</strong>
                    <span className="pronoun-badge">She / Her</span>
                  </div>
                  <div className="sc-maker-loc" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <MapPin size={13} /> Crafted with heart in <strong>Myanmar</strong>
                    <TransgirlFlagSvg width={18} height={12} />
                    <LesbianSunsetFlagSvg width={18} height={12} />
                    <span>🏳️‍🌈</span>
                  </div>
                </div>
                <Heart size={20} className="about-heart" />
              </div>

              {showMy && (
                <p className="sc-maker-note my">
                  မြန်မာနိုင်ငံနှင့် ကမ္ဘာတစ်ဝှမ်းရှိ စာရေးသူများ၊ ကျောင်းသား/သူများ၊ သုတေသီများနှင့် LGBTQIA+ (Transgirl 🏳️‍⚧️ &amp; Lesbian 🧡🩷 အပါအဝင်) ဖန်တီးသူများအားလုံး
                  လုံခြုံနွေးထွေးပြီး အရည်အသွေးမြင့်တဲ့ စာစီစာရိုက်ကိရိယာတစ်ခုကို အခမဲ့ Offline ပိုင်ဆိုင်နိုင်စေရန် စေတနာအပြည့်ဖြင့် ဖန်တီးထားပါသည်။
                </p>
              )}
              {showEn && (
                <p className="sc-maker-note en">
                  Built to empower writers, students, researchers, and LGBTQIA+ storytellers across Myanmar and the world — every voice, pronoun, and story belongs on the page.
                </p>
              )}

              <div className="sc-maker-foot">
                <a href="mailto:htethtet2025ideahub@gmail.com" className="about-email-link">
                  <Mail size={13} /> htethtet2025ideahub@gmail.com
                </a>
                <button type="button" className="primary-btn" onClick={onStartWriting}>
                  <Info size={13} /> {lang === "my" ? "စာရေးခန်းသို့ ဝင်မည်" : "Back to Studio"}
                </button>
              </div>
            </div>
          </div>

          <div className="nf-dash-support-grid" style={{ marginTop: 18 }}>
            <DmgUpdateCheckerCard lang={lang} compact />
            <SupportDonateCard lang={lang} compact />
          </div>
        </section>
      </div>
    </div>
  );
}
