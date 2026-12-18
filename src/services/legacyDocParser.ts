import { htmlToMarkdown, markdownToHtml } from "./markdown";
import { safeLoadZipArchive } from "./securityGuard";

export interface ParsedLegacyDocument {
  title: string;
  richHtml: string;
  markdown: string;
  detectedKind: "ole-doc" | "rtf" | "html-doc" | "xml-doc" | "odt" | "text";
}

const WINDOWS_1252_HIGH: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026,
  0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160,
  0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019,
  0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014,
  0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153,
  0x9e: 0x017e, 0x9f: 0x0178,
};

function decodeCp1252Byte(b: number): string {
  if (b < 0x80 || b >= 0xa0) return String.fromCharCode(b);
  return String.fromCharCode(WINDOWS_1252_HIGH[b] ?? b);
}

function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* =========================================================================
   1. PURE-TS OLE2 / CFBF (.doc Word 97-2003) READER
   ========================================================================= */

const ENDOFCHAIN = 0xfffffffe;
const FREESECT = 0xffffffff;

function readU16(view: DataView, off: number): number {
  return off + 2 <= view.byteLength ? view.getUint16(off, true) : 0;
}

function readU32(view: DataView, off: number): number {
  return off + 4 <= view.byteLength ? view.getUint32(off, true) : 0;
}

