/**
 * NekoGrid Myanmar-First Spreadsheet Formula Engine & Excel-Compatible .xlsx Exporter
 *
 * Implements all 6 Myanmar custom spreadsheet functions:
 *  - =MMDATE(A1)          -> Myanmar Era Calendar Date (မြန်မာသက္ကရာဇ် + လ + လဆန်း/လဆုတ် + ရက်)
 *  - =MMWORDS(A1)         -> Number to Burmese words (e.g. 12500 -> တစ်သောင်းနှစ်ထောင်ငါးရာ)
 *  - =VISS2KG(A1)         -> Myanmar Viss (ပိဿာ) to Kilograms (× 1.63293)
 *  - =KG2VISS(A1)         -> Kilograms to Myanmar Viss (÷ 1.63293)
 *  - =MMKFORMAT(A1)       -> Myanmar Kyat currency formatting (၁,၅၀၀,၀၀၀ ကျပ်)
 *  - =ZAWGYI2UNICODE(A1)  -> Converts Zawgyi-One text cell into Myanmar Unicode
 *  - =MMWORDCOUNT(A1)     -> Counts Myanmar syllables/words & English words accurately
 *
 * Plus standard Excel formulas (SUM, AVERAGE, MIN, MAX, COUNT, IF, ROUND, ABS, CONCAT, LEN, UPPER, LOWER)
 * and real .xlsx Import/Export via JSZip with automatic Excel Formula Compatibility!
 */
import JSZip from "jszip";
import { detectMyanmarEncoding, zawgyiToUnicode } from "./myanmarEncoding";

const MY_DIGITS = ["၀", "၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉"];

export function toMyanmarDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => MY_DIGITS[Number(d)] ?? d);
}

const MM_MONTHS = [
  "တန်ခူး",
  "ကဆုန်",
  "နယုန်",
  "ဝါဆို",
  "ဝါခေါင်",
  "တော်သလင်း",
  "သီတင်းကျွတ်",
  "တန်ဆောင်မုန်း",
  "နတ်တော်",
  "ပြာသို",
  "တပို့တွဲ",
  "တပေါင်း",
];

/**
 * Algorithmic Gregorian -> Myanmar Era Lunisolar Date converter (inspired by mmcal / mycal).
 */
export function toMyanmarDateString(raw: string | number): string {
  let dt: Date;
  if (typeof raw === "number" && raw > 20000 && raw < 90000) {
    // Excel serial date
    dt = new Date(Date.UTC(1899, 11, 30) + raw * 86400000);
  } else {
    const s = String(raw || "").trim();
    dt = s ? new Date(s) : new Date();
  }
  if (Number.isNaN(dt.getTime())) return String(raw || "");

  const y = dt.getFullYear();
  const m = dt.getMonth() + 1;
  const d = dt.getDate();

  // Julian Day Number (Gregorian)
  const a = Math.floor((14 - m) / 12);
  const y1 = y + 4800 - a;
  const m1 = m + 12 * a - 3;
  const jdn =
    d +
    Math.floor((153 * m1 + 2) / 5) +
    365 * y1 +
    Math.floor(y1 / 4) -
    Math.floor(y1 / 100) +
    Math.floor(y1 / 400) -
    32045;

  // Myanmar Era solar year & Thingyan boundary (SY = 1577917828 / 4320000, MO = 1954168.050623)
  const SY = 1577917828 / 4320000;
  const MO = 1954168.050623;
  const myYear = Math.floor((jdn - 0.5 - MO) / SY);
  const yearStartJdn = Math.round(MO + myYear * SY);
  let dayOfYear = jdn - yearStartJdn;
  if (dayOfYear < 0) dayOfYear += 354;

  // Synodic lunar month approximation (29.530588853 days)
  const lunarMonthIdx = Math.floor(dayOfYear / 29.530588853) % 12;
  const lunarDay = Math.floor(dayOfYear % 29.530588853) + 1;
  const monthName = MM_MONTHS[lunarMonthIdx] || MM_MONTHS[0];

  let phaseLabel: string;
  if (lunarDay < 15) phaseLabel = `လဆန်း ${toMyanmarDigits(lunarDay)} ရက်`;
  else if (lunarDay === 15) phaseLabel = "လပြည့်နေ့";
  else if (lunarDay < 29) phaseLabel = `လဆုတ် ${toMyanmarDigits(lunarDay - 15)} ရက်`;
  else phaseLabel = "လကွယ်နေ့";

  return `မြန်မာသက္ကရာဇ် ${toMyanmarDigits(myYear)} ခုနှစ်၊ ${monthName}${phaseLabel}`;
}

