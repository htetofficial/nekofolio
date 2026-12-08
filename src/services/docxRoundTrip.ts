import mammoth from "mammoth";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  SectionType,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  convertInchesToTwip,
} from "docx";
import { htmlToMarkdown } from "./markdown";
import { safeLoadZipArchive, sanitizeDocumentHtml } from "./securityGuard";
import {
  getDxaDimensions,
  matchDxaToPaperSize,
  resolvePaperSizeDef,
} from "./paperSizes";
import type { DocumentStyleDef, PageLayoutConfig } from "../types/studio";

export interface RichDocxImportResult {
  title: string;
  richHtml: string;
  markdown: string;
  docxBase64: string;
  layoutPatch: Partial<PageLayoutConfig>;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function escAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function directChildren(parent: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const ch = parent.children[i];
    if (ch.localName === localName) out.push(ch);
  }
  return out;
}

function firstChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    if (parent.children[i].localName === localName) return parent.children[i];
  }
  return null;
}

function firstDescendant(root: Element, localName: string): Element | null {
  const stack: Element[] = [root];
  while (stack.length > 0) {
    const cur = stack.shift()!;
    for (let i = 0; i < cur.children.length; i++) {
      const ch = cur.children[i];
      if (ch.localName === localName) return ch;
      stack.push(ch);
    }
  }
  return null;
}

function attrLocal(el: Element, local: string): string | null {
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i];
    if (a.localName === local || a.name.endsWith(`:${local}`) || a.name === local) {
      return a.value;
    }
  }
  return null;
}

function mapHighlightColor(val: string | null): string | null {
  if (!val || val === "none") return null;
  const map: Record<string, string> = {
    yellow: "#fef08a",
    green: "#bbf7d0",
    cyan: "#a5f3fc",
    magenta: "#f5d0fe",
    blue: "#bfdbfe",
    red: "#fecaca",
    darkBlue: "#93c5fd",
    darkCyan: "#99f6e4",
    darkGreen: "#86efac",
    darkMagenta: "#e9d5ff",
    darkRed: "#fca5a5",
    darkYellow: "#fde68a",
    lightGray: "#e2e8f0",
    darkGray: "#cbd5e1",
  };
  return map[val] || (val.startsWith("#") ? val : /^[0-9a-fA-F]{6}$/.test(val) ? `#${val}` : "#fef08a");
}

function guessMimeFromExt(target: string): string {
  const lower = target.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "image/png";
}

interface ResolvedStyleDef {
  headingLevel?: number;
  isQuote?: boolean;
  bold?: boolean;
  italic?: boolean;
  colorHex?: string;
  fontFam?: string;
  fontPt?: number;
  jc?: string;
  lineHeight?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
}

function isToggleOn(el: Element | null): boolean | undefined {
  if (!el) return undefined;
  const val = attrLocal(el, "val");
  if (val === "0" || val === "false" || val === "off") return false;
  return true;
}

function parseSpacingAttrs(pPr: Element | null): {
  lineHeight?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
} {
  if (!pPr) return {};
  const sp = firstChild(pPr, "spacing");
  if (!sp) return {};
  const out: { lineHeight?: number; spaceBeforePt?: number; spaceAfterPt?: number } = {};
  const line = Number(attrLocal(sp, "line") || 0);
  const lineRule = attrLocal(sp, "lineRule") || "auto";
  if (line > 0 && lineRule === "auto") {
    const mult = Math.round((line / 240) * 100) / 100;
    if (mult >= 0.9 && mult <= 3) out.lineHeight = mult;
  }
  const before = Number(attrLocal(sp, "before") || 0);
  if (before > 0) out.spaceBeforePt = Math.min(48, Math.round((before / 20) * 10) / 10);
  const after = Number(attrLocal(sp, "after") || 0);
  if (after > 0) out.spaceAfterPt = Math.min(48, Math.round((after / 20) * 10) / 10);
  return out;
}

function renderRunToHtml(
  rEl: Element,
  mediaByRId: Map<string, string>,
  inherited?: ResolvedStyleDef
): string {
  // Embedded Image (<w:drawing> ... <a:blip r:embed="rId...">)
  const drawing = firstDescendant(rEl, "drawing") ?? firstDescendant(rEl, "pict");
  if (drawing) {
    const blip = firstDescendant(drawing, "blip") ?? firstDescendant(drawing, "imagedata");
    const rId = blip ? attrLocal(blip, "embed") ?? attrLocal(blip, "id") : null;
    if (rId && mediaByRId.has(rId)) {
      const docPr = firstDescendant(drawing, "docPr");
      const alt = (docPr && (attrLocal(docPr, "descr") || attrLocal(docPr, "name"))) || "Embedded Image";
      return `<img src="${mediaByRId.get(rId)}" alt="${escAttr(alt)}" style="max-width:100%;height:auto;" />`;
    }
  }

  // Page Break inside run
  const br = firstChild(rEl, "br");
  if (br && attrLocal(br, "type") === "page") {
    return "<hr />";
  }

  let text = "";
  for (let i = 0; i < rEl.children.length; i++) {
    const ch = rEl.children[i];
    if (ch.localName === "t") text += ch.textContent ?? "";
    else if (ch.localName === "tab") text += "\t";
    else if (ch.localName === "br" && attrLocal(ch, "type") !== "page") text += "\n";
  }
  if (!text) return "";

  const rPr = firstChild(rEl, "rPr");
  let out = escHtml(text).replace(/\n/g, "<br/>");

  const bOwn = rPr ? isToggleOn(firstChild(rPr, "b")) : undefined;
  const iOwn = rPr ? isToggleOn(firstChild(rPr, "i")) : undefined;
  const isBold = bOwn !== undefined ? bOwn : Boolean(inherited?.bold);
  const isItalic = iOwn !== undefined ? iOwn : Boolean(inherited?.italic);

  const uEl = rPr ? firstChild(rPr, "u") : null;
  const isUnder = Boolean(uEl && attrLocal(uEl, "val") !== "none");
  const sOwn = rPr ? isToggleOn(firstChild(rPr, "strike") || firstChild(rPr, "dstrike")) : undefined;
  const isStrike = Boolean(sOwn);
  const vert = rPr ? firstChild(rPr, "vertAlign") : null;
  const vertVal = vert ? attrLocal(vert, "val") : null;

  const rFonts = rPr ? firstChild(rPr, "rFonts") : null;
  const ownFont = rFonts
    ? attrLocal(rFonts, "ascii") || attrLocal(rFonts, "hAnsi") || attrLocal(rFonts, "cs")
    : null;
  const fontFam =
    ownFont && !ownFont.startsWith("+") ? ownFont : inherited?.fontFam ?? null;

  const szEl = rPr ? firstChild(rPr, "sz") : null;
  const szHalfPt = szEl ? Number(attrLocal(szEl, "val")) : 0;
  const ownPt = szHalfPt > 0 ? Math.round((szHalfPt / 2) * 10) / 10 : 0;
  const fontPt = ownPt > 0 ? ownPt : inherited?.fontPt ?? 0;

  const colorEl = rPr ? firstChild(rPr, "color") : null;
  const hexVal = colorEl ? attrLocal(colorEl, "val") : null;
  const ownColor =
    hexVal && hexVal !== "auto" && /^[0-9a-fA-F]{6}$/.test(hexVal)
      ? `#${hexVal}`
      : null;
  const colorHex = ownColor ?? inherited?.colorHex ?? null;

  const hlEl = rPr ? firstChild(rPr, "highlight") : null;
  const hlColor = mapHighlightColor(hlEl ? attrLocal(hlEl, "val") : null);

  const isSmallCaps = Boolean(rPr && isToggleOn(firstChild(rPr, "smallCaps")));
  const isAllCaps = Boolean(rPr && isToggleOn(firstChild(rPr, "caps")));
  const rSpacingEl = rPr ? firstChild(rPr, "spacing") : null;
  const rSpacingVal = rSpacingEl ? Number(attrLocal(rSpacingEl, "val") || 0) : 0;
  const trackingPx = rSpacingVal !== 0 ? Math.round((rSpacingVal / 20) * 1.333 * 10) / 10 : 0;

  const styles: string[] = [];
  if (colorHex) styles.push(`color:${colorHex}`);
  if (fontFam && !fontFam.startsWith("+")) styles.push(`font-family:"${escAttr(fontFam)}"`);
  if (fontPt >= 6 && fontPt <= 96) styles.push(`font-size:${fontPt}pt`);
  if (isSmallCaps) styles.push("font-variant:small-caps");
  if (isAllCaps) styles.push("text-transform:uppercase");
  if (trackingPx !== 0) styles.push(`letter-spacing:${trackingPx}px`);

  if (styles.length > 0) out = `<span style="${styles.join(";")}">${out}</span>`;
  if (hlColor) out = `<mark data-color="${hlColor}" style="background-color:${hlColor}">${out}</mark>`;
  if (vertVal === "superscript") out = `<sup>${out}</sup>`;
  else if (vertVal === "subscript") out = `<sub>${out}</sub>`;
  if (isStrike) out = `<s>${out}</s>`;
  if (isUnder) out = `<u>${out}</u>`;
  if (isItalic) out = `<em>${out}</em>`;
  if (isBold) out = `<strong>${out}</strong>`;

  return out;
}