function parseCfbfStreams(bytes: Uint8Array): Map<string, Uint8Array> {
  const streams = new Map<string, Uint8Array>();
  if (bytes.length < 512) return streams;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Verify magic D0 CF 11 E0 A1 B1 1A E1
  if (
    bytes[0] !== 0xd0 ||
    bytes[1] !== 0xcf ||
    bytes[2] !== 0x11 ||
    bytes[3] !== 0xe0
  ) {
    return streams;
  }

  const sectorShift = readU16(view, 0x1e) || 9;
  const sectorSize = 1 << sectorShift;
  const miniSectorShift = readU16(view, 0x20) || 6;
  const miniSectorSize = 1 << miniSectorShift;
  const numFatSectors = readU32(view, 0x2c);
  const firstDirSector = readU32(view, 0x30);
  const miniStreamCutoff = readU32(view, 0x38) || 4096;
  const firstMiniFatSector = readU32(view, 0x3c);
  const numMiniFatSectors = readU32(view, 0x40);
  const firstDifatSector = readU32(view, 0x44);
  const numDifatSectors = readU32(view, 0x48);

  const sectorOffset = (sec: number) => 512 + sec * sectorSize;
  const readSectorSlice = (sec: number): Uint8Array => {
    const start = sectorOffset(sec);
    if (start < 0 || start >= bytes.length) return new Uint8Array(0);
    return bytes.subarray(start, Math.min(bytes.length, start + sectorSize));
  };

  // Collect FAT sector indices (109 in header + DIFAT chain)
  const fatSectorList: number[] = [];
  for (let i = 0; i < 109; i++) {
    const sec = readU32(view, 0x4c + i * 4);
    if (sec !== FREESECT && sec !== ENDOFCHAIN) fatSectorList.push(sec);
  }
  let difatSec = firstDifatSector;
  let difatGuard = 0;
  while (
    difatSec !== FREESECT &&
    difatSec !== ENDOFCHAIN &&
    difatGuard++ < Math.max(1, numDifatSectors + 2)
  ) {
    const off = sectorOffset(difatSec);
    if (off + sectorSize > bytes.length) break;
    const entries = sectorSize / 4 - 1;
    for (let i = 0; i < entries; i++) {
      const s = readU32(view, off + i * 4);
      if (s !== FREESECT && s !== ENDOFCHAIN) fatSectorList.push(s);
    }
    difatSec = readU32(view, off + entries * 4);
  }

  // Build FAT array
  const fat: number[] = [];
  for (const fatSec of fatSectorList.slice(0, Math.max(numFatSectors, fatSectorList.length))) {
    const slice = readSectorSlice(fatSec);
    const dv = new DataView(slice.buffer, slice.byteOffset, slice.byteLength);
    for (let i = 0; i + 4 <= slice.length; i += 4) {
      fat.push(dv.getUint32(i, true));
    }
  }

  const readChain = (startSec: number, expectedLen?: number): Uint8Array => {
    const chunks: Uint8Array[] = [];
    const seen = new Set<number>();
    let cur = startSec;
    let total = 0;
    while (cur !== ENDOFCHAIN && cur !== FREESECT && cur < fat.length && !seen.has(cur)) {
      seen.add(cur);
      const sl = readSectorSlice(cur);
      chunks.push(sl);
      total += sl.length;
      if (expectedLen && total >= expectedLen) break;
      cur = fat[cur];
    }
    const out = new Uint8Array(expectedLen ? Math.min(total, expectedLen) : total);
    let pos = 0;
    for (const c of chunks) {
      const take = Math.min(c.length, out.length - pos);
      if (take <= 0) break;
      out.set(c.subarray(0, take), pos);
      pos += take;
    }
    return out;
  };

  // Directory entries
  const dirBytes = readChain(firstDirSector);
  const dirView = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
  interface DirEntry {
    name: string;
    type: number;
    startSec: number;
    size: number;
  }
  const entries: DirEntry[] = [];
  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameLen = readU16(dirView, off + 0x40);
    const objType = dirBytes[off + 0x42];
    if (objType === 0 || nameLen < 2) continue;
    const charBytes = Math.min(64, Math.max(0, nameLen - 2));
    let name = "";
    for (let j = 0; j < charBytes; j += 2) {
      const ch = readU16(dirView, off + j);
      if (ch === 0) break;
      name += String.fromCharCode(ch);
    }
    const startSec = readU32(dirView, off + 0x74);
    const size = readU32(dirView, off + 0x78);
    entries.push({ name, type: objType, startSec, size });
  }

  // MiniFAT + Root mini-stream if present
  const rootEntry = entries.find((e) => e.type === 5);
  const miniStream =
    rootEntry && rootEntry.startSec !== ENDOFCHAIN && rootEntry.startSec !== FREESECT
      ? readChain(rootEntry.startSec, rootEntry.size)
      : new Uint8Array(0);

  const miniFat: number[] = [];
  if (
    firstMiniFatSector !== ENDOFCHAIN &&
    firstMiniFatSector !== FREESECT &&
    numMiniFatSectors > 0
  ) {
    const mfBytes = readChain(firstMiniFatSector);
    const mfDv = new DataView(mfBytes.buffer, mfBytes.byteOffset, mfBytes.byteLength);
    for (let i = 0; i + 4 <= mfBytes.length; i += 4) {
      miniFat.push(mfDv.getUint32(i, true));
    }
  }

  const readMiniChain = (startSec: number, size: number): Uint8Array => {
    const out = new Uint8Array(size);
    let pos = 0;
    let cur = startSec;
    const seen = new Set<number>();
    while (
      cur !== ENDOFCHAIN &&
      cur !== FREESECT &&
      cur < miniFat.length &&
      pos < size &&
      !seen.has(cur)
    ) {
      seen.add(cur);
      const start = cur * miniSectorSize;
      const take = Math.min(miniSectorSize, size - pos, Math.max(0, miniStream.length - start));
      if (take > 0) {
        out.set(miniStream.subarray(start, start + take), pos);
        pos += take;
      }
      cur = miniFat[cur];
    }
    return out;
  };

  for (const e of entries) {
    if (e.type !== 2 || e.size === 0) continue;
    const data =
      e.size < miniStreamCutoff && miniStream.length > 0 && miniFat.length > 0
        ? readMiniChain(e.startSec, e.size)
        : readChain(e.startSec, e.size);
    streams.set(e.name, data);
  }

  return streams;
}

