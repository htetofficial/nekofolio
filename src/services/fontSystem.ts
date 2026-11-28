import type { StudioSettings } from "../types/studio";

export type FontCategory = "All" | "Recent" | "Favorites" | "Myanmar" | "Serif" | "Sans" | "Display" | "CJK/Thai" | "Mono";

export type FontLanguageGroup = "Myanmar" | "English / Latin" | "CJK" | "Thai" | "Global";
export type FontStyleKind = "Serif" | "Sans" | "Display" | "Mono";
export type FontUsageZoneKey =
  | "ui"
  | "body"
  | "heading"
  | "cover"
  | "quote"
  | "code"
  | "headerFooter";

export interface FontMetaInfo {
  name: string;
  language: FontLanguageGroup;
  style: FontStyleKind;
  recommendedZones: FontUsageZoneKey[];
  builtIn: boolean;
  sampleText: string;
}

export interface FontPairingPreset {
  id: string;
  name: string;
  nameMy: string;
  description: string;
  latinFont: string;
  myanmarFont: string;
  uiFont: string;
  headingFont: string;
  quoteFont: string;
  codeFont: string;
  coverFont: string;
  headerFooterFont: string;
}

export const BUILTIN_FONTS_META: Record<
  string,
  Omit<FontMetaInfo, "name">
> = {
  Pyidaungsu: {
    language: "Myanmar",
    style: "Sans",
    recommendedZones: ["ui", "heading", "body", "headerFooter"],
    builtIn: true,
    sampleText: "ပြည်ထောင်စု ယူနီကုဒ် · AaBb",
  },
  "Pyidaungsu Book": {
    language: "Myanmar",
    style: "Serif",
    recommendedZones: ["body", "quote", "cover"],
    builtIn: true,
    sampleText: "စာအုပ်စာပေ လူ့မိတ်ဆွေ · AaBb",
  },
  Padauk: {
    language: "Myanmar",
    style: "Sans",
    recommendedZones: ["body", "ui", "heading"],
    builtIn: true,
    sampleText: "ပိတောက် ယူနီကုဒ် · AaBb",
  },
  "Noto Sans Myanmar": {
    language: "Myanmar",
    style: "Sans",
    recommendedZones: ["ui", "heading", "headerFooter"],
    builtIn: true,
    sampleText: "မြန်မာစာပေ ခေတ်မီပုံစံ · AaBb",
  },
  "Noto Serif Myanmar": {
    language: "Myanmar",
    style: "Serif",
    recommendedZones: ["body", "cover", "quote", "heading"],
    builtIn: true,
    sampleText: "ဂန္ထဝင် မြန်မာစာအုပ် · AaBb",
  },
  Myanmar3: {
    language: "Myanmar",
    style: "Sans",
    recommendedZones: ["body", "headerFooter"],
    builtIn: true,
    sampleText: "မြန်မာသရီး စံစာလုံး · AaBb",
  },
};

export const FONT_PAIRING_PRESETS: FontPairingPreset[] = [
  {
    id: "pyidaungsu-academic",
    name: "Pyidaungsu Academic (Default)",
    nameMy: "ပြည်ထောင်စု ပညာရပ်စံ",
    description: "Pyidaungsu UI & Headings + Pyidaungsu Book Body paired with Charter Latin",
    latinFont: "Charter",
    myanmarFont: "Pyidaungsu Book",
    uiFont: "Pyidaungsu",
    headingFont: "Pyidaungsu",
    quoteFont: "Georgia",
    codeFont: "SF Mono",
    coverFont: "Noto Serif Myanmar",
    headerFooterFont: "Pyidaungsu",
  },
  {
    id: "editorial-modern",
    name: "Modern Editorial Studio",
    nameMy: "ခေတ်မီ မဂ္ဂဇင်းနှင့် စာတမ်း",
    description: "Clean Sans UI & Headings + legible Padauk / SF Pro Prose",
    latinFont: "SF Pro Text",
    myanmarFont: "Pyidaungsu",
    uiFont: "Pyidaungsu",
    headingFont: "Noto Sans Myanmar",
    quoteFont: "Palatino",
    codeFont: "Menlo",
    coverFont: "Pyidaungsu",
    headerFooterFont: "SF Pro Text",
  },
  {
    id: "literary-book",
    name: "Literary Book Press",
    nameMy: "စာအုပ်ထုတ်ဝေရေး ဂန္ထဝင်",
    description: "Noto Serif Myanmar & Georgia book typography optimized for long reading",
    latinFont: "Georgia",
    myanmarFont: "Noto Serif Myanmar",
    uiFont: "Pyidaungsu",
    headingFont: "Noto Serif Myanmar",
    quoteFont: "Baskerville",
    codeFont: "SF Mono",
    coverFont: "Noto Serif Myanmar",
    headerFooterFont: "Pyidaungsu Book",
  },
  {
    id: "legal-technical",
    name: "Technical & Statutory Spec",
    nameMy: "နည်းပညာနှင့် ဥပဒေစာတမ်း",
    description: "High-precision Padauk + Helvetica Neue + Menlo monospace blocks",
    latinFont: "Helvetica Neue",
    myanmarFont: "Padauk",
    uiFont: "Pyidaungsu",
    headingFont: "Pyidaungsu",
    quoteFont: "Charter",
    codeFont: "Menlo",
    coverFont: "Helvetica Neue",
    headerFooterFont: "Menlo",
  },
];

