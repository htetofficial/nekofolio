/* NekoFolio Settings 3-Level Progressive Disclosure Taxonomy
 * Maps all 30 existing settings categories cleanly into 10 Main Categories -> Subcategories -> Grouped Cards,
 * separates Theme Visual Presets from Workspace Profiles, and defines App vs Document scope metadata.
 */
import type { StudioSettings, PageLayoutConfig } from "../../types/studio";

export type MainSettingsCategoryId =
  | "general"
  | "appearance"
  | "editor"
  | "language_ai"
  | "documents"
  | "offline_storage"
  | "accessibility"
  | "shortcuts"
  | "advanced"
  | "about_support";

export interface MainCategoryDef {
  id: MainSettingsCategoryId;
  titleEn: string;
  titleMy: string;
  subtitleEn: string;
  subtitleMy: string;
  iconBg: string;
  subcategoryIds: string[];
}

export const MAIN_SETTINGS_CATEGORIES: MainCategoryDef[] = [
  {
    id: "general",
    titleEn: "General",
    titleMy: "အထွေထွေ",
    subtitleEn: "Startup, language, measurements & default behavior",
    subtitleMy: "စဖွင့်မှုပုံစံ၊ ဘာသာစကား၊ အတိုင်းအတာနှင့် အခြေခံသတ်မှတ်ချက်များ",
    iconBg: "#7162D9",
    subcategoryIds: ["general", "notifications", "devices"],
  },
  {
    id: "appearance",
    titleEn: "Appearance & Personalization",
    titleMy: "အသွင်အပြင်နှင့် Theme များ",
    subtitleEn: "Theme preview cards, workspace profiles, colors, Neko companion & motion",
    subtitleMy: "Theme နမူနာကတ်များ၊ Workspace Profiles၊ အရောင်နှင့် Neko ကြောင်လေး",
    iconBg: "#D65F99",
    subcategoryIds: ["appearance", "profiles"],
  },
  {
    id: "editor",
    titleEn: "Editor & Writing",
    titleMy: "စာရေးသားမှုနှင့် ဖောင့်",
    subtitleEn: "Typography, formatting, margin guides, focus mode & tables",
    subtitleMy: "ဖောင့်၊ စာစီပုံစံ၊ ဘေးမျဉ်းလမ်းညွှန်၊ Zen Focus နှင့် ဇယားများ",
    iconBg: "#6366F1",
    subcategoryIds: ["editing", "fonts", "search_nav", "tables_objects"],
  },
  {
    id: "language_ai",
    titleEn: "Language, Dictionary & AI",
    titleMy: "ဘာသာစကား၊ အဘိဓာန်နှင့် AI",
    subtitleEn: "Myanmar NLP, custom dictionary, grammar, speech dictation & local AI",
    subtitleMy: "မြန်မာစာလုံးပေါင်းစစ်၊ အဘိဓာန် ၅ မျိုး၊ အသံဖြင့်စာရိုက်နှင့် Local AI",
    iconBg: "#299C79",
    subcategoryIds: ["language", "speech", "ai"],
  },
  {
    id: "documents",
    titleEn: "Documents & Publishing",
    titleMy: "စာတမ်းနှင့် စာအုပ်ထုတ်ဝေရေး",
    subtitleEn: "Files, page layout, DOCX, PDF, EPUB, citations & templates",
    subtitleMy: "ဖိုင်ပုံစံ၊ စာမျက်နှာအရွယ်အစား၊ DOCX/PDF/EPUB၊ ကိုးကားချက်နှင့် Templates",
    iconBg: "#2563EB",
    subcategoryIds: ["documents", "layout", "compatibility", "printing", "citations", "templates"],
  },
  {
    id: "offline_storage",
    titleEn: "Offline, Storage & Backup",
    titleMy: "Offline၊ သိုလှောင်မှုနှင့် Backup",
    subtitleEn: "Offline studio resources, automatic setup, autosave, backup & privacy",
    subtitleMy: "Offline ဖိုင်များ၊ အလိုအလျောက်သိမ်းဆည်းမှု၊ Backup နှင့် လုံခြုံရေး",
    iconBg: "#0D9488",
    subcategoryIds: ["storage", "privacy"],
  },
  {
    id: "accessibility",
    titleEn: "Accessibility",
    titleMy: "အသုံးပြုရလွယ်ကူမှု",
    subtitleEn: "Text scaling, WCAG contrast, caret visibility & reduced motion",
    subtitleMy: "စာလုံးအရွယ်အစား၊ အလင်းအမှောင်နှင့် မျက်စိသက်သာမှု",
    iconBg: "#0284C7",
    subcategoryIds: ["accessibility"],
  },
  {
    id: "shortcuts",
    titleEn: "Keyboard Shortcuts",
    titleMy: "ဖြတ်လမ်းခလုတ်များ",
    subtitleEn: "Keyboard, trackpad gestures, custom shortcuts & macros",
    subtitleMy: "ကီးဘုတ်နှင့် Trackpad ဖြတ်လမ်းခလုတ်များ",
    iconBg: "#64748B",
    subcategoryIds: ["shortcuts", "macros"],
  },
  {
    id: "advanced",
    titleEn: "Advanced",
    titleMy: "အဆင့်မြင့်",
    subtitleEn: "Performance, 500-page benchmarks, Safe Mode, developer tools & reset",
    subtitleMy: "စွမ်းဆောင်ရည်၊ Safe Mode၊ Developer Tools နှင့် Reset & Recovery",
    iconBg: "#475569",
    subcategoryIds: ["performance", "collaboration", "extensions", "database", "developer"],
  },
  {
    id: "about_support",
    titleEn: "About & Support",
    titleMy: "အကြောင်းအရာနှင့် ပံ့ပိုးမှု",
    subtitleEn: "Version, credits, inclusive identity, .dmg updates & community support",
    subtitleMy: "ဗားရှင်း၊ ဖန်တီးသူ၊ .dmg အသစ်စစ်ဆေးမှုနှင့် အလှူငွေပံ့ပိုးမှု",
    iconBg: "#D94C62",
    subcategoryIds: ["about", "updates"],
  },
];