function extractWordDocumentTextViaPieceTable(
  wordDoc: Uint8Array,
  tableStream: Uint8Array | undefined
): string {
  if (wordDoc.length < 0x1a0 || !tableStream || tableStream.length < 16) return "";
  const wv = new DataView(wordDoc.buffer, wordDoc.byteOffset, wordDoc.byteLength);
  const ident = readU16(wv, 0);
  if (ident !== 0xa5ec && ident !== 0xa5dc) return "";

  const ccpText = readU32(wv, 0x4c);
  // fcClx offset in FibRgFcLcb97: offset 0x01A2, size 4; lcbClx at 0x01A6
  const fcClx = readU32(wv, 0x01a2);
  const lcbClx = readU32(wv, 0x01a6);
  if (!lcbClx || fcClx + lcbClx > tableStream.length) return "";

  const clx = tableStream.subarray(fcClx, fcClx + lcbClx);
  let pos = 0;
  // Skip Prc blocks (clxt == 0x01)
  while (pos < clx.length && clx[pos] === 0x01) {
    if (pos + 3 > clx.length) return "";
    const cbGrpprl = clx[pos + 1] | (clx[pos + 2] << 8);
    pos += 3 + cbGrpprl;
  }
  if (pos + 5 > clx.length || clx[pos] !== 0x02) return "";
  const plcPcdSize =
    clx[pos + 1] | (clx[pos + 2] << 8) | (clx[pos + 3] << 16) | (clx[pos + 4] << 24);
  pos += 5;
  if (pos + plcPcdSize > clx.length || plcPcdSize < 12) return "";

  const n = Math.floor((plcPcdSize - 4) / 12);
  const plcView = new DataView(clx.buffer, clx.byteOffset + pos, plcPcdSize);
  const cps: number[] = [];
  for (let i = 0; i <= n; i++) {
    cps.push(plcView.getUint32(i * 4, true));
  }

  let rawText = "";
  const pcdBase = (n + 1) * 4;
  for (let i = 0; i < n; i++) {
    const cpStart = cps[i];
    const cpEnd = cps[i + 1];
    if (cpStart >= ccpText) break;
    const cappedEnd = Math.min(cpEnd, ccpText);
    const charLen = cappedEnd - cpStart;
    if (charLen <= 0) continue;

    // Each PCD is 8 bytes; fc is at +2 (uint32)
    const rawFc = plcView.getUint32(pcdBase + i * 8 + 2, true);
    const isCompressed = (rawFc & 0x40000000) !== 0;
    if (isCompressed) {
      const byteOff = (rawFc & ~0x40000000) >>> 1;
      const maxEnd = Math.min(wordDoc.length, byteOff + charLen);
      for (let b = byteOff; b < maxEnd; b++) {
        rawText += decodeCp1252Byte(wordDoc[b]);
      }
    } else {
      const byteOff = rawFc;
      const maxEnd = Math.min(wordDoc.length - 1, byteOff + charLen * 2);
      for (let b = byteOff; b + 1 < maxEnd; b += 2) {
        rawText += String.fromCharCode(wordDoc[b] | (wordDoc[b + 1] << 8));
      }
    }
  }
  return rawText;
}

