import React, { useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Droplets,
  Grid,
  Image as ImageIcon,
  Italic,
  ListChecks,
  Maximize2,
  Palette,
  RefreshCw,
  RotateCcw,
  Ruler,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Underline,
  Wand2,
  X,
} from "lucide-react";
import type {
  CustomMarginsMm,
  DocumentStyleDef,
  LineSpacingConfig,
  PageLayoutConfig,
  PageMargins,
  StudioSettings,
  WatermarkConfig,
} from "../types/studio";

/* =========================================================================
   1. PRO LINE SPACING STUDIO (MS Word Parity + Beyond MS Word!)
   ========================================================================= */
interface LineSpacingStudioModalProps {
  settings: StudioSettings;
  layout: PageLayoutConfig;
  currentParaLineHeight?: string | null;
  currentParaBeforePt?: number;
  currentParaAfterPt?: number;
  onChangeSettings: (patch: Partial<StudioSettings>) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onApplyParagraphSpacing: (patch: {
    lineHeight: string | null;
    spaceBeforePt: number | null;
    spaceAfterPt: number | null;
  }) => void;
  onClose: () => void;
}

const LINE_PRESETS: {
  id: string;
  label: string;
  sub: string;
  val: number;
  beyondWord?: boolean;
}[] = [
  { id: "single", label: "1.0× Single", sub: "MS Word Standard", val: 1.0 },
  { id: "word115", label: "1.15× Modern", sub: "MS Word Default", val: 1.15 },
  { id: "onehalf", label: "1.5× Comfort", sub: "Academic Draft", val: 1.5 },
  { id: "golden", label: "1.618× Golden Ratio", sub: "Optical Harmony", val: 1.62, beyondWord: true },
  { id: "myanmar", label: "1.85× Myanmar Book", sub: "Stacked Glyph Safe", val: 1.85, beyondWord: true },
  { id: "double", label: "2.0× Double", sub: "APA / Thesis", val: 2.0 },
  { id: "poetry", label: "2.25× Airy / Poetry", sub: "Spacious Rhythm", val: 2.25, beyondWord: true },
  { id: "triple", label: "3.0× Triple", sub: "Proofreading Marks", val: 3.0 },
];