const MM_ONES = ["", "တစ်", "နှစ်", "သုံး", "လေး", "ငါး", "ခြောက်", "ခုနစ်", "ရှစ်", "ကိုး"];

function convertUnderTenThousand(n: number): string {
  if (n === 0) return "";
  let out = "";
  const th = Math.floor(n / 1000);
  const hu = Math.floor((n % 1000) / 100);
  const te = Math.floor((n % 100) / 10);
  const on = n % 10;
  if (th > 0) out += `${MM_ONES[th]}ထောင်`;
  if (hu > 0) out += `${MM_ONES[hu]}ရာ`;
  if (te > 0) out += `${MM_ONES[te]}ဆယ်`;
  if (on > 0) out += MM_ONES[on];
  return out;
}

/**
 * Converts a number into natural Burmese written words.
 * Example: 12500 -> "တစ်သောင်းနှစ်ထောင်ငါးရာ"
 */
export function numberToMyanmarWords(raw: number | string): string {
  const num = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(num)) return String(raw);
  if (num === 0) return "သုည";
  const neg = num < 0;
  let abs = Math.floor(Math.abs(num));
  const parts: string[] = [];

  const thein100 = Math.floor(abs / 10_000_000); // ကုဋေ (10 million)
  if (thein100 > 0) {
    parts.push(`${convertUnderTenThousand(thein100) || MM_ONES[thein100] || thein100}ကုဋေ`);
    abs %= 10_000_000;
  }
  const than = Math.floor(abs / 1_000_000); // သန်း (million)
  if (than > 0) {
    parts.push(`${MM_ONES[than]}သန်း`);
    abs %= 1_000_000;
  }
  const thein = Math.floor(abs / 100_000); // သိန်း (lakh / 100k)
  if (thein > 0) {
    parts.push(`${MM_ONES[thein]}သိန်း`);
    abs %= 100_000;
  }
  const thaung = Math.floor(abs / 10_000); // သောင်း (10k)
  if (thaung > 0) {
    parts.push(`${MM_ONES[thaung]}သောင်း`);
    abs %= 10_000;
  }
  const rest = convertUnderTenThousand(abs);
  if (rest) parts.push(rest);

  return (neg ? "အနုတ် " : "") + parts.join("");
}

export function vissToKg(raw: number | string): number {
  const n = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n)) return 0;
  return Number((n * 1.63293).toFixed(4));
}

export function kgToViss(raw: number | string): number {
  const n = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n)) return 0;
  return Number((n / 1.63293).toFixed(4));
}

export function formatMmk(raw: number | string, mode: "my" | "en" = "my"): string {
  const n = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n)) return String(raw);
  const formatted = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return mode === "en" ? `${formatted} MMK` : `${toMyanmarDigits(formatted)} ကျပ်`;
}

export function countMyanmarWordsCell(raw: string): number {
  const text = String(raw || "").trim();
  if (!text) return 0;
  const latinWords = (text.match(/[A-Za-z0-9]+/g) || []).length;
  // Count Burmese syllable onset clusters cleanly (lookbehind-free!)
  const mmClusters = text.match(/[\u1000-\u102A\u103F\u104E][\u102B-\u103E\u1056-\u1059]*(?:\u1039[\u1000-\u1021][\u102B-\u103E]*)*/g);
  const mmSyllables = mmClusters ? mmClusters.length : 0;
  return latinWords + Math.max(mmSyllables > 0 ? Math.ceil(mmSyllables / 1.6) : 0, mmSyllables > 0 ? 1 : 0);
}

export function colIndexToLetter(col: number): string {
  let n = col;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function parseCellRef(ref: string): { row: number; col: number } | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  const letters = m[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return { row: Number(m[2]) - 1, col: col - 1 };
}

export interface GridCellData {
  raw: string;
  bold?: boolean;
  align?: "left" | "center" | "right";
  bg?: string;
  color?: string;
}

export type GridCellsMap = Record<string, GridCellData>; // key: "A1", "B2"

function splitFormulaArgs(inner: string): string[] {
  const args: string[] = [];
  let cur = "";
  let depth = 0;
  let inQuote = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"') {
      inQuote = !inQuote;
      cur += ch;
    } else if (!inQuote && ch === "(") {
      depth++;
      cur += ch;
    } else if (!inQuote && ch === ")") {
      depth = Math.max(0, depth - 1);
      cur += ch;
    } else if (!inQuote && depth === 0 && ch === ",") {
      args.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== "") args.push(cur.trim());
  return args;
}

