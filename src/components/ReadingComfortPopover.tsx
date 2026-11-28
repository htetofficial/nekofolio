import { memo } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Eye, Sparkles, X, RotateCcw } from "lucide-react";
import type { PageLayoutConfig, StudioSettings } from "../types/studio";

interface ReadingComfortPopoverProps {
  pos: { bottom: number; right: number };
  settings: StudioSettings;
  layout: PageLayoutConfig;
  zenMode: boolean;
  onChangeSettings: (patch: Partial<StudioSettings>) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onToggleZen: () => void;
  onClose: () => void;
}

export const ReadingComfortPopover = memo(function ReadingComfortPopover({
  pos,
  settings,
  layout,
  zenMode,
  onChangeSettings,
  onChangeLayout,
  onToggleZen,
  onClose,
}: ReadingComfortPopoverProps) {
  const prefs = settings.preferences ?? {};
  const setPref = (key: string, val: string | number | boolean) =>
    onChangeSettings({
      preferences: { ...prefs, [key]: val },
    });

  const paraWidth = String(prefs.readingParagraphWidth || "comfortable");
  const colorBlind = String(prefs.colorBlindMode || "none");
  const caretVis = String(prefs.caretVisibility || "normal");
  const selContrast = String(prefs.highSelectionContrast ? "high" : "standard");
  const textScale = Number(prefs.textScale ?? 100);

  return createPortal(
    <div
      className="reading-comfort-popover"
      style={{ position: "fixed", bottom: pos.bottom, right: pos.right }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Reading Comfort & Accessibility"
    >
      <div className="rc-head">
        <div className="rc-title">
          <BookOpen size={14} />
          <span>Reading Comfort &amp; Accessibility</span>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={13} />
        </button>
      </div>

      <div className="rc-section">
        <div className="rc-label">Reading Background &amp; Paper Tone</div>
        <div className="rc-tone-grid">
          {(
            [
              ["white", "White", "#ffffff", "#181c24"],
              ["sepia", "Sepia", "#f4ecd8", "#3b2f1e"],
              ["warm", "Warm", "#fdf6e3", "#2c241b"],
              ["dark", "Dark Ink", "#18181b", "#f4f4f5"],
              ["custom", "Custom", settings.customDocBackground || "#fff8f6", settings.customDocTextColor || "#181c24"],
            ] as const
          ).map(([id, label, bg, fg]) => (
            <button
              key={id}
              type="button"
              className={`rc-tone-btn ${settings.docBackground === id ? "active" : ""}`}
              onClick={() => onChangeSettings({ docBackground: id })}
            >
              <span className="rc-tone-swatch" style={{ background: bg, color: fg }}>
                Aa
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="rc-color-row">
          <label className="rc-inline-color">
            <span>Custom Page</span>
            <input
              type="color"
              value={settings.customDocBackground || "#fff8f6"}
              onChange={(e) =>
                onChangeSettings({
                  docBackground: "custom",
                  customDocBackground: e.target.value,
                })
              }
            />
          </label>
          <label className="rc-inline-color">
            <span>Custom Text</span>
            <input
              type="color"
              value={settings.customDocTextColor || "#181c24"}
              onChange={(e) =>
                onChangeSettings({
                  customDocTextColor: e.target.value,
                })
              }
            />
          </label>
          {settings.customDocTextColor && (
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: "2px 6px", fontSize: 10.5 }}
              onClick={() => onChangeSettings({ customDocTextColor: "" })}
              title="Reset custom text color"
            >
              <RotateCcw size={11} />
            </button>
          )}
        </div>
      </div>

      <div className="rc-section">
        <div className="rc-slider-row">
          <span>Line Spacing ({settings.lineHeight.toFixed(1)}×)</span>
          <input
            type="range"
            min={1.1}
            max={2.6}
            step={0.1}
            value={settings.lineHeight}
            onChange={(e) => onChangeSettings({ lineHeight: Number(e.target.value) })}
          />
        </div>
        <div className="rc-slider-row">
          <span>UI Text Scaling ({textScale}%)</span>
          <input
            type="range"
            min={85}
            max={135}
            step={5}
            value={textScale}
            onChange={(e) => setPref("textScale", Number(e.target.value))}
          />
        </div>

        <div className="rc-label" style={{ marginTop: 6 }}>Paragraph Reading Width</div>
        <div className="rc-seg-row">
          {(
            [
              ["narrow", "Narrow"],
              ["comfortable", "Comfort"],
              ["wide", "Wide"],
              ["full", "Full Page"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`rc-seg-btn ${paraWidth === id ? "active" : ""}`}
              onClick={() => setPref("readingParagraphWidth", id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rc-section">
        <div className="rc-label">Focus Aids &amp; Distraction-Free</div>
        <div className="rc-toggle-grid">
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={Boolean(prefs.readingRuler)}
              onChange={(e) => setPref("readingRuler", e.target.checked)}
            />
            <span>Reading Ruler</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={Boolean(prefs.focusLine)}
              onChange={(e) => setPref("focusLine", e.target.checked)}
            />
            <span>Focus Line</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={Boolean(prefs.highlightCurrentParagraph)}
              onChange={(e) => setPref("highlightCurrentParagraph", e.target.checked)}
            />
            <span>Highlight Para</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={zenMode}
              onChange={onToggleZen}
            />
            <span>Hide Distractions</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={layout.viewMode === "read"}
              onChange={(e) =>
                onChangeLayout({ viewMode: e.target.checked ? "read" : "print" })
              }
            />
            <span>Reading Mode</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={settings.dyslexiaFont}
              onChange={(e) => onChangeSettings({ dyslexiaFont: e.target.checked })}
            />
            <span>Dyslexia Font</span>
          </label>
        </div>
      </div>

      <div className="rc-section">
        <div className="rc-label">
          <Eye size={12} /> Visual Accessibility &amp; Motion
        </div>
        <div className="rc-select-grid">
          <label>
            Color Blind Filter
            <select
              value={colorBlind}
              onChange={(e) => setPref("colorBlindMode", e.target.value)}
            >
              <option value="none">None (Standard)</option>
              <option value="protanopia">Protanopia (Red-Weak)</option>
              <option value="deuteranopia">Deuteranopia (Green-Weak)</option>
              <option value="tritanopia">Tritanopia (Blue-Weak)</option>
              <option value="achromatopsia">Achromatopsia (Monochrome)</option>
            </select>
          </label>
          <label>
            Caret Visibility
            <select
              value={caretVis}
              onChange={(e) => setPref("caretVisibility", e.target.value)}
            >
              <option value="normal">Standard</option>
              <option value="thick">High-Contrast Caret</option>
              <option value="accent-glow">Accent Highlighted</option>
            </select>
          </label>
        </div>

        <div className="rc-toggle-grid" style={{ marginTop: 6 }}>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={settings.themeAccent === "high-contrast"}
              onChange={(e) =>
                onChangeSettings({
                  themeAccent: e.target.checked ? "high-contrast" : "blue",
                  customAccentColor: "",
                })
              }
            />
            <span>High Contrast</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={selContrast === "high"}
              onChange={(e) => setPref("highSelectionContrast", e.target.checked)}
            />
            <span>Selection Contrast</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={Boolean(prefs.reducedMotion)}
              onChange={(e) => setPref("reducedMotion", e.target.checked)}
            />
            <span>Reduced Motion</span>
          </label>
          <label className="rc-toggle-pill">
            <input
              type="checkbox"
              checked={prefs.focusIndicators !== false}
              onChange={(e) => setPref("focusIndicators", e.target.checked)}
            />
            <span>Focus Rings</span>
          </label>
        </div>
      </div>

      <div className="rc-foot">
        <Sparkles size={11} /> All settings save automatically &amp; respect Reduced Motion.
      </div>
    </div>,
    document.body
  );
});