/**
 * Visual Theme Preview Cards (changes visual colors/paper surface ONLY — never overwrites user's layout/fonts!)
 */
export interface ThemeVisualCardDef {
  id: string;
  label: string;
  subtitle: string;
  themeMode: "light" | "dark" | "system";
  dark: boolean;
  themeAccent: StudioSettings["themeAccent"];
  docBackground: StudioSettings["docBackground"];
  cuteMode: boolean;
  previewBg: string;
  previewSidebar: string;
  previewPaper: string;
  previewAccent: string;
  previewText: string;
}

export const THEME_VISUAL_CARDS: ThemeVisualCardDef[] = [
  {
    id: "coquette-pastel",
    label: "Coquette Pastel",
    subtitle: "Soft blush · Warm cream paper",
    themeMode: "light",
    dark: false,
    themeAccent: "coquette-ribbon",
    docBackground: "warm",
    cuteMode: true,
    previewBg: "#FDF2F8",
    previewSidebar: "#FCE7F3",
    previewPaper: "#FFFBF5",
    previewAccent: "#EC4899",
    previewText: "#4A2538",
  },
  {
    id: "cotton-candy",
    label: "Cotton Candy",
    subtitle: "Pastel pink & sky · Crisp white",
    themeMode: "light",
    dark: false,
    themeAccent: "cotton-candy",
    docBackground: "white",
    cuteMode: true,
    previewBg: "linear-gradient(135deg,#FCE7F3,#E0F2FE)",
    previewSidebar: "#F5F3FF",
    previewPaper: "#FFFFFF",
    previewAccent: "#7162D9",
    previewText: "#292539",
  },
  {
    id: "matcha-cozy",
    label: "Matcha Cozy",
    subtitle: "Sage tea · Calm sepia paper",
    themeMode: "light",
    dark: false,
    themeAccent: "matcha-milk",
    docBackground: "sepia",
    cuteMode: true,
    previewBg: "#F4F8EC",
    previewSidebar: "#E8F2D8",
    previewPaper: "#FBF7EC",
    previewAccent: "#299C79",
    previewText: "#273322",
  },
  {
    id: "academic-pro",
    label: "Academic Pro",
    subtitle: "Clean slate & blue · Crisp white",
    themeMode: "light",
    dark: false,
    themeAccent: "blue",
    docBackground: "white",
    cuteMode: false,
    previewBg: "#F4F6FA",
    previewSidebar: "#EAEEF6",
    previewPaper: "#FFFFFF",
    previewAccent: "#2563EB",
    previewText: "#1E293B",
  },
  {
    id: "night-focus",
    label: "Night Focus",
    subtitle: "Deep midnight · Low-glare dark ink",
    themeMode: "dark",
    dark: true,
    themeAccent: "midnight-aurora",
    docBackground: "dark",
    cuteMode: false,
    previewBg: "#131422",
    previewSidebar: "#1B1D30",
    previewPaper: "#202338",
    previewAccent: "#8B7DF2",
    previewText: "#E8E7F5",
  },
  {
    id: "system-default",
    label: "System Default",
    subtitle: "Follows OS Light / Dark automatically",
    themeMode: "system",
    dark: false,
    themeAccent: "lavender",
    docBackground: "white",
    cuteMode: false,
    previewBg: "linear-gradient(135deg,#F7F7FB 50%,#1C1D2A 50%)",
    previewSidebar: "#EDECF5",
    previewPaper: "#FFFFFF",
    previewAccent: "#7162D9",
    previewText: "#292539",
  },
];