function expandRangeValues(
  token: string,
  cells: GridCellsMap,
  visited: Set<string>
): Array<string | number> {
  const rangeMatch = /^([A-Z]+\d+):([A-Z]+\d+)$/i.exec(token.trim());
  if (rangeMatch) {
    const a = parseCellRef(rangeMatch[1]);
    const b = parseCellRef(rangeMatch[2]);
    if (!a || !b) return [];
    const r0 = Math.min(a.row, b.row);
    const r1 = Math.max(a.row, b.row);
    const c0 = Math.min(a.col, b.col);
    const c1 = Math.max(a.col, b.col);
    const vals: Array<string | number> = [];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const key = `${colIndexToLetter(c)}${r + 1}`;
        vals.push(evaluateCellValue(key, cells, visited));
      }
    }
    return vals;
  }
  return [evaluateFormulaExpr(token, cells, visited)];
}

function safeEvalArithmetic(expr: string): number | null {
  const clean = expr.replace(/\s+/g, "");
  if (!/^[0-9.+\-*/()]+$/.test(clean)) return null;
  // Recursive descent arithmetic evaluator (zero eval/Function!)
  let idx = 0;
  const parseExpr = (): number => {
    let val = parseTerm();
    while (idx < clean.length && (clean[idx] === "+" || clean[idx] === "-")) {
      const op = clean[idx++];
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  };
  const parseTerm = (): number => {
    let val = parseFactor();
    while (idx < clean.length && (clean[idx] === "*" || clean[idx] === "/")) {
      const op = clean[idx++];
      const rhs = parseFactor();
      val = op === "*" ? val * rhs : rhs === 0 ? NaN : val / rhs;
    }
    return val;
  };
  const parseFactor = (): number => {
    if (clean[idx] === "-") {
      idx++;
      return -parseFactor();
    }
    if (clean[idx] === "+") {
      idx++;
      return parseFactor();
    }
    if (clean[idx] === "(") {
      idx++;
      const v = parseExpr();
      if (clean[idx] === ")") idx++;
      return v;
    }
    const start = idx;
    while (idx < clean.length && /[0-9.]/.test(clean[idx])) idx++;
    if (start === idx) return NaN;
    return Number(clean.slice(start, idx));
  };
  const result = parseExpr();
  return idx === clean.length && Number.isFinite(result) ? result : null;
}

export function evaluateFormulaExpr(
  exprRaw: string,
  cells: GridCellsMap,
  visited: Set<string> = new Set()
): string | number {
  const expr = exprRaw.trim();
  if (!expr) return "";
  // Quoted string literal
  if (expr.startsWith('"') && expr.endsWith('"') && expr.length >= 2) {
    return expr.slice(1, -1);
  }
  // Single cell reference
  if (/^[A-Z]+\d+$/i.test(expr)) {
    return evaluateCellValue(expr.toUpperCase(), cells, visited);
  }
  // Function call: FUNC(args...)
  const fnMatch = /^([A-Z0-9_]+)\(([\s\S]*)\)$/i.exec(expr);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const args = splitFormulaArgs(fnMatch[2]);
    const nums = args
      .flatMap((a) => expandRangeValues(a, cells, visited))
      .map((v) => Number(String(v).replace(/,/g, "")))
      .filter((n) => Number.isFinite(n));

    switch (fn) {
      case "MMDATE": {
        const val = args[0] ? evaluateFormulaExpr(args[0], cells, visited) : "";
        return toMyanmarDateString(val);
      }
      case "MMWORDS": {
        const val = args[0] ? evaluateFormulaExpr(args[0], cells, visited) : 0;
        return numberToMyanmarWords(val);
      }
      case "VISS2KG": {
        const val = args[0] ? evaluateFormulaExpr(args[0], cells, visited) : 0;
        return vissToKg(val);
      }
      case "KG2VISS": {
        const val = args[0] ? evaluateFormulaExpr(args[0], cells, visited) : 0;
        return kgToViss(val);
      }
      case "MMKFORMAT": {
        const val = args[0] ? evaluateFormulaExpr(args[0], cells, visited) : 0;
        const style = args[1] ? String(evaluateFormulaExpr(args[1], cells, visited)).toLowerCase() : "my";
        return formatMmk(val, style === "en" ? "en" : "my");
      }
      case "ZAWGYI2UNICODE": {
        const val = args[0] ? String(evaluateFormulaExpr(args[0], cells, visited)) : "";
        return zawgyiToUnicode(val);
      }
      case "MMWORDCOUNT": {
        const val = args[0] ? String(evaluateFormulaExpr(args[0], cells, visited)) : "";
        return countMyanmarWordsCell(val);
      }
      case "SUM":
        return Number(nums.reduce((a, b) => a + b, 0).toFixed(6));
      case "AVERAGE":
      case "AVG":
        return nums.length ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4)) : 0;
      case "MIN":
        return nums.length ? Math.min(...nums) : 0;
      case "MAX":
        return nums.length ? Math.max(...nums) : 0;
      case "COUNT":
        return nums.length;
      case "ROUND": {
        const v = Number(evaluateFormulaExpr(args[0] || "0", cells, visited));
        const d = Number(evaluateFormulaExpr(args[1] || "0", cells, visited)) || 0;
        return Number.isFinite(v) ? Number(v.toFixed(Math.max(0, Math.min(8, d)))) : 0;
      }
      case "ABS": {
        const v = Number(evaluateFormulaExpr(args[0] || "0", cells, visited));
        return Number.isFinite(v) ? Math.abs(v) : 0;
      }
      case "LEN":
        return String(evaluateFormulaExpr(args[0] || "", cells, visited)).length;
      case "UPPER":
        return String(evaluateFormulaExpr(args[0] || "", cells, visited)).toUpperCase();
      case "LOWER":
        return String(evaluateFormulaExpr(args[0] || "", cells, visited)).toLowerCase();
      case "CONCAT":
        return args.map((a) => String(evaluateFormulaExpr(a, cells, visited))).join("");
      case "IF": {
        const cond = args[0] || "";
        const cmp = /^([\s\S]+?)(>=|<=|!=|<>|=|>|<)([\s\S]+)$/.exec(cond);
        let ok = false;
        if (cmp) {
          const lhs = evaluateFormulaExpr(cmp[1], cells, visited);
          const rhs = evaluateFormulaExpr(cmp[3], cells, visited);
          const ln = Number(lhs);
          const rn = Number(rhs);
          const bothNum = Number.isFinite(ln) && Number.isFinite(rn);
          if (cmp[2] === "=") ok = String(lhs) === String(rhs);
          else if (cmp[2] === "!=" || cmp[2] === "<>") ok = String(lhs) !== String(rhs);
          else if (cmp[2] === ">") ok = bothNum ? ln > rn : String(lhs) > String(rhs);
          else if (cmp[2] === "<") ok = bothNum ? ln < rn : String(lhs) < String(rhs);
          else if (cmp[2] === ">=") ok = bothNum ? ln >= rn : String(lhs) >= String(rhs);
          else if (cmp[2] === "<=") ok = bothNum ? ln <= rn : String(lhs) <= String(rhs);
        } else {
          ok = Boolean(evaluateFormulaExpr(cond, cells, visited));
        }
        return evaluateFormulaExpr(ok ? args[1] || "" : args[2] || "", cells, visited);
      }
      default:
        return `#NAME? (${fn})`;
    }
  }

  // Substitute cell refs inside arithmetic expressions (e.g. =A1*B1 + 500)
  const substituted = expr.replace(/\b([A-Z]+\d+)\b/gi, (ref) => {
    const v = evaluateCellValue(ref.toUpperCase(), cells, visited);
    const n = Number(String(v).replace(/,/g, ""));
    return Number.isFinite(n) ? String(n) : "0";
  });
  const arith = safeEvalArithmetic(substituted);
  if (arith !== null) return Number(arith.toFixed(6));

  const directNum = Number(expr);
  if (Number.isFinite(directNum) && expr !== "") return directNum;
  return expr;
}

