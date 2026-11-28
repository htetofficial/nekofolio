import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, Check, Star, Sparkles, RotateCcw } from "lucide-react";
import {
  classifyFontMeta,
  FONT_PAIRING_PRESETS,
  loadFavoriteFonts,
  loadRecentFonts,
  pushRecentFont,
  toggleFavoriteFont,
  type FontCategory,
  type FontUsageZoneKey,
} from "../services/fontSystem";
import type { StudioSettings } from "../types/studio";

export type FontTargetScope =
  | "selection"
  | "document"
  | "myanmar"
  | "latin"
  | "cjk"
  | "thai"
  | "zone:ui"
  | "zone:body"
  | "zone:heading"
  | "zone:quote"
  | "zone:code"
  | "zone:cover"
  | "zone:headerFooter";

interface FontPickerPopoverProps {
  fonts: string[];
  activeFont: string;
  myanmarFont: string;
  settings?: StudioSettings;
  selectionFont?: string;
  hasSelection: boolean;
  onSelectFont: (font: string, scope: "selection" | "document" | "myanmar") => void;
  onChangeSettings?: (patch: Partial<StudioSettings>) => void;
}

const CATEGORIES: FontCategory[] = [
  "All",
  "Myanmar",
  "Serif",
  "Sans",
  "Display",
  "Mono",
  "CJK/Thai",
  "Favorites",
  "Recent",
];

const ZONE_FILTERS: { id: "all" | FontUsageZoneKey; label: string }[] = [
  { id: "all", label: "All Places" },
  { id: "ui", label: "UI" },
  { id: "body", label: "Body" },
  { id: "heading", label: "Headings" },
  { id: "cover", label: "Cover" },
  { id: "quote", label: "Quotes" },
  { id: "code", label: "Code" },
  { id: "headerFooter", label: "Hdr/Ftr" },
];