/**
 * Workspace Profiles (explicitly discloses every setting changed before applying!)
 */
export interface WorkspaceProfilePreset {
  id: "writing" | "research" | "academic" | "publishing";
  icon: string;
  label: string;
  labelMy: string;
  changesSummary: string;
  applySettings: (cur: StudioSettings, prefs: Record<string, string | number | boolean>) => Partial<StudioSettings>;
  applyLayout?: Partial<PageLayoutConfig>;
}

export const WORKSPACE_PROFILE_PRESETS: WorkspaceProfilePreset[] = [
  {
    id: "writing",
    icon: "✍️",
    label: "Writing Studio",
    labelMy: "စာရေးသားမှု Profile",
    changesSummary: "14px body · 1.8 line height · Focus line ON · Clean distraction-free paper",
    applySettings: (_cur, prefs) => ({
      fontSize: 14,
      lineHeight: 1.8,
      preferences: { ...prefs, focusLine: true, showTextBoundaries: false, cleanUi: false },
    }),
  },
  {
    id: "research",
    icon: "🔬",
    label: "Research & Notes",
    labelMy: "သုတေသန Profile",
    changesSummary: "Compact density · Inline spell + grammar ON · Clean Minimal UI ON",
    applySettings: (_cur, prefs) => ({
      density: "compact",
      preferences: {
        ...prefs,
        cleanUi: true,
        inlineGrammarUnderlines: true,
        inlineSpellUnderline: true,
        inlineGrammarUnderline: true,
      },
    }),
  },
  {
    id: "academic",
    icon: "🎓",
    label: "Academic Thesis",
    labelMy: "စာတမ်းပြုစုရေး Profile",
    changesSummary: "A4 APA margins · 12px · 2.0 spacing · Proofing & Citations ON · Clean UI",
    applySettings: (_cur, prefs) => ({
      fontSize: 12,
      lineHeight: 2.0,
      themeAccent: "blue",
      docBackground: "white",
      preferences: {
        ...prefs,
        cuteMode: false,
        cleanUi: true,
        inlineGrammarUnderlines: true,
        inlineSpellUnderline: true,
        inlineGrammarUnderline: true,
        inlineStyleUnderline: true,
      },
    }),
    applyLayout: {
      paperSize: "a4",
      margins: "apa",
      showPageNumbers: true,
      showHeader: true,
    },
  },
  {
    id: "publishing",
    icon: "📚",
    label: "Book Publishing",
    labelMy: "စာအုပ်ထုတ်ဝေရေး Profile",
    changesSummary: "6×9 Trade Book · Mirror margins · Running headers · 13px / 1.75 spacing",
    applySettings: (_cur, prefs) => ({
      fontSize: 13,
      lineHeight: 1.75,
      preferences: { ...prefs, showTextBoundaries: false, inlineGrammarUnderlines: true },
    }),
    applyLayout: {
      paperSize: "book6x9",
      margins: "book-mirror",
      mirrorMargins: true,
      runningHeaders: true,
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
    },
  },
];

