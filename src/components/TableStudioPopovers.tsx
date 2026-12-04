import { memo, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Table as TableIcon, Sparkles, Grid3x3, LayoutTemplate, Check } from "lucide-react";
import {
  QUICK_TABLE_TEMPLATES,
  TABLE_STYLE_PRESETS,
  type TableStyleGroup,
  type TableStylePresetId,
} from "../services/tableStyles";

export interface TableInsertRequest {
  rows: number;
  cols: number;
  withHeaderRow: boolean;
  styleId: TableStylePresetId;
  bandedRows: boolean;
  htmlTemplate?: string;
}

interface TableInsertPopoverProps {
  pos: { top: number; left: number };
  defaultStyleId: TableStylePresetId;
  onInsert: (req: TableInsertRequest) => void;
  onOpenTextToTable?: () => void;
  onClose: () => void;
}

const GRID_MAX_ROWS = 8;
const GRID_MAX_COLS = 10;

export const TableInsertPopover = memo(function TableInsertPopover({
  pos,
  defaultStyleId,
  onInsert,
  onOpenTextToTable,
  onClose,
}: TableInsertPopoverProps) {
  const [mode, setMode] = useState<"grid" | "templates">("grid");
  const [hoverR, setHoverR] = useState(3);
  const [hoverC, setHoverC] = useState(4);
  const [customR, setCustomR] = useState(4);
  const [customC, setCustomC] = useState(4);
  const [withHeader, setWithHeader] = useState(true);
  const [bandedRows, setBandedRows] = useState(true);
  const [styleId, setStyleId] = useState<TableStylePresetId>(defaultStyleId || "modern-blue");

  const quickPresets = useMemo(
    () =>
      ["modern-blue", "academic", "emerald-press", "striped", "dark-header", "financial-double"]
        .map((id) => TABLE_STYLE_PRESETS.find((t) => t.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    []
  );

  return createPortal(
    <div
      className="table-insert-popover"
      style={{ position: "fixed", top: pos.top, left: pos.left }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="tbl-ins-head">
        <div className="tbl-ins-tabs">
          <button
            type="button"
            className={`tbl-ins-tab ${mode === "grid" ? "active" : ""}`}
            onClick={() => setMode("grid")}
          >
            <Grid3x3 size={12} /> Visual Grid
          </button>
          <button
            type="button"
            className={`tbl-ins-tab ${mode === "templates" ? "active" : ""}`}
            onClick={() => setMode("templates")}
          >
            <LayoutTemplate size={12} /> Quick Templates ({QUICK_TABLE_TEMPLATES.length})
          </button>
        </div>
        <span className="tbl-dim-badge">
          {hoverR} × {hoverC} Table
        </span>
      </div>

      {mode === "grid" ? (
        <div className="tbl-ins-body">
          <div
            className="tbl-hover-grid"
            onMouseLeave={() => {
              setHoverR(customR);
              setHoverC(customC);
            }}
          >
            {Array.from({ length: GRID_MAX_ROWS }).map((_, rIdx) => (
              <div key={rIdx} className="tbl-hover-row">
                {Array.from({ length: GRID_MAX_COLS }).map((__, cIdx) => {
                  const r = rIdx + 1;
                  const c = cIdx + 1;
                  const active = r <= hoverR && c <= hoverC;
                  const isHeader = active && withHeader && r === 1;
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      className={`tbl-hover-cell ${active ? "active" : ""} ${isHeader ? "is-hdr" : ""}`}
                      onPointerEnter={(e) => {
                        if (e.pointerType !== "mouse") return;
                        setHoverR(r);
                        setHoverC(c);
                      }}
                      onClick={() => {
                        onInsert({
                          rows: r,
                          cols: c,
                          withHeaderRow: withHeader,
                          styleId,
                          bandedRows,
                        });
                        onClose();
                      }}
                      title={`Insert ${r} × ${c} Table`}
                      aria-label={`Insert ${r} by ${c} Table`}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          <div className="tbl-ins-style-strip">
            <span className="tbl-mini-lbl">Design:</span>
            {quickPresets.map((tp) => (
              <button
                key={tp.id}
                type="button"
                className={`tbl-quick-dot ${styleId === tp.id ? "active" : ""}`}
                style={{ background: tp.headerBg, borderColor: tp.borderColor }}
                onClick={() => setStyleId(tp.id)}
                title={tp.name}
              />
            ))}
            <select
              className="ribbon-size"
              value={styleId}
              onChange={(e) => setStyleId(e.target.value as TableStylePresetId)}
              style={{ flex: 1, minWidth: 110 }}
            >
              {TABLE_STYLE_PRESETS.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="tbl-ins-custom-row">
            <label>
              Rows
              <input
                type="number"
                min={1}
                max={30}
                value={customR}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                  setCustomR(v);
                  setHoverR(Math.min(GRID_MAX_ROWS, v));
                }}
              />
            </label>
            <label>
              Cols
              <input
                type="number"
                min={1}
                max={12}
                value={customC}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                  setCustomC(v);
                  setHoverC(Math.min(GRID_MAX_COLS, v));
                }}
              />
            </label>
            <label className="tbl-chk">
              <input
                type="checkbox"
                checked={withHeader}
                onChange={(e) => setWithHeader(e.target.checked)}
              />
              Header
            </label>
            <label className="tbl-chk">
              <input
                type="checkbox"
                checked={bandedRows}
                onChange={(e) => setBandedRows(e.target.checked)}
              />
              Banded
            </label>
          </div>

          <div className="tbl-ins-footer">
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onInsert({
                  rows: customR,
                  cols: customC,
                  withHeaderRow: withHeader,
                  styleId,
                  bandedRows,
                });
                onClose();
              }}
            >
              <TableIcon size={13} /> Insert {customR} × {customC} Table
            </button>
            {onOpenTextToTable && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  onClose();
                  onOpenTextToTable();
                }}
              >
                Text → Table…
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="tbl-tpl-grid">
          {QUICK_TABLE_TEMPLATES.map((tpl) => {
            const preset = TABLE_STYLE_PRESETS.find((t) => t.id === tpl.styleId);
            return (
              <button
                key={tpl.id}
                type="button"
                className="tbl-tpl-card"
                onClick={() => {
                  onInsert({
                    rows: tpl.rows,
                    cols: tpl.cols,
                    withHeaderRow: true,
                    styleId: tpl.styleId,
                    bandedRows: true,
                    htmlTemplate: tpl.html,
                  });
                  onClose();
                }}
              >
                <div
                  className="tbl-mini-preview"
                  style={{
                    borderColor: preset?.borderColor ?? "#cbd5e1",
                    background: preset?.bodyBg ?? "#ffffff",
                  }}
                >
                  <div
                    className="tbl-mini-row hdr"
                    style={{ background: preset?.headerBg ?? "#2563eb" }}
                  >
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="tbl-mini-row" style={{ background: preset?.bodyBg ?? "#fff" }}>
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="tbl-mini-row" style={{ background: preset?.stripeBg ?? "#eff6ff" }}>
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
                <div className="tbl-tpl-copy">
                  <strong>{tpl.name}</strong>
                  <small>{tpl.description}</small>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>,
    document.body
  );
});

export interface ActiveTableFlags {
  tableStyle: TableStylePresetId;
  bandedRows: boolean;
  bandedCols: boolean;
  firstColBold: boolean;
  totalRow: boolean;
}

interface TableDesignPopoverProps {
  pos: { top: number; left: number };
  activeFlags: ActiveTableFlags;
  syncAllTables?: boolean;
  onToggleSyncAllTables?: () => void;
  onApplyStyle: (styleId: TableStylePresetId) => void;
  onToggleFlag: (flag: "bandedRows" | "bandedCols" | "firstColBold" | "totalRow") => void;
  onClose: () => void;
}

const DESIGN_GROUPS: ("All" | TableStyleGroup)[] = [
  "All",
  "Classic",
  "Modern",
  "Publishing",
  "Dark & Bold",
  "Spectrum",
];

export const TableDesignPopover = memo(function TableDesignPopover({
  pos,
  activeFlags,
  syncAllTables = false,
  onToggleSyncAllTables,
  onApplyStyle,
  onToggleFlag,
  onClose,
}: TableDesignPopoverProps) {
  const [group, setGroup] = useState<"All" | TableStyleGroup>("All");

  const filtered = useMemo(
    () =>
      group === "All"
        ? TABLE_STYLE_PRESETS
        : TABLE_STYLE_PRESETS.filter((t) => t.group === group),
    [group]
  );

  const activeName =
    TABLE_STYLE_PRESETS.find((t) => t.id === activeFlags.tableStyle)?.name ?? "Classic Grid";

  return createPortal(
    <div
      className="table-gallery-popover upgraded"
      style={{ position: "fixed", top: pos.top, left: pos.left }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="styles-pop-head">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Sparkles size={13} /> Table Design Gallery (24 Live Themes)
        </span>
        <span className="tbl-active-tag">Active: {activeName}</span>
      </div>

      <div className="tbl-flags-bar">
        {(
          [
            ["bandedRows", "Banded Rows", activeFlags.bandedRows],
            ["bandedCols", "Banded Columns", activeFlags.bandedCols],
            ["firstColBold", "First Column", activeFlags.firstColBold],
            ["totalRow", "Total Row", activeFlags.totalRow],
          ] as const
        ).map(([key, label, checked]) => (
          <button
            key={key}
            type="button"
            className={`tbl-flag-pill ${checked ? "active" : ""}`}
            onClick={() => onToggleFlag(key)}
          >
            {checked && <Check size={11} />}
            {label}
          </button>
        ))}
        {onToggleSyncAllTables && (
          <button
            type="button"
            className={`tbl-flag-pill tbl-sync-toggle ${syncAllTables ? "active" : ""}`}
            onClick={onToggleSyncAllTables}
            title={
              syncAllTables
                ? "Sync All Tables is ON — changing design updates every table in this document"
                : "Independent Table Mode — changing design updates ONLY this table"
            }
          >
            {syncAllTables ? "🔗 Sync All Tables: ON" : "🔓 This Table Only"}
          </button>
        )}
      </div>

      <div className="style-cat-pills" style={{ marginBottom: 8 }}>
        {DESIGN_GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            className={`style-cat-pill ${group === g ? "active" : ""}`}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="tbl-gallery-grid">
        {filtered.map((tp) => {
          const isAct = activeFlags.tableStyle === tp.id;
          return (
            <button
              key={tp.id}
              type="button"
              className={`tbl-swatch-card ${isAct ? "active" : ""}`}
              onClick={() => {
                onApplyStyle(tp.id);
                onClose();
              }}
              title={`Apply ${tp.name} (${tp.borderMode})`}
            >
              <div
                className={`tbl-mini-preview mode-${tp.borderMode}`}
                style={{
                  borderColor: tp.borderColor,
                  background: tp.bodyBg,
                }}
              >
                <div
                  className="tbl-mini-row hdr"
                  style={{ background: tp.headerBg, color: tp.headerFg }}
                >
                  <span style={{ background: tp.headerFg, opacity: 0.72 }} />
                  <span style={{ background: tp.headerFg, opacity: 0.52 }} />
                  <span style={{ background: tp.headerFg, opacity: 0.52 }} />
                </div>
                <div className="tbl-mini-row" style={{ background: tp.bodyBg }}>
                  <span style={{ background: tp.bodyFg, opacity: 0.3 }} />
                  <span style={{ background: tp.bodyFg, opacity: 0.22 }} />
                  <span style={{ background: tp.bodyFg, opacity: 0.22 }} />
                </div>
                <div className="tbl-mini-row" style={{ background: tp.stripeBg }}>
                  <span style={{ background: tp.bodyFg, opacity: 0.3 }} />
                  <span style={{ background: tp.bodyFg, opacity: 0.22 }} />
                  <span style={{ background: tp.bodyFg, opacity: 0.22 }} />
                </div>
              </div>
              <span className="tbl-swatch-name">{tp.name}</span>
            </button>
          );
        })}
      </div>
    </div>,
    document.body
  );
});
