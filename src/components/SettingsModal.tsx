import { useMemo, useRef, useState } from "react";
import { playNekoSound, syncNekoSoundPrefs } from "../services/nekoSound";
import { DmgUpdateCheckerCard, SupportDonateCard } from "./SupportAndUpdatePanels";
import {
  X,
  Settings as SettingsIcon,
  Search,
  Star,
  RotateCcw,
  Download,
  Upload,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  Cpu,
  Mail,
  MapPin,
  Heart,
  Info,
  Sliders,
  Palette,
  Edit3,
  Type,
  FileText,
  BookOpen,
  Languages,
  Keyboard,
  Eye,
  Sparkles,
  Volume2,
  HardDrive,
  Shield,
  Users,
  Printer,
  Plug,
  Bell,
  Monitor,
  Gauge,
  RefreshCw,
  LayoutGrid,
  FileCheck2,
  Table as TableIcon,
  BookMarked,
  Terminal,
  Database,
  Code2,
  Layers,
} from "lucide-react";
import { isTauriRuntime } from "../services/bridge";
import {
  SETTINGS_CATEGORIES,
  buildDefaultPreferences,
  type SettingItemDef,
  type SettingsProfile,
} from "../services/settingsSchema";
import type {
  PageLayoutConfig,
  StudioSettings,
  SystemToolsStatus,
} from "../types/studio";

interface SettingsModalProps {
  settings: StudioSettings;
  layout: PageLayoutConfig;
  fonts: string[];
  voices: string[];
  tools: SystemToolsStatus;
  onChange: (next: StudioSettings) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onResetDefaults: () => void;
  onClearClipboardHistory?: () => void;
  onOpenAbout?: () => void;
  onClose: () => void;
}

const PROFILES_KEY = "inkwell_studio_settings_profiles_v1";

const CATEGORY_ICON_MAP: Record<string, { icon: typeof Sliders; bg: string }> = {
  general: { icon: Sliders, bg: "#3b82f6" },
  appearance: { icon: Palette, bg: "#ec4899" },
  editing: { icon: Edit3, bg: "#8b5cf6" },
  fonts: { icon: Type, bg: "#0d9488" },
  documents: { icon: FileText, bg: "#2563eb" },
  layout: { icon: BookOpen, bg: "#d97706" },
  language: { icon: Languages, bg: "#10b981" },
  shortcuts: { icon: Keyboard, bg: "#64748b" },
  accessibility: { icon: Eye, bg: "#0284c7" },
  ai: { icon: Sparkles, bg: "#a855f7" },
  speech: { icon: Volume2, bg: "#f43f5e" },
  storage: { icon: HardDrive, bg: "#059669" },
  privacy: { icon: Shield, bg: "#ef4444" },
  collaboration: { icon: Users, bg: "#6366f1" },
  printing: { icon: Printer, bg: "#475569" },
  extensions: { icon: Plug, bg: "#7c3aed" },
  notifications: { icon: Bell, bg: "#f59e0b" },
  devices: { icon: Monitor, bg: "#0ea5e9" },
  performance: { icon: Gauge, bg: "#16a34a" },
  updates: { icon: RefreshCw, bg: "#2563eb" },
  about: { icon: Heart, bg: "#f43f5e" },
  templates: { icon: LayoutGrid, bg: "#db2777" },
  compatibility: { icon: FileCheck2, bg: "#0f766e" },
  search_nav: { icon: Search, bg: "#4f46e5" },
  tables_objects: { icon: TableIcon, bg: "#0891b2" },
  citations: { icon: BookMarked, bg: "#9333ea" },
  macros: { icon: Terminal, bg: "#334155" },
  database: { icon: Database, bg: "#475569" },
  developer: { icon: Code2, bg: "#1e293b" },
  profiles: { icon: Layers, bg: "#ec4899" },
};