export function FontPickerPopover({
  fonts,
  activeFont,
  myanmarFont,
  settings,
  selectionFont,
  hasSelection,
  onSelectFont,
  onChangeSettings,
}: FontPickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<FontCategory>("All");
  const [zoneFilter, setZoneFilter] = useState<"all" | FontUsageZoneKey>("all");
  const [scope, setScope] = useState<FontTargetScope>(
    hasSelection ? "selection" : "document"
  );
  const [recentFonts, setRecentFonts] = useState<string[]>(loadRecentFonts);
  const [favFonts, setFavFonts] = useState<string[]>(loadFavoriteFonts);
  const [showPresets, setShowPresets] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 110, left: 160 });
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setScope((cur) =>
      cur === "selection" || cur === "document"
        ? hasSelection
          ? "selection"
          : "document"
        : cur
    );
  }, [hasSelection]);

  useEffect(() => {
    if (!open) return;
    const onClose = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", onClose);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onClose);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const currentZoneValue = (): string => {
    if (scope === "myanmar") return settings?.languageFonts?.myanmar || myanmarFont || "Pyidaungsu";
    if (scope === "latin") return settings?.languageFonts?.latin || activeFont;
    if (scope === "cjk") return settings?.languageFonts?.cjk || "auto";
    if (scope === "thai") return settings?.languageFonts?.thai || "auto";
    if (scope.startsWith("zone:")) {
      const k = scope.slice(5) as FontUsageZoneKey;
      return settings?.fontZones?.[k] || "auto";
    }
    return hasSelection && selectionFont ? selectionFont : activeFont;
  };

  const displayedFont =
    scope === "myanmar"
      ? myanmarFont || activeFont
      : hasSelection && selectionFont
      ? selectionFont
      : activeFont;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const baseList =
      cat === "Recent"
        ? recentFonts
        : cat === "Favorites"
        ? favFonts
        : fonts;

    return baseList
      .map((f) => ({ font: f, meta: classifyFontMeta(f) }))
      .filter(({ font, meta }) => {
        if (cat === "Myanmar" && meta.language !== "Myanmar") return false;
        if (cat === "CJK/Thai" && meta.language !== "CJK" && meta.language !== "Thai")
          return false;
        if (cat === "Serif" && meta.style !== "Serif") return false;
        if (cat === "Sans" && meta.style !== "Sans") return false;
        if (cat === "Display" && meta.style !== "Display") return false;
        if (cat === "Mono" && meta.style !== "Mono") return false;
        if (zoneFilter !== "all" && !meta.recommendedZones.includes(zoneFilter))
          return false;
        if (q && !font.toLowerCase().includes(q) && !meta.language.toLowerCase().includes(q))
          return false;
        return true;
      })
      .sort((a, b) => {
        // Prioritize built-in & starred fonts for immediate discovery
        const aStar = favFonts.includes(a.font) ? 1 : 0;
        const bStar = favFonts.includes(b.font) ? 1 : 0;
        if (aStar !== bStar) return bStar - aStar;
        if (a.meta.builtIn !== b.meta.builtIn) return a.meta.builtIn ? -1 : 1;
        return 0;
      })
      .slice(0, 100);
  }, [fonts, recentFonts, favFonts, cat, zoneFilter, query]);

  const applySelectedFont = (font: string) => {
    if (font !== "auto") {
      setRecentFonts(pushRecentFont(font));
    }
    if (scope === "selection" || scope === "document" || scope === "myanmar") {
      if (scope === "myanmar" && onChangeSettings) {
        onChangeSettings({
          myanmarFontFamily: font === "auto" ? "Pyidaungsu" : font,
          languageFonts: { ...(settings?.languageFonts ?? {}), myanmar: font },
        });
      } else {
        onSelectFont(font === "auto" ? "Charter" : font, scope);
      }
      setOpen(false);
      return;
    }
    if (onChangeSettings) {
      if (scope === "latin" || scope === "cjk" || scope === "thai") {
        onChangeSettings({
          ...(scope === "latin" && font !== "auto" ? { fontFamily: font } : {}),
          languageFonts: { ...(settings?.languageFonts ?? {}), [scope]: font },
        });
      } else if (scope.startsWith("zone:")) {
        const k = scope.slice(5) as FontUsageZoneKey;
        onChangeSettings({
          ...(k === "ui" && font !== "auto" ? { uiFontFamily: font } : {}),
          fontZones: { ...(settings?.fontZones ?? {}), [k]: font },
        });
      }
    }
    setOpen(false);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`font-trigger-btn ${open ? "active" : ""}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          const r = btnRef.current?.getBoundingClientRect();
          if (r) {
            setPos({
              top: r.bottom + 6,
              left: Math.max(12, Math.min(window.innerWidth - 430, r.left)),
            });
          }
          setOpen((v) => !v);
        }}
        title={`Body: ${displayedFont} · Myanmar: ${myanmarFont}`}
      >
        <span className="font-trigger-name" style={{ fontFamily: `"${displayedFont}", "Pyidaungsu", sans-serif` }}>
          {displayedFont}
        </span>
        <ChevronDown size={11} />
      </button>

      {open &&
        createPortal(
          <div
            className="font-picker-popover font-picker-xl"
            style={{ position: "fixed", top: pos.top, left: pos.left }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fp-head">
              <strong>Font Studio · Auto By Language &amp; Place</strong>
              <button
                type="button"
                className={`mini-chip ${showPresets ? "active" : ""}`}
                onClick={() => setShowPresets((v) => !v)}
              >
                <Sparkles size={11} /> Presets
              </button>
            </div>

            {showPresets && onChangeSettings && (
              <div className="fp-presets-drawer">
                {FONT_PAIRING_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="fp-preset-btn"
                    onClick={() => {
                      onChangeSettings({
                        fontFamily: p.latinFont,
                        myanmarFontFamily: p.myanmarFont,
                        uiFontFamily: p.uiFont,
                        fontZones: {
                          ui: "auto",
                          body: "auto",
                          heading: p.headingFont,
                          quote: p.quoteFont,
                          code: p.codeFont,
                          cover: p.coverFont,
                          headerFooter: p.headerFooterFont,
                        },
                        languageFonts: {
                          myanmar: p.myanmarFont,
                          latin: p.latinFont,
                          cjk: "auto",
                          thai: "auto",
                        },
                      });
                      setOpen(false);
                    }}
                  >
                    <strong>{p.name}</strong>
                    <small>{p.nameMy} — {p.description}</small>
                  </button>
                ))}
              </div>
            )}

            <div className="fp-target-bar">
              <label className="field-label" style={{ flex: 1 }}>
                Assign To (Language or Place)
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as FontTargetScope)}
                >
                  {hasSelection && <option value="selection">Selected Text Only</option>}
                  <option value="document">Document Primary Body Font</option>
                  <option value="myanmar">Language: Myanmar / မြန်မာ (Auto Script)</option>
                  <option value="latin">Language: English / Latin (Auto Script)</option>
                  <option value="cjk">Language: Chinese / Japanese (Auto Script)</option>
                  <option value="thai">Language: Thai / ไทย (Auto Script)</option>
                  <option value="zone:heading">Place: Headings (H1–H6)</option>
                  <option value="zone:body">Place: Body Paragraphs</option>
                  <option value="zone:cover">Place: Cover Page</option>
                  <option value="zone:quote">Place: Blockquotes &amp; Callouts</option>
                  <option value="zone:code">Place: Code &amp; Technical</option>
                  <option value="zone:headerFooter">Place: Headers &amp; Footers</option>
                  <option value="zone:ui">Place: App Interface (UI Myanmar)</option>
                </select>
              </label>

              {(scope === "cjk" ||
                scope === "thai" ||
                scope === "myanmar" ||
                scope === "latin" ||
                scope.startsWith("zone:")) && (
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ height: 30, alignSelf: "flex-end" }}
                  onClick={() => applySelectedFont("auto")}
                  title="Use Smart Auto for this slot"
                >
                  <RotateCcw size={11} /> Auto
                </button>
              )}
            </div>

            <div className="search-box" style={{ marginBottom: 6 }}>
              <Search size={12} className="search-icon" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Pyidaungsu, Serif, Myanmar, Code…"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setQuery("")}
                >
                  ×
                </button>
              )}
            </div>

            <div className="settings-filter-pills" style={{ marginBottom: 4 }}>
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`st-filter-pill ${cat === c ? "active" : ""}`}
                  onClick={() => setCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="settings-filter-pills" style={{ marginBottom: 6 }}>
              {ZONE_FILTERS.map((zf) => (
                <button
                  key={zf.id}
                  type="button"
                  className={`st-filter-pill ${zoneFilter === zf.id ? "active" : ""}`}
                  onClick={() => setZoneFilter(zf.id)}
                >
                  {zf.label}
                </button>
              ))}
            </div>

            <div className="fp-list">
              {filtered.length === 0 ? (
                <p className="empty-hint">No matching fonts found.</p>
              ) : (
                filtered.map(({ font, meta }) => {
                  const isAct = currentZoneValue() === font;
                  const starred = favFonts.includes(font);
                  return (
                    <div
                      key={font}
                      className={`fp-row ${isAct ? "active" : ""}`}
                      onClick={() => applySelectedFont(font)}
                    >
                      <div className="fp-row-main">
                        <span
                          className="fp-sample-name"
                          style={{ fontFamily: `"${font}", "Pyidaungsu", "Padauk", sans-serif` }}
                        >
                          {font}
                          {meta.builtIn && <em className="fp-builtin-pill">Built-in</em>}
                        </span>
                        <small style={{ fontFamily: `"${font}", "Pyidaungsu", "Padauk", sans-serif` }}>
                          {meta.sampleText} · {meta.recommendedZones.slice(0, 3).join("/")}
                        </small>
                      </div>
                      <div className="fp-row-right">
                        <span className="st-cat-badge">{meta.language === "English / Latin" ? meta.style : meta.language}</span>
                        <button
                          type="button"
                          className={`icon-btn ${starred ? "fav-active" : ""}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFavFonts(toggleFavoriteFont(font));
                          }}
                          title="Star Favorite Font"
                        >
                          <Star size={11} />
                        </button>
                        {isAct && <Check size={13} />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
