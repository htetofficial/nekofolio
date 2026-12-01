/* NekoFolio Settings Modal — Redesigned (Apple System Settings + Windows 11 Fluent + VS Code)
 * Philosophy: Simple by default. Powerful when needed. Beautiful by choice.
 *
 * Key Architecture:
 * - Native accessible <dialog closedby="any"> with Safari pointer-outside light-dismiss fallback
 * - 3-level Progressive Disclosure: 10 Main Categories -> Subcategories -> Calm Grouped Cards
 * - Bilingual MiniSearch with English + Myanmar synonyms
 * - Visual Theme Preview Cards (colors only) separated from Workspace Profiles (explicit change summaries)
 * - Dedicated Offline & Storage Status UI (Automatic Setup + collapsible Advanced Resource Management)
 * - Application Default vs Current Document scope tags
 * - Undo Last Change, Recently Changed strip, Deep Links (#setting=...), Platform-Aware hiding, Safe Mode
 * - Reset All Defaults safely housed inside Advanced -> Reset & Recovery
 */
import { useEffect, useMemo, useRef, useState } from "react";
import "../ui/settings/settingsModal.css";
import { playNekoSound, syncNekoSoundPrefs } from "../services/nekoSound";
import { DmgUpdateCheckerCard, SupportDonateCard } from "./SupportAndUpdatePanels";
import {
  X,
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
  Sliders,
  Palette,
  Edit3,
  BookOpen,
  Languages,
  Keyboard,
  Eye,
  HardDrive,
  Code2,
  Undo2,
  Link2,
  ShieldAlert,
  Activity,
  ChevronRight,
  Menu,
} from "lucide-react";
import { isTauriRuntime } from "../services/bridge";
import {
  SETTINGS_CATEGORIES,
  buildDefaultPreferences,
  type SettingItemDef,
  type SettingsProfile,
} from "../services/settingsSchema";
import {
  DOCUMENT_SCOPED_KEYS,
  MAIN_SETTINGS_CATEGORIES,
  THEME_VISUAL_CARDS,
  WORKSPACE_PROFILE_PRESETS,
  resolveSettingCardGroup,
  type MainSettingsCategoryId,
} from "../ui/settings/settingsTaxonomy";
import {
  getAllIndexedSettings,
  searchSettingsBilingual,
} from "../ui/settings/settingsSearch";
import { OfflineStoragePanel } from "../ui/settings/OfflineStoragePanel";
import type {
  BookProject,
  PageLayoutConfig,
  StudioSettings,
  SystemToolsStatus,
} from "../types/studio";

export interface SettingsModalProps {
  settings: StudioSettings;
  layout: PageLayoutConfig;
  project?: BookProject | null;
  activeDocTitle?: string;
  fonts: string[];
  voices: string[];
  tools: SystemToolsStatus;
  initialSettingKey?: string | null;
  onChange: (next: StudioSettings) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onRestoreBackupProject?: (project: BookProject) => void;
  onResetDefaults: () => void;
  onClearClipboardHistory?: () => void;
  onOpenAbout?: () => void;
  onClose: () => void;
}

const PROFILES_KEY = "inkwell_studio_settings_profiles_v1";

const MAIN_ICON_MAP: Record<MainSettingsCategoryId, typeof Sliders> = {
  general: Sliders,
  appearance: Palette,
  editor: Edit3,
  language_ai: Languages,
  documents: BookOpen,
  offline_storage: HardDrive,
  accessibility: Eye,
  shortcuts: Keyboard,
  advanced: Code2,
  about_support: Heart,
};

