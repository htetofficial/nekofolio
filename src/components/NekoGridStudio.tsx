import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Upload,
  Bold,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Table as TableIcon,
  Wand2,
  Undo2,
  Redo2,
  ArrowUpDown,
  Sigma,
  Trash2,
  AlertTriangle,
  Save,
  X,
} from "lucide-react";
import {
  colIndexToLetter,
  evaluateCellValue,
  exportNekoGridToXlsx,
  importXlsxToNekoGrid,
  parseCellRef,
  type GridCellData,
  type GridCellsMap,
} from "../services/myanmarGridFunctions";
import { detectMyanmarEncoding, zawgyiToUnicode } from "../services/myanmarEncoding";
import { studioDb } from "../persistence/incrementalStore";
import { emitCuteToast } from "./CuteFeedback";

interface NekoGridSheet {
  id: string;
  name: string;
  cells: GridCellsMap;
}

interface NekoGridWorkbook {
  id: string;
  title: string;
  sheets: NekoGridSheet[];
}

const GRID_TEMPLATES: Record<string, { label: string; workbook: NekoGridWorkbook }> = {
  "mm-demo": {
    label: "🇲🇲 Myanmar Functions Demo",
    workbook: {
      id: "nekogrid-main",
      title: "NekoGrid Myanmar Demo",
      sheets: [
        {
          id: "sheet-1",
          name: "Myanmar Functions",
          cells: {
            A1: { raw: "Item / အမျိုးအစား", bold: true, bg: "#eef2ff" },
            B1: { raw: "Input Value", bold: true, bg: "#eef2ff" },
            C1: { raw: "Formula Used", bold: true, bg: "#eef2ff" },
            D1: { raw: "Live Result", bold: true, bg: "#eef2ff" },
            A2: { raw: "Myanmar Calendar Date" },
            B2: { raw: "2026-12-01" },
            C2: { raw: "MMDATE(B2)" },
            D2: { raw: "=MMDATE(B2)" },
            A3: { raw: "Amount in Burmese Words" },
            B3: { raw: "125000" },
            C3: { raw: "MMWORDS(B3)" },
            D3: { raw: "=MMWORDS(B3)" },
            A4: { raw: "Tea Leaves (Viss → Kg)" },
            B4: { raw: "5" },
            C4: { raw: "VISS2KG(B4)" },
            D4: { raw: "=VISS2KG(B4)" },
            A5: { raw: "Budget (Myanmar Kyat)" },
            B5: { raw: "1500000" },
            C5: { raw: "MMKFORMAT(B5)" },
            D5: { raw: "=MMKFORMAT(B5)" },
            A6: { raw: "Myanmar Word Count" },
            B6: { raw: "မြန်မာစာပေနှင့် ခေတ်သစ်နည်းပညာ" },
            C6: { raw: "MMWORDCOUNT(B6)" },
            D6: { raw: "=MMWORDCOUNT(B6)" },
            A7: { raw: "Total Input Numbers", bold: true },
            B7: { raw: "=SUM(B3:B5)", bold: true },
            C7: { raw: "MMKFORMAT(B7)" },
            D7: { raw: "=MMKFORMAT(B7)", bold: true, bg: "#ecfdf5" },
          },
        },
        {
          id: "sheet-2",
          name: "Budget Sheet",
          cells: {
            A1: { raw: "Category", bold: true, bg: "#fdf2f8" },
            B1: { raw: "Amount (MMK)", bold: true, bg: "#fdf2f8" },
            C1: { raw: "Formatted (ကျပ်)", bold: true, bg: "#fdf2f8" },
            D1: { raw: "Burmese Words", bold: true, bg: "#fdf2f8" },
            A2: { raw: "Book Printing" },
            B2: { raw: "850000" },
            C2: { raw: "=MMKFORMAT(B2)" },
            D2: { raw: "=MMWORDS(B2)" },
            A3: { raw: "Cover Design" },
            B3: { raw: "300000" },
            C3: { raw: "=MMKFORMAT(B3)" },
            D3: { raw: "=MMWORDS(B3)" },
            A4: { raw: "Total", bold: true },
            B4: { raw: "=SUM(B2:B3)", bold: true },
            C4: { raw: "=MMKFORMAT(B4)", bold: true, bg: "#ecfdf5" },
            D4: { raw: "=MMWORDS(B4)", bold: true },
          },
        },
      ],
    },
  },
  inventory: {
    label: "🏪 Shop Inventory (Viss ↔ Kg)",
    workbook: {
      id: "nekogrid-main",
      title: "Myanmar Shop Inventory",
      sheets: [
        {
          id: "inv-1",
          name: "Viss Inventory",
          cells: {
            A1: { raw: "Product / ပစ္စည်း", bold: true, bg: "#fef3c7" },
            B1: { raw: "Weight (Viss / ပိဿာ)", bold: true, bg: "#fef3c7" },
            C1: { raw: "Weight (Kg)", bold: true, bg: "#fef3c7" },
            D1: { raw: "Price/Viss (MMK)", bold: true, bg: "#fef3c7" },
            E1: { raw: "Total (ကျပ်)", bold: true, bg: "#fef3c7" },
            A2: { raw: "လက်ဖက်ခြောက် (Shan Tea)" },
            B2: { raw: "12" },
            C2: { raw: "=VISS2KG(B2)" },
            D2: { raw: "18000" },
            E2: { raw: "=MMKFORMAT(B2*D2)" },
            A3: { raw: "မြေပဲဆီ (Peanut Oil)" },
            B3: { raw: "25" },
            C3: { raw: "=VISS2KG(B3)" },
            D3: { raw: "16500" },
            E3: { raw: "=MMKFORMAT(B3*D3)" },
            A4: { raw: "ကြက်သွန်နီ (Onions)" },
            B4: { raw: "40" },
            C4: { raw: "=VISS2KG(B4)" },
            D4: { raw: "4200" },
            E4: { raw: "=MMKFORMAT(B4*D4)" },
            A5: { raw: "Total Weight", bold: true },
            B5: { raw: "=SUM(B2:B4)", bold: true },
            C5: { raw: "=SUM(C2:C4)", bold: true, bg: "#ecfdf5" },
            D5: { raw: "Grand Total", bold: true },
            E5: { raw: "=MMKFORMAT(B2*D2+B3*D3+B4*D4)", bold: true, bg: "#ecfdf5" },
          },
        },
      ],
    },
  },
  grades: {
    label: "🎓 Student Gradebook",
    workbook: {
      id: "nekogrid-main",
      title: "Student Gradebook",
      sheets: [
        {
          id: "gr-1",
          name: "Grades",
          cells: {
            A1: { raw: "Student Name", bold: true, bg: "#e0f2fe" },
            B1: { raw: "Myanmar", bold: true, bg: "#e0f2fe" },
            C1: { raw: "English", bold: true, bg: "#e0f2fe" },
            D1: { raw: "Math", bold: true, bg: "#e0f2fe" },
            E1: { raw: "Average", bold: true, bg: "#e0f2fe" },
            F1: { raw: "Result", bold: true, bg: "#e0f2fe" },
            A2: { raw: "မေသဇင် (May)" },
            B2: { raw: "88" },
            C2: { raw: "92" },
            D2: { raw: "85" },
            E2: { raw: "=AVERAGE(B2:D2)" },
            F2: { raw: '=IF(E2>=80,"Distinction","Pass")' },
            A3: { raw: "အောင်ကို (Aung)" },
            B3: { raw: "74" },
            C3: { raw: "69" },
            D3: { raw: "78" },
            E3: { raw: "=AVERAGE(B3:D3)" },
            F3: { raw: '=IF(E3>=80,"Distinction","Pass")' },
            A4: { raw: "Class Average", bold: true },
            B4: { raw: "=AVERAGE(B2:B3)", bold: true },
            C4: { raw: "=AVERAGE(C2:C3)", bold: true },
            D4: { raw: "=AVERAGE(D2:D3)", bold: true },
            E4: { raw: "=AVERAGE(E2:E3)", bold: true, bg: "#ecfdf5" },
          },
        },
      ],
    },
  },
};

