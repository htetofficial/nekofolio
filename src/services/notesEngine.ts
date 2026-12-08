import type { PageLayoutConfig } from "../types/studio";

export type NoteKind = "footnote" | "endnote";
export type NoteNumberStyle = "arabic" | "roman" | "alpha" | "burmese" | "symbols";

export interface ParsedDocNote {
  id: string;
  kind: NoteKind;
  index: number;
  marker: string;
  text: string;
}

const MY_DIGITS = ["၀", "၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉"];
const SYM_MARKS = ["*", "†", "‡", "§", "¶", "‖"];

export function toBurmeseDigits(n: number): string {
  return String(Math.max(0, Math.floor(n)))
    .split("")
    .map((ch) => MY_DIGITS[Number(ch)] ?? ch)
    .join("");
}

export function toLowerRoman(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const pairs: [number, string][] = [
    [1000, "m"],
    [900, "cm"],
    [500, "d"],
    [400, "cd"],
    [100, "c"],
    [90, "xc"],
    [50, "l"],
    [40, "xl"],
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
  ];
  let rem = n;
  let out = "";
  for (const [val, sym] of pairs) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function formatNoteMarker(index: number, style: NoteNumberStyle = "arabic"): string {
  const n = Math.max(1, Math.floor(index));
  switch (style) {
    case "roman":
      return toLowerRoman(n);
    case "alpha": {
      const code = ((n - 1) % 26) + 97;
      const rep = Math.floor((n - 1) / 26) + 1;
      return String.fromCharCode(code).repeat(rep);
    }
    case "burmese":
      return toBurmeseDigits(n);
    case "symbols": {
      const sym = SYM_MARKS[(n - 1) % SYM_MARKS.length];
      const rep = Math.floor((n - 1) / SYM_MARKS.length) + 1;
      return sym.repeat(rep);
    }
    default:
      return String(n);
  }
}

function decodeBasicHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)));
}

/**
 * Extracts all footnotes & endnotes from document HTML or Markdown cleanly.
 * Supports upgraded structured note items (`data-note-item`), legacy `[1]`/`[e1]` entries, and `[^1]: ...`.
 */
export function parseDocumentNotes(html: string, markdown: string): ParsedDocNote[] {
  const found: ParsedDocNote[] = [];
  const seenKey = new Set<string>();

  // 1. Structured note paragraphs regardless of attribute ordering:
  const structRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let m: RegExpExecArray | null;
  let fnIdx = 0;
  let enIdx = 0;
  while ((m = structRe.exec(html || "")) !== null) {
    const attrs = m[1];
    const kindMatch = /\bdata-note-item="(footnote|endnote)"/i.exec(attrs);
    if (!kindMatch) continue;
    const idMatch = /\bdata-note-id="([^"]+)"/i.exec(attrs);
    const kind = kindMatch[1].toLowerCase() as NoteKind;
    const idx = kind === "footnote" ? ++fnIdx : ++enIdx;
    const id = idMatch?.[1] || `${kind}-${idx}`;
    const rawPlain = m[2]
      .replace(/<span[^>]*class="note-def-badge"[^>]*>[\s\S]*?<\/span>/gi, "")
      .replace(/<strong[^>]*>\[[^\]]+\]<\/strong>/gi, "")
      .replace(/<[^>]+>/g, " ");
    const plain = decodeBasicHtmlEntities(rawPlain).replace(/\s+/g, " ").trim();
    const markerMatch = />\[([^\]]+)\]</.exec(m[2]);
    const marker = markerMatch?.[1] || (kind === "endnote" ? `e${idx}` : String(idx));
    seenKey.add(`${kind}:${marker}`);
    seenKey.add(`${kind}:${idx}`);
    found.push({ id, kind, index: idx, marker, text: plain });
  }

  // 2. Legacy plain markdown / HTML note definitions: **[1]** text, **[e1]** text, or [^1]: text
  const legacyLines = (markdown || "").split("\n");
  for (const line of legacyLines) {
    const endM = /^\s*(?:\*\*)?\[e(\d+)\](?:\*\*)?:?\s+(.+)$/i.exec(line);
    if (endM) {
      const marker = `e${endM[1]}`;
      if (!seenKey.has(`endnote:${marker}`)) {
        seenKey.add(`endnote:${marker}`);
        enIdx += 1;
        found.push({
          id: `en-legacy-${endM[1]}`,
          kind: "endnote",
          index: Number(endM[1]) || enIdx,
          marker,
          text: endM[2].trim(),
        });
      }
      continue;
    }
    const fnM = /^\s*(?:\*\*)?\[\^?(\d+)\](?:\*\*)?:?\s+(.+)$/.exec(line);
    if (fnM) {
      const marker = fnM[1];
      if (!seenKey.has(`footnote:${marker}`)) {
        seenKey.add(`footnote:${marker}`);
        fnIdx += 1;
        found.push({
          id: `fn-legacy-${fnM[1]}`,
          kind: "footnote",
          index: Number(fnM[1]) || fnIdx,
          marker,
          text: fnM[2].trim(),
        });
      }
    }
  }

  return found;
}