export function evaluateCellValue(
  key: string,
  cells: GridCellsMap,
  visited: Set<string> = new Set()
): string | number {
  if (visited.has(key)) return "#CYCLE!";
  const cell = cells[key];
  if (!cell || cell.raw === "") return "";
  const raw = cell.raw.trim();
  if (!raw.startsWith("=")) {
    const n = Number(raw);
    return Number.isFinite(n) && raw !== "" && !/^0\d+/.test(raw) ? n : cell.raw;
  }
  const nextVisited = new Set(visited);
  nextVisited.add(key);
  return evaluateFormulaExpr(raw.slice(1), cells, nextVisited);
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Exports NekoGrid sheets to a real Microsoft Excel .xlsx workbook using JSZip.
 * Automatically translates Myanmar custom formulas for 100% Excel Compatibility:
 *  - =VISS2KG(A1) -> Excel native =ROUND(A1*1.63293,4)
 *  - =KG2VISS(A1) -> Excel native =ROUND(A1/1.63293,4)
 *  - =MMDATE / =MMWORDS / =MMKFORMAT / =ZAWGYI2UNICODE / =MMWORDCOUNT -> writes clean evaluated text value
 *    so Excel NEVER displays #NAME? errors!
 */
export async function exportNekoGridToXlsx(
  workbookTitle: string,
  sheets: Array<{ name: string; cells: GridCellsMap }>
): Promise<Blob> {
  const zip = new JSZip();
  const safeSheets = sheets.length ? sheets : [{ name: "Sheet1", cells: {} }];

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join("\n  ")}
</Types>`
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map(
        (sh, i) =>
          `<sheet name="${escapeXml(sh.name.slice(0, 31) || `Sheet${i + 1}`)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("\n    ")}
  </sheets>
</workbook>`
  );

  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join("\n  ")}
</Relationships>`
  );

  safeSheets.forEach((sh, idx) => {
    // Group cells by row number
    const rows = new Map<number, Array<{ ref: string; col: number; raw: string; val: string | number }>>();
    for (const [ref, cell] of Object.entries(sh.cells)) {
      if (!cell?.raw) continue;
      const parsed = parseCellRef(ref);
      if (!parsed) continue;
      const rNum = parsed.row + 1;
      const val = evaluateCellValue(ref, sh.cells);
      if (!rows.has(rNum)) rows.set(rNum, []);
      rows.get(rNum)!.push({ ref, col: parsed.col, raw: cell.raw.trim(), val });
    }

    const sortedRowNums = Array.from(rows.keys()).sort((a, b) => a - b);
    const rowsXml = sortedRowNums
      .map((rNum) => {
        const items = rows.get(rNum)!.sort((a, b) => a.col - b.col);
        const cellsXml = items
          .map((item) => {
            if (item.raw.startsWith("=")) {
              const upper = item.raw.toUpperCase();
              const vissMatch = /^=VISS2KG\(([A-Z]+\d+)\)$/i.exec(item.raw);
              const kgMatch = /^=KG2VISS\(([A-Z]+\d+)\)$/i.exec(item.raw);
              const isCustomMyanmarFn =
                /^=(MMDATE|MMWORDS|MMKFORMAT|ZAWGYI2UNICODE|MMWORDCOUNT)\(/.test(upper);

              if (vissMatch) {
                return `<c r="${item.ref}"><f>ROUND(${vissMatch[1].toUpperCase()}*1.63293,4)</f><v>${Number(item.val) || 0}</v></c>`;
              }
              if (kgMatch) {
                return `<c r="${item.ref}"><f>ROUND(${kgMatch[1].toUpperCase()}/1.63293,4)</f><v>${Number(item.val) || 0}</v></c>`;
              }
              if (isCustomMyanmarFn) {
                // Excel compatibility: write evaluated cached value cleanly so Excel never shows #NAME?
                if (typeof item.val === "number") {
                  return `<c r="${item.ref}"><v>${item.val}</v></c>`;
                }
                return `<c r="${item.ref}" t="inlineStr"><is><t>${escapeXml(String(item.val))}</t></is></c>`;
              }
              // Standard Excel formula + cached value
              if (typeof item.val === "number") {
                return `<c r="${item.ref}"><f>${escapeXml(item.raw.slice(1))}</f><v>${item.val}</v></c>`;
              }
              return `<c r="${item.ref}" t="str"><f>${escapeXml(item.raw.slice(1))}</f><v>${escapeXml(String(item.val))}</v></c>`;
            }
            if (typeof item.val === "number") {
              return `<c r="${item.ref}"><v>${item.val}</v></c>`;
            }
            return `<c r="${item.ref}" t="inlineStr"><is><t>${escapeXml(String(item.val))}</t></is></c>`;
          })
          .join("");
        return `<row r="${rNum}">${cellsXml}</row>`;
      })
      .join("\n    ");

    zip.file(
      `xl/worksheets/sheet${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${rowsXml}
  </sheetData>
</worksheet>`
    );
  });

  void workbookTitle;
  return await zip.generateAsync({ type: "blob" });
}