function fallbackScanCleanRuns(bytes: Uint8Array): string {
  // Scan UTF-16LE runs & ASCII printable runs when FIB/clx table is corrupt/missing
  const parts: string[] = [];
  let utf16Run = "";
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = bytes[i] | (bytes[i + 1] << 8);
    const isMyanmar = code >= 0x1000 && code <= 0x109f;
    const isAsciiPrint = (code >= 0x20 && code <= 0x7e) || code === 0x0d || code === 0x0a || code === 0x09;
    const isCommonPunct = code >= 0x2000 && code <= 0x206f;
    if (isMyanmar || isAsciiPrint || isCommonPunct) {
      utf16Run += code === 0x0d ? "\n" : String.fromCharCode(code);
    } else {
      if (utf16Run.trim().length >= 8) parts.push(utf16Run.trim());
      utf16Run = "";
    }
  }
  if (utf16Run.trim().length >= 8) parts.push(utf16Run.trim());
  if (parts.join("\n").length > 30) return parts.join("\n");

  const asciiRuns = new TextDecoder("latin1")
    .decode(bytes)
    .match(/[A-Za-z0-9 ,.;:!?'"()\-/\n\r]{12,}/g);
  return asciiRuns ? asciiRuns.join("\n") : "";
}

function wordInternalTextToHtmlAndMd(rawText: string): { richHtml: string; markdown: string } {
  const cleaned = rawText
    .replace(/\u0013[^\u0014\u0015]*(?:\u0014([^\u0015]*))?\u0015/g, "$1") // Strip Word field codes keeping display text
    .replace(/[\u0001\u0002\u0008\u000c\u000e-\u001f]/g, "")
    .replace(/\u000b/g, "\n");

  const lines = cleaned.split(/\r\n|\r|\n/);
  const blocks: string[] = [];
  const tableBuffer: string[][] = [];

  const flushTable = () => {
    if (tableBuffer.length === 0) return;
    const rowsHtml = tableBuffer
      .map(
        (cells, rIdx) =>
          `<tr>${cells
            .map((c) => (rIdx === 0 ? `<th>${escapeHtmlText(c)}</th>` : `<td>${escapeHtmlText(c)}</td>`))
            .join("")}</tr>`
      )
      .join("");
    blocks.push(`<table><tbody>${rowsHtml}</tbody></table>`);
    tableBuffer.length = 0;
  };

  for (const line of lines) {
    if (line.includes("\u0007")) {
      const cells = line.split("\u0007").map((c) => c.trim());
      while (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
      if (cells.length > 0) tableBuffer.push(cells);
      continue;
    }
    flushTable();
    const trimmed = line.trim();
    if (trimmed) {
      blocks.push(`<p>${escapeHtmlText(trimmed)}</p>`);
    }
  }
  flushTable();

  const richHtml = blocks.length > 0 ? blocks.join("\n") : "<p></p>";
  const markdown = htmlToMarkdown(richHtml).normalize("NFC");
  return { richHtml, markdown };
}

function parseOleDocBinary(bytes: Uint8Array, fallbackTitle: string): ParsedLegacyDocument {
  const streams = parseCfbfStreams(bytes);
  const wordDoc = streams.get("WordDocument");
  let rawText = "";
  if (wordDoc && wordDoc.length >= 0x100) {
    const flags = wordDoc[0x0a] | (wordDoc[0x0b] << 8);
    const tableName = (flags & 0x0200) !== 0 ? "1Table" : "0Table";
    rawText = extractWordDocumentTextViaPieceTable(wordDoc, streams.get(tableName));
  }
  if (!rawText.trim()) {
    rawText = wordDoc ? fallbackScanCleanRuns(wordDoc) : fallbackScanCleanRuns(bytes);
  }
  const { richHtml, markdown } = wordInternalTextToHtmlAndMd(rawText);
  return {
    title: fallbackTitle,
    richHtml,
    markdown,
    detectedKind: "ole-doc",
  };
}

/* =========================================================================
   2. PURE-TS RTF PARSER (supports \uN Unicode for Myanmar + basic formatting)
   ========================================================================= */

interface RtfState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  uc: number;
  skip: boolean;
}

const RTF_SKIP_DESTINATIONS = new Set([
  "fonttbl",
  "colortbl",
  "stylesheet",
  "info",
  "pict",
  "object",
  "header",
  "footer",
  "headerl",
  "headerr",
  "headerf",
  "footerl",
  "footerr",
  "footerf",
  "footnote",
  "fldinst",
  "latentstyles",
  "datastore",
  "themedata",
  "colorschememapping",
  "xmlnstbl",
]);

export function parseRtfToRichDoc(rtfText: string, fallbackTitle: string): ParsedLegacyDocument {
  const stack: RtfState[] = [];
  let state: RtfState = { bold: false, italic: false, underline: false, uc: 1, skip: false };
  const paragraphs: string[] = [];
  let curHtml = "";
  let skipChars = 0;

  const pushText = (txt: string) => {
    if (!txt || state.skip) return;
    let wrapped = escapeHtmlText(txt);
    if (state.bold) wrapped = `<strong>${wrapped}</strong>`;
    if (state.italic) wrapped = `<em>${wrapped}</em>`;
    if (state.underline) wrapped = `<u>${wrapped}</u>`;
    curHtml += wrapped;
  };

  const flushParagraph = () => {
    const cleaned = curHtml.trim();
    if (cleaned) paragraphs.push(`<p>${cleaned}</p>`);
    curHtml = "";
  };

  let i = 0;
  const len = rtfText.length;
  while (i < len) {
    const ch = rtfText[i];
    if (ch === "{") {
      stack.push({ ...state });
      skipChars = 0;
      i++;
      continue;
    }
    if (ch === "}") {
      state = stack.pop() || state;
      skipChars = 0;
      i++;
      continue;
    }
    if (ch === "\\") {
      i++;
      if (i >= len) break;
      const next = rtfText[i];
      if (next === "\\" || next === "{" || next === "}") {
        if (skipChars > 0) skipChars--;
        else pushText(next);
        i++;
        continue;
      }
      if (next === "*") {
        state.skip = true;
        i++;
        continue;
      }
      if (next === "'") {
        const hex = rtfText.slice(i + 1, i + 3);
        i += 3;
        if (skipChars > 0) {
          skipChars--;
        } else if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          pushText(decodeCp1252Byte(parseInt(hex, 16)));
        }
        continue;
      }
      if (next === "~") {
        pushText("\u00a0");
        i++;
        continue;
      }
      if (next === "-" || next === "_") {
        pushText(next === "_" ? "-" : "");
        i++;
        continue;
      }
      if (next === "\n" || next === "\r") {
        flushParagraph();
        i++;
        continue;
      }
      // Control word
      const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtfText.slice(i));
      if (m) {
        const word = m[1];
        const param = m[2] !== undefined ? parseInt(m[2], 10) : null;
        i += m[0].length;
        if (RTF_SKIP_DESTINATIONS.has(word)) {
          state.skip = true;
        } else if (word === "uc" && param !== null) {
          state.uc = Math.max(0, param);
        } else if (word === "u" && param !== null) {
          const code = param < 0 ? 65536 + param : param;
          pushText(String.fromCharCode(code));
          skipChars = state.uc;
        } else if (word === "par" || word === "line") {
          if (!state.skip) flushParagraph();
        } else if (word === "tab") {
          pushText("    ");
        } else if (word === "emdash") {
          pushText("—");
        } else if (word === "endash") {
          pushText("–");
        } else if (word === "lquote") {
          pushText("‘");
        } else if (word === "rquote") {
          pushText("’");
        } else if (word === "ldblquote") {
          pushText("“");
        } else if (word === "rdblquote") {
          pushText("”");
        } else if (word === "b") {
          state.bold = param !== 0;
        } else if (word === "i") {
          state.italic = param !== 0;
        } else if (word === "ul") {
          state.underline = param !== 0;
        } else if (word === "ulnone") {
          state.underline = false;
        } else if (word === "plain") {
          state.bold = false;
          state.italic = false;
          state.underline = false;
        }
        continue;
      }
      i++;
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      i++;
      continue;
    }

    if (skipChars > 0) {
      skipChars--;
    } else {
      pushText(ch);
    }
    i++;
  }
  flushParagraph();

  const richHtml = (paragraphs.length > 0 ? paragraphs.join("\n") : "<p></p>").normalize("NFC");
  const markdown = htmlToMarkdown(richHtml).normalize("NFC");
  return {
    title: fallbackTitle,
    richHtml,
    markdown,
    detectedKind: "rtf",
  };
}