/* =========================================================================
   HEADER & FOOTER SMART FIELD RESOLVER + DESIGNER TEMPLATES
   ========================================================================= */
export interface HeaderFooterFieldContext {
  title: string;
  author: string;
  page: number;
  totalPages: number;
  chapter?: string;
  words?: number;
  dateStr?: string;
}

export const HEADER_FOOTER_SMART_FIELDS: { token: string; label: string; example: string }[] = [
  { token: "{title}", label: "Document Title", example: "Manuscript Title" },
  { token: "{author}", label: "Author", example: "Htet" },
  { token: "{chapter}", label: "Current Chapter", example: "Chapter 1" },
  { token: "{page}", label: "Page #", example: "1" },
  { token: "{pages}", label: "Total Pages", example: "12" },
  { token: "{burmesePage}", label: "မြန်မာစာမျက်နှာ", example: "စာမျက်နှာ ၁ / ၁၂" },
  { token: "{date}", label: "Today's Date", example: "Nov 29, 2026" },
  { token: "{words}", label: "Word Count", example: "2,450 words" },
];

export function resolveHeaderFooterTemplate(
  template: string | undefined,
  ctx: HeaderFooterFieldContext
): string {
  if (!template) return "";
  const dateStr =
    ctx.dateStr ||
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  const burmesePg = `စာမျက်နှာ ${toBurmeseDigits(ctx.page)} / ${toBurmeseDigits(ctx.totalPages)}`;
  return template
    .replace(/\{title\}/gi, () => ctx.title || "Untitled Document")
    .replace(/\{author\}/gi, () => ctx.author || "Author")
    .replace(/\{chapter\}/gi, () => ctx.chapter || ctx.title || "")
    .replace(/\{page\}/gi, () => String(ctx.page))
    .replace(/\{pages\}/gi, () => String(ctx.totalPages))
    .replace(/\{burmesePage\}/gi, () => burmesePg)
    .replace(/\{date\}/gi, () => dateStr)
    .replace(/\{words\}/gi, () => `${(ctx.words ?? 0).toLocaleString()} words`);
}

export interface HeaderFooterPresetDef {
  id: string;
  name: string;
  desc: string;
  patch: Partial<PageLayoutConfig>;
}

export const HEADER_FOOTER_TEMPLATES: HeaderFooterPresetDef[] = [
  {
    id: "academic-classic",
    name: "Academic Classic",
    desc: "Title left · Author right · Centered Page X of Y",
    patch: {
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
      headerLeft: "{title}",
      headerCenter: "",
      headerRight: "{author}",
      footerLeft: "{date}",
      footerCenter: "Page {page} of {pages}",
      footerRight: "",
      hfDividerStyle: "thin",
      hfFontSizePx: 11,
      differentFirstPage: true,
    },
  },
  {
    id: "book-running",
    name: "Book Spread (Odd/Even)",
    desc: "Author on even · Chapter on odd · Minimal folio",
    patch: {
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
      headerLeft: "",
      headerCenter: "{chapter}",
      headerRight: "",
      oddHeaderText: "{chapter}",
      evenHeaderText: "{author} — {title}",
      footerLeft: "",
      footerCenter: "{page}",
      footerRight: "",
      differentOddEvenPages: true,
      differentFirstPage: true,
      hfDividerStyle: "none",
      hfFontSizePx: 10.5,
    },
  },
  {
    id: "myanmar-formal",
    name: "Myanmar Formal (မြန်မာ)",
    desc: "Title + Date · Burmese page numbering (စာမျက်နှာ ၁ / N)",
    patch: {
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
      pageNumberStyle: "burmese",
      headerLeft: "{title}",
      headerCenter: "",
      headerRight: "{date}",
      footerLeft: "{author}",
      footerCenter: "",
      footerRight: "{burmesePage}",
      hfDividerStyle: "double",
      hfFontSizePx: 11,
    },
  },
  {
    id: "modern-accent",
    name: "Modern Accent Rule",
    desc: "Crisp accent divider · Word count & Page tracker",
    patch: {
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
      headerLeft: "{title}",
      headerCenter: "",
      headerRight: "{date}",
      footerLeft: "{words}",
      footerCenter: "",
      footerRight: "Page {page} of {pages}",
      hfDividerStyle: "accent",
      hfFontSizePx: 11,
    },
  },
  {
    id: "minimal-folio",
    name: "Minimal Folio",
    desc: "Clean header-free look · Centered page number only",
    patch: {
      showHeader: false,
      showFooter: true,
      showPageNumbers: true,
      headerLeft: "",
      headerCenter: "",
      headerRight: "",
      footerLeft: "",
      footerCenter: "— {page} —",
      footerRight: "",
      hfDividerStyle: "none",
      hfFontSizePx: 11,
    },
  },
  {
    id: "blossom-stationery",
    name: "Blossom Ribbon 🌸",
    desc: "Cute dashed rose rule · Heart ornament folio",
    patch: {
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
      headerLeft: "🌸 {title}",
      headerCenter: "",
      headerRight: "✨ {author}",
      footerLeft: "Made with NekoFolio",
      footerCenter: "✿ {page} / {pages} ✿",
      footerRight: "{date}",
      hfDividerStyle: "dashed",
      hfFontSizePx: 11,
    },
  },
];