/**
 * Keys that belong to Current Document Scope (only affect the active manuscript, not all manuscripts!)
 */
export const DOCUMENT_SCOPED_KEYS = new Set<string>([
  "paperSize",
  "margins",
  "orientation",
  "columns",
  "firstLineIndent",
  "paragraphSpacing",
  "letterSpacing",
  "dropCap",
  "mirrorMargins",
  "bleedMm",
  "showHeader",
  "headerText",
  "showFooter",
  "footerText",
  "showPageNumbers",
  "pageNumberStyle",
  "differentFirstPage",
  "differentOddEvenPages",
  "runningHeaders",
  "showCoverPage",
  "pageColor",
  "pageBorder",
  "watermark",
  "tableStyle",
  "showLineNumbers",
]);

/**
 * Logical grouping within a subcategory so related settings share ONE calm grouped card
 * (e.g. Startup Behavior + Start Page Mode + Welcome Screen consolidated into "Startup").
 */
export function resolveSettingCardGroup(catId: string, itemKey: string): string {
  if (catId === "general") {
    if (
      itemKey === "startupBehavior" ||
      itemKey === "startPage" ||
      itemKey === "showStartScreenOnLaunch" ||
      itemKey === "defaultWindow"
    ) {
      return "Startup & Launch";
    }
    if (
      itemKey === "uiLanguage" ||
      itemKey === "dateFormat" ||
      itemKey === "timeFormat" ||
      itemKey === "measurementUnits" ||
      itemKey === "numberFormat"
    ) {
      return "Language, Region & Measurements";
    }
    return "Workspace & Window Behavior";
  }
  if (catId === "appearance") {
    if (
      itemKey === "cleanUi" ||
      itemKey === "cuteMode" ||
      itemKey === "showCuteCats" ||
      itemKey === "nekoSoundsEnabled" ||
      itemKey === "nekoSoundVolume" ||
      itemKey === "testNekoSoundBtn"
    ) {
      return "Personalization & Neko Companion";
    }
    if (
      itemKey === "themeMode" ||
      itemKey === "themeAccent" ||
      itemKey === "customAccentColor" ||
      itemKey === "docBackground" ||
      itemKey === "customDocBackground" ||
      itemKey === "customDocTextColor" ||
      itemKey === "scheduleDarkMode"
    ) {
      return "Colors & Reading Paper";
    }
    if (
      itemKey === "animations" ||
      itemKey === "animationSpeed" ||
      itemKey === "transitionDurationMs" ||
      itemKey === "reducedMotion" ||
      itemKey === "hoverEffects" ||
      itemKey === "smoothScrolling" ||
      itemKey === "loadingAnimations"
    ) {
      return "Motion & Transitions";
    }
    return "Interface Layout & Surface";
  }
  if (catId === "editing") {
    if (
      itemKey === "showTextBoundaries" ||
      itemKey === "showRuler" ||
      itemKey === "focusLine" ||
      itemKey === "highlightCurrentPara" ||
      itemKey === "typewriterScrolling"
    ) {
      return "Canvas Guides & Focus";
    }
    if (itemKey.toLowerCase().includes("auto") || itemKey.toLowerCase().includes("smart")) {
      return "Smart Formatting & Auto-Correct";
    }
    return "Editing Behavior";
  }
  return "Settings";
}

export function findMainCategoryForSubId(subId: string): MainSettingsCategoryId {
  for (const m of MAIN_SETTINGS_CATEGORIES) {
    if (m.subcategoryIds.includes(subId)) return m.id;
  }
  return "general";
}