export function LineSpacingStudioModal({
  settings,
  layout,
  currentParaLineHeight,
  currentParaBeforePt = 0,
  currentParaAfterPt = 8,
  onChangeSettings,
  onChangeLayout,
  onApplyParagraphSpacing,
  onClose,
}: LineSpacingStudioModalProps) {
  const [scope, setScope] = useState<"paragraph" | "document">("document");
  const [ruleMode, setRuleMode] = useState<"multiple" | "exact" | "atleast">("multiple");
  const [multipleVal, setMultipleVal] = useState<number>(() => {
    const parsed = currentParaLineHeight ? parseFloat(currentParaLineHeight) : settings.lineHeight;
    return Number.isFinite(parsed) && parsed <= 4 ? parsed : settings.lineHeight || 1.6;
  });
  const [exactPt, setExactPt] = useState<number>(20);
  const [beforePt, setBeforePt] = useState<number>(currentParaBeforePt);
  const [afterPt, setAfterPt] = useState<number>(
    currentParaAfterPt ?? Math.round((layout.paragraphSpacing ?? 12) * 0.75)
  );

  const cfg: LineSpacingConfig = layout.lineSpacingConfig ?? {};
  const myanmarBreathing = Boolean(cfg.myanmarAutoBreathing);
  const myanmarBuffer = Number(cfg.myanmarExtraBuffer ?? 18);
  const showBaselineGrid = Boolean(cfg.showBaselineGrid);
  const baselineGridPx = Number(cfg.baselineGridPx ?? 24);
  const dontAddSame = Boolean(cfg.dontAddSpaceSameStyle);
  const keepWithNext = Boolean(cfg.keepWithNext);
  const widowOrphan = cfg.widowOrphanControl !== false;

  const updateCfg = (patch: Partial<LineSpacingConfig>) => {
    onChangeLayout({
      lineSpacingConfig: {
        ...cfg,
        ...patch,
      },
    });
  };

  const effectivePreviewLh =
    ruleMode === "multiple"
      ? `${(multipleVal + (myanmarBreathing ? myanmarBuffer / 100 : 0)).toFixed(2)}`
      : `${exactPt}pt`;

  const applyNow = () => {
    const lhStr =
      ruleMode === "multiple"
        ? String(Number(multipleVal.toFixed(2)))
        : `${exactPt}pt`;
    if (scope === "paragraph") {
      onApplyParagraphSpacing({
        lineHeight: lhStr,
        spaceBeforePt: beforePt,
        spaceAfterPt: afterPt,
      });
    } else {
      onChangeSettings({
        lineHeight:
          ruleMode === "multiple"
            ? Number(multipleVal.toFixed(2))
            : Number((exactPt / Math.max(10, settings.fontSize)).toFixed(2)),
      });
      onChangeLayout({
        paragraphSpacing: Math.round(afterPt * 1.33),
      });
      onApplyParagraphSpacing({
        lineHeight: null,
        spaceBeforePt: beforePt > 0 ? beforePt : null,
        spaceAfterPt: null,
      });
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <Sliders size={16} />
            <span>Line &amp; Paragraph Spacing Studio (MS Word + Pro)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="studio-modal-scroll">
          {/* Scope Toggle */}
          <div className="ls-scope-bar">
            <button
              type="button"
              className={scope === "document" ? "active" : ""}
              onClick={() => setScope("document")}
            >
              Whole Document
            </button>
            <button
              type="button"
              className={scope === "paragraph" ? "active" : ""}
              onClick={() => setScope("paragraph")}
            >
              Selected Paragraph Only
            </button>
          </div>

          {/* Presets Grid (MS Word + Golden Ratio + Myanmar Book) */}
          <div className="ls-section-lbl">Quick Line Spacing Presets</div>
          <div className="ls-preset-grid">
            {LINE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`ls-preset-card ${
                  ruleMode === "multiple" && Math.abs(multipleVal - p.val) < 0.04 ? "active" : ""
                } ${p.beyondWord ? "beyond-word" : ""}`}
                onClick={() => {
                  setRuleMode("multiple");
                  setMultipleVal(p.val);
                }}
              >
                <div className="ls-p-top">
                  <strong>{p.label}</strong>
                  {p.beyondWord && <span className="ls-pro-tag">✦ Pro</span>}
                </div>
                <small>{p.sub}</small>
              </button>
            ))}
          </div>

          {/* MS Word Exact / At Least / Multiple + Before/After Space */}
          <div className="ls-two-col">
            <div className="ls-box">
              <div className="ls-section-lbl">Line Spacing Rule (MS Word Parity)</div>
              <div className="ls-seg-row">
                {(
                  [
                    ["multiple", "Multiple (×)"],
                    ["atleast", "At Least (pt)"],
                    ["exact", "Exactly (pt)"],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    className={ruleMode === id ? "active" : ""}
                    onClick={() => setRuleMode(id)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {ruleMode === "multiple" ? (
                <label className="field-label" style={{ marginTop: 8 }}>
                  Line Multiplier ({multipleVal.toFixed(2)}×)
                  <input
                    type="range"
                    min={0.9}
                    max={3.0}
                    step={0.05}
                    value={multipleVal}
                    onChange={(e) => setMultipleVal(Number(e.target.value))}
                  />
                </label>
              ) : (
                <label className="field-label" style={{ marginTop: 8 }}>
                  {ruleMode === "exact" ? "Exact Height" : "Minimum Height"} ({exactPt} pt)
                  <input
                    type="range"
                    min={10}
                    max={54}
                    step={1}
                    value={exactPt}
                    onChange={(e) => setExactPt(Number(e.target.value))}
                  />
                </label>
              )}

              <div className="ls-before-after">
                <label className="field-label">
                  Space Before ({beforePt} pt)
                  <input
                    type="number"
                    min={0}
                    max={72}
                    step={2}
                    value={beforePt}
                    onChange={(e) => setBeforePt(Math.max(0, Number(e.target.value)))}
                  />
                </label>
                <label className="field-label">
                  Space After ({afterPt} pt)
                  <input
                    type="number"
                    min={0}
                    max={72}
                    step={2}
                    value={afterPt}
                    onChange={(e) => setAfterPt(Math.max(0, Number(e.target.value)))}
                  />
                </label>
              </div>
              <div className="ls-quick-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setBeforePt((v) => (v > 0 ? 0 : 10))}
                >
                  {beforePt > 0 ? "Remove Space Before" : "+ Add Space Before"}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setAfterPt((v) => (v > 0 ? 0 : 10))}
                >
                  {afterPt > 0 ? "Remove Space After" : "+ Add Space After"}
                </button>
              </div>
            </div>

            {/* Beyond MS Word Superpowers */}
            <div className="ls-box ls-beyond-box">
              <div className="ls-section-lbl">
                <Sparkles size={12} /> Beyond MS Word — Typesetter Pro
              </div>

              <label className="toggle-row">
                <span>
                  <strong>Myanmar Script Auto-Breathing</strong>
                  <small style={{ display: "block", color: "var(--text-muted)" }}>
                    Prevents stacked Burmese glyphs (္, ြ, ု, ီ) from colliding
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={myanmarBreathing}
                  onChange={(e) => updateCfg({ myanmarAutoBreathing: e.target.checked })}
                />
              </label>

              {myanmarBreathing && (
                <label className="field-label">
                  Extra Myanmar Vertical Buffer (+{myanmarBuffer}%)
                  <input
                    type="range"
                    min={8}
                    max={40}
                    step={2}
                    value={myanmarBuffer}
                    onChange={(e) => updateCfg({ myanmarExtraBuffer: Number(e.target.value) })}
                  />
                </label>
              )}

              <label className="toggle-row">
                <span>
                  <strong>
                    <Grid size={12} style={{ verticalAlign: -2 }} /> Baseline Rhythm Grid (InDesign-style)
                  </strong>
                  <small style={{ display: "block", color: "var(--text-muted)" }}>
                    Shows subtle horizontal typographic baseline guides on paper
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={showBaselineGrid}
                  onChange={(e) => updateCfg({ showBaselineGrid: e.target.checked })}
                />
              </label>

              {showBaselineGrid && (
                <label className="field-label">
                  Baseline Grid Step ({baselineGridPx}px)
                  <input
                    type="range"
                    min={16}
                    max={36}
                    step={2}
                    value={baselineGridPx}
                    onChange={(e) => updateCfg({ baselineGridPx: Number(e.target.value) })}
                  />
                </label>
              )}

              <label className="toggle-row">
                <span>Don&apos;t add space between same style</span>
                <input
                  type="checkbox"
                  checked={dontAddSame}
                  onChange={(e) => updateCfg({ dontAddSpaceSameStyle: e.target.checked })}
                />
              </label>
              <label className="toggle-row">
                <span>Keep with next &amp; Widow/Orphan control</span>
                <input
                  type="checkbox"
                  checked={keepWithNext || widowOrphan}
                  onChange={(e) =>
                    updateCfg({
                      keepWithNext: e.target.checked,
                      widowOrphanControl: e.target.checked,
                    })
                  }
                />
              </label>
            </div>
          </div>

          {/* Live Bilingual Typography Preview */}
          <div
            className={`ls-live-preview ${showBaselineGrid ? "with-grid" : ""}`}
            style={{
              ["--preview-grid-px" as string]: `${baselineGridPx}px`,
            }}
          >
            <div className="ls-prev-badge">Live Bilingual Preview · {effectivePreviewLh}</div>
            <p
              style={{
                lineHeight: effectivePreviewLh,
                marginTop: `${beforePt}pt`,
                marginBottom: `${afterPt}pt`,
              }}
            >
              မြန်မာစာလုံးပေါင်းနှင့် စာကြောင်းအကွာအဝေး ညီညာလှပမှုသည် စာဖတ်သူအတွက်
              မျက်စိအေးစေပြီး စာအုပ်အဆင့်အတန်းကို မြှင့်တင်ပေးပါသည်။
            </p>
            <p style={{ lineHeight: effectivePreviewLh, margin: 0 }}>
              Clear optical leading balances Burmese stacked vowels and English ascenders
              effortlessly across print pages and tablets.
            </p>
          </div>
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 12 }}>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary-btn" onClick={applyNow}>
            Apply Line Spacing ✨
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   2. PRO MARGIN STUDIO (Interactive 4-Side Visual Box + 7 Presets + Units)
   ========================================================================= */
interface MarginStudioModalProps {
  layout: PageLayoutConfig;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onClose: () => void;
}

const MARGIN_PRESETS: {
  id: PageMargins;
  label: string;
  desc: string;
  mm: CustomMarginsMm;
  mirror?: boolean;
  gutter?: number;
}[] = [
  { id: "normal", label: "Normal", desc: "25.4 mm (1.0 in) all sides", mm: { top: 25.4, bottom: 25.4, left: 25.4, right: 25.4 } },
  { id: "narrow", label: "Narrow", desc: "12.7 mm (0.5 in) all sides", mm: { top: 12.7, bottom: 12.7, left: 12.7, right: 12.7 } },
  { id: "moderate", label: "Moderate", desc: "25.4 top/bot · 19.1 left/right", mm: { top: 25.4, bottom: 25.4, left: 19.1, right: 19.1 } },
  { id: "wide", label: "Wide", desc: "25.4 top/bot · 36.0 left/right", mm: { top: 25.4, bottom: 25.4, left: 36, right: 36 } },
  { id: "apa", label: "APA / Thesis Binding", desc: "38.1 mm left binding · 25.4 others", mm: { top: 25.4, bottom: 25.4, left: 38.1, right: 25.4 }, gutter: 6 },
  { id: "book-mirror", label: "Book Mirror Spread", desc: "Inside 28mm · Outside 18mm", mm: { top: 22, bottom: 24, left: 28, right: 18 }, mirror: true, gutter: 8 },
];

export function MarginStudioModal({
  layout,
  onChangeLayout,
  onClose,
}: MarginStudioModalProps) {
  const [unit, setUnit] = useState<"mm" | "in" | "cm">(layout.marginUnit ?? "mm");
  const initialMm =
    layout.customMarginsMm ??
    MARGIN_PRESETS.find((p) => p.id === layout.margins)?.mm ?? {
      top: 25.4,
      bottom: 25.4,
      left: 25.4,
      right: 25.4,
    };

  const [marginsMm, setMarginsMm] = useState<CustomMarginsMm>(initialMm);
  const [presetId, setPresetId] = useState<PageMargins>(layout.margins);
  const [mirror, setMirror] = useState<boolean>(Boolean(layout.mirrorMargins));
  const [gutterMm, setGutterMm] = useState<number>(layout.gutterWidthMm ?? 0);
  const [bleedMm, setBleedMm] = useState<number>(layout.bleedMm ?? 0);

  const fmtVal = (mm: number) =>
    unit === "in"
      ? (mm / 25.4).toFixed(2)
      : unit === "cm"
      ? (mm / 10).toFixed(2)
      : mm.toFixed(1);

  const parseInputToMm = (raw: number) => {
    if (!Number.isFinite(raw)) return 10;
    const mm = unit === "in" ? raw * 25.4 : unit === "cm" ? raw * 10 : raw;
    return Math.max(4, Math.min(80, Number(mm.toFixed(1))));
  };

  const setSide = (side: keyof CustomMarginsMm, mmVal: number) => {
    setPresetId("custom");
    setMarginsMm((prev) => ({ ...prev, [side]: mmVal }));
  };

  const applyMargins = () => {
    onChangeLayout({
      margins: presetId,
      customMarginsMm: marginsMm,
      marginUnit: unit,
      mirrorMargins: mirror,
      gutterWidthMm: gutterMm,
      bleedMm,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <Ruler size={16} />
            <span>Margin &amp; Binding Studio</span>
          </div>
          <div className="ls-seg-row" style={{ marginRight: 8 }}>
            {(["mm", "in", "cm"] as const).map((u) => (
              <button
                key={u}
                type="button"
                className={unit === u ? "active" : ""}
                onClick={() => setUnit(u)}
              >
                {u}
              </button>
            ))}
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="studio-modal-scroll">
          <div className="margin-studio-grid">
            {/* Left: Presets + 4-Side Sliders */}
            <div className="margin-controls-col">
              <div className="ls-section-lbl">Pro Presets</div>
              <div className="margin-preset-list">
                {MARGIN_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`margin-preset-btn ${presetId === p.id ? "active" : ""}`}
                    onClick={() => {
                      setPresetId(p.id);
                      setMarginsMm(p.mm);
                      if (p.mirror !== undefined) setMirror(p.mirror);
                      if (p.gutter !== undefined) setGutterMm(p.gutter);
                    }}
                  >
                    <strong>{p.label}</strong>
                    <small>{p.desc}</small>
                  </button>
                ))}
              </div>

              <div className="ls-section-lbl" style={{ marginTop: 10 }}>
                Custom 4-Side Margins ({unit})
              </div>
              <div className="margin-4-grid">
                {(["top", "bottom", "left", "right"] as const).map((side) => (
                  <label key={side} className="field-label">
                    {side[0].toUpperCase() + side.slice(1)} ({fmtVal(marginsMm[side])} {unit})
                    <input
                      type="number"
                      step={unit === "in" ? 0.1 : unit === "cm" ? 0.2 : 1}
                      value={Number(fmtVal(marginsMm[side]))}
                      onChange={(e) => setSide(side, parseInputToMm(Number(e.target.value)))}
                    />
                    <input
                      type="range"
                      min={5}
                      max={65}
                      step={1}
                      value={marginsMm[side]}
                      onChange={(e) => setSide(side, Number(e.target.value))}
                    />
                  </label>
                ))}
              </div>

              <div className="margin-4-grid" style={{ marginTop: 6 }}>
                <label className="field-label">
                  Binding Gutter ({fmtVal(gutterMm)} {unit})
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={gutterMm}
                    onChange={(e) => setGutterMm(Number(e.target.value))}
                  />
                </label>
                <label className="field-label">
                  Print Bleed ({fmtVal(bleedMm)} {unit})
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={bleedMm}
                    onChange={(e) => setBleedMm(Number(e.target.value))}
                  />
                </label>
              </div>
              <label className="toggle-row" style={{ marginTop: 6 }}>
                <span>Mirror Margins (Inside / Outside Book Spread)</span>
                <input
                  type="checkbox"
                  checked={mirror}
                  onChange={(e) => setMirror(e.target.checked)}
                />
              </label>
            </div>

            {/* Right: Interactive Live Paper Box Diagram */}
            <div className="margin-visual-col">
              <div className="margin-paper-diagram">
                <div
                  className="mpd-gutter"
                  style={{ width: `${Math.min(28, gutterMm * 1.1)}px` }}
                />
                <div
                  className="mpd-content-box"
                  style={{
                    top: `${Math.min(32, marginsMm.top * 0.72)}%`,
                    bottom: `${Math.min(32, marginsMm.bottom * 0.72)}%`,
                    left: `${Math.min(35, (marginsMm.left + gutterMm) * 0.75)}%`,
                    right: `${Math.min(35, marginsMm.right * 0.75)}%`,
                  }}
                >
                  <div className="mpd-line w80" />
                  <div className="mpd-line" />
                  <div className="mpd-line" />
                  <div className="mpd-line w60" />
                  <div className="mpd-gap" />
                  <div className="mpd-line" />
                  <div className="mpd-line w75" />
                </div>
                <span className="mpd-tag top">{fmtVal(marginsMm.top)}{unit}</span>
                <span className="mpd-tag bottom">{fmtVal(marginsMm.bottom)}{unit}</span>
                <span className="mpd-tag left">{fmtVal(marginsMm.left)}{unit}</span>
                <span className="mpd-tag right">{fmtVal(marginsMm.right)}{unit}</span>
              </div>
              <div className="mpd-summary">
                <strong>Printable Content Area (A4 Ref)</strong>
                <span>
                  Width: {fmtVal(Math.max(40, 210 - marginsMm.left - marginsMm.right - gutterMm))} {unit} · Height:{" "}
                  {fmtVal(Math.max(60, 297 - marginsMm.top - marginsMm.bottom))} {unit}
                </span>
                <small>Tip: You can also drag the margin markers on the top ruler!</small>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 12 }}>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary-btn" onClick={applyMargins}>
            Apply Margins
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   3. PRO WATERMARK STUDIO (Text + Image Logo + Tiled + Angle + Opacity)
   ========================================================================= */
