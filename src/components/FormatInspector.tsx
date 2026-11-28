import { memo, useEffect, useState } from "react";
import {
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Image as ImageIcon,
  Square,
  Table as TableIcon,
  BarChart3,
  FileText,
  PanelTop,
  Info,
  Accessibility,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Superscript,
  Subscript,
  Highlighter,
  RemoveFormatting,
  RotateCw,
  Crop,
  Wand2,
  Plus,
  Trash2,
  Save,
  Sparkles,
  BookUp,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  FONT_PAIRING_PRESETS,
  classifyFontMeta,
  type FontUsageZoneKey,
} from "../services/fontSystem";
import type {
  DocumentStyleDef,
  InspectorContextKind,
  PageBorder,
  PageLayoutConfig,
  PageMargins,
  PageNumberStyle,
  PageOrientation,
  PaperSize,
  SelectedObjectContext,
  StudioSettings,
  TableStylePreset,
} from "../types/studio";
import { getPaperMetric } from "../services/pagination";
import {
  DEFAULT_DOCUMENT_STYLES,
  getContrastSafePreviewColor,
} from "../services/stylesEngine";
import { TABLE_STYLE_PRESETS } from "../services/tableStyles";

export type InspectorAction =
  | { type: "toggleMark"; mark: "bold" | "italic" | "underline" | "strike" | "superscript" | "subscript" }
  | { type: "toggleSmallCaps" }
  | { type: "toggleAllCaps" }
  | { type: "changeCase"; mode: "upper" | "lower" | "title" | "sentence" | "toggle" }
  | { type: "setCharSpacing"; px: number }
  | { type: "setColor"; color: string }
  | { type: "setHighlight"; color: string }
  | { type: "clearFormatting" }
  | { type: "setAlign"; align: "left" | "center" | "right" | "justify" }
  | { type: "setIndentMm"; kind: "first" | "hanging" | "right"; mm: number }
  | { type: "insertSectionBreak"; kind: "nextPage" | "continuous" }
  | { type: "openPaperSetup" }
  | { type: "compressImage"; pos?: number; quality?: number }
  | { type: "setHeading"; level: 0 | 1 | 2 | 3 }
  | { type: "toggleList"; kind: "bullet" | "ordered" }
  | { type: "updateImage"; pos?: number; patch: Record<string, unknown> }
  | { type: "removeImageBg"; pos?: number }
  | { type: "replaceImage"; pos?: number }
  | { type: "insertShape"; title: string; styleCss?: string }
  | { type: "unwrapShape" }
  | { type: "tableCmd"; cmd: "insert" | "addRow" | "delRow" | "addCol" | "delCol" | "merge" | "split" | "header" | "delete" }
  | { type: "setTableStyle"; styleId: TableStylePreset }
  | { type: "toggleTableFlag"; flag: "bandedRows" | "bandedCols" | "firstColBold" | "totalRow" }
  | { type: "insertChart"; title: string; rows: { label: string; value: number }[] }
  | { type: "insertH1" }
  | { type: "jumpToPos"; pos: number }
  | { type: "applyStyle"; styleId: string }
  | { type: "selectStyleInstances"; styleId: string }
  | { type: "selectAllDocument" }
  | { type: "createStyle" }
  | { type: "modifyStyle"; styleId?: string }
  | { type: "openStyleQuickStudio"; styleId: string }
  | { type: "openLineSpacingStudio" }
  | { type: "openMarginStudio" }
  | { type: "openWatermarkStudio" }
  | { type: "openHeaderFooterStudio" }
  | { type: "openFootnoteStudio" }
  | { type: "toggleSyncAllTables" };

interface FormatInspectorProps {
  docTitle: string;
  authorName: string;
  wordCount: number;
  charCount: number;
  selectionCtx: SelectedObjectContext;
  settings: StudioSettings;
  fonts: string[];
  layout: PageLayoutConfig;
  a11yIssues: string[];
  docStyles?: DocumentStyleDef[];
  onChangeSettings: (patch: Partial<StudioSettings>) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onChangeDocTitle: (title: string) => void;
  onAction: (action: InspectorAction) => void;
  onSaveBackup: () => void;
  onOpenExport: () => void;
}

const SECTION_META: {
  id: InspectorContextKind;
  label: string;
  icon: typeof Type;
}[] = [
  { id: "text", label: "Text", icon: Type },
  { id: "paragraph", label: "Para", icon: AlignLeft },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "shape", label: "Shape", icon: Square },
  { id: "table", label: "Table", icon: TableIcon },
  { id: "chart", label: "Chart", icon: BarChart3 },
  { id: "page", label: "Page", icon: FileText },
  { id: "headerFooter", label: "H&F", icon: PanelTop },
  { id: "document", label: "Doc", icon: Info },
  { id: "accessibility", label: "A11y", icon: Accessibility },
];

