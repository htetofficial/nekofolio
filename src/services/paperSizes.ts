import type { PageOrientation, PaperSizeDef, PaperSizeUnit } from "../types/studio";

const PT_PER_INCH = 72;
const MM_PER_INCH = 25.4;
const DXA_PER_INCH = 1440; // OOXML dxa = 1/20 pt -> 72 * 20 = 1440 dxa per inch

export const QUICK_PAPER_SIZE_IDS = [
  "iso-a4",
  "us-letter",
  "us-legal",
  "iso-a3",
  "iso-a5",
  "us-tabloid",
] as const;

export const PAPER_CATEGORIES = [
  "ISO A",
  "ISO B",
  "ISO C",
  "US",
  "ANSI",
  "Architectural",
  "JIS B",
  "Envelopes",
  "Fanfold",
  "Publishing",
] as const;

export type PaperCategoryName = (typeof PAPER_CATEGORIES)[number];

const mk = (
  id: string,
  name: string,
  category: PaperSizeDef["category"],
  width: number,
  height: number,
  unit: PaperSizeUnit,
  opts?: { isEnvelope?: boolean; orientation?: PageOrientation; ooxmlCode?: number }
): PaperSizeDef => ({
  id,
  name,
  category,
  width,
  height,
  unit,
  orientation: opts?.orientation ?? (width > height ? "landscape" : "portrait"),
  isCustom: false,
  isEnvelope: Boolean(opts?.isEnvelope),
  ooxmlCode: opts?.ooxmlCode,
});