export const MYANMAR_RECOMMENDED_FONTS = [
  "Pyidaungsu",
  "Pyidaungsu Book",
  "Padauk",
  "Noto Sans Myanmar",
  "Noto Serif Myanmar",
  "Myanmar3",
  "Myanmar MN",
  "Myanmar Sangam MN",
  "Masterpiece Uni Sans",
  "MiSans Myanmar",
  "Myanmar Text",
  "Myanmar Jojar Pro",
  "MyanmarTagu",
  "MyanmarSagar",
  "TharLon",
];

const CJK_THAI_HINTS = [
  "pingfang",
  "hiragino",
  "noto sans cjk",
  "noto serif cjk",
  "songti",
  "heiti",
  "kaiti",
  "yu gothic",
  "meiryo",
  "thonburi",
  "ayuthaya",
  "krungthep",
  "silom",
  "sathu",
  "sukhumvit",
  "apple sd",
  "nanum",
];

const DISPLAY_HINTS = [
  "display",
  "impact",
  "papyrus",
  "futura",
  "didot",
  "bodoni",
  "copperplate",
  "snell",
  "zapfino",
  "brush",
  "hand",
  "marker",
  "jojar",
  "tagu",
  "phetsot",
  "gantgaw",
];

const SERIF_HINTS = [
  "serif",
  "book",
  "charter",
  "georgia",
  "times",
  "palatino",
  "garamond",
  "baskerville",
  "cambria",
  "minion",
  "hoefler",
  "cochin",
  "iowan",
];

const MONO_HINTS = [
  "mono",
  "menlo",
  "courier",
  "consolas",
  "code",
  "fira",
  "jetbrains",
  "sf mono",
  "andale",
  "monaco",
];

export function classifyFontMeta(name: string): FontMetaInfo {
  const builtin = BUILTIN_FONTS_META[name];
  if (builtin) return { name, ...builtin };

  const lower = name.toLowerCase();
  const isMyanmar =
    MYANMAR_RECOMMENDED_FONTS.some((m) => m.toLowerCase() === lower) ||
    lower.includes("myanmar") ||
    lower.includes("padauk") ||
    lower.includes("pyidaungsu") ||
    lower.includes("tharlon") ||
    lower.includes("zawgyi");

  const isCjkThai = CJK_THAI_HINTS.some((h) => lower.includes(h));
  const isMono = MONO_HINTS.some((h) => lower.includes(h));
  const isDisplay = !isMono && DISPLAY_HINTS.some((h) => lower.includes(h));
  const isSerif = !isMono && SERIF_HINTS.some((h) => lower.includes(h));

  const language: FontLanguageGroup = isMyanmar
    ? "Myanmar"
    : isCjkThai
    ? lower.includes("thonburi") || lower.includes("ayuthaya") || lower.includes("sukhumvit")
      ? "Thai"
      : "CJK"
    : "English / Latin";

  const style: FontStyleKind = isMono
    ? "Mono"
    : isDisplay
    ? "Display"
    : isSerif
    ? "Serif"
    : "Sans";

  const recommendedZones: FontUsageZoneKey[] =
    style === "Mono"
      ? ["code", "headerFooter"]
      : style === "Display"
      ? ["cover", "heading"]
      : style === "Serif"
      ? ["body", "quote", "cover"]
      : isMyanmar
      ? ["ui", "body", "heading"]
      : ["ui", "heading", "body", "headerFooter"];

  const sampleText = isMyanmar
    ? "မြန်မာစာ · AaBbGg"
    : language === "CJK"
    ? "中文日本語 · AaBb"
    : language === "Thai"
    ? "ภาษาไทย · AaBb"
    : style === "Mono"
    ? "fn main() => 0x2A"
    : "Quick Brown Fox · 123";

  return {
    name,
    language,
    style,
    recommendedZones,
    builtIn: false,
    sampleText,
  };
}

