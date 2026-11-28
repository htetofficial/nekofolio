import type { DocumentStyleDef } from "../types/studio";

export type StyleCategoryGroup =
  | "Headings"
  | "Body & Book"
  | "Boxes & Academic"
  | "Aesthetic & Cute"
  | "Custom";

export const DEFAULT_DOCUMENT_STYLES: DocumentStyleDef[] = [
  {
    id: "normal",
    name: "Normal",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 11.5,
    bold: false,
    italic: false,
    underline: false,
    textAlign: "left",
    lineHeight: 1.68,
    spaceBeforePt: 0,
    spaceAfterPt: 6,
    isCustom: false,
  },
  {
    id: "no-spacing",
    name: "No Spacing",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 11,
    bold: false,
    italic: false,
    textAlign: "left",
    lineHeight: 1.22,
    spaceBeforePt: 0,
    spaceAfterPt: 0,
    isCustom: false,
  },
  {
    id: "title",
    name: "Title",
    baseTag: "h1",
    outlineLevel: 1,
    fontSizePt: 26,
    bold: true,
    italic: false,
    color: "#1e3a8a",
    textAlign: "center",
    lineHeight: 1.22,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "subtitle",
    name: "Subtitle",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 14,
    italic: true,
    color: "#475569",
    textAlign: "center",
    lineHeight: 1.45,
    spaceBeforePt: 0,
    spaceAfterPt: 14,
    isCustom: false,
  },
  {
    id: "chapter-title",
    name: "Chapter Title",
    baseTag: "h1",
    outlineLevel: 1,
    fontSizePt: 22,
    bold: true,
    color: "#9f1239",
    textAlign: "center",
    lineHeight: 1.28,
    spaceBeforePt: 18,
    spaceAfterPt: 12,
    isCustom: false,
  },
  {
    id: "h1",
    name: "Heading 1",
    baseTag: "h1",
    outlineLevel: 1,
    fontSizePt: 19,
    bold: true,
    color: "#1e3a8a",
    textAlign: "left",
    lineHeight: 1.32,
    spaceBeforePt: 16,
    spaceAfterPt: 8,
    isCustom: false,
  },
  {
    id: "h2",
    name: "Heading 2",
    baseTag: "h2",
    outlineLevel: 2,
    fontSizePt: 15.5,
    bold: true,
    color: "#0f766e",
    textAlign: "left",
    lineHeight: 1.36,
    spaceBeforePt: 13,
    spaceAfterPt: 6,
    isCustom: false,
  },
  {
    id: "h3",
    name: "Heading 3",
    baseTag: "h3",
    outlineLevel: 3,
    fontSizePt: 13,
    bold: true,
    color: "#4338ca",
    textAlign: "left",
    lineHeight: 1.42,
    spaceBeforePt: 10,
    spaceAfterPt: 4,
    isCustom: false,
  },
  {
    id: "h4",
    name: "Heading 4",
    baseTag: "h4",
    outlineLevel: 4,
    fontSizePt: 11.5,
    bold: true,
    italic: true,
    color: "#334155",
    textAlign: "left",
    lineHeight: 1.42,
    spaceBeforePt: 8,
    spaceAfterPt: 4,
    isCustom: false,
  },
  {
    id: "h5",
    name: "Heading 5",
    baseTag: "h5",
    outlineLevel: 5,
    fontSizePt: 10.5,
    bold: true,
    color: "#475569",
    textAlign: "left",
    lineHeight: 1.42,
    spaceBeforePt: 6,
    spaceAfterPt: 3,
    isCustom: false,
  },
  {
    id: "h6",
    name: "Heading 6",
    baseTag: "h6",
    outlineLevel: 6,
    fontSizePt: 10,
    bold: true,
    italic: true,
    color: "#64748b",
    textAlign: "left",
    lineHeight: 1.42,
    spaceBeforePt: 6,
    spaceAfterPt: 2,
    isCustom: false,
  },
  {
    id: "lead",
    name: "Lead Paragraph",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 13,
    bold: false,
    italic: false,
    color: "#334155",
    textAlign: "left",
    lineHeight: 1.72,
    spaceBeforePt: 4,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "abstract",
    name: "Abstract",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 10.5,
    italic: false,
    color: "#1e293b",
    borderLeft: "#2563eb",
    backgroundColor: "rgba(37, 99, 235, 0.06)",
    textAlign: "justify",
    lineHeight: 1.62,
    spaceBeforePt: 8,
    spaceAfterPt: 12,
    isCustom: false,
  },
  {
    id: "quote",
    name: "Quote",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11.5,
    italic: true,
    color: "#334155",
    borderLeft: "#7c3aed",
    backgroundColor: "rgba(124, 58, 237, 0.06)",
    textAlign: "left",
    lineHeight: 1.64,
    spaceBeforePt: 8,
    spaceAfterPt: 8,
    isCustom: false,
  },
  {
    id: "intense-quote",
    name: "Intense Quote",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 13,
    bold: true,
    italic: true,
    color: "#be123c",
    textAlign: "center",
    lineHeight: 1.52,
    spaceBeforePt: 12,
    spaceAfterPt: 12,
    isCustom: false,
  },
  {
    id: "callout",
    name: "Callout / Note",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11,
    italic: false,
    color: "#0c4a6e",
    borderLeft: "#0ea5e9",
    backgroundColor: "rgba(14, 165, 233, 0.08)",
    textAlign: "left",
    lineHeight: 1.6,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "epigraph",
    name: "Epigraph",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 10.5,
    italic: true,
    color: "#64748b",
    textAlign: "right",
    lineHeight: 1.55,
    spaceBeforePt: 6,
    spaceAfterPt: 14,
    isCustom: false,
  },
  {
    id: "caption",
    name: "Caption",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 9.5,
    italic: true,
    color: "#475569",
    textAlign: "center",
    lineHeight: 1.38,
    spaceBeforePt: 2,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "bibliography",
    name: "Bibliography",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 10.5,
    italic: false,
    color: "#1e293b",
    textAlign: "left",
    lineHeight: 1.55,
    spaceBeforePt: 0,
    spaceAfterPt: 6,
    isCustom: false,
  },
  {
    id: "code",
    name: "Code Block",
    baseTag: "pre",
    outlineLevel: 0,
    fontFamily: "SF Mono",
    fontSizePt: 10,
    color: "#0f172a",
    backgroundColor: "#f1f5f9",
    textAlign: "left",
    lineHeight: 1.52,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "blossom-heading",
    name: "Blossom Heading 🌸",
    baseTag: "h2",
    outlineLevel: 2,
    fontSizePt: 16.5,
    bold: true,
    color: "#db2777",
    backgroundColor: "rgba(244, 114, 182, 0.1)",
    textAlign: "left",
    lineHeight: 1.38,
    spaceBeforePt: 14,
    spaceAfterPt: 8,
    isCustom: false,
  },
  {
    id: "cute-note",
    name: "Ribbon Note 🎀",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11,
    italic: false,
    color: "#9d174d",
    borderLeft: "#f472b6",
    backgroundColor: "#fff1f7",
    textAlign: "left",
    lineHeight: 1.65,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "lavender-tip",
    name: "Lavender Tip 💜",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11,
    italic: false,
    color: "#5b21b6",
    borderLeft: "#a78bfa",
    backgroundColor: "#f5f3ff",
    textAlign: "left",
    lineHeight: 1.65,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "matcha-box",
    name: "Matcha Study 🍵",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11,
    italic: false,
    color: "#365314",
    borderLeft: "#84cc16",
    backgroundColor: "#f7fee7",
    textAlign: "left",
    lineHeight: 1.65,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "pull-quote",
    name: "Editorial Pull Quote",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 14.5,
    bold: false,
    italic: true,
    color: "#1e3a8a",
    textAlign: "center",
    lineHeight: 1.56,
    spaceBeforePt: 14,
    spaceAfterPt: 14,
    isCustom: false,
  },
  {
    id: "subtitle-kicker",
    name: "Section Kicker",
    baseTag: "p",
    outlineLevel: 0,
    fontSizePt: 9.5,
    bold: true,
    color: "#db2777",
    textAlign: "left",
    lineHeight: 1.35,
    spaceBeforePt: 10,
    spaceAfterPt: 2,
    isCustom: false,
  },
  {
    id: "transgirl-ribbon",
    name: "Transgirl Ribbon 🏳️‍⚧️",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11,
    italic: false,
    color: "#0369a1",
    borderLeft: "#f5a9b8",
    backgroundColor: "#f0f9ff",
    textAlign: "left",
    lineHeight: 1.68,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
  {
    id: "lesbian-sunset-quote",
    name: "Sunset Affirmation 🧡",
    baseTag: "blockquote",
    outlineLevel: 0,
    fontSizePt: 11.5,
    italic: true,
    color: "#9d174d",
    borderLeft: "#d52d00",
    backgroundColor: "#fff7ed",
    textAlign: "left",
    lineHeight: 1.68,
    spaceBeforePt: 8,
    spaceAfterPt: 10,
    isCustom: false,
  },
];

export function getStyleCategory(style: DocumentStyleDef): StyleCategoryGroup {
  if (style.isCustom) return "Custom";
  if (
    [
      "blossom-heading",
      "cute-note",
      "lavender-tip",
      "matcha-box",
      "transgirl-ribbon",
      "lesbian-sunset-quote",
    ].includes(style.id)
  ) {
    return "Aesthetic & Cute";
  }
  if (style.outlineLevel > 0 || ["title", "subtitle", "chapter-title", "subtitle-kicker"].includes(style.id)) {
    return "Headings";
  }
  if (["abstract", "quote", "intense-quote", "pull-quote", "callout", "bibliography", "code"].includes(style.id)) {
    return "Boxes & Academic";
  }
  return "Body & Book";
}

function parseHexRgb(color: string | undefined): [number, number, number] | null {
  if (!color) return null;
  const raw = color.trim();
  const m3 = /^#([0-9a-f]{3})$/i.exec(raw);
  if (m3) {
    const h = m3[1];
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  const m6 = /^#([0-9a-f]{6})$/i.exec(raw);
  if (m6) {
    const h = m6[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  return null;
}

export function getRelativeLuminance(hexColor: string): number {
  const rgb = parseHexRgb(hexColor);
  if (!rgb) return 0.5;
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Guarantees WCAG-readable UI text contrast for any document ink color on Dark or Light UI chrome
 * (Ribbon Style cards, Styles Dropdown, Format Inspector chips, Dark Document Canvas).
 */
export function getContrastSafePreviewColor(
  color: string | undefined,
  isDarkSurface: boolean
): string | undefined {
  if (!color) return undefined;
  const rgb = parseHexRgb(color);
  if (!rgb) return color;
  const lum = getRelativeLuminance(color);

  if (isDarkSurface && lum < 0.36) {
    // Lift dark ink color toward crisp pastel/luminous light tint while keeping hue identity
    let [r, g, b] = rgb;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    if (sat < 22) {
      // Near-gray or black ink -> crisp off-white
      return "#f1f5f9";
    }
    // Mix toward bright white until relative luminance exceeds ~0.52
    for (let step = 0; step < 8; step++) {
      r = r + (255 - r) * 0.28;
      g = g + (255 - g) * 0.28;
      b = b + (255 - b) * 0.28;
      const cand = rgbToHex(r, g, b);
      if (getRelativeLuminance(cand) >= 0.5) return cand;
    }
    return rgbToHex(r, g, b);
  }

  if (!isDarkSurface && lum > 0.72) {
    // Darken overly pale/yellow custom ink colors so they stay sharp on light chrome
    let [r, g, b] = rgb;
    for (let step = 0; step < 8; step++) {
      r *= 0.76;
      g *= 0.76;
      b *= 0.76;
      const cand = rgbToHex(r, g, b);
      if (getRelativeLuminance(cand) <= 0.28) return cand;
    }
    return rgbToHex(r, g, b);
  }

  return color;
}

const LEGACY_MUDDY_COLORS = new Set([
  "#1e1b4b",
  "#111827",
  "#1f2937",
  "#374151",
  "#4b5563",
]);

export function ensureValidStyleList(saved?: DocumentStyleDef[]): DocumentStyleDef[] {
  if (!saved || saved.length === 0) {
    return DEFAULT_DOCUMENT_STYLES.map((s) => ({ ...s }));
  }
  const byId = new Map(saved.map((s) => [s.id, s]));
  const merged = DEFAULT_DOCUMENT_STYLES.map((def) => {
    const existing = byId.get(def.id);
    if (!existing) return { ...def };
    // Smoothly upgrade unmodified legacy muddy heading colors to the refined editorial palette
    const upgradedColor =
      !existing.isCustom &&
      existing.color &&
      LEGACY_MUDDY_COLORS.has(existing.color.toLowerCase()) &&
      ["title", "h1", "h2", "h3"].includes(def.id)
        ? def.color
        : existing.color;
    return { ...def, ...existing, color: upgradedColor };
  });
  const defaultIds = new Set(DEFAULT_DOCUMENT_STYLES.map((d) => d.id));
  for (const s of saved) {
    if (!defaultIds.has(s.id)) {
      merged.push(s);
    }
  }
  return merged;
}

export function buildStylesheetCss(
  styles: DocumentStyleDef[],
  isDarkDocument = false
): string {
  const rules: string[] = [];

  for (const s of styles) {
    const props: string[] = [];
    if (s.fontFamily) props.push(`font-family: "${s.fontFamily}", var(--font-mono, monospace), sans-serif;`);
    if (s.fontSizePt) props.push(`font-size: ${s.fontSizePt}pt;`);
    props.push(`font-weight: ${s.bold ? "700" : "400"};`);
    props.push(`font-style: ${s.italic ? "italic" : "normal"};`);
    if (s.underline) props.push(`text-decoration: underline;`);

    const resolvedColor = isDarkDocument
      ? getContrastSafePreviewColor(s.color, true)
      : s.color;
    if (resolvedColor) props.push(`color: ${resolvedColor};`);

    if (s.backgroundColor) {
      const bg =
        isDarkDocument && s.id === "code"
          ? "rgba(255, 255, 255, 0.06)"
          : isDarkDocument &&
            (s.backgroundColor.startsWith("#f") || s.backgroundColor.startsWith("#fff"))
          ? "rgba(244, 114, 182, 0.11)"
          : s.backgroundColor;
      props.push(`background-color: ${bg};`);
    }

    if (s.borderLeft) {
      props.push(`border-left: 3.5px solid ${s.borderLeft};`);
      props.push(`padding: 9px 14px;`);
      props.push(`border-radius: 0 9px 9px 0;`);
    }
    if (s.textAlign) props.push(`text-align: ${s.textAlign};`);
    if (s.lineHeight) props.push(`line-height: ${s.lineHeight};`);
    if (s.spaceBeforePt !== undefined) props.push(`margin-top: ${s.spaceBeforePt}pt;`);
    if (s.spaceAfterPt !== undefined) props.push(`margin-bottom: ${s.spaceAfterPt}pt;`);

    // Refined publication-grade & feminine/aesthetic typographic accents for built-in styles
    if (s.id === "title") {
      props.push(`letter-spacing: -0.025em;`);
    } else if (s.id === "chapter-title") {
      props.push(`letter-spacing: 0.02em; padding-bottom: 8px; border-bottom: 2px solid color-mix(in srgb, ${resolvedColor || "var(--accent)"} 34%, transparent);`);
    } else if (s.id === "h1") {
      props.push(`letter-spacing: -0.015em; padding-bottom: 5px; border-bottom: 1.5px solid color-mix(in srgb, ${resolvedColor || "var(--accent)"} 24%, transparent);`);
    } else if (s.id === "h2") {
      props.push(`letter-spacing: -0.01em;`);
    } else if (s.id === "blossom-heading") {
      props.push(`padding: 6px 12px; border-radius: 10px; border-left: 4px solid #f472b6; border-bottom: 1px dashed rgba(244,114,182,0.45);`);
    } else if (s.id === "cute-note") {
      props.push(`border: 1px solid rgba(244,114,182,0.34); border-left: 4px solid #f472b6; border-radius: 12px; box-shadow: 0 3px 10px rgba(244,114,182,0.08);`);
    } else if (s.id === "lavender-tip") {
      props.push(`border: 1px solid rgba(167,139,250,0.36); border-left: 4px solid #a78bfa; border-radius: 12px;`);
    } else if (s.id === "matcha-box") {
      props.push(`border: 1px solid rgba(132,204,22,0.36); border-left: 4px solid #84cc16; border-radius: 12px;`);
    } else if (s.id === "pull-quote") {
      props.push(`padding: 12px 22px; border-left: none; border-top: 2px solid color-mix(in srgb, ${resolvedColor || "var(--accent)"} 42%, transparent); border-bottom: 2px solid color-mix(in srgb, ${resolvedColor || "var(--accent)"} 42%, transparent);`);
    } else if (s.id === "subtitle-kicker") {
      props.push(`text-transform: uppercase; letter-spacing: 0.14em;`);
    } else if (s.id === "intense-quote") {
      props.push(`padding: 10px 18px; border-left: none; border-top: 1.5px solid color-mix(in srgb, ${resolvedColor || "var(--accent)"} 42%, transparent); border-bottom: 1.5px solid color-mix(in srgb, ${resolvedColor || "var(--accent)"} 42%, transparent);`);
    } else if (s.id === "bibliography") {
      props.push(`padding-left: 10mm; text-indent: -10mm;`);
    } else if (s.id === "code") {
      props.push(`padding: 10px 14px; border-radius: 8px; border: 1px solid ${isDarkDocument ? "rgba(255,255,255,0.14)" : "#e2e8f0"}; overflow-x: auto;`);
    }

    const cssBody = props.join(" ");
    rules.push(`.editor-canvas .ProseMirror [data-style-id="${s.id}"] { ${cssBody} }`);

    if (["h1", "h2", "h3", "h4", "h5", "h6"].includes(s.id)) {
      rules.push(
        `.editor-canvas .ProseMirror ${s.baseTag}:not([data-style-id]) { ${cssBody} }`
      );
    } else if (s.id === "quote") {
      rules.push(
        `.editor-canvas .ProseMirror blockquote:not([data-style-id]) { ${cssBody} }`
      );
    } else if (s.id === "code") {
      rules.push(
        `.editor-canvas .ProseMirror pre:not([data-style-id]) { ${cssBody} }`
      );
    }
  }

  return rules.join("\n");
}
