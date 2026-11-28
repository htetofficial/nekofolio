import { useState } from "react";
import { X, RotateCcw, Trash2 } from "lucide-react";
import type { DocumentStyleDef } from "../types/studio";
import { DEFAULT_DOCUMENT_STYLES } from "../services/stylesEngine";

interface StyleEditorModalProps {
  mode: "create" | "modify";
  initialStyle?: DocumentStyleDef;
  fonts: string[];
  onSave: (style: DocumentStyleDef, applyImmediately: boolean) => void;
  onDelete?: (styleId: string) => void;
  onResetDefault?: (styleId: string) => void;
  onClose: () => void;
}

export function StyleEditorModal({
  mode,
  initialStyle,
  fonts,
  onSave,
  onDelete,
  onResetDefault,
  onClose,
}: StyleEditorModalProps) {
  const [name, setName] = useState(
    mode === "create" ? "Custom Chapter Style" : initialStyle?.name ?? "Custom Style"
  );
  const [baseTag, setBaseTag] = useState<DocumentStyleDef["baseTag"]>(
    initialStyle?.baseTag ?? "p"
  );
  const [outlineLevel, setOutlineLevel] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6>(
    initialStyle?.outlineLevel ?? (mode === "create" ? 1 : 0)
  );
  const [fontFamily, setFontFamily] = useState(initialStyle?.fontFamily ?? "");
  const [fontSizePt, setFontSizePt] = useState(initialStyle?.fontSizePt ?? 16);
  const [bold, setBold] = useState(Boolean(initialStyle?.bold ?? mode === "create"));
  const [italic, setItalic] = useState(Boolean(initialStyle?.italic));
  const [underline, setUnderline] = useState(Boolean(initialStyle?.underline));
  const [color, setColor] = useState(initialStyle?.color ?? "#1f2937");
  const [backgroundColor, setBackgroundColor] = useState(
    initialStyle?.backgroundColor ?? ""
  );
  const [borderLeft, setBorderLeft] = useState(initialStyle?.borderLeft ?? "");
  const [textAlign, setTextAlign] = useState<
    "left" | "center" | "right" | "justify"
  >(initialStyle?.textAlign ?? "left");
  const [lineHeight, setLineHeight] = useState(initialStyle?.lineHeight ?? 1.45);
  const [spaceBeforePt, setSpaceBeforePt] = useState(
    initialStyle?.spaceBeforePt ?? 10
  );
  const [spaceAfterPt, setSpaceAfterPt] = useState(initialStyle?.spaceAfterPt ?? 6);
  const [applyNow, setApplyNow] = useState(true);

  const isBuiltin = Boolean(
    initialStyle && DEFAULT_DOCUMENT_STYLES.some((d) => d.id === initialStyle.id)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim() || "Untitled Style";
    const resolvedBaseTag: DocumentStyleDef["baseTag"] =
      baseTag === "p" && outlineLevel > 0
        ? (`h${outlineLevel}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6")
        : baseTag;

    const styleDef: DocumentStyleDef = {
      id:
        mode === "modify" && initialStyle
          ? initialStyle.id
          : `custom-${trimmed
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .slice(0, 24)}-${Date.now().toString(36).slice(-4)}`,
      name: trimmed,
      baseTag: resolvedBaseTag,
      outlineLevel,
      fontFamily: fontFamily || undefined,
      fontSizePt,
      bold,
      italic,
      underline,
      color,
      backgroundColor: backgroundColor || undefined,
      borderLeft: borderLeft || undefined,
      textAlign,
      lineHeight,
      spaceBeforePt,
      spaceAfterPt,
      isCustom: mode === "create" ? true : initialStyle?.isCustom ?? false,
    };
    onSave(styleDef, applyNow);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card style-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 490, maxWidth: "94vw" }}
      >
        <div className="modal-header">
          <h3>{mode === "create" ? "Create New Style" : `Modify Style: ${initialStyle?.name}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form className="modal-body-stack" onSubmit={handleSubmit}>
          <div className="settings-row">
            <label className="field-label" style={{ flex: 2 }}>
              Style Name
              <input
                className="text-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label className="field-label" style={{ flex: 1.4 }}>
              CHAPTERS / Outline Level
              <select
                value={outlineLevel}
                onChange={(e) =>
                  setOutlineLevel(Number(e.target.value) as 0 | 1 | 2 | 3 | 4 | 5 | 6)
                }
              >
                <option value={0}>Body Text (Not in Chapters)</option>
                <option value={1}>Level 1 (Main Chapter)</option>
                <option value={2}>Level 2 (Sub-Section)</option>
                <option value={3}>Level 3 (Sub-Heading)</option>
                <option value={4}>Level 4</option>
                <option value={5}>Level 5</option>
                <option value={6}>Level 6</option>
              </select>
            </label>
          </div>

          <div className="settings-row">
            <label className="field-label" style={{ flex: 1 }}>
              Style Type
              <select
                value={baseTag}
                onChange={(e) =>
                  setBaseTag(e.target.value as DocumentStyleDef["baseTag"])
                }
              >
                <option value="p">Paragraph</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="h4">Heading 4</option>
                <option value="h5">Heading 5</option>
                <option value="h6">Heading 6</option>
                <option value="blockquote">Callout / Quote</option>
                <option value="pre">Code / Monospace</option>
              </select>
            </label>
            <label className="field-label" style={{ flex: 1.4 }}>
              Font Family
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
              >
                <option value="">Document Default Font</option>
                {fonts.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label" style={{ width: 78 }}>
              Size (pt)
              <input
                className="text-input"
                type="number"
                min={8}
                max={72}
                step={0.5}
                value={fontSizePt}
                onChange={(e) => setFontSizePt(Number(e.target.value) || 12)}
              />
            </label>
          </div>

          <div className="style-format-bar">
            <button
              type="button"
              className={`tb-btn ${bold ? "active" : ""}`}
              onClick={() => setBold((v) => !v)}
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              className={`tb-btn ${italic ? "active" : ""}`}
              onClick={() => setItalic((v) => !v)}
            >
              <em>I</em>
            </button>
            <button
              type="button"
              className={`tb-btn ${underline ? "active" : ""}`}
              onClick={() => setUnderline((v) => !v)}
            >
              <u>U</u>
            </button>
            <select
              className="toolbar-select"
              value={textAlign}
              onChange={(e) =>
                setTextAlign(
                  e.target.value as "left" | "center" | "right" | "justify"
                )
              }
            >
              <option value="left">Align Left</option>
              <option value="center">Align Center</option>
              <option value="right">Align Right</option>
              <option value="justify">Justify</option>
            </select>
            <label className="mini-color-pick" title="Text Color">
              Text
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <label className="mini-color-pick" title="Left Accent Border">
              Border
              <input
                type="color"
                value={borderLeft || "#8b5cf6"}
                onChange={(e) => setBorderLeft(e.target.value)}
              />
            </label>
            {borderLeft && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setBorderLeft("")}
              >
                No Border
              </button>
            )}
          </div>

          <div className="settings-row">
            <label className="field-label" style={{ flex: 1 }}>
              Line Spacing ({lineHeight})
              <input
                type="number"
                step={0.05}
                min={1}
                max={3}
                className="text-input"
                value={lineHeight}
                onChange={(e) => setLineHeight(Number(e.target.value) || 1.5)}
              />
            </label>
            <label className="field-label" style={{ flex: 1 }}>
              Space Before (pt)
              <input
                type="number"
                min={0}
                max={48}
                className="text-input"
                value={spaceBeforePt}
                onChange={(e) => setSpaceBeforePt(Number(e.target.value) || 0)}
              />
            </label>
            <label className="field-label" style={{ flex: 1 }}>
              Space After (pt)
              <input
                type="number"
                min={0}
                max={48}
                className="text-input"
                value={spaceAfterPt}
                onChange={(e) => setSpaceAfterPt(Number(e.target.value) || 0)}
              />
            </label>
            <label className="field-label" style={{ flex: 1 }}>
              Highlight / BG
              <div className="mm-input-row">
                <input
                  type="color"
                  value={
                    backgroundColor.startsWith("#") ? backgroundColor : "#f8fafc"
                  }
                  onChange={(e) => setBackgroundColor(e.target.value)}
                />
                {backgroundColor && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setBackgroundColor("")}
                  >
                    Clear
                  </button>
                )}
              </div>
            </label>
          </div>

          <div className="style-live-preview">
            <div className="style-preview-label">Live Paper Style Preview</div>
            <div
              className="style-live-preview-sheet"
              style={{
                fontFamily: fontFamily || "inherit",
                fontSize: `${Math.min(26, fontSizePt)}pt`,
                fontWeight: bold ? 700 : 400,
                fontStyle: italic ? "italic" : "normal",
                textDecoration: underline ? "underline" : "none",
                color,
                backgroundColor: backgroundColor || "#ffffff",
                borderLeft: borderLeft ? `3.5px solid ${borderLeft}` : "none",
                paddingLeft: borderLeft ? 12 : 12,
                textAlign,
                lineHeight,
              }}
            >
              {outlineLevel > 0 ? `Chapter Preview — ${name}` : `Sample Paragraph — ${name}`}
            </div>
          </div>

          <label className="toggle-row">
            <span>Apply this style to current cursor paragraph immediately</span>
            <input
              type="checkbox"
              checked={applyNow}
              onChange={(e) => setApplyNow(e.target.checked)}
            />
          </label>

          <div className="modal-footer-actions">
            <div className="diff-actions">
              {mode === "modify" && isBuiltin && initialStyle && onResetDefault && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    onResetDefault(initialStyle.id);
                    onClose();
                  }}
                >
                  <RotateCcw size={13} /> Reset Default
                </button>
              )}
              {mode === "modify" && initialStyle?.isCustom && onDelete && (
                <button
                  type="button"
                  className="reject-btn"
                  onClick={() => {
                    onDelete(initialStyle.id);
                    onClose();
                  }}
                >
                  <Trash2 size={13} /> Delete Style
                </button>
              )}
            </div>
            <div className="diff-actions">
              <button type="button" className="secondary-btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="primary-btn">
                {mode === "create" ? "Create Style" : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