/* =========================================================================
   3. ODT / OTT PARSER (ZIP -> content.xml)
   ========================================================================= */

export async function parseOdtBytesToRichDoc(
  bytes: Uint8Array,
  fallbackTitle: string
): Promise<ParsedLegacyDocument> {
  const zip = await safeLoadZipArchive(bytes);
  const contentXml = await zip.file("content.xml")?.async("string");
  if (!contentXml) {
    return { title: fallbackTitle, richHtml: "<p></p>", markdown: "", detectedKind: "odt" };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(contentXml, "application/xml");
  const body = Array.from(doc.getElementsByTagName("*")).find((el) => el.localName === "text");
  if (!body) {
    return { title: fallbackTitle, richHtml: "<p></p>", markdown: "", detectedKind: "odt" };
  }

  // Extract ODT automatic styles (bold, italic, underline, strike, color, alignment, ordered lists)
  interface OdtStyleInfo {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    strike?: boolean;
    color?: string;
    bg?: string;
    align?: string;
  }
  const styleMap = new Map<string, OdtStyleInfo>();
  const orderedListStyles = new Set<string>();
  const allEls = Array.from(doc.getElementsByTagName("*"));
  for (const el of allEls) {
    if (el.localName === "style") {
      const name = el.getAttribute("style:name") || el.getAttribute("name");
      if (!name) continue;
      const info: OdtStyleInfo = {};
      for (const ch of Array.from(el.children)) {
        if (ch.localName === "text-properties") {
          const fw = ch.getAttribute("fo:font-weight");
          if (fw === "bold" || Number(fw) >= 600) info.bold = true;
          const fs = ch.getAttribute("fo:font-style");
          if (fs === "italic" || fs === "oblique") info.italic = true;
          const ul = ch.getAttribute("style:text-underline-style");
          if (ul && ul !== "none") info.underline = true;
          const st = ch.getAttribute("style:text-line-through-style");
          if (st && st !== "none") info.strike = true;
          const clr = ch.getAttribute("fo:color");
          if (clr && /^#[0-9a-fA-F]{6}$/.test(clr)) info.color = clr;
          const bg = ch.getAttribute("fo:background-color");
          if (bg && /^#[0-9a-fA-F]{6}$/.test(bg)) info.bg = bg;
        } else if (ch.localName === "paragraph-properties") {
          const ta = ch.getAttribute("fo:text-align");
          if (ta === "center" || ta === "end" || ta === "right" || ta === "justify") {
            info.align = ta === "end" ? "right" : ta;
          }
        }
      }
      styleMap.set(name, info);
    } else if (el.localName === "list-style") {
      const name = el.getAttribute("style:name") || el.getAttribute("name");
      if (name && Array.from(el.children).some((c) => c.localName === "list-level-style-number")) {
        orderedListStyles.add(name);
      }
    }
  }

  // Preload embedded ODT images from Pictures/*
  const picMap = new Map<string, string>();
  for (const path of Object.keys(zip.files)) {
    if (/^Pictures\/.+\.(png|jpe?g|gif|webp)$/i.test(path)) {
      try {
        const b = await zip.file(path)!.async("uint8array");
        let bin = "";
        for (let k = 0; k < b.length; k += 0x8000) {
          bin += String.fromCharCode(...b.subarray(k, k + 0x8000));
        }
        const ext = path.toLowerCase();
        const mime = ext.endsWith(".jpg") || ext.endsWith(".jpeg") ? "image/jpeg" : ext.endsWith(".gif") ? "image/gif" : ext.endsWith(".webp") ? "image/webp" : "image/png";
        picMap.set(path, `data:${mime};base64,${btoa(bin)}`);
      } catch {
        // skip unreadable image
      }
    }
  }

  const wrapStyled = (html: string, st?: OdtStyleInfo): string => {
    if (!html || !st) return html;
    let out = html;
    const css: string[] = [];
    if (st.color) css.push(`color:${st.color}`);
    if (st.bg) css.push(`background-color:${st.bg}`);
    if (css.length > 0) out = `<span style="${css.join(";")}">${out}</span>`;
    if (st.strike) out = `<s>${out}</s>`;
    if (st.underline) out = `<u>${out}</u>`;
    if (st.italic) out = `<em>${out}</em>`;
    if (st.bold) out = `<strong>${out}</strong>`;
    return out;
  };

  const readInline = (node: Element): string => {
    let out = "";
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        out += escapeHtmlText(child.textContent || "");
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        if (el.localName === "s") {
          const c = Number(el.getAttribute("text:c") || el.getAttribute("c") || "1");
          out += "\u00A0".repeat(Math.min(16, Math.max(1, c)));
        } else if (el.localName === "tab") {
          out += "\u00A0\u00A0\u00A0\u00A0";
        } else if (el.localName === "line-break") {
          out += "<br />";
        } else if (el.localName === "a") {
          const href = el.getAttribute("xlink:href") || "#";
          out += `<a href="${escapeHtmlText(href)}">${readInline(el)}</a>`;
        } else if (el.localName === "image") {
          const href = el.getAttribute("xlink:href") || "";
          const dataUri = picMap.get(href);
          if (dataUri) out += `<img src="${dataUri}" alt="Embedded ODT Image" style="max-width:100%;height:auto;" />`;
        } else {
          const sName = el.getAttribute("text:style-name") || el.getAttribute("style-name");
          const inner = readInline(el);
          out += wrapStyled(inner, sName ? styleMap.get(sName) : undefined);
        }
      }
    });
    return out;
  };

  const parts: string[] = [];
  const walkBlock = (el: Element) => {
    const ln = el.localName;
    const pStyleName = el.getAttribute("text:style-name") || el.getAttribute("style-name");
    const pStyle = pStyleName ? styleMap.get(pStyleName) : undefined;
    const alignAttr = pStyle?.align ? ` style="text-align:${pStyle.align}"` : "";
    if (ln === "h") {
      const lvl = Math.min(6, Math.max(1, Number(el.getAttribute("text:outline-level") || "2")));
      const txt = wrapStyled(readInline(el).trim(), pStyle);
      if (txt) parts.push(`<h${lvl}${alignAttr}>${txt}</h${lvl}>`);
    } else if (ln === "p") {
      const txt = wrapStyled(readInline(el).trim(), pStyle);
      if (txt) parts.push(`<p${alignAttr}>${txt}</p>`);
    } else if (ln === "list") {
      const lStyle = el.getAttribute("text:style-name") || "";
      const tag = orderedListStyles.has(lStyle) ? "ol" : "ul";
      const items = Array.from(el.children)
        .filter((c) => c.localName === "list-item")
        .map((li) => `<li><p>${Array.from(li.children).map((c) => readInline(c)).join(" ").trim()}</p></li>`)
        .join("");
      if (items) parts.push(`<${tag}>${items}</${tag}>`);
    } else if (ln === "table") {
      const rows = Array.from(el.children)
        .filter((c) => c.localName === "table-row")
        .map((tr, rIdx) => {
          const cells = Array.from(tr.children)
            .filter((c) => c.localName === "table-cell")
            .map((td) => {
              const tag = rIdx === 0 ? "th" : "td";
              const cs = Number(td.getAttribute("table:number-columns-spanned") || "1");
              const rs = Number(td.getAttribute("table:number-rows-spanned") || "1");
              const spans = (cs > 1 ? ` colspan="${cs}"` : "") + (rs > 1 ? ` rowspan="${rs}"` : "");
              return `<${tag}${spans}><p>${readInline(td).trim()}</p></${tag}>`;
            })
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("");
      if (rows) parts.push(`<table><tbody>${rows}</tbody></table>`);
    } else {
      Array.from(el.children).forEach(walkBlock);
    }
  };
  Array.from(body.children).forEach(walkBlock);

  const richHtml = (parts.length > 0 ? parts.join("\n") : "<p></p>").normalize("NFC");
  const markdown = htmlToMarkdown(richHtml).normalize("NFC");
  return { title: fallbackTitle, richHtml, markdown, detectedKind: "odt" };
}

/* =========================================================================
   4. UNIFIED SMART DOC / RTF / ODT DETECTOR & CONVERTER
   ========================================================================= */

export async function parseAnyLegacyDocOrRtfBytes(
  bytes: Uint8Array,
  filename: string
): Promise<ParsedLegacyDocument> {
  const title = (filename || "Imported Document").replace(/\.[^.]+$/, "").trim() || "Imported Document";

  // Check OLE2 magic D0 CF 11 E0 -> Word 97-2003 .doc
  if (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    return parseOleDocBinary(bytes, title);
  }

  // Check ZIP magic 50 4B 03 04 -> ODT/OTT or zipped OOXML
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  ) {
    return await parseOdtBytesToRichDoc(bytes, title);
  }

  const utf8 = new TextDecoder("utf-8").decode(bytes).normalize("NFC");
  const trimmed = utf8.trimStart();

  // Check RTF saved as .rtf or .doc
  if (trimmed.startsWith("{\\rtf")) {
    return parseRtfToRichDoc(utf8, title);
  }

  // Check Word HTML / MHTML saved as .doc
  if (/<html[\s>]/i.test(trimmed.slice(0, 800)) || /<body[\s>]/i.test(trimmed.slice(0, 1600))) {
    const bodyM = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(utf8);
    const body = (bodyM ? bodyM[1] : utf8).replace(/<style[\s\S]*?<\/style>/gi, "");
    return {
      title,
      richHtml: body.trim() || "<p></p>",
      markdown: htmlToMarkdown(body).normalize("NFC"),
      detectedKind: "html-doc",
    };
  }

  // Check Word 2003 XML (<w:wordDocument> or <?mso-application progid="Word.Document"?>)
  if (/<w:wordDocument/i.test(trimmed.slice(0, 1200)) || /progid="Word\.Document"/i.test(trimmed.slice(0, 600))) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(utf8, "application/xml");
    const paras = Array.from(xmlDoc.getElementsByTagName("*"))
      .filter((el) => el.localName === "p")
      .map((p) => {
        const txt = Array.from(p.getElementsByTagName("*"))
          .filter((el) => el.localName === "t")
          .map((t) => t.textContent || "")
          .join("");
        return txt.trim() ? `<p>${escapeHtmlText(txt)}</p>` : "";
      })
      .filter(Boolean);
    const richHtml = paras.length > 0 ? paras.join("\n") : "<p></p>";
    return {
      title,
      richHtml,
      markdown: htmlToMarkdown(richHtml).normalize("NFC"),
      detectedKind: "xml-doc",
    };
  }

  // Plain text / markdown fallback
  return {
    title,
    richHtml: markdownToHtml(utf8),
    markdown: utf8,
    detectedKind: "text",
  };
}