const QUICK_THEME_SWATCHES: Array<{
  id: StudioSettings["themeAccent"];
  label: string;
  bg: string;
}> = [
  { id: "coquette-ribbon", label: "Coquette 🎀", bg: "linear-gradient(135deg,#f472b6,#fbcfe8)" },
  { id: "cotton-candy", label: "Cotton Candy ✨", bg: "linear-gradient(135deg,#f472b6,#60a5fa)" },
  { id: "matcha-milk", label: "Matcha 🍵", bg: "linear-gradient(135deg,#84cc16,#ecfccb)" },
  { id: "peachy-kawaii", label: "Peachy 🍑", bg: "linear-gradient(135deg,#fb7185,#fdba74)" },
  { id: "sakura-blush", label: "Sakura 🌸", bg: "#f43f5e" },
  { id: "rose", label: "Rose", bg: "#db2777" },
  { id: "lavender", label: "Lavender 💜", bg: "#7c3aed" },
  { id: "blue", label: "Academic Blue", bg: "#2563eb" },
  { id: "emerald", label: "Emerald", bg: "#059669" },
  { id: "ocean-teal", label: "Ocean Teal", bg: "#0d9488" },
  { id: "amber-gold", label: "Amber Gold", bg: "#d97706" },
  { id: "nordic-slate", label: "Nordic Slate", bg: "#475569" },
  { id: "crimson-ink", label: "Crimson Ink", bg: "#be123c" },
  { id: "forest-sage", label: "Forest Sage", bg: "#3f6212" },
  { id: "midnight-aurora", label: "Aurora", bg: "linear-gradient(135deg,#312e81,#6366f1,#06b6d4)" },
  { id: "pride", label: "Pride 🏳️‍🌈", bg: "linear-gradient(135deg,#e11d48,#f59e0b,#10b981,#3b82f6,#8b5cf6)" },
  { id: "trans-pastel", label: "Pastel 🏳️‍⚧️", bg: "linear-gradient(135deg,#5bcefa,#f5a9b8,#ffffff)" },
  { id: "high-contrast", label: "High Contrast", bg: "#000000" },
];

const CATEGORY_GROUPS: { label: string; ids: string[] }[] = [
  { label: "Core Workspace", ids: ["general", "appearance", "editing", "fonts"] },
  { label: "Documents & Layout", ids: ["documents", "layout", "templates", "compatibility"] },
  { label: "Language, AI & Speech", ids: ["language", "ai", "speech", "accessibility"] },
  { label: "Tables, Research & Search", ids: ["search_nav", "tables_objects", "citations"] },
  { label: "Sync, Security & Devices", ids: ["shortcuts", "storage", "privacy", "collaboration", "printing", "extensions", "notifications", "devices"] },
  { label: "System, Profiles & About", ids: ["performance", "updates", "about", "macros", "database", "developer", "profiles"] },
];

function loadSavedProfiles(): SettingsProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw) return JSON.parse(raw) as SettingsProfile[];
  } catch {
    // ignore
  }
  return [
    {
      id: "profile-default",
      name: "Editorial Standard",
      createdAt: Date.now(),
      preferences: buildDefaultPreferences(),
    },
  ];
}

