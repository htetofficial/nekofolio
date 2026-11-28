import { memo, useEffect, useMemo, useState } from "react";
import { Search, X, Sparkles, Globe, Layers, Check } from "lucide-react";
import { CuteLoader } from "./CuteFeedback";
import {
  ICONIFY_COLLECTIONS,
  OPEN_SYMBOLS_VECTOR_PACK,
  UNICODE_SYMBOL_CATEGORIES,
  buildOpenSymbolSvgString,
  svgStringToDataUri,
  type OpenSymbolIconDef,
} from "../services/symbolsCatalog";

const RECENT_SYMS_KEY = "inkwell_recent_symbols_v1";

export type SymbolStudioTab = "unicode" | "open-symbols" | "iconify";

interface SymbolIconStudioProps {
  initialTab?: SymbolStudioTab;
  onInsertSymbol: (text: string) => void;
  onInsertSvgImage: (src: string, alt: string, sizePx: number) => void;
  onClose: () => void;
}

const STROKE_WEIGHTS = [
  { label: "Ultralight", sw: 1.0 },
  { label: "Light", sw: 1.4 },
  { label: "Regular", sw: 1.8 },
  { label: "Medium", sw: 2.2 },
  { label: "Bold", sw: 2.7 },
];

const VECTOR_COLORS = [
  "#0f172a",
  "#2563eb",
  "#db2777",
  "#059669",
  "#7c3aed",
  "#d97706",
  "#dc2626",
  "#0d9488",
];

function loadRecentSymbols(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SYMS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : ["။", "၊", "—", "“", "”", "©", "→", "✓", "★", "±"];
  } catch {
    return ["။", "၊", "—", "“", "”", "©", "→", "✓", "★", "±"];
  }
}

function getCodePointLabel(ch: string): string {
  const cp = ch.codePointAt(0);
  return cp !== undefined ? `U+${cp.toString(16).toUpperCase().padStart(4, "0")}` : "";
}