export const STANDARD_PAPER_SIZES: PaperSizeDef[] = [
  // 1. ISO A Series (International Standard, ISO 216) — A4 Default
  mk("iso-a4", "A4", "ISO A", 210, 297, "mm", { ooxmlCode: 9 }),
  mk("iso-4a0", "4A0", "ISO A", 1682, 2378, "mm"),
  mk("iso-2a0", "2A0", "ISO A", 1189, 1682, "mm"),
  mk("iso-a0", "A0", "ISO A", 841, 1189, "mm"),
  mk("iso-a1", "A1", "ISO A", 594, 841, "mm"),
  mk("iso-a2", "A2", "ISO A", 420, 594, "mm", { ooxmlCode: 66 }),
  mk("iso-a3", "A3", "ISO A", 297, 420, "mm", { ooxmlCode: 8 }),
  mk("iso-a5", "A5", "ISO A", 148, 210, "mm", { ooxmlCode: 11 }),
  mk("iso-a6", "A6", "ISO A", 105, 148, "mm", { ooxmlCode: 70 }),
  mk("iso-a7", "A7", "ISO A", 74, 105, "mm"),
  mk("iso-a8", "A8", "ISO A", 52, 74, "mm"),
  mk("iso-a9", "A9", "ISO A", 37, 52, "mm"),
  mk("iso-a10", "A10", "ISO A", 26, 37, "mm"),

  // 2. ISO B Series
  mk("iso-b0", "B0", "ISO B", 1000, 1414, "mm"),
  mk("iso-b1", "B1", "ISO B", 707, 1000, "mm"),
  mk("iso-b2", "B2", "ISO B", 500, 707, "mm"),
  mk("iso-b3", "B3", "ISO B", 353, 500, "mm"),
  mk("iso-b4", "B4", "ISO B", 250, 353, "mm", { ooxmlCode: 12 }),
  mk("iso-b5", "B5", "ISO B", 176, 250, "mm", { ooxmlCode: 13 }),
  mk("iso-b6", "B6", "ISO B", 125, 176, "mm"),
  mk("iso-b7", "B7", "ISO B", 88, 125, "mm"),
  mk("iso-b8", "B8", "ISO B", 62, 88, "mm"),
  mk("iso-b9", "B9", "ISO B", 44, 62, "mm"),
  mk("iso-b10", "B10", "ISO B", 31, 44, "mm"),

  // 3. ISO C Series (Envelope Sizes)
  mk("iso-c0", "C0", "ISO C", 917, 1297, "mm", { isEnvelope: true }),
  mk("iso-c1", "C1", "ISO C", 648, 917, "mm", { isEnvelope: true }),
  mk("iso-c2", "C2", "ISO C", 458, 648, "mm", { isEnvelope: true }),
  mk("iso-c3", "C3", "ISO C", 324, 458, "mm", { isEnvelope: true, ooxmlCode: 29 }),
  mk("iso-c4", "C4", "ISO C", 229, 324, "mm", { isEnvelope: true, ooxmlCode: 30 }),
  mk("iso-c5", "C5", "ISO C", 162, 229, "mm", { isEnvelope: true, ooxmlCode: 28 }),
  mk("iso-c6", "C6", "ISO C", 114, 162, "mm", { isEnvelope: true, ooxmlCode: 31 }),
  mk("iso-c7", "C7", "ISO C", 81, 114, "mm", { isEnvelope: true }),
  mk("iso-c8", "C8", "ISO C", 57, 81, "mm", { isEnvelope: true }),
  mk("iso-c9", "C9", "ISO C", 40, 57, "mm", { isEnvelope: true }),
  mk("iso-c10", "C10", "ISO C", 28, 40, "mm", { isEnvelope: true }),

  // 4. US Paper Sizes
  mk("us-letter", "Letter", "US", 8.5, 11, "in", { ooxmlCode: 1 }),
  mk("us-letter-small", "Letter Small", "US", 8.5, 11, "in", { ooxmlCode: 2 }),
  mk("us-legal", "Legal", "US", 8.5, 14, "in", { ooxmlCode: 5 }),
  mk("us-tabloid", "Tabloid", "US", 11, 17, "in", { ooxmlCode: 3 }),
  mk("us-ledger", "Ledger", "US", 17, 11, "in", { ooxmlCode: 4, orientation: "landscape" }),
  mk("us-executive", "Executive", "US", 7.25, 10.5, "in", { ooxmlCode: 7 }),
  mk("us-statement", "Statement", "US", 5.5, 8.5, "in", { ooxmlCode: 6 }),
  mk("us-folio", "Folio", "US", 8.5, 13, "in", { ooxmlCode: 14 }),
  mk("us-quarto", "Quarto", "US", 8.5, 10.83, "in", { ooxmlCode: 15 }),
  mk("us-10x14", "10 × 14", "US", 10, 14, "in", { ooxmlCode: 16 }),
  mk("us-11x17", "11 × 17", "US", 11, 17, "in", { ooxmlCode: 17 }),
  mk("us-note", "Note", "US", 8.5, 11, "in", { ooxmlCode: 18 }),

  // 5. ANSI Paper Sizes
  mk("ansi-a", "ANSI A", "ANSI", 8.5, 11, "in"),
  mk("ansi-b", "ANSI B", "ANSI", 11, 17, "in"),
  mk("ansi-c", "ANSI C", "ANSI", 17, 22, "in"),
  mk("ansi-d", "ANSI D", "ANSI", 22, 34, "in"),
  mk("ansi-e", "ANSI E", "ANSI", 34, 44, "in"),

  // 6. Architectural Paper Sizes
  mk("arch-a", "ARCH A", "Architectural", 9, 12, "in"),
  mk("arch-b", "ARCH B", "Architectural", 12, 18, "in"),
  mk("arch-c", "ARCH C", "Architectural", 18, 24, "in"),
  mk("arch-d", "ARCH D", "Architectural", 24, 36, "in"),
  mk("arch-e", "ARCH E", "Architectural", 36, 48, "in"),
  mk("arch-e1", "ARCH E1", "Architectural", 30, 42, "in"),

  // 7. JIS B Series (Japanese Paper Sizes)
  mk("jis-b0", "JIS B0", "JIS B", 1030, 1456, "mm"),
  mk("jis-b1", "JIS B1", "JIS B", 728, 1030, "mm"),
  mk("jis-b2", "JIS B2", "JIS B", 515, 728, "mm"),
  mk("jis-b3", "JIS B3", "JIS B", 364, 515, "mm"),
  mk("jis-b4", "JIS B4", "JIS B", 257, 364, "mm", { ooxmlCode: 12 }),
  mk("jis-b5", "JIS B5", "JIS B", 182, 257, "mm", { ooxmlCode: 13 }),
  mk("jis-b6", "JIS B6", "JIS B", 128, 182, "mm"),
  mk("jis-b7", "JIS B7", "JIS B", 91, 128, "mm"),
  mk("jis-b8", "JIS B8", "JIS B", 64, 91, "mm"),
  mk("jis-b9", "JIS B9", "JIS B", 45, 64, "mm"),
  mk("jis-b10", "JIS B10", "JIS B", 32, 45, "mm"),

  // 8. Envelope Sizes (International + US)
  mk("env-dl", "Envelope DL", "Envelopes", 110, 220, "mm", { isEnvelope: true, ooxmlCode: 27 }),
  mk("env-c3", "Envelope C3", "Envelopes", 324, 458, "mm", { isEnvelope: true, ooxmlCode: 29 }),
  mk("env-c4", "Envelope C4", "Envelopes", 229, 324, "mm", { isEnvelope: true, ooxmlCode: 30 }),
  mk("env-c5", "Envelope C5", "Envelopes", 162, 229, "mm", { isEnvelope: true, ooxmlCode: 28 }),
  mk("env-c6", "Envelope C6", "Envelopes", 114, 162, "mm", { isEnvelope: true, ooxmlCode: 31 }),
  mk("env-c65", "Envelope C65", "Envelopes", 114, 229, "mm", { isEnvelope: true, ooxmlCode: 32 }),
  mk("env-b4", "Envelope B4", "Envelopes", 250, 353, "mm", { isEnvelope: true, ooxmlCode: 33 }),
  mk("env-b5", "Envelope B5", "Envelopes", 176, 250, "mm", { isEnvelope: true, ooxmlCode: 34 }),
  mk("env-b6", "Envelope B6", "Envelopes", 125, 176, "mm", { isEnvelope: true, ooxmlCode: 35 }),
  mk("env-us-9", "Envelope #9", "Envelopes", 3.875, 8.875, "in", { isEnvelope: true, ooxmlCode: 19 }),
  mk("env-us-10", "Envelope #10", "Envelopes", 4.125, 9.5, "in", { isEnvelope: true, ooxmlCode: 20 }),
  mk("env-us-11", "Envelope #11", "Envelopes", 4.5, 10.375, "in", { isEnvelope: true, ooxmlCode: 21 }),
  mk("env-us-12", "Envelope #12", "Envelopes", 4.75, 11, "in", { isEnvelope: true, ooxmlCode: 22 }),
  mk("env-us-14", "Envelope #14", "Envelopes", 5, 11.5, "in", { isEnvelope: true, ooxmlCode: 23 }),
  mk("env-monarch", "Envelope Monarch", "Envelopes", 3.875, 7.5, "in", { isEnvelope: true, ooxmlCode: 37 }),
  mk("env-personal", "Envelope Personal", "Envelopes", 3.625, 6.5, "in", { isEnvelope: true, ooxmlCode: 38 }),

  // 9. Fanfold Paper Sizes
  mk("fanfold-us-std", "US Standard Fanfold", "Fanfold", 14.875, 11, "in", { orientation: "landscape", ooxmlCode: 39 }),
  mk("fanfold-de-std", "German Standard Fanfold", "Fanfold", 8.5, 12, "in", { ooxmlCode: 40 }),
  mk("fanfold-de-legal", "German Legal Fanfold", "Fanfold", 8.5, 13, "in", { ooxmlCode: 41 }),

  // Book trim compatibility presets
  mk("book6x9", "Trade Book (6 × 9 in)", "Publishing", 6, 9, "in"),
  mk("digest55x85", "Digest Book (5.5 × 8.5 in)", "Publishing", 5.5, 8.5, "in"),
];