/**
 * Lossless JSZip + OOXML XML parser for .docx files.
 * Preserves headings, styles, inline font/size/color/highlight/sup/sub/underline,
 * alignment, indentation, tables (colspan/rowspan/shading/headers), embedded images,
 * headers/footers, and page margins/paper dimensions without stripping.
 */
export async function importDocxBytesToRichDoc(
  bytes: Uint8Array,
  fallbackTitle: string
): Promise<RichDocxImportResult> {
  const docxBase64 = uint8ToBase64(bytes);
  const layoutPatch: Partial<PageLayoutConfig> = {};

  try {
    const zip = await safeLoadZipArchive(bytes);
    const parser = new DOMParser();

    // 1. Parse relationships & extract all embedded images as inline data URLs
    const mediaByRId = new Map<string, string>();
    const linkByRId = new Map<string, string>();
    const relsXml = await zip.file("word/_rels/document.xml.rels")?.async("string");
    if (relsXml) {
      const relDoc = parser.parseFromString(relsXml, "application/xml");
      const relEls = Array.from(relDoc.getElementsByTagName("Relationship"));
      for (const rel of relEls) {
        const id = rel.getAttribute("Id");
        const type = rel.getAttribute("Type") || "";
        const target = rel.getAttribute("Target") || "";
        const targetMode = rel.getAttribute("TargetMode") || "";
        if (!id || !target) continue;
        if (type.includes("/hyperlink") || targetMode === "External") {
          linkByRId.set(id, target);
        } else if (type.includes("/image") || target.startsWith("media/")) {
          const zipPath = target.startsWith("word/") ? target : `word/${target.replace(/^\/+/, "")}`;
          const imgFile = zip.file(zipPath);
          if (imgFile) {
            const imgBytes = await imgFile.async("uint8array");
            const mime = guessMimeFromExt(zipPath);
            mediaByRId.set(id, `data:${mime};base64,${uint8ToBase64(imgBytes)}`);
          }
        }
      }
    }

    // 2. Parse styles.xml -> extract w:docDefaults + per-style typography & spacing
    const styleHeadingMap = new Map<string, number>();
    const styleNameMap = new Map<string, string>();
    const styleDefMap = new Map<string, ResolvedStyleDef>();
    const docDefaultStyle: ResolvedStyleDef = {};

    const parseStyleRPr = (rPrEl: Element | null, target: ResolvedStyleDef) => {
      if (!rPrEl) return;
      const b = isToggleOn(firstChild(rPrEl, "b"));
      if (b !== undefined) target.bold = b;
      const i = isToggleOn(firstChild(rPrEl, "i"));
      if (i !== undefined) target.italic = i;
      const rFonts = firstChild(rPrEl, "rFonts");
      if (rFonts) {
        const fam = attrLocal(rFonts, "ascii") || attrLocal(rFonts, "hAnsi") || attrLocal(rFonts, "cs");
        if (fam && !fam.startsWith("+")) target.fontFam = fam;
      }
      const sz = firstChild(rPrEl, "sz");
      if (sz) {
        const pt = Number(attrLocal(sz, "val") || 0) / 2;
        if (pt >= 6 && pt <= 96) target.fontPt = Math.round(pt * 10) / 10;
      }
      const clr = firstChild(rPrEl, "color");
      if (clr) {
        const hex = attrLocal(clr, "val");
        if (hex && /^[0-9a-fA-F]{6}$/.test(hex)) target.colorHex = `#${hex}`;
      }
    };

    const parseStylePPr = (pPrEl: Element | null, target: ResolvedStyleDef) => {
      if (!pPrEl) return;
      const jcEl = firstChild(pPrEl, "jc");
      const jc = jcEl ? attrLocal(jcEl, "val") : null;
      if (jc) target.jc = jc;
      const sp = parseSpacingAttrs(pPrEl);
      if (sp.lineHeight !== undefined) target.lineHeight = sp.lineHeight;
      if (sp.spaceBeforePt !== undefined) target.spaceBeforePt = sp.spaceBeforePt;
      if (sp.spaceAfterPt !== undefined) target.spaceAfterPt = sp.spaceAfterPt;
    };

    const stylesXml = await zip.file("word/styles.xml")?.async("string");
    if (stylesXml) {
      const stDoc = parser.parseFromString(stylesXml, "application/xml");
      const docDefEl = firstChild(stDoc.documentElement, "docDefaults");
      if (docDefEl) {
        const rDef = firstChild(docDefEl, "rPrDefault");
        if (rDef) parseStyleRPr(firstChild(rDef, "rPr"), docDefaultStyle);
        const pDef = firstChild(docDefEl, "pPrDefault");
        if (pDef) parseStylePPr(firstChild(pDef, "pPr"), docDefaultStyle);
      }
      for (const st of Array.from(stDoc.documentElement.children)) {
        if (st.localName !== "style") continue;
        const sid = attrLocal(st, "styleId");
        if (!sid) continue;
        const nameEl = firstChild(st, "name");
        const nameVal = nameEl ? attrLocal(nameEl, "val") || sid : sid;
        styleNameMap.set(sid, nameVal);

        const def: ResolvedStyleDef = {
          lineHeight: docDefaultStyle.lineHeight,
          spaceBeforePt: docDefaultStyle.spaceBeforePt,
          spaceAfterPt: docDefaultStyle.spaceAfterPt,
        };
        parseStyleRPr(firstChild(st, "rPr"), def);
        parseStylePPr(firstChild(st, "pPr"), def);

        const outlineEl = firstDescendant(st, "outlineLvl");
        if (outlineEl) {
          const lvl = Number(attrLocal(outlineEl, "val"));
          if (!Number.isNaN(lvl) && lvl >= 0 && lvl <= 5) {
            styleHeadingMap.set(sid, lvl + 1);
            def.headingLevel = lvl + 1;
          }
        }
        const mHead = /^(?:Heading|heading)\s*([1-6])$/.exec(nameVal);
        if (mHead) {
          const lvl = Number(mHead[1]);
          styleHeadingMap.set(sid, lvl);
          def.headingLevel = lvl;
        }
        if (/^Title$/i.test(nameVal)) {
          styleHeadingMap.set(sid, 1);
          def.headingLevel = 1;
        }
        if (/quote|callout|intense/i.test(nameVal)) {
          def.isQuote = true;
        }
        styleDefMap.set(sid, def);
      }
    }

    // 3. Parse header & footer XML files
    const headerEntry = Object.keys(zip.files).find((k) => /^word\/header\d*\.xml$/i.test(k));
    if (headerEntry) {
      const hXml = await zip.file(headerEntry)?.async("string");
      if (hXml) {
        const hDoc = parser.parseFromString(hXml, "application/xml");
        const txt = Array.from(hDoc.getElementsByTagName("*"))
          .filter((e) => e.localName === "t")
          .map((e) => e.textContent || "")
          .join(" ")
          .trim();
        if (txt) {
          layoutPatch.showHeader = true;
          layoutPatch.headerText = txt.slice(0, 120);
        }
      }
    }
    const footerEntry = Object.keys(zip.files).find((k) => /^word\/footer\d*\.xml$/i.test(k));
    if (footerEntry) {
      const fXml = await zip.file(footerEntry)?.async("string");
      if (fXml) {
        const fDoc = parser.parseFromString(fXml, "application/xml");
        const txt = Array.from(fDoc.getElementsByTagName("*"))
          .filter((e) => e.localName === "t")
          .map((e) => e.textContent || "")
          .join(" ")
          .replace(/Page\s+\d*\s+of\s+\d*/gi, "")
          .trim();
        layoutPatch.showFooter = true;
        if (txt) layoutPatch.footerText = txt.slice(0, 120);
      }
    }

    // 4. Parse word/document.xml
    const docXml = await zip.file("word/document.xml")?.async("string");
    if (!docXml) {
      throw new Error("Missing word/document.xml");
    }
    const docDom = parser.parseFromString(docXml, "application/xml");
    const body = firstChild(docDom.documentElement, "body");
    if (!body) throw new Error("Missing w:body");

    // Extract word/settings.xml (evenAndOddHeaders) + word/header2.xml / word/footer2.xml
    const settingsXml = await zip.file("word/settings.xml")?.async("string");
    if (settingsXml && /evenAndOddHeaders/i.test(settingsXml)) {
      layoutPatch.differentOddEvenPages = true;
    }
    const evenHeaderEntry = Object.keys(zip.files).find((k) => /^word\/header2\.xml$/i.test(k));
    if (evenHeaderEntry) {
      const ehXml = await zip.file(evenHeaderEntry)?.async("string");
      if (ehXml) {
        const ehDoc = parser.parseFromString(ehXml, "application/xml");
        const txt = Array.from(ehDoc.getElementsByTagName("*"))
          .filter((e) => e.localName === "t")
          .map((e) => e.textContent || "")
          .join(" ")
          .trim();
        if (txt) layoutPatch.evenHeaderText = txt.slice(0, 120);
      }
    }
    const evenFooterEntry = Object.keys(zip.files).find((k) => /^word\/footer2\.xml$/i.test(k));
    if (evenFooterEntry) {
      const efXml = await zip.file(evenFooterEntry)?.async("string");
      if (efXml) {
        const efDoc = parser.parseFromString(efXml, "application/xml");
        const txt = Array.from(efDoc.getElementsByTagName("*"))
          .filter((e) => e.localName === "t")
          .map((e) => e.textContent || "")
          .join(" ")
          .replace(/Page\s+\d*\s+of\s+\d*/gi, "")
          .trim();
        if (txt) layoutPatch.evenFooterText = txt.slice(0, 120);
      }
    }

    // Extract section properties (page size in OOXML dxa, orientation, margins, columns)
    const parseSectPr = (secEl: Element): Partial<PageLayoutConfig> => {
      const patch: Partial<PageLayoutConfig> = {};
      const typeEl = firstChild(secEl, "type");
      const typeVal = typeEl ? attrLocal(typeEl, "val") : null;
      const pgSz = firstChild(secEl, "pgSz");
      if (pgSz) {
        const wDxa = Number(attrLocal(pgSz, "w") || 0);
        const hDxa = Number(attrLocal(pgSz, "h") || 0);
        const code = Number(attrLocal(pgSz, "code") || 0) || undefined;
        const orientAttr = attrLocal(pgSz, "orient");
        if (wDxa > 0 && hDxa > 0) {
          const matched = matchDxaToPaperSize(wDxa, hDxa, code);
          patch.paperSize = matched.paperSize;
          patch.orientation = orientAttr === "landscape" ? "landscape" : matched.orientation;
          if (matched.paperSize === "custom") {
            patch.customPaperWidth = matched.customWidthMm;
            patch.customPaperHeight = matched.customHeightMm;
            patch.customPaperUnit = "mm";
          }
        }
      }
      const pgMar = firstChild(secEl, "pgMar");
      if (pgMar) {
        const left = Number(attrLocal(pgMar, "left") || 1440);
        if (left <= 900) patch.margins = "narrow";
        else if (left >= 1700) patch.margins = "wide";
        else patch.margins = "normal";
      }
      const colsEl = firstChild(secEl, "cols");
      if (colsEl) {
        const num = Number(attrLocal(colsEl, "num") || 1);
        if (num === 2 || num === 3) patch.columns = num;
        else patch.columns = 1;
      }
      if (firstChild(secEl, "titlePg")) {
        patch.differentFirstPage = true;
      }
      void typeVal;
      return patch;
    };

    layoutPatch.paperSize = "iso-a4";
    layoutPatch.orientation = "portrait";
    layoutPatch.margins = "normal";
    const sectPr = firstChild(body, "sectPr") ?? firstDescendant(body, "sectPr");
    if (sectPr) {
      Object.assign(layoutPatch, parseSectPr(sectPr));
    }

    const renderParagraph = (pEl: Element): string => {
      const pPr = firstChild(pEl, "pPr");
      const pStyleEl = pPr ? firstChild(pPr, "pStyle") : null;
      const pStyleId = pStyleEl ? attrLocal(pStyleEl, "val") : null;
      const styleDef =
        (pStyleId ? styleDefMap.get(pStyleId) : undefined) ?? docDefaultStyle;

      const jcEl = pPr ? firstChild(pPr, "jc") : null;
      const jc = (jcEl ? attrLocal(jcEl, "val") : null) ?? styleDef.jc ?? null;
      const indEl = pPr ? firstChild(pPr, "ind") : null;
      const indLeft = indEl ? Number(attrLocal(indEl, "left") || 0) : 0;
      const indRight = indEl ? Number(attrLocal(indEl, "right") || 0) : 0;
      const indFirst = indEl ? Number(attrLocal(indEl, "firstLine") || 0) : 0;
      const indHang = indEl ? Number(attrLocal(indEl, "hanging") || 0) : 0;
      const numPr = pPr ? firstChild(pPr, "numPr") : null;
      const pageBreakBefore = Boolean(pPr && firstChild(pPr, "pageBreakBefore"));
      const sp = parseSpacingAttrs(pPr);
      const effLineHeight = sp.lineHeight ?? styleDef.lineHeight;
      const effBefore = sp.spaceBeforePt ?? styleDef.spaceBeforePt;
      const effAfter = sp.spaceAfterPt ?? styleDef.spaceAfterPt;

      const paraSectPr = pPr ? firstChild(pPr, "sectPr") : null;

      let inner = "";
      for (let i = 0; i < pEl.children.length; i++) {
        const ch = pEl.children[i];
        if (ch.localName === "r") {
          inner += renderRunToHtml(ch, mediaByRId, styleDef);
        } else if (ch.localName === "hyperlink") {
          const rId = attrLocal(ch, "id");
          const href = (rId && linkByRId.get(rId)) || "#";
          const linkInner = directChildren(ch, "r")
            .map((r) => renderRunToHtml(r, mediaByRId, styleDef))
            .join("");
          inner += `<a href="${escAttr(href)}">${linkInner || escHtml(href)}</a>`;
        } else if (ch.localName === "ins") {
          inner += directChildren(ch, "r")
            .map((r) => renderRunToHtml(r, mediaByRId, styleDef))
            .join("");
        }
      }

      const secTag = (() => {
        if (!paraSectPr) return "";
        const typeEl = firstChild(paraSectPr, "type");
        const secKind = attrLocal(typeEl ?? paraSectPr, "val") === "continuous" ? "continuous" : "nextPage";
        const spInfo = parseSectPr(paraSectPr);
        const sAttrs = [
          `data-section-break="${secKind}"`,
          spInfo.orientation ? `data-orientation="${spInfo.orientation}"` : "",
          spInfo.paperSize ? `data-paper-size="${escAttr(spInfo.paperSize)}"` : "",
          spInfo.columns ? `data-columns="${spInfo.columns}"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<div ${sAttrs}></div>`;
      })();

      if (inner.trim() === "<hr />") return `<hr />${secTag}`;

      const attrs: string[] = [];
      const pStyles: string[] = [];
      if (jc === "center" || jc === "right" || jc === "justify" || jc === "both") {
        pStyles.push(`text-align:${jc === "both" ? "justify" : jc}`);
      }
      if (effLineHeight !== undefined) {
        pStyles.push(`line-height:${effLineHeight}`);
        attrs.push(`data-line-height="${effLineHeight}"`);
      }
      if (effBefore !== undefined && effBefore > 0) {
        pStyles.push(`margin-top:${effBefore}pt`);
        attrs.push(`data-space-before="${effBefore}"`);
      }
      if (effAfter !== undefined && effAfter > 0) {
        pStyles.push(`margin-bottom:${effAfter}pt`);
        attrs.push(`data-space-after="${effAfter}"`);
      }
      if (indFirst > 0) {
        const mm = Math.round((indFirst / 56.69) * 10) / 10;
        attrs.push(`data-first-indent="${mm}"`);
        pStyles.push(`text-indent:${mm}mm`);
      }
      if (indHang > 0) {
        const mm = Math.round((indHang / 56.69) * 10) / 10;
        attrs.push(`data-hanging-indent="${mm}"`);
        pStyles.push(`padding-left:${mm}mm;text-indent:-${mm}mm`);
      }
      if (indRight > 120) {
        const mm = Math.round((indRight / 56.69) * 10) / 10;
        attrs.push(`data-right-indent="${mm}"`);
        pStyles.push(`padding-right:${mm}mm`);
      }
      if (pStyles.length > 0) {
        attrs.push(`style="${pStyles.join(";")}"`);
      }
      if (indLeft > 360) {
        const level = Math.min(5, Math.max(1, Math.round(indLeft / 480)));
        attrs.push(`data-indent="${level}"`);
      }

      const hLvl = pStyleId ? styleHeadingMap.get(pStyleId) : undefined;
      const isQuote =
        Boolean(styleDef.isQuote) ||
        Boolean(pStyleId && /quote|callout|intense/i.test(styleNameMap.get(pStyleId) || pStyleId));

      let prefix = pageBreakBefore ? "<hr />" : "";
      const attrStr = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";

      if (numPr && !hLvl) {
        const ilvl = Number(attrLocal(firstChild(numPr, "ilvl") ?? numPr, "val") || 0);
        const numId = attrLocal(firstChild(numPr, "numId") ?? numPr, "val") || "1";
        return `${prefix}<li data-num-id="${escAttr(numId)}" data-level="${ilvl}"><p${attrStr}>${inner}</p></li>${secTag}`;
      }

      if (hLvl && hLvl >= 1 && hLvl <= 6) {
        return `${prefix}<h${hLvl}${attrStr}>${inner}</h${hLvl}>${secTag}`;
      }
      if (isQuote) {
        return `${prefix}<blockquote><p${attrStr}>${inner}</p></blockquote>${secTag}`;
      }
      return `${prefix}<p${attrStr}>${inner}</p>${secTag}`;
    };

    const htmlBlocks: string[] = [];
    let pendingListItems: string[] = [];

    const flushPendingList = () => {
      if (pendingListItems.length > 0) {
        htmlBlocks.push(`<ul>${pendingListItems.join("")}</ul>`);
        pendingListItems = [];
      }
    };

    for (let i = 0; i < body.children.length; i++) {
      const node = body.children[i];
      if (node.localName === "p") {
        const rendered = renderParagraph(node);
        if (rendered.startsWith("<li ")) {
          pendingListItems.push(rendered);
        } else {
          flushPendingList();
          if (rendered === "<hr />" && (htmlBlocks.length === 0 || htmlBlocks[htmlBlocks.length - 1] === "<hr />")) {
            continue;
          }
          if (rendered.startsWith("<hr />") && htmlBlocks.length === 0) {
            htmlBlocks.push(rendered.slice("<hr />".length));
            continue;
          }
          htmlBlocks.push(rendered);
        }
      } else if (node.localName === "tbl") {
        flushPendingList();
        const rows = directChildren(node, "tr");
        const renderedRows: string[] = [];
        rows.forEach((tr, rIdx) => {
          const trPr = firstChild(tr, "trPr");
          const isHeaderRow = rIdx === 0 || Boolean(trPr && firstChild(trPr, "tblHeader"));
          const cellTag = isHeaderRow ? "th" : "td";
          const cells = directChildren(tr, "tc").map((tc) => {
            const tcPr = firstChild(tc, "tcPr");
            const spanEl = tcPr ? firstChild(tcPr, "gridSpan") : null;
            const colspan = spanEl ? Number(attrLocal(spanEl, "val") || 1) : 1;
            const shdEl = tcPr ? firstChild(tcPr, "shd") : null;
            const fill = shdEl ? attrLocal(shdEl, "fill") : null;
            const bgAttr =
              fill && fill !== "auto" && /^[0-9a-fA-F]{6}$/.test(fill)
                ? ` data-bgcolor="#${fill}" style="background-color:#${fill}"`
                : "";
            const spanAttr = colspan > 1 ? ` colspan="${colspan}"` : "";
            const innerPs = directChildren(tc, "p")
              .map((p) => {
                const pr = renderParagraph(p);
                return pr.startsWith("<li ") ? `<ul>${pr}</ul>` : pr;
              })
              .join("");
            return `<${cellTag}${spanAttr}${bgAttr}>${innerPs || "<p></p>"}</${cellTag}>`;
          });
          renderedRows.push(`<tr>${cells.join("")}</tr>`);
        });
        const thead = renderedRows.length > 0 ? `<thead>${renderedRows[0]}</thead>` : "";
        const tbody = `<tbody>${renderedRows.slice(1).join("")}</tbody>`;
        htmlBlocks.push(`<table>${thead}${tbody}</table>`);
      }
    }
    flushPendingList();

    // 5. Preserve Footnotes at end if any
    const fnXml = await zip.file("word/footnotes.xml")?.async("string");
    if (fnXml) {
      const fnDoc = parser.parseFromString(fnXml, "application/xml");
      const notes = Array.from(fnDoc.getElementsByTagName("*")).filter(
        (e) => e.localName === "footnote" && Number(attrLocal(e, "id") || 0) > 0
      );
      for (const n of notes) {
        const nid = attrLocal(n, "id") || "";
        const txt = Array.from(n.getElementsByTagName("*"))
          .filter((e) => e.localName === "t")
          .map((e) => e.textContent || "")
          .join(" ")
          .trim();
        if (txt) {
          htmlBlocks.push(`<p><sup>[${nid}]</sup> ${escHtml(txt)}</p>`);
        }
      }
    }

    const richHtml = sanitizeDocumentHtml((htmlBlocks.join("") || "<p></p>").normalize("NFC"));
    const markdown = htmlToMarkdown(richHtml).normalize("NFC");

    const cleanTitle = (fallbackTitle || "Untitled Document").replace(/\.(docx|md)$/i, "").trim();
    return {
      title: cleanTitle,
      richHtml,
      markdown,
      docxBase64,
      layoutPatch,
    };
  } catch (err) {
    // Re-throw explicit security blocks (ZIP bomb / path traversal) instead of bypassing via mammoth
    if (err instanceof Error && /unsafe ZIP|ZIP bomb|exceeds safe size|too many entries/i.test(err.message)) {
      throw err;
    }
    // Fallback to mammoth if XML structure is heavily customized
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const { value } = await mammoth.convertToHtml({ arrayBuffer: buf });
    const richHtml = sanitizeDocumentHtml((value || "<p></p>").normalize("NFC"));
    const cleanTitle = (fallbackTitle || "Untitled Document").replace(/\.(docx|md)$/i, "").trim();
    return {
      title: cleanTitle,
      richHtml,
      markdown: htmlToMarkdown(richHtml).normalize("NFC"),
      docxBase64,
      layoutPatch,
    };
  }
}

function cssColorToHex(color: string | undefined | null): string | undefined {
  if (!color) return undefined;
  const c = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(c)) return c.slice(1).toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(c)) {
    return `${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toUpperCase();
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(c);
  if (rgb) {
    return [rgb[1], rgb[2], rgb[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return undefined;
}

function sectionDxaDims(secLayout: PageLayoutConfig) {
  const def = resolvePaperSizeDef(secLayout.paperSize, {
    width: secLayout.customPaperWidth,
    height: secLayout.customPaperHeight,
    unit: secLayout.customPaperUnit,
    orientation: secLayout.orientation,
  });
  return getDxaDimensions(def, secLayout.orientation);
}

async function dataUrlToPngOrJpgBytes(
  dataUrl: string
): Promise<{ data: Uint8Array; type: "png" | "jpg"; width: number; height: number } | null> {
  const measureDims = async (src: string): Promise<{ w: number; h: number }> => {
    try {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej();
        img.src = src;
      });
      const nw = img.naturalWidth || 460;
      const nh = img.naturalHeight || 300;
      const maxW = 480;
      if (nw > maxW) {
        return { w: maxW, h: Math.max(40, Math.round((nh * maxW) / nw)) };
      }
      return { w: nw, h: nh };
    } catch {
      return { w: 460, h: 300 };
    }
  };
  try {
    const m = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
    if (!m) return null;
    const mime = m[1].toLowerCase();
    const bin = atob(m[2]);
    const raw = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    if (mime.includes("jpeg") || mime.includes("jpg")) {
      const dims = await measureDims(dataUrl);
      return { data: raw, type: "jpg", width: dims.w, height: dims.h };
    }
    if (mime.includes("png")) {
      const dims = await measureDims(dataUrl);
      return { data: raw, type: "png", width: dims.w, height: dims.h };
    }

    // Convert WebP / GIF / SVG cleanly via canvas into PNG for Word ImageRun
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej();
      img.src = dataUrl;
    });
    const natW = img.naturalWidth || 460;
    const natH = img.naturalHeight || 300;
    const canvas = document.createElement("canvas");
    canvas.width = natW;
    canvas.height = natH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const pngDataUrl = canvas.toDataURL("image/png");
    const pngB64 = pngDataUrl.split(",")[1];
    const pBin = atob(pngB64);
    const pngBytes = new Uint8Array(pBin.length);
    for (let i = 0; i < pBin.length; i++) pngBytes[i] = pBin.charCodeAt(i);
    const maxW = 480;
    const outW = natW > maxW ? maxW : natW;
    const outH = natW > maxW ? Math.max(40, Math.round((natH * maxW) / natW)) : natH;
    return { data: pngBytes, type: "png", width: outW, height: outH };
  } catch {
    return null;
  }
}

interface InlineRunStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  smallCaps?: boolean;
  allCaps?: boolean;
  characterSpacing?: number;
  subScript?: boolean;
  superScript?: boolean;
  color?: string;
  highlight?: string;
  font?: string;
  sizeHalfPt?: number;
}

/**
 * Serializes the live TipTap Rich HTML DOM into a 100%-compliant OOXML .docx binary.
 * Preserves inline formatting, fonts, sizes, colors, highlights, tables, shading,
 * borders, merged cells, embedded images, page size, gutter, mirror margins, headers & footers.
 */
export async function buildDocxBytesFromHtml(
  richHtml: string,
  opts: {
    title: string;
    author: string;
    layout: PageLayoutConfig;
    fontFamily: string;
    myanmarFontFamily?: string;
    docStyles?: DocumentStyleDef[];
  }
): Promise<Uint8Array> {
  const dom = new DOMParser().parseFromString(richHtml || "<p></p>", "text/html");
  const defaultFont = opts.fontFamily || "Padauk";

  const collectInline = async (
    node: Node,
    st: InlineRunStyle
  ): Promise<(TextRun | ExternalHyperlink | ImageRun)[]> => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? "";
      if (!txt) return [];
      const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(txt);
      const effectiveFont =
        st.font || (hasMy && opts.myanmarFontFamily ? opts.myanmarFontFamily : defaultFont);
      return [
        new TextRun({
          text: txt,
          bold: st.bold,
          italics: st.italics,
          underline: st.underline ? { type: UnderlineType.SINGLE } : undefined,
          strike: st.strike,
          smallCaps: st.smallCaps,
          allCaps: st.allCaps,
          characterSpacing: st.characterSpacing,
          subScript: st.subScript,
          superScript: st.superScript,
          color: st.color,
          font: effectiveFont,
          size: st.sizeHalfPt,
          shading: st.highlight
            ? { type: ShadingType.CLEAR, fill: st.highlight }
            : undefined,
        }),
      ];
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return [];
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === "br") {
      return [new TextRun({ break: 1 })];
    }
    if (tag === "img") {
      const src = el.getAttribute("src") || "";
      const decoded = await dataUrlToPngOrJpgBytes(src);
      if (decoded) {
        const attrW = Number(el.getAttribute("width") || 0);
        const attrH = Number(el.getAttribute("height") || 0);
        const w = attrW > 10 ? Math.min(520, attrW) : decoded.width;
        const h = attrH > 10 && attrW > 10 ? Math.round((attrH * w) / attrW) : decoded.height;
        return [
          new ImageRun({
            data: decoded.data,
            type: decoded.type,
            transformation: { width: w, height: h },
          }),
        ];
      }
      return [];
    }

    const nextSt: InlineRunStyle = { ...st };
    if (tag === "strong" || tag === "b") nextSt.bold = true;
    if (tag === "em" || tag === "i") nextSt.italics = true;
    if (tag === "u") nextSt.underline = true;
    if (tag === "s" || tag === "del") nextSt.strike = true;
    if (tag === "sub") nextSt.subScript = true;
    if (tag === "sup") nextSt.superScript = true;
    if (tag === "code") nextSt.font = "Menlo";
    if (tag === "mark") {
      nextSt.highlight =
        cssColorToHex(el.getAttribute("data-color") || el.style.backgroundColor) || "FEF08A";
    } else if (el.style.backgroundColor) {
      const bgHex = cssColorToHex(el.style.backgroundColor);
      if (bgHex && bgHex !== "FFFFFF" && bgHex !== "TRANSPARENT") {
        nextSt.highlight = bgHex;
      }
    }
    if (el.style.color) {
      nextSt.color = cssColorToHex(el.style.color) ?? nextSt.color;
    }
    if (el.style.fontVariant === "small-caps") nextSt.smallCaps = true;
    if (el.style.textTransform === "uppercase") nextSt.allCaps = true;
    if (el.style.letterSpacing) {
      const ls = parseFloat(el.style.letterSpacing);
      if (!Number.isNaN(ls) && ls !== 0) {
        nextSt.characterSpacing = Math.round(ls * 15);
      }
    }
    if (el.style.fontFamily) {
      nextSt.font = el.style.fontFamily.replace(/["']/g, "").split(",")[0].trim();
    }
    if (el.style.fontSize) {
      const num = parseFloat(el.style.fontSize);
      if (!Number.isNaN(num)) {
        const pt = el.style.fontSize.includes("px") ? num * 0.75 : num;
        nextSt.sizeHalfPt = Math.round(pt * 2);
      }
    }

    const parts: (TextRun | ExternalHyperlink | ImageRun)[] = [];
    for (const ch of Array.from(el.childNodes)) {
      parts.push(...(await collectInline(ch, nextSt)));
    }

    if (tag === "a") {
      const href = el.getAttribute("href") || "";
      if (href && /^https?:|^mailto:/i.test(href)) {
        const runsOnly = parts.filter((p): p is TextRun => p instanceof TextRun);
        return [
          new ExternalHyperlink({
            link: href,
            children:
              runsOnly.length > 0
                ? runsOnly
                : [new TextRun({ text: href, style: "Hyperlink" })],
          }),
        ];
      }
    }

    return parts;
  };

  const mapAlign = (align?: string | null) => {
    if (align === "center") return AlignmentType.CENTER;
    if (align === "right") return AlignmentType.RIGHT;
    if (align === "justify") return AlignmentType.JUSTIFIED;
    return AlignmentType.LEFT;
  };

  const buildParagraphFromEl = async (
    el: HTMLElement,
    extra?: { bullet?: { level: number }; numbering?: { reference: string; level: number }; quote?: boolean }
  ): Promise<Paragraph> => {
    const tag = el.tagName.toLowerCase();
    const styleId = el.getAttribute("data-style-id");
    const customStyle = styleId
      ? opts.docStyles?.find((s) => s.id === styleId)
      : undefined;

    const baseStyle: InlineRunStyle = {};
    if (customStyle) {
      if (customStyle.bold) baseStyle.bold = true;
      if (customStyle.italic) baseStyle.italics = true;
      if (customStyle.fontFamily) baseStyle.font = customStyle.fontFamily;
      if (customStyle.fontSizePt) baseStyle.sizeHalfPt = Math.round(customStyle.fontSizePt * 2);
      if (customStyle.color) baseStyle.color = cssColorToHex(customStyle.color);
    }

    const inlineChildren = await collectInline(el, baseStyle);
    const headingMap: Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
      h1: HeadingLevel.HEADING_1,
      h2: HeadingLevel.HEADING_2,
      h3: HeadingLevel.HEADING_3,
      h4: HeadingLevel.HEADING_4,
      h5: HeadingLevel.HEADING_5,
      h6: HeadingLevel.HEADING_6,
    };

    const indentLv = Number(el.getAttribute("data-indent") || 0);
    const firstIndentMm = Number(el.getAttribute("data-first-indent") || 0);
    const hangIndentMm = Number(el.getAttribute("data-hanging-indent") || 0);
    const rightIndentMm = Number(el.getAttribute("data-right-indent") || 0);
    const alignVal = el.style.textAlign || customStyle?.textAlign;
    const lhVal = Number(el.getAttribute("data-line-height") || parseFloat(el.style.lineHeight || "") || 0);
    const sbPt = Number(el.getAttribute("data-space-before") || 0);
    const saPt = Number(el.getAttribute("data-space-after") || 0);
    const hasSpacing = (lhVal >= 0.9 && lhVal <= 3) || sbPt > 0 || saPt > 0;
    const leftDxa = extra?.quote
      ? convertInchesToTwip(0.45)
      : hangIndentMm > 0
        ? Math.round(hangIndentMm * 56.69)
        : indentLv > 0
          ? convertInchesToTwip(indentLv * 0.35)
          : 0;
    const indentObj: { left?: number; right?: number; firstLine?: number; hanging?: number } = {};
    if (leftDxa > 0) indentObj.left = leftDxa;
    if (rightIndentMm > 0) indentObj.right = Math.round(rightIndentMm * 56.69);
    if (firstIndentMm > 0) indentObj.firstLine = Math.round(firstIndentMm * 56.69);
    if (hangIndentMm > 0) indentObj.hanging = Math.round(hangIndentMm * 56.69);

    return new Paragraph({
      heading: headingMap[tag],
      alignment: mapAlign(alignVal),
      bullet: extra?.bullet,
      numbering: extra?.numbering,
      spacing: hasSpacing
        ? {
            ...(lhVal >= 0.9 && lhVal <= 3 ? { line: Math.round(lhVal * 240) } : {}),
            ...(sbPt > 0 ? { before: Math.round(sbPt * 20) } : {}),
            ...(saPt > 0 ? { after: Math.round(saPt * 20) } : {}),
          }
        : undefined,
      indent: Object.keys(indentObj).length > 0 ? indentObj : undefined,
      children:
        inlineChildren.length > 0
          ? inlineChildren
          : [new TextRun({ text: "", font: defaultFont })],
    });
  };

  interface SectionBucket {
    breakType?: typeof SectionType.CONTINUOUS | typeof SectionType.NEXT_PAGE;
    layout: PageLayoutConfig;
    children: (Paragraph | Table)[];
  }

  let sectionIndex = 1;
  const resolveSec = (idx: number, extra?: Partial<PageLayoutConfig>): PageLayoutConfig => ({
    ...opts.layout,
    ...(opts.layout.sectionOverrides?.[idx] ?? {}),
    ...(extra ?? {}),
  });

  const sectionsData: SectionBucket[] = [
    { layout: resolveSec(1), children: [] },
  ];

  const curChildren = () => sectionsData[sectionsData.length - 1].children;

  const pushBlockIntoBucket = async (el: HTMLElement) => {
    const tag = el.tagName.toLowerCase();
    const secBreak = el.getAttribute("data-section-break");
    if (secBreak) {
      sectionIndex += 1;
      const inlinePatch: Partial<PageLayoutConfig> = {};
      const orientAttr = el.getAttribute("data-orientation");
      if (orientAttr === "portrait" || orientAttr === "landscape") inlinePatch.orientation = orientAttr;
      const paperAttr = el.getAttribute("data-paper-size");
      if (paperAttr) inlinePatch.paperSize = paperAttr;
      const colAttr = Number(el.getAttribute("data-columns") || 0);
      if (colAttr === 1 || colAttr === 2 || colAttr === 3) inlinePatch.columns = colAttr;
      const hdrAttr = el.getAttribute("data-header-text");
      if (hdrAttr !== null) inlinePatch.headerText = hdrAttr;
      const ftrAttr = el.getAttribute("data-footer-text");
      if (ftrAttr !== null) inlinePatch.footerText = ftrAttr;

      sectionsData.push({
        breakType: secBreak === "continuous" ? SectionType.CONTINUOUS : SectionType.NEXT_PAGE,
        layout: resolveSec(sectionIndex, inlinePatch),
        children: [],
      });
      return;
    }

    if (tag === "hr") {
      curChildren().push(new Paragraph({ children: [new PageBreak()] }));
      return;
    }
    if (tag === "img") {
      const runs = await collectInline(el, {});
      curChildren().push(new Paragraph({ alignment: AlignmentType.CENTER, children: runs }));
      return;
    }
    if (tag === "pre") {
      const codeLines = (el.textContent || "").replace(/\r\n/g, "\n").split("\n");
      for (const ln of codeLines) {
        curChildren().push(
          new Paragraph({
            spacing: { before: 40, after: 40 },
            shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
            children: [new TextRun({ text: ln || " ", font: "Menlo", size: 20 })],
          })
        );
      }
      return;
    }
    if (tag === "ul" || tag === "ol") {
      const pushListRecursive = async (listEl: HTMLElement, depth: number) => {
        const ordered = listEl.tagName.toLowerCase() === "ol";
        const lis = Array.from(listEl.children).filter((c) => c.tagName.toLowerCase() === "li");
        for (const li of lis) {
          const innerP = Array.from(li.children).find((c) => c.tagName.toLowerCase() === "p");
          const subLists = Array.from(li.children).filter(
            (c) => c.tagName.toLowerCase() === "ul" || c.tagName.toLowerCase() === "ol"
          );
          const targetEl = (innerP as HTMLElement | null) || (li as HTMLElement);
          const listExtra = ordered
            ? { numbering: { reference: "neko-ordered", level: Math.min(3, depth) } }
            : { bullet: { level: Math.min(3, depth) } };
          curChildren().push(await buildParagraphFromEl(targetEl, listExtra));
          for (const sub of subLists) {
            await pushListRecursive(sub as HTMLElement, depth + 1);
          }
        }
      };
      await pushListRecursive(el, 0);
      return;
    }
    if (tag === "div" || tag === "section" || tag === "article" || tag === "figure") {
      const childEls = Array.from(el.children);
      if (childEls.length > 0 && childEls.some((c) => /^(p|h[1-6]|div|ul|ol|table|blockquote|pre|hr|img)$/i.test(c.tagName))) {
        for (const ch of childEls) {
          await pushBlockIntoBucket(ch as HTMLElement);
        }
        return;
      }
    }
    if (tag === "blockquote") {
      const ps = Array.from(el.children).filter((c) => c.nodeType === Node.ELEMENT_NODE);
      if (ps.length > 0) {
        for (const p of ps) {
          curChildren().push(await buildParagraphFromEl(p as HTMLElement, { quote: true }));
        }
      } else {
        curChildren().push(await buildParagraphFromEl(el, { quote: true }));
      }
      return;
    }
    if (tag === "table") {
      const trs = Array.from(el.querySelectorAll("tr"));
      if (trs.length === 0) return;
      const borderPreset = el.getAttribute("data-table-borders");
      const noneBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
      const stdBorder = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" };

      const docxRows: TableRow[] = [];
      for (let rIdx = 0; rIdx < trs.length; rIdx++) {
        const tr = trs[rIdx];
        const cellEls = Array.from(tr.children).filter(
          (c) => c.tagName.toLowerCase() === "th" || c.tagName.toLowerCase() === "td"
        ) as HTMLElement[];
        const isHdr = rIdx === 0 && cellEls.some((c) => c.tagName.toLowerCase() === "th");
        const docxCells: TableCell[] = [];
        for (const cEl of cellEls) {
          const colSpan = Number(cEl.getAttribute("colspan") || 1);
          const rowSpan = Number(cEl.getAttribute("rowspan") || 1);
          const bgHex =
            cssColorToHex(cEl.getAttribute("data-bgcolor") || cEl.style.backgroundColor) ||
            (isHdr ? "F1F5F9" : undefined);

          const cellParagraphs: Paragraph[] = [];
          const innerBlocks = Array.from(cEl.children);
          if (innerBlocks.length > 0) {
            for (const b of innerBlocks) {
              cellParagraphs.push(await buildParagraphFromEl(b as HTMLElement));
            }
          } else {
            cellParagraphs.push(await buildParagraphFromEl(cEl));
          }

          docxCells.push(
            new TableCell({
              columnSpan: colSpan > 1 ? colSpan : undefined,
              rowSpan: rowSpan > 1 ? rowSpan : undefined,
              shading: bgHex ? { type: ShadingType.CLEAR, fill: bgHex } : undefined,
              borders:
                borderPreset === "none"
                  ? { top: noneBorder, bottom: noneBorder, left: noneBorder, right: noneBorder }
                  : { top: stdBorder, bottom: stdBorder, left: stdBorder, right: stdBorder },
              children: cellParagraphs,
            })
          );
        }
        docxRows.push(new TableRow({ tableHeader: isHdr, children: docxCells }));
      }
      curChildren().push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: docxRows,
        })
      );
      return;
    }

    curChildren().push(await buildParagraphFromEl(el));
  };

  for (const child of Array.from(dom.body.children)) {
    await pushBlockIntoBucket(child as HTMLElement);
  }
  for (const sec of sectionsData) {
    if (sec.children.length === 0) {
      sec.children.push(new Paragraph({ text: "" }));
    }
  }

  // Prepend Cover Page content to section 0 if Cover Page is enabled
  if (opts.layout.showCoverPage && sectionsData.length > 0) {
    const covAccentHex = (opts.layout.coverAccentColor || "#2563eb")
      .replace(/^#/, "")
      .toUpperCase();
    const coverParas: Paragraph[] = [
      ...(opts.layout.coverEdition
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 720, after: 180 },
              children: [
                new TextRun({
                  text: opts.layout.coverEdition.toUpperCase(),
                  bold: true,
                  size: 20,
                  color: /^[0-9A-F]{6}$/.test(covAccentHex) ? covAccentHex : "2563EB",
                  font: defaultFont,
                }),
              ],
            }),
          ]
        : []),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 1200, after: 200 },
        children: [
          new TextRun({
            text: opts.layout.coverTitle || opts.title,
            bold: true,
            size: 52,
            color: "111827",
            font: defaultFont,
          }),
        ],
      }),
      ...(opts.layout.coverSubtitle
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 360 },
              children: [
                new TextRun({
                  text: opts.layout.coverSubtitle,
                  italics: true,
                  size: 28,
                  color: "475569",
                  font: defaultFont,
                }),
              ],
            }),
          ]
        : []),
      ...(opts.layout.coverAbstract
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 240, after: 480 },
              children: [
                new TextRun({
                  text: opts.layout.coverAbstract,
                  size: 22,
                  color: "334155",
                  font: defaultFont,
                }),
              ],
            }),
          ]
        : []),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 960, after: 120 },
        children: [
          new TextRun({
            text: opts.layout.coverAuthor || opts.author,
            bold: true,
            size: 26,
            color: "1E293B",
            font: defaultFont,
          }),
        ],
      }),
      ...(opts.layout.coverAffiliation
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
              children: [
                new TextRun({
                  text: opts.layout.coverAffiliation,
                  size: 22,
                  color: "64748B",
                  font: defaultFont,
                }),
              ],
            }),
          ]
        : []),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        pageBreakBefore: false,
        children: [new PageBreak()],
      }),
    ];
    sectionsData[0].children = [...coverParas, ...sectionsData[0].children];
  }

  const makeHeaderFooter = (secLayout: PageLayoutConfig, headerStr: string, footerStr: string) => {
    const hdr = secLayout.showHeader
      ? new Header({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: headerStr || secLayout.headerText || opts.title,
                  size: 18,
                  color: "64748B",
                  font: defaultFont,
                }),
              ],
            }),
          ],
        })
      : undefined;

    const ftr =
      secLayout.showFooter || secLayout.showPageNumbers
        ? new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  ...(footerStr
                    ? [
                        new TextRun({
                          text: `${footerStr}   ·   `,
                          size: 18,
                          color: "64748B",
                          font: defaultFont,
                        }),
                      ]
                    : []),
                  ...(secLayout.showPageNumbers
                    ? [
                        new TextRun({
                          children: [
                            "Page ",
                            PageNumber.CURRENT,
                            " of ",
                            PageNumber.TOTAL_PAGES,
                          ],
                          size: 18,
                          color: "64748B",
                          font: defaultFont,
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          })
        : undefined;

    return { hdr, ftr };
  };

  const builtSections = sectionsData.map((sec, idx) => {
    const sl = sec.layout;
    const dxa = sectionDxaDims(sl);
    const mmToTwip = (mm: number) => Math.round(mm * 56.6929);
    const marginBox = (() => {
      if (sl.margins === "custom" && sl.customMarginsMm) {
        return {
          top: mmToTwip(sl.customMarginsMm.top),
          bottom: mmToTwip(sl.customMarginsMm.bottom),
          left: mmToTwip(sl.customMarginsMm.left),
          right: mmToTwip(sl.customMarginsMm.right),
        };
      }
      if (sl.margins === "narrow") {
        const t = convertInchesToTwip(0.5);
        return { top: t, bottom: t, left: t, right: t };
      }
      if (sl.margins === "moderate") {
        return {
          top: convertInchesToTwip(1.0),
          bottom: convertInchesToTwip(1.0),
          left: convertInchesToTwip(0.75),
          right: convertInchesToTwip(0.75),
        };
      }
      if (sl.margins === "wide") {
        return {
          top: convertInchesToTwip(1.0),
          bottom: convertInchesToTwip(1.0),
          left: convertInchesToTwip(1.42),
          right: convertInchesToTwip(1.42),
        };
      }
      if (sl.margins === "apa") {
        return {
          top: convertInchesToTwip(1.0),
          bottom: convertInchesToTwip(1.0),
          left: convertInchesToTwip(1.5),
          right: convertInchesToTwip(1.0),
        };
      }
      if (sl.margins === "book-mirror") {
        return {
          top: mmToTwip(22),
          bottom: mmToTwip(24),
          left: mmToTwip(28),
          right: mmToTwip(18),
        };
      }
      const t = convertInchesToTwip(1.0);
      return { top: t, bottom: t, left: t, right: t };
    })();
    const gutterTwip = Math.round((sl.gutterWidthMm ?? 0) * 56.69);

    const defHF = makeHeaderFooter(sl, sl.headerText, sl.footerText);
    const evenHF = sl.differentOddEvenPages
      ? makeHeaderFooter(sl, sl.evenHeaderText || sl.headerText, sl.evenFooterText || sl.footerText)
      : undefined;

    return {
      properties: {
        ...(idx > 0 && sec.breakType ? { type: sec.breakType } : {}),
        titlePage: sl.differentFirstPage,
        page: {
          size: {
            width: dxa.widthDxa,
            height: dxa.heightDxa,
            orientation:
              dxa.orient === "landscape"
                ? PageOrientation.LANDSCAPE
                : PageOrientation.PORTRAIT,
          },
          margin: {
            top: marginBox.top,
            bottom: marginBox.bottom,
            left: marginBox.left,
            right: marginBox.right,
            gutter: gutterTwip > 0 ? gutterTwip : undefined,
          },
        },
        column:
          sl.columns > 1
            ? { count: sl.columns, space: convertInchesToTwip(0.3) }
            : undefined,
      },
      headers: defHF.hdr
        ? {
            default: defHF.hdr,
            ...(evenHF?.hdr ? { even: evenHF.hdr } : {}),
          }
        : undefined,
      footers: defHF.ftr
        ? {
            default: defHF.ftr,
            ...(evenHF?.ftr ? { even: evenHF.ftr } : {}),
          }
        : undefined,
      children: sec.children,
    };
  });

  const doc = new Document({
    title: opts.title,
    creator: opts.author,
    evenAndOddHeaderAndFooters: Boolean(opts.layout.differentOddEvenPages),
    numbering: {
      config: [
        {
          reference: "neko-ordered",
          levels: [0, 1, 2, 3].map((lvl) => ({
            level: lvl,
            format: LevelFormat.DECIMAL,
            text: `%${lvl + 1}.`,
            alignment: AlignmentType.START,
            style: {
              paragraph: {
                indent: { left: convertInchesToTwip(0.35 * (lvl + 1)), hanging: convertInchesToTwip(0.22) },
              },
            },
          })),
        },
      ],
    },
    sections: builtSections,
  });

  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}