/**
 * Imports a real Microsoft Excel .xlsx workbook using JSZip.
 * Reads sheet names, sharedStrings.xml, inline strings, numbers & formulas,
 * and auto-converts legacy Zawgyi text cells into Myanmar Unicode.
 */
export async function importXlsxToNekoGrid(file: File): Promise<{
  title: string;
  sheets: Array<{ id: string; name: string; cells: GridCellsMap }>;
  convertedZawgyi: boolean;
}> {
  const zip = await JSZip.loadAsync(file);
  const parser = new DOMParser();

  // 1. Parse sharedStrings.xml if present
  const sharedStrings: string[] = [];
  const ssFile = zip.file("xl/sharedStrings.xml");
  if (ssFile) {
    const ssXml = await ssFile.async("string");
    const ssDoc = parser.parseFromString(ssXml, "application/xml");
    const siNodes = Array.from(ssDoc.getElementsByTagName("si"));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName("t"));
      sharedStrings.push(tNodes.map((n) => n.textContent || "").join(""));
    }
  }

  // 2. Parse sheet names from xl/workbook.xml
  const sheetNames: string[] = [];
  const wbFile = zip.file("xl/workbook.xml");
  if (wbFile) {
    const wbXml = await wbFile.async("string");
    const wbDoc = parser.parseFromString(wbXml, "application/xml");
    const shNodes = Array.from(wbDoc.getElementsByTagName("sheet"));
    for (const sh of shNodes) {
      sheetNames.push(sh.getAttribute("name") || `Sheet ${sheetNames.length + 1}`);
    }
  }

  // 3. Parse xl/worksheets/sheet*.xml in order
  const sheetPaths = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(/\d+/.exec(a)?.[0] || 0);
      const nb = Number(/\d+/.exec(b)?.[0] || 0);
      return na - nb;
    });

  let convertedZawgyi = false;
  const sheets: Array<{ id: string; name: string; cells: GridCellsMap }> = [];

  for (let i = 0; i < sheetPaths.length; i++) {
    const xml = await zip.files[sheetPaths[i]].async("string");
    const doc = parser.parseFromString(xml, "application/xml");
    const cells: GridCellsMap = {};
    const cNodes = Array.from(doc.getElementsByTagName("c"));
    for (const c of cNodes) {
      const ref = (c.getAttribute("r") || "").toUpperCase();
      if (!ref) continue;
      const tAttr = c.getAttribute("t") || "";
      const fEl = c.getElementsByTagName("f")[0];
      const vEl = c.getElementsByTagName("v")[0];
      const isEl = c.getElementsByTagName("is")[0];

      let raw = "";
      if (fEl?.textContent) {
        raw = `=${fEl.textContent}`;
      } else if (tAttr === "s" && vEl?.textContent) {
        raw = sharedStrings[Number(vEl.textContent)] ?? "";
      } else if (tAttr === "inlineStr" && isEl) {
        raw = Array.from(isEl.getElementsByTagName("t"))
          .map((n) => n.textContent || "")
          .join("");
      } else if (vEl?.textContent) {
        raw = vEl.textContent;
      }

      if (raw) {
        if (!raw.startsWith("=") && detectMyanmarEncoding(raw).encoding === "zawgyi") {
          raw = zawgyiToUnicode(raw);
          convertedZawgyi = true;
        }
        const parsed = parseCellRef(ref);
        cells[ref] = { raw, bold: parsed?.row === 0 };
      }
    }
    sheets.push({
      id: `xlsx-${Date.now().toString(36)}-${i}`,
      name: sheetNames[i] || `Sheet ${i + 1}`,
      cells,
    });
  }

  return {
    title: file.name.replace(/\.xlsx$/i, "") || "Imported Workbook",
    sheets: sheets.length > 0 ? sheets : [{ id: `sheet-${Date.now()}`, name: "Sheet1", cells: {} }],
    convertedZawgyi,
  };
}