/* =========================================================================
   COMPREHENSIVE KEYBOARD & TRACKPAD SHORTCUTS DIRECTORY
   ========================================================================= */
export interface ShortcutEntry {
  action: string;
  keys: string;
  note?: string;
}

export interface ShortcutGroup {
  id: string;
  title: string;
  items: ShortcutEntry[];
}

export const KEYBOARD_SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: "file",
    title: "File, Save & Tabs",
    items: [
      { action: "New Document Hub", keys: "⌘N" },
      { action: "Open Local File (.docx, .odt, .md…)", keys: "⌘O" },
      { action: "Smart Save (Asks location 1st time, silent after)", keys: "⌘S" },
      { action: "Save As Studio (Format & New Path)", keys: "⇧⌘S" },
      { action: "Publish & Export Studio (PDF/EPUB/DOCX)", keys: "⌘E" },
      { action: "Print / Save PDF", keys: "⌘P" },
      { action: "Close Active Document Tab", keys: "⌘W" },
      { action: "Next / Previous Open Tab", keys: "⌃Tab / ⇧⌃Tab" },
      { action: "Studio Settings & Themes", keys: "⌘," },
    ],
  },
  {
    id: "format",
    title: "Formatting & Typography",
    items: [
      { action: "Bold / Italic / Underline", keys: "⌘B / ⌘I / ⌘U" },
      { action: "Strikethrough", keys: "⇧⌘X" },
      { action: "Highlight Text", keys: "⇧⌘H" },
      { action: "Heading 1 / 2 / 3 / Normal Text", keys: "⌥⌘1 / 2 / 3 / 0" },
      { action: "Align Left / Center / Right / Justify", keys: "⇧⌘L / ⇧⌘E / ⇧⌘R / ⇧⌘J" },
      { action: "Bulleted / Numbered List", keys: "⇧⌘8 / ⇧⌘7" },
      { action: "Increase / Decrease Indent", keys: "⌘] / ⌘[" },
      { action: "Increase / Decrease Font Size", keys: "⇧⌘> / ⇧⌘<" },
      { action: "Clear All Formatting", keys: "⌘\\" },
    ],
  },
  {
    id: "insert",
    title: "Insert, Notes & Layout",
    items: [
      { action: "Insert Footnote (Interactive Studio)", keys: "⌥⌘F" },
      { action: "Insert Endnote (Interactive Studio)", keys: "⌥⌘E" },
      { action: "Insert Page Break", keys: "⌘Enter" },
      { action: "Insert / Edit Hyperlink", keys: "⌘K" },
      { action: "Add Margin Comment", keys: "⌥⌘M" },
      { action: "Line Spacing Studio (MS Word + Pro)", keys: "⌥⌘L" },
      { action: "Header & Footer Studio", keys: "⌥⌘H" },
    ],
  },
  {
    id: "navigation",
    title: "Navigation, Proofing & View",
    items: [
      { action: "Find & Replace", keys: "⌘F" },
      { action: "Go To Page / Chapter / Bookmark", keys: "⌘G" },
      { action: "Zoom In / Zoom Out / Reset 100%", keys: "⌘+ / ⌘- / ⌘0" },
      { action: "Toggle Zen Focus Mode", keys: "⌥⌘Z" },
      { action: "Toggle Top Page Ruler", keys: "⌥⌘R" },
      { action: "Define Selected Word (5 Offline Dicts)", keys: "⌥⌘D" },
      { action: "Offline English Paraphraser", keys: "⌥⌘P" },
      { action: "Keyboard & Trackpad Shortcuts Guide", keys: "⌘/" },
      { action: "Undo / Redo", keys: "⌘Z / ⇧⌘Z" },
      { action: "Secret Red-Star Emblem", keys: "⌥⇧S" },
    ],
  },
  {
    id: "trackpad",
    title: "macOS Trackpad & Touch Gestures",
    items: [
      { action: "Pinch Zoom Canvas (50%–250%)", keys: "Two-Finger Pinch" },
      { action: "Smooth Scroll Ribbon Tabs & Canvas", keys: "Two-Finger Swipe" },
      { action: "Smart Context Menu (Text / Image)", keys: "Two-Finger Tap / Right-Click" },
      { action: "Open Style Quick Action Studio", keys: "Double-Click Any Style Card" },
      { action: "Open Header / Footer or Margin Studio", keys: "Double-Click Page Header / Margin / Ruler" },
      { action: "Drag / Resize / Rotate Shape or Image", keys: "Click Object → Drag Handles (Shift = Snap)" },
      { action: "Instant Offline Dictionary Lookup (Read Mode)", keys: "Double-Click Any Word" },
      { action: "Pet the Live Cute Kitty 🐱", keys: "Click Kitty for Purr & Hearts" },
    ],
  },
];