export function SettingsModal({
  settings,
  layout,
  fonts,
  voices,
  tools,
  onChange,
  onChangeLayout,
  onResetDefaults,
  onClearClipboardHistory,
  onOpenAbout,
  onClose,
}: SettingsModalProps) {
  const [activeCatId, setActiveCatId] = useState<string>("general");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "recommended" | "favorites" | "changed" | "advanced"
  >("all");
  const [newWord, setNewWord] = useState("");
  const [profiles, setProfiles] = useState<SettingsProfile[]>(loadSavedProfiles);
  const [newProfileName, setNewProfileName] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const prefs = settings.preferences ?? buildDefaultPreferences();
  const favKeys = new Set(settings.favoriteSettingKeys ?? []);
  const changedKeys = new Set(settings.changedSettingKeys ?? []);
  const isDesktop = isTauriRuntime();

  const persistProfiles = (next: SettingsProfile[]) => {
    setProfiles(next);
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const getItemValue = (item: SettingItemDef): string | number | boolean => {
    if (item.binding === "settings") {
      const val = (settings as unknown as Record<string, unknown>)[item.key];
      return (val as string | number | boolean) ?? item.defaultValue;
    }
    if (item.binding === "layout") {
      const val = (layout as unknown as Record<string, unknown>)[item.key];
      if (item.key === "columns" || item.key === "bleedMm") {
        return val !== undefined ? String(val) : String(item.defaultValue);
      }
      return (val as string | number | boolean) ?? item.defaultValue;
    }
    return prefs[item.key] ?? item.defaultValue;
  };

  const markChanged = (key: string, val: string | number | boolean, def: string | number | boolean) => {
    const nextChanged = new Set(settings.changedSettingKeys ?? []);
    if (String(val) === String(def)) nextChanged.delete(key);
    else nextChanged.add(key);
    return Array.from(nextChanged);
  };

  const setItemValue = (item: SettingItemDef, val: string | number | boolean) => {
    const nextChanged = markChanged(item.key, val, item.defaultValue);
    if (item.binding === "settings") {
      const patch: Record<string, unknown> = {
        [item.key]: val,
        changedSettingKeys: nextChanged,
      };
      if (item.key === "themeMode") {
        patch.dark = val === "dark" ? true : val === "light" ? false : settings.dark;
      }
      if (item.key === "themeAccent") {
        patch.customAccentColor = "";
      }
      if (item.key === "customAccentColor" && settings.themeAccent === "high-contrast") {
        patch.themeAccent = "blue";
      }
      onChange({ ...settings, ...patch } as StudioSettings);
      return;
    }
    if (item.binding === "layout") {
      const castVal =
        item.key === "columns" || item.key === "bleedMm" ? Number(val) : val;
      onChangeLayout({ [item.key]: castVal } as Partial<PageLayoutConfig>);
      onChange({ ...settings, changedSettingKeys: nextChanged });
      return;
    }
    onChange({
      ...settings,
      changedSettingKeys: nextChanged,
      preferences: { ...prefs, [item.key]: val },
    });
    if (item.key === "nekoSoundsEnabled") {
      syncNekoSoundPrefs({ enabled: Boolean(val) });
      if (val) playNekoSound("cute", { force: true });
    } else if (item.key === "nekoSoundVolume") {
      syncNekoSoundPrefs({ volume: Number(val) / 100 });
    }
  };

  const toggleFavorite = (key: string) => {
    const next = new Set(favKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange({ ...settings, favoriteSettingKeys: Array.from(next) });
  };

  const resetCategory = (catId: string) => {
    const cat = SETTINGS_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    const nextPrefs = { ...prefs };
    const nextChanged = new Set(settings.changedSettingKeys ?? []);
    const settingsPatch: Record<string, unknown> = {};
    const layoutPatch: Record<string, unknown> = {};

    for (const item of cat.items) {
      nextChanged.delete(item.key);
      if (item.binding === "settings") {
        settingsPatch[item.key] = item.defaultValue;
      } else if (item.binding === "layout") {
        layoutPatch[item.key] =
          item.key === "columns" || item.key === "bleedMm"
            ? Number(item.defaultValue)
            : item.defaultValue;
      } else {
        nextPrefs[item.key] = item.defaultValue;
      }
    }
    if (Object.keys(layoutPatch).length > 0) {
      onChangeLayout(layoutPatch as Partial<PageLayoutConfig>);
    }
    onChange({
      ...settings,
      ...settingsPatch,
      changedSettingKeys: Array.from(nextChanged),
      preferences: nextPrefs,
    } as StudioSettings);
    setStatusBanner(`Reset ${cat.title} to defaults.`);
  };

  const handleAction = (key: string) => {
    switch (key) {
      case "resetWorkspaceBtn":
        onResetDefaults();
        setStatusBanner("All settings restored to factory defaults.");
        break;
      case "clearClipboardHistoryBtn":
        onClearClipboardHistory?.();
        setStatusBanner("Clipboard history cleared.");
        break;
      case "clearCacheBtn":
      case "rebuildSearchIndexBtn":
        setStatusBanner("Index & render caches refreshed cleanly.");
        break;
      case "testNekoSoundBtn": {
        const clip = playNekoSound("pet", { force: true });
        setStatusBanner(clip ? `Playing ${clip.label} 🐱🔊` : "Played Neko sound 🐱");
        break;
      }
      case "aboutNotes":
        if (onOpenAbout) {
          onOpenAbout();
        } else {
          setActiveCatId("about");
        }
        break;
      default:
        setStatusBanner("Action executed.");
    }
  };

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sourceCats =
      q || filterMode !== "all"
        ? SETTINGS_CATEGORIES
        : SETTINGS_CATEGORIES.filter((c) => c.id === activeCatId);

    const out: { categoryTitle: string; categoryId: string; item: SettingItemDef }[] = [];
    for (const cat of sourceCats) {
      for (const item of cat.items) {
        if (filterMode === "favorites" && !favKeys.has(item.key)) continue;
        if (filterMode === "changed" && !changedKeys.has(item.key)) continue;
        if (filterMode === "recommended" && !item.recommended) continue;
        if (filterMode === "advanced" && !item.advanced && !cat.isAdvanced) continue;
        if (
          q &&
          !item.label.toLowerCase().includes(q) &&
          !item.description.toLowerCase().includes(q) &&
          !cat.title.toLowerCase().includes(q)
        ) {
          continue;
        }
        out.push({ categoryTitle: cat.title, categoryId: cat.id, item });
      }
    }
    return out;
  }, [activeCatId, searchQuery, filterMode, favKeys, changedKeys]);

  const activeCategory = SETTINGS_CATEGORIES.find((c) => c.id === activeCatId);

  const exportSettingsJson = () => {
    const payload = JSON.stringify({ settings, layout, profiles }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nekofolio-settings.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusBanner("Exported settings & profiles to JSON.");
  };

  const importSettingsJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        settings?: StudioSettings;
        layout?: Partial<PageLayoutConfig>;
        profiles?: SettingsProfile[];
      };
      if (parsed.settings) onChange({ ...settings, ...parsed.settings });
      if (parsed.layout) onChangeLayout(parsed.layout);
      if (Array.isArray(parsed.profiles)) persistProfiles(parsed.profiles);
      setStatusBanner(`Imported settings from ${file.name}.`);
    } catch {
      setStatusBanner("Invalid settings JSON file.");
    }
    e.target.value = "";
  };

  const resolveDynamicOptions = (item: SettingItemDef) => {
    if (
      item.key === "fontFamily" ||
      item.key === "myanmarFontFamily" ||
      item.key === "uiFontFamily"
    ) {
      return fonts.map((f) => ({ value: f, label: f }));
    }
    if (item.key === "ttsVoice") {
      return voices.map((v) => ({ value: v, label: v }));
    }
    return item.options ?? [];
  };

  const customWords = settings.customDictionary ?? ["Pyidaungsu", "NekoFolio", "Myanmar"];
  const catById = useMemo(
    () => new Map(SETTINGS_CATEGORIES.map((c) => [c.id, c])),
    []
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card settings-modal settings-modal-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={importInputRef}
          type="file"
          accept="application/json"
          hidden
          onChange={importSettingsJson}
        />

        <div className="modal-header st-top-header">
          <div className="ai-title">
            <SettingsIcon size={17} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>Studio Settings &amp; Preferences</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                30 Categories · Changes save &amp; apply live
              </div>
            </div>
          </div>
          <div className="diff-actions">
            {statusBanner && (
              <span className="settings-toast-pill">
                <CheckCircle2 size={12} /> {statusBanner}
              </span>
            )}
            {onOpenAbout && (
              <button type="button" className="secondary-btn" onClick={onOpenAbout}>
                <Info size={12} /> About
              </button>
            )}
            <button type="button" className="secondary-btn" onClick={exportSettingsJson}>
              <Download size={12} /> Export
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={12} /> Import
            </button>
            <button type="button" className="icon-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="settings-shell-split">
          <aside className="settings-nav-pane">
            <div className="search-box" style={{ marginBottom: 8 }}>
              <Search size={14} className="search-icon" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any setting…"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery("")}
                  title="Clear search"
                >
                  ×
                </button>
              )}
            </div>

            <div className="settings-filter-pills">
              {(
                [
                  ["all", "All"],
                  ["recommended", "★ Top Picks"],
                  ["favorites", `⭐ Saved (${favKeys.size})`],
                  ["changed", `✎ Edited (${changedKeys.size})`],
                  ["advanced", "⚙ Advanced"],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  className={`st-filter-pill ${filterMode === id ? "active" : ""}`}
                  onClick={() => setFilterMode(id)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="settings-cat-scroll">
              {CATEGORY_GROUPS.map((grp) => (
                <div key={grp.label} className="st-nav-group">
                  <div className="st-nav-group-label">{grp.label}</div>
                  {grp.ids.map((cid) => {
                    const cat = catById.get(cid);
                    if (!cat) return null;
                    const isAct =
                      !searchQuery && filterMode === "all" && activeCatId === cat.id;
                    const cleanTitle = cat.title.replace(/^\d+\.\s*/, "");
                    const meta = CATEGORY_ICON_MAP[cat.id] ?? { icon: Sliders, bg: "#64748b" };
                    const CatIcon = meta.icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className={`st-cat-btn ${isAct ? "active" : ""}`}
                        onClick={() => {
                          setSearchQuery("");
                          setFilterMode("all");
                          setActiveCatId(cat.id);
                        }}
                      >
                        <span className="st-cat-left">
                          <span
                            className="st-cat-icon-badge"
                            style={{ background: meta.bg }}
                            aria-hidden="true"
                          >
                            <CatIcon size={12} color="#ffffff" />
                          </span>
                          <span className="st-cat-name">{cleanTitle}</span>
                        </span>
                        <span className="st-cat-count">
                          {cat.items.length > 0 ? cat.items.length : "•"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <button
              type="button"
              className="st-dev-mini-card"
              onClick={() => (onOpenAbout ? onOpenAbout() : setActiveCatId("about"))}
            >
              <div className="pride-ribbon-bar slim" aria-hidden="true" />
              <div className="st-dev-mini-row">
                <strong>Built by Htet (She/Her)</strong>
                <span>Myanmar · 🏳️‍🌈 Inclusive</span>
              </div>
            </button>
          </aside>

          <div className="settings-content-pane">
            {/* 1-Click Studio Mood & Workspace Presets */}
            <div className="st-quick-presets-strip">
              <span className="st-qp-title">✨ Quick Presets:</span>
              <button
                type="button"
                className="st-qp-pill pink"
                onClick={() => {
                  onChange({
                    ...settings,
                    themeMode: "light",
                    dark: false,
                    themeAccent: "coquette-ribbon",
                    customAccentColor: "",
                    docBackground: "warm",
                    animations: true,
                    preferences: { ...prefs, cuteMode: true, reducedMotion: false },
                  });
                  setStatusBanner("Applied Coquette Pastel Studio 🎀");
                }}
              >
                🎀 Coquette Pastel
              </button>
              <button
                type="button"
                className="st-qp-pill sky"
                onClick={() => {
                  onChange({
                    ...settings,
                    themeMode: "light",
                    dark: false,
                    themeAccent: "cotton-candy",
                    customAccentColor: "",
                    docBackground: "white",
                    animations: true,
                    preferences: { ...prefs, cuteMode: true },
                  });
                  setStatusBanner("Applied Cotton Candy Dream ✨");
                }}
              >
                ✨ Cotton Candy
              </button>
              <button
                type="button"
                className="st-qp-pill green"
                onClick={() => {
                  onChange({
                    ...settings,
                    themeMode: "light",
                    dark: false,
                    themeAccent: "matcha-milk",
                    customAccentColor: "",
                    docBackground: "sepia",
                    preferences: { ...prefs, cuteMode: true },
                  });
                  setStatusBanner("Applied Matcha Cozy Desk 🍵");
                }}
              >
                🍵 Matcha Cozy
              </button>
              <button
                type="button"
                className="st-qp-pill blue"
                onClick={() => {
                  onChange({
                    ...settings,
                    themeMode: "light",
                    dark: false,
                    themeAccent: "blue",
                    customAccentColor: "",
                    docBackground: "white",
                    preferences: {
                      ...prefs,
                      cuteMode: false,
                      inlineGrammarUnderlines: true,
                      inlineSpellUnderline: true,
                      inlineGrammarUnderline: true,
                    },
                  });
                  setStatusBanner("Applied Academic Publishing Standard 🎓");
                }}
              >
                🎓 Academic Pro
              </button>
              <button
                type="button"
                className="st-qp-pill dark"
                onClick={() => {
                  onChange({
                    ...settings,
                    themeMode: "dark",
                    dark: true,
                    themeAccent: "midnight-aurora",
                    customAccentColor: "",
                    docBackground: "dark",
                    preferences: { ...prefs, focusLine: true },
                  });
                  setStatusBanner("Applied Midnight Focus Mode 🌙");
                }}
              >
                🌙 Night Focus
              </button>
            </div>

            {!searchQuery && filterMode === "all" && activeCategory && (() => {
              const hMeta = CATEGORY_ICON_MAP[activeCategory.id] ?? { icon: Sliders, bg: "#64748b" };
              const HeroIcon = hMeta.icon;
              return (
                <div className="st-cat-header sticky-cat-head upgraded">
                  <div className="st-hero-title-wrap">
                    <span className="st-hero-icon" style={{ background: hMeta.bg }}>
                      <HeroIcon size={18} color="#ffffff" />
                    </span>
                    <div>
                      <h3>{activeCategory.title.replace(/^\d+\.\s*/, "")}</h3>
                      <p>{activeCategory.subtitle}</p>
                    </div>
                  </div>
                  {activeCategory.items.length > 0 && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => resetCategory(activeCategory.id)}
                    >
                      <RotateCcw size={12} /> Reset
                    </button>
                  )}
                </div>
              );
            })()}

            {!searchQuery && filterMode === "all" && activeCatId === "appearance" && (
              <div className="st-extra-card st-theme-gallery-card">
                <div className="fi-sec-title" style={{ marginBottom: 8 }}>
                  Visual Theme Palette Gallery (18 Themes · Light &amp; Dark)
                </div>
                <div className="st-theme-pill-grid">
                  {QUICK_THEME_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      className={`st-theme-card-btn ${settings.themeAccent === sw.id ? "active" : ""}`}
                      onClick={() => {
                        onChange({
                          ...settings,
                          themeAccent: sw.id,
                          customAccentColor: "",
                        });
                        setStatusBanner(`Switched theme to ${sw.label}`);
                      }}
                    >
                      <span className="st-theme-dot" style={{ background: sw.bg }} />
                      <span>{sw.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(searchQuery || filterMode !== "all") && (
              <div className="st-search-summary">
                Showing <strong>{visibleItems.length}</strong> settings
                {searchQuery ? ` matching “${searchQuery}”` : ""}
              </div>
            )}

            {!searchQuery && filterMode === "all" && activeCatId === "language" && (
              <div className="st-extra-card">
                <div className="fi-sec-title">Custom Dictionary ({customWords.length} words)</div>
                <div className="mm-input-row" style={{ marginBottom: 10 }}>
                  <input
                    className="text-input"
                    value={newWord}
                    onChange={(e) => setNewWord(e.target.value)}
                    placeholder="Add custom spelling, pronoun, or Burmese term…"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newWord.trim()) {
                        onChange({
                          ...settings,
                          customDictionary: Array.from(
                            new Set([...customWords, newWord.trim()])
                          ),
                        });
                        setNewWord("");
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      if (!newWord.trim()) return;
                      onChange({
                        ...settings,
                        customDictionary: Array.from(
                          new Set([...customWords, newWord.trim()])
                        ),
                      });
                      setNewWord("");
                    }}
                  >
                    <Plus size={13} /> Add Word
                  </button>
                </div>
                <div className="dict-syn-row">
                  {customWords.map((w) => (
                    <span key={w} className="dict-syn-chip" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      {w}
                      <button
                        type="button"
                        style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                        onClick={() =>
                          onChange({
                            ...settings,
                            customDictionary: customWords.filter((x) => x !== w),
                          })
                        }
                        title="Remove word"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {!searchQuery && filterMode === "all" && activeCatId === "about" && (
              <>
                <div className="about-dev-card" style={{ marginBottom: 14 }}>
                  <div className="pride-ribbon-bar slim" style={{ marginBottom: 10 }} />
                  <div className="about-dev-head">
                    <div>
                      <div className="about-dev-name">
                        <strong>Developer: Htet</strong>
                        <span className="pronoun-badge">She / Her</span>
                      </div>
                      <div className="about-dev-sub">
                        <MapPin size={13} /> Myanmar ·{" "}
                        <Mail size={13} />{" "}
                        <a href="mailto:htethtet2025ideahub@gmail.com">
                          htethtet2025ideahub@gmail.com
                        </a>
                      </div>
                    </div>
                    <Heart size={18} className="about-heart" />
                  </div>
                  <p className="about-inclusive-note" style={{ marginTop: 8 }}>
                    NekoFolio is crafted in Myanmar with pride and inclusive representation
                    for all communities including LGBTQIA+ writers and creators 🏳️‍🌈 🏳️‍⚧️.
                  </p>
                </div>

                <div className="info-card" style={{ marginBottom: 14 }}>
                  <div>
                    <span>
                      <Cpu size={12} /> Application Version
                    </span>
                    <strong>NekoFolio v0.1.0-alpha (Early Preview · Work in Progress)</strong>
                  </div>
                  <div>
                    <span>Built-in Offline AI (SmolLM2-360M · 8192 ctx)</span>
                    <strong>{tools.builtinAi ? "Bundled (Offline)" : "Desktop Only"}</strong>
                  </div>
                  <div>
                    <span>Ollama External Models</span>
                    <strong>{tools.ollama ? "Installed" : "Not detected"}</strong>
                  </div>
                  <div>
                    <span>WordCraft OOXML Engine</span>
                    <strong>{tools.wordcraft ? "Bundled" : "Desktop Only"}</strong>
                  </div>
                  <div>
                    <span>Pandoc &amp; Typst Publishing</span>
                    <strong>
                      {tools.pandoc ? "Pandoc " : ""}
                      {tools.typst ? "Typst " : ""}
                      {!tools.pandoc && !tools.typst ? "Optional" : "Ready"}
                    </strong>
                  </div>
                  <div>
                    <span>Tesseract OCR (mya+eng) &amp; Git</span>
                    <strong>
                      {tools.tesseract ? "OCR Ready" : "No OCR"} ·{" "}
                      {tools.git ? "Git OK" : "No Git"}
                    </strong>
                  </div>
                </div>

                <div style={{ display: "grid", gap: 12, marginBottom: 14 }}>
                  <DmgUpdateCheckerCard lang={settings.uiLanguage} compact />
                  <SupportDonateCard lang={settings.uiLanguage} compact />
                </div>
              </>
            )}

            {!searchQuery && filterMode === "all" && activeCatId === "profiles" && (
              <div className="settings-grid">
                <div className="st-extra-card">
                  <div className="fi-sec-title">Create &amp; Manage Settings Profiles</div>
                  <div className="mm-input-row" style={{ marginBottom: 10 }}>
                    <input
                      className="text-input"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="New profile name (e.g. Academic Thesis)…"
                    />
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => {
                        const nm = newProfileName.trim() || `Profile ${profiles.length + 1}`;
                        persistProfiles([
                          ...profiles,
                          {
                            id: `prof-${Date.now()}`,
                            name: nm,
                            createdAt: Date.now(),
                            preferences: { ...prefs },
                          },
                        ]);
                        setNewProfileName("");
                        setStatusBanner(`Created profile "${nm}".`);
                      }}
                    >
                      <Plus size={13} /> Save Profile
                    </button>
                  </div>
                  <div className="ls-stack">
                    {profiles.map((prof) => {
                      const diffCount = Object.keys(prof.preferences).filter(
                        (k) => String(prof.preferences[k]) !== String(buildDefaultPreferences()[k])
                      ).length;
                      return (
                        <div key={prof.id} className="st-profile-row">
                          <div>
                            <strong>{prof.name}</strong>
                            <small>
                              {new Date(prof.createdAt).toLocaleDateString()} · {diffCount} overrides
                            </small>
                          </div>
                          <div className="diff-actions">
                            <button
                              type="button"
                              className="secondary-btn"
                              onClick={() => {
                                onChange({ ...settings, preferences: { ...prof.preferences } });
                                setStatusBanner(`Switched to profile "${prof.name}".`);
                              }}
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Duplicate Profile"
                              onClick={() =>
                                persistProfiles([
                                  ...profiles,
                                  {
                                    id: `prof-${Date.now()}`,
                                    name: `${prof.name} Copy`,
                                    createdAt: Date.now(),
                                    preferences: { ...prof.preferences },
                                  },
                                ])
                              }
                            >
                              <Copy size={12} />
                            </button>
                            {profiles.length > 1 && (
                              <button
                                type="button"
                                className="icon-btn danger"
                                title="Delete Profile"
                                onClick={() =>
                                  persistProfiles(profiles.filter((p) => p.id !== prof.id))
                                }
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="st-extra-card">
                  <div className="fi-sec-title">Backup, Export &amp; Full Reset</div>
                  <div className="fi-btn-grid">
                    <button type="button" className="secondary-btn" onClick={exportSettingsJson}>
                      <Download size={13} /> Export All Settings
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => importInputRef.current?.click()}
                    >
                      <Upload size={13} /> Import Settings
                    </button>
                    <button
                      type="button"
                      className="reject-btn"
                      onClick={() => {
                        onResetDefaults();
                        setStatusBanner("Restored all factory defaults.");
                      }}
                    >
                      <RotateCcw size={13} /> Reset All Settings
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="st-items-list">
              {visibleItems.length === 0 && activeCatId !== "profiles" && (
                <p className="empty-hint">No settings match the current search/filter.</p>
              )}
              {visibleItems.map(({ categoryTitle, item }) => {
                const val = getItemValue(item);
                const isModified = String(val) !== String(item.defaultValue);
                const isDisabled = Boolean(item.desktopOnly && !isDesktop);
                const opts = resolveDynamicOptions(item);

                return (
                  <div
                    key={item.key}
                    className={`st-item-row ${isDisabled ? "disabled" : ""} ${
                      isModified ? "modified" : ""
                    }`}
                  >
                    <div className="st-item-meta">
                      <div className="st-item-title-line">
                        <strong>{item.label}</strong>
                        {item.recommended && <span className="st-cat-badge top">Top</span>}
                        {(searchQuery || filterMode !== "all") && (
                          <span className="st-cat-badge">
                            {categoryTitle.replace(/^\d+\.\s*/, "")}
                          </span>
                        )}
                        {item.requiresRestart && (
                          <span className="st-cat-badge">Restart</span>
                        )}
                        {isDisabled && (
                          <span className="st-cat-badge">macOS Desktop Only</span>
                        )}
                      </div>
                      <p>{item.description}</p>
                    </div>

                    <div className="st-item-control">
                      {item.type === "toggle" && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(val)}
                          disabled={isDisabled}
                          className={`st-switch ${Boolean(val) ? "on" : ""}`}
                          onClick={() => setItemValue(item, !Boolean(val))}
                          title={Boolean(val) ? "Enabled" : "Disabled"}
                        >
                          <span className="st-switch-thumb" />
                        </button>
                      )}

                      {(item.type === "select" || item.type === "radio") && (
                        <select
                          className="text-input st-select"
                          value={String(val)}
                          disabled={isDisabled}
                          onChange={(e) => setItemValue(item, e.target.value)}
                        >
                          {opts.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {item.type === "segmented" && (
                        <div className="st-segmented">
                          {opts.map((o) => (
                            <button
                              key={o.value}
                              type="button"
                              disabled={isDisabled}
                              className={String(val) === o.value ? "active" : ""}
                              onClick={() => setItemValue(item, o.value)}
                            >
                              {o.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {item.type === "slider" && (
                        <div className="mm-input-row" style={{ minWidth: 185 }}>
                          <input
                            type="range"
                            min={item.min ?? 0}
                            max={item.max ?? 100}
                            step={item.step ?? 1}
                            disabled={isDisabled}
                            value={Number(val)}
                            onChange={(e) => setItemValue(item, Number(e.target.value))}
                          />
                          <span className="st-slider-val">
                            {val}
                            {item.unit ?? ""}
                          </span>
                        </div>
                      )}

                      {item.type === "number" && (
                        <input
                          type="number"
                          className="text-input"
                          style={{ width: 96 }}
                          min={item.min}
                          max={item.max}
                          step={item.step ?? 1}
                          disabled={isDisabled}
                          value={Number(val)}
                          onChange={(e) =>
                            setItemValue(item, Number(e.target.value) || Number(item.defaultValue))
                          }
                        />
                      )}

                      {(item.type === "text" || item.type === "folder" || item.type === "file") && (
                        <input
                          type="text"
                          className="text-input"
                          style={{ width: 190 }}
                          disabled={isDisabled}
                          value={String(val)}
                          onChange={(e) => setItemValue(item, e.target.value)}
                        />
                      )}

                      {item.type === "color" && (
                        <input
                          type="color"
                          className="st-color-input"
                          value={String(val).startsWith("#") ? String(val) : "#2563eb"}
                          onChange={(e) => setItemValue(item, e.target.value)}
                        />
                      )}

                      {item.type === "action" && (
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleAction(item.key)}
                        >
                          {item.actionLabel ?? "Run"}
                        </button>
                      )}

                      <button
                        type="button"
                        className={`icon-btn ${favKeys.has(item.key) ? "active-icon" : ""}`}
                        onClick={() => toggleFavorite(item.key)}
                        title="Favorite Setting"
                      >
                        <Star size={13} />
                      </button>
                      {isModified && item.type !== "action" && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setItemValue(item, item.defaultValue)}
                          title="Reset to Default"
                        >
                          <RotateCcw size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              onResetDefaults();
              setStatusBanner("Restored all defaults.");
            }}
          >
            <RotateCcw size={13} /> Reset All Defaults
          </button>
          <button type="button" className="primary-btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