const MYANMAR_FUNCTION_HELP = [
  { fn: "=MMDATE(B2)", desc: "မြန်မာသက္ကရာဇ် ရက်စွဲပြောင်းရန်" },
  { fn: "=MMWORDS(B3)", desc: "ဂဏန်းမှ မြန်မာစာသားပြောင်းရန်" },
  { fn: "=VISS2KG(B4)", desc: "ပိဿာ → ကီလိုဂရမ် ပြောင်းရန်" },
  { fn: "=KG2VISS(B4)", desc: "ကီလိုဂရမ် → ပိဿာ ပြောင်းရန်" },
  { fn: "=MMKFORMAT(B5)", desc: "မြန်မာကျပ်ငွေ ပုံစံပြောင်းရန်" },
  { fn: "=ZAWGYI2UNICODE(A2)", desc: "ဇော်ဂျီ → ယူနီကုဒ် ပြောင်းရန်" },
  { fn: "=MMWORDCOUNT(B6)", desc: "မြန်မာစကားလုံး ရေတွက်ရန်" },
  { fn: "=SUM(B2:B6)", desc: "Excel Sum" },
  { fn: "=AVERAGE(B2:B6)", desc: "Excel Average" },
];

const CELL_FILL_SWATCHES = ["", "#eef2ff", "#ecfdf5", "#fef3c7", "#fdf2f8", "#fee2e2", "#e0f2fe"];