/**
 * Generates a Word 97-2003 compatible .doc file (Unicode-safe RTF container) so
 * Microsoft Word, LibreOffice, and Google Docs open exported .doc files cleanly including Myanmar script.
 */
export function buildWordCompatibleDocRtf(
  markdown: string,
  title: string,
  author = "NekoOffice",
  paperSize: "iso-a4" | "us-letter" = "iso-a4"
): Uint8Array {
  const escapeRtfUnicode = (str: string): string => {
    let out = "";
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (str[i] === "\\" || str[i] === "{" || str[i] === "}") {
        out += `\\${str[i]}`;
      } else if (code < 0x80) {
        out += str[i];
      } else {
        const signed = code > 32767 ? code - 65536 : code;
        out += `\\u${signed}?`;
      }
    }
    return out;
  };

  const formatInlineRtf = (text: string): string => {
    const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
    return tokens
      .map((tok) => {
        if (tok.startsWith("**") && tok.endsWith("**")) {
          return `{\\b ${escapeRtfUnicode(tok.slice(2, -2))}}`;
        }
        if (tok.startsWith("*") && tok.endsWith("*")) {
          return `{\\i ${escapeRtfUnicode(tok.slice(1, -1))}}`;
        }
        if (tok.startsWith("`") && tok.endsWith("`")) {
          return `{\\f2 ${escapeRtfUnicode(tok.slice(1, -1))}}`;
        }
        return escapeRtfUnicode(tok);
      })
      .join("");
  };

  const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdown);
  const primaryFont = hasMy ? "Pyidaungsu" : "Calibri";
  const pageDims =
    paperSize === "us-letter"
      ? "\\paperw12240\\paperh15840"
      : "\\paperw11906\\paperh16838";

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const bodyLines = lines.map((line) => {
    const t = line.trim();
    if (!t) return "\\par";
    if (t === "---" || t === "***") return "\\page";
    if (t.startsWith("# ")) return `{\\pard\\sa200\\b\\fs36 ${formatInlineRtf(t.slice(2))}\\par}`;
    if (t.startsWith("## ")) return `{\\pard\\sa160\\b\\fs28 ${formatInlineRtf(t.slice(3))}\\par}`;
    if (t.startsWith("### ")) return `{\\pard\\sa120\\b\\fs24 ${formatInlineRtf(t.slice(4))}\\par}`;
    if (t.startsWith("> ")) return `{\\pard\\li720\\sa120\\i\\fs22 ${formatInlineRtf(t.slice(2))}\\par}`;
    if (t.startsWith("- ") || t.startsWith("* ")) {
      return `{\\pard\\li540\\fi-240\\sa80\\fs24 \\u8226?  ${formatInlineRtf(t.slice(2))}\\par}`;
    }
    if (/^\d+\.\s+/.test(t)) {
      return `{\\pard\\li540\\fi-280\\sa80\\fs24 ${formatInlineRtf(t)}\\par}`;
    }
    return `{\\pard\\sa120\\fs24 ${formatInlineRtf(t)}\\par}`;
  });

  const rtf = [
    "{\\rtf1\\ansi\\ansicpg65001\\uc1\\deff0",
    `{\\fonttbl{\\f0\\fnil\\fcharset0 ${primaryFont};}{\\f1\\froman\\fcharset0 Georgia;}{\\f2\\fmodern\\fcharset0 Courier New;}}`,
    `{\\info{\\title ${escapeRtfUnicode(title)}}{\\author ${escapeRtfUnicode(author)}}}`,
    `${pageDims}\\margl1440\\margr1440\\margt1440\\margb1440`,
    ...bodyLines,
    "}",
  ].join("\n");

  return new TextEncoder().encode(rtf);
}