export function classifyFont(
  name: string
): Exclude<FontCategory, "All" | "Recent" | "Favorites"> {
  const m = classifyFontMeta(name);
  if (m.language === "Myanmar") return "Myanmar";
  if (m.language === "CJK" || m.language === "Thai") return "CJK/Thai";
  if (m.style === "Mono") return "Mono";
  if (m.style === "Display") return "Display";
  if (m.style === "Serif") return "Serif";
  return "Sans";
}

const RECENT_FONTS_KEY = "inkwell_recent_fonts_v1";
const FAVORITE_FONTS_KEY = "inkwell_favorite_fonts_v1";

export function loadRecentFonts(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_FONTS_KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch {
    // ignore
  }
  return ["Pyidaungsu", "Pyidaungsu Book", "Padauk", "Charter", "Georgia", "SF Mono"];
}

export function pushRecentFont(fontName: string): string[] {
  const prev = loadRecentFonts();
  const next = [fontName, ...prev.filter((f) => f !== fontName)].slice(0, 12);
  try {
    localStorage.setItem(RECENT_FONTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadFavoriteFonts(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_FONTS_KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch {
    // ignore
  }
  return ["Pyidaungsu", "Pyidaungsu Book", "Padauk", "Charter", "Georgia"];
}

export function toggleFavoriteFont(fontName: string): string[] {
  const prev = loadFavoriteFonts();
  const next = prev.includes(fontName)
    ? prev.filter((f) => f !== fontName)
    : [fontName, ...prev];
  try {
    localStorage.setItem(FAVORITE_FONTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const FONT_BASE = `${(
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || "/"
).replace(/\/?$/, "/")}fonts/`;

function builtInFontUrl(name: string): string {
  const lower = name.toLowerCase().replace(/"/g, "").trim();
  if (lower === "pyidaungsu book") return `url("${FONT_BASE}Pyidaungsu-Book-Regular.ttf") format("truetype"), `;
  if (lower.includes("pyidaungsu")) return `url("${FONT_BASE}Pyidaungsu-Regular.ttf") format("truetype"), `;
  if (lower.includes("padauk")) return `url("${FONT_BASE}Padauk-Regular.ttf") format("truetype"), `;
  if (lower.includes("noto sans myanmar")) return `url("${FONT_BASE}NotoSansMyanmar.ttf") format("truetype"), `;
  if (lower.includes("noto serif myanmar")) return `url("${FONT_BASE}NotoSerifMyanmar-Regular.ttf") format("truetype"), `;
  if (lower.includes("myanmar3")) return `url("${FONT_BASE}Myanmar3.ttf") format("truetype"), `;
  return "";
}

export function resolveEffectiveLanguageFonts(settings: StudioSettings) {
  const lf = settings.languageFonts ?? {};
  const resolveVal = (v: string | undefined, fallback: string) =>
    !v || v === "auto" ? fallback : v.replace(/"/g, "").trim();

  const myanmar = resolveVal(
    lf.myanmar,
    settings.myanmarFontFamily?.trim() || "Pyidaungsu"
  );
  const latin = resolveVal(lf.latin, settings.fontFamily?.trim() || "Charter");
  const cjk = resolveVal(lf.cjk, "PingFang SC");
  const thai = resolveVal(lf.thai, "Thonburi");
  const math = resolveVal(lf.math, "KaTeX_Main");
  const uiMyanmar = resolveVal(settings.uiFontFamily, "Pyidaungsu");
  return { myanmar, latin, cjk, thai, math, uiMyanmar };
}

export function resolveEffectiveZoneFonts(settings: StudioSettings) {
  const z = settings.fontZones ?? {};
  const langs = resolveEffectiveLanguageFonts(settings);
  const pick = (val: string | undefined, autoDefault: string) =>
    !val || val === "auto" ? autoDefault : val.replace(/"/g, "").trim();

  return {
    ui: pick(z.ui, langs.uiMyanmar),
    body: pick(z.body, langs.latin),
    heading: pick(z.heading, langs.myanmar === "Pyidaungsu Book" ? "Pyidaungsu" : langs.myanmar),
    cover: pick(z.cover, "Noto Serif Myanmar"),
    quote: pick(z.quote, "Georgia"),
    code: pick(z.code, "SF Mono"),
    headerFooter: pick(z.headerFooter, langs.uiMyanmar),
  };
}

/**
 * Generates comprehensive Unicode-range @font-face pairing + Per-Zone automatic typography CSS
 * covering Myanmar, Latin, CJK, Thai, Math scripts AND UI, Body, Headings, Quotes, Code, Cover, Header/Footer.
 */
export function buildMyanmarFontPairingCss(
  latinFont: string,
  myanmarFont: string,
  settings?: StudioSettings
): string {
  const effectiveSettings: StudioSettings = settings ?? ({
    fontFamily: latinFont,
    myanmarFontFamily: myanmarFont,
  } as StudioSettings);

  const langs = resolveEffectiveLanguageFonts(effectiveSettings);
  const zones = resolveEffectiveZoneFonts(effectiveSettings);

  const myUrl = builtInFontUrl(langs.myanmar);
  const uiMyUrl = builtInFontUrl(zones.ui);
  const headingUrl = builtInFontUrl(zones.heading);
  const coverUrl = builtInFontUrl(zones.cover);

  return `
@font-face {
  font-family: "InkwellPairedMyanmar";
  src: ${myUrl}local("${langs.myanmar}"), local("${langs.myanmar} Regular"), url("${FONT_BASE}Pyidaungsu-Regular.ttf") format("truetype"), local("Pyidaungsu"), local("Padauk");
  unicode-range: U+1000-109F, U+A9E0-A9FF, U+AA60-AA7F, U+200C-200D, U+25CC;
}
@font-face {
  font-family: "InkwellPairedCJK";
  src: local("${langs.cjk}"), local("PingFang SC"), local("Hiragino Sans"), local("Noto Sans CJK SC");
  unicode-range: U+3000-303F, U+3040-309F, U+30A0-30FF, U+4E00-9FFF, U+FF00-FFEF;
}
@font-face {
  font-family: "InkwellPairedThai";
  src: local("${langs.thai}"), local("Thonburi"), local("Ayuthaya");
  unicode-range: U+0E00-0E7F;
}
@font-face {
  font-family: "InkwellUIMyanmarAuto";
  src: ${uiMyUrl}local("${zones.ui}"), url("${FONT_BASE}Pyidaungsu-Regular.ttf") format("truetype");
  unicode-range: U+1000-109F, U+A9E0-A9FF, U+AA60-AA7F, U+200C-200D, U+25CC;
}
@font-face {
  font-family: "InkwellHeadingMyanmarAuto";
  src: ${headingUrl}local("${zones.heading}"), url("${FONT_BASE}Pyidaungsu-Bold.ttf") format("truetype");
  unicode-range: U+1000-109F, U+A9E0-A9FF, U+AA60-AA7F, U+200C-200D, U+25CC;
}
@font-face {
  font-family: "InkwellCoverMyanmarAuto";
  src: ${coverUrl}local("${zones.cover}"), url("${FONT_BASE}NotoSerifMyanmar-Bold.ttf") format("truetype"), url("${FONT_BASE}Pyidaungsu-Bold.ttf") format("truetype");
  unicode-range: U+1000-109F, U+A9E0-A9FF, U+AA60-AA7F, U+200C-200D, U+25CC;
}

:root {
  --font-sans: "InkwellUIMyanmarAuto", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Pyidaungsu", "Padauk", sans-serif;
}

.editor-canvas .tiptap-prose,
.editor-canvas .ProseMirror {
  font-family: "InkwellPairedMyanmar", "InkwellPairedCJK", "InkwellPairedThai", "${zones.body}", "${langs.latin}", "${langs.myanmar}", "Pyidaungsu", "Padauk", serif;
  font-kerning: normal;
  font-feature-settings: "kern" 1, "liga" 1, "calt" 1;
}

.editor-canvas .ProseMirror h1,
.editor-canvas .ProseMirror h2,
.editor-canvas .ProseMirror h3,
.editor-canvas .ProseMirror h4 {
  font-family: "InkwellHeadingMyanmarAuto", "InkwellPairedCJK", "InkwellPairedThai", "${zones.heading}", "${langs.latin}", "Pyidaungsu", sans-serif;
}

.editor-canvas .ProseMirror blockquote {
  font-family: "InkwellPairedMyanmar", "${zones.quote}", "Georgia", "Pyidaungsu Book", serif;
}

.editor-canvas .ProseMirror pre,
.editor-canvas .ProseMirror code {
  font-family: "${zones.code}", "SF Mono", "Menlo", monospace, "InkwellPairedMyanmar";
}

.cover-page .cover-title-input,
.cover-page .cover-subtitle-input {
  font-family: "InkwellCoverMyanmarAuto", "${zones.cover}", "${langs.latin}", "Pyidaungsu", serif;
}

.page-header-bar,
.page-footer-bar {
  font-family: "InkwellUIMyanmarAuto", "${zones.headerFooter}", "SF Pro Text", "Pyidaungsu", sans-serif;
}
`;
}