interface NekoGridStudioProps {
  onExit: () => void;
}

export function NekoGridStudio({ onExit }: NekoGridStudioProps) {
  const [workbook, setWorkbook] = useState<NekoGridWorkbook>(GRID_TEMPLATES["mm-demo"].workbook);
  const [activeSheetId, setActiveSheetId] = useState<string>("sheet-1");
  const [selectedRef, setSelectedRef] = useState<string>("D2");
  const [rowsCount, setRowsCount] = useState(26);
  const [colsCount, setColsCount] = useState(10);
  const [showFnMenu, setShowFnMenu] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);
  const [warnDismissed, setWarnDismissed] = useState(false);
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);

  const undoStackRef = useRef<NekoGridWorkbook[]>([]);
  const redoStackRef = useRef<NekoGridWorkbook[]>([]);

  // Hydrate saved workbook from IndexedDB
  useEffect(() => {
    void studioDb.spreadsheets
      .get("nekogrid-main")
      .then((rec) => {
        const data = rec?.data as NekoGridWorkbook | undefined;
        if (data?.sheets?.length) {
          setWorkbook(data);
          setActiveSheetId(data.sheets[0].id);
        }
      })
      .catch(() => undefined);
  }, []);

  // Debounced autosave to IndexedDB
  useEffect(() => {
    const t = window.setTimeout(() => {
      void studioDb.spreadsheets
        .put({
          id: workbook.id,
          title: workbook.title,
          data: workbook,
          updatedAt: Date.now(),
        })
        .catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(t);
  }, [workbook]);

  const commitWorkbookChange = useCallback(
    (updater: (prev: NekoGridWorkbook) => NekoGridWorkbook) => {
      setWorkbook((prev) => {
        undoStackRef.current = [...undoStackRef.current.slice(-29), prev];
        redoStackRef.current = [];
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    setWorkbook((cur) => {
      redoStackRef.current.push(cur);
      return prev;
    });
  }, []);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    setWorkbook((cur) => {
      undoStackRef.current.push(cur);
      return next;
    });
  }, []);

  const activeSheet =
    workbook.sheets.find((s) => s.id === activeSheetId) || workbook.sheets[0];

  const selectedCell = activeSheet.cells[selectedRef] || { raw: "" };

  const updateCell = useCallback(
    (ref: string, patch: Partial<GridCellData>) => {
      commitWorkbookChange((prev) => ({
        ...prev,
        sheets: prev.sheets.map((sh) =>
          sh.id === activeSheet.id
            ? {
                ...sh,
                cells: {
                  ...sh.cells,
                  [ref]: { ...(sh.cells[ref] || { raw: "" }), ...patch },
                },
              }
            : sh
        ),
      }));
    },
    [activeSheet.id, commitWorkbookChange]
  );

  const handleImportFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".xlsx")) {
        const res = await importXlsxToNekoGrid(file);
        commitWorkbookChange(() => ({
          id: "nekogrid-main",
          title: res.title,
          sheets: res.sheets,
        }));
        setActiveSheetId(res.sheets[0].id);
        emitCuteToast(
          "success",
          res.convertedZawgyi
            ? `Imported "${file.name}" (.xlsx) + Zawgyi → Unicode ✓`
            : `Imported Excel "${file.name}" (${res.sheets.length} sheet${res.sheets.length === 1 ? "" : "s"}) ✓`
        );
        return;
      }
      if (lower.endsWith(".json")) {
        const parsed = JSON.parse(await file.text()) as NekoGridWorkbook;
        if (parsed?.sheets?.length) {
          commitWorkbookChange(() => ({ ...parsed, id: "nekogrid-main" }));
          setActiveSheetId(parsed.sheets[0].id);
          emitCuteToast("success", `Opened NekoGrid workbook "${parsed.title}" ✓`);
          return;
        }
      }
      const text = await file.text();
      const det = detectMyanmarEncoding(text);
      const finalTxt = det.encoding === "zawgyi" ? zawgyiToUnicode(text) : text;
      const lines = finalTxt.split(/\r?\n/).filter((l) => l.length > 0);
      const nextCells: GridCellsMap = {};
      lines.forEach((line, r) => {
        const cols = line.split(lower.endsWith(".tsv") ? "\t" : ",");
        cols.forEach((val, c) => {
          const clean = val.replace(/^"|"$/g, "").trim();
          if (clean) {
            nextCells[`${colIndexToLetter(c)}${r + 1}`] = { raw: clean, bold: r === 0 };
          }
        });
      });
      const newSheetId = `sheet-${Date.now().toString(36)}`;
      const sheetName = file.name.replace(/\.[^.]+$/, "").slice(0, 24) || "Imported";
      commitWorkbookChange((prev) => ({
        ...prev,
        sheets: [...prev.sheets, { id: newSheetId, name: sheetName, cells: nextCells }],
      }));
      setActiveSheetId(newSheetId);
      setRowsCount((r) => Math.max(r, lines.length + 5));
      emitCuteToast(
        "success",
        det.encoding === "zawgyi"
          ? `Imported "${file.name}" + Zawgyi → Unicode ✓`
          : `Imported "${file.name}" into NekoGrid ✓`
      );
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Could not import spreadsheet");
    }
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleExportXlsx = useCallback(async () => {
    try {
      const blob = await exportNekoGridToXlsx(workbook.title, workbook.sheets);
      triggerDownload(blob, `${(workbook.title || "nekogrid").replace(/\s+/g, "-")}.xlsx`);
      emitCuteToast("success", "Saved Excel-compatible .xlsx workbook to Local ✓");
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "XLSX save failed");
    }
  }, [workbook]);

  const handleExportDelimited = useCallback(
    (sep: "," | "\t") => {
      const lines: string[] = [];
      for (let r = 0; r < rowsCount; r++) {
        const rowVals: string[] = [];
        let hasAny = false;
        for (let c = 0; c < colsCount; c++) {
          const ref = `${colIndexToLetter(c)}${r + 1}`;
          const v = String(evaluateCellValue(ref, activeSheet.cells));
          if (v) hasAny = true;
          rowVals.push(sep === "," ? `"${v.replace(/"/g, '""')}"` : v.replace(/\t/g, " "));
        }
        if (hasAny) lines.push(rowVals.join(sep));
      }
      const ext = sep === "," ? "csv" : "tsv";
      const mime = sep === "," ? "text/csv;charset=utf-8" : "text/tab-separated-values;charset=utf-8";
      triggerDownload(
        new Blob(["\uFEFF" + lines.join("\n")], { type: mime }),
        `${(activeSheet.name || "sheet").replace(/\s+/g, "-")}.${ext}`
      );
      emitCuteToast("success", `Saved UTF-8 .${ext.toUpperCase()} to Local ✓`);
    },
    [activeSheet, rowsCount, colsCount]
  );

  const handleExportNekoGridJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(workbook, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    triggerDownload(blob, `${(workbook.title || "nekogrid").replace(/\s+/g, "-")}.nekogrid.json`);
    emitCuteToast("success", "Saved lossless .nekogrid.json workbook to Local ✓");
  }, [workbook]);

  // Listen for Topbar Save / ⌘S / File → Save & Save As from App.tsx!
  useEffect(() => {
    const onSave = () => void handleExportXlsx();
    const onSaveAs = () => setShowSaveMenu(true);
    window.addEventListener("inkwell:grid-save", onSave);
    window.addEventListener("inkwell:grid-save-as", onSaveAs);
    return () => {
      window.removeEventListener("inkwell:grid-save", onSave);
      window.removeEventListener("inkwell:grid-save-as", onSaveAs);
    };
  }, [handleExportXlsx]);

  // AutoSum helper: sums contiguous numeric cells directly above selected cell
  const handleAutoSum = () => {
    const pos = parseCellRef(selectedRef);
    if (!pos || pos.row === 0) return;
    const colL = colIndexToLetter(pos.col);
    let startRow = pos.row;
    for (let r = pos.row - 1; r >= 0; r--) {
      const val = evaluateCellValue(`${colL}${r + 1}`, activeSheet.cells);
      if (typeof val === "number" || (typeof val === "string" && val !== "" && Number.isFinite(Number(val)))) {
        startRow = r;
      } else {
        break;
      }
    }
    if (startRow < pos.row) {
      updateCell(selectedRef, { raw: `=SUM(${colL}${startRow + 1}:${colL}${pos.row})`, bold: true });
    } else {
      updateCell(selectedRef, { raw: `=SUM(${colL}2:${colL}${Math.max(2, pos.row)})`, bold: true });
    }
  };

  // Sort active column rows 2..N ascending/descending
  const handleSortColumn = (desc = false) => {
    const pos = parseCellRef(selectedRef);
    if (!pos) return;
    const colL = colIndexToLetter(pos.col);
    const dataRows: Array<{ rowIdx: number; sortKey: string | number; rowCells: Record<number, GridCellData> }> = [];
    for (let r = 1; r < rowsCount; r++) {
      const rowCells: Record<number, GridCellData> = {};
      let hasData = false;
      for (let c = 0; c < colsCount; c++) {
        const ref = `${colIndexToLetter(c)}${r + 1}`;
        if (activeSheet.cells[ref]?.raw) {
          rowCells[c] = activeSheet.cells[ref];
          hasData = true;
        }
      }
      if (hasData) {
        dataRows.push({
          rowIdx: r,
          sortKey: evaluateCellValue(`${colL}${r + 1}`, activeSheet.cells),
          rowCells,
        });
      }
    }
    dataRows.sort((a, b) => {
      const an = Number(a.sortKey);
      const bn = Number(b.sortKey);
      const cmp =
        Number.isFinite(an) && Number.isFinite(bn) && a.sortKey !== "" && b.sortKey !== ""
          ? an - bn
          : String(a.sortKey).localeCompare(String(b.sortKey));
      return desc ? -cmp : cmp;
    });
    const nextCells: GridCellsMap = {};
    // Preserve Row 1 header
    for (let c = 0; c < colsCount; c++) {
      const hdrRef = `${colIndexToLetter(c)}1`;
      if (activeSheet.cells[hdrRef]) nextCells[hdrRef] = activeSheet.cells[hdrRef];
    }
    dataRows.forEach((item, idx) => {
      const targetRow = idx + 2;
      for (const [cStr, cellData] of Object.entries(item.rowCells)) {
        nextCells[`${colIndexToLetter(Number(cStr))}${targetRow}`] = cellData;
      }
    });
    commitWorkbookChange((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) => (s.id === activeSheet.id ? { ...s, cells: nextCells } : s)),
    }));
    emitCuteToast("info", `Sorted column ${colL} (${desc ? "Z→A" : "A→Z"}) ✓`);
  };

  // Multi-cell paste from Excel / Google Sheets (TSV)
  const handleCellPaste = (e: React.ClipboardEvent, startRef: string) => {
    const raw = e.clipboardData.getData("text/plain");
    if (!raw || (!raw.includes("\t") && !raw.includes("\n"))) return;
    e.preventDefault();
    const pos = parseCellRef(startRef);
    if (!pos) return;
    const rows = raw.replace(/\r\n/g, "\n").split("\n").filter((l, i, arr) => i < arr.length - 1 || l !== "");
    const patchMap: GridCellsMap = {};
    rows.forEach((line, rOff) => {
      line.split("\t").forEach((val, cOff) => {
        const ref = `${colIndexToLetter(pos.col + cOff)}${pos.row + rOff + 1}`;
        patchMap[ref] = { ...(activeSheet.cells[ref] || { raw: "" }), raw: val.trim() };
      });
    });
    commitWorkbookChange((prev) => ({
      ...prev,
      sheets: prev.sheets.map((sh) =>
        sh.id === activeSheet.id ? { ...sh, cells: { ...sh.cells, ...patchMap } } : sh
      ),
    }));
    setRowsCount((r) => Math.max(r, pos.row + rows.length + 4));
    emitCuteToast("success", `Pasted ${rows.length} row(s) into NekoGrid ✓`);
  };

  const colLetters = useMemo(
    () => Array.from({ length: colsCount }, (_, i) => colIndexToLetter(i)),
    [colsCount]
  );

  // Live Sheet Summary Stats for bottom status bar
  const sheetStats = useMemo(() => {
    const nums: number[] = [];
    let nonEmpty = 0;
    for (const ref of Object.keys(activeSheet.cells)) {
      if (!activeSheet.cells[ref]?.raw) continue;
      nonEmpty++;
      const v = evaluateCellValue(ref, activeSheet.cells);
      if (typeof v === "number" && Number.isFinite(v)) nums.push(v);
    }
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = nums.length ? sum / nums.length : 0;
    return { nonEmpty, numCount: nums.length, sum, avg };
  }, [activeSheet.cells]);

  return (
    <section className="nf-grid-studio" aria-label="NekoGrid Myanmar Spreadsheet Studio">
      {/* Honest Early Experimental Preview Warning Banner */}
      {!warnDismissed && (
        <div className="nf-exp-warning-bar" role="note">
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            <strong>🧪 NekoGrid · စမ်းသပ်အဆင့် (Early Experimental Preview):</strong>{" "}
            NekoGrid သည် ယခုမှ စတင်စမ်းသပ်တည်ဆောက်နေဆဲဖြစ်ပြီး NekoFolio (Word Studio) လောက်တောင် အပြည့်အစုံ အဆင်မပြေသေးပါ — အရေးကြီးဇယားများကို{" "}
            <strong>Save .XLSX / .nekogrid.json</strong> ဖြင့် စက်ထဲသို့ ပုံမှန်သိမ်းထားပေးပါ။
          </span>
          <button type="button" className="icon-btn" onClick={() => setWarnDismissed(true)} aria-label="Dismiss notice">
            <X size={13} />
          </button>
        </div>
      )}

      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <FileSpreadsheet size={16} style={{ color: "#059669" }} />
          <strong>NekoGrid</strong>
          <input
            className="nf-suite-title-input"
            value={workbook.title}
            onChange={(e) => setWorkbook((w) => ({ ...w, title: e.target.value }))}
            aria-label="Workbook Title"
          />
          <span className="nf-suite-badge exp">Experimental</span>
        </div>

        <div className="nf-dd-controls">
          <button type="button" className="nf-dd-btn" onClick={handleUndo} title="Undo">
            <Undo2 size={13} />
          </button>
          <button type="button" className="nf-dd-btn" onClick={handleRedo} title="Redo">
            <Redo2 size={13} />
          </button>

          <button
            type="button"
            className={`nf-dd-btn ${selectedCell.bold ? "active" : ""}`}
            onClick={() => updateCell(selectedRef, { bold: !selectedCell.bold })}
            title="Bold Cell"
          >
            <Bold size={13} />
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${selectedCell.align === "left" ? "active" : ""}`}
            onClick={() => updateCell(selectedRef, { align: "left" })}
            title="Align Left"
          >
            <AlignLeft size={13} />
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${selectedCell.align === "center" ? "active" : ""}`}
            onClick={() => updateCell(selectedRef, { align: "center" })}
            title="Align Center"
          >
            <AlignCenter size={13} />
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${selectedCell.align === "right" ? "active" : ""}`}
            onClick={() => updateCell(selectedRef, { align: "right" })}
            title="Align Right"
          >
            <AlignRight size={13} />
          </button>

          <div className="nf-grid-swatches" title="Cell Background Fill">
            {CELL_FILL_SWATCHES.map((hex) => (
              <button
                key={hex || "none"}
                type="button"
                className={`nf-grid-swatch ${selectedCell.bg === hex ? "active" : ""}`}
                style={{ background: hex || "transparent" }}
                onClick={() => updateCell(selectedRef, { bg: hex || undefined })}
                title={hex ? `Fill ${hex}` : "Clear Fill"}
              />
            ))}
          </div>

          <button type="button" className="nf-dd-btn" onClick={handleAutoSum} title="AutoSum column above selected cell">
            <Sigma size={13} /> Sum
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => handleSortColumn(false)} title="Sort active column A→Z">
            <ArrowUpDown size={13} /> Sort
          </button>

          <button
            type="button"
            className={`nf-dd-btn ${showFnMenu ? "active" : ""}`}
            onClick={() => setShowFnMenu((v) => !v)}
            title="Insert Myanmar & Excel Custom Functions"
          >
            <Wand2 size={13} /> fx 🇲🇲
          </button>

          <select
            className="ribbon-select"
            value=""
            onChange={(e) => {
              const tpl = GRID_TEMPLATES[e.target.value];
              if (!tpl) return;
              commitWorkbookChange(() => structuredClone(tpl.workbook));
              setActiveSheetId(tpl.workbook.sheets[0].id);
              emitCuteToast("success", `Loaded template: ${tpl.label}`);
            }}
            title="Load Starter Myanmar Spreadsheet Template"
          >
            <option value="">Templates ▾</option>
            {Object.entries(GRID_TEMPLATES).map(([id, t]) => (
              <option key={id} value={id}>
                {t.label}
              </option>
            ))}
          </select>

          <label className="nf-dd-btn" style={{ cursor: "pointer" }} title="Open .xlsx, .csv, .tsv, or .nekogrid.json">
            <Upload size={13} /> Open
            <input
              type="file"
              accept=".xlsx,.csv,.tsv,.json,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
                e.currentTarget.value = "";
              }}
            />
          </label>

          <button
            type="button"
            className="nf-dd-btn primary"
            onClick={() => setShowSaveMenu((v) => !v)}
            title="Save NekoGrid Workbook (.xlsx, .csv, .tsv, .nekogrid.json)"
          >
            <Save size={13} /> Save As ▾
          </button>

          <button type="button" className="nf-dd-btn" onClick={onExit}>
            Word
          </button>
        </div>
      </header>

      {/* Context-Aware NekoGrid Save Format Picker Bar */}
      {showSaveMenu && (
        <div className="nf-suite-save-drawer">
          <strong>Save NekoGrid Workbook to Local:</strong>
          <button
            type="button"
            className="nf-dd-btn primary"
            onClick={() => {
              void handleExportXlsx();
              setShowSaveMenu(false);
            }}
          >
            <Download size={13} /> Excel Workbook (.xlsx)
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              handleExportDelimited(",");
              setShowSaveMenu(false);
            }}
          >
            CSV Spreadsheet (.csv)
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              handleExportDelimited("\t");
              setShowSaveMenu(false);
            }}
          >
            TSV Data (.tsv)
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              handleExportNekoGridJson();
              setShowSaveMenu(false);
            }}
          >
            NekoGrid Project (.nekogrid.json)
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowSaveMenu(false)}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Formula Bar */}
      <div className="nf-grid-formula-bar">
        <span className="nf-grid-cell-addr">{selectedRef}</span>
        <span className="nf-grid-fx-tag">fx</span>
        <input
          className="nf-grid-formula-input"
          value={selectedCell.raw}
          onChange={(e) => updateCell(selectedRef, { raw: e.target.value })}
          placeholder="Type value or formula e.g. =MMDATE(B2), =MMWORDS(B3), =VISS2KG(B4), =MMKFORMAT(B5), =SUM(B2:B5)"
        />
        <span className="nf-grid-eval-preview">
          = {String(evaluateCellValue(selectedRef, activeSheet.cells))}
        </span>
      </div>

      {showFnMenu && (
        <div className="nf-grid-fn-drawer">
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
            <Sparkles size={13} /> Click a Myanmar Function to insert into cell {selectedRef}:
          </div>
          <div className="nf-grid-fn-chips">
            {MYANMAR_FUNCTION_HELP.map((item) => (
              <button
                key={item.fn}
                type="button"
                className="nf-grid-fn-chip"
                onClick={() => {
                  updateCell(selectedRef, { raw: item.fn });
                  setShowFnMenu(false);
                }}
              >
                <code>{item.fn}</code>
                <span>{item.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Spreadsheet Grid */}
      <div className="nf-grid-table-wrap">
        <table className="nf-grid-table">
          <thead>
            <tr>
              <th className="nf-grid-corner">#</th>
              {colLetters.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rowsCount }, (_, rIdx) => {
              const rowNum = rIdx + 1;
              return (
                <tr key={rowNum}>
                  <td className="nf-grid-row-hdr">{rowNum}</td>
                  {colLetters.map((col, cIdx) => {
                    const ref = `${col}${rowNum}`;
                    const cell = activeSheet.cells[ref];
                    const isSelected = selectedRef === ref;
                    const evaluated = evaluateCellValue(ref, activeSheet.cells);
                    return (
                      <td
                        key={ref}
                        className={`nf-grid-cell ${isSelected ? "selected" : ""}`}
                        style={{
                          fontWeight: cell?.bold ? 700 : 400,
                          textAlign: cell?.align || (typeof evaluated === "number" ? "right" : "left"),
                          background: cell?.bg || undefined,
                        }}
                        onClick={() => setSelectedRef(ref)}
                      >
                        {isSelected ? (
                          <input
                            className="nf-grid-cell-input"
                            autoFocus
                            value={cell?.raw || ""}
                            onChange={(e) => updateCell(ref, { raw: e.target.value })}
                            onPaste={(e) => handleCellPaste(e, ref)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === "ArrowDown") {
                                e.preventDefault();
                                setSelectedRef(`${col}${Math.min(rowsCount, rowNum + 1)}`);
                              } else if (e.key === "ArrowUp") {
                                e.preventDefault();
                                setSelectedRef(`${col}${Math.max(1, rowNum - 1)}`);
                              } else if (e.key === "Tab") {
                                e.preventDefault();
                                const delta = e.shiftKey ? -1 : 1;
                                const nextC = Math.max(0, Math.min(colsCount - 1, cIdx + delta));
                                setSelectedRef(`${colIndexToLetter(nextC)}${rowNum}`);
                              } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
                                e.preventDefault();
                                if (e.shiftKey) handleRedo();
                                else handleUndo();
                              }
                            }}
                          />
                        ) : (
                          <span className="nf-grid-cell-val">{String(evaluated)}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bottom Sheet Tabs + Live Calculation Bar */}
      <footer className="nf-grid-sheet-bar">
        <div className="nf-grid-sheet-tabs">
          {workbook.sheets.map((sh) => (
            <div key={sh.id} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
              {renamingSheetId === sh.id ? (
                <input
                  className="nf-suite-title-input"
                  style={{ minWidth: 90, padding: "3px 6px" }}
                  autoFocus
                  value={sh.name}
                  onChange={(e) =>
                    setWorkbook((w) => ({
                      ...w,
                      sheets: w.sheets.map((s) => (s.id === sh.id ? { ...s, name: e.target.value } : s)),
                    }))
                  }
                  onBlur={() => setRenamingSheetId(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === "Escape") setRenamingSheetId(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={`nf-grid-sheet-tab ${sh.id === activeSheet.id ? "active" : ""}`}
                  onClick={() => setActiveSheetId(sh.id)}
                  onDoubleClick={() => setRenamingSheetId(sh.id)}
                  title="Double-click to rename sheet"
                >
                  <TableIcon size={12} /> {sh.name}
                </button>
              )}
              {workbook.sheets.length > 1 && sh.id === activeSheet.id && (
                <button
                  type="button"
                  className="icon-btn"
                  title="Delete Sheet"
                  onClick={() => {
                    const remaining = workbook.sheets.filter((s) => s.id !== sh.id);
                    commitWorkbookChange((w) => ({ ...w, sheets: remaining }));
                    setActiveSheetId(remaining[0].id);
                  }}
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="nf-grid-sheet-add"
            onClick={() => {
              const id = `sheet-${Date.now().toString(36)}`;
              commitWorkbookChange((w) => ({
                ...w,
                sheets: [...w.sheets, { id, name: `Sheet ${w.sheets.length + 1}`, cells: {} }],
              }));
              setActiveSheetId(id);
            }}
          >
            <Plus size={12} /> Sheet
          </button>
        </div>

        <div className="nf-grid-status-metrics">
          <span>Cells: <b>{sheetStats.nonEmpty}</b></span>
          <span>Sum: <b>{sheetStats.sum.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></span>
          <span>Avg: <b>{sheetStats.avg.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></span>
          <button type="button" className="nf-dd-btn" onClick={() => setRowsCount((r) => r + 10)}>
            +10 Rows
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => setColsCount((c) => Math.min(26, c + 4))}>
            +4 Cols
          </button>
        </div>
      </footer>
    </section>
  );
}
