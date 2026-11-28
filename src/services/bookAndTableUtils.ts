import type { Editor } from "@tiptap/react";
import type { StudioSettings } from "../types/studio";

/* -------------------- Table Locator Helper -------------------- */
function findEnclosingTable(editor: Editor) {
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === "table") {
      const tableNode = $from.node(d);
      const tablePos = $from.before(d);
      let rowIdx = 0;
      let colIdx = 0;
      for (let rd = $from.depth; rd > d; rd--) {
        const n = $from.node(rd);
        if (n.type.name === "tableRow") {
          rowIdx = $from.index(rd - 1);
        } else if (n.type.name === "tableCell" || n.type.name === "tableHeader") {
          colIdx = $from.index(rd - 1);
        }
      }
      return { tableNode, tablePos, rowIdx, colIdx };
    }
  }
  return null;
}

function parseCellNumber(text: string): number | null {
  const cleaned = text.replace(/[,$\s%]/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function evaluateTableFormula(formulaInput: string, editor: Editor): string {
  const raw = formulaInput.trim();
  const expr = raw.startsWith("=") ? raw.slice(1).trim().toUpperCase() : raw.toUpperCase();
  const ctx = findEnclosingTable(editor);

  const fnMatch = /^(SUM|AVERAGE|AVG|COUNT|MIN|MAX)\((ABOVE|LEFT|ALL)\)$/.exec(expr);
  if (fnMatch && ctx) {
    const [, fn, dir] = fnMatch;
    const nums: number[] = [];
    const { tableNode, rowIdx, colIdx } = ctx;

    if (dir === "ABOVE") {
      for (let r = 0; r < rowIdx; r++) {
        const row = tableNode.child(r);
        if (colIdx < row.childCount) {
          const v = parseCellNumber(row.child(colIdx).textContent);
          if (v !== null) nums.push(v);
        }
      }
    } else if (dir === "LEFT") {
      const row = tableNode.child(rowIdx);
      for (let c = 0; c < colIdx; c++) {
        const v = parseCellNumber(row.child(c).textContent);
        if (v !== null) nums.push(v);
      }
    } else {
      for (let r = 0; r < tableNode.childCount; r++) {
        const row = tableNode.child(r);
        for (let c = 0; c < row.childCount; c++) {
          if (r === rowIdx && c === colIdx) continue;
          const v = parseCellNumber(row.child(c).textContent);
          if (v !== null) nums.push(v);
        }
      }
    }

    if (fn === "COUNT") return String(nums.length);
    if (nums.length === 0) return "0";
    if (fn === "SUM") {
      const sum = nums.reduce((a, b) => a + b, 0);
      return Number.isInteger(sum) ? String(sum) : sum.toFixed(2);
    }
    if (fn === "AVERAGE" || fn === "AVG") {
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      return Number.isInteger(avg) ? String(avg) : avg.toFixed(2);
    }
    if (fn === "MIN") return String(Math.min(...nums));
    if (fn === "MAX") return String(Math.max(...nums));
  }

  // Safe numeric arithmetic fallback (e.g. =120*1.15)
  if (/^[0-9+\-*/().\s]+$/.test(expr)) {
    try {
      const val = Function(`"use strict"; return (${expr});`)() as number;
      if (typeof val === "number" && Number.isFinite(val)) {
        return Number.isInteger(val) ? String(val) : val.toFixed(2);
      }
    } catch {
      // ignore invalid math expression
    }
  }
  return "0";
}

export function sortActiveTableByColumn(editor: Editor, descending = false): boolean {
  const ctx = findEnclosingTable(editor);
  if (!ctx) return false;
  const { tableNode, tablePos, colIdx } = ctx;
  if (tableNode.childCount < 2) return false;

  const firstRow = tableNode.child(0);
  const hasHeader =
    firstRow.childCount > 0 && firstRow.child(0).type.name === "tableHeader";
  const startRow = hasHeader ? 1 : 0;
  const rows: { node: typeof firstRow; key: string }[] = [];

  for (let r = startRow; r < tableNode.childCount; r++) {
    const row = tableNode.child(r);
    const cellText =
      colIdx < row.childCount ? row.child(colIdx).textContent.trim() : "";
    rows.push({ node: row, key: cellText });
  }
  if (rows.length < 2) return false;

  rows.sort((a, b) => {
    const na = parseCellNumber(a.key);
    const nb = parseCellNumber(b.key);
    const cmp =
      na !== null && nb !== null
        ? na - nb
        : a.key.localeCompare(b.key, undefined, { sensitivity: "base" });
    return descending ? -cmp : cmp;
  });

  const newRows = hasHeader
    ? [firstRow, ...rows.map((r) => r.node)]
    : rows.map((r) => r.node);
  const newTable = tableNode.type.create(tableNode.attrs, newRows);
  const tr = editor.state.tr.replaceWith(
    tablePos,
    tablePos + tableNode.nodeSize,
    newTable
  );
  editor.view.dispatch(tr);
  return true;
}

export function convertTextToTableHtml(
  rawText: string,
  delimiter: "auto" | "tab" | "comma" | "pipe" = "auto"
): string {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return "";

  const sep =
    delimiter === "tab"
      ? "\t"
      : delimiter === "comma"
      ? ","
      : delimiter === "pipe"
      ? "|"
      : lines[0].includes("\t")
      ? "\t"
      : lines[0].includes("|")
      ? "|"
      : lines[0].includes(",")
      ? ","
      : /\s{2,}/;

  const parsedRows = lines.map((l) =>
    l
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(sep)
      .map((c) => c.trim())
  );
  const colCount = Math.max(1, ...parsedRows.map((r) => r.length));
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const header = parsedRows[0];
  while (header.length < colCount) header.push("");
  const thead = `<thead><tr>${header.map((c) => `<th><p>${esc(c)}</p></th>`).join("")}</tr></thead>`;
  const bodyRows = parsedRows.slice(1).map((r) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push("");
    return `<tr>${padded.map((c) => `<td><p>${esc(c)}</p></td>`).join("")}</tr>`;
  });
  return `<table>${thead}<tbody>${bodyRows.join("")}</tbody></table>`;
}

export function extractActiveTableWithBounds(
  editor: Editor,
  separator = "\t"
): { text: string; pos: number; size: number } | null {
  const ctx = findEnclosingTable(editor);
  if (!ctx) return null;
  const lines: string[] = [];
  for (let r = 0; r < ctx.tableNode.childCount; r++) {
    const row = ctx.tableNode.child(r);
    const cells: string[] = [];
    for (let c = 0; c < row.childCount; c++) {
      cells.push(row.child(c).textContent.replace(/\s+/g, " ").trim());
    }
    lines.push(cells.join(separator));
  }
  return {
    text: lines.join("\n"),
    pos: ctx.tablePos,
    size: ctx.tableNode.nodeSize,
  };
}

export function findParentTablePos(editor: Editor): { pos: number; attrs: Record<string, unknown> } | null {
  const ctx = findEnclosingTable(editor);
  return ctx ? { pos: ctx.tablePos, attrs: ctx.tableNode.attrs } : null;
}

/* -------------------- Smart Typography & AutoFormat -------------------- */
export function applyAutoFormatString(
  raw: string,
  settings: StudioSettings
): string {
  const prefs = settings.preferences ?? {};
  const autoCorrect = settings.autoCorrect;
  const smartQuotes = prefs.smartQuotes !== false;
  const smartDashes = prefs.smartDashes !== false;
  const autoCap = prefs.autoCapitalize !== false;
  const autoFractions = prefs.autoFractions !== false;

  let out = raw;
  if (autoCorrect) {
    out = out
      .replace(/\(c\)/gi, "©")
      .replace(/\(r\)/gi, "®")
      .replace(/\(tm\)/gi, "™")
      .replace(/-->/g, "→")
      .replace(/<--/g, "←");
  }
  if (smartDashes) {
    out = out.replace(/--/g, "—");
  }
  if (autoFractions) {
    out = out
      .replace(/\b1\/2\b/g, "½")
      .replace(/\b1\/4\b/g, "¼")
      .replace(/\b3\/4\b/g, "¾");
  }
  if (smartQuotes) {
    out = out
      .replace(/(^|[\s(\[])"([^"\n]+)"/g, "$1“$2”")
      .replace(/(^|[\s(\[])'([^'\n]+)'/g, "$1‘$2’");
  }
  if (autoCap) {
    out = out.replace(/(^|[.!?]\s+)([a-z])/g, (_, p1: string, ch: string) => p1 + ch.toUpperCase());
  }
  return out;
}

/* -------------------- Text Prediction -------------------- */
const COMMON_PHRASES = [
  "methodology",
  "conclusion",
  "introduction",
  "furthermore",
  "nevertheless",
  "subsequently",
  "constitutional",
  "bibliography",
  "manuscript",
  "မြန်မာစာပေ",
  "သုတေသန",
  "အထောက်အထား",
  "နိုင်ငံတော်",
  "ပညာရေး",
];

export function computeTextPrediction(
  beforeCursor: string,
  docText: string,
  customDictionary: string[] = []
): string | null {
  const m = /([^\s]{2,24})$/.exec(beforeCursor);
  if (!m) return null;
  const partial = m[1];
  const lower = partial.toLowerCase();

  const docWords = Array.from(
    new Set(docText.split(/\s+/).filter((w) => w.length >= 4 && w.length <= 28))
  );
  const candidates = [...customDictionary, ...COMMON_PHRASES, ...docWords];
  for (const cand of candidates) {
    const clean = cand.replace(/[.,;:!?"'()]+$/g, "");
    if (clean.length > partial.length + 1 && clean.toLowerCase().startsWith(lower)) {
      return clean.slice(partial.length);
    }
  }
  return null;
}