interface WatermarkStudioModalProps {
  layout: PageLayoutConfig;
  fonts: string[];
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onClose: () => void;
}

const WATERMARK_PRESETS = [
  { label: "DRAFT", text: "DRAFT", color: "#64748b", angle: -45 },
  { label: "CONFIDENTIAL", text: "CONFIDENTIAL", color: "#dc2626", angle: -45 },
  { label: "DO NOT COPY", text: "DO NOT COPY", color: "#e11d48", angle: -45 },
  { label: "SAMPLE", text: "SAMPLE", color: "#2563eb", angle: -35 },
  { label: "မူကြမ်း", text: "မူကြမ်း", color: "#7c3aed", angle: -35 },
  { label: "လျှို့ဝှက်", text: "လျှို့ဝှက်", color: "#be123c", angle: -40 },
  { label: "မိတ္တူမကူးရ", text: "မိတ္တူမကူးရ", color: "#0f766e", angle: -40 },
  { label: "🌸 Original", text: "🌸 NekoFolio Original", color: "#db2777", angle: -30 },
];

export function WatermarkStudioModal({
  layout,
  fonts,
  onChangeLayout,
  onClose,
}: WatermarkStudioModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const existing = layout.watermarkConfig ?? {};
  const [enabled, setEnabled] = useState<boolean>(
    existing.enabled !== undefined ? existing.enabled : Boolean(layout.watermark)
  );
  const [mode, setMode] = useState<"text" | "image">(existing.mode ?? "text");
  const [text, setText] = useState<string>(existing.text || layout.watermark || "DRAFT");
  const [imageUrl, setImageUrl] = useState<string>(existing.imageUrl || "");
  const [fontFamily, setFontFamily] = useState<string>(existing.fontFamily || "Pyidaungsu");
  const [fontSizePx, setFontSizePx] = useState<number>(existing.fontSizePx ?? 64);
  const [color, setColor] = useState<string>(existing.color || "#64748b");
  const [opacity, setOpacity] = useState<number>(existing.opacity ?? 0.14);
  const [angle, setAngle] = useState<number>(existing.angle ?? -38);
  const [tiled, setTiled] = useState<boolean>(Boolean(existing.tiled));
  const [inFront, setInFront] = useState<boolean>(Boolean(existing.inFront));
  const [skipFirstPage, setSkipFirstPage] = useState<boolean>(Boolean(existing.skipFirstPage));

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
        setMode("image");
        setEnabled(true);
      }
    };
    reader.readAsDataURL(f);
  };

  const applyWatermark = () => {
    const nextCfg: WatermarkConfig = {
      enabled,
      mode,
      text: text.trim(),
      imageUrl,
      fontFamily,
      fontSizePx,
      color,
      opacity,
      angle,
      tiled,
      inFront,
      skipFirstPage,
    };
    onChangeLayout({
      watermark: enabled && mode === "text" ? text.trim() : enabled ? "IMAGE" : "",
      watermarkConfig: nextCfg,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <Droplets size={16} />
            <span>Watermark Studio (Text, Image Logo &amp; Tiled Pattern)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="studio-modal-scroll">
          <div className="wm-studio-grid">
            <div className="wm-controls-col">
              <div className="ls-seg-row">
                <button
                  type="button"
                  className={!enabled ? "active" : ""}
                  onClick={() => setEnabled(false)}
                >
                  None
                </button>
                <button
                  type="button"
                  className={enabled && mode === "text" ? "active" : ""}
                  onClick={() => {
                    setEnabled(true);
                    setMode("text");
                  }}
                >
                  <Type size={12} /> Text Watermark
                </button>
                <button
                  type="button"
                  className={enabled && mode === "image" ? "active" : ""}
                  onClick={() => {
                    setEnabled(true);
                    setMode("image");
                  }}
                >
                  <ImageIcon size={12} /> Image / Logo
                </button>
              </div>

              {enabled && mode === "text" && (
                <>
                  <div className="wm-preset-chips">
                    {WATERMARK_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className={`wm-chip ${text === p.text ? "active" : ""}`}
                        onClick={() => {
                          setText(p.text);
                          setColor(p.color);
                          setAngle(p.angle);
                          setEnabled(true);
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <label className="field-label">
                    Watermark Text (EN / မြန်မာ)
                    <input
                      className="text-input"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="CONFIDENTIAL / မူကြမ်း…"
                    />
                  </label>

                  <div className="margin-4-grid">
                    <label className="field-label">
                      Font Family
                      <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
                        <option value="Pyidaungsu">Pyidaungsu</option>
                        <option value="Padauk">Padauk</option>
                        <option value="Georgia">Georgia</option>
                        <option value="Charter">Charter</option>
                        <option value="Helvetica Neue">Helvetica Neue</option>
                        {fonts.slice(0, 12).map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      Color
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input
                          type="color"
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          style={{ width: 34, height: 28, padding: 1 }}
                        />
                        {["#64748b", "#dc2626", "#2563eb", "#db2777", "#7c3aed"].map((c) => (
                          <button
                            key={c}
                            type="button"
                            className="mini-clr-dot"
                            style={{ background: c }}
                            onClick={() => setColor(c)}
                          />
                        ))}
                      </div>
                    </label>
                  </div>

                  <label className="field-label">
                    Size ({fontSizePx}px)
                    <input
                      type="range"
                      min={24}
                      max={120}
                      step={2}
                      value={fontSizePx}
                      onChange={(e) => setFontSizePx(Number(e.target.value))}
                    />
                  </label>
                </>
              )}

              {enabled && mode === "image" && (
                <div className="wm-img-upload">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImagePick}
                    hidden
                  />
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => fileRef.current?.click()}
                  >
                    <ImageIcon size={13} /> Choose Logo / Stamp Image (PNG / SVG / JPG)
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => setImageUrl("")}
                    >
                      Clear Image
                    </button>
                  )}
                </div>
              )}

              {enabled && (
                <>
                  <div className="margin-4-grid">
                    <label className="field-label">
                      Opacity ({Math.round(opacity * 100)}%)
                      <input
                        type="range"
                        min={0.04}
                        max={0.55}
                        step={0.02}
                        value={opacity}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                      />
                    </label>
                    <label className="field-label">
                      Angle ({angle}°)
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        step={5}
                        value={angle}
                        onChange={(e) => setAngle(Number(e.target.value))}
                      />
                    </label>
                  </div>

                  <div className="ls-quick-actions">
                    <button type="button" className="secondary-btn" onClick={() => setAngle(-45)}>
                      Diagonal (-45°)
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => setAngle(0)}>
                      Horizontal (0°)
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => setAngle(45)}>
                      Reverse (+45°)
                    </button>
                  </div>

                  <label className="toggle-row">
                    <span>Repeat Tiled Security Pattern (Grid across page)</span>
                    <input
                      type="checkbox"
                      checked={tiled}
                      onChange={(e) => setTiled(e.target.checked)}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Place In Front of Text (Stamp Overlay)</span>
                    <input
                      type="checkbox"
                      checked={inFront}
                      onChange={(e) => setInFront(e.target.checked)}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Skip First / Cover Page</span>
                    <input
                      type="checkbox"
                      checked={skipFirstPage}
                      onChange={(e) => setSkipFirstPage(e.target.checked)}
                    />
                  </label>
                </>
              )}
            </div>

            {/* Right: Live Page Watermark Preview */}
            <div className="wm-preview-col">
              <div className="wm-mini-paper">
                <div className="wm-mock-lines">
                  <div className="mpd-line w60" />
                  <div className="mpd-line" />
                  <div className="mpd-line" />
                  <div className="mpd-line w80" />
                  <div className="mpd-gap" />
                  <div className="mpd-line" />
                  <div className="mpd-line w75" />
                  <div className="mpd-line" />
                </div>
                {enabled && (
                  <div
                    className={`wm-mini-layer ${tiled ? "is-tiled" : ""}`}
                    style={{ opacity, zIndex: inFront ? 5 : 1 }}
                  >
                    {mode === "image" && imageUrl ? (
                      <img
                        src={imageUrl}
                        alt="Watermark preview"
                        style={{
                          maxWidth: tiled ? "46%" : "68%",
                          transform: `rotate(${angle}deg)`,
                        }}
                      />
                    ) : tiled ? (
                      <div className="wm-tiled-preview">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <span
                            key={idx}
                            style={{
                              color,
                              fontFamily: `"${fontFamily}", "Pyidaungsu", sans-serif`,
                              fontSize: `${Math.max(10, Math.round(fontSizePx * 0.24))}px`,
                              transform: `rotate(${angle}deg)`,
                            }}
                          >
                            {text || "DRAFT"}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span
                        style={{
                          color,
                          fontFamily: `"${fontFamily}", "Pyidaungsu", sans-serif`,
                          fontSize: `${Math.max(14, Math.round(fontSizePx * 0.34))}px`,
                          fontWeight: 800,
                          transform: `rotate(${angle}deg)`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {text || "DRAFT"}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <small style={{ color: "var(--text-muted)", textAlign: "center" }}>
                {enabled ? `${tiled ? "Tiled" : "Centered"} · ${Math.round(opacity * 100)}% opacity · ${angle}°` : "Watermark disabled"}
              </small>
            </div>
          </div>
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onChangeLayout({ watermark: "", watermarkConfig: { enabled: false } });
              onClose();
            }}
          >
            Remove Watermark
          </button>
          <button type="button" className="primary-btn" onClick={applyWatermark}>
            Apply Watermark ✨
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   4. STYLE DOUBLE-CLICK QUICK STUDIO (Instant Tweaks + Update to Match + Select All)
   ========================================================================= */
interface StyleQuickActionModalProps {
  styleDef: DocumentStyleDef;
  instanceCount: number;
  onApplyToSelection: (st: DocumentStyleDef) => void;
  onSelectAllInstances: (styleId: string) => void;
  onUpdateStyleLive: (updated: DocumentStyleDef) => void;
  onUpdateToMatchSelection: (styleId: string) => void;
  onOpenFullEditor: (st: DocumentStyleDef) => void;
  onDuplicateStyle: (st: DocumentStyleDef) => void;
  onResetOrDelete: (st: DocumentStyleDef) => void;
  onClose: () => void;
}

const QUICK_INK_COLORS = [
  "#0f172a",
  "#1e3a8a",
  "#be185d",
  "#7c3aed",
  "#047857",
  "#b45309",
  "#dc2626",
  "#475569",
];

export function StyleQuickActionModal({
  styleDef,
  instanceCount,
  onApplyToSelection,
  onSelectAllInstances,
  onUpdateStyleLive,
  onUpdateToMatchSelection,
  onOpenFullEditor,
  onDuplicateStyle,
  onResetOrDelete,
  onClose,
}: StyleQuickActionModalProps) {
  const [draft, setDraft] = useState<DocumentStyleDef>({ ...styleDef });

  const patchDraft = (patch: Partial<DocumentStyleDef>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    onUpdateStyleLive(next);
  };

  const previewCss = useMemo<React.CSSProperties>(
    () => ({
      fontFamily: draft.fontFamily ? `"${draft.fontFamily}", "Pyidaungsu", serif` : undefined,
      fontSize: `${Math.max(12, Math.min(28, draft.fontSizePt * 1.2))}px`,
      fontWeight: draft.bold ? 700 : 400,
      fontStyle: draft.italic ? "italic" : "normal",
      textDecoration: draft.underline ? "underline" : "none",
      color: draft.color || "var(--text)",
      backgroundColor: draft.backgroundColor || undefined,
      borderLeft: draft.borderLeft || undefined,
      textAlign: draft.textAlign || "left",
      lineHeight: draft.lineHeight || 1.55,
      padding: draft.backgroundColor || draft.borderLeft ? "8px 12px" : "6px 4px",
      borderRadius: 8,
    }),
    [draft]
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card style-dbl-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <Palette size={16} />
            <span>Style Quick Studio · {draft.name}</span>
          </div>
          <span className="style-usage-pill">Used in {instanceCount} block{instanceCount === 1 ? "" : "s"}</span>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Live Bilingual Preview */}
        <div className="style-dbl-preview-box">
          <div style={previewCss}>
            {draft.name} — မြန်မာစာ နမူနာပုံစံ · Sample Typography
          </div>
        </div>

        {/* Fast Inline Style Tweakers (Updates Document Live!) */}
        <div className="style-dbl-tweakers">
          <div className="style-dbl-row">
            <label className="field-label" style={{ flex: 1 }}>
              Size ({draft.fontSizePt}pt)
              <input
                type="range"
                min={8}
                max={36}
                step={0.5}
                value={draft.fontSizePt}
                onChange={(e) => patchDraft({ fontSizePt: Number(e.target.value) })}
              />
            </label>
            <label className="field-label" style={{ flex: 1 }}>
              Line ({(draft.lineHeight ?? 1.5).toFixed(2)}×)
              <input
                type="range"
                min={1.0}
                max={2.6}
                step={0.05}
                value={draft.lineHeight ?? 1.5}
                onChange={(e) => patchDraft({ lineHeight: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="style-dbl-toggles">
            <button
              type="button"
              className={`ribbon-pill-btn ${draft.bold ? "active" : ""}`}
              onClick={() => patchDraft({ bold: !draft.bold })}
            >
              <Bold size={12} /> Bold
            </button>
            <button
              type="button"
              className={`ribbon-pill-btn ${draft.italic ? "active" : ""}`}
              onClick={() => patchDraft({ italic: !draft.italic })}
            >
              <Italic size={12} /> Italic
            </button>
            <button
              type="button"
              className={`ribbon-pill-btn ${draft.underline ? "active" : ""}`}
              onClick={() => patchDraft({ underline: !draft.underline })}
            >
              <Underline size={12} /> Underline
            </button>
            <span className="cot-sep" />
            {(
              [
                ["left", AlignLeft],
                ["center", AlignCenter],
                ["right", AlignRight],
                ["justify", AlignJustify],
              ] as const
            ).map(([al, Icon]) => (
              <button
                key={al}
                type="button"
                className={`icon-btn ${draft.textAlign === al ? "active-icon" : ""}`}
                onClick={() => patchDraft({ textAlign: al })}
                title={`Align ${al}`}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>

          <div className="style-dbl-colors">
            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Ink:</span>
            {QUICK_INK_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`mini-clr-dot ${draft.color === c ? "active" : ""}`}
                style={{ background: c }}
                onClick={() => patchDraft({ color: c })}
              />
            ))}
            <input
              type="color"
              value={draft.color || "#1e293b"}
              onChange={(e) => patchDraft({ color: e.target.value })}
              style={{ width: 24, height: 22, padding: 0, border: "none", background: "none" }}
              title="Custom Style Ink Color"
            />
          </div>
        </div>

        {/* 6 Power Style Actions */}
        <div className="style-dbl-actions">
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              onApplyToSelection(draft);
              onClose();
            }}
          >
            <Wand2 size={13} /> Apply to Selection
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onSelectAllInstances(draft.id);
              onClose();
            }}
          >
            <ListChecks size={13} /> Select &amp; Highlight All ({instanceCount})
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onUpdateToMatchSelection(draft.id);
              onClose();
            }}
            title="Copy font, color, size & alignment from current selection into this Style"
          >
            <RefreshCw size={13} /> Update to Match Selection
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onClose();
              onOpenFullEditor(draft);
            }}
          >
            <Maximize2 size={13} /> Full Style Editor…
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onDuplicateStyle(draft);
              onClose();
            }}
          >
            <Copy size={13} /> Duplicate as Custom
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onResetOrDelete(draft);
              onClose();
            }}
          >
            {draft.isCustom ? <Trash2 size={13} /> : <RotateCcw size={13} />}
            {draft.isCustom ? " Delete Style" : " Reset Default"}
          </button>
        </div>
      </div>
    </div>
  );
}
