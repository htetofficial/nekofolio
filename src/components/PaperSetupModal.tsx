import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Ruler, Search, Trash2, X } from "lucide-react";
import {
  PAPER_CATEGORIES,
  PAPER_LIMITS_MM,
  QUICK_PAPER_SIZE_IDS,
  STANDARD_PAPER_SIZES,
  formatPaperDims,
  fromMmToUnit,
  getDxaDimensions,
  loadCustomPaperPresets,
  normalizePaperSizeId,
  resolvePaperSizeDef,
  saveCustomPaperPresets,
  toMm,
} from "../services/paperSizes";
import type {
  PageLayoutConfig,
  PageOrientation,
  PaperSizeDef,
  PaperSizeUnit,
} from "../types/studio";

interface PaperSetupModalProps {
  layout: PageLayoutConfig;
  activeSectionIndex?: number;
  onApply: (patch: Partial<PageLayoutConfig>, scope: "whole" | "section", sectionIdx: number) => void;
  onClose: () => void;
}

export function PaperSetupModal({
  layout,
  activeSectionIndex = 1,
  onApply,
  onClose,
}: PaperSetupModalProps) {
  const [customPresets, setCustomPresets] = useState<PaperSizeDef[]>(() =>
    loadCustomPaperPresets()
  );
  const [selectedCat, setSelectedCat] = useState<string>("Quick");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(() =>
    normalizePaperSizeId(layout.paperSize)
  );
  const [orientation, setOrientation] = useState<PageOrientation>(
    layout.orientation || "portrait"
  );
  const [applyScope, setApplyScope] = useState<"whole" | "section">("whole");

  const initDef = resolvePaperSizeDef(
    layout.paperSize,
    {
      width: layout.customPaperWidth,
      height: layout.customPaperHeight,
      unit: layout.customPaperUnit,
      orientation: layout.orientation,
    },
    customPresets
  );
  const [customName, setCustomName] = useState("My Custom Size");
  const [customWidth, setCustomWidth] = useState<number>(initDef.width);
  const [customHeight, setCustomHeight] = useState<number>(initDef.height);
  const [customUnit, setCustomUnit] = useState<PaperSizeUnit>(initDef.unit);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const allSizes = useMemo(
    () => [...STANDARD_PAPER_SIZES, ...customPresets],
    [customPresets]
  );

  const visibleSizes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return allSizes.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
      );
    }
    if (selectedCat === "Quick") {
      return QUICK_PAPER_SIZE_IDS.map((id) =>
        allSizes.find((s) => s.id === id)
      ).filter((x): x is PaperSizeDef => Boolean(x));
    }
    if (selectedCat === "Custom") {
      return customPresets;
    }
    return allSizes.filter((s) => s.category === selectedCat);
  }, [allSizes, customPresets, query, selectedCat]);

  const activeDef = useMemo(() => {
    if (selectedId === "custom") {
      return resolvePaperSizeDef("custom", {
        width: customWidth,
        height: customHeight,
        unit: customUnit,
        orientation,
      });
    }
    return resolvePaperSizeDef(selectedId, undefined, customPresets);
  }, [selectedId, customWidth, customHeight, customUnit, orientation, customPresets]);

  const dxaPreview = useMemo(
    () => getDxaDimensions(activeDef, orientation),
    [activeDef, orientation]
  );

  const handleSelectSize = (s: PaperSizeDef) => {
    setSelectedId(s.id);
    setOrientation(s.orientation);
    setCustomWidth(s.width);
    setCustomHeight(s.height);
    setCustomUnit(s.unit);
    setErrMsg(null);
  };

  const validateCustomDims = (): string | null => {
    const wMm = toMm(customWidth, customUnit);
    const hMm = toMm(customHeight, customUnit);
    if (!Number.isFinite(wMm) || !Number.isFinite(hMm)) {
      return "Enter valid numeric width and height.";
    }
    if (wMm < PAPER_LIMITS_MM.min || hMm < PAPER_LIMITS_MM.min) {
      const minU = fromMmToUnit(PAPER_LIMITS_MM.min, customUnit);
      return `Minimum dimension is ${PAPER_LIMITS_MM.min} mm (${minU} ${customUnit}).`;
    }
    if (wMm > PAPER_LIMITS_MM.max || hMm > PAPER_LIMITS_MM.max) {
      const maxU = fromMmToUnit(PAPER_LIMITS_MM.max, customUnit);
      return `Maximum dimension is ${PAPER_LIMITS_MM.max} mm (${maxU} ${customUnit}).`;
    }
    return null;
  };

  const handleSaveCustomPreset = () => {
    const err = validateCustomDims();
    if (err) {
      setErrMsg(err);
      return;
    }
    setErrMsg(null);
    const nextDef: PaperSizeDef = {
      id: `custom-${Date.now()}`,
      name: customName.trim() || `Custom (${customWidth}×${customHeight} ${customUnit})`,
      category: "Custom",
      width: customWidth,
      height: customHeight,
      unit: customUnit,
      orientation,
      isCustom: true,
      isEnvelope: false,
    };
    const nextList = [...customPresets, nextDef];
    setCustomPresets(nextList);
    saveCustomPaperPresets(nextList);
    setSelectedId(nextDef.id);
    setSelectedCat("Custom");
  };

  const handleDeletePreset = (id: string) => {
    const nextList = customPresets.filter((p) => p.id !== id);
    setCustomPresets(nextList);
    saveCustomPaperPresets(nextList);
    if (selectedId === id) setSelectedId("iso-a4");
  };

  const handleCommitRename = (id: string) => {
    const nm = renameText.trim();
    if (!nm) return;
    const nextList = customPresets.map((p) => (p.id === id ? { ...p, name: nm } : p));
    setCustomPresets(nextList);
    saveCustomPaperPresets(nextList);
    setEditingPresetId(null);
  };

  const handleApplyPaper = () => {
    if (selectedId === "custom") {
      const err = validateCustomDims();
      if (err) {
        setErrMsg(err);
        return;
      }
      onApply(
        {
          paperSize: "custom",
          customPaperWidth: customWidth,
          customPaperHeight: customHeight,
          customPaperUnit: customUnit,
          orientation,
        },
        applyScope,
        activeSectionIndex
      );
    } else {
      onApply(
        {
          paperSize: activeDef.id,
          customPaperWidth: activeDef.isCustom ? activeDef.width : undefined,
          customPaperHeight: activeDef.isCustom ? activeDef.height : undefined,
          customPaperUnit: activeDef.isCustom ? activeDef.unit : undefined,
          orientation,
        },
        applyScope,
        activeSectionIndex
      );
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 760, maxWidth: "95vw", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <Ruler size={16} /> Page Setup & All Paper Sizes (ISO A/B/C, US, ANSI, ARCH, JIS B, Envelopes, Fanfold, Custom)
          </h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="ps-search-row">
          <div className="ps-search-box">
            <Search size={13} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search all 80+ paper sizes (e.g. A4, Letter, Legal, C5, ARCH D, JIS B5, DL, #10, Fanfold)..."
            />
          </div>
          <select
            className="ribbon-select"
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as PageOrientation)}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
          <select
            className="ribbon-select"
            value={applyScope}
            onChange={(e) => setApplyScope(e.target.value as "whole" | "section")}
          >
            <option value="whole">Apply to Whole Document</option>
            <option value="section">Apply to Current Section #{activeSectionIndex}</option>
          </select>
        </div>

        <div className="ps-cat-strip">
          {["Quick", ...PAPER_CATEGORIES, "Custom"].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`ribbon-pill-btn ${selectedCat === cat && !query ? "active" : ""}`}
              onClick={() => {
                setQuery("");
                setSelectedCat(cat);
              }}
            >
              {cat === "Quick" ? "Popular Defaults" : cat}
            </button>
          ))}
        </div>

        <div className="ps-body-grid">
          <div className="ps-list-col">
            {visibleSizes.map((s) => (
              <div
                key={s.id}
                className={`ps-size-row ${selectedId === s.id ? "active" : ""}`}
                onClick={() => handleSelectSize(s)}
              >
                <div className="ps-size-main">
                  {editingPresetId === s.id ? (
                    <span className="ps-rename-inline" onClick={(e) => e.stopPropagation()}>
                      <input
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleCommitRename(s.id);
                        }}
                      />
                      <button type="button" className="icon-btn" onClick={() => handleCommitRename(s.id)}>
                        <Check size={12} />
                      </button>
                    </span>
                  ) : (
                    <strong>
                      {s.name}
                      {s.isEnvelope && <span className="ps-env-tag">Envelope</span>}
                    </strong>
                  )}
                  <small>
                    {s.category} · {formatPaperDims(s)}
                  </small>
                </div>
                {s.isCustom && (
                  <div className="ps-custom-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setEditingPresetId(s.id);
                        setRenameText(s.name);
                      }}
                      title="Rename preset"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleDeletePreset(s.id)}
                      title="Delete preset"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {selectedCat === "Custom" && visibleSizes.length === 0 && (
              <p className="empty-hint" style={{ padding: 14 }}>
                No saved custom presets yet. Enter dimensions on the right and click Save as Preset.
              </p>
            )}
          </div>

          <div className="ps-custom-col">
            <div className="fi-sec-title">Custom Paper Size & OOXML Info</div>
            <label className="field-label">
              Preset Name
              <input
                className="text-input"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Custom Size Name"
              />
            </label>
            <div className="settings-row">
              <label className="field-label" style={{ flex: 1 }}>
                Width ({customUnit})
                <input
                  type="number"
                  step="0.1"
                  className="text-input"
                  value={customWidth}
                  onChange={(e) => {
                    setSelectedId("custom");
                    setCustomWidth(Number(e.target.value));
                  }}
                />
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Height ({customUnit})
                <input
                  type="number"
                  step="0.1"
                  className="text-input"
                  value={customHeight}
                  onChange={(e) => {
                    setSelectedId("custom");
                    setCustomHeight(Number(e.target.value));
                  }}
                />
              </label>
              <label className="field-label" style={{ width: 78 }}>
                Unit
                <select
                  value={customUnit}
                  onChange={(e) => {
                    const nextU = e.target.value as PaperSizeUnit;
                    const wMm = toMm(customWidth, customUnit);
                    const hMm = toMm(customHeight, customUnit);
                    setCustomUnit(nextU);
                    setCustomWidth(fromMmToUnit(wMm, nextU));
                    setCustomHeight(fromMmToUnit(hMm, nextU));
                    setSelectedId("custom");
                  }}
                >
                  <option value="mm">mm</option>
                  <option value="cm">cm</option>
                  <option value="in">in</option>
                  <option value="pt">pt</option>
                </select>
              </label>
            </div>
            <div className="ps-limits-hint">
              Allowed range: {PAPER_LIMITS_MM.min} mm – {PAPER_LIMITS_MM.max} mm · OOXML{" "}
              <code>w:pgSz</code> dxa: <code>w:w={dxaPreview.widthDxa}</code>,{" "}
              <code>w:h={dxaPreview.heightDxa}</code> ({dxaPreview.orient})
            </div>
            {errMsg && <div className="error-box">{errMsg}</div>}
            <div className="fi-btn-grid">
              <button
                type="button"
                className="secondary-btn"
                onClick={handleSaveCustomPreset}
              >
                <Plus size={13} /> Save as Preset
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={handleApplyPaper}
              >
                Apply Paper Size
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