export const FormatInspector = memo(function FormatInspector({
  docTitle,
  authorName,
  wordCount,
  charCount,
  selectionCtx,
  settings,
  fonts,
  layout,
  a11yIssues,
  docStyles,
  onChangeSettings,
  onChangeLayout,
  onChangeDocTitle,
  onAction,
  onSaveBackup,
  onOpenExport,
}: FormatInspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorContextKind>("text");
  const [autoSwitch, setAutoSwitch] = useState(true);
  const [styleSearch, setStyleSearch] = useState("");

  // Chart quick builder state
  const [chartTitle, setChartTitle] = useState("Q4 Progress Chart");
  const [chartRows, setChartRows] = useState<{ label: string; value: number }[]>([
    { label: "Chapter 1", value: 90 },
    { label: "Chapter 2", value: 65 },
    { label: "Chapter 3", value: 40 },
  ]);

  // Auto-switch based on selected object (Apple Pages contextual inspector)
  useEffect(() => {
    if (!autoSwitch) return;
    setActiveTab(selectionCtx.kind);
  }, [selectionCtx.kind, autoSwitch]);

  const imgWidthPct = (() => {
    const m = /width:\s*(\d+)%/.exec(selectionCtx.imgStyle || "");
    return m ? Number(m[1]) : 100;
  })();

  const isDarkUi =
    settings.themeAccent === "high-contrast" ||
    settings.themeMode === "dark" ||
    (settings.themeMode === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches);

  const metric = getPaperMetric(layout);

  return (
    <aside className="format-inspector">
      <div className="fi-top">
        <div className="fi-title-row">
          <span className="fi-heading">Inspector</span>
          <label className="fi-auto-toggle" title="Auto-switch on object click">
            <input
              type="checkbox"
              checked={autoSwitch}
              onChange={(e) => setAutoSwitch(e.target.checked)}
            />
            Auto ({selectionCtx.kind})
          </label>
        </div>

        <div className="fi-pills">
          {SECTION_META.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`fi-pill ${activeTab === id ? "active" : ""}`}
              onClick={() => setActiveTab(id)}
              title={label}
            >
              <Icon size={12} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="fi-body">
        {activeTab === "text" && (
          <div className="fi-section">
            <div className="fi-sec-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Paragraph &amp; Chapter Styles</span>
              <div className="diff-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ padding: "2px 6px", fontSize: 10.5 }}
                  onClick={() => onAction({ type: "createStyle" })}
                  title="Create New Style"
                >
                  + New
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ padding: "2px 6px", fontSize: 10.5 }}
                  onClick={() =>
                    onAction({
                      type: "modifyStyle",
                      styleId: selectionCtx.activeStyleId,
                    })
                  }
                  title="Modify Selected Style"
                >
                  Modify
                </button>
              </div>
            </div>

            <div className="mm-input-row" style={{ marginBottom: 6 }}>
              <input
                type="text"
                className="text-input"
                value={styleSearch}
                onChange={(e) => setStyleSearch(e.target.value)}
                placeholder="Search styles…"
                style={{ fontSize: 11, padding: "4px 7px" }}
              />
              <button
                type="button"
                className="secondary-btn"
                style={{ fontSize: 10, padding: "4px 7px", whiteSpace: "nowrap" }}
                onClick={() =>
                  onAction({
                    type: "selectStyleInstances",
                    styleId: selectionCtx.activeStyleId || "normal",
                  })
                }
                title="Select all paragraphs using current style"
              >
                Select All Style
              </button>
              <button
                type="button"
                className="secondary-btn"
                style={{ fontSize: 10, padding: "4px 7px", whiteSpace: "nowrap" }}
                onClick={() => onAction({ type: "selectAllDocument" })}
                title="Select All Document Text (⌘A)"
              >
                All
              </button>
            </div>

            <div className="fi-style-chips">
              {(docStyles ?? DEFAULT_DOCUMENT_STYLES)
                .filter((st) => {
                  const q = styleSearch.trim().toLowerCase();
                  return (
                    !q ||
                    st.name.toLowerCase().includes(q) ||
                    st.baseTag.toLowerCase().includes(q)
                  );
                })
                .map((st) => {
                  const safeColor = getContrastSafePreviewColor(st.color, isDarkUi);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`fi-style-chip ${
                        selectionCtx.activeStyleId === st.id ? "active" : ""
                      }`}
                      onClick={() => onAction({ type: "applyStyle", styleId: st.id })}
                      onDoubleClick={() =>
                        onAction({ type: "openStyleQuickStudio", styleId: st.id })
                      }
                      title={`${st.name}${st.outlineLevel > 0 ? " (Shows in Chapters)" : ""} · Click Apply · Double-click Quick Action Studio`}
                    >
                      <span className="fi-style-chip-label">
                        {st.color && (
                          <span
                            className="style-ink-dot"
                            style={{ backgroundColor: st.color }}
                            aria-hidden="true"
                          />
                        )}
                        <span
                          style={{
                            color: safeColor || undefined,
                            fontWeight: st.bold ? 700 : 500,
                            fontStyle: st.italic ? "italic" : "normal",
                          }}
                        >
                          {st.name}
                        </span>
                      </span>
                      {st.outlineLevel > 0 && <small>H{st.outlineLevel}</small>}
                    </button>
                  );
                })}
            </div>

            <div className="fi-sec-title" style={{ marginTop: 6 }}>Font System (Auto by Language &amp; Zone)</div>
            <label className="field-label">
              1-Click Font Pairing Preset
              <select
                value=""
                onChange={(e) => {
                  const preset = FONT_PAIRING_PRESETS.find((p) => p.id === e.target.value);
                  if (!preset) return;
                  onChangeSettings({
                    fontFamily: preset.latinFont,
                    myanmarFontFamily: preset.myanmarFont,
                    uiFontFamily: preset.uiFont,
                    fontZones: {
                      ui: "auto",
                      body: "auto",
                      heading: preset.headingFont,
                      quote: preset.quoteFont,
                      code: preset.codeFont,
                      cover: preset.coverFont,
                      headerFooter: preset.headerFooterFont,
                    },
                    languageFonts: {
                      myanmar: preset.myanmarFont,
                      latin: preset.latinFont,
                      cjk: "auto",
                      thai: "auto",
                    },
                  });
                }}
              >
                <option value="">Choose Font Pairing Preset…</option>
                {FONT_PAIRING_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.nameMy})
                  </option>
                ))}
              </select>
            </label>

            <div className="fi-font-grid">
              <label className="field-label fi-font-cell">
                <span>English Auto</span>
                <select
                  value={settings.languageFonts?.latin || "auto"}
                  onChange={(e) => {
                    const v = e.target.value;
                    onChangeSettings({
                      ...(v !== "auto" ? { fontFamily: v } : {}),
                      languageFonts: { ...(settings.languageFonts ?? {}), latin: v },
                    });
                  }}
                >
                  <option value="auto">Auto ({settings.fontFamily || "Charter"})</option>
                  {fonts
                    .filter((f) => classifyFontMeta(f).language === "English / Latin")
                    .map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                </select>
              </label>

              <label className="field-label fi-font-cell">
                <span>Myanmar (မြန်မာ)</span>
                <select
                  value={settings.languageFonts?.myanmar || "auto"}
                  onChange={(e) => {
                    const v = e.target.value;
                    onChangeSettings({
                      ...(v !== "auto" ? { myanmarFontFamily: v } : {}),
                      languageFonts: { ...(settings.languageFonts ?? {}), myanmar: v },
                    });
                  }}
                >
                  <option value="auto">Auto ({settings.myanmarFontFamily || "Pyidaungsu"})</option>
                  {fonts
                    .filter((f) => classifyFontMeta(f).language === "Myanmar")
                    .map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                </select>
              </label>
            </div>

            <div className="fi-font-grid">
              {(
                [
                  ["body", "Body"],
                  ["heading", "Headings"],
                  ["quote", "Quotes"],
                  ["code", "Code"],
                  ["cover", "Cover"],
                  ["headerFooter", "Hdr / Ftr"],
                  ["ui", "App UI"],
                ] as [FontUsageZoneKey, string][]
              ).map(([zk, zlabel]) => (
                <label
                  key={zk}
                  className={`field-label fi-font-cell ${zk === "ui" ? "fi-font-cell-span2" : ""}`}
                >
                  <span>{zlabel}</span>
                  <select
                    value={settings.fontZones?.[zk] || "auto"}
                    onChange={(e) => {
                      const v = e.target.value;
                      onChangeSettings({
                        ...(zk === "ui" && v !== "auto" ? { uiFontFamily: v } : {}),
                        fontZones: { ...(settings.fontZones ?? {}), [zk]: v },
                      });
                    }}
                  >
                    <option value="auto">Auto</option>
                    {fonts.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="settings-row">
              <label className="field-label" style={{ flex: 1 }}>
                Size ({settings.fontSize}px)
                <input
                  type="range"
                  min={11}
                  max={32}
                  value={settings.fontSize}
                  onChange={(e) =>
                    onChangeSettings({ fontSize: Number(e.target.value) })
                  }
                />
              </label>
              <label className="field-label" style={{ width: 90 }}>
                Tracking
                <input
                  type="number"
                  step={0.5}
                  min={-1}
                  max={6}
                  value={layout.letterSpacing}
                  onChange={(e) =>
                    onChangeLayout({ letterSpacing: Number(e.target.value) })
                  }
                />
              </label>
            </div>

            <div className="fi-btn-grid">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleMark", mark: "bold" })}
              >
                <Bold size={13} /> Bold
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleMark", mark: "italic" })}
              >
                <Italic size={13} /> Italic
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleMark", mark: "underline" })}
              >
                <Underline size={13} /> Underline
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleMark", mark: "strike" })}
              >
                <Strikethrough size={13} /> Strike
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleMark", mark: "superscript" })}
              >
                <Superscript size={13} /> Sup
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleMark", mark: "subscript" })}
              >
                <Subscript size={13} /> Sub
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleSmallCaps" })}
              >
                Small Caps
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleAllCaps" })}
              >
                ALL CAPS
              </button>
            </div>

            <div className="fi-sec-title" style={{ marginTop: 6 }}>
              Character Spacing &amp; Change Case
            </div>
            <div className="fi-btn-grid">
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setCharSpacing", px: -0.5 })}>Condensed</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setCharSpacing", px: 0 })}>Normal</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setCharSpacing", px: 1.5 })}>Expanded</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "changeCase", mode: "sentence" })}>Sentence</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "changeCase", mode: "lower" })}>lowercase</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "changeCase", mode: "upper" })}>UPPER</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "changeCase", mode: "title" })}>Title Case</button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "changeCase", mode: "toggle" })}>tOGGLE</button>
            </div>

            <div className="fi-sec-title" style={{ marginTop: 8 }}>
              Text Color & Highlight
            </div>
            <div className="fi-swatch-row">
              {["#1f2328", "#2563eb", "#db2777", "#059669", "#9333ea", "#dc2626"].map(
                (clr) => (
                  <button
                    key={clr}
                    type="button"
                    className="fi-swatch"
                    style={{ background: clr }}
                    onClick={() => onAction({ type: "setColor", color: clr })}
                    title={`Color ${clr}`}
                  />
                )
              )}
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() =>
                  onAction({ type: "setHighlight", color: "#fef08a" })
                }
              >
                <Highlighter size={12} /> Highlight
              </button>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => onAction({ type: "clearFormatting" })}
            >
              <RemoveFormatting size={13} /> Clear Text Formatting
            </button>
          </div>
        )}

        {activeTab === "paragraph" && (
          <div className="fi-section">
            <div className="fi-sec-title">Paragraph Alignment</div>
            <div className="fi-align-row">
              <button
                type="button"
                className="tb-btn"
                onClick={() => onAction({ type: "setAlign", align: "left" })}
                title="Align Left"
              >
                <AlignLeft size={14} />
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => onAction({ type: "setAlign", align: "center" })}
                title="Align Center"
              >
                <AlignCenter size={14} />
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => onAction({ type: "setAlign", align: "right" })}
                title="Align Right"
              >
                <AlignRight size={14} />
              </button>
              <button
                type="button"
                className="tb-btn"
                onClick={() => onAction({ type: "setAlign", align: "justify" })}
                title="Justify"
              >
                <AlignJustify size={14} />
              </button>
            </div>

            <div className="fi-sec-title">Paragraph Style & Lists</div>
            <div className="fi-btn-grid">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "setHeading", level: 0 })}
              >
                Body
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "setHeading", level: 1 })}
              >
                Heading 1
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "setHeading", level: 2 })}
              >
                Heading 2
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "setHeading", level: 3 })}
              >
                Heading 3
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleList", kind: "bullet" })}
              >
                • Bullets
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "toggleList", kind: "ordered" })}
              >
                1. Numbered
              </button>
            </div>

            <label className="field-label">
              Line Height ({settings.lineHeight}×)
              <input
                type="range"
                min={1.0}
                max={3.0}
                step={0.05}
                value={settings.lineHeight}
                onChange={(e) =>
                  onChangeSettings({ lineHeight: Number(e.target.value) })
                }
              />
            </label>

            <div className="fi-btn-grid">
              {[
                { v: 1.0, lbl: "1.0 Single" },
                { v: 1.15, lbl: "1.15 Word" },
                { v: 1.5, lbl: "1.5×" },
                { v: 1.618, lbl: "1.62 φ Golden" },
                { v: 1.85, lbl: "1.85 MY" },
                { v: 2.0, lbl: "2.0 Double" },
              ].map((p) => (
                <button
                  key={p.v}
                  type="button"
                  className={`ribbon-pill-btn ${Math.abs(settings.lineHeight - p.v) < 0.04 ? "active" : ""}`}
                  onClick={() => onChangeSettings({ lineHeight: p.v })}
                >
                  {p.lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="primary-btn"
              style={{ width: "100%", marginTop: 4 }}
              onClick={() => onAction({ type: "openLineSpacingStudio" })}
            >
              <Sparkles size={13} /> Line Spacing Studio (MS Word + Pro)…
            </button>

            <label className="field-label">
              Paragraph Spacing ({layout.paragraphSpacing}px)
              <input
                type="range"
                min={0}
                max={32}
                step={2}
                value={layout.paragraphSpacing}
                onChange={(e) =>
                  onChangeLayout({ paragraphSpacing: Number(e.target.value) })
                }
              />
            </label>

            <label className="toggle-row">
              <span>First-Line Book Indent</span>
              <input
                type="checkbox"
                checked={layout.firstLineIndent}
                onChange={(e) =>
                  onChangeLayout({ firstLineIndent: e.target.checked })
                }
              />
            </label>

            <label className="toggle-row">
              <span>Drop Cap First Paragraph</span>
              <input
                type="checkbox"
                checked={layout.dropCap}
                onChange={(e) => onChangeLayout({ dropCap: e.target.checked })}
              />
            </label>

            <div className="fi-sec-title" style={{ marginTop: 6 }}>
              Paragraph Indents &amp; Tab Stops
            </div>
            <div className="fi-btn-grid">
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setIndentMm", kind: "first", mm: 12 })}>
                First Line +12mm
              </button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setIndentMm", kind: "hanging", mm: 12 })}>
                Hanging 12mm
              </button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setIndentMm", kind: "right", mm: 15 })}>
                Right Indent
              </button>
              <button type="button" className="ribbon-pill-btn" onClick={() => onAction({ type: "setIndentMm", kind: "first", mm: 0 })}>
                Reset Indents
              </button>
            </div>
            <label className="field-label">
              Custom Tab Stops (mm, comma separated)
              <input
                className="text-input"
                defaultValue={(layout.customTabsMm ?? [12.7, 25.4, 50.8, 76.2]).join(", ")}
                onBlur={(e) => {
                  const vals = e.target.value
                    .split(",")
                    .map((s) => Number(s.trim()))
                    .filter((n) => Number.isFinite(n) && n > 0 && n <= 300);
                  onChangeLayout({ customTabsMm: vals });
                }}
                placeholder="12.7, 25.4, 50.8, 76.2"
              />
            </label>
          </div>
        )}

        {activeTab === "image" && (
          <div className="fi-section">
            <div className="fi-sec-title">Image Properties</div>
            {selectionCtx.imgPos === undefined ? (
              <p className="empty-hint">
                Click any image in your document to edit scale, rotation, wrap, or alt text.
              </p>
            ) : (
              <>
                <label className="field-label">
                  Width Scale ({imgWidthPct}%)
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={5}
                    value={imgWidthPct}
                    onChange={(e) =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: {
                          style: `width:${e.target.value}%;height:auto;border-radius:6px`,
                        },
                      })
                    }
                  />
                </label>

                <div className="fi-btn-grid">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: {
                          style: "float:left;margin:0 16px 12px 0;max-width:48%",
                        },
                      })
                    }
                  >
                    Float Left
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: {
                          style: "display:block;margin:12px auto;width:85%",
                        },
                      })
                    }
                  >
                    Center Block
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: {
                          style: "aspect-ratio:16/9;object-fit:cover;width:100%",
                        },
                      })
                    }
                  >
                    <Crop size={12} /> Crop 16:9
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => {
                      const next = ((selectionCtx.imgRotate ?? 0) + 90) % 360;
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: {
                          "data-rotate": next,
                          style: `transform:rotate(${next}deg);margin:20px auto;display:block`,
                        },
                      });
                    }}
                  >
                    <RotateCw size={12} /> Rotate 90°
                  </button>
                </div>

                <label className="field-label">
                  Alt Text (Accessibility)
                  <input
                    className="text-input"
                    value={selectionCtx.imgAlt ?? ""}
                    onChange={(e) =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: { alt: e.target.value },
                      })
                    }
                    placeholder="Describe this image…"
                  />
                </label>

                <div className="fi-sec-title" style={{ marginTop: 6 }}>
                  Wrap Text &amp; Free Position
                </div>
                <div className="fi-btn-grid">
                  {(
                    [
                      ["inline", "In Line"],
                      ["square-left", "Square Left"],
                      ["square-right", "Square Right"],
                      ["tight-left", "Tight Left"],
                      ["tight-right", "Tight Right"],
                      ["top-bottom", "Top & Bottom"],
                      ["behind", "Behind Text"],
                      ["front", "In Front"],
                    ] as const
                  ).map(([mode, lbl]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`ribbon-pill-btn ${(selectionCtx.imgWrap || "inline") === mode ? "active" : ""}`}
                      onClick={() =>
                        onAction({
                          type: "updateImage",
                          pos: selectionCtx.imgPos,
                          patch: { "data-wrap": mode },
                        })
                      }
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <label className="field-label">
                  Wrap Text Margin ({selectionCtx.imgWrapMargin ?? 14}px)
                  <input
                    type="range"
                    min={0}
                    max={36}
                    step={2}
                    value={selectionCtx.imgWrapMargin ?? 14}
                    onChange={(e) =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: { "data-wrap-margin": Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <button
                  type="button"
                  className="secondary-btn"
                  style={{ width: "100%" }}
                  onClick={() =>
                    onAction({
                      type: "updateImage",
                      pos: selectionCtx.imgPos,
                      patch: { "data-x": 0, "data-y": 0, "data-rotate": 0 },
                    })
                  }
                >
                  Reset Free Position &amp; Angle (0, 0)
                </button>

                <label className="field-label">
                  Picture Borders
                  <select
                    onChange={(e) =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: { "data-border": e.target.value },
                      })
                    }
                    defaultValue="none"
                  >
                    <option value="none">No Border</option>
                    <option value="thin">Thin Slate Frame</option>
                    <option value="thick">Thick Accent Frame</option>
                    <option value="dashed">Dashed Frame</option>
                    <option value="shadow">Elevated Print Shadow</option>
                  </select>
                </label>

                <label className="field-label">
                  Transparency (Opacity)
                  <input
                    type="range"
                    min={15}
                    max={100}
                    step={5}
                    defaultValue={100}
                    onChange={(e) =>
                      onAction({
                        type: "updateImage",
                        pos: selectionCtx.imgPos,
                        patch: { "data-opacity": Number(e.target.value) / 100 },
                      })
                    }
                  />
                </label>

                <div className="fi-btn-grid">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onAction({ type: "removeImageBg", pos: selectionCtx.imgPos })
                    }
                  >
                    <Wand2 size={12} /> Remove White BG
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onAction({ type: "compressImage", pos: selectionCtx.imgPos, quality: 0.68 })
                    }
                  >
                    Compress Image
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onAction({ type: "replaceImage", pos: selectionCtx.imgPos })
                    }
                  >
                    Replace…
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "shape" && (
          <div className="fi-section">
            <div className="fi-sec-title">Shape & Callout Boxes</div>
            <button
              type="button"
              className="primary-btn"
              onClick={() =>
                onAction({
                  type: "insertShape",
                  title: "Callout / Concept Box",
                })
              }
            >
              <Plus size={13} /> Insert Shape Callout Box
            </button>

            <div className="fi-sec-title" style={{ marginTop: 8 }}>
              Preset Shape Fill Styles
            </div>
            <div className="fi-btn-grid">
              {[
                { name: "Info Blue", style: "background:#eff6ff;border-left:4px solid #2563eb;padding:10px 14px;border-radius:8px" },
                { name: "Rose Note", style: "background:#fdf2f8;border-left:4px solid #db2777;padding:10px 14px;border-radius:8px" },
                { name: "Emerald Tip", style: "background:#ecfdf5;border-left:4px solid #059669;padding:10px 14px;border-radius:8px" },
                { name: "Warning Gold", style: "background:#fffbeb;border-left:4px solid #d97706;padding:10px 14px;border-radius:8px" },
              ].map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    onAction({
                      type: "insertShape",
                      title: preset.name,
                      styleCss: preset.style,
                    })
                  }
                >
                  {preset.name}
                </button>
              ))}
            </div>

            {selectionCtx.inBlockquote && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onAction({ type: "unwrapShape" })}
              >
                Remove Shape Frame (Keep Text)
              </button>
            )}
          </div>
        )}

        {activeTab === "table" && (
          <div className="fi-section">
            <div className="fi-sec-title">Table Design &amp; Layout (24 Themes)</div>
            {!selectionCtx.inTable ? (
              <button
                type="button"
                className="primary-btn"
                onClick={() => onAction({ type: "tableCmd", cmd: "insert" })}
              >
                <Plus size={13} /> Insert 3×3 Styled Table
              </button>
            ) : (
              <>
                <label className="toggle-row fi-sync-table-row" title="When OFF, each table in your document has its own independent design. Turn ON to synchronize all tables automatically.">
                  <span>
                    {layout.syncAllTablesStyle
                      ? "🔗 Sync Style Across All Tables (ON)"
                      : "🔓 Independent Table Style (This Table Only)"}
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(layout.syncAllTablesStyle)}
                    onChange={(e) =>
                      onChangeLayout({ syncAllTablesStyle: e.target.checked })
                    }
                  />
                </label>

                <label className="field-label">
                  {layout.syncAllTablesStyle
                    ? "All Tables Design (Synced · 24 Styles)"
                    : "This Table Design (Independent · 24 Styles)"}
                  <select
                    value={selectionCtx.activeTableStyle || layout.tableStyle}
                    onChange={(e) => {
                      const nextId = e.target.value as TableStylePreset;
                      onAction({ type: "setTableStyle", styleId: nextId });
                    }}
                  >
                    {TABLE_STYLE_PRESETS.map((tp) => (
                      <option key={tp.id} value={tp.id}>
                        {tp.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="fi-tbl-swatch-grid">
                  {TABLE_STYLE_PRESETS.slice(0, 12).map((tp) => (
                    <button
                      key={tp.id}
                      type="button"
                      className={`fi-tbl-mini ${(selectionCtx.activeTableStyle || layout.tableStyle) === tp.id ? "active" : ""}`}
                      onClick={() => {
                        onAction({ type: "setTableStyle", styleId: tp.id });
                      }}
                      title={tp.name}
                    >
                      <span className="fi-tbl-hdr" style={{ background: tp.headerBg }} />
                      <span className="fi-tbl-row" style={{ background: tp.bodyBg }} />
                      <span className="fi-tbl-row" style={{ background: tp.stripeBg }} />
                    </button>
                  ))}
                </div>

                <div className="fi-sec-title" style={{ marginTop: 4 }}>
                  Table Style Options
                </div>
                <div className="fi-btn-grid">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "toggleTableFlag", flag: "bandedRows" })}
                  >
                    Banded Rows
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "toggleTableFlag", flag: "bandedCols" })}
                  >
                    Banded Cols
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "toggleTableFlag", flag: "firstColBold" })}
                  >
                    First Column
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "toggleTableFlag", flag: "totalRow" })}
                  >
                    Total Row
                  </button>
                </div>

                <div className="fi-sec-title" style={{ marginTop: 4 }}>
                  Rows, Columns &amp; Cells
                </div>
                <div className="fi-btn-grid">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "addRow" })}
                  >
                    + Row
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "addCol" })}
                  >
                    + Column
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "delRow" })}
                  >
                    - Row
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "delCol" })}
                  >
                    - Column
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "merge" })}
                  >
                    Merge Cells
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "split" })}
                  >
                    Split Cell
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onAction({ type: "tableCmd", cmd: "header" })}
                  >
                    Header Row
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn danger-pill"
                    onClick={() => onAction({ type: "tableCmd", cmd: "delete" })}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "chart" && (
          <div className="fi-section">
            <div className="fi-sec-title">Chart & Data Visual Builder</div>
            <label className="field-label">
              Chart Title
              <input
                className="text-input"
                value={chartTitle}
                onChange={(e) => setChartTitle(e.target.value)}
              />
            </label>
            <div className="chart-rows-edit">
              {chartRows.map((row, idx) => (
                <div key={idx} className="chart-row-item">
                  <input
                    className="text-input"
                    value={row.label}
                    onChange={(e) =>
                      setChartRows((rs) =>
                        rs.map((r, i) =>
                          i === idx ? { ...r, label: e.target.value } : r
                        )
                      )
                    }
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="text-input"
                    style={{ width: 62, flex: "none" }}
                    value={row.value}
                    onChange={(e) =>
                      setChartRows((rs) =>
                        rs.map((r, i) =>
                          i === idx ? { ...r, value: Number(e.target.value) } : r
                        )
                      )
                    }
                  />
                </div>
              ))}
            </div>
            <div className="fi-btn-grid">
              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  setChartRows((rs) => [
                    ...rs,
                    { label: `Item ${rs.length + 1}`, value: 50 },
                  ])
                }
              >
                <Plus size={12} /> Add Bar
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  onAction({
                    type: "insertChart",
                    title: chartTitle,
                    rows: chartRows,
                  })
                }
              >
                <BarChart3 size={13} /> Insert Chart
              </button>
            </div>
          </div>
        )}

        {activeTab === "page" && (
          <div className="fi-section">
            <div className="fi-sec-title">Page Setup ({metric.label})</div>
            <div className="settings-row">
              <label className="field-label" style={{ flex: 1 }}>
                Paper Size
                <select
                  value={layout.paperSize}
                  onChange={(e) => {
                    if (e.target.value === "__more__") {
                      onAction({ type: "openPaperSetup" });
                    } else {
                      onChangeLayout({ paperSize: e.target.value as PaperSize });
                    }
                  }}
                >
                  <option value="iso-a4">A4 (210 × 297 mm)</option>
                  <option value="us-letter">Letter (8.5 × 11 in)</option>
                  <option value="us-legal">Legal (8.5 × 14 in)</option>
                  <option value="iso-a3">A3 (297 × 420 mm)</option>
                  <option value="iso-a5">A5 (148 × 210 mm)</option>
                  <option value="us-tabloid">Tabloid (11 × 17 in)</option>
                  <option value="__more__">More / Custom Sizes (80+)…</option>
                </select>
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Orientation
                <select
                  value={layout.orientation}
                  onChange={(e) =>
                    onChangeLayout({
                      orientation: e.target.value as PageOrientation,
                    })
                  }
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
            </div>

            <div className="fi-font-grid">
              <label className="field-label fi-font-cell">
                <span>Margins</span>
                <select
                  value={layout.margins}
                  onChange={(e) => {
                    const v = e.target.value as PageMargins;
                    if (v === "custom") {
                      onChangeLayout({ margins: "custom" });
                      onAction({ type: "openMarginStudio" });
                    } else {
                      onChangeLayout({ margins: v });
                    }
                  }}
                >
                  <option value="narrow">Narrow (12.7mm)</option>
                  <option value="moderate">Moderate</option>
                  <option value="normal">Normal (25.4mm)</option>
                  <option value="wide">Wide (50.8mm)</option>
                  <option value="apa">APA Academic</option>
                  <option value="book-mirror">Book Mirror</option>
                  <option value="custom">Custom 4-Side…</option>
                </select>
              </label>
              <label className="field-label fi-font-cell">
                <span>Columns</span>
                <select
                  value={layout.columns}
                  onChange={(e) =>
                    onChangeLayout({
                      columns: Number(e.target.value) as 1 | 2 | 3,
                    })
                  }
                >
                  <option value={1}>1 Column</option>
                  <option value={2}>2 Columns</option>
                  <option value={3}>3 Columns</option>
                </select>
              </label>
            </div>

            <div className="fi-btn-grid">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onAction({ type: "openMarginStudio" })}
              >
                Margin Studio (4-Side)…
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onAction({ type: "openWatermarkStudio" })}
              >
                Watermark Studio…
              </button>
            </div>

            <label className="field-label">
              Page Border
              <select
                value={layout.pageBorder}
                onChange={(e) =>
                  onChangeLayout({ pageBorder: e.target.value as PageBorder })
                }
              >
                <option value="none">None</option>
                <option value="thin">Thin Rule</option>
                <option value="double">Double Academic</option>
                <option value="rose">Accent Frame</option>
              </select>
            </label>

            <label className="field-label">
              Watermark
              <input
                className="text-input"
                value={layout.watermark}
                onChange={(e) => onChangeLayout({ watermark: e.target.value })}
                placeholder="DRAFT / CONFIDENTIAL…"
              />
            </label>

            <div className="fi-btn-grid">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onAction({ type: "openPaperSetup" })}
              >
                All 80+ Sizes &amp; Custom…
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "insertSectionBreak", kind: "nextPage" })}
              >
                Next Page Section
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onAction({ type: "insertSectionBreak", kind: "continuous" })}
              >
                Continuous Section
              </button>
            </div>

            <label className="toggle-row">
              <span>Automatic Hyphenation</span>
              <input
                type="checkbox"
                checked={Boolean(layout.hyphenation)}
                onChange={(e) =>
                  onChangeLayout({ hyphenation: e.target.checked })
                }
              />
            </label>

            <label className="toggle-row">
              <span>Show Line Numbers</span>
              <input
                type="checkbox"
                checked={layout.showLineNumbers}
                onChange={(e) =>
                  onChangeLayout({ showLineNumbers: e.target.checked })
                }
              />
            </label>

            <label className="toggle-row">
              <span>Mirror Book Margins</span>
              <input
                type="checkbox"
                checked={layout.mirrorMargins}
                onChange={(e) =>
                  onChangeLayout({ mirrorMargins: e.target.checked })
                }
              />
            </label>
          </div>
        )}

        {activeTab === "headerFooter" && (
          <div className="fi-section">
            <div className="fi-sec-title">3-Zone Headers, Footers &amp; Notes</div>

            <div className="fi-btn-grid">
              <button
                type="button"
                className="primary-btn"
                style={{ gridColumn: "1 / -1", justifyContent: "center" }}
                onClick={() => onAction({ type: "openHeaderFooterStudio" })}
              >
                <Sparkles size={13} /> Open 3-Zone Header &amp; Footer Studio…
              </button>
              <button
                type="button"
                className="secondary-btn"
                style={{ gridColumn: "1 / -1", justifyContent: "center" }}
                onClick={() => onAction({ type: "openFootnoteStudio" })}
              >
                Footnotes &amp; Endnotes Studio (⌥⌘F)…
              </button>
            </div>

            <label className="toggle-row">
              <span>Show Running Header</span>
              <input
                type="checkbox"
                checked={layout.showHeader}
                onChange={(e) =>
                  onChangeLayout({ showHeader: e.target.checked })
                }
              />
            </label>
            <div className="fi-hf-3zone-mini">
              <input
                className="text-input"
                value={layout.headerLeft ?? ""}
                onChange={(e) => onChangeLayout({ headerLeft: e.target.value })}
                placeholder="Left ({title})"
                title="Header Left Zone (supports {title}, {author}, {chapter}, {page}, {date})"
              />
              <input
                className="text-input"
                value={layout.headerCenter ?? layout.headerText ?? ""}
                onChange={(e) =>
                  onChangeLayout({ headerCenter: e.target.value, headerText: e.target.value })
                }
                placeholder="Center"
                title="Header Center Zone"
              />
              <input
                className="text-input"
                value={layout.headerRight ?? ""}
                onChange={(e) => onChangeLayout({ headerRight: e.target.value })}
                placeholder="Right ({page})"
                title="Header Right Zone"
              />
            </div>

            <label className="toggle-row">
              <span>Show Running Footer</span>
              <input
                type="checkbox"
                checked={layout.showFooter}
                onChange={(e) =>
                  onChangeLayout({ showFooter: e.target.checked })
                }
              />
            </label>
            <div className="fi-hf-3zone-mini">
              <input
                className="text-input"
                value={layout.footerLeft ?? ""}
                onChange={(e) => onChangeLayout({ footerLeft: e.target.value })}
                placeholder="Left ({author})"
                title="Footer Left Zone"
              />
              <input
                className="text-input"
                value={layout.footerCenter ?? layout.footerText ?? ""}
                onChange={(e) =>
                  onChangeLayout({ footerCenter: e.target.value, footerText: e.target.value })
                }
                placeholder="Center"
                title="Footer Center Zone"
              />
              <input
                className="text-input"
                value={layout.footerRight ?? ""}
                onChange={(e) => onChangeLayout({ footerRight: e.target.value })}
                placeholder="Right ({page}/{pages})"
                title="Footer Right Zone"
              />
            </div>

            <div className="fi-font-grid">
              <label className="field-label fi-font-cell">
                <span>Rule Divider</span>
                <select
                  value={layout.hfDividerStyle ?? "thin"}
                  onChange={(e) =>
                    onChangeLayout({
                      hfDividerStyle: e.target.value as PageLayoutConfig["hfDividerStyle"],
                    })
                  }
                >
                  <option value="none">None</option>
                  <option value="thin">Thin Rule</option>
                  <option value="double">Double Academic</option>
                  <option value="accent">Accent Color</option>
                  <option value="dashed">Dashed Soft</option>
                </select>
              </label>
              <label className="field-label fi-font-cell">
                <span>H&amp;F Size ({layout.hfFontSizePx ?? 11}px)</span>
                <input
                  type="range"
                  min={9}
                  max={14}
                  step={0.5}
                  value={layout.hfFontSizePx ?? 11}
                  onChange={(e) => onChangeLayout({ hfFontSizePx: Number(e.target.value) })}
                />
              </label>
            </div>

            <label className="toggle-row">
              <span>Show Page Numbers</span>
              <input
                type="checkbox"
                checked={layout.showPageNumbers}
                onChange={(e) =>
                  onChangeLayout({ showPageNumbers: e.target.checked })
                }
              />
            </label>

            <label className="field-label">
              Page Number Format
              <select
                value={layout.pageNumberStyle}
                onChange={(e) =>
                  onChangeLayout({
                    pageNumberStyle: e.target.value as PageNumberStyle,
                  })
                }
              >
                <option value="english">English (Page 1 of N)</option>
                <option value="burmese">မြန်မာ (စာမျက်နှာ ၁ / N)</option>
                <option value="numeric">Numeric (1 / N)</option>
              </select>
            </label>

            <label className="toggle-row">
              <span>Different First Page (Hide H&amp;F on p.1)</span>
              <input
                type="checkbox"
                checked={layout.differentFirstPage}
                onChange={(e) =>
                  onChangeLayout({ differentFirstPage: e.target.checked })
                }
              />
            </label>

            <label className="toggle-row">
              <span>Different Odd &amp; Even Pages</span>
              <input
                type="checkbox"
                checked={Boolean(layout.differentOddEvenPages)}
                onChange={(e) =>
                  onChangeLayout({ differentOddEvenPages: e.target.checked })
                }
              />
            </label>

            {layout.differentOddEvenPages && (
              <>
                <label className="field-label">
                  Odd Page Header
                  <input
                    className="text-input"
                    value={layout.oddHeaderText ?? ""}
                    onChange={(e) => onChangeLayout({ oddHeaderText: e.target.value })}
                    placeholder="Header on odd pages (1, 3, 5…)"
                  />
                </label>
                <label className="field-label">
                  Even Page Header
                  <input
                    className="text-input"
                    value={layout.evenHeaderText ?? ""}
                    onChange={(e) => onChangeLayout({ evenHeaderText: e.target.value })}
                    placeholder="Header on even pages (2, 4, 6…)"
                  />
                </label>
                <label className="field-label">
                  Even Page Footer
                  <input
                    className="text-input"
                    value={layout.evenFooterText ?? ""}
                    onChange={(e) => onChangeLayout({ evenFooterText: e.target.value })}
                    placeholder="Footer on even pages…"
                  />
                </label>
              </>
            )}
          </div>
        )}

        {activeTab === "document" && (
          <div className="fi-section">
            <div className="fi-sec-title">Document Properties</div>
            <label className="field-label">
              Document Title
              <input
                className="text-input"
                value={docTitle}
                onChange={(e) => onChangeDocTitle(e.target.value)}
              />
            </label>

            <div className="wc-table">
              <div><span>Author</span><strong>{authorName || "Author"}</strong></div>
              <div><span>Word Count</span><strong>{wordCount.toLocaleString()}</strong></div>
              <div><span>Characters</span><strong>{charCount.toLocaleString()}</strong></div>
              <div><span>Reading Time</span><strong>~{Math.max(1, Math.ceil(wordCount / 200))} min</strong></div>
              <div><span>Paper Size</span><strong>{metric.label}</strong></div>
            </div>

            <div className="fi-btn-grid">
              <button
                type="button"
                className="secondary-btn"
                onClick={onSaveBackup}
              >
                <Save size={13} /> Save Backup
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={onOpenExport}
              >
                <BookUp size={13} /> Export / Print
              </button>
            </div>
          </div>
        )}

        {activeTab === "accessibility" && (
          <div className="fi-section">
            <div className="fi-sec-title">Accessibility Inspector</div>
            <div className="a11y-list">
              {a11yIssues.length === 0 ? (
                <div className="a11y-ok">
                  <CheckCircle2 size={14} /> Document passes all structural accessibility checks!
                </div>
              ) : (
                a11yIssues.map((issue, idx) => (
                  <div key={idx} className="a11y-warn">
                    <AlertTriangle size={13} />
                    <span>{issue}</span>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => onAction({ type: "insertH1" })}
            >
              <Sparkles size={13} /> Add Main H1 Heading
            </button>

            <label className="toggle-row">
              <span>Dyslexia-Friendly Reading Font</span>
              <input
                type="checkbox"
                checked={settings.dyslexiaFont}
                onChange={(e) =>
                  onChangeSettings({ dyslexiaFont: e.target.checked })
                }
              />
            </label>

            <label className="toggle-row">
              <span>High Contrast Mode</span>
              <input
                type="checkbox"
                checked={settings.themeAccent === "high-contrast"}
                onChange={(e) =>
                  onChangeSettings({
                    themeAccent: e.target.checked ? "high-contrast" : "blue",
                  })
                }
              />
            </label>
          </div>
        )}
      </div>
    </aside>
  );
});