export const SymbolIconStudio = memo(function SymbolIconStudio({
  initialTab = "unicode",
  onInsertSymbol,
  onInsertSvgImage,
  onClose,
}: SymbolIconStudioProps) {
  const [tab, setTab] = useState<SymbolStudioTab>(initialTab);
  const [query, setQuery] = useState("");
  const [unicodeCat, setUnicodeCat] = useState<string>("all");
  const [recentSyms, setRecentSyms] = useState<string[]>(loadRecentSymbols);
  const [insertedToast, setInsertedToast] = useState<string | null>(null);

  // Open-Symbols multi-weight vector options
  const [osCategory, setOsCategory] = useState<string>("All");
  const [strokeWidth, setStrokeWidth] = useState<number>(1.8);
  const [iconColor, setIconColor] = useState<string>("#1e293b");
  const [iconSize, setIconSize] = useState<number>(28);

  // Iconify live browser state
  const [iconifyPrefix, setIconifyPrefix] = useState<string>("tabler");
  const [iconifyQuery, setIconifyQuery] = useState<string>("book");
  const [iconifyResults, setIconifyResults] = useState<string[]>([]);
  const [iconifyLoading, setIconifyLoading] = useState<boolean>(false);
  const [iconifyError, setIconifyError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const flashInserted = (label: string) => {
    setInsertedToast(label);
    window.setTimeout(() => setInsertedToast(null), 1300);
  };

  const recordAndInsertUnicode = (ch: string, name?: string) => {
    onInsertSymbol(ch);
    setRecentSyms((prev) => {
      const next = [ch, ...prev.filter((s) => s !== ch)].slice(0, 16);
      try {
        localStorage.setItem(RECENT_SYMS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    flashInserted(name ? `Inserted ${ch} (${name})` : `Inserted ${ch}`);
  };

  const filteredUnicode = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cats =
      unicodeCat === "all"
        ? UNICODE_SYMBOL_CATEGORIES
        : UNICODE_SYMBOL_CATEGORIES.filter((c) => c.id === unicodeCat);
    const items: { ch: string; name: string; cat: string }[] = [];
    for (const c of cats) {
      for (const s of c.symbols) {
        if (
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.ch.toLowerCase().includes(q) ||
          c.label.toLowerCase().includes(q)
        ) {
          items.push({ ...s, cat: c.label });
        }
      }
    }
    return items;
  }, [unicodeCat, query]);

  const osCategories = useMemo(
    () => ["All", ...Array.from(new Set(OPEN_SYMBOLS_VECTOR_PACK.map((i) => i.category)))],
    []
  );

  const filteredOpenSymbols = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OPEN_SYMBOLS_VECTOR_PACK.filter((icon) => {
      if (osCategory !== "All" && icon.category !== osCategory) return false;
      if (!q) return true;
      return (
        icon.name.toLowerCase().includes(q) ||
        icon.category.toLowerCase().includes(q) ||
        icon.id.toLowerCase().includes(q)
      );
    });
  }, [osCategory, query]);

  // Fetch Iconify live results whenever tab === "iconify" and query/prefix changes
  useEffect(() => {
    if (tab !== "iconify") return;
    const q = iconifyQuery.trim() || "star";
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIconifyLoading(true);
      setIconifyError(null);
      try {
        const prefixParam = iconifyPrefix !== "all" ? `&prefix=${encodeURIComponent(iconifyPrefix)}` : "";
        const url = `https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=48${prefixParam}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Iconify API returned ${res.status}`);
        const data = (await res.json()) as { icons?: string[] };
        if (!cancelled) {
          setIconifyResults(Array.isArray(data.icons) ? data.icons : []);
        }
      } catch {
        if (!cancelled) {
          setIconifyError(
            "Offline or network unavailable — use the built-in Open-Symbols Pack or Unicode tabs anytime offline."
          );
          setIconifyResults([]);
        }
      } finally {
        if (!cancelled) setIconifyLoading(false);
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tab, iconifyQuery, iconifyPrefix]);

  const handleInsertOpenSymbol = (icon: OpenSymbolIconDef) => {
    const svg = buildOpenSymbolSvgString(icon, {
      sizePx: iconSize,
      color: iconColor,
      strokeWidth,
    });
    const uri = svgStringToDataUri(svg);
    onInsertSvgImage(uri, icon.name, iconSize);
    flashInserted(`Inserted vector "${icon.name}"`);
  };

  const handleInsertIconify = async (fullIconId: string) => {
    const [prefix, name] = fullIconId.split(":");
    if (!prefix || !name) return;
    try {
      const colorParam = prefix === "noto" ? "" : `?color=${encodeURIComponent(iconColor)}&width=${iconSize}&height=${iconSize}`;
      const res = await fetch(`https://api.iconify.design/${prefix}/${name}.svg${colorParam}`);
      if (!res.ok) throw new Error("fetch failed");
      const svgText = await res.text();
      const uri = svgStringToDataUri(svgText);
      onInsertSvgImage(uri, fullIconId, iconSize);
      flashInserted(`Inserted ${fullIconId}`);
    } catch {
      const fallbackUrl = `https://api.iconify.design/${prefix}/${name}.svg`;
      onInsertSvgImage(fallbackUrl, fullIconId, iconSize);
      flashInserted(`Inserted ${fullIconId}`);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card symbol-studio-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Symbols & Open-Symbols / Iconify Studio"
      >
        <div className="modal-header">
          <div className="sym-studio-title">
            <Sparkles size={16} />
            <h3>Symbols, Open-Symbols &amp; Iconify Studio</h3>
            {insertedToast && (
              <span className="sym-inserted-pill">
                <Check size={12} /> {insertedToast}
              </span>
            )}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Symbols Studio">
            <X size={16} />
          </button>
        </div>

        <div className="sym-studio-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "unicode"}
            className={`sym-studio-tab ${tab === "unicode" ? "active" : ""}`}
            onClick={() => setTab("unicode")}
          >
            Ω Unicode Symbols (280+)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "open-symbols"}
            className={`sym-studio-tab ${tab === "open-symbols" ? "active" : ""}`}
            onClick={() => setTab("open-symbols")}
          >
            <Layers size={13} /> Open-Symbols Vector (Offline)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "iconify"}
            className={`sym-studio-tab ${tab === "iconify" ? "active" : ""}`}
            onClick={() => setTab("iconify")}
          >
            <Globe size={13} /> Iconify Sets (50,000+)
          </button>
        </div>

        {tab === "unicode" && (
          <div className="sym-studio-body">
            <div className="sym-recent-bar">
              <span className="sym-recent-label">Recent:</span>
              {recentSyms.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  className="sym-recent-chip"
                  onClick={() => recordAndInsertUnicode(ch)}
                  title={`${ch} (${getCodePointLabel(ch)})`}
                >
                  {ch}
                </button>
              ))}
            </div>

            <div className="sym-toolbar-row">
              <div className="search-box" style={{ flex: 1 }}>
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search symbols (e.g. Myanmar, alpha, arrow, heart, kyat, check)…"
                  autoFocus
                />
              </div>
            </div>

            <div className="sym-cat-pills">
              <button
                type="button"
                className={`style-cat-pill ${unicodeCat === "all" ? "active" : ""}`}
                onClick={() => setUnicodeCat("all")}
              >
                All Categories
              </button>
              {UNICODE_SYMBOL_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`style-cat-pill ${unicodeCat === c.id ? "active" : ""}`}
                  onClick={() => setUnicodeCat(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="sym-unicode-grid">
              {filteredUnicode.map((item, idx) => (
                <button
                  key={`${item.ch}-${idx}`}
                  type="button"
                  className="sym-unicode-tile"
                  onClick={() => recordAndInsertUnicode(item.ch, item.name)}
                  title={`${item.name} · ${getCodePointLabel(item.ch)} (${item.cat})`}
                >
                  <span className="sym-unicode-glyph">{item.ch}</span>
                  <span className="sym-unicode-name">{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "open-symbols" && (
          <div className="sym-studio-body">
            <div className="sym-vector-controls">
              <div className="sym-ctrl-group">
                <span>Weight (SF/Open-Symbols)</span>
                <div className="sym-weight-pills">
                  {STROKE_WEIGHTS.map((w) => (
                    <button
                      key={w.label}
                      type="button"
                      className={`style-cat-pill ${strokeWidth === w.sw ? "active" : ""}`}
                      onClick={() => setStrokeWidth(w.sw)}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sym-ctrl-group">
                <span>Color &amp; Size ({iconSize}px)</span>
                <div className="sym-color-row">
                  {VECTOR_COLORS.map((clr) => (
                    <button
                      key={clr}
                      type="button"
                      className={`fi-swatch ${iconColor === clr ? "active" : ""}`}
                      style={{ background: clr }}
                      onClick={() => setIconColor(clr)}
                      title={clr}
                    />
                  ))}
                  <input
                    type="color"
                    className="color-dot"
                    value={iconColor}
                    onChange={(e) => setIconColor(e.target.value)}
                    title="Custom Vector Color"
                  />
                  <select
                    className="ribbon-size"
                    value={iconSize}
                    onChange={(e) => setIconSize(Number(e.target.value))}
                  >
                    {[18, 24, 28, 36, 48, 64].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}px
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="sym-toolbar-row">
              <div className="search-box" style={{ flex: 1 }}>
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter Open-Symbols vector icons…"
                />
              </div>
              <div className="sym-cat-pills" style={{ marginBottom: 0 }}>
                {osCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`style-cat-pill ${osCategory === cat ? "active" : ""}`}
                    onClick={() => setOsCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="sym-vector-grid">
              {filteredOpenSymbols.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  className="sym-vector-tile"
                  onClick={() => handleInsertOpenSymbol(icon)}
                  title={`Insert "${icon.name}" (${iconSize}px, stroke ${strokeWidth})`}
                >
                  <svg
                    width={26}
                    height={26}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={iconColor}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dangerouslySetInnerHTML={{ __html: icon.body }}
                  />
                  <span>{icon.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "iconify" && (
          <div className="sym-studio-body">
            <div className="sym-toolbar-row">
              <div className="search-box" style={{ flex: 1 }}>
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  value={iconifyQuery}
                  onChange={(e) => setIconifyQuery(e.target.value)}
                  placeholder="Search 50,000+ Iconify icons (e.g. book, pen, leaf, star, chart, award)…"
                  autoFocus
                />
              </div>
              <select
                className="ribbon-select"
                value={iconifyPrefix}
                onChange={(e) => setIconifyPrefix(e.target.value)}
                title="Iconify Icon Set"
              >
                <option value="all">All Icon Sets</option>
                {ICONIFY_COLLECTIONS.map((col) => (
                  <option key={col.prefix} value={col.prefix}>
                    {col.name} ({col.sampleCount})
                  </option>
                ))}
              </select>
              <input
                type="color"
                className="color-dot"
                value={iconColor}
                onChange={(e) => setIconColor(e.target.value)}
                title="Icon Color"
              />
              <select
                className="ribbon-size"
                value={iconSize}
                onChange={(e) => setIconSize(Number(e.target.value))}
              >
                {[20, 24, 28, 36, 48, 64].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}px
                  </option>
                ))}
              </select>
            </div>

            <div className="sym-cat-pills">
              {["book", "star", "arrow", "chart", "heart", "document", "academic", "calendar", "check"].map(
                (kw) => (
                  <button
                    key={kw}
                    type="button"
                    className={`style-cat-pill ${iconifyQuery === kw ? "active" : ""}`}
                    onClick={() => setIconifyQuery(kw)}
                  >
                    {kw}
                  </button>
                )
              )}
            </div>

            {iconifyLoading ? (
              <div className="sym-loading-grid">
                <CuteLoader compact message="Searching Iconify sparkles… ✨" />
                <div className="sym-skeleton-grid">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="skeleton-box sym-skel-tile" />
                  ))}
                </div>
              </div>
            ) : iconifyError ? (
              <div className="sym-offline-box">
                <p>{iconifyError}</p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => setTab("open-symbols")}
                >
                  Switch to Built-in Open-Symbols Pack (Offline)
                </button>
              </div>
            ) : iconifyResults.length === 0 ? (
              <p className="empty-hint">No icons matched “{iconifyQuery}”. Try another keyword.</p>
            ) : (
              <div className="sym-vector-grid">
                {iconifyResults.map((fullId) => {
                  const [prefix, name] = fullId.split(":");
                  const imgSrc =
                    prefix === "noto"
                      ? `https://api.iconify.design/${prefix}/${name}.svg`
                      : `https://api.iconify.design/${prefix}/${name}.svg?color=${encodeURIComponent(iconColor)}`;
                  return (
                    <button
                      key={fullId}
                      type="button"
                      className="sym-vector-tile"
                      onClick={() => void handleInsertIconify(fullId)}
                      title={`Insert ${fullId} (embedded offline SVG)`}
                    >
                      <img src={imgSrc} alt={name} width={26} height={26} loading="lazy" />
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