const LEGACY_ID_MAP: Record<string, string> = {
  a4: "iso-a4",
  a3: "iso-a3",
  a5: "iso-a5",
  letter: "us-letter",
  legal: "us-legal",
  tabloid: "us-tabloid",
};

const CUSTOM_SIZES_KEY = "inkwell_custom_paper_sizes_v1";

export function loadCustomPaperPresets(): PaperSizeDef[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SIZES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as PaperSizeDef[];
    return Array.isArray(arr) ? arr.filter((x) => x && x.id && x.width > 0 && x.height > 0) : [];
  } catch {
    return [];
  }
}

export function saveCustomPaperPresets(presets: PaperSizeDef[]): void {
  try {
    localStorage.setItem(CUSTOM_SIZES_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage limits
  }
}

export function normalizePaperSizeId(id: string | undefined): string {
  if (!id) return "iso-a4";
  const lower = id.toLowerCase();
  return LEGACY_ID_MAP[lower] || id;
}

export function toMm(val: number, unit: PaperSizeUnit): number {
  switch (unit) {
    case "in":
      return val * MM_PER_INCH;
    case "cm":
      return val * 10;
    case "pt":
      return (val / PT_PER_INCH) * MM_PER_INCH;
    default:
      return val;
  }
}

export function toInches(val: number, unit: PaperSizeUnit): number {
  return toMm(val, unit) / MM_PER_INCH;
}

/**
 * Converts physical dimension to OOXML dxa (twentieth of a point: 1 inch = 1440 dxa).
 */
export function toDxa(val: number, unit: PaperSizeUnit): number {
  switch (unit) {
    case "in":
      return Math.round(val * DXA_PER_INCH);
    case "cm":
      return Math.round(((val * 10) / MM_PER_INCH) * DXA_PER_INCH);
    case "pt":
      return Math.round(val * 20);
    default:
      return Math.round((val / MM_PER_INCH) * DXA_PER_INCH);
  }
}

export function fromMmToUnit(mm: number, unit: PaperSizeUnit): number {
  const raw =
    unit === "in"
      ? mm / MM_PER_INCH
      : unit === "cm"
        ? mm / 10
        : unit === "pt"
          ? (mm / MM_PER_INCH) * PT_PER_INCH
          : mm;
  return Math.round(raw * 100) / 100;
}

export function formatPaperDims(def: Pick<PaperSizeDef, "width" | "height" | "unit">): string {
  return `${def.width} × ${def.height} ${def.unit}`;
}

export function resolvePaperSizeDef(
  paperSizeId: string | undefined,
  customOverride?: {
    width?: number;
    height?: number;
    unit?: PaperSizeUnit;
    orientation?: PageOrientation;
  },
  savedCustomPresets?: PaperSizeDef[]
): PaperSizeDef {
  const norm = normalizePaperSizeId(paperSizeId);
  if (norm === "custom" && customOverride?.width && customOverride?.height) {
    return {
      id: "custom",
      name: "Custom Size",
      category: "Custom",
      width: customOverride.width,
      height: customOverride.height,
      unit: customOverride.unit ?? "mm",
      orientation: customOverride.orientation ?? "portrait",
      isCustom: true,
      isEnvelope: false,
    };
  }
  const presets = savedCustomPresets ?? loadCustomPaperPresets();
  const customHit = presets.find((p) => p.id === norm);
  if (customHit) return customHit;
  const stdHit = STANDARD_PAPER_SIZES.find((p) => p.id === norm);
  return stdHit ?? STANDARD_PAPER_SIZES[0]; // Default iso-a4
}

export function getPaperScreenPx(
  def: PaperSizeDef,
  orientation: PageOrientation
): { widthPx: number; heightPx: number; wordsPerPage: number } {
  const wIn = toInches(def.width, def.unit);
  const hIn = toInches(def.height, def.unit);
  const portraitW = Math.min(wIn, hIn) * 96;
  const portraitH = Math.max(wIn, hIn) * 96;
  const rawW = orientation === "landscape" ? portraitH : portraitW;
  const rawH = orientation === "landscape" ? portraitW : portraitH;
  // Clamp ultra-large architectural sheets softly for responsive canvas scale while keeping ratio accurate
  const scale = rawW > 1200 ? 1160 / rawW : 1;
  const widthPx = Math.max(240, Math.round(rawW * scale));
  const heightPx = Math.max(240, Math.round(rawH * scale));
  const areaRatio = (portraitW * portraitH) / (794 * 1123);
  const wordsPerPage = Math.max(65, Math.min(1800, Math.round(420 * areaRatio)));
  return { widthPx, heightPx, wordsPerPage };
}

export function getDxaDimensions(
  def: PaperSizeDef,
  orientation: PageOrientation
): { widthDxa: number; heightDxa: number; orient: PageOrientation; ooxmlCode?: number } {
  const dxaA = toDxa(def.width, def.unit);
  const dxaB = toDxa(def.height, def.unit);
  const shortSide = Math.max(720, Math.min(dxaA, dxaB));
  const longSide = Math.max(720, Math.max(dxaA, dxaB));
  return orientation === "landscape"
    ? { widthDxa: longSide, heightDxa: shortSide, orient: "landscape", ooxmlCode: def.ooxmlCode }
    : { widthDxa: shortSide, heightDxa: longSide, orient: "portrait", ooxmlCode: def.ooxmlCode };
}

export function matchDxaToPaperSize(
  wDxa: number,
  hDxa: number,
  ooxmlCode?: number
): { paperSize: string; orientation: PageOrientation; customWidthMm?: number; customHeightMm?: number } {
  const orientation: PageOrientation = wDxa > hDxa ? "landscape" : "portrait";
  const shortDxa = Math.min(wDxa, hDxa);
  const longDxa = Math.max(wDxa, hDxa);

  if (ooxmlCode) {
    const byCode = STANDARD_PAPER_SIZES.find((p) => p.ooxmlCode === ooxmlCode);
    if (byCode) {
      const pShort = Math.min(toDxa(byCode.width, byCode.unit), toDxa(byCode.height, byCode.unit));
      const pLong = Math.max(toDxa(byCode.width, byCode.unit), toDxa(byCode.height, byCode.unit));
      if (Math.abs(pShort - shortDxa) <= 120 && Math.abs(pLong - longDxa) <= 120) {
        return { paperSize: byCode.id, orientation };
      }
    }
  }

  let best: PaperSizeDef | null = null;
  let bestDiff = 999999;
  for (const p of STANDARD_PAPER_SIZES) {
    const pShort = Math.min(toDxa(p.width, p.unit), toDxa(p.height, p.unit));
    const pLong = Math.max(toDxa(p.width, p.unit), toDxa(p.height, p.unit));
    const diff = Math.abs(pShort - shortDxa) + Math.abs(pLong - longDxa);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = p;
    }
  }

  if (best && bestDiff <= 180) {
    return { paperSize: best.id, orientation };
  }

  const mmW = Math.round(((orientation === "landscape" ? longDxa : shortDxa) / DXA_PER_INCH) * MM_PER_INCH * 10) / 10;
  const mmH = Math.round(((orientation === "landscape" ? shortDxa : longDxa) / DXA_PER_INCH) * MM_PER_INCH * 10) / 10;
  return {
    paperSize: "custom",
    orientation,
    customWidthMm: mmW,
    customHeightMm: mmH,
  };
}

export const PAPER_LIMITS_MM = {
  min: 20, // 20 mm (~A10/stamp min)
  max: 2400, // 2400 mm (~4A0 max)
};
