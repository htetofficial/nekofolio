import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import {
  colIndexToLetter,
  evaluateCellValue,
  exportNekoGridToXlsx,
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

const DEFAULT_WORKBOOK: NekoGridWorkbook = {
  id: "nekogrid-main",
  title: "NekoGrid Myanmar Demo",
  sheets: [
    {
      id: "sheet-1",
      name: "Myanmar Functions",
      cells: {
        A1: { raw: "Item / အမျိုးအစား", bold: true, bg: "#eef2ff" },
        B1: { raw: "Input Value", bold: true, bg: "#eef2ff" },
        C1: { raw: "NekoGrid Formula", bold: true, bg: "#eef2ff" },
        D1: { raw: "Live Result", bold: true, bg: "#eef2ff" },
        A2: { raw: "Myanmar Calendar Date" },
        B2: { raw: "2026-12-01" },
        C2: { raw: "=MMDATE(B2)" },
        D2: { raw: "=MMDATE(B2)" },
        A3: { raw: "Amount in Burmese Words" },
        B3: { raw: "125000" },
        C3: { raw: "=MMWORDS(B3)" },
        D3: { raw: "=MMWORDS(B3)" },
        A4: { raw: "Tea Leaves (Viss → Kg)" },
        B4: { raw: "5" },
        C4: { raw: "=VISS2KG(B4)" },
        D4: { raw: "=VISS2KG(B4)" },
        A5: { raw: "Budget (Myanmar Kyat)" },
        B5: { raw: "1500000" },
        C5: { raw: "=MMKFORMAT(B5)" },
        D5: { raw: "=MMKFORMAT(B5)" },
        A6: { raw: "Myanmar Word Count" },
        B6: { raw: "မြန်မာစာပေနှင့် ခေတ်သစ်နည်းပညာ" },
        C6: { raw: "=MMWORDCOUNT(B6)" },
        D6: { raw: "=MMWORDCOUNT(B6)" },
        A7: { raw: "Total Input Numbers" },
        B7: { raw: "=SUM(B3:B5)" },
        C7: { raw: "=MMKFORMAT(B7)" },
        D7: { raw: "=MMKFORMAT(B7)", bold: true },
      },
    },
    {
      id: "sheet-2",
      name: "Budget Sheet",
      cells: {
        A1: { raw: "Category", bold: true, bg: "#fdf2f8" },
        B1: { raw: "Amount (MMK)", bold: true, bg: "#fdf2f8" },
        C1: { raw: "Formatted", bold: true, bg: "#fdf2f8" },
        A2: { raw: "Book Printing" },
        B2: { raw: "850000" },
        C2: { raw: "=MMKFORMAT(B2)" },
        A3: { raw: "Cover Design" },
        B3: { raw: "300000" },
        C3: { raw: "=MMKFORMAT(B3)" },
        A4: { raw: "Total", bold: true },
        B4: { raw: "=SUM(B2:B3)", bold: true },
        C4: { raw: "=MMKFORMAT(B4)", bold: true },
      },
    },
  ],
};

const MYANMAR_FUNCTION_HELP = [
  { fn: "=MMDATE(A1)", desc: "မြန်မာသက္ကရာဇ် ရက်စွဲပြောင်းရန်" },
  { fn: "=MMWORDS(A1)", desc: "ဂဏန်းမှ မြန်မာစာသားပြောင်းရန်" },
  { fn: "=VISS2KG(A1)", desc: "ပိဿာ → ကီလိုဂရမ် ပြောင်းရန်" },
  { fn: "=KG2VISS(A1)", desc: "ကီလိုဂရမ် → ပိဿာ ပြောင်းရန်" },
  { fn: "=MMKFORMAT(A1)", desc: "မြန်မာကျပ်ငွေ ပုံစံပြောင်းရန်" },
  { fn: "=ZAWGYI2UNICODE(A1)", desc: "ဇော်ဂျီ → ယူနီကုဒ် ပြောင်းရန်" },
  { fn: "=MMWORDCOUNT(A1)", desc: "မြန်မာစကားလုံး ရေတွက်ရန်" },
  { fn: "=SUM(A1:A5)", desc: "Standard Excel Sum" },
];

interface NekoGridStudioProps {
  onExit: () => void;
}

export function NekoGridStudio({ onExit }: NekoGridStudioProps) {
  const [workbook, setWorkbook] = useState<NekoGridWorkbook>(DEFAULT_WORKBOOK);
  const [activeSheetId, setActiveSheetId] = useState<string>("sheet-1");
  const [selectedRef, setSelectedRef] = useState<string>("D2");
  const [rowsCount, setRowsCount] = useState(24);
  const [colsCount, setColsCount] = useState(10);
  const [showFnMenu, setShowFnMenu] = useState(false);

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
    }, 500);
    return () => window.clearTimeout(t);
  }, [workbook]);

  const activeSheet =
    workbook.sheets.find((s) => s.id === activeSheetId) || workbook.sheets[0];

  const selectedCell = activeSheet.cells[selectedRef] || { raw: "" };

  const updateCell = (ref: string, patch: Partial<{ raw: string; bold: boolean; align: "left" | "center" | "right"; bg: string }>) => {
    setWorkbook((prev) => ({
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
  };

  const handleImportCsv = async (file: File) => {
    const text = await file.text();
    const det = detectMyanmarEncoding(text);
    const finalTxt = det.encoding === "zawgyi" ? zawgyiToUnicode(text) : text;
    const lines = finalTxt.split(/\r?\n/).filter((l) => l.length > 0);
    const nextCells: GridCellsMap = {};
    lines.forEach((line, r) => {
      const cols = line.split(file.name.endsWith(".tsv") ? "\t" : ",");
      cols.forEach((val, c) => {
        const clean = val.replace(/^"|"$/g, "").trim();
        if (clean) {
          nextCells[`${colIndexToLetter(c)}${r + 1}`] = { raw: clean, bold: r === 0 };
        }
      });
    });
    const newSheetId = `sheet-${Date.now().toString(36)}`;
    const sheetName = file.name.replace(/\.[^.]+$/, "").slice(0, 24) || "Imported";
    setWorkbook((prev) => ({
      ...prev,
      sheets: [...prev.sheets, { id: newSheetId, name: sheetName, cells: nextCells }],
    }));
    setActiveSheetId(newSheetId);
    setRowsCount((r) => Math.max(r, lines.length + 5));
    emitCuteToast(
      "success",
      det.encoding === "zawgyi"
        ? `Imported "${file.name}" + Auto-Converted Zawgyi → Unicode ✓`
        : `Imported "${file.name}" into NekoGrid ✓`
    );
  };

  const handleExportXlsx = async () => {
    try {
      const blob = await exportNekoGridToXlsx(workbook.title, workbook.sheets);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(workbook.title || "nekogrid").replace(/\s+/g, "-")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      emitCuteToast("success", "Exported Excel-compatible .xlsx workbook ✓");
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "XLSX export failed");
    }
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    for (let r = 0; r < rowsCount; r++) {
      const rowVals: string[] = [];
      let hasAny = false;
      for (let c = 0; c < colsCount; c++) {
        const ref = `${colIndexToLetter(c)}${r + 1}`;
        const v = String(evaluateCellValue(ref, activeSheet.cells));
        if (v) hasAny = true;
        rowVals.push(`"${v.replace(/"/g, '""')}"`);
      }
      if (hasAny) lines.push(rowVals.join(","));
    }
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(activeSheet.name || "sheet").replace(/\s+/g, "-")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    emitCuteToast("success", "Exported UTF-8 CSV ✓");
  };

  const colLetters = useMemo(
    () => Array.from({ length: colsCount }, (_, i) => colIndexToLetter(i)),
    [colsCount]
  );

  return (
    <section className="nf-grid-studio" aria-label="NekoGrid Myanmar Spreadsheet Studio">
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
          <span className="nf-suite-badge">Myanmar Excel Engine</span>
        </div>

        <div className="nf-dd-controls">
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

          <button
            type="button"
            className={`nf-dd-btn ${showFnMenu ? "active" : ""}`}
            onClick={() => setShowFnMenu((v) => !v)}
            title="Insert Myanmar & Excel Custom Functions"
          >
            <Wand2 size={13} /> fx 🇲🇲 Functions
          </button>

          <label className="nf-dd-btn" style={{ cursor: "pointer" }} title="Import CSV / TSV">
            <Upload size={13} /> Import CSV
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportCsv(f);
                e.currentTarget.value = "";
              }}
            />
          </label>

          <button
            type="button"
            className="nf-dd-btn primary"
            onClick={() => void handleExportXlsx()}
            title="Export Excel-Compatible .xlsx Workbook (Auto-converts custom Myanmar functions)"
          >
            <Download size={13} /> Export .xlsx
          </button>
          <button type="button" className="nf-dd-btn" onClick={handleExportCsv}>
            CSV
          </button>
          <button type="button" className="nf-dd-btn" onClick={onExit}>
            Back to Word
          </button>
        </div>
      </header>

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
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                setSelectedRef(`${col}${Math.min(rowsCount, rowNum + 1)}`);
                              } else if (e.key === "Tab") {
                                e.preventDefault();
                                const nextC = Math.min(colsCount - 1, cIdx + 1);
                                setSelectedRef(`${colIndexToLetter(nextC)}${rowNum}`);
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

      {/* Bottom Sheet Tabs */}
      <footer className="nf-grid-sheet-bar">
        <div className="nf-grid-sheet-tabs">
          {workbook.sheets.map((sh) => (
            <button
              key={sh.id}
              type="button"
              className={`nf-grid-sheet-tab ${sh.id === activeSheet.id ? "active" : ""}`}
              onClick={() => setActiveSheetId(sh.id)}
            >
              <TableIcon size={12} /> {sh.name}
            </button>
          ))}
          <button
            type="button"
            className="nf-grid-sheet-add"
            onClick={() => {
              const id = `sheet-${Date.now().toString(36)}`;
              setWorkbook((w) => ({
                ...w,
                sheets: [...w.sheets, { id, name: `Sheet ${w.sheets.length + 1}`, cells: {} }],
              }));
              setActiveSheetId(id);
            }}
          >
            <Plus size={12} /> Add Sheet
          </button>
        </div>
        <div style={{ display: "inline-flex", gap: 6 }}>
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