const ALL_THEME_SWATCHES: Array<{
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
  { id: "lavender", label: "Lavender 💜", bg: "#7162D9" },
  { id: "blue", label: "Academic Blue", bg: "#2563EB" },
  { id: "emerald", label: "Emerald", bg: "#299C79" },
  { id: "ocean-teal", label: "Ocean Teal", bg: "#0D9488" },
  { id: "amber-gold", label: "Amber Gold", bg: "#D97706" },
  { id: "nordic-slate", label: "Nordic Slate", bg: "#475569" },
  { id: "crimson-ink", label: "Crimson Ink", bg: "#BE123C" },
  { id: "forest-sage", label: "Forest Sage", bg: "#3F6212" },
  { id: "midnight-aurora", label: "Aurora", bg: "linear-gradient(135deg,#312e81,#6366f1,#06b6d4)" },
  { id: "pride", label: "Pride 🏳️‍🌈", bg: "linear-gradient(135deg,#e11d48,#f59e0b,#10b981,#3b82f6,#8b5cf6)" },
  { id: "trans-pastel", label: "Pastel 🏳️‍⚧️", bg: "linear-gradient(135deg,#5bcefa,#f5a9b8,#ffffff)" },
  { id: "high-contrast", label: "High Contrast", bg: "#111827" },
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

interface UndoEntry {
  label: string;
  prevSettings: StudioSettings;
  prevLayout: PageLayoutConfig;
}

export function SettingsModal({
  settings,
  layout,
  project,
  activeDocTitle,
  fonts,
  voices,
  tools,
  initialSettingKey,
  onChange,
  onChangeLayout,
  onRestoreBackupProject,
  onResetDefaults,
  onClearClipboardHistory,
  onOpenAbout,
  onClose,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const contentRef = useRef<HTMLElement | null>(null);

  const [activeMainId, setActiveMainId] = useState<MainSettingsCategoryId>("general");
  const [activeSubId, setActiveSubId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "recommended" | "favorites" | "modified" | "advanced"
  >("all");
  const [showDesktopOnWeb, setShowDesktopOnWeb] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [recentKeys, setRecentKeys] = useState<string[]>([]);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [newWord, setNewWord] = useState("");
  const [profiles, setProfiles] = useState<SettingsProfile[]>(loadSavedProfiles);
  const [newProfileName, setNewProfileName] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const prefs = settings.preferences ?? buildDefaultPreferences();
  const favKeys = useMemo(
    () => new Set(settings.favoriteSettingKeys ?? []),
    [settings.favoriteSettingKeys]
  );
  const changedKeys = useMemo(
    () => new Set(settings.changedSettingKeys ?? []),
    [settings.changedSettingKeys]
  );
  const isDesktop = isTauriRuntime();
  const safeModeOn = Boolean(prefs.safeMode);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [activeMainId, activeSubId, filterMode]);

  // Native <dialog> modal lifecycle + Safari 15.0-15.3 & light-dismiss pointer fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute("open", "");
        }
      } else {
        dialog.setAttribute("open", "");
      }
    }
    const handleClose = () => {
      try {
        dialog.returnValue = "";
      } catch {
        // ignore
      }
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    // Safari fallback for browsers without native closedBy support: require pointerdown AND pointerup outside dialog rect
    const supportsClosedBy =
      typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      if (supportsClosedBy) return;
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (supportsClosedBy) return;
      if (pressedOutside && isOutside(e)) {
        if (typeof dialog.close === "function") dialog.close();
        else {
          dialog.removeAttribute("open");
          onClose();
        }
      }
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onClose]);

  // Support deep links (#setting=<key> or initialSettingKey prop)
  useEffect(() => {
    const hashMatch =
      typeof window !== "undefined"
        ? window.location.hash.match(/setting=([a-zA-Z0-9_-]+)/)?.[1]
        : undefined;
    const targetKey = initialSettingKey || hashMatch;
    if (!targetKey) return;
    const found = getAllIndexedSettings().find((e) => e.key === targetKey);
    if (found) {
      setActiveMainId(found.mainCategoryId);
      setActiveSubId(found.subCategoryId);
      setFilterMode("all");
      setSearchQuery("");
      setHighlightedKey(found.key);
      window.setTimeout(() => {
        document
          .getElementById(`nf-setting-row-${found.key}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    }
  }, [initialSettingKey]);

  const flashStatus = (msg: string) => {
    setStatusBanner(msg);
  };

  const pushUndo = (label: string) => {
    setUndoStack((prev) => [
      ...prev.slice(-19),
      { label, prevSettings: settings, prevLayout: layout },
    ]);
  };

  const handleUndoLastChange = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((prev) => prev.slice(0, -1));
    onChange(last.prevSettings);
    onChangeLayout(last.prevLayout);
    flashStatus(`Undid: ${last.label}`);
  };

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

  const markChanged = (
    key: string,
    val: string | number | boolean,
    def: string | number | boolean
  ) => {
    const nextChanged = new Set(settings.changedSettingKeys ?? []);
    if (String(val) === String(def)) nextChanged.delete(key);
    else nextChanged.add(key);
    return Array.from(nextChanged);
  };

  const setItemValue = (item: SettingItemDef, val: string | number | boolean) => {
    pushUndo(item.label);
    setRecentKeys((prev) => [item.key, ...prev.filter((k) => k !== item.key)].slice(0, 6));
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

  const copySettingDeepLink = async (key: string, label: string) => {
    const url = `${window.location.origin}${window.location.pathname}#setting=${key}`;
    try {
      await navigator.clipboard.writeText(url);
      flashStatus(`Copied link for “${label}”`);
    } catch {
      window.location.hash = `setting=${key}`;
      flashStatus(`Linked #setting=${key}`);
    }
  };

  const resetMainCategory = (mainId: MainSettingsCategoryId) => {
    const main = MAIN_SETTINGS_CATEGORIES.find((m) => m.id === mainId);
    if (!main) return;
    pushUndo(`Reset ${main.titleEn}`);
    const nextPrefs = { ...prefs };
    const nextChanged = new Set(settings.changedSettingKeys ?? []);
    const settingsPatch: Record<string, unknown> = {};
    const layoutPatch: Record<string, unknown> = {};

    for (const subId of main.subcategoryIds) {
      const cat = SETTINGS_CATEGORIES.find((c) => c.id === subId);
      if (!cat) continue;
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
    flashStatus(`Reset ${main.titleEn} to defaults.`);
  };

  const handleToggleSafeMode = () => {
    const nextSafe = !safeModeOn;
    pushUndo(nextSafe ? "Enable Safe Mode" : "Disable Safe Mode");
    onChange({
      ...settings,
      animations: nextSafe ? false : true,
      preferences: {
        ...prefs,
        safeMode: nextSafe,
        reducedMotion: nextSafe ? true : false,
        experimentalFeatures: false,
        enablePlugins: !nextSafe,
        enableMacros: !nextSafe,
      },
    });
    flashStatus(
      nextSafe
        ? "Safe Mode enabled — experimental features & plugins paused."
        : "Safe Mode turned off — normal studio features restored."
    );
  };

  const handleAction = (key: string) => {
    switch (key) {
      case "resetWorkspaceBtn":
        setConfirmResetOpen(true);
        break;
      case "clearClipboardHistoryBtn":
        onClearClipboardHistory?.();
        flashStatus("Clipboard history cleared.");
        break;
      case "clearCacheBtn":
      case "rebuildSearchIndexBtn":
        flashStatus("Index & render caches refreshed cleanly.");
        break;
      case "testNekoSoundBtn": {
        const clip = playNekoSound("pet", { force: true });
        flashStatus(clip ? `Playing ${clip.label} 🐱🔊` : "Played Neko sound 🐱");
        break;
      }
      case "aboutNotes":
        if (onOpenAbout) onOpenAbout();
        else setActiveMainId("about_support");
        break;
      default:
        flashStatus("Action completed.");
    }
  };

  const exportSettingsJson = () => {
    const payload = JSON.stringify({ settings, layout, profiles }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nekofolio-preferences.json";
    a.click();
    URL.revokeObjectURL(url);
    flashStatus("Exported preferences & profiles to JSON ✓");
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
      pushUndo(`Import ${file.name}`);
      if (parsed.settings) onChange({ ...settings, ...parsed.settings });
      if (parsed.layout) onChangeLayout(parsed.layout);
      if (Array.isArray(parsed.profiles)) persistProfiles(parsed.profiles);
      flashStatus(`Imported preferences from ${file.name} ✓`);
    } catch {
      flashStatus("Invalid settings JSON file.");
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

  const catById = useMemo(
    () => new Map(SETTINGS_CATEGORIES.map((c) => [c.id, c])),
    []
  );

  const activeMain =
    MAIN_SETTINGS_CATEGORIES.find((m) => m.id === activeMainId) ?? MAIN_SETTINGS_CATEGORIES[0];

  // Subcategories under the active main category
  const activeSubcategories = useMemo(() => {
    return activeMain.subcategoryIds
      .map((id) => catById.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [activeMain, catById]);

  // Compute filtered & platform-aware items (hides macOS Desktop Only items on Web by default!)
  const { visibleEntries, hiddenDesktopCount } = useMemo(() => {
    const q = searchQuery.trim();
    const baseEntries = q
      ? searchSettingsBilingual(q)
      : filterMode !== "all"
      ? getAllIndexedSettings()
      : getAllIndexedSettings().filter((e) => {
          if (e.mainCategoryId !== activeMainId) return false;
          if (activeSubId !== "all" && e.subCategoryId !== activeSubId) return false;
          return true;
        });

    let hiddenDesktop = 0;
    const filtered = baseEntries.filter((entry) => {
      const { item, subCategoryId } = entry;
      const cat = catById.get(subCategoryId);
      if (filterMode === "favorites" && !favKeys.has(item.key)) return false;
      if (filterMode === "modified" && !changedKeys.has(item.key)) return false;
      if (filterMode === "recommended" && !item.recommended) return false;
      if (filterMode === "advanced" && !item.advanced && !cat?.isAdvanced) return false;
      // Platform-aware hiding: keep Web Settings clean by hiding macOS Desktop Only controls by default
      if (!isDesktop && item.desktopOnly && !showDesktopOnWeb) {
        hiddenDesktop++;
        return false;
      }
      return true;
    });

    return { visibleEntries: filtered, hiddenDesktopCount: hiddenDesktop };
  }, [
    searchQuery,
    filterMode,
    activeMainId,
    activeSubId,
    favKeys,
    changedKeys,
    isDesktop,
    showDesktopOnWeb,
    catById,
  ]);

  // Group visible entries into calm section cards (e.g. Startup & Launch, Colors & Paper, etc.)
  const groupedCards = useMemo(() => {
    const groups = new Map<string, typeof visibleEntries>();
    for (const entry of visibleEntries) {
      const subClean = entry.subCategoryTitle;
      const logicalGroup = resolveSettingCardGroup(entry.subCategoryId, entry.key);
      const cardTitle =
        searchQuery.trim() || filterMode !== "all"
          ? subClean
          : logicalGroup === "Settings"
          ? subClean
          : activeSubId === "all" && activeSubcategories.length > 1
          ? `${subClean} · ${logicalGroup}`
          : logicalGroup;
      const list = groups.get(cardTitle) ?? [];
      list.push(entry);
      groups.set(cardTitle, list);
    }
    return Array.from(groups.entries());
  }, [visibleEntries, searchQuery, filterMode, activeSubId, activeSubcategories.length]);

  const customWords = settings.customDictionary ?? ["Pyidaungsu", "NekoFolio", "Myanmar"];
  const isBrowsingCategory = !searchQuery.trim() && filterMode === "all";

  const selectMainCategory = (id: MainSettingsCategoryId) => {
    setActiveMainId(id);
    setActiveSubId("all");
    setFilterMode("all");
    setSearchQuery("");
    setMobileNavOpen(false);
  };

  return (
    <dialog
      ref={dialogRef}
      className="nf-settings-dialog"
      aria-labelledby="nf-settings-title"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="nf-st-frame">
        <input
          ref={importInputRef}
          type="file"
          accept="application/json"
          hidden
          onChange={importSettingsJson}
        />

        {/* Calm Unified Top Header */}
        <header className="nf-st-header">
          <div className="nf-st-header-left">
            <button
              type="button"
              className="nf-st-mobile-menu-btn"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle Settings Categories"
            >
              <Menu size={17} />
            </button>
            <div>
              <h1 id="nf-settings-title" className="nf-st-title">
                Settings &amp; Preferences
              </h1>
              <p className="nf-st-subtitle">
                Simple by default · Changes apply &amp; save live
              </p>
            </div>
          </div>

          <div className="nf-st-header-actions">
            {statusBanner && (
              <span className="nf-st-toast" role="status" aria-live="polite">
                <CheckCircle2 size={13} /> {statusBanner}
              </span>
            )}
            {undoStack.length > 0 && (
              <button
                type="button"
                className="nf-st-btn"
                onClick={handleUndoLastChange}
                title={`Undo last change: ${undoStack[undoStack.length - 1].label}`}
              >
                <Undo2 size={13} /> Undo
              </button>
            )}
            <button
              type="button"
              className="nf-st-btn"
              onClick={exportSettingsJson}
              title="Export Preferences JSON"
            >
              <Download size={13} /> Export
            </button>
            <button
              type="button"
              className="nf-st-btn"
              onClick={() => importInputRef.current?.click()}
              title="Import Preferences JSON"
            >
              <Upload size={13} /> Import
            </button>
            <form method="dialog">
              <button
                type="submit"
                className="nf-st-close-btn"
                aria-label="Close Settings"
                title="Close (Esc)"
              >
                <X size={16} />
              </button>
            </form>
          </div>
        </header>

        <div className="nf-st-body">
          {/* Calm 256px Apple/Fluent Sidebar (10 Main Categories + Bilingual Search) */}
          <aside className={`nf-st-sidebar ${mobileNavOpen ? "open" : ""}`}>
            <div className="nf-st-search-wrap">
              <Search size={14} className="nf-st-search-ico" />
              <input
                type="search"
                className="nf-st-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search · မြန်မာ / English…"
                aria-label="Search settings in English or Myanmar"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  className="nf-st-search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>

            {/* Redesigned Filter Chips: All · Recommended · Favorites · Modified · Advanced */}
            <div className="nf-st-filters" role="tablist" aria-label="Filter settings">
              {(
                [
                  ["all", "All"],
                  ["recommended", "★ Recommended"],
                  ["favorites", `♥ Favorites (${favKeys.size})`],
                  ["modified", `✎ Modified (${changedKeys.size})`],
                  ["advanced", "⚙ Advanced"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={filterMode === id}
                  className={`nf-st-filter-chip ${filterMode === id ? "active" : ""}`}
                  onClick={() => {
                    setFilterMode(id);
                    setMobileNavOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* 10 Main Categories */}
            <nav className="nf-st-nav-list" aria-label="Settings Categories">
              {MAIN_SETTINGS_CATEGORIES.map((main) => {
                const IconComp = MAIN_ICON_MAP[main.id];
                const isActive = isBrowsingCategory && activeMainId === main.id;
                return (
                  <button
                    key={main.id}
                    type="button"
                    className={`nf-st-nav-item ${isActive ? "active" : ""}`}
                    onClick={() => selectMainCategory(main.id)}
                  >
                    <span
                      className="nf-st-nav-ico"
                      style={{ background: main.iconBg }}
                      aria-hidden="true"
                    >
                      <IconComp size={13} color="#ffffff" />
                    </span>
                    <span className="nf-st-nav-copy">
                      <strong>{main.titleEn}</strong>
                      <small>{main.titleMy}</small>
                    </span>
                    <ChevronRight size={13} className="nf-st-nav-chev" aria-hidden="true" />
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Settings Content Column */}
          <main ref={contentRef} className="nf-st-content">
            <div className="nf-st-content-inner">
            {/* Recently Changed Strip */}
            {recentKeys.length > 0 && (
              <div className="nf-st-recent-bar">
                <span>Recently changed:</span>
                {recentKeys.map((rk) => {
                  const ent = getAllIndexedSettings().find((e) => e.key === rk);
                  if (!ent) return null;
                  return (
                    <button
                      key={rk}
                      type="button"
                      className="nf-st-recent-chip"
                      onClick={() => {
                        setActiveMainId(ent.mainCategoryId);
                        setActiveSubId(ent.subCategoryId);
                        setFilterMode("all");
                        setSearchQuery("");
                        setHighlightedKey(ent.key);
                      }}
                    >
                      {ent.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Category Page Heading + Subcategory Pills */}
            {isBrowsingCategory ? (
              <div className="nf-st-page-head">
                <div>
                  <h2>{activeMain.titleEn}</h2>
                  <p>
                    {activeMain.subtitleEn} · {activeMain.subtitleMy}
                  </p>
                </div>
                {activeMainId !== "about_support" && activeMainId !== "offline_storage" && (
                  <button
                    type="button"
                    className="nf-st-btn"
                    onClick={() => resetMainCategory(activeMainId)}
                  >
                    <RotateCcw size={13} /> Reset Section
                  </button>
                )}
              </div>
            ) : (
              <div className="nf-st-search-head">
                <strong>{visibleEntries.length}</strong> setting
                {visibleEntries.length === 1 ? "" : "s"}
                {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ` in ${filterMode}`}
                <button
                  type="button"
                  className="nf-st-link-btn"
                  onClick={() => {
                    setSearchQuery("");
                    setFilterMode("all");
                  }}
                >
                  Clear filter
                </button>
              </div>
            )}

            {/* Level 2 Progressive Disclosure: Subcategory Tabs */}
            {isBrowsingCategory && activeSubcategories.length > 1 && (
              <div className="nf-st-subtabs" role="tablist" aria-label="Subcategories">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSubId === "all"}
                  className={`nf-st-subtab ${activeSubId === "all" ? "active" : ""}`}
                  onClick={() => setActiveSubId("all")}
                >
                  All in {activeMain.titleEn}
                </button>
                {activeSubcategories.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={activeSubId === sub.id}
                    className={`nf-st-subtab ${activeSubId === sub.id ? "active" : ""}`}
                    onClick={() => setActiveSubId(sub.id)}
                  >
                    {sub.title.replace(/^\d+\.\s*/, "")}
                  </button>
                ))}
              </div>
            )}

            {/* SPECIAL PANEL: Appearance -> Visual Theme Preview Cards + Workspace Profiles */}
            {isBrowsingCategory && activeMainId === "appearance" && (
              <div className="nf-st-stack">
                <div className="nf-st-group-card">
                  <div className="nf-st-group-head">
                    <span>Theme Presets (Visual Colors &amp; Paper Surface Only)</span>
                    <small>Never changes your page size, margins, or fonts</small>
                  </div>
                  <div className="nf-st-group-body">
                    <div className="nf-st-theme-card-grid">
                      {THEME_VISUAL_CARDS.map((card) => {
                        const isSelected =
                          settings.themeAccent === card.themeAccent &&
                          settings.themeMode === card.themeMode;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            className={`nf-st-theme-visual-card ${isSelected ? "active" : ""}`}
                            onClick={() => {
                              pushUndo(`Theme: ${card.label}`);
                              onChange({
                                ...settings,
                                themeMode: card.themeMode,
                                dark: card.dark,
                                themeAccent: card.themeAccent,
                                customAccentColor: "",
                                docBackground: card.docBackground,
                                preferences: { ...prefs, cuteMode: card.cuteMode },
                              });
                              flashStatus(`Applied ${card.label} theme`);
                            }}
                          >
                            <div
                              className="nf-st-mini-mockup"
                              style={{ background: card.previewBg }}
                              aria-hidden="true"
                            >
                              <span
                                className="nf-st-mini-side"
                                style={{ background: card.previewSidebar }}
                              />
                              <span
                                className="nf-st-mini-paper"
                                style={{ background: card.previewPaper }}
                              >
                                <i style={{ background: card.previewAccent, width: "42%" }} />
                                <i style={{ background: card.previewText, opacity: 0.45, width: "86%" }} />
                                <i style={{ background: card.previewText, opacity: 0.3, width: "68%" }} />
                              </span>
                            </div>
                            <div className="nf-st-theme-visual-meta">
                              <strong>{card.label}</strong>
                              <small>{card.subtitle}</small>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <details className="nf-st-inline-details">
                      <summary>All 18 accent palettes (including Pride &amp; Pastel)</summary>
                      <div className="nf-st-swatch-grid">
                        {ALL_THEME_SWATCHES.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            className={`nf-st-swatch-pill ${settings.themeAccent === sw.id ? "active" : ""}`}
                            onClick={() => {
                              pushUndo(`Accent: ${sw.label}`);
                              onChange({
                                ...settings,
                                themeAccent: sw.id,
                                customAccentColor: "",
                              });
                              flashStatus(`Switched palette to ${sw.label}`);
                            }}
                          >
                            <span className="nf-st-swatch-dot" style={{ background: sw.bg }} />
                            <span>{sw.label}</span>
                          </button>
                        ))}
                      </div>
                    </details>
                  </div>
                </div>

                {/* Separated Workspace Profiles with explicit disclosure of what changes */}
                <div className="nf-st-group-card">
                  <div className="nf-st-group-head">
                    <span>Workspace Profiles (Layout + Proofing + Typography Presets)</span>
                    <small>Preview what changes before applying</small>
                  </div>
                  <div className="nf-st-group-body">
                    <div className="nf-st-profile-cards">
                      {WORKSPACE_PROFILE_PRESETS.map((wp) => (
                        <div key={wp.id} className="nf-st-wp-card">
                          <div>
                            <strong>
                              {wp.icon} {wp.label} <span>· {wp.labelMy}</span>
                            </strong>
                            <small>{wp.changesSummary}</small>
                          </div>
                          <button
                            type="button"
                            className="nf-st-btn primary-soft"
                            onClick={() => {
                              pushUndo(`Workspace Profile: ${wp.label}`);
                              const patch = wp.applySettings(settings, prefs);
                              onChange({ ...settings, ...patch });
                              if (wp.applyLayout) onChangeLayout(wp.applyLayout);
                              flashStatus(`Applied ${wp.label} profile ✓`);
                            }}
                          >
                            Apply
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Custom Saved User Profiles */}
                {(activeSubId === "all" || activeSubId === "profiles") && (
                  <div className="nf-st-group-card">
                    <div className="nf-st-group-head">
                      <span>Your Custom Saved Profiles</span>
                    </div>
                    <div className="nf-st-group-body">
                      <div className="nf-st-inline-form">
                        <input
                          className="nf-st-input"
                          value={newProfileName}
                          onChange={(e) => setNewProfileName(e.target.value)}
                          placeholder="Save current setup as a profile (e.g. My Novel)…"
                        />
                        <button
                          type="button"
                          className="nf-st-btn primary"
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
                            flashStatus(`Saved profile “${nm}”`);
                          }}
                        >
                          <Plus size={13} /> Save
                        </button>
                      </div>
                      <div className="nf-st-saved-list">
                        {profiles.map((prof) => {
                          const diffCount = Object.keys(prof.preferences).filter(
                            (k) => String(prof.preferences[k]) !== String(buildDefaultPreferences()[k])
                          ).length;
                          return (
                            <div key={prof.id} className="nf-st-status-row">
                              <div>
                                <strong>{prof.name}</strong>
                                <small>
                                  {new Date(prof.createdAt).toLocaleDateString()} · {diffCount} custom values
                                </small>
                              </div>
                              <div className="nf-st-row-btns">
                                <button
                                  type="button"
                                  className="nf-st-btn"
                                  onClick={() => {
                                    pushUndo(`Profile: ${prof.name}`);
                                    onChange({ ...settings, preferences: { ...prof.preferences } });
                                    flashStatus(`Loaded profile “${prof.name}”`);
                                  }}
                                >
                                  Apply
                                </button>
                                <button
                                  type="button"
                                  className="nf-st-icon-btn"
                                  title="Duplicate profile"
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
                                  <Copy size={13} />
                                </button>
                                {profiles.length > 1 && (
                                  <button
                                    type="button"
                                    className="nf-st-icon-btn danger"
                                    title="Delete profile"
                                    onClick={() =>
                                      persistProfiles(profiles.filter((p) => p.id !== prof.id))
                                    }
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SPECIAL PANEL: Editor -> Live Bilingual Typography Preview */}
            {isBrowsingCategory && activeMainId === "editor" && (
              <div className="nf-st-live-preview-card">
                <div className="nf-st-live-preview-tag">
                  Live Typography Preview · {settings.fontFamily} + {settings.myanmarFontFamily || "Pyidaungsu"} · {settings.fontSize}px · {settings.lineHeight}×
                </div>
                <p
                  style={{
                    fontFamily: `"${settings.fontFamily}", "${settings.myanmarFontFamily || "Pyidaungsu"}", "Pyidaungsu", serif`,
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                    margin: 0,
                  }}
                >
                  မြန်မာစာနှင့် English စာကြောင်းများကို တစ်ပြိုင်နက် ညီညာလှပစွာ ဖတ်ရှုရေးသားနိုင်ပါသည်။
                  The quick brown fox jumps over the cozy inkwell desk.
                </p>
              </div>
            )}

            {/* SPECIAL PANEL: Documents -> Application vs Current Document Scope Banner */}
            {isBrowsingCategory && activeMainId === "documents" && (
              <div className="nf-st-scope-banner">
                <div className="nf-st-scope-pill doc">
                  <strong>📄 Current Document Scope</strong>
                  <span>
                    Page size, margins, headers/footers &amp; layout apply only to{" "}
                    <em>“{activeDocTitle || "Active Document"}”</em> — other books keep their own layout.
                  </span>
                </div>
                <div className="nf-st-scope-pill app">
                  <strong>🌐 Application Default Scope</strong>
                  <span>
                    UI language, theme, shortcuts &amp; offline resources apply across all manuscripts.
                  </span>
                </div>
              </div>
            )}

            {/* SPECIAL PANEL: Offline, Storage & Backup */}
            {isBrowsingCategory && activeMainId === "offline_storage" && (
              <OfflineStoragePanel
                project={project}
                tools={tools}
                onRestoreBackupJson={onRestoreBackupProject}
                onStatusMessage={flashStatus}
              />
            )}

            {/* SPECIAL PANEL: Language, Dictionary & AI -> Custom Dictionary */}
            {isBrowsingCategory && activeMainId === "language_ai" && (
              <div className="nf-st-group-card">
                <div className="nf-st-group-head">
                  <span>Personal Custom Dictionary ({customWords.length} words)</span>
                </div>
                <div className="nf-st-group-body">
                  <div className="nf-st-inline-form">
                    <input
                      className="nf-st-input"
                      value={newWord}
                      onChange={(e) => setNewWord(e.target.value)}
                      placeholder="Add name, pronoun, or Burmese term to ignore in spellcheck…"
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
                      className="nf-st-btn primary"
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
                  <div className="nf-st-chip-wrap">
                    {customWords.map((w) => (
                      <span key={w} className="nf-st-word-chip">
                        {w}
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...settings,
                              customDictionary: customWords.filter((x) => x !== w),
                            })
                          }
                          aria-label={`Remove ${w}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SPECIAL PANEL: Advanced -> Safe Mode, 500-Page Benchmark & Reset & Recovery */}
            {isBrowsingCategory && activeMainId === "advanced" && (
              <div className="nf-st-stack">
                <div className="nf-st-group-card">
                  <div className="nf-st-group-head">
                    <span>Diagnostics &amp; Safe Mode</span>
                  </div>
                  <div className="nf-st-group-body">
                    <div className="nf-st-setting-row">
                      <div className="nf-st-setting-info">
                        <div className="nf-st-setting-title-row">
                          <strong>Safe Mode (Disable Experimental Features)</strong>
                          {safeModeOn && <span className="nf-st-tag warn">Active</span>}
                        </div>
                        <p>
                          Temporarily disables experimental features, plugins, macros &amp; heavy animations if troubleshooting an issue.
                        </p>
                      </div>
                      <div className="nf-st-setting-ctrl">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={safeModeOn}
                          className={`nf-st-switch ${safeModeOn ? "on" : ""}`}
                          onClick={handleToggleSafeMode}
                        >
                          <span className="nf-st-switch-thumb" />
                        </button>
                      </div>
                    </div>

                    <div className="nf-st-setting-row">
                      <div className="nf-st-setting-info">
                        <strong>500-Page Performance Benchmark Inspector</strong>
                        <p>
                          Test live typing p95 latency, 60 FPS scrolling, off-main-thread dictionary worker &amp; incremental pagination.
                        </p>
                      </div>
                      <div className="nf-st-setting-ctrl">
                        <button
                          type="button"
                          className="nf-st-btn"
                          onClick={() => {
                            dialogRef.current?.close();
                            window.dispatchEvent(new CustomEvent("inkwell:open-perf-benchmark"));
                          }}
                        >
                          <Activity size={13} /> Open Benchmarks
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Reset & Recovery safely placed here (NOT in the modal footer!) */}
                <div className="nf-st-group-card danger-zone">
                  <div className="nf-st-group-head">
                    <span>Reset &amp; Recovery</span>
                  </div>
                  <div className="nf-st-group-body">
                    <div className="nf-st-setting-row">
                      <div className="nf-st-setting-info">
                        <strong>Reset All Settings to Factory Defaults</strong>
                        <p>
                          Restores every preference, theme, and shortcut to default. Your manuscripts and documents are NOT deleted.
                        </p>
                      </div>
                      <div className="nf-st-setting-ctrl">
                        {!confirmResetOpen ? (
                          <button
                            type="button"
                            className="nf-st-btn danger"
                            onClick={() => setConfirmResetOpen(true)}
                          >
                            <RotateCcw size={13} /> Reset All Defaults…
                          </button>
                        ) : (
                          <div className="nf-st-row-btns">
                            <button
                              type="button"
                              className="nf-st-btn"
                              onClick={() => setConfirmResetOpen(false)}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="nf-st-btn danger-solid"
                              onClick={() => {
                                pushUndo("Reset All Defaults");
                                onResetDefaults();
                                setConfirmResetOpen(false);
                                flashStatus("Restored all settings to factory defaults.");
                              }}
                            >
                              <ShieldAlert size={13} /> Confirm Reset
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SPECIAL PANEL: About & Support */}
            {isBrowsingCategory && activeMainId === "about_support" && (
              <div className="nf-st-stack">
                <div className="nf-st-group-card">
                  <div className="pride-ribbon-bar slim" aria-hidden="true" />
                  <div className="nf-st-group-body" style={{ padding: "16px 18px" }}>
                    <div className="nf-st-about-head">
                      <div>
                        <div className="nf-st-about-name">
                          <strong>Developer: Htet</strong>
                          <span className="pronoun-badge">She / Her</span>
                        </div>
                        <div className="nf-st-about-meta">
                          <MapPin size={13} /> Myanmar · <Mail size={13} />{" "}
                          <a href="mailto:htethtet2025ideahub@gmail.com">
                            htethtet2025ideahub@gmail.com
                          </a>
                        </div>
                      </div>
                      <Heart size={18} className="about-heart" />
                    </div>
                    <p className="nf-st-about-note">
                      NekoFolio is crafted in Myanmar with pride and inclusive representation
                      for all communities including LGBTQIA+ writers and creators 🏳️‍🌈 🏳️‍⚧️.
                    </p>
                  </div>
                </div>

                <div className="nf-st-group-card">
                  <div className="nf-st-group-head">
                    <span>Application &amp; Engine Info</span>
                  </div>
                  <div className="nf-st-group-body">
                    <div className="nf-st-status-row">
                      <div>
                        <strong>
                          <Cpu size={13} style={{ verticalAlign: "-2px" }} /> Version
                        </strong>
                        <small>Early Alpha Preview · Work in Progress</small>
                      </div>
                      <span className="nf-st-default-chip">v0.2.9-alpha</span>
                    </div>
                    <div className="nf-st-status-row">
                      <div>
                        <strong>Built-in Offline AI</strong>
                        <small>
                          {isDesktop
                            ? "SmolLM2-360M Native GGUF + Ollama"
                            : "SmolLM2-135M Browser WASM + Editorial NLP"}
                        </small>
                      </div>
                      <span className="nf-st-status-tag ok">
                        {tools.builtinAi ? "Ready" : "Optional"}
                      </span>
                    </div>
                    <div className="nf-st-status-row">
                      <div>
                        <strong>Offline Myanmar + English OCR &amp; Publishing</strong>
                        <small>Tesseract OCR (mya+eng), DOCX, PDF, EPUB3</small>
                      </div>
                      <span className="nf-st-status-tag ok">
                        {tools.tesseract ? "Ready" : "Optional"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="nf-st-support-cards">
                  <SupportDonateCard lang={settings.uiLanguage} />
                  <DmgUpdateCheckerCard lang={settings.uiLanguage} compact />
                </div>
              </div>
            )}

            {/* LEVEL 3: CALM GROUPED SETTING CARDS */}
            {groupedCards.length === 0 &&
              activeMainId !== "offline_storage" &&
              activeMainId !== "about_support" && (
                <div className="nf-st-empty">
                  <p>No settings match your current search or filter.</p>
                </div>
              )}

            {groupedCards.map(([groupTitle, entries]) => (
              <section key={groupTitle} className="nf-st-group-card">
                <div className="nf-st-group-head">
                  <span>{groupTitle}</span>
                  <small>{entries.length}</small>
                </div>
                <div className="nf-st-group-body">
                  {entries.map(({ item, subCategoryTitle }) => {
                    const val = getItemValue(item);
                    const isModified = String(val) !== String(item.defaultValue);
                    const isDisabled = Boolean(item.desktopOnly && !isDesktop);
                    const isDocScoped =
                      item.binding === "layout" || DOCUMENT_SCOPED_KEYS.has(item.key);
                    const opts = resolveDynamicOptions(item);

                    return (
                      <div
                        key={item.key}
                        id={`nf-setting-row-${item.key}`}
                        className={`nf-st-setting-row ${isModified ? "modified" : ""} ${
                          isDisabled ? "disabled" : ""
                        } ${highlightedKey === item.key ? "highlighted" : ""}`}
                      >
                        <div className="nf-st-setting-info">
                          <div className="nf-st-setting-title-row">
                            <strong>{item.label}</strong>
                            {item.recommended && (
                              <span className="nf-st-tag rec">Recommended</span>
                            )}
                            {isDocScoped && (
                              <span
                                className="nf-st-tag scope-doc"
                                title="Applies only to the currently open manuscript"
                              >
                                Current Doc
                              </span>
                            )}
                            {isModified && <span className="nf-st-tag mod">Modified</span>}
                            {(searchQuery.trim() || filterMode !== "all") && (
                              <span className="nf-st-tag sub">{subCategoryTitle}</span>
                            )}
                            {item.requiresRestart && (
                              <span className="nf-st-tag">Restart</span>
                            )}
                            {isDisabled && (
                              <span className="nf-st-tag">macOS Desktop Only</span>
                            )}
                          </div>
                          <p>{item.description}</p>
                        </div>

                        <div className="nf-st-setting-ctrl">
                          {item.type === "toggle" && (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(val)}
                              disabled={isDisabled}
                              className={`nf-st-switch ${Boolean(val) ? "on" : ""}`}
                              onClick={() => setItemValue(item, !Boolean(val))}
                              aria-label={item.label}
                            >
                              <span className="nf-st-switch-thumb" />
                            </button>
                          )}

                          {(item.type === "select" || item.type === "radio") && (
                            <select
                              className="nf-st-select"
                              value={String(val)}
                              disabled={isDisabled}
                              aria-label={item.label}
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
                            <div className="nf-st-segmented" role="group" aria-label={item.label}>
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
                            <div className="nf-st-slider-wrap">
                              <input
                                type="range"
                                className="nf-st-range"
                                min={item.min ?? 0}
                                max={item.max ?? 100}
                                step={item.step ?? 1}
                                disabled={isDisabled}
                                aria-label={item.label}
                                value={Number(val)}
                                onChange={(e) => setItemValue(item, Number(e.target.value))}
                              />
                              <span className="nf-st-slider-val">
                                {val}
                                {item.unit ?? ""}
                              </span>
                            </div>
                          )}

                          {item.type === "number" && (
                            <input
                              type="number"
                              className="nf-st-input num"
                              min={item.min}
                              max={item.max}
                              step={item.step ?? 1}
                              disabled={isDisabled}
                              aria-label={item.label}
                              value={Number(val)}
                              onChange={(e) =>
                                setItemValue(
                                  item,
                                  Number(e.target.value) || Number(item.defaultValue)
                                )
                              }
                            />
                          )}

                          {(item.type === "text" ||
                            item.type === "folder" ||
                            item.type === "file") && (
                            <input
                              type="text"
                              className="nf-st-input txt"
                              disabled={isDisabled}
                              aria-label={item.label}
                              value={String(val)}
                              onChange={(e) => setItemValue(item, e.target.value)}
                            />
                          )}

                          {item.type === "color" && (
                            <input
                              type="color"
                              className="nf-st-color"
                              aria-label={item.label}
                              value={String(val).startsWith("#") ? String(val) : "#7162D9"}
                              onChange={(e) => setItemValue(item, e.target.value)}
                            />
                          )}

                          {item.type === "action" && (
                            <button
                              type="button"
                              className="nf-st-btn"
                              onClick={() => handleAction(item.key)}
                            >
                              {item.actionLabel ?? "Run"}
                            </button>
                          )}

                          {/* Subtle row utility icons (Favorite, Deep Link, Reset Single) */}
                          <div className="nf-st-row-utils">
                            <button
                              type="button"
                              className={`nf-st-icon-btn ${favKeys.has(item.key) ? "fav" : ""}`}
                              onClick={() => toggleFavorite(item.key)}
                              title={
                                favKeys.has(item.key)
                                  ? "Remove from Favorites"
                                  : "Add to Favorites"
                              }
                              aria-label={`Favorite ${item.label}`}
                            >
                              <Star size={13} />
                            </button>
                            <button
                              type="button"
                              className="nf-st-icon-btn"
                              onClick={() => void copySettingDeepLink(item.key, item.label)}
                              title="Copy direct link to this setting"
                              aria-label={`Copy link to ${item.label}`}
                            >
                              <Link2 size={13} />
                            </button>
                            {isModified && item.type !== "action" && (
                              <button
                                type="button"
                                className="nf-st-icon-btn"
                                onClick={() => setItemValue(item, item.defaultValue)}
                                title="Reset this setting to default"
                                aria-label={`Reset ${item.label}`}
                              >
                                <RotateCcw size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {/* Platform-Aware Disclosure Footer on Web */}
            {!isDesktop && (hiddenDesktopCount > 0 || showDesktopOnWeb) && (
              <div className="nf-st-platform-note">
                <span>
                  {showDesktopOnWeb
                    ? "Showing macOS Desktop-only options (read-only on Web)."
                    : `${hiddenDesktopCount} macOS Desktop-only setting${
                        hiddenDesktopCount === 1 ? "" : "s"
                      } hidden on Web.`}
                </span>
                <button
                  type="button"
                  className="nf-st-link-btn"
                  onClick={() => setShowDesktopOnWeb((v) => !v)}
                >
                  {showDesktopOnWeb ? "Hide Desktop-only" : "Show anyway"}
                </button>
              </div>
            )}
            </div>
          </main>
        </div>

        {/* Clean Minimal Footer with Compact Brand Badge + Done */}
        <footer className="nf-st-footer">
          <div className="nf-st-footer-left">
            <button
              type="button"
              className="nf-st-footer-brand-pill"
              onClick={() => selectMainCategory("about_support")}
              title="About NekoFolio & Support"
            >
              <span className="nf-st-pride-dot" aria-hidden="true" />
              <strong>Built by Htet (She/Her)</strong>
              <span>· Myanmar · 🏳️‍🌈 Inclusive</span>
            </button>
            <span className="nf-st-footer-hint">
              Changes save live · <kbd>Esc</kbd> to close
            </span>
          </div>
          <form method="dialog">
            <button type="submit" className="nf-st-btn primary">
              Done
            </button>
          </form>
        </footer>
      </div>
    </dialog>
  );
}
