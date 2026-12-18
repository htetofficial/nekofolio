import { lazy, useCallback, useEffect, useRef, useState } from "react";
import {
  Sparkles,
  ShieldCheck,
  BookMarked,
  Users,
  ScanText,
  BookUp,
  Sun,
  Moon,
  Save,
  PanelLeft,
  PanelRightClose,
  PanelRightOpen,
  BookA,
  X,
  Settings,
  Home,
  SlidersHorizontal,
  AlertTriangle,
  Repeat2,
  Minimize2,
  Maximize2,
  ArrowLeftRight,
  Scan,
  Globe,
  Keyboard as KeyboardIcon,
  Calculator,
  Command,
  FileUp,
} from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  checkSystemTools,
  clearRecoverySnapshot,
  createBackupSnapshot,
  drainPendingOpenedFiles,
  exportWysiwygDocx,
  fetchUrlAsDocument,
  importDocumentFromPath,
  isLiteEdition,
  isTauriRuntime,
  listBackupSnapshots,
  listOfflineVoices,
  listSystemFonts,
  loadProject,
  openFileNative,
  pickAndImportDocument,
  readRecoverySnapshot,
  restoreBackupSnapshot,
  revealInFinder,
  saveDocumentAs,
  saveFormattedDocumentFile,
  saveNativeDocxDocument,
  saveProject,
  writeRecoverySnapshot,
  type ExportFormat,
} from "./services/bridge";
import { htmlToMarkdown, markdownToHtml } from "./services/markdown";
import { resolveDocHtml, resolveDocMarkdown } from "./editor-core/documentModel";
import {
  downloadEmergencyProjectBackup,
  subscribeSaveStatus,
  type SaveStatusEvent,
} from "./persistence/incrementalStore";
import type { PaginationTelemetry } from "./pagination/incrementalPaginator";
import { PerfBenchmarkModal, SaveRecoveryBanner } from "./ui";
import { buildMyanmarFontPairingCss, rehydrateCustomFonts } from "./services/fontSystem";
import { MenuBar } from "./components/MenuBar";
import { DocumentTabsBar } from "./components/DocumentTabsBar";
import { ManuscriptSidebar } from "./components/ManuscriptSidebar";
import { TiptapEditor } from "./components/TiptapEditor";
import { FormatInspector, type InspectorAction } from "./components/FormatInspector";
import { EditorialPanel } from "./components/EditorialPanel";
import { FloatingDock } from "./components/FloatingDock";
import { SettingsModal } from "./components/SettingsModal";
import { AboutModal } from "./components/AboutModal";
import { DmgUpdateAndSupportModal } from "./components/SupportAndUpdatePanels";
import { DictationBar } from "./components/DictationBar";
import { OptionalPanelBoundary } from "./components/OptionalPanelBoundary";

// Lazy-load optional heavy panels so PDF.js, Harper WASM, Citations, Collaboration/Yjs,
// OnlyOffice, Dictionary, Paraphraser & Export engines NEVER block or crash the Core Editor.
const DictionaryPanel = lazy(() =>
  import("./components/DictionaryPanel").then((m) => ({ default: m.DictionaryPanel }))
);
const DocxOnlyOfficeView = lazy(() =>
  import("./components/DocxOnlyOfficeView").then((m) => ({ default: m.DocxOnlyOfficeView }))
);
const ParaphrasePanel = lazy(() =>
  import("./components/ParaphrasePanel").then((m) => ({ default: m.ParaphrasePanel }))
);
const GrammarPanel = lazy(() =>
  import("./components/GrammarPanel").then((m) => ({ default: m.GrammarPanel }))
);
const CitationPanel = lazy(() =>
  import("./components/CitationPanel").then((m) => ({ default: m.CitationPanel }))
);
const CollaborationPanel = lazy(() =>
  import("./components/CollaborationPanel").then((m) => ({ default: m.CollaborationPanel }))
);
const ToolsPanel = lazy(() =>
  import("./components/ToolsPanel").then((m) => ({ default: m.ToolsPanel }))
);
const ExportModal = lazy(() =>
  import("./components/ExportModal").then((m) => ({ default: m.ExportModal }))
);
const AppShowcaseScreen = lazy(() =>
  import("./components/AppShowcaseScreen").then((m) => ({ default: m.AppShowcaseScreen }))
);
const CodeMirrorEditor = lazy(() =>
  import("./components/CodeMirrorEditor").then((m) => ({ default: m.CodeMirrorEditor }))
);
const DeviceGuideModal = lazy(() =>
  import("./components/DeviceGuideModal").then((m) => ({ default: m.DeviceGuideModal }))
);
const DoubleDocxStudio = lazy(() =>
  import("./components/DoubleDocxStudio").then((m) => ({ default: m.DoubleDocxStudio }))
);
const ResearchBrowserPanel = lazy(() =>
  import("./components/ResearchBrowserPanel").then((m) => ({ default: m.ResearchBrowserPanel }))
);
const NekoFrameStudio = lazy(() =>
  import("./components/NekoFrameStudio").then((m) => ({ default: m.NekoFrameStudio }))
);
const NekoGridStudio = lazy(() =>
  import("./components/NekoGridStudio").then((m) => ({ default: m.NekoGridStudio }))
);
const MyanmarMigrationModal = lazy(() =>
  import("./components/MyanmarMigrationModal").then((m) => ({ default: m.MyanmarMigrationModal }))
);
const MultilingualKeyboardDock = lazy(() =>
  import("./components/MultilingualKeyboardDock").then((m) => ({
    default: m.MultilingualKeyboardDock,
  }))
);
const CalculatorWidget = lazy(() =>
  import("./components/CalculatorWidget").then((m) => ({
    default: m.CalculatorWidget,
  }))
);
const NekoPressStudio = lazy(() =>
  import("./components/NekoPressStudio").then((m) => ({
    default: m.NekoPressStudio,
  }))
);
const NekoReaderStudio = lazy(() =>
  import("./components/NekoReaderStudio").then((m) => ({
    default: m.NekoReaderStudio,
  }))
);
const NekoNoteStudio = lazy(() =>
  import("./components/NekoNoteStudio").then((m) => ({
    default: m.NekoNoteStudio,
  }))
);
const LiteModulesModal = lazy(() =>
  import("./components/LiteModulesModal").then((m) => ({
    default: m.LiteModulesModal,
  }))
);
import { NekoEcosystemSwitcher } from "./components/NekoEcosystemSwitcher";
import { CommandPalette, type CommandPaletteAction } from "./components/CommandPalette";
import { LanguagePickerPopover } from "./components/LanguagePickerPopover";
import {
  WebAppChristmasControl,
  WebAppChristmasOverlay,
} from "./components/WebAppChristmasOverlay";
import { isWebAppRuntime } from "./services/runtime";
import {
  NEKO_COMPANION_WEB_APPS,
  NEKO_ECOSYSTEM_APPS,
  extractFirstHtmlTableMatrix,
  getNekoAppMeta,
  markdownToNekoFrameSlides,
  type NekoAppId,
} from "./services/nekoEcosystem";
import {
  getNekoAppBaseUrl,
  publishNekoHandoff,
  startNekoConnectBridge,
  syncEcosystemPreferences,
} from "./services/nekoConnectSdk";
import { importDocxBytesToRichDoc } from "./services/docxRoundTrip";
import { parseAnyLegacyDocOrRtfBytes } from "./services/legacyDocParser";
import {
  SECRET_FLAG_PIN_KEY,
  SecretStarFlagSurprise,
} from "./components/SecretStarFlag";
import { NewDocumentModal } from "./components/NewDocumentModal";
import { WelcomeTutorialModal } from "./components/WelcomeTutorialModal";
import { SaveAsStudioModal, ShortcutsStudioModal } from "./components/NotesAndHfModals";
import { StartScreen, type TemplateDef } from "./components/StartScreen";
import {
  CuteLoader,
  CuteToastBanner,
  emitCuteToast,
  type CuteToastPayload,
} from "./components/CuteFeedback";
import {
  detectDisplayScreenProfile,
  type DisplayLayoutModePref,
} from "./services/displayAdaptive";
import {
  UI_LANGUAGE_OPTIONS,
  detectDefaultDictationLang,
  detectDefaultPaperSize,
  detectInitialUiLanguage,
  getUiStrings,
  isRtlLanguage,
  type UiLang,
} from "./services/localization";
import type {
  BackupEntry,
  BookProject,
  ClipboardHistoryItem,
  CslCitationItem,
  DocCategory,
  DocFileFormat,
  DocumentStyleDef,
  EditorMode,
  ManuscriptDoc,
  PageLayoutConfig,
  RecentEditEntry,
  RecoverySnapshot,
  SelectedObjectContext,
  StudioSettings,
  SystemToolsStatus,
} from "./types/studio";
import { mergeCitationsUnique } from "./services/referenceParser";
import { ensureValidStyleList } from "./services/stylesEngine";
import { buildDefaultPreferences } from "./services/settingsSchema";
import { playNekoSound, syncNekoSoundPrefs } from "./services/nekoSound";
import { applyPendingAppUpdate } from "./services/offlineWebPack";
import { CURRENT_APP_VERSION } from "./services/updateChecker";

const SETTINGS_KEY = "inkwell_studio_settings_v2";
const INITIAL_DETECTED_LANG: UiLang = detectInitialUiLanguage();

const DEFAULT_LAYOUT: PageLayoutConfig = {
  paperSize: detectDefaultPaperSize(),
  margins: "normal",
  orientation: "portrait",
  columns: 1,
  multiplePages: false,
  firstLineIndent: false,
  letterSpacing: 0,
  paragraphSpacing: 14,
  dropCap: false,
  showLineNumbers: false,
  differentFirstPage: false,
  mirrorMargins: false,
  gutterPosition: "left",
  gutterWidthMm: 0,
  bleedMm: 0,
  autoNumberChapters: false,
  runningHeaders: true,
  sectionPageNumbering: false,
  bookLayoutSpread: false,
  printCropMarks: false,
  tableStyle: "classic",
  syncAllTablesStyle: false,
  pageColor: "default",
  pageBorder: "none",
  watermark: "",
  viewMode: "print",
  showHeader: true,
  headerText: "",
  showFooter: true,
  footerText: "",
  showPageNumbers: true,
  pageNumberStyle: "english",
  showCoverPage: false,
  coverTitle: "Untitled Manuscript",
  coverSubtitle: "First Edition",
  coverAuthor: "Author",
  coverStyle: "rose",
};

const DEFAULT_SETTINGS: StudioSettings = {
  fontFamily: "Charter",
  myanmarFontFamily: "Pyidaungsu",
  uiFontFamily: "Pyidaungsu",
  fontZones: {
    ui: "auto",
    body: "auto",
    heading: "auto",
    cover: "auto",
    quote: "auto",
    code: "auto",
    headerFooter: "auto",
  },
  languageFonts: {
    myanmar: "auto",
    latin: "auto",
    cjk: "auto",
    thai: "auto",
    math: "auto",
  },
  fontSize: 17,
  lineHeight: 1.8,
  ttsRate: 185,
  ttsVoice: "Default",
  dictationLang: detectDefaultDictationLang(INITIAL_DETECTED_LANG) === "my-MM" ? "my-MM" : "en-US",
  dailyGoal: 1000,
  themeMode: "light",
  dark: false,
  themeAccent: "blue",
  customAccentColor: "",
  ribbonStyle: "classic",
  sidebarPosition: "left",
  docBackground: "white",
  customDocBackground: "#fff8f6",
  pageWidth: "normal",
  density: "comfortable",
  animations: true,
  roundedCorners: true,
  uiLanguage: INITIAL_DETECTED_LANG,
  autoCorrect: true,
  dyslexiaFont: false,
  showStartScreenOnLaunch: true,
  autoSaveMs: 800,
  showFloatingDock: true,
  showRuler: true,
  pinchZoom: true,
  autoGrammarCheck: true,
  defaultAuthor: "Author",
  onlyofficeUrl: "http://localhost:8080",
  customDictionary: ["Pyidaungsu", "NekoFolio", "Myanmar"],
  favoriteSettingKeys: [],
  changedSettingKeys: [],
  preferences: buildDefaultPreferences(),
};

const CLIPBOARD_KEY = "inkwell_studio_clipboard_v1";

function loadInitialSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioSettings;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        preferences: {
          ...buildDefaultPreferences(),
          ...(parsed.preferences ?? {}),
        },
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

function loadInitialClipboard(): ClipboardHistoryItem[] {
  try {
    const raw = localStorage.getItem(CLIPBOARD_KEY);
    if (raw) return JSON.parse(raw) as ClipboardHistoryItem[];
  } catch {
    // ignore
  }
  return [];
}

export function App() {
  const [project, setProject] = useState<BookProject | null>(null);
  const [activeDocId, setActiveDocId] = useState<string>("");
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [editorMode, setEditorMode] = useState<EditorMode>("rich");
  const [saveStatus, setSaveStatus] = useState<SaveStatusEvent | null>(null);
  const [saveBannerDismissed, setSaveBannerDismissed] = useState(false);
  const [showPerfBenchmark, setShowPerfBenchmark] = useState(false);
  const [paginationTelemetry, setPaginationTelemetry] = useState<PaginationTelemetry | undefined>(undefined);
  const [settings, setSettings] = useState<StudioSettings>(loadInitialSettings);
  const [fonts, setFonts] = useState<string[]>([
    "Padauk",
    "Noto Sans Myanmar",
    "Pyidaungsu",
    "Charter",
  ]);
  const [voices, setVoices] = useState<string[]>(["Default"]);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showStartScreen, setShowStartScreen] = useState(
    () => loadInitialSettings().showStartScreenOnLaunch
  );
  const [rightTab, setRightTabState] = useState<
    | "format"
    | "ai"
    | "paraphrase"
    | "dictionary"
    | "grammar"
    | "citations"
    | "collab"
    | "tools"
    | "research"
    | null
  >("format");
  const lastRightTabRef = useRef<
    | "format"
    | "ai"
    | "paraphrase"
    | "dictionary"
    | "grammar"
    | "citations"
    | "collab"
    | "tools"
    | "research"
  >("format");
  const setRightTab = useCallback(
    (
      next:
        | "format"
        | "ai"
        | "paraphrase"
        | "dictionary"
        | "grammar"
        | "citations"
        | "collab"
        | "tools"
        | "research"
        | null
        | ((
            prev:
              | "format"
              | "ai"
              | "paraphrase"
              | "dictionary"
              | "grammar"
              | "citations"
              | "collab"
              | "tools"
              | "research"
              | null
          ) =>
            | "format"
            | "ai"
            | "paraphrase"
            | "dictionary"
            | "grammar"
            | "citations"
            | "collab"
            | "tools"
            | "research"
            | null)
    ) => {
      setRightTabState((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        if (resolved !== null) {
          lastRightTabRef.current = resolved;
        }
        return resolved;
      });
    },
    []
  );
  const handleToggleRightSidebar = useCallback(() => {
    setRightTab((prev) => (prev ? null : lastRightTabRef.current));
  }, [setRightTab]);
  const [rightDrawerWidth, setRightDrawerWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("nekofolio_right_drawer_w_v1"));
      if (Number.isFinite(saved) && saved >= 280 && saved <= 780) return saved;
    } catch {
      // ignore
    }
    return 360;
  });
  const [rightDrawerResizing, setRightDrawerResizing] = useState(false);
  const [rightDrawerPopout, setRightDrawerPopout] = useState(false);
  const [rightDrawerMax, setRightDrawerMax] = useState(false);
  const [floatingPanelRect, setFloatingPanelRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  }>(() => {
    try {
      const raw = localStorage.getItem("nekofolio_floating_panel_rect_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as { x: number; y: number; w: number; h: number };
        if (
          Number.isFinite(parsed.x) &&
          Number.isFinite(parsed.y) &&
          Number.isFinite(parsed.w) &&
          Number.isFinite(parsed.h)
        ) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return { x: 120, y: 74, w: 620, h: 600 };
  });

  const setDrawerPresetWidth = useCallback((w: number) => {
    const maxW = Math.min(780, Math.max(320, window.innerWidth - 220));
    const clamped = Math.max(280, Math.min(maxW, w));
    setRightDrawerWidth(clamped);
    try {
      localStorage.setItem("nekofolio_right_drawer_w_v1", String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const startResizeRightDrawer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (rightDrawerPopout) return;
      e.preventDefault();
      setRightDrawerResizing(true);
      const startX = e.clientX;
      const startW = rightDrawerWidth;
      const onMove = (ev: PointerEvent) => {
        const delta = startX - ev.clientX;
        const maxW = Math.min(780, Math.max(340, window.innerWidth - 220));
        const nextW = Math.max(280, Math.min(maxW, Math.round(startW + delta)));
        setRightDrawerWidth(nextW);
      };
      const onUp = () => {
        setRightDrawerResizing(false);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        setRightDrawerWidth((latest) => {
          try {
            localStorage.setItem("nekofolio_right_drawer_w_v1", String(latest));
          } catch {
            // ignore
          }
          return latest;
        });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [rightDrawerWidth, rightDrawerPopout]
  );

  const startDragFloatingPanel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!rightDrawerPopout || rightDrawerMax) return;
      if ((e.target as HTMLElement).closest("button")) return;
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = floatingPanelRect.x;
      const origY = floatingPanelRect.y;
      const onMove = (ev: PointerEvent) => {
        const nextX = Math.max(8, Math.min(window.innerWidth - 220, Math.round(origX + (ev.clientX - startX))));
        const nextY = Math.max(46, Math.min(window.innerHeight - 120, Math.round(origY + (ev.clientY - startY))));
        setFloatingPanelRect((r) => ({ ...r, x: nextX, y: nextY }));
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        setFloatingPanelRect((latest) => {
          try {
            localStorage.setItem("nekofolio_floating_panel_rect_v1", JSON.stringify(latest));
          } catch {
            // ignore
          }
          return latest;
        });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [rightDrawerPopout, rightDrawerMax, floatingPanelRect.x, floatingPanelRect.y]
  );

  const startResizeFloatingPanel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!rightDrawerPopout || rightDrawerMax) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const origW = floatingPanelRect.w;
      const origH = floatingPanelRect.h;
      const onMove = (ev: PointerEvent) => {
        const nextW = Math.max(320, Math.min(window.innerWidth - 24, Math.round(origW + (ev.clientX - startX))));
        const nextH = Math.max(340, Math.min(window.innerHeight - 64, Math.round(origH + (ev.clientY - startY))));
        setFloatingPanelRect((r) => ({ ...r, w: nextW, h: nextH }));
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        setFloatingPanelRect((latest) => {
          try {
            localStorage.setItem("nekofolio_floating_panel_rect_v1", JSON.stringify(latest));
          } catch {
            // ignore
          }
          return latest;
        });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [rightDrawerPopout, rightDrawerMax, floatingPanelRect.w, floatingPanelRect.h]
  );
  const [zenMode, setZenMode] = useState(false);
  const [showKeyboardDock, setShowKeyboardDock] = useState(false);
  useEffect(() => {
    const onOpenDock = () => setShowKeyboardDock(true);
    window.addEventListener("nekofolio:open-keyboard-dock", onOpenDock);
    return () => window.removeEventListener("nekofolio:open-keyboard-dock", onOpenDock);
  }, []);
  const [showCompanionBar, setShowCompanionBar] = useState(true);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showLiteModules, setShowLiteModules] = useState(false);
  const [pendingReaderEpub, setPendingReaderEpub] = useState<File | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [isGlobalFileDragOver, setIsGlobalFileDragOver] = useState(false);
  const [incomingFrameSlides, setIncomingFrameSlides] = useState<{
    title: string;
    slides: Array<{ title: string; body: string }>;
    nonce: number;
  } | null>(null);
  const [incomingGridTable, setIncomingGridTable] = useState<{
    title: string;
    rows: string[][];
    nonce: number;
  } | null>(null);
  const [incomingNoteClip, setIncomingNoteClip] = useState<{
    title: string;
    content: string;
    nonce: number;
  } | null>(null);
  const dropFilesRef = useRef<(files: FileList | File[]) => void>(() => {});

  // Keep <html lang>, RTL dir, and shared Neko Ecosystem preferences synchronized
  useEffect(() => {
    const langAttr = settings.uiLanguage === "bilingual" ? "en" : settings.uiLanguage;
    document.documentElement.lang = langAttr;
    document.documentElement.dir = isRtlLanguage(settings.uiLanguage) ? "rtl" : "ltr";
    syncEcosystemPreferences({
      uiLanguage: settings.uiLanguage,
      dark: settings.themeMode === "dark" || Boolean(settings.dark),
      themeMode: settings.themeMode,
      themeAccent: settings.themeAccent,
    });
  }, [settings.uiLanguage, settings.themeMode, settings.dark, settings.themeAccent]);

  // Global Cmd+K / Ctrl+K Command Palette shortcut
  useEffect(() => {
    const onCmdK = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !e.altKey) {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onCmdK);
    return () => window.removeEventListener("keydown", onCmdK);
  }, []);

  const openEcosystemApp = useCallback((app: NekoAppId) => {
    setShowStartScreen(false);
    if (app === "nekofolio") setEditorMode("rich");
    else if (app === "nekogrid") setEditorMode("nekogrid");
    else if (app === "nekoframe") setEditorMode("nekoframe");
    else if (app === "nekopress") setEditorMode("nekopress");
    else if (app === "nekoreader") setEditorMode("nekoreader");
    else if (app === "nekonote") setEditorMode("nekonote");
  }, []);

  useEffect(() => {
    const stopConnect = startNekoConnectBridge((cmd) => {
      if (cmd.action === "KEY_TEXT" && cmd.detail) {
        window.dispatchEvent(new CustomEvent("inkwell:insert-text", { detail: cmd.detail }));
        emitCuteToast(
          "info",
          "Neko Remote Keystroke",
          `Inserted from ${cmd.fromDevice || "Phone"}: ${cmd.detail.slice(0, 60)}`
        );
      } else if (cmd.action === "SLIDE_NEXT" || cmd.action === "SLIDE_PREV") {
        window.dispatchEvent(new CustomEvent("inkwell:remote-slide", { detail: { action: cmd.action } }));
      }
    });
    return () => stopConnect();
  }, []);

  useEffect(() => {
    if (!project || !project.docs.length) return;
    const activeDoc = project.docs.find((d) => d.id === activeDocId) ?? project.docs[0];
    if (!activeDoc) return;
    const timer = window.setTimeout(() => {
      const appName =
        editorMode === "nekoframe"
          ? "NekoFrame"
          : editorMode === "nekogrid"
          ? "NekoGrid"
          : editorMode === "nekopress"
          ? "NekoPress"
          : editorMode === "nekoreader"
          ? "NekoReader"
          : editorMode === "nekonote"
          ? "NekoNote"
          : "NekoFolio";
      publishNekoHandoff({
        app: appName,
        title: activeDoc.title || "Untitled Document",
        cursor: `${activeDoc.fileFormat?.toUpperCase() || "DOCX"} · ${editorMode} mode`,
        excerpt: (activeDoc.markdown || "").replace(/\s+/g, " ").trim().slice(0, 120),
        launchHref: "../",
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project, activeDocId, editorMode]);

  useEffect(() => {
    const onToggleCalc = () => setShowCalculator((v) => !v);
    const onOpenBookStudio = (ev: Event) => {
      const tab = (ev as CustomEvent<{ tab?: "paged" | "foliate" }>).detail?.tab || "paged";
      openEcosystemApp(tab === "foliate" ? "nekoreader" : "nekopress");
    };
    const onOpenEcoApp = (ev: Event) => {
      const app = (ev as CustomEvent<{ app?: NekoAppId }>).detail?.app;
      if (app) openEcosystemApp(app);
    };
    const onOpenLiteMods = () => setShowLiteModules(true);
    window.addEventListener("inkwell:toggle-calculator", onToggleCalc);
    window.addEventListener("inkwell:open-book-studio", onOpenBookStudio);
    window.addEventListener("inkwell:open-ecosystem-app", onOpenEcoApp);
    window.addEventListener("inkwell:open-lite-modules", onOpenLiteMods);
    return () => {
      window.removeEventListener("inkwell:toggle-calculator", onToggleCalc);
      window.removeEventListener("inkwell:open-book-studio", onOpenBookStudio);
      window.removeEventListener("inkwell:open-ecosystem-app", onOpenEcoApp);
      window.removeEventListener("inkwell:open-lite-modules", onOpenLiteMods);
    };
  }, [openEcosystemApp]);
  const [showMyanmarMigration, setShowMyanmarMigration] = useState(false);
  const [migrationUndoSnap, setMigrationUndoSnap] = useState<{
    docId: string;
    richHtml?: string;
    markdown: string;
  } | null>(null);
  const [zenTypewriter, setZenTypewriter] = useState(true);
  const [zenSpotlight, setZenSpotlight] = useState(false);
  const [zenTone, setZenTone] = useState<"cream" | "white" | "sepia" | "night">("cream");
  const [zenWidth, setZenWidth] = useState<"narrow" | "book" | "wide">("book");
  const [zenTypingFade, setZenTypingFade] = useState(false);
  const zenFadeTimerRef = useRef<number | null>(null);
  const [fullDisplay, setFullDisplay] = useState(false);
  const [fullDisplayFade, setFullDisplayFade] = useState(false);
  const fullDisplayFadeRef = useRef<number | null>(null);
  const wasNativeFsRef = useRef(false);
  const [showDeviceGuide, setShowDeviceGuide] = useState(false);

  const getBrowserFullscreenEl = useCallback(() => {
    if (typeof document === "undefined") return null;
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  }, []);

  const enterFullDisplay = useCallback(async () => {
    if (isTauriRuntime()) {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        await getCurrentWindow().setFullscreen(true);
      } catch {
        // Fallback to immersive CSS fullscreen
      }
      wasNativeFsRef.current = false;
      setFullDisplay(true);
      setFullDisplayFade(false);
      return;
    }

    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    let nativeSucceeded = false;
    if (typeof root.requestFullscreen === "function") {
      try {
        await root.requestFullscreen({ navigationUI: "hide" } as FullscreenOptions);
        nativeSucceeded = true;
      } catch {
        try {
          await root.requestFullscreen();
          nativeSucceeded = true;
        } catch {
          nativeSucceeded = false;
        }
      }
    } else if (typeof root.webkitRequestFullscreen === "function") {
      try {
        await Promise.resolve(root.webkitRequestFullscreen());
        nativeSucceeded = true;
      } catch {
        nativeSucceeded = false;
      }
    }

    wasNativeFsRef.current = nativeSucceeded;
    setFullDisplay(true);
    setFullDisplayFade(false);
    if (!nativeSucceeded) {
      const isIosPhone = /\biPhone\b/i.test(navigator.userAgent || "");
      emitCuteToast(
        "info",
        "Full Display Mode Active ⛶",
        isIosPhone
          ? "iPhone Safari restricts browser fullscreen — immersive display is active! Use Share → Add to Home Screen for edge-to-edge full screen."
          : "Immersive Full Display active. Tap 'Exit Full Display' or press Esc anytime."
      );
    }
  }, []);

  const exitFullDisplay = useCallback(async () => {
    wasNativeFsRef.current = false;
    if (isTauriRuntime()) {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        await getCurrentWindow().setFullscreen(false);
      } catch {
        // ignore
      }
    } else if (getBrowserFullscreenEl()) {
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      try {
        if (typeof doc.exitFullscreen === "function") {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === "function") {
          await Promise.resolve(doc.webkitExitFullscreen());
        }
      } catch {
        // ignore
      }
    }
    setFullDisplay(false);
    setFullDisplayFade(false);
  }, [getBrowserFullscreenEl]);

  const toggleFullDisplay = useCallback(async () => {
    if (fullDisplay) {
      await exitFullDisplay();
    } else {
      await enterFullDisplay();
    }
  }, [fullDisplay, enterFullDisplay, exitFullDisplay]);

  const toggleFullDisplayRef = useRef<() => void>(() => undefined);
  toggleFullDisplayRef.current = () => {
    void toggleFullDisplay();
  };

  const cleanUi = Boolean(settings.preferences?.cleanUi);
  const toggleCleanUi = useCallback(() => {
    setSettings((s) => ({
      ...s,
      preferences: {
        ...(s.preferences ?? {}),
        cleanUi: !Boolean(s.preferences?.cleanUi),
      },
    }));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.cleanUi = cleanUi ? "on" : "off";
  }, [cleanUi]);

  // Android / iPhone / iPad virtual keyboard awareness + never-stuck --vk-offset + prevent outer scroll clipping
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let prevKbOpen = false;
    let recheckTimerA: number | null = null;
    let recheckTimerB: number | null = null;

    const isEditableFocused = () => {
      const ae = document.activeElement as HTMLElement | null;
      if (!ae || ae === document.body || ae === document.documentElement) return false;
      const tag = ae.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || ae.isContentEditable || Boolean(ae.closest?.('[contenteditable="true"]'));
    };

    const syncViewport = () => {
      const rawOffset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const editableActive = isEditableFocused();
      // Only treat keyboard as open when viewport actually shrank significantly AND an editable field is focused
      // (prevents .tablet-quick-bar from ever getting stuck halfway up the page after iPad keyboard closes!)
      const kbOpen = editableActive && rawOffset > 130 && vv.height < window.innerHeight * 0.86;
      const safeVkOffset = kbOpen ? Math.min(rawOffset, Math.round(window.innerHeight * 0.62)) : 0;

      document.documentElement.dataset.keyboardOpen = kbOpen ? "on" : "off";
      document.documentElement.style.setProperty("--vv-height", `${Math.round(vv.height)}px`);
      document.documentElement.style.setProperty("--vk-offset", `${safeVkOffset}px`);

      if (kbOpen && !prevKbOpen) {
        window.dispatchEvent(new CustomEvent("inkwell:keyboard-opened"));
      }
      prevKbOpen = kbOpen;

      // iPadOS Safari / PWA can push the fixed studio shell under the status bar on text selection;
      // snap outer document scroll back to 0 so topbar & bottom status bar stay locked in frame.
      if (document.querySelector(".studio-layout") && (window.scrollY > 0 || window.scrollX > 0)) {
        window.scrollTo(0, 0);
      }
    };

    const scheduleRecheck = () => {
      syncViewport();
      if (recheckTimerA !== null) window.clearTimeout(recheckTimerA);
      if (recheckTimerB !== null) window.clearTimeout(recheckTimerB);
      recheckTimerA = window.setTimeout(syncViewport, 120);
      recheckTimerB = window.setTimeout(syncViewport, 350);
    };

    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    window.addEventListener("scroll", syncViewport, { passive: true });
    window.addEventListener("focusin", scheduleRecheck);
    window.addEventListener("focusout", scheduleRecheck);
    window.addEventListener("orientationchange", scheduleRecheck);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
      window.removeEventListener("scroll", syncViewport);
      window.removeEventListener("focusin", scheduleRecheck);
      window.removeEventListener("focusout", scheduleRecheck);
      window.removeEventListener("orientationchange", scheduleRecheck);
      if (recheckTimerA !== null) window.clearTimeout(recheckTimerA);
      if (recheckTimerB !== null) window.clearTimeout(recheckTimerB);
    };
  }, []);

  // Live Web/PWA Version Update Notifier (informs older cached versions when fixes or new builds ship!)
  const [webUpdateBanner, setWebUpdateBanner] = useState<{
    remoteVersion: string;
    whatsNewEn?: string;
    whatsNewMy?: string;
  } | null>(null);
  const [webUpdateDismissed, setWebUpdateDismissed] = useState(false);

  useEffect(() => {
    if (isTauriRuntime()) return;
    let cancelled = false;
    const base = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
    const runningVersion =
      document.querySelector('meta[name="nekofolio-version"]')?.getAttribute("content")?.trim() || "";

    const checkLiveManifest = async () => {
      if (cancelled || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
      try {
        const res = await fetch(`${base}offline-manifest.json?check=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          version?: string;
          whatsNewEn?: string;
          whatsNewMy?: string;
        };
        const remoteVer = String(data?.version || "").trim();
        if (!remoteVer) return;
        const isDifferentBuild = runningVersion
          ? remoteVer !== runningVersion
          : !remoteVer.startsWith(`${CURRENT_APP_VERSION}-`);
        if (isDifferentBuild) {
          if (!cancelled) {
            setWebUpdateBanner({
              remoteVersion: remoteVer,
              whatsNewEn: data.whatsNewEn,
              whatsNewMy: data.whatsNewMy,
            });
          }
        }
      } catch {
        // Offline or network transient — stay silent
      }
    };

    const onSwMessage = (ev: MessageEvent) => {
      const msg = ev.data || {};
      if (msg.type === "NEKO_SW_UPDATE_READY") {
        void checkLiveManifest();
        setWebUpdateBanner((prev) =>
          prev ?? {
            remoteVersion: `SW v${String(msg.version || "new")}`,
          }
        );
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
      navigator.serviceWorker
        .getRegistration(base)
        .then((reg) => {
          if (!reg || cancelled) return;
          if (reg.waiting) {
            void checkLiveManifest();
            setWebUpdateBanner((prev) => prev ?? { remoteVersion: "New Update" });
          }
          reg.addEventListener("updatefound", () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener("statechange", () => {
              if (nw.state === "installed" && navigator.serviceWorker.controller) {
                void checkLiveManifest();
                setWebUpdateBanner((prev) => prev ?? { remoteVersion: "New Update" });
              }
            });
          });
        })
        .catch(() => undefined);
    }

    const initTimer = window.setTimeout(() => void checkLiveManifest(), 2200);
    const intervalId = window.setInterval(() => void checkLiveManifest(), 15 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void checkLiveManifest();
      }
    };
    const onOnline = () => void checkLiveManifest();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);

    return () => {
      cancelled = true;
      window.clearTimeout(initTimer);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.zenMode = zenMode ? "on" : "off";
    document.documentElement.dataset.zenTypewriter = zenMode && zenTypewriter ? "on" : "off";
    document.documentElement.dataset.zenSpotlight = zenMode && zenSpotlight ? "on" : "off";
    document.documentElement.dataset.zenTone = zenMode ? zenTone : "";
    document.documentElement.dataset.zenWidth = zenMode ? zenWidth : "";
    if (!zenMode) {
      setZenTypingFade(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        setZenMode(false);
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1) {
        setZenTypingFade(true);
        if (zenFadeTimerRef.current !== null) window.clearTimeout(zenFadeTimerRef.current);
        zenFadeTimerRef.current = window.setTimeout(() => setZenTypingFade(false), 3200);
      }
    };
    const onMove = () => setZenTypingFade(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousemove", onMove);
      if (zenFadeTimerRef.current !== null) window.clearTimeout(zenFadeTimerRef.current);
    };
  }, [zenMode, zenTypewriter, zenSpotlight, zenTone, zenWidth]);

  // Sync True Full Display (Browser / OS Fullscreen API + immersive fallback + graceful auto-fade exit pill)
  useEffect(() => {
    document.documentElement.dataset.fullDisplay = fullDisplay ? "on" : "off";
  }, [fullDisplay]);

  useEffect(() => {
    const onFsChange = () => {
      const fsEl = getBrowserFullscreenEl();
      if (fsEl) {
        wasNativeFsRef.current = true;
        setFullDisplay(true);
      } else if (wasNativeFsRef.current) {
        wasNativeFsRef.current = false;
        setFullDisplay(false);
      }
    };
    const onFsShortcut = (e: KeyboardEvent) => {
      if (e.key === "F11") {
        e.preventDefault();
        toggleFullDisplayRef.current();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFullDisplayRef.current();
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange as EventListener);
    window.addEventListener("keydown", onFsShortcut);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange as EventListener);
      window.removeEventListener("keydown", onFsShortcut);
    };
  }, [getBrowserFullscreenEl]);

  useEffect(() => {
    if (!fullDisplay) {
      setFullDisplayFade(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !zenMode && !showDeviceGuide) {
        void exitFullDisplay();
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1) {
        setFullDisplayFade(true);
        if (fullDisplayFadeRef.current !== null) window.clearTimeout(fullDisplayFadeRef.current);
        fullDisplayFadeRef.current = window.setTimeout(() => setFullDisplayFade(false), 2600);
      }
    };
    const onReveal = () => setFullDisplayFade(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousemove", onReveal, { passive: true });
    window.addEventListener("touchstart", onReveal, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousemove", onReveal);
      window.removeEventListener("touchstart", onReveal);
      if (fullDisplayFadeRef.current !== null) window.clearTimeout(fullDisplayFadeRef.current);
    };
  }, [fullDisplay, zenMode, showDeviceGuide, exitFullDisplay]);
  const [showExport, setShowExport] = useState(false);
  const [showSaveAs, setShowSaveAs] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [initialSettingKey, setInitialSettingKey] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [updateSupportModal, setUpdateSupportModal] = useState<{
    open: boolean;
    tab: "update" | "donate";
  }>({ open: false, tab: "update" });
  const [dictateOpen, setDictateOpen] = useState(false);
  const [dictateSignal, setDictateSignal] = useState(0);
  const [showShowcase, setShowShowcase] = useState(false);
  const [showSecretFlag, setShowSecretFlag] = useState(false);
  const [secretFlagPinned, setSecretFlagPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SECRET_FLAG_PIN_KEY) === "1";
    } catch {
      return false;
    }
  });
  const skipNextAutosaveRef = useRef(false);
  const openLocalDocRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const onRevealFlag = () => {
      setShowSecretFlag(true);
      playNekoSound("surprise");
    };
    const onOpenShowcaseEvt = () => setShowShowcase(true);
    const onOpenDeviceGuideEvt = () => setShowDeviceGuide(true);
    const onToggleFullDisplayEvt = () => toggleFullDisplayRef.current();
    const onOpenDmgUpdateEvt = () => setUpdateSupportModal({ open: true, tab: "update" });
    const onOpenSupportDonateEvt = () => setUpdateSupportModal({ open: true, tab: "donate" });
    const onToggleDictateEvt = () => {
      setShowStartScreen(false);
      setDictateOpen(true);
      setDictateSignal((n) => n + 1);
    };
    const onOpenLocalDocEvt = () => {
      openLocalDocRef.current();
    };
    const onSecretShortcut = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && (e.code === "KeyS" || e.key.toLowerCase() === "s")) {
        e.preventDefault();
        setShowSecretFlag((v) => {
          if (!v) playNekoSound("surprise");
          return !v;
        });
      }
      if ((e.metaKey || e.ctrlKey) && e.altKey && (e.code === "KeyD" || e.key.toLowerCase() === "d")) {
        e.preventDefault();
        setShowStartScreen(false);
        setDictateOpen(true);
        setDictateSignal((n) => n + 1);
      }
    };
    window.addEventListener("inkwell:secret-star-flag", onRevealFlag);
    window.addEventListener("inkwell:open-showcase", onOpenShowcaseEvt);
    window.addEventListener("inkwell:open-device-guide", onOpenDeviceGuideEvt);
    window.addEventListener("inkwell:toggle-full-display", onToggleFullDisplayEvt);
    window.addEventListener("inkwell:open-dmg-update", onOpenDmgUpdateEvt);
    window.addEventListener("inkwell:open-support-donate", onOpenSupportDonateEvt);
    window.addEventListener("inkwell:toggle-dictate", onToggleDictateEvt);
    window.addEventListener("inkwell:open-local-doc", onOpenLocalDocEvt);
    window.addEventListener("keydown", onSecretShortcut);

    const openSettingFromHash = () => {
      const m = window.location.hash.match(/setting=([a-zA-Z0-9_-]+)/);
      if (m?.[1]) {
        setInitialSettingKey(m[1]);
        setShowSettings(true);
      }
    };
    const onOpenSettingEvt = (e: Event) => {
      const detail = (e as CustomEvent<string | { key?: string } | undefined>).detail;
      const key =
        typeof detail === "string"
          ? detail
          : detail && typeof detail === "object"
          ? detail.key
          : undefined;
      setInitialSettingKey(key || null);
      setShowSettings(true);
    };
    openSettingFromHash();
    window.addEventListener("hashchange", openSettingFromHash);
    window.addEventListener("inkwell:open-setting", onOpenSettingEvt);

    return () => {
      window.removeEventListener("inkwell:secret-star-flag", onRevealFlag);
      window.removeEventListener("inkwell:open-showcase", onOpenShowcaseEvt);
      window.removeEventListener("inkwell:open-device-guide", onOpenDeviceGuideEvt);
      window.removeEventListener("inkwell:toggle-full-display", onToggleFullDisplayEvt);
      window.removeEventListener("inkwell:open-dmg-update", onOpenDmgUpdateEvt);
      window.removeEventListener("inkwell:open-support-donate", onOpenSupportDonateEvt);
      window.removeEventListener("inkwell:toggle-dictate", onToggleDictateEvt);
      window.removeEventListener("inkwell:open-local-doc", onOpenLocalDocEvt);
      window.removeEventListener("keydown", onSecretShortcut);
      window.removeEventListener("hashchange", openSettingFromHash);
      window.removeEventListener("inkwell:open-setting", onOpenSettingEvt);
    };
  }, []);

  const handleToggleSecretFlagPin = useCallback(() => {
    setSecretFlagPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SECRET_FLAG_PIN_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent("inkwell:secret-flag-pin-changed", { detail: next }));
      return next;
    });
  }, []);
  const [showNewDocModal, setShowNewDocModal] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => {
    try {
      return !localStorage.getItem("inkwell_tutorial_seen_v1");
    } catch {
      return false;
    }
  });
  const [saving, setSaving] = useState(false);
  const isFirstProjectLoad = useRef(true);
  const lastBackupAtRef = useRef<number>(Date.now());
  const [selectionCtx, setSelectionCtx] = useState<SelectedObjectContext>({
    kind: "text",
    hasSelection: false,
    selectedText: "",
    inTable: false,
    inBlockquote: false,
  });
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [recoveryPrompt, setRecoveryPrompt] = useState<RecoverySnapshot | null>(
    null
  );
  const [recentEdits, setRecentEdits] = useState<RecentEditEntry[]>([]);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardHistoryItem[]>(
    loadInitialClipboard
  );
  const [citeToast, setCiteToast] = useState<string | null>(null);
  const [cuteToast, setCuteToast] = useState<CuteToastPayload | null>(null);
  const [displayMetrics, setDisplayMetrics] = useState(() =>
    detectDisplayScreenProfile(
      typeof window !== "undefined" ? window.innerWidth : 1440,
      typeof window !== "undefined" ? window.innerHeight : 900,
      "auto"
    )
  );
  const [inputCtxMenu, setInputCtxMenu] = useState<{
    x: number;
    y: number;
    target: HTMLInputElement | HTMLTextAreaElement;
  } | null>(null);
  const [tools, setTools] = useState<SystemToolsStatus>({
    ollama: false,
    pandoc: false,
    typst: false,
    tesseract: false,
    git: false,
    wordcraft: false,
    builtinAi: false,
  });

  useEffect(() => {
    const onAutoCitations = (e: Event) => {
      const incoming = (e as CustomEvent<CslCitationItem[]>).detail;
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      setProject((prev) => {
        if (!prev) return prev;
        const { merged, addedCount } = mergeCitationsUnique(
          prev.citations ?? [],
          incoming
        );
        setCiteToast(
          `Auto-added ${addedCount || incoming.length} reference(s) to Citations Library`
        );
        return { ...prev, citations: merged };
      });
    };
    window.addEventListener("inkwell:auto-add-citations", onAutoCitations);
    return () =>
      window.removeEventListener("inkwell:auto-add-citations", onAutoCitations);
  }, []);

  // Sync Neko Cute Sound preferences & Zen quiet state
  useEffect(() => {
    const prefs = settings.preferences ?? {};
    syncNekoSoundPrefs({
      enabled: prefs.nekoSoundsEnabled !== false,
      volume: Number(prefs.nekoSoundVolume ?? 58) / 100,
      zenMode,
    });
  }, [settings.preferences?.nekoSoundsEnabled, settings.preferences?.nekoSoundVolume, zenMode]);

  // Global Cute Toast & Error Companion Listener
  useEffect(() => {
    let hideTimer: number | null = null;
    const onCuteToast = (e: Event) => {
      const payload = (e as CustomEvent<CuteToastPayload>).detail;
      if (!payload) return;
      setCuteToast(payload);
      if (payload.kind === "error") {
        playNekoSound("curious");
      }
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      if (payload.kind !== "error") {
        hideTimer = window.setTimeout(() => setCuteToast(null), 3800);
      }
    };
    window.addEventListener("inkwell:cute-toast", onCuteToast);
    return () => {
      window.removeEventListener("inkwell:cute-toast", onCuteToast);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, []);

  // Adaptive Display Screen Engine (Auto-adapts to Split Screen, Laptop, Desktop, Ultrawide)
  useEffect(() => {
    const modePref = (settings.preferences?.displayLayoutMode ||
      "auto") as DisplayLayoutModePref;
    let rafId: number | null = null;
    const applyDisplay = () => {
      const m = detectDisplayScreenProfile(
        window.innerWidth,
        window.innerHeight,
        modePref
      );
      setDisplayMetrics(m);
      const el = document.documentElement;
      el.dataset.screen = m.profile;
      el.dataset.tabletTier = m.tabletTier;
      el.dataset.orientation = m.isPortrait ? "portrait" : "landscape";
      el.dataset.hostOs = m.hostOs;
      el.dataset.compactTopbar = m.compactTopbar ? "on" : "off";
      el.dataset.touch = m.isTouchFriendly ? "on" : "off";
      el.dataset.overlayDrawers = m.useOverlayDrawers ? "on" : "off";
      el.style.setProperty("--adaptive-sidebar-w", `${m.recommendedSidebarWidth}px`);
      el.style.setProperty("--adaptive-canvas-pad", `${m.recommendedCanvasPadX}px`);
      el.style.setProperty("--adaptive-grid-cols", String(m.recommendedGridCols));
      if (m.autoCollapseRightPanel && modePref === "auto") {
        setRightTab((prev) => (prev ? null : prev));
      }
      if (m.autoCollapseLeftPanel && modePref === "auto") {
        setShowSidebar(false);
      }
    };
    applyDisplay();
    const onResize = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(applyDisplay);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [settings.preferences?.displayLayoutMode, setRightTab]);

  // Native Desktop App Guard (Tauri only) + Global Web Drag-and-Drop Word/Document Opener
  useEffect(() => {
    const tauriNative = isTauriRuntime();
    const closeInputCtx = () => setInputCtxMenu(null);
    const onGlobalContextMenu = (e: MouseEvent) => {
      if (!tauriNative) return;
      const target = e.target as HTMLElement | null;
      if (!target) {
        e.preventDefault();
        return;
      }
      if (target.closest(".editor-canvas")) {
        setInputCtxMenu(null);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (
        (target instanceof HTMLInputElement && target.type !== "color" && target.type !== "range") ||
        target instanceof HTMLTextAreaElement
      ) {
        setInputCtxMenu({ x: e.clientX, y: e.clientY, target });
      } else {
        setInputCtxMenu(null);
      }
    };
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (!tauriNative) return;
      const devMode = Boolean(settings.preferences?.developerMode);
      if (!devMode && (e.key === "F5" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "r"))) {
        e.preventDefault();
      }
    };
    let dragDepth = 0;
    const hasDroppedFiles = (e: DragEvent) =>
      Boolean(e.dataTransfer?.types && Array.from(e.dataTransfer.types).includes("Files"));
    const onDragEnter = (e: DragEvent) => {
      if (!hasDroppedFiles(e)) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(".editor-canvas")) return;
      e.preventDefault();
      dragDepth += 1;
      setIsGlobalFileDragOver(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!hasDroppedFiles(e)) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(".editor-canvas")) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };
    const onDragLeave = (e: DragEvent) => {
      if (!hasDroppedFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) setIsGlobalFileDragOver(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasDroppedFiles(e)) return;
      const target = e.target as HTMLElement | null;
      dragDepth = 0;
      setIsGlobalFileDragOver(false);
      // Allow image drops inside the TipTap canvas to be handled by the editor itself
      const files = e.dataTransfer?.files;
      if (
        target?.closest(".editor-canvas") &&
        files &&
        files.length > 0 &&
        Array.from(files).every((f) => f.type.startsWith("image/"))
      ) {
        return;
      }
      e.preventDefault();
      if (files && files.length > 0) {
        dropFilesRef.current(files);
      }
    };
    window.addEventListener("contextmenu", onGlobalContextMenu, true);
    window.addEventListener("click", closeInputCtx);
    window.addEventListener("keydown", onGlobalKeyDown, true);
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("contextmenu", onGlobalContextMenu, true);
      window.removeEventListener("click", closeInputCtx);
      window.removeEventListener("keydown", onGlobalKeyDown, true);
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [settings.preferences?.developerMode]);

  useEffect(() => {
    void loadProject().then((proj) => {
      setProject(proj);
      if (proj.docs.length > 0) {
        setActiveDocId(proj.docs[0].id);
        setOpenTabIds([proj.docs[0].id]);
      }
    });
    void readRecoverySnapshot().then((snap) => {
      if (snap && !snap.cleanExit && snap.project?.docs?.length > 0) {
        setRecoveryPrompt(snap);
      }
    });
    void listBackupSnapshots().then(setBackups);
    void checkSystemTools().then(setTools);
    void Promise.all([listSystemFonts(), rehydrateCustomFonts()]).then(([sys, custom]) => {
      const merged = Array.from(new Set([...custom, ...sys]));
      setFonts(merged);
    });
    void listOfflineVoices().then(setVoices);

    const onBeforeUnload = () => {
      void clearRecoverySnapshot();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  useEffect(() => {
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const isDark =
      settings.themeMode === "system" ? prefersDark : settings.themeMode === "dark";
    const prefs = settings.preferences ?? {};
    const reducedMotion = Boolean(prefs.reducedMotion) || prefersReducedMotion;
    const motionEnabled = Boolean(settings.animations) && !reducedMotion;

    const baseDurationMs = Math.max(100, Math.min(260, Number(prefs.transitionDurationMs ?? 165)));
    const speedKey = String(prefs.animationSpeed || "normal");
    const speedFactor = speedKey === "fast" ? 0.75 : speedKey === "relaxed" ? 1.3 : 1.0;
    const effectiveMs = motionEnabled ? Math.round(baseDurationMs * speedFactor) : 0;
    const fastMs = motionEnabled ? Math.max(80, Math.round(effectiveMs * 0.72)) : 0;

    const el = document.documentElement;
    el.dataset.theme = isDark ? "dark" : "light";
    el.dataset.accent = settings.themeAccent || "blue";
    el.dataset.density = settings.density;
    el.dataset.animations = motionEnabled ? "on" : "off";
    el.dataset.reducedMotion = reducedMotion ? "on" : "off";
    el.dataset.hoverFx = prefs.hoverEffects === false ? "off" : "on";
    el.dataset.smoothScroll = prefs.smoothScrolling === false ? "off" : "on";
    el.dataset.loadingAnim = prefs.loadingAnimations === false || !motionEnabled ? "off" : "on";
    el.dataset.focusRing = prefs.focusIndicators === false ? "off" : "on";
    el.dataset.textBoundaries = prefs.showTextBoundaries === true ? "on" : "off";
    el.dataset.keyboardNav = prefs.a11yKeyboardNav === false ? "off" : "on";
    el.dataset.caret = String(prefs.caretVisibility || "normal");
    el.dataset.selContrast = prefs.highSelectionContrast ? "high" : "standard";
    el.dataset.colorblind = String(prefs.colorBlindMode || "none");
    el.dataset.dyslexia = settings.dyslexiaFont ? "on" : "off";
    el.dataset.cute = prefs.cuteMode ? "on" : "off";
    el.dataset.rounded = settings.roundedCorners ? "on" : "off";
    el.dataset.sidebar = settings.sidebarPosition;

    el.style.setProperty("--motion-ms", `${effectiveMs}ms`);
    el.style.setProperty("--motion-fast", `${fastMs}ms`);

    const textScalePct = Math.max(85, Math.min(140, Number(prefs.textScale ?? 100)));
    el.style.setProperty("--text-scale", String(textScalePct / 100));

    const scalePct = Number(prefs.uiScale ?? 100);
    el.style.setProperty("--ui-scale", String(Math.max(0.75, Math.min(1.5, scalePct / 100))));
    el.style.zoom = scalePct !== 100 ? `${scalePct}%` : "";

    const PRESET_ACCENT_HEX: Record<string, string> = {
      blue: "#2563eb",
      rose: "#db2777",
      emerald: "#059669",
      lavender: "#7c3aed",
      "amber-gold": "#d97706",
      "nordic-slate": "#475569",
      "ocean-teal": "#0d9488",
      "crimson-ink": "#be123c",
      "sakura-blush": "#f43f5e",
      "forest-sage": "#3f6212",
      "midnight-aurora": "#6366f1",
      "coquette-ribbon": "#ec4899",
      "cotton-candy": "#f472b6",
      "matcha-milk": "#65a30d",
      "peachy-kawaii": "#fb7185",
      pride: "#e11d48",
      "trans-pastel": "#0ea5e9",
      "transgirl-blossom": "#ec4899",
      "lesbian-sunset": "#d52d00",
      "christmas-hearth": "#c81e3a",
      "high-contrast": "#38bdf8",
    };
    const presetHex = PRESET_ACCENT_HEX[settings.themeAccent] || "#2563eb";
    const customHex = (settings.customAccentColor || "").trim();
    const isDefaultBlueResidual =
      customHex.toLowerCase() === "#2563eb" && settings.themeAccent !== "blue";
    const useCustomHex =
      Boolean(customHex) &&
      settings.themeAccent !== "high-contrast" &&
      !isDefaultBlueResidual &&
      customHex.toLowerCase() !== presetHex;

    if (useCustomHex && customHex) {
      el.style.setProperty("--accent", customHex);
      el.style.setProperty(
        "--accent-soft",
        `color-mix(in srgb, ${customHex} 14%, transparent)`
      );
      el.style.setProperty(
        "--rail-bg",
        `linear-gradient(180deg, ${customHex} 0%, color-mix(in srgb, ${customHex} 72%, #090d16) 100%)`
      );
    } else {
      el.style.removeProperty("--accent");
      el.style.removeProperty("--accent-soft");
      el.style.removeProperty("--rail-bg");
    }

    const optVar = (key: string, cssVar: string, defVal: string) => {
      const val = typeof prefs[key] === "string" ? String(prefs[key]).trim() : "";
      if (val && val.toLowerCase() !== defVal.toLowerCase() && settings.themeAccent !== "high-contrast") {
        el.style.setProperty(cssVar, val);
      } else {
        el.style.removeProperty(cssVar);
      }
    };
    if (!isDark) {
      optVar("customBgColor", "--bg-app", "#f8fafc");
      optVar("customSurfaceColor", "--bg-surface", "#ffffff");
      optVar("customTextColor", "--text", "#111827");
      optVar("customBorderColor", "--border", "#e2e8f0");
    } else {
      el.style.removeProperty("--bg-app");
      el.style.removeProperty("--bg-surface");
      el.style.removeProperty("--text");
      el.style.removeProperty("--border");
    }
    optVar("selectionColor", "--selection-bg", "#bfdbfe");
    optVar("linkColor", "--link-color", "#2563eb");

    const gapPx = Number(prefs.pageGap ?? 22);
    el.style.setProperty("--page-gap", `${Math.max(8, Math.min(48, gapPx))}px`);
    if (prefs.pageShadow === false) {
      el.style.setProperty("--paper-shadow", "none");
    } else {
      el.style.removeProperty("--paper-shadow");
    }
    el.dataset.paperTexture = prefs.paperTexture ? "on" : "off";
    const sbW = Number(prefs.sidebarWidth ?? 256);
    if (sbW && sbW !== 256) {
      el.style.setProperty("--sidebar-width", `${sbW}px`);
    } else {
      el.style.removeProperty("--sidebar-width");
    }

    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore Safari Private / quota storage failures so settings stay active in memory
    }
  }, [settings]);

  const handleRecordClipboard = useCallback(
    (txt: string) => {
      if (settings.preferences?.enableClipboardHistory === false) return;
      const clean = txt.trim();
      if (!clean) return;
      setClipboardHistory((prev) => {
        const filtered = prev.filter((c) => c.text !== clean);
        const next = [
          { id: `clip-${Date.now()}`, text: clean, createdAt: Date.now() },
          ...filtered,
        ].slice(0, 20);
        try {
          localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [settings.preferences?.enableClipboardHistory]
  );

  const handleClearClipboardHistory = useCallback(() => {
    setClipboardHistory([]);
    try {
      localStorage.removeItem(CLIPBOARD_KEY);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!project) return;
    if (isFirstProjectLoad.current) {
      isFirstProjectLoad.current = false;
      return;
    }
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    const debounceMs = Math.max(1500, settings.autoSaveMs || 1500);
    const timer = setTimeout(() => {
      setSaving(true);
      const slimProject: BookProject = {
        ...project,
        docs: project.docs.map((d) =>
          d.docxBase64 ? { ...d, docxBase64: undefined } : d
        ),
      };
      void writeRecoverySnapshot({
        project: slimProject,
        activeDocId,
        savedAt: Date.now(),
        cleanExit: false,
      });
      const dirtySnapshot = Array.from(dirtyDocIdsRef.current);
      void saveProject(slimProject, {
        dirtyDocIds: dirtySnapshot.length > 0 ? dirtySnapshot : activeDocId ? [activeDocId] : undefined,
      }).finally(() => setSaving(false));
      if (Date.now() - lastBackupAtRef.current > 240_000) {
        lastBackupAtRef.current = Date.now();
        void createBackupSnapshot(slimProject, "Auto Backup").then(() =>
          listBackupSnapshots().then(setBackups)
        );
      }
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [project, activeDocId, settings.autoSaveMs]);

  const dirtyDocIdsRef = useRef<Set<string>>(new Set());

  const updateLayout = useCallback(
    (patch: Partial<PageLayoutConfig>) => {
      if (activeDocId) dirtyDocIdsRef.current.add(activeDocId);
      setProject((prev) => {
        if (!prev) return prev;
        const targetId =
          prev.docs.find((d) => d.id === activeDocId)?.id ?? prev.docs[0]?.id;
        return {
          ...prev,
          docs: prev.docs.map((d) =>
            d.id === targetId
              ? {
                  ...d,
                  docLayout: {
                    ...(d.docLayout ?? {}),
                    ...patch,
                  },
                  updatedAt: Date.now(),
                }
              : d
          ),
          layout: {
            ...DEFAULT_LAYOUT,
            coverTitle: prev.title,
            coverAuthor: prev.author,
            ...(prev.layout ?? {}),
            ...patch,
          },
        };
      });
    },
    [activeDocId]
  );

  const updateDoc = useCallback((docId: string, patch: Partial<ManuscriptDoc>) => {
    const contentEdited = patch.markdown !== undefined || patch.richHtml !== undefined;
    if (
      patch.title !== undefined ||
      contentEdited ||
      patch.docLayout !== undefined
    ) {
      dirtyDocIdsRef.current.add(docId);
    }
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        docs: prev.docs.map((d) =>
          d.id === docId
            ? {
                ...d,
                ...patch,
                ...(contentEdited && patch.docxBase64 === undefined ? { docxBase64: undefined } : {}),
                updatedAt: Date.now(),
              }
            : d
        ),
      };
    });
  }, []);

  const handleToggleSidebar = useCallback(() => setShowSidebar((s) => !s), []);
  const handleToggleZen = useCallback(() => setZenMode((z) => !z), []);
  const handleOpenSettings = useCallback(() => {
    setInitialSettingKey(null);
    setShowSettings(true);
  }, []);
  const handleCloseSettings = useCallback(() => {
    setShowSettings(false);
    setInitialSettingKey(null);
    try {
      if (window.location.hash.includes("setting=")) {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search
        );
      }
    } catch {
      // ignore
    }
  }, []);
  const handleRestoreBackupProject = useCallback((restored: BookProject) => {
    if (!restored || !Array.isArray(restored.docs) || restored.docs.length === 0) return;
    setProject(restored);
    setOpenTabIds([restored.docs[0].id]);
    setActiveDocId(restored.docs[0].id);
    void saveProject(restored, { forceAll: true });
  }, []);
  const handleChangeSettings = useCallback(
    (patch: Partial<StudioSettings>) => setSettings((s) => ({ ...s, ...patch })),
    []
  );
  const handleOpenPanel = useCallback(
    (
      tab:
        | "format"
        | "ai"
        | "paraphrase"
        | "grammar"
        | "dictionary"
        | "citations"
        | "collab"
        | "tools"
        | "research"
    ) => {
      setZenMode(false);
      setRightTab(tab);
    },
    [setRightTab]
  );

  const handleUpdateDocStyles = useCallback((styles: DocumentStyleDef[]) => {
    setProject((prev) => (prev ? { ...prev, styles } : prev));
  }, []);

  const handleChangeBookTitle = useCallback((title: string) => {
    setProject((prev) => (prev ? { ...prev, title } : prev));
  }, []);

  const openDocInTab = useCallback((docId: string) => {
    setActiveDocId(docId);
    setOpenTabIds((tabs) => (tabs.includes(docId) ? tabs : [...tabs, docId]));
  }, []);

  const handleAddDoc = useCallback((category: DocCategory) => {
    const id = `${category}-${Date.now()}`;
    const labelMap: Record<DocCategory, string> = {
      chapter: "New Document",
      scene: "New Section",
      character: "New Character",
      note: "New Note",
    };
    setProject((prev) => {
      if (!prev) return prev;
      const newDoc: ManuscriptDoc = {
        id,
        title: labelMap[category],
        category,
        order: prev.docs.length,
        updatedAt: Date.now(),
        fileFormat: "docx",
        docLayout: {
          paperSize: "a4",
          orientation: "portrait",
          margins: "normal",
          columns: 1,
          showCoverPage: false,
        },
        richHtml: category === "chapter" ? "<p></p>" : `<h1>${labelMap[category]}</h1><p></p>`,
        markdown: category === "chapter" ? "" : `# ${labelMap[category]}\n\n`,
      };
      return { ...prev, docs: [...prev.docs, newDoc] };
    });
    dirtyDocIdsRef.current.add(id);
    openDocInTab(id);
  }, [openDocInTab]);

  const handleDeleteDoc = useCallback((id: string) => {
    setProject((prev) => {
      if (!prev) return prev;
      const remaining = prev.docs.filter((d) => d.id !== id);
      if (remaining.length === 0) return prev;
      setActiveDocId((cur) => (cur === id ? remaining[0].id : cur));
      return { ...prev, docs: remaining };
    });
  }, []);

  const handleChangeActiveMarkdown = useCallback(
    (md: string) => {
      setProject((prev) => {
        if (!prev) return prev;
        const target =
          prev.docs.find((d) => d.id === activeDocId) ?? prev.docs[0];
        if (!target) return prev;
        dirtyDocIdsRef.current.add(target.id);
        return {
          ...prev,
          docs: prev.docs.map((d) =>
            d.id === target.id ? { ...d, markdown: md, richHtml: undefined, updatedAt: Date.now() } : d
          ),
        };
      });
    },
    [activeDocId]
  );

  // Subscribe to explicit non-silent storage status events + benchmark shortcut
  useEffect(() => {
    const unsub = subscribeSaveStatus((evt) => {
      setSaveStatus(evt);
      if (!evt.ok) {
        setSaveBannerDismissed(false);
      }
    });
    const onOpenBench = () => setShowPerfBenchmark(true);
    window.addEventListener("inkwell:open-perf-benchmark", onOpenBench);
    return () => {
      unsub();
      window.removeEventListener("inkwell:open-perf-benchmark", onOpenBench);
    };
  }, []);

  const handleChangeActivePmJson = useCallback(
    (pmJson: Record<string, unknown>, wordCount: number) => {
      setProject((prev) => {
        if (!prev) return prev;
        const target =
          prev.docs.find((d) => d.id === activeDocId) ?? prev.docs[0];
        if (!target) return prev;
        dirtyDocIdsRef.current.add(target.id);
        return {
          ...prev,
          docs: prev.docs.map((d) =>
            d.id === target.id
              ? {
                  ...d,
                  pmJson,
                  wordCountCache: wordCount,
                  markdownDirty: true,
                  updatedAt: Date.now(),
                }
              : d
          ),
        };
      });
    },
    [activeDocId]
  );

  const handleChangeActiveContent = useCallback(
    (richHtml: string, md: string) => {
      setProject((prev) => {
        if (!prev) return prev;
        const target =
          prev.docs.find((d) => d.id === activeDocId) ?? prev.docs[0];
        if (!target) return prev;
        dirtyDocIdsRef.current.add(target.id);
        return {
          ...prev,
          docs: prev.docs.map((d) =>
            d.id === target.id
              ? { ...d, richHtml, markdown: md, markdownDirty: false, updatedAt: Date.now() }
              : d
          ),
        };
      });
    },
    [activeDocId]
  );

  // Idle background sync to real native .docx file ONLY when the user actually edited the doc
  const docxSyncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!project || isFirstProjectLoad.current) return;
    const cur = project.docs.find((d) => d.id === activeDocId);
    // Only background-sync to disk if the user has ALREADY chosen a real save location (sourceFilePath).
    // Brand-new unsaved files remain safely backed up in project/recovery storage until the user's FIRST explicit Save (⌘S),
    // which always asks where to save and remembers that location forever for that file!
    if (
      !cur ||
      !cur.sourceFilePath ||
      !cur.sourceFilePath.trim() ||
      cur.fileFormat === "md" ||
      !dirtyDocIdsRef.current.has(cur.id)
    ) {
      return;
    }
    if (docxSyncTimerRef.current !== null) window.clearTimeout(docxSyncTimerRef.current);
    docxSyncTimerRef.current = window.setTimeout(() => {
      docxSyncTimerRef.current = null;
      const runSync = () => {
        if (!dirtyDocIdsRef.current.has(cur.id)) return;
        dirtyDocIdsRef.current.delete(cur.id);
        const curLayout: PageLayoutConfig = {
          ...DEFAULT_LAYOUT,
          coverTitle: project.title,
          coverAuthor: project.author,
          ...(project.layout ?? {}),
          ...(cur.docLayout ?? {}),
        };
        const fmt = cur.fileFormat || "docx";
        if (fmt !== "docx" && fmt !== "dotx") {
          void saveFormattedDocumentFile(cur, fmt, { targetPath: cur.sourceFilePath }).catch(
            () => undefined
          );
          return;
        }
        void saveNativeDocxDocument(
          cur,
          curLayout,
          settings.fontFamily,
          settings.myanmarFontFamily,
          ensureValidStyleList(project.styles),
          { promptSaveAs: false, createBackup: true }
        )
          .then((res) => {
            if (res?.docxBase64) {
              skipNextAutosaveRef.current = true;
              setProject((prev) =>
                prev
                  ? {
                      ...prev,
                      docs: prev.docs.map((d) =>
                        d.id === cur.id ? { ...d, docxBase64: res.docxBase64 } : d
                      ),
                    }
                  : prev
              );
            }
            const wc = cur.markdown.trim() ? cur.markdown.trim().split(/\s+/).length : 0;
            setRecentEdits((prevEdits) => [
              {
                id: `edit-${Date.now()}`,
                docId: cur.id,
                docTitle: cur.title || "Untitled",
                timestamp: Date.now(),
                wordCount: wc,
                wordDelta: 0,
                summary: `Saved .docx (${wc} words)`,
              },
              ...prevEdits,
            ].slice(0, 25));
          })
          .catch(() => undefined);
      };
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
          runSync,
          { timeout: 1500 }
        );
      } else {
        runSync();
      }
    }, 5200);
    return () => {
      if (docxSyncTimerRef.current !== null) window.clearTimeout(docxSyncTimerRef.current);
    };
  }, [project, activeDocId, settings.fontFamily, settings.myanmarFontFamily, updateDoc]);

  const handleSaveDocx = useCallback(
    async (promptSaveAs = false) => {
      if (!project) return;
      if (promptSaveAs) {
        setShowSaveAs(true);
        return;
      }
      const rawCur = project.docs.find((d) => d.id === activeDocId) ?? project.docs[0];
      if (!rawCur) return;
      // Lazily materialize Markdown & HTML from canonical ProseMirror JSON right before disk/DOCX save
      const cur: ManuscriptDoc = rawCur.markdownDirty
        ? {
            ...rawCur,
            markdown: resolveDocMarkdown(rawCur),
            richHtml: resolveDocHtml(rawCur),
            markdownDirty: false,
          }
        : rawCur;
      setSaving(true);
      try {
        dirtyDocIdsRef.current.delete(cur.id);
        const fmt = (cur.fileFormat || "docx") as DocFileFormat;
        const hasSavedPath = Boolean(cur.sourceFilePath && cur.sourceFilePath.trim().length > 0);
        const curLayout: PageLayoutConfig = {
          ...DEFAULT_LAYOUT,
          coverTitle: project.title,
          coverAuthor: project.author,
          ...(project.layout ?? {}),
          ...(cur.docLayout ?? {}),
        };

        if (fmt === "docx" || fmt === "dotx") {
          const res = await saveNativeDocxDocument(
            cur,
            curLayout,
            settings.fontFamily,
            settings.myanmarFontFamily,
            ensureValidStyleList(project.styles),
            // First time saving this doc -> ALWAYS ask user where to save!
            // Subsequent saves on this doc -> save silently to cur.sourceFilePath!
            { promptSaveAs: !hasSavedPath, createBackup: true }
          );
          if (!res) return; // user cancelled first-time Save dialog
          const chosenName = res.savedPath
            ? res.savedPath.split("/").pop()?.replace(/\.(docx|dotx)$/i, "")
            : undefined;
          updateDoc(cur.id, {
            fileFormat: fmt,
            docxBase64: res.docxBase64,
            ...(res.savedPath ? { sourceFilePath: res.savedPath } : {}),
            ...(!hasSavedPath && chosenName ? { title: chosenName } : {}),
          });
          const label = res.savedPath ? res.savedPath.split("/").pop() : `${cur.title}.${fmt}`;
          playNekoSound("save");
          emitCuteToast(
            "success",
            hasSavedPath ? `Saved ${label} ✨` : `Saved location locked: ${label} 💾`
          );
          return;
        }

        // All other document formats (.odt, .rtf, .html, .md, .txt, .ott):
        // First time -> ask location & remember path; subsequent saves -> direct silent write!
        const savedOther = await saveFormattedDocumentFile(cur, fmt, {
          targetPath: hasSavedPath ? cur.sourceFilePath : undefined,
          promptSaveAs: !hasSavedPath,
        });
        if (!savedOther) return; // user cancelled first-time Save dialog
        const chosenStem = savedOther
          .split("/")
          .pop()
          ?.replace(new RegExp(`\\.${fmt}$`, "i"), "");
        updateDoc(cur.id, {
          sourceFilePath: savedOther,
          ...(!hasSavedPath && chosenStem ? { title: chosenStem } : {}),
        });
        const label = savedOther.split("/").pop() || `${cur.title}.${fmt}`;
        playNekoSound("save");
        emitCuteToast(
          "success",
          hasSavedPath ? `Saved ${label} ✨` : `Saved location locked: ${label} 💾`
        );
      } catch (err) {
        emitCuteToast(
          "error",
          "Save Failed",
          err instanceof Error ? err.message : "Could not save document"
        );
      } finally {
        setSaving(false);
      }
    },
    [project, activeDocId, settings.fontFamily, settings.myanmarFontFamily, updateDoc]
  );

  const handleSaveAsExecute = useCallback(
    async ({
      filename,
      format,
      switchActivePath,
    }: {
      filename: string;
      format: ExportFormat;
      switchActivePath: boolean;
    }): Promise<string | null> => {
      if (!project) return null;
      const cur = project.docs.find((d) => d.id === activeDocId) ?? project.docs[0];
      if (!cur) return null;
      const curLayout: PageLayoutConfig = {
        ...DEFAULT_LAYOUT,
        coverTitle: project.title,
        coverAuthor: project.author,
        ...(project.layout ?? {}),
        ...(cur.docLayout ?? {}),
      };
      const html = cur.richHtml || markdownToHtml(cur.markdown || "");
      let savedPath: string | null = null;

      if (format === "docx") {
        savedPath = await exportWysiwygDocx(
          html,
          filename,
          {
            title: filename,
            author: project.author || "Author",
            layout: curLayout,
            fontFamily: settings.fontFamily,
            myanmarFontFamily: settings.myanmarFontFamily,
            docStyles: ensureValidStyleList(project.styles),
          },
          true
        );
      } else if (format === "pdf" || format === "epub") {
        savedPath = await saveDocumentAs(cur.markdown || "", filename, format, {
          paperSize: curLayout.paperSize,
          fontFamily: settings.fontFamily,
          myanmarFontFamily: settings.myanmarFontFamily,
          margins: curLayout.margins,
          orientation: curLayout.orientation,
          headerText: curLayout.headerLeft || curLayout.headerText,
          footerText: curLayout.footerLeft || curLayout.footerText,
          showPageNumbers: curLayout.showPageNumbers,
          customMarginsMm: curLayout.customMarginsMm,
          title: curLayout.showCoverPage ? curLayout.coverTitle || filename : filename,
          subtitle: curLayout.coverSubtitle,
          author: curLayout.coverAuthor || project.author,
          includeToc: false,
        });
      } else {
        savedPath = await saveFormattedDocumentFile(cur, format as DocFileFormat, {
          customName: filename,
          promptSaveAs: true,
        });
      }

      if (savedPath && switchActivePath) {
        const editableFmts: DocFileFormat[] = ["docx", "odt", "rtf", "html", "md", "txt", "dotx", "ott"];
        if (editableFmts.includes(format as DocFileFormat)) {
          updateDoc(cur.id, {
            title: filename,
            fileFormat: format as DocFileFormat,
            sourceFilePath: savedPath,
          });
        }
      }
      if (savedPath) {
        playNekoSound("save");
        emitCuteToast("success", `Saved As .${format.toUpperCase()} ✨`, savedPath.split("/").pop());
      }
      return savedPath;
    },
    [project, activeDocId, settings.fontFamily, settings.myanmarFontFamily, updateDoc]
  );

  const handleContextAwareSave = useCallback(
    (saveAs = false) => {
      if (editorMode === "nekogrid") {
        window.dispatchEvent(
          new CustomEvent(saveAs ? "inkwell:grid-save-as" : "inkwell:grid-save")
        );
        return;
      }
      if (editorMode === "nekoframe") {
        window.dispatchEvent(
          new CustomEvent(saveAs ? "inkwell:frame-save-as" : "inkwell:frame-save")
        );
        return;
      }
      if (editorMode === "nekopress") {
        window.dispatchEvent(
          new CustomEvent(saveAs ? "inkwell:press-save-as" : "inkwell:press-save")
        );
        return;
      }
      if (editorMode === "nekonote") {
        window.dispatchEvent(
          new CustomEvent(saveAs ? "inkwell:note-save-as" : "inkwell:note-save")
        );
        return;
      }
      if (editorMode === "nekoreader") {
        emitCuteToast("info", "NekoReader automatically saves your Bookshelf, Bookmarks & Reading Progress locally ✓");
        return;
      }
      void handleSaveDocx(saveAs);
    },
    [editorMode, handleSaveDocx]
  );

  const handlePromoteNoteToFolio = useCallback(
    (noteTitle: string, noteText: string) => {
      const id = `doc-note-${Date.now().toString(36)}`;
      const cleanTitle = noteTitle.trim() || "Note Document";
      const html = markdownToHtml(noteText || "");
      const newDoc: ManuscriptDoc = {
        id,
        title: cleanTitle,
        category: "chapter",
        order: project?.docs.length || 0,
        updatedAt: Date.now(),
        fileFormat: "docx",
        markdown: noteText || "",
        richHtml: html,
      };
      dirtyDocIdsRef.current.add(id);
      setProject((prev) => (prev ? { ...prev, docs: [...prev.docs, newDoc] } : prev));
      setOpenTabIds((tabs) => (tabs.includes(id) ? tabs : [...tabs, id]));
      setActiveDocId(id);
      setEditorMode("rich");
      emitCuteToast("success", `Opened "${cleanTitle}" inside NekoFolio ✓`);
    },
    [project?.docs.length]
  );

  const handleInsertNoteIntoCurrentDoc = useCallback(
    (noteTitle: string, noteText: string) => {
      const snippetMd = `${noteTitle.trim() ? `## ${noteTitle.trim()}\n\n` : ""}${noteText || ""}`.trim();
      const snippetHtml = markdownToHtml(snippetMd);
      setEditorMode("rich");
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("inkwell:insert-html", { detail: snippetHtml }));
      }, 80);
      emitCuteToast("success", "Inserted note into active NekoFolio document ✓");
    },
    []
  );

  // Global macOS Keyboard Shortcuts (Save, Save As, Export, New, Open, Close Tab, Settings, Shortcuts, Tabs, Zen)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && !e.altKey && k === "s") {
        e.preventDefault();
        handleContextAwareSave(e.shiftKey);
      } else if (mod && !e.altKey && !e.shiftKey && k === "e") {
        e.preventDefault();
        if (editorMode === "nekogrid") {
          window.dispatchEvent(new CustomEvent("inkwell:grid-save-as"));
        } else if (editorMode === "nekoframe") {
          window.dispatchEvent(new CustomEvent("inkwell:frame-save-as"));
        } else {
          setShowExport(true);
        }
      } else if (mod && !e.altKey && !e.shiftKey && k === "n") {
        e.preventDefault();
        setShowNewDocModal(true);
      } else if (mod && !e.altKey && !e.shiftKey && k === "o") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("inkwell:open-local-doc"));
      } else if (mod && !e.altKey && !e.shiftKey && k === ",") {
        e.preventDefault();
        setShowSettings((v) => !v);
      } else if (mod && !e.altKey && (e.key === "/" || e.key === "?")) {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (mod && e.altKey && k === "z") {
        e.preventDefault();
        setZenMode((z) => !z);
      } else if (mod && !e.altKey && !e.shiftKey && k === "w" && openTabIds.length > 1) {
        e.preventDefault();
        setOpenTabIds((tabs) => {
          const next = tabs.filter((t) => t !== activeDocId);
          if (next.length === 0) return tabs;
          setActiveDocId(next[next.length - 1]);
          return next;
        });
      } else if (e.ctrlKey && !e.metaKey && e.key === "Tab" && openTabIds.length > 1) {
        e.preventDefault();
        const idx = openTabIds.indexOf(activeDocId);
        const nextIdx = e.shiftKey
          ? (idx - 1 + openTabIds.length) % openTabIds.length
          : (idx + 1) % openTabIds.length;
        setActiveDocId(openTabIds[nextIdx]);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [handleContextAwareSave, editorMode, openTabIds, activeDocId]);

  const handleChangeActiveComments = useCallback(
    (comments: ManuscriptDoc["comments"]) => {
      setProject((prev) => {
        if (!prev) return prev;
        const targetId =
          prev.docs.find((d) => d.id === activeDocId)?.id ?? prev.docs[0]?.id;
        if (!targetId) return prev;
        return {
          ...prev,
          docs: prev.docs.map((d) =>
            d.id === targetId ? { ...d, comments, updatedAt: Date.now() } : d
          ),
        };
      });
    },
    [activeDocId]
  );

  const handleImportFilePath = useCallback(
    async (filePath: string) => {
      try {
        const imported = await importDocumentFromPath(filePath);
        const id = `import-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const newDoc: ManuscriptDoc = {
          id,
          title: imported.title || "Opened Document",
          category: "chapter",
          order: 999,
          updatedAt: Date.now(),
          fileFormat: imported.fileFormat,
          docLayout: {
            paperSize: "iso-a4",
            orientation: "portrait",
            margins: "normal",
            columns: 1,
            showCoverPage: false,
            ...(imported.layoutPatch ?? {}),
          },
          richHtml: imported.richHtml,
          markdown: imported.markdown,
          docxBase64: imported.docxBase64,
          sourceFilePath: imported.sourcePath || filePath,
        };
        setProject((prev) =>
          prev ? { ...prev, docs: [...prev.docs, newDoc] } : prev
        );
        openDocInTab(id);
        setShowStartScreen(false);
      } catch (err) {
        window.alert(
          err instanceof Error ? err.message : `Could not open ${filePath}`
        );
      }
    },
    [openDocInTab]
  );

  // Listen to macOS Finder "Open With" launch args, RunEvent::Opened, and external File Drag & Drop
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let active = true;
    void drainPendingOpenedFiles().then((paths) => {
      if (!active || paths.length === 0) return;
      paths.forEach((p) => void handleImportFilePath(p));
    });

    const unlistenEvtP = listen<string[]>("inkwell-open-files", (ev) => {
      if (Array.isArray(ev.payload)) {
        ev.payload.forEach((p) => void handleImportFilePath(p));
      }
    }).catch(() => undefined);

    const unlistenDropP = getCurrentWebview()
      .onDragDropEvent((ev) => {
        if (ev.payload.type === "drop" && ev.payload.paths.length > 0) {
          for (const p of ev.payload.paths) {
            if (/\.(docx?|odt|rtf|txt|md|markdown|html?|dotx|ott|pdf)$/i.test(p)) {
              void handleImportFilePath(p);
            }
          }
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      void unlistenEvtP.then((fn) => fn?.()).catch(() => undefined);
      void unlistenDropP.then((fn) => fn?.()).catch(() => undefined);
    };
  }, [handleImportFilePath]);

  const handleCreateBlankFormat = useCallback(
    (format: DocFileFormat, customName?: string) => {
      const id = `doc-${Date.now()}`;
      const defaultTitleMap: Record<DocFileFormat, string> = {
        docx: "Untitled Document",
        odt: "Untitled OpenDocument",
        rtf: "Untitled Rich Text",
        txt: "Untitled Plain Text",
        md: "Untitled Markdown",
        html: "Untitled Web Page",
        dotx: "Custom DOCX Template",
        ott: "Custom ODT Template",
        tex: "Untitled LaTeX Paper",
        rst: "Untitled reStructuredText",
        adoc: "Untitled AsciiDoc",
        org: "Untitled Org-Mode",
        typ: "Untitled Typst Paper",
        fountain: "Untitled Screenplay",
        json: "Untitled JSON Manuscript",
        csv: "Untitled Data Table",
        xml: "Untitled XML Document",
        wiki: "Untitled Wiki Article",
      };
      const title = (customName || "").trim() || defaultTitleMap[format] || "Untitled Document";
      const starterMd =
        format === "txt"
          ? `${title}\n\n`
          : format === "dotx" || format === "ott"
          ? `# ${title} (${format.toUpperCase()} Template)\n\n> Replace placeholder sections with reusable template styles and cover layout.\n\n## Section 1\n\n`
          : `# ${title}\n\n`;
      const newDoc: ManuscriptDoc = {
        id,
        title,
        category: format === "md" ? "note" : "chapter",
        order: project?.docs.length ?? 0,
        updatedAt: Date.now(),
        fileFormat: format,
        docLayout: {
          paperSize: "iso-a4",
          orientation: "portrait",
          margins: "normal",
          columns: 1,
          showCoverPage: format === "dotx" || format === "ott",
        },
        markdown: starterMd,
        richHtml: markdownToHtml(starterMd),
      };
      dirtyDocIdsRef.current.add(id);
      setProject((prev) =>
        prev ? { ...prev, docs: [...prev.docs, newDoc] } : prev
      );
      if (format === "md") setEditorMode("markdown");
      else setEditorMode("rich");
      openDocInTab(id);
      setShowStartScreen(false);
    },
    [openDocInTab, project?.docs.length]
  );

  const handleDuplicateDoc = useCallback(
    (docId: string) => {
      setProject((prev) => {
        if (!prev) return prev;
        const orig = prev.docs.find((d) => d.id === docId);
        if (!orig) return prev;
        const copyId = `doc-${Date.now()}-${Math.floor(Math.random() * 100)}`;
        const copyDoc: ManuscriptDoc = {
          ...orig,
          id: copyId,
          title: `${orig.title} (Copy)`,
          sourceFilePath: undefined,
          updatedAt: Date.now(),
          order: prev.docs.length,
        };
        dirtyDocIdsRef.current.add(copyId);
        openDocInTab(copyId);
        setShowStartScreen(false);
        return { ...prev, docs: [...prev.docs, copyDoc] };
      });
    },
    [openDocInTab]
  );

  const handleCreateFromClipboard = useCallback(async () => {
    let htmlText = "";
    let plainText = "";
    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (item.types.includes("text/html")) {
            htmlText = await (await item.getType("text/html")).text();
          }
          if (item.types.includes("text/plain")) {
            plainText = await (await item.getType("text/plain")).text();
          }
        }
      }
    } catch {
      // Fallback to readText below
    }
    if (!plainText) {
      try {
        plainText = await navigator.clipboard.readText();
      } catch {
        plainText = "";
      }
    }
    if (!htmlText && !plainText.trim()) {
      window.alert("Clipboard is empty. Copy text, web content, or Markdown first.");
      return;
    }
    const cleanHtml = htmlText
      ? htmlText.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "")
      : markdownToHtml(plainText);
    const md = htmlText ? htmlToMarkdown(cleanHtml) : plainText;
    const firstLine = md.split("\n")[0].replace(/^#+\s*/, "").trim().slice(0, 48);
    const id = `clipdoc-${Date.now()}`;
    const newDoc: ManuscriptDoc = {
      id,
      title: firstLine || "Clipboard Document",
      category: "chapter",
      order: project?.docs.length ?? 0,
      updatedAt: Date.now(),
      fileFormat: "docx",
      docLayout: { paperSize: "iso-a4", orientation: "portrait", margins: "normal", columns: 1 },
      richHtml: cleanHtml,
      markdown: md,
    };
    dirtyDocIdsRef.current.add(id);
    setProject((prev) => (prev ? { ...prev, docs: [...prev.docs, newDoc] } : prev));
    openDocInTab(id);
    setShowStartScreen(false);
  }, [openDocInTab, project?.docs.length]);

  const handleCreateFromUrl = useCallback(
    async (url: string) => {
      const fetched = await fetchUrlAsDocument(url);
      const id = `urldoc-${Date.now()}`;
      const bodyHtml = `${fetched.html}<hr/><p><small>Imported from <a href="${fetched.url}">${fetched.url}</a></small></p>`;
      const md = htmlToMarkdown(bodyHtml);
      const newDoc: ManuscriptDoc = {
        id,
        title: (fetched.title || "Imported Web Document").slice(0, 72),
        category: "note",
        order: project?.docs.length ?? 0,
        updatedAt: Date.now(),
        fileFormat: "docx",
        docLayout: { paperSize: "iso-a4", orientation: "portrait", margins: "normal", columns: 1 },
        richHtml: bodyHtml,
        markdown: md,
      };
      dirtyDocIdsRef.current.add(id);
      setProject((prev) => (prev ? { ...prev, docs: [...prev.docs, newDoc] } : prev));
      openDocInTab(id);
      setShowStartScreen(false);
    },
    [openDocInTab, project?.docs.length]
  );

  const handleBatchRenameProjectDocs = useCallback(
    (updates: { id: string; nextTitle: string }[]) => {
      const map = new Map(updates.map((u) => [u.id, u.nextTitle]));
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          docs: prev.docs.map((d) =>
            map.has(d.id) ? { ...d, title: map.get(d.id)!, updatedAt: Date.now() } : d
          ),
        };
      });
    },
    []
  );

  if (!project) {
    return (
      <div className="loading-screen">
        <CuteLoader
          message="Preparing your cozy NekoFolio desk… ✨"
          subMessage="Loading Pyidaungsu typography, offline dictionaries & publishing engine"
        />
      </div>
    );
  }

  const activeDoc =
    project.docs.find((d) => d.id === activeDocId) ?? project.docs[0];

  const layout: PageLayoutConfig = {
    ...DEFAULT_LAYOUT,
    coverTitle: project.title,
    coverAuthor: project.author,
    ...(project.layout ?? {}),
    paperSize:
      activeDoc?.docLayout?.paperSize ??
      (activeDoc?.fileFormat !== "md" &&
      (project.layout?.paperSize === "a5" ||
        project.layout?.paperSize === "iso-a5" ||
        project.layout?.paperSize === "book6x9")
        ? "iso-a4"
        : (project.layout?.paperSize ?? DEFAULT_LAYOUT.paperSize)),
    showCoverPage: activeDoc?.docLayout?.showCoverPage ?? false,
    columns: activeDoc?.docLayout?.columns ?? 1,
    ...(activeDoc?.docLayout ?? {}),
  };

  const closeDocTab = (docId: string) => {
    setOpenTabIds((tabs) => {
      const next = tabs.filter((t) => t !== docId);
      if (next.length === 0) return tabs;
      if (activeDocId === docId) {
        setActiveDocId(next[next.length - 1]);
      }
      return next;
    });
  };

  const closeOtherTabs = (keepDocId: string) => {
    setOpenTabIds([keepDocId]);
    setActiveDocId(keepDocId);
  };

  const handleCreateFromTemplate = (tpl: TemplateDef) => {
    const id = `doc-${Date.now()}`;
    const docLayoutPatch: Partial<PageLayoutConfig> = {
      paperSize: tpl.paperSize ?? "iso-a4",
      orientation: tpl.orientation ?? "portrait",
      margins: "normal",
      columns: tpl.columns ?? 1,
      showCoverPage: Boolean(tpl.enableCover),
      ...(tpl.coverStyle ? { coverStyle: tpl.coverStyle } : {}),
      coverTitle: tpl.name === "Blank Document" ? project.title : tpl.name,
      ...(tpl.coverSubtitle ? { coverSubtitle: tpl.coverSubtitle } : {}),
      ...(tpl.coverAffiliation ? { coverAffiliation: tpl.coverAffiliation } : {}),
      ...(tpl.coverEdition ? { coverEdition: tpl.coverEdition } : {}),
      coverAccentColor: tpl.accent,
    };
    const newDoc: ManuscriptDoc = {
      id,
      title: tpl.name === "Blank Document" || tpl.name === "Blank document" ? "Untitled Document" : tpl.name,
      category: "chapter",
      order: project.docs.length,
      updatedAt: Date.now(),
      fileFormat: tpl.fileFormat ?? "docx",
      docLayout: docLayoutPatch,
      markdown: tpl.markdown,
      richHtml: markdownToHtml(tpl.markdown),
    };
    dirtyDocIdsRef.current.add(id);
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        docs: [...prev.docs, newDoc],
      };
    });
    setActiveDocId(id);
    setOpenTabIds((tabs) => (tabs.includes(id) ? tabs : [...tabs, id]));
    setShowStartScreen(false);
  };

  const handleOpenDocument = async () => {
    try {
      const imported = await pickAndImportDocument();
      if (!imported) return;
      const id = `import-${Date.now()}`;
      const newDoc: ManuscriptDoc = {
        id,
        title: (imported.title || "Imported Document").replace(/\.(docx|md)$/i, "").trim(),
        category: "chapter",
        order: project.docs.length,
        updatedAt: Date.now(),
        fileFormat: imported.fileFormat ?? "docx",
        docLayout: {
          paperSize: detectDefaultPaperSize(),
          orientation: "portrait",
          margins: "normal",
          columns: 1,
          showCoverPage: false,
          ...(imported.layoutPatch ?? {}),
        },
        richHtml: imported.richHtml,
        markdown: imported.markdown,
        docxBase64: imported.docxBase64,
        sourceFilePath: imported.sourcePath,
      };
      setProject((prev) =>
        prev
          ? {
              ...prev,
              docs: [...prev.docs, newDoc],
            }
          : prev
      );
      openDocInTab(id);
      setShowStartScreen(false);
      // Auto-detect Zawgyi-One in imported documents and open Preview & Undo Migration Modal!
      void import("./services/myanmarEncoding").then(({ detectMyanmarEncoding }) => {
        const det = detectMyanmarEncoding(imported.markdown || imported.richHtml || "");
        if (det.encoding === "zawgyi" || det.encoding === "mixed") {
          setShowMyanmarMigration(true);
          emitCuteToast(
            "info",
            "Zawgyi-One Detected — Review Unicode Conversion Preview",
            settings.uiLanguage === "my" || settings.uiLanguage === "bilingual"
              ? "မူရင်း Formatting မပျက်စေဘဲ Preview ကြည့်ပြီး ပြောင်းနိုင်ပါသည်။"
              : "Preview and convert safely to Unicode without losing original formatting."
          );
        }
      });
    } catch (err) {
      emitCuteToast(
        "error",
        "Could not open file",
        err instanceof Error ? err.message : "Could not open document."
      );
    }
  };
  openLocalDocRef.current = () => void handleOpenDocument();

  const handleOpenDroppedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    for (const file of files) {
      const lower = file.name.toLowerCase();
      try {
        if (lower.endsWith(".epub")) {
          setPendingReaderEpub(file);
          openEcosystemApp("nekoreader");
          emitCuteToast("success", `Opened "${file.name}" in NekoReader`);
          continue;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const baseName = file.name.replace(/\.(docx|doc|odt|rtf|md|markdown|txt|html?)$/i, "").trim() || "Imported Document";
        let richHtml = "";
        let markdown = "";
        let fileFormat: DocFileFormat = "docx";
        let docxBase64: string | undefined;
        let layoutPatch: Partial<PageLayoutConfig> | undefined;

        if (lower.endsWith(".docx") || lower.endsWith(".docm") || lower.endsWith(".dotx")) {
          const parsed = await importDocxBytesToRichDoc(bytes, baseName);
          richHtml = parsed.richHtml;
          markdown = parsed.markdown;
          fileFormat = lower.endsWith(".dotx") ? "dotx" : "docx";
          docxBase64 = parsed.docxBase64;
          layoutPatch = parsed.layoutPatch;
        } else if (lower.endsWith(".doc") || lower.endsWith(".odt") || lower.endsWith(".rtf")) {
          const parsed = await parseAnyLegacyDocOrRtfBytes(bytes, file.name);
          richHtml = parsed.richHtml;
          markdown = parsed.markdown;
          fileFormat = lower.endsWith(".odt") ? "odt" : lower.endsWith(".rtf") ? "rtf" : "docx";
        } else if (lower.endsWith(".md") || lower.endsWith(".markdown") || lower.endsWith(".txt")) {
          const text = new TextDecoder("utf-8").decode(bytes);
          markdown = text;
          richHtml = markdownToHtml(text);
          fileFormat = lower.endsWith(".txt") ? "txt" : "md";
        } else if (lower.endsWith(".html") || lower.endsWith(".htm")) {
          const text = new TextDecoder("utf-8").decode(bytes);
          const bodyMatch = text.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
          richHtml = bodyMatch ? bodyMatch[1] : text;
          markdown = htmlToMarkdown(richHtml);
          fileFormat = "html";
        } else {
          continue;
        }

        const id = `drop-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const newDoc: ManuscriptDoc = {
          id,
          title: baseName,
          category: fileFormat === "md" ? "note" : "chapter",
          order: project.docs.length,
          updatedAt: Date.now(),
          fileFormat,
          docLayout: {
            paperSize: detectDefaultPaperSize(),
            orientation: "portrait",
            margins: "normal",
            columns: 1,
            showCoverPage: false,
            ...(layoutPatch ?? {}),
          },
          richHtml,
          markdown,
          docxBase64,
        };
        dirtyDocIdsRef.current.add(id);
        setProject((prev) => (prev ? { ...prev, docs: [...prev.docs, newDoc] } : prev));
        openDocInTab(id);
        setEditorMode(fileFormat === "md" ? "markdown" : "rich");
        setShowStartScreen(false);
        emitCuteToast("success", `Opened "${file.name}"`, `Imported as .${fileFormat.toUpperCase()} document.`);
      } catch (err) {
        emitCuteToast(
          "error",
          `Could not import "${file.name}"`,
          err instanceof Error ? err.message : "Unsupported or corrupted file."
        );
      }
    }
  };
  dropFilesRef.current = (files) => {
    void handleOpenDroppedFiles(files);
  };

  const handleSendDocToSlides = () => {
    const md = resolveDocMarkdown(activeDoc);
    const slides = markdownToNekoFrameSlides(activeDoc.title || "Untitled Deck", md);
    setIncomingFrameSlides({
      title: activeDoc.title || "Presentation",
      slides,
      nonce: Date.now(),
    });
    openEcosystemApp("nekoframe");
    emitCuteToast(
      "success",
      `Created ${slides.length} slides in NekoFrame`,
      `Converted "${activeDoc.title || "Document"}" into a live presentation deck.`
    );
  };

  const handleSendTableToGrid = () => {
    const html = resolveDocHtml(activeDoc);
    const rows = extractFirstHtmlTableMatrix(html);
    if (rows && rows.length > 0) {
      setIncomingGridTable({
        title: (activeDoc.title || "Word Table").slice(0, 28),
        rows,
        nonce: Date.now(),
      });
      openEcosystemApp("nekogrid");
      emitCuteToast(
        "success",
        "Sent Word table to NekoGrid",
        `Loaded ${rows.length} rows into a live spreadsheet sheet.`
      );
    } else {
      // Fallback: open NekoGrid with document outline/metrics starter table
      setIncomingGridTable({
        title: (activeDoc.title || "Document Data").slice(0, 28),
        rows: [
          ["Document", "Words", "Format", "Status"],
          [activeDoc.title || "Untitled", String(activeWords), (activeDoc.fileFormat || "docx").toUpperCase(), "Draft"],
        ],
        nonce: Date.now(),
      });
      openEcosystemApp("nekogrid");
      emitCuteToast(
        "info",
        "Opened in NekoGrid",
        "No table was found in the document, so a linked summary sheet was created."
      );
    }
  };

  const handleClipDocToNote = () => {
    const md = resolveDocMarkdown(activeDoc);
    const excerpt = md.trim().slice(0, 4000);
    setIncomingNoteClip({
      title: `Clip · ${activeDoc.title || "Untitled"}`,
      content: excerpt || "(Empty document)",
      nonce: Date.now(),
    });
    openEcosystemApp("nekonote");
    emitCuteToast("success", "Clipped to NekoNote", `Saved excerpt from "${activeDoc.title || "Document"}".`);
  };

  const handleInsertGridTableIntoFolio = (htmlTable: string, title: string) => {
    const currentHtml = resolveDocHtml(activeDoc);
    const mergedHtml = `${currentHtml}\n<h3>${title}</h3>\n${htmlTable}\n<p></p>`;
    updateDoc(activeDoc.id, {
      richHtml: mergedHtml,
      markdown: htmlToMarkdown(mergedHtml),
      pmJson: undefined,
      wordCountCache: undefined,
    });
    setEditorMode("rich");
    setShowStartScreen(false);
    emitCuteToast("success", `Inserted "${title}" into Word document`);
  };

  const uiStrings = getUiStrings(settings.uiLanguage);

  const commandPaletteActions: CommandPaletteAction[] = showCommandPalette
    ? [
        ...NEKO_ECOSYSTEM_APPS.map((app) => ({
          id: `app-${app.id}`,
          title: `Open ${app.name} — ${app.taglineEn}`,
          subtitle: app.extBadge,
          category: "Apps" as const,
          emoji: app.emoji,
          keywords: `${app.id} ${app.name} ${app.taglineEn} ${app.taglineMy} ${app.extBadge}`,
          run: () => openEcosystemApp(app.id),
        })),
        {
          id: "file-new-docx",
          title: "New Word Document (.docx)",
          subtitle: "Blank OOXML page",
          category: "Word & Files",
          emoji: "📄",
          keywords: "new word docx create blank document",
          run: () => handleCreateBlankFormat("docx"),
        },
        {
          id: "file-open",
          title: "Open Word / ODT / RTF / Markdown File…",
          subtitle: ".docx, .doc, .odt, .rtf, .md",
          category: "Word & Files",
          emoji: "📂",
          shortcut: "⌘O",
          keywords: "open import docx doc word odt rtf",
          run: () => void handleOpenDocument(),
        },
        {
          id: "file-save",
          title: "Save Active File",
          subtitle: `.${(activeDoc.fileFormat || "docx").toUpperCase()}`,
          category: "Word & Files",
          emoji: "💾",
          shortcut: "⌘S",
          run: () => handleContextAwareSave(false),
        },
        {
          id: "file-export",
          title: "Export & Publish Studio (PDF, DOCX, EPUB, ODT…)",
          subtitle: "20 formats",
          category: "Word & Files",
          emoji: "📤",
          keywords: "export publish pdf epub docx word print",
          run: () => setShowExport(true),
        },
        {
          id: "view-word-proof",
          title: "Word Proof Preview (High-Fidelity OOXML Render)",
          subtitle: "Inspect exact Word layout",
          category: "Word & Files",
          emoji: "🔍",
          keywords: "proof preview word render docx",
          run: () => {
            setShowStartScreen(false);
            setEditorMode("docx-render");
          },
        },
        {
          id: "view-split-docx",
          title: "2× Split DOCX Side-by-Side",
          subtitle: "Compare or edit two Word documents",
          category: "Word & Files",
          emoji: "📑",
          keywords: "split compare diff double docx",
          run: () => {
            setShowStartScreen(false);
            setEditorMode("double-docx");
          },
        },
        {
          id: "handoff-slides",
          title: "Send Active Document to NekoFrame Slides",
          subtitle: "Auto-split headings into presentation",
          category: "Handoff",
          emoji: "🎞️",
          keywords: "handoff slides presentation convert pptx",
          run: handleSendDocToSlides,
        },
        {
          id: "handoff-grid",
          title: "Send Document Table to NekoGrid Spreadsheet",
          subtitle: "Open table in live .xlsx sheet",
          category: "Handoff",
          emoji: "📊",
          keywords: "handoff table spreadsheet excel grid xlsx",
          run: handleSendTableToGrid,
        },
        {
          id: "handoff-note",
          title: "Clip Active Document to NekoNote",
          subtitle: "Save quick offline note",
          category: "Handoff",
          emoji: "📝",
          keywords: "handoff clip note research",
          run: handleClipDocToNote,
        },
        ...NEKO_COMPANION_WEB_APPS.map((comp) => ({
          id: `companion-${comp.id}`,
          title: `Launch ${comp.name} (Web App)`,
          subtitle: settings.uiLanguage === "my" ? comp.taglineMy : comp.taglineEn,
          category: "Apps" as const,
          emoji: comp.emoji,
          keywords: `${comp.name} ${comp.taglineEn} ${comp.taglineMy} web app ecosystem`,
          run: () => {
            const themeParam = settings.themeMode === "dark" || settings.dark ? "dark" : "light";
            const url = `${getNekoAppBaseUrl()}${comp.path}?lang=${encodeURIComponent(settings.uiLanguage)}&theme=${themeParam}`;
            window.open(url, "_blank", "noopener,noreferrer");
          },
        })),
        {
          id: "view-home",
          title: "Go to NekoOffice Home Dashboard",
          category: "View & Theme",
          emoji: "🏠",
          keywords: "home dashboard start screen",
          run: () => setShowStartScreen(true),
        },
        {
          id: "view-dark",
          title: settings.themeMode === "dark" || settings.dark ? "Switch to Light Theme" : "Switch to Dark Theme",
          category: "View & Theme",
          emoji: settings.themeMode === "dark" || settings.dark ? "☀️" : "🌙",
          keywords: "theme dark light mode appearance",
          run: () =>
            setSettings((s) => {
              const nextDark = !(s.themeMode === "dark" || (s.themeMode !== "light" && s.dark));
              return { ...s, themeMode: nextDark ? "dark" : "light", dark: nextDark };
            }),
        },
        {
          id: "view-clean",
          title: cleanUi ? "Switch to Full Studio UI" : "Switch to Clean Minimal UI",
          category: "View & Theme",
          emoji: "✨",
          keywords: "clean minimal ui toolbar distraction",
          run: toggleCleanUi,
        },
        {
          id: "view-zen",
          title: zenMode ? "Exit Zen Writing Sanctuary" : "Enter Zen Writing Sanctuary",
          category: "View & Theme",
          emoji: "🧘",
          keywords: "zen focus mode distraction free",
          run: () => {
            setShowStartScreen(false);
            handleToggleZen();
          },
        },
        {
          id: "view-settings",
          title: "Open Studio Settings",
          category: "View & Theme",
          emoji: "⚙️",
          shortcut: "⌘,",
          run: handleOpenSettings,
        },
        ...UI_LANGUAGE_OPTIONS.map((opt) => ({
          id: `lang-${opt.code}`,
          title: `Language: ${opt.nativeName} (${opt.englishName})`,
          subtitle: opt.dir === "rtl" ? "RTL" : opt.short,
          category: "Language" as const,
          emoji: opt.flag,
          keywords: `language locale ${opt.code} ${opt.nativeName} ${opt.englishName}`,
          run: () => setSettings((s) => ({ ...s, uiLanguage: opt.code })),
        })),
        ...project.docs
          .filter((d) => !d.trashed)
          .slice(0, 12)
          .map((d) => ({
            id: `doc-${d.id}`,
            title: d.title || "Untitled Document",
            subtitle: `.${(d.fileFormat || "docx").toUpperCase()}`,
            category: "Documents" as const,
            emoji: "📄",
            keywords: `doc file ${d.title} ${d.fileFormat || "docx"}`,
            run: () => {
              openDocInTab(d.id);
              setEditorMode(d.fileFormat === "md" ? "markdown" : "rich");
              setShowStartScreen(false);
            },
          })),
      ]
    : [];

  const handleSaveManualBackup = async () => {
    try {
      await createBackupSnapshot(project, `Manual (${activeDoc.title || "Doc"})`);
      const list = await listBackupSnapshots();
      setBackups(list);
    } catch {
      // ignore
    }
  };

  const handleRestoreBackup = async (filename: string) => {
    try {
      const restored = await restoreBackupSnapshot(filename);
      if (!restored || !restored.docs?.length) return;
      setProject(restored);
      setActiveDocId(restored.docs[0].id);
      setOpenTabIds([restored.docs[0].id]);
    } catch {
      // ignore
    }
  };

  const activeWords =
    activeDoc.wordCountCache !== undefined
      ? activeDoc.wordCountCache
      : activeDoc.markdown.trim()
      ? activeDoc.markdown.trim().split(/\s+/).length
      : 0;
  const activeA11yIssues: string[] = [];
  if (!activeDoc.title.trim()) activeA11yIssues.push("Document is missing a title.");
  if (!/^#\s+/m.test(activeDoc.markdown))
    activeA11yIssues.push("Missing top-level Heading 1 (#).");
  if (/!\[\s*\]\(/g.test(activeDoc.markdown))
    activeA11yIssues.push("One or more images lack Alt Text.");
  if (settings.fontSize < 14)
    activeA11yIssues.push("Font size is under 14px.");

  if (showStartScreen) {
    return (
      <>
        <style>
          {buildMyanmarFontPairingCss(
            settings.fontFamily,
            settings.myanmarFontFamily ?? "Pyidaungsu",
            settings
          )}
        </style>
        <svg className="a11y-svg-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter id="cb-protanopia">
              <feColorMatrix type="matrix" values="0.567,0.433,0,0,0 0.558,0.442,0,0,0 0,0.242,0.758,0,0 0,0,0,1,0" />
            </filter>
            <filter id="cb-deuteranopia">
              <feColorMatrix type="matrix" values="0.625,0.375,0,0,0 0.7,0.3,0,0,0 0,0.3,0.7,0,0 0,0,0,1,0" />
            </filter>
            <filter id="cb-tritanopia">
              <feColorMatrix type="matrix" values="0.95,0.05,0,0,0 0,0.433,0.567,0,0 0,0.475,0.525,0,0 0,0,0,1,0" />
            </filter>
            <filter id="cb-achromatopsia">
              <feColorMatrix type="matrix" values="0.299,0.587,0.114,0,0 0.299,0.587,0.114,0,0 0.299,0.587,0.114,0,0 0,0,0,1,0" />
            </filter>
          </defs>
        </svg>
        {recoveryPrompt && (
          <div className="recovery-banner">
            <AlertTriangle size={14} />
            <span>
              Crash Recovery available from{" "}
              {new Date(recoveryPrompt.savedAt).toLocaleString()} (
              {recoveryPrompt.project.docs.length} docs)
            </span>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setProject(recoveryPrompt.project);
                setActiveDocId(
                  recoveryPrompt.activeDocId ||
                    recoveryPrompt.project.docs[0]?.id ||
                    ""
                );
                setRecoveryPrompt(null);
                setShowStartScreen(false);
              }}
            >
              Restore Unsaved Work
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setRecoveryPrompt(null);
                void clearRecoverySnapshot();
              }}
            >
              Dismiss
            </button>
          </div>
        )}
        <StartScreen
          project={project}
          uiLanguage={settings.uiLanguage}
          themeAccent={settings.themeAccent}
          themeMode={settings.themeMode}
          onChangeTheme={(patch) => setSettings((s) => ({ ...s, ...patch }))}
          hasActiveSession={Boolean(activeDocId)}
          activeDocTitle={activeDoc.title}
          activeDocFormat={activeDoc.fileFormat || "docx"}
          activeDocWords={activeWords}
          onChangeUiLanguage={(uiLanguage: UiLang) =>
            setSettings((s) => ({ ...s, uiLanguage }))
          }
          onResumeEditor={() => setShowStartScreen(false)}
          onCreateFromTemplate={handleCreateFromTemplate}
          onCreateBlankFormat={handleCreateBlankFormat}
          onDuplicateDoc={handleDuplicateDoc}
          onCreateFromClipboard={() => void handleCreateFromClipboard()}
          onCreateFromUrl={handleCreateFromUrl}
          onBatchRenameProjectDocs={handleBatchRenameProjectDocs}
          onOpenRecentDoc={(docId) => {
            openDocInTab(docId);
            setShowStartScreen(false);
          }}
          onImportFilePath={handleImportFilePath}
          onUpdateDocFlags={(docId, patch) => updateDoc(docId, patch)}
          onEmptyTrash={() =>
            setProject((prev) =>
              prev
                ? { ...prev, docs: prev.docs.filter((d) => !d.trashed) }
                : prev
            )
          }
          onOpenLocalDocument={() => void handleOpenDocument()}
          onOpenExport={() => setShowExport(true)}
          onOpenSettings={handleOpenSettings}
          onOpenAbout={() => setShowAbout(true)}
          onOpenShowcase={() => setShowShowcase(true)}
          onOpenNekoFrame={() => openEcosystemApp("nekoframe")}
          onOpenNekoGrid={() => openEcosystemApp("nekogrid")}
          onOpenEcosystemApp={openEcosystemApp}
          onOpenDoubleDocx={() => {
            setEditorMode("double-docx");
            setShowStartScreen(false);
          }}
          onDropFiles={(files) => void handleOpenDroppedFiles(files)}
          onOpenCommandPalette={() => setShowCommandPalette(true)}
          onSaveActiveToLocal={() => void handleSaveDocx(false)}
          cleanUi={cleanUi}
          onToggleCleanUi={toggleCleanUi}
          showCuteCats={settings.preferences?.showCuteCats !== false}
          onToggleCuteCats={() =>
            setSettings((s) => ({
              ...s,
              preferences: {
                ...(s.preferences ?? {}),
                showCuteCats: s.preferences?.showCuteCats === false,
              },
            }))
          }
        />
        {showTutorial && (
          <WelcomeTutorialModal
            uiLanguage={settings.uiLanguage}
            onChangeUiLanguage={(uiLanguage: UiLang) =>
              setSettings((s) => ({ ...s, uiLanguage }))
            }
            onClose={() => {
              try {
                localStorage.setItem("inkwell_tutorial_seen_v1", "1");
              } catch {
                // ignore
              }
              setShowTutorial(false);
            }}
          />
        )}
        {showExport && (
          <OptionalPanelBoundary name="Export & Publishing Studio">
            <ExportModal
              project={project}
              activeDocId={activeDocId || project.docs[0]?.id}
              layout={layout}
              settings={settings}
              docStyles={ensureValidStyleList(project.styles)}
              fontFamily={settings.fontFamily}
              tools={tools}
              onUpdateProjectMeta={(patch) =>
                setProject((prev) => (prev ? { ...prev, ...patch } : prev))
              }
              onClose={() => setShowExport(false)}
            />
          </OptionalPanelBoundary>
        )}
        {showSettings && (
          <SettingsModal
            settings={settings}
            layout={layout}
            project={project}
            activeDocTitle={
              project.docs.find((d) => d.id === activeDocId)?.title ||
              project.docs[0]?.title
            }
            initialSettingKey={initialSettingKey}
            fonts={fonts}
            voices={voices}
            tools={tools}
            onChange={setSettings}
            onChangeLayout={updateLayout}
            onRestoreBackupProject={handleRestoreBackupProject}
            onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
            onClearClipboardHistory={handleClearClipboardHistory}
            onOpenAbout={() => setShowAbout(true)}
            onClose={handleCloseSettings}
          />
        )}
        {showAbout && (
          <AboutModal
            onClose={() => setShowAbout(false)}
            onOpenShowcase={() => setShowShowcase(true)}
            onApplyPrideTheme={(mode) => {
              setSettings((s) => ({
                ...s,
                themeAccent: mode,
                customAccentColor: "",
              }));
              setShowAbout(false);
            }}
          />
        )}
        <DmgUpdateAndSupportModal
          open={updateSupportModal.open}
          initialTab={updateSupportModal.tab}
          lang={settings.uiLanguage}
          onClose={() => setUpdateSupportModal((m) => ({ ...m, open: false }))}
        />
        {showLiteModules && (
          <OptionalPanelBoundary name="Neko Desktop Lite Modules">
            <LiteModulesModal open={showLiteModules} onClose={() => setShowLiteModules(false)} />
          </OptionalPanelBoundary>
        )}
        {isWebAppRuntime() && <WebAppChristmasOverlay cleanUi={cleanUi} />}

      {showShowcase && (
          <OptionalPanelBoundary name="App Guide & Showcase">
            <AppShowcaseScreen
              uiLanguage={settings.uiLanguage}
              hasActiveSession={Boolean(activeDocId)}
              activeDocTitle={activeDoc.title}
              onClose={() => setShowShowcase(false)}
              onStartWriting={() => {
                setShowShowcase(false);
                setShowStartScreen(false);
              }}
              onApplyTheme={(accent) =>
                setSettings((s) => ({
                  ...s,
                  themeAccent: accent,
                  customAccentColor: "",
                }))
              }
            />
          </OptionalPanelBoundary>
        )}
        {showDeviceGuide && (
          <OptionalPanelBoundary name="Device User Guide">
            <DeviceGuideModal
              open={showDeviceGuide}
              metrics={displayMetrics}
              onClose={() => setShowDeviceGuide(false)}
              onTryFindReplace={() => {
                setShowStartScreen(false);
                setEditorMode("rich");
                window.setTimeout(() => {
                  window.dispatchEvent(new CustomEvent("inkwell:edit", { detail: "findOpen" }));
                }, 80);
              }}
              onTryZenMode={() => {
                setShowStartScreen(false);
                setZenMode(true);
              }}
              onTryFullDisplay={() => {
                setShowStartScreen(false);
                void enterFullDisplay();
              }}
              onOpenSettings={handleOpenSettings}
            />
          </OptionalPanelBoundary>
        )}
        {webUpdateBanner && !webUpdateDismissed && (
          <div className="nf-web-update-banner" role="status" aria-live="polite">
            <div className="nf-wub-copy">
              <strong>
                ✨ ဗားရှင်းအသစ် နှင့် ပြင်ဆင်မှုအသစ်များ ရှိပါသည် · New Update Ready ({webUpdateBanner.remoteVersion})
              </strong>
              <p>
                {webUpdateBanner.whatsNewMy ||
                  "ပြင်ဆင်မှုအသစ်များနှင့် တိုးတက်မှုများ ရရှိနိုင်ပါပြီ။"}
                {webUpdateBanner.whatsNewEn ? ` — ${webUpdateBanner.whatsNewEn}` : ""}
              </p>
              <small>
                💡 Update မပြောင်းသေးပါက App ကို Recent Apps မှ ဆွဲပိတ်ပြီး ပြန်ဖွင့်ပါ (သို့) ဖျက်ပြီး အသစ်ပြန်ထည့်ပါ။
              </small>
            </div>
            <div className="nf-wub-actions">
              <button
                type="button"
                className="nf-wub-btn primary"
                onClick={() => applyPendingAppUpdate()}
              >
                🔄 Update Now · အသစ်တင်မည်
              </button>
              <button
                type="button"
                className="nf-wub-btn"
                onClick={() => setWebUpdateDismissed(true)}
                aria-label="Dismiss update notice"
              >
                ✕
              </button>
            </div>
          </div>
        )}
        {showSecretFlag && (
          <SecretStarFlagSurprise
            pinned={secretFlagPinned}
            onTogglePin={handleToggleSecretFlagPin}
            onClose={() => setShowSecretFlag(false)}
          />
        )}
        <CommandPalette
          open={showCommandPalette}
          uiLanguage={settings.uiLanguage}
          actions={commandPaletteActions}
          onClose={() => setShowCommandPalette(false)}
        />
        {isGlobalFileDragOver && (
          <div className="nf-global-drop-overlay" role="status" aria-live="polite">
            <div className="nf-global-drop-card">
              <FileUp size={36} />
              <strong>Drop Word or Document File to Open</strong>
              <span>{uiStrings.dropFilesHint}</span>
            </div>
          </div>
        )}
      </>
    );
  }

  const activeEcosystemApp: NekoAppId =
    editorMode === "nekogrid"
      ? "nekogrid"
      : editorMode === "nekoframe"
      ? "nekoframe"
      : editorMode === "nekopress"
      ? "nekopress"
      : editorMode === "nekoreader"
      ? "nekoreader"
      : editorMode === "nekonote"
      ? "nekonote"
      : "nekofolio";
  const isFolioApp = activeEcosystemApp === "nekofolio";
  const activeAppMeta = getNekoAppMeta(activeEcosystemApp);

  return (
    <div className="studio-layout">
      <style>
        {buildMyanmarFontPairingCss(
          settings.fontFamily,
          settings.myanmarFontFamily ?? "Pyidaungsu",
          settings
        )}
      </style>
      {(settings.themeAccent === "pride" ||
        settings.themeAccent === "trans-pastel" ||
        settings.themeAccent === "transgirl-blossom" ||
        settings.themeAccent === "lesbian-sunset") && (
        <div
          className={`global-pride-strip ${
            settings.themeAccent === "trans-pastel"
              ? "trans"
              : settings.themeAccent === "transgirl-blossom"
              ? "transgirl"
              : settings.themeAccent === "lesbian-sunset"
              ? "lesbian"
              : ""
          }`}
          aria-hidden="true"
        />
      )}
      {citeToast && (
        <div className="cite-toast-bar">
          <BookMarked size={13} />
          <span>{citeToast}</span>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setRightTab("citations");
              setCiteToast(null);
            }}
          >
            Open Citations
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => setCiteToast(null)}
          >
            Dismiss
          </button>
        </div>
      )}
      {recoveryPrompt && (
        <div className="recovery-banner">
          <AlertTriangle size={14} />
          <span>
            Unsaved session found from{" "}
            {new Date(recoveryPrompt.savedAt).toLocaleString()}
          </span>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setProject(recoveryPrompt.project);
              setActiveDocId(
                recoveryPrompt.activeDocId ||
                  recoveryPrompt.project.docs[0]?.id ||
                  ""
              );
              setRecoveryPrompt(null);
            }}
          >
            Restore
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setRecoveryPrompt(null);
              void clearRecoverySnapshot();
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      {webUpdateBanner && !webUpdateDismissed && !zenMode && (
        <div className="nf-web-update-banner" role="status" aria-live="polite">
          <div className="nf-wub-copy">
            <strong>
              ✨ ဗားရှင်းအသစ် နှင့် ပြင်ဆင်မှုအသစ်များ ရှိပါသည် · New Update Ready ({webUpdateBanner.remoteVersion})
            </strong>
            <p>
              {webUpdateBanner.whatsNewMy ||
                "ပြင်ဆင်မှုအသစ်များနှင့် တိုးတက်မှုများ ရရှိနိုင်ပါပြီ။"}
              {webUpdateBanner.whatsNewEn ? ` — ${webUpdateBanner.whatsNewEn}` : ""}
            </p>
            <small>
              💡 Update မပြောင်းသေးပါက App ကို Recent Apps မှ ဆွဲပိတ်ပြီး ပြန်ဖွင့်ပါ (သို့) ဖျက်ပြီး အသစ်ပြန်ထည့်ပါ။
            </small>
          </div>
          <div className="nf-wub-actions">
            <button
              type="button"
              className="nf-wub-btn primary"
              onClick={() => applyPendingAppUpdate()}
            >
              🔄 Update Now · အသစ်တင်မည်
            </button>
            <button
              type="button"
              className="nf-wub-btn"
              onClick={() => setWebUpdateDismissed(true)}
              aria-label="Dismiss update notice"
            >
              ✕
            </button>
          </div>
        </div>
      )}
      {!saveBannerDismissed && (
        <SaveRecoveryBanner
          saveStatus={saveStatus}
          onRetrySave={() => {
            if (!project) return;
            setSaving(true);
            void saveProject(project, { forceAll: true }).finally(() => setSaving(false));
          }}
          onDownloadEmergencyBackup={() => {
            if (project) downloadEmergencyProjectBackup(project);
          }}
          onDismiss={() => setSaveBannerDismissed(true)}
        />
      )}
      {zenMode && (
        <div
          className={`nf-zen-hud ${zenTypingFade ? "is-faded" : ""}`}
          role="toolbar"
          aria-label="Zen Writing Sanctuary Controls"
          onClick={() => setZenTypingFade(false)}
        >
          <span className="nf-zen-title" title={activeDoc.title}>
            🧘 {activeDoc.title || "Untitled"}
          </span>
          <span className="nf-zen-stat" title="Word count & estimated reading time">
            {activeWords.toLocaleString()}w · ~{Math.max(1, Math.round(activeWords / 200))}m
          </span>
          <span className="nf-zen-sep" />
          <div className="nf-zen-seg" role="group" aria-label="Zen Reading Width">
            {(
              [
                ["narrow", "Narrow"],
                ["book", "Book"],
                ["wide", "Wide"],
              ] as const
            ).map(([wId, wLabel]) => (
              <button
                key={wId}
                type="button"
                className={`nf-zen-seg-btn ${zenWidth === wId ? "active" : ""}`}
                onClick={() => setZenWidth(wId)}
                title={`${wLabel} reading column`}
                aria-pressed={zenWidth === wId}
              >
                {wLabel}
              </button>
            ))}
          </div>
          <span className="nf-zen-sep" />
          <button
            type="button"
            className={`nf-zen-btn ${zenTypewriter ? "active" : ""}`}
            onClick={() => setZenTypewriter((v) => !v)}
            title="Keep typing line vertically centered (Typewriter Mode)"
            aria-pressed={zenTypewriter}
          >
            Typewriter
          </button>
          <button
            type="button"
            className={`nf-zen-btn ${zenSpotlight ? "active" : ""}`}
            onClick={() => setZenSpotlight((v) => !v)}
            title="Dim surrounding paragraphs so active text stands out"
            aria-pressed={zenSpotlight}
          >
            Focus
          </button>
          <div className="nf-zen-tones" role="group" aria-label="Zen Paper Tone">
            {(
              [
                ["cream", "#fbf7ef", "Warm Cream"],
                ["white", "#ffffff", "Crisp White"],
                ["sepia", "#f3e8d2", "Book Sepia"],
                ["night", "#111827", "Cozy Night"],
              ] as const
            ).map(([id, swatch, lbl]) => (
              <button
                key={id}
                type="button"
                className={`nf-zen-tone-dot ${zenTone === id ? "active" : ""}`}
                style={{ background: swatch }}
                onClick={() => setZenTone(id)}
                title={lbl}
                aria-label={lbl}
                aria-pressed={zenTone === id}
              />
            ))}
          </div>
          <button
            type="button"
            className="nf-zen-btn"
            onClick={() => window.dispatchEvent(new CustomEvent("inkwell:toggle-dictate"))}
            title="Live Voice Dictation (⌥⌘D)"
          >
            🎙️ Dictate
          </button>
          <button
            type="button"
            className={`nf-zen-btn ${fullDisplay ? "active" : ""}`}
            onClick={() => void toggleFullDisplay()}
            title={fullDisplay ? "Exit Full Display (Esc)" : "Enter Full Display (F11)"}
            aria-pressed={fullDisplay}
          >
            {fullDisplay ? <Minimize2 size={12} /> : <Scan size={12} />}{" "}
            {fullDisplay ? "Exit Full" : "Full"}
          </button>
          <button
            type="button"
            className="nf-zen-exit-btn"
            onClick={() => {
              setZenMode(false);
              if (fullDisplay) void exitFullDisplay();
            }}
            title="Exit Zen Mode (Esc)"
          >
            ✕ Exit Zen
          </button>
        </div>
      )}

      {fullDisplay && !zenMode && (
        <div
          className={`nf-fulldisplay-exit-pill ${fullDisplayFade ? "is-faded" : ""}`}
          role="region"
          aria-label="Full Display Controls"
        >
          <span className="nf-fd-dot" aria-hidden="true" />
          <span className="nf-fd-label">Full Display</span>
          <button
            type="button"
            className="nf-fd-exit-btn"
            onClick={() => void exitFullDisplay()}
            title="Exit Full Display (Esc)"
          >
            <Minimize2 size={13} />
            <span>
              {settings.uiLanguage === "my"
                ? "မျက်နှာပြင်အပြည့်မှ ထွက်မည်"
                : settings.uiLanguage === "bilingual"
                ? "Exit Full Display · ထွက်မည်"
                : "Exit Full Display"}
            </span>
            <kbd>Esc</kbd>
          </button>
        </div>
      )}

      {!zenMode && (
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowStartScreen(true)}
            title="NekoOffice Home / Start Screen"
          >
            <Home size={14} />
          </button>
          <NekoEcosystemSwitcher
            activeApp={activeEcosystemApp}
            editorMode={editorMode}
            uiLanguage={settings.uiLanguage}
            dark={settings.themeMode === "dark" || Boolean(settings.dark)}
            onSelectApp={openEcosystemApp}
            onSelectFolioView={(mode) => setEditorMode(mode)}
            onGoHome={() => setShowStartScreen(true)}
            onSendDocToSlides={handleSendDocToSlides}
            onSendTableToGrid={handleSendTableToGrid}
            onClipDocToNote={handleClipDocToNote}
          />
          {isFolioApp && (
            <button
              type="button"
              className={`icon-btn ${showSidebar ? "active-icon" : ""}`}
              onClick={handleToggleSidebar}
              title="Navigation Pane"
            >
              <PanelLeft size={14} />
            </button>
          )}
          <button
            type="button"
            className="save-pill top-save-pill"
            onClick={() => handleContextAwareSave(false)}
            title={
              editorMode === "nekogrid"
                ? "Save NekoGrid Spreadsheet as .XLSX (⌘S · ⇧⌘S for CSV/TSV/JSON)"
                : editorMode === "nekoframe"
                ? "Save NekoFrame Presentation as .PPTX (⌘S · ⇧⌘S for PDF/JSON)"
                : editorMode === "nekopress"
                ? "Print / Save NekoPress Book PDF (⌘S · ⇧⌘S Export EPUB)"
                : editorMode === "nekonote"
                ? "Export NekoNote as .MD (⌘S · ⇧⌘S Backup All Notes)"
                : editorMode === "nekoreader"
                ? "NekoReader auto-saves library & bookmarks locally"
                : activeDoc.sourceFilePath
                ? `Saved to: ${activeDoc.sourceFilePath} (⌘S saves directly · ⇧⌘S Save As Studio)`
                : `Save active .${(activeDoc.fileFormat || "docx").toUpperCase()} document to local disk (⌘S · ⇧⌘S Save As)`
            }
            style={{ border: "none", cursor: "pointer", whiteSpace: "nowrap" }}
          >
            <Save size={12} />
            <span>
              {editorMode === "nekogrid"
                ? "Save .XLSX"
                : editorMode === "nekoframe"
                ? "Save .PPTX"
                : editorMode === "nekopress"
                ? "Print PDF"
                : editorMode === "nekonote"
                ? "Save .MD"
                : editorMode === "nekoreader"
                ? "Synced"
                : saving
                ? "Saving…"
                : activeDoc.sourceFilePath
                ? "Saved"
                : `Save .${(activeDoc.fileFormat || "docx").toUpperCase()}`}
            </span>
          </button>
          <MenuBar
            uiLanguage={settings.uiLanguage}
            cleanUi={cleanUi}
            cuteMode={Boolean(settings.preferences?.cuteMode)}
            showCuteCats={settings.preferences?.showCuteCats !== false}
            nekoSoundsOn={settings.preferences?.nekoSoundsEnabled !== false}
            showFloatingDock={settings.showFloatingDock}
            showTextBoundaries={settings.preferences?.showTextBoundaries === true}
            inlineGrammarOn={settings.preferences?.inlineGrammarUnderlines !== false}
            displayLayoutMode={
              (settings.preferences?.displayLayoutMode || "auto") as DisplayLayoutModePref
            }
            screenProfile={displayMetrics.profile}
            isFullDisplay={fullDisplay}
            onNewChapter={() => handleAddDoc("chapter")}
            onOpenNewDocHub={() => setShowNewDocModal(true)}
            onNewNote={() => handleAddDoc("note")}
            onOpenDocument={() => void handleOpenDocument()}
            onSaveDocx={() => handleContextAwareSave(false)}
            onSaveDocxAs={() => handleContextAwareSave(true)}
            onOpenExport={() => {
              if (editorMode === "nekogrid") {
                window.dispatchEvent(new CustomEvent("inkwell:grid-save-as"));
              } else if (editorMode === "nekoframe") {
                window.dispatchEvent(new CustomEvent("inkwell:frame-save-as"));
              } else {
                setShowExport(true);
              }
            }}
            onToggleSidebar={handleToggleSidebar}
            onToggleZen={handleToggleZen}
            onToggleFullDisplay={() => void toggleFullDisplay()}
            onToggleMode={() =>
              setEditorMode((m) => (m === "rich" ? "markdown" : "rich"))
            }
            onToggleFloatingDock={() =>
              setSettings((s) => ({ ...s, showFloatingDock: !s.showFloatingDock }))
            }
            onToggleTextBoundaries={() =>
              setSettings((s) => ({
                ...s,
                preferences: {
                  ...(s.preferences ?? {}),
                  showTextBoundaries: s.preferences?.showTextBoundaries !== true,
                },
              }))
            }
            onToggleCleanUi={toggleCleanUi}
            onToggleCuteMode={() =>
              setSettings((s) => {
                const nextCute = !Boolean(s.preferences?.cuteMode);
                if (nextCute) playNekoSound("cute");
                return {
                  ...s,
                  preferences: {
                    ...(s.preferences ?? {}),
                    cuteMode: nextCute,
                  },
                };
              })
            }
            onToggleCuteCats={() =>
              setSettings((s) => ({
                ...s,
                preferences: {
                  ...(s.preferences ?? {}),
                  showCuteCats: s.preferences?.showCuteCats === false,
                },
              }))
            }
            onToggleNekoSounds={() =>
              setSettings((s) => {
                const nextOn = s.preferences?.nekoSoundsEnabled === false;
                syncNekoSoundPrefs({ enabled: nextOn });
                if (nextOn) playNekoSound("cute", { force: true });
                return {
                  ...s,
                  preferences: {
                    ...(s.preferences ?? {}),
                    nekoSoundsEnabled: nextOn,
                  },
                };
              })
            }
            onToggleInlineGrammar={() =>
              setSettings((s) => ({
                ...s,
                preferences: {
                  ...(s.preferences ?? {}),
                  inlineGrammarUnderlines:
                    s.preferences?.inlineGrammarUnderlines === false,
                },
              }))
            }
            onChangeDisplayMode={(mode) =>
              setSettings((s) => ({
                ...s,
                preferences: { ...(s.preferences ?? {}), displayLayoutMode: mode },
              }))
            }
            onOpenPanel={handleOpenPanel}
            onOpenDoubleDocx={() => setEditorMode("double-docx")}
            onOpenNekoFrame={() => setEditorMode("nekoframe")}
            onOpenNekoGrid={() => setEditorMode("nekogrid")}
            onToggleKeyboardDock={() => setShowKeyboardDock((v) => !v)}
            onOpenMyanmarMigration={() => setShowMyanmarMigration(true)}
            onOpenSettings={handleOpenSettings}
            onOpenTutorial={() => setShowTutorial(true)}
            onOpenDeviceGuide={() => setShowDeviceGuide(true)}
            onOpenShortcuts={() => setShowShortcuts(true)}
            onOpenAbout={() => setShowAbout(true)}
            onOpenShowcase={() => setShowShowcase(true)}
          />
        </div>

        <div className="topbar-center">
          {isFolioApp ? (
            <div className="topbar-doc-crumb" title={`${project.title} · ${activeDoc.title || "Untitled Document"}`}>
              <span className="topbar-crumb-project">{project.title}</span>
              <span className="topbar-crumb-sep">/</span>
              <span className="topbar-crumb-doc">{activeDoc.title || "Untitled Document"}</span>
              <span className="topbar-crumb-fmt">.{(activeDoc.fileFormat || "docx").toUpperCase()}</span>
            </div>
          ) : (
            <div className="topbar-doc-crumb" title={`${activeAppMeta.name} · NekoOffice`}>
              <span className="topbar-crumb-project">NekoOffice</span>
              <span className="topbar-crumb-sep">/</span>
              <span className="topbar-crumb-doc">{activeAppMeta.name}</span>
              <span
                className="topbar-crumb-fmt"
                style={{ background: `${activeAppMeta.color}20`, color: activeAppMeta.color }}
              >
                {activeAppMeta.extBadge}
              </span>
            </div>
          )}
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className="top-btn top-cmdk-btn"
            onClick={() => setShowCommandPalette(true)}
            title={`${uiStrings.commandPaletteButton} (⌘K / Ctrl+K)`}
            aria-label={uiStrings.commandPaletteButton}
          >
            <Command size={12} aria-hidden="true" />
            <span className="top-lbl-lg">⌘K</span>
          </button>
          {!isTauriRuntime() && (
            <button
              type="button"
              className="icon-btn top-web-portal-btn"
              onClick={() => window.dispatchEvent(new CustomEvent("inkwell:open-web-portal"))}
              title="NekoFolio Offline Web Status & Cache Manager"
            >
              <Globe size={14} />
            </button>
          )}
          {isLiteEdition() && (
            <button
              type="button"
              className="top-btn"
              onClick={() => setShowLiteModules(true)}
              title="Neko Desktop Lite — Download Optional AI, Dictionaries & OCR On-Demand"
            >
              🧩 <span className="top-lbl-sm">Modules</span>
            </button>
          )}

          <button
            type="button"
            className={`icon-btn ${showKeyboardDock ? "active-icon" : ""}`}
            onClick={() => {
              setShowCompanionBar(true);
              setShowKeyboardDock((v) => !v);
            }}
            title="Neko Multilingual Keyboard (English · Myanmar3 · Shan · Sgaw Karen · Geba Karen · Mon)"
          >
            <KeyboardIcon size={14} />
          </button>

          <button
            type="button"
            className={`icon-btn ${showCalculator ? "active-icon" : ""}`}
            onClick={() => setShowCalculator((v) => !v)}
            title="Built-in Calculator · ဂဏန်းပေါင်းစက် (Myanmar + English + Units)"
          >
            <Calculator size={14} />
          </button>

          <button
            type="button"
            className="top-btn top-btn-primary"
            onClick={() => {
              if (editorMode === "nekogrid") {
                window.dispatchEvent(new CustomEvent("inkwell:grid-save-as"));
              } else if (editorMode === "nekoframe") {
                window.dispatchEvent(new CustomEvent("inkwell:frame-save-as"));
              } else if (editorMode === "nekopress") {
                window.dispatchEvent(new CustomEvent("inkwell:press-save-as"));
              } else if (editorMode === "nekonote") {
                window.dispatchEvent(new CustomEvent("inkwell:note-save-as"));
              } else {
                setShowExport(true);
              }
            }}
            title={
              editorMode === "nekogrid"
                ? "Export NekoGrid (.xlsx, .csv, .tsv, .nekogrid.json)"
                : editorMode === "nekoframe"
                ? "Export NekoFrame (.pptx, PDF, .nekoframe.json)"
                : editorMode === "nekopress"
                ? "Export NekoPress EPUB 3.3 / Book PDF"
                : editorMode === "nekonote"
                ? "Backup All NekoNote Notes (.nekonote.json)"
                : "Export & Publish (20 Formats: PDF, DOCX, EPUB, ODT…)"
            }
          >
            <BookUp size={13} /> <span className="top-lbl-sm">Publish</span>
          </button>

          <button
            type="button"
            className={`top-btn top-clean-ui-btn ${cleanUi ? "active" : ""}`}
            onClick={toggleCleanUi}
            aria-pressed={cleanUi}
            aria-label={cleanUi ? "Disable Clean Minimal UI" : "Enable Clean Minimal UI"}
            title={cleanUi ? "Clean Minimal UI Active — Click for Full Studio UI" : "Switch to Clean Minimal UI"}
          >
            <Sparkles size={13} className="top-clean-ico" aria-hidden="true" />{" "}
            <span className="top-lbl-lg">{cleanUi ? "Clean ✓" : "Clean"}</span>
          </button>

          {isWebAppRuntime() && (
            <WebAppChristmasControl
              uiLanguage={settings.uiLanguage}
              themeAccent={settings.themeAccent}
              onApplyChristmasTheme={() => {
                playNekoSound("cute");
                setSettings((s) => ({
                  ...s,
                  themeAccent: "christmas-hearth",
                  customAccentColor: "",
                }));
                emitCuteToast("success", "Cozy Christmas Theme applied 🎄✨");
              }}
              onInsertHolidayText={
                editorMode === "rich" || editorMode === "markdown"
                  ? (txt) => {
                      if (editorMode === "rich") {
                        window.dispatchEvent(new CustomEvent("inkwell:insert-text", { detail: txt }));
                      } else {
                        updateDoc(activeDoc.id, {
                          markdown: `${activeDoc.markdown}\n\n${txt}`,
                          richHtml: undefined,
                        });
                      }
                      emitCuteToast("success", "Inserted holiday greeting into your page 🎁");
                    }
                  : undefined
              }
            />
          )}

          <button
            type="button"
            className="icon-btn top-settings-btn"
            onClick={handleOpenSettings}
            title="Settings"
          >
            <Settings size={14} />
          </button>

          <select
            className="zoom-select top-theme-select"
            value={settings.themeAccent}
            onChange={(e) => {
              const nextAccent = e.target.value as StudioSettings["themeAccent"];
              if (
                [
                  "christmas-hearth",
                  "transgirl-blossom",
                  "lesbian-sunset",
                  "coquette-ribbon",
                  "cotton-candy",
                  "matcha-milk",
                  "peachy-kawaii",
                  "sakura-blush",
                  "pride",
                  "trans-pastel",
                ].includes(nextAccent)
              ) {
                playNekoSound("cute");
              }
              setSettings((s) => ({
                ...s,
                themeAccent: nextAccent,
                customAccentColor: "",
              }));
            }}
            title={`Switch App Theme Palette (${isWebAppRuntime() ? "21 Themes" : "20 Themes"} · ${displayMetrics.label})`}
          >
            <optgroup label="Professional">
              <option value="blue">Academic Blue</option>
              <option value="nordic-slate">Nordic Slate</option>
              <option value="emerald">Emerald Press</option>
              <option value="ocean-teal">Ocean Teal</option>
              <option value="midnight-aurora">Midnight Aurora</option>
              <option value="crimson-ink">Crimson Ink</option>
              <option value="forest-sage">Forest Sage</option>
              <option value="amber-gold">Amber Gold</option>
              <option value="high-contrast">High Contrast</option>
            </optgroup>
            <optgroup label="Studio & Pastel">
              <option value="lavender">Lavender Studio</option>
              <option value="rose">Rose Blossom</option>
              <option value="matcha-milk">Matcha Milk 🍵</option>
              <option value="sakura-blush">Sakura Blush 🌸</option>
              <option value="peachy-kawaii">Peachy Kawaii 🍑</option>
              <option value="cotton-candy">Cotton Candy ✨</option>
              <option value="coquette-ribbon">Coquette 🎀</option>
              <option value="pride">Pride 🏳️‍🌈</option>
              <option value="trans-pastel">Pastel 🏳️‍⚧️</option>
              <option value="transgirl-blossom">Transgirl 🏳️‍⚧️🎀</option>
              <option value="lesbian-sunset">Lesbian 🧡🩷</option>
              {isWebAppRuntime() && (
                <option value="christmas-hearth">Christmas 🎄</option>
              )}
            </optgroup>
          </select>

          <LanguagePickerPopover
            value={settings.uiLanguage}
            onChange={(uiLanguage) => setSettings((s) => ({ ...s, uiLanguage }))}
            compact
          />

          <button
            type="button"
            className="icon-btn top-mode-btn"
            onClick={() =>
              setSettings((s) => {
                const nextDark =
                  s.themeMode === "dark" || (s.themeMode !== "light" && s.dark);
                return {
                  ...s,
                  themeMode: nextDark ? "light" : "dark",
                  dark: !nextDark,
                };
              })
            }
            title="Toggle Light/Dark Theme"
          >
            {settings.themeMode === "dark" || settings.dark ? (
              <Sun size={14} />
            ) : (
              <Moon size={14} />
            )}
          </button>
        </div>
      </header>
      )}

      {!zenMode && isFolioApp && (
        <DocumentTabsBar
          docs={project.docs}
          openTabIds={openTabIds}
          activeDocId={activeDoc.id}
          dirtyDocIds={dirtyDocIdsRef.current}
          tabBarStyle={String(settings.preferences?.tabBarStyle || "pills")}
          onSelectTab={(tid) => setActiveDocId(tid)}
          onRenameTab={(tid, title) => updateDoc(tid, { title })}
          onCloseTab={closeDocTab}
          onDuplicateTab={handleDuplicateDoc}
          onCloseOtherTabs={closeOtherTabs}
          onAddBlankTab={() => handleAddDoc("chapter")}
          onOpenNewDocHub={() => setShowNewDocModal(true)}
        />
      )}

      {/* Calibrated Color-Blind Accessibility SVG Filters & Live Screen Reader Announcer */}
      <svg className="a11y-svg-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id="cb-protanopia">
            <feColorMatrix type="matrix" values="0.567,0.433,0,0,0 0.558,0.442,0,0,0 0,0.242,0.758,0,0 0,0,0,1,0" />
          </filter>
          <filter id="cb-deuteranopia">
            <feColorMatrix type="matrix" values="0.625,0.375,0,0,0 0.7,0.3,0,0,0 0,0.3,0.7,0,0 0,0,0,1,0" />
          </filter>
          <filter id="cb-tritanopia">
            <feColorMatrix type="matrix" values="0.95,0.05,0,0,0 0,0.433,0.567,0,0 0,0.475,0.525,0,0 0,0,0,1,0" />
          </filter>
          <filter id="cb-achromatopsia">
            <feColorMatrix type="matrix" values="0.299,0.587,0.114,0,0 0.299,0.587,0.114,0,0 0.299,0.587,0.114,0,0 0,0,0,1,0" />
          </filter>
        </defs>
      </svg>
      {settings.preferences?.screenReaderSupport !== false && (
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {`Active document: ${activeDoc.title || "Untitled Document"}, ${activeWords} words, theme ${settings.themeAccent}.`}
        </div>
      )}

      <div className={`workspace ${zenMode ? "zen" : ""}`}>
        {displayMetrics.useOverlayDrawers && !zenMode && (showSidebar || rightTab !== null) && (
          <div
            className="tablet-drawer-backdrop"
            onClick={() => {
              setShowSidebar(false);
              setRightTab(null);
            }}
            aria-hidden="true"
          />
        )}
        {!zenMode && isFolioApp && (
          <ManuscriptSidebar
            collapsed={!showSidebar}
            onExpand={() => setShowSidebar(true)}
            onToggleCollapse={handleToggleSidebar}
            onOpenDictionary={() => {
              setZenMode(false);
              setRightTab("dictionary");
            }}
            bookTitle={project.title}
            onChangeBookTitle={handleChangeBookTitle}
            docs={project.docs}
            activeDocId={activeDoc.id}
            layout={layout}
            selectionCtx={selectionCtx}
            recentEdits={recentEdits}
            backups={backups}
            onSelectDoc={openDocInTab}
            onAddDoc={handleAddDoc}
            onDeleteDoc={handleDeleteDoc}
            onJumpToPos={(pos) =>
              window.dispatchEvent(new CustomEvent("inkwell:jump-pos", { detail: pos }))
            }
            onJumpToPage={(pg) =>
              window.dispatchEvent(new CustomEvent("inkwell:jump-page", { detail: pg }))
            }
            onFindNext={(query, caseSensitive) =>
              window.dispatchEvent(
                new CustomEvent("inkwell:find-next", {
                  detail: { query, caseSensitive },
                })
              )
            }
            onReplaceAll={(query, replacement, caseSensitive) => {
              if (!query) return;
              if (editorMode === "rich") {
                window.dispatchEvent(
                  new CustomEvent("inkwell:replace-all", {
                    detail: { query, replacement, caseSensitive },
                  })
                );
                return;
              }
              const flags = caseSensitive ? "g" : "gi";
              const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              updateDoc(activeDoc.id, {
                markdown: activeDoc.markdown.replace(
                  new RegExp(escaped, flags),
                  replacement
                ),
                richHtml: undefined,
              });
            }}
            onAddComment={(text) =>
              handleChangeActiveComments([
                {
                  id: `cmt-${Date.now()}`,
                  quote: selectionCtx.selectedText || activeDoc.title,
                  text,
                  author: project.author || "Author",
                  createdAt: Date.now(),
                  resolved: false,
                },
                ...(activeDoc.comments ?? []),
              ])
            }
            onToggleResolveComment={(cid) =>
              handleChangeActiveComments(
                (activeDoc.comments ?? []).map((c) =>
                  c.id === cid ? { ...c, resolved: !c.resolved } : c
                )
              )
            }
            onDeleteComment={(cid) =>
              handleChangeActiveComments(
                (activeDoc.comments ?? []).filter((c) => c.id !== cid)
              )
            }
            onAddBookmark={(name) =>
              window.dispatchEvent(
                new CustomEvent("inkwell:add-bookmark", { detail: name })
              )
            }
            onCreateBackupNow={() => void handleSaveManualBackup()}
            onRestoreBackup={(fname) => void handleRestoreBackup(fname)}
          />
        )}

        <main className="editor-main">
          {editorMode === "rich" ? (
            <TiptapEditor
              docId={activeDoc.id}
              docTitle={activeDoc.title}
              authorName={project.author}
              markdown={activeDoc.markdown}
              richHtml={activeDoc.richHtml}
              pmJson={activeDoc.pmJson}
              allDocs={project.docs}
              citations={project.citations ?? []}
              comments={activeDoc.comments ?? []}
              saving={saving}
              zenMode={zenMode}
              settings={settings}
              fonts={fonts}
              layout={layout}
              docStyles={ensureValidStyleList(project.styles)}
              tools={tools}
              clipboardHistory={clipboardHistory}
              onRecordClipboard={handleRecordClipboard}
              onClearClipboardHistory={handleClearClipboardHistory}
              onUpdateDocStyles={handleUpdateDocStyles}
              onUpdateCitations={(citations) =>
                setProject((prev) => (prev ? { ...prev, citations } : prev))
              }
              onChangeLayout={updateLayout}
              onChangeSettings={handleChangeSettings}
              onChangeMarkdown={handleChangeActiveMarkdown}
              onChangeContent={handleChangeActiveContent}
              onChangePmJson={handleChangeActivePmJson}
              onPaginationTelemetry={setPaginationTelemetry}
              onChangeComments={handleChangeActiveComments}
              onToggleSidebar={handleToggleSidebar}
              onToggleZen={handleToggleZen}
              isFullDisplay={fullDisplay}
              onToggleFullDisplay={() => void toggleFullDisplay()}
              onOpenDeviceGuide={() => setShowDeviceGuide(true)}
              onOpenSettings={handleOpenSettings}
              onOpenPanel={handleOpenPanel}
              onSelectionContextChange={(next) =>
                setSelectionCtx((prev) => {
                  const nextHeadings = next.headingsList ?? prev.headingsList;
                  const nextLivePages = next.livePages ?? prev.livePages;
                  const nextActivePage = next.activePageNumber ?? prev.activePageNumber;
                  const nextStyleId = next.activeStyleId ?? prev.activeStyleId;
                  const nextStruct = next.structureCounts ?? prev.structureCounts;
                  if (
                    prev.kind === next.kind &&
                    prev.hasSelection === next.hasSelection &&
                    prev.selectedText === next.selectedText &&
                    prev.inTable === next.inTable &&
                    prev.inBlockquote === next.inBlockquote &&
                    prev.activeStyleId === nextStyleId &&
                    prev.activePageNumber === nextActivePage &&
                    prev.imgPos === next.imgPos &&
                    prev.imgRotate === next.imgRotate &&
                    prev.headingsList === nextHeadings &&
                    prev.livePages === nextLivePages &&
                    prev.structureCounts === nextStruct
                  ) {
                    return prev;
                  }
                  return {
                    ...prev,
                    ...next,
                    headingsList: nextHeadings,
                    livePages: nextLivePages,
                    activePageNumber: nextActivePage,
                    activeStyleId: nextStyleId,
                    structureCounts: nextStruct,
                  };
                })
              }
              onNewFile={() => setShowNewDocModal(true)}
              onOpenFile={() => void handleOpenDocument()}
              onSaveFile={() => void handleSaveDocx(false)}
              onSaveFileAsDocx={() => void handleSaveDocx(true)}
              onOpenExport={() => setShowExport(true)}
              onOpenStartScreen={() => setShowStartScreen(true)}
              onOpenInspector={() => {
                setZenMode(false);
                setRightTab("format");
              }}
              onOpenShortcuts={() => setShowShortcuts(true)}
              onOpenAbout={() => setShowAbout(true)}
              onOpenDoubleDocx={() => setEditorMode("double-docx")}
              onOpenResearchBrowser={() => {
                setZenMode(false);
                setRightTab("research");
              }}
            />
          ) : editorMode === "double-docx" ? (
            <OptionalPanelBoundary name="Double DOCX Studio">
              <DoubleDocxStudio
                docs={project.docs}
                activeDocId={activeDoc.id}
                layout={layout}
                settings={settings}
                authorName={project.author}
                onUpdateDoc={(id, patch) => updateDoc(id, patch)}
                onCreateBlankDocx={(customTitle) => {
                  const newId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                  const title = (customTitle || "").trim() || `DOCX Document ${(project.docs.length || 0) + 1}`;
                  const md = `# ${title}\n\n`;
                  const nextDoc: ManuscriptDoc = {
                    id: newId,
                    title,
                    category: "chapter",
                    order: project.docs.length,
                    updatedAt: Date.now(),
                    fileFormat: "docx",
                    markdown: md,
                    richHtml: markdownToHtml(md),
                  };
                  dirtyDocIdsRef.current.add(newId);
                  setProject((prev) =>
                    prev ? { ...prev, docs: [...prev.docs, nextDoc] } : prev
                  );
                  setOpenTabIds((tabs) => [...tabs, newId]);
                  return newId;
                }}
                onImportDocAsNew={(imported) => {
                  const newId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                  const nextDoc: ManuscriptDoc = {
                    id: newId,
                    title: imported.title || "Imported DOCX",
                    category: "chapter",
                    order: project.docs.length,
                    updatedAt: Date.now(),
                    fileFormat: "docx",
                    markdown: imported.markdown,
                    richHtml: imported.richHtml || markdownToHtml(imported.markdown),
                    docxBase64: imported.docxBase64,
                  };
                  dirtyDocIdsRef.current.add(newId);
                  setProject((prev) =>
                    prev ? { ...prev, docs: [...prev.docs, nextDoc] } : prev
                  );
                  setOpenTabIds((tabs) => [...tabs, newId]);
                  return newId;
                }}
                onExitDoubleDocx={() => setEditorMode("rich")}
              />
            </OptionalPanelBoundary>
          ) : editorMode === "nekoframe" ? (
            <OptionalPanelBoundary name="NekoFrame Presentation Studio">
              <NekoFrameStudio
                uiLanguage={settings.uiLanguage}
                incomingSlides={incomingFrameSlides}
                onExit={() => setEditorMode("rich")}
              />
            </OptionalPanelBoundary>
          ) : editorMode === "nekogrid" ? (
            <OptionalPanelBoundary name="NekoGrid Spreadsheet Studio">
              <NekoGridStudio
                uiLanguage={settings.uiLanguage}
                incomingTable={incomingGridTable}
                onInsertTableIntoFolio={handleInsertGridTableIntoFolio}
                onExit={() => setEditorMode("rich")}
              />
            </OptionalPanelBoundary>
          ) : editorMode === "nekopress" ? (
            <OptionalPanelBoundary name="NekoPress Book Print Studio">
              <NekoPressStudio
                project={project}
                activeDocId={activeDoc.id}
                uiLanguage={settings.uiLanguage}
                onOpenInNekoReader={(epubFile) => {
                  if (epubFile) setPendingReaderEpub(epubFile);
                  openEcosystemApp("nekoreader");
                }}
                onExitToFolio={() => openEcosystemApp("nekofolio")}
              />
            </OptionalPanelBoundary>
          ) : editorMode === "nekoreader" ? (
            <OptionalPanelBoundary name="NekoReader Offline E-Book Library">
              <NekoReaderStudio
                project={project}
                uiLanguage={settings.uiLanguage}
                initialEpubFile={pendingReaderEpub}
                onConsumeInitialEpub={() => setPendingReaderEpub(null)}
                onOpenNekoNote={() => openEcosystemApp("nekonote")}
                onExitToFolio={() => openEcosystemApp("nekofolio")}
              />
            </OptionalPanelBoundary>
          ) : editorMode === "nekonote" ? (
            <OptionalPanelBoundary name="NekoNote Workspace Notes">
              <NekoNoteStudio
                uiLanguage={settings.uiLanguage}
                incomingClip={incomingNoteClip}
                onPromoteToFolio={handlePromoteNoteToFolio}
                onInsertIntoCurrentDoc={handleInsertNoteIntoCurrentDoc}
                onExitToFolio={() => openEcosystemApp("nekofolio")}
              />
            </OptionalPanelBoundary>
          ) : editorMode === "docx-render" ? (
            <OptionalPanelBoundary name="DOCX Preview">
              <DocxOnlyOfficeView
                docId={activeDoc.id}
                docTitle={activeDoc.title}
                authorName={project.author}
                markdown={resolveDocMarkdown(activeDoc)}
                richHtml={resolveDocHtml(activeDoc)}
                docxBase64={activeDoc.docxBase64}
                sourceFilePath={activeDoc.sourceFilePath}
                layout={layout}
                fontFamily={settings.fontFamily}
                onlyofficeUrl={settings.onlyofficeUrl}
                tools={tools}
                onChangeOnlyOfficeUrl={(url) =>
                  setSettings((s) => ({ ...s, onlyofficeUrl: url }))
                }
                onSwitchBackToEditor={() => setEditorMode("rich")}
              />
            </OptionalPanelBoundary>
          ) : (
            <OptionalPanelBoundary name="Markdown Source Editor">
              <CodeMirrorEditor
                docId={activeDoc.id}
                markdown={resolveDocMarkdown(activeDoc)}
                onChangeMarkdown={(md) => {
                  setProject((prev) => {
                    if (!prev) return prev;
                    const target =
                      prev.docs.find((d) => d.id === activeDocId) ?? prev.docs[0];
                    if (!target) return prev;
                    dirtyDocIdsRef.current.add(target.id);
                    return {
                      ...prev,
                      docs: prev.docs.map((d) =>
                        d.id === target.id
                          ? {
                              ...d,
                              markdown: md,
                              richHtml: undefined,
                              pmJson: undefined,
                              markdownDirty: false,
                              wordCountCache: md.trim() ? md.trim().split(/\s+/).length : 0,
                              updatedAt: Date.now(),
                            }
                          : d
                      ),
                    };
                  });
                }}
              />
            </OptionalPanelBoundary>
          )}
        </main>

        {!zenMode && isFolioApp && (
          <div
            className={`right-studio-wrap ${rightTab === null ? "collapsed" : ""} ${
              rightDrawerPopout && rightTab !== null ? "is-popout" : ""
            }`}
          >
            {rightTab !== null && (
              <div
                className={`right-drawer-frame ${
                  rightDrawerPopout
                    ? rightDrawerMax
                      ? "popout-window popout-maximized"
                      : "popout-window popout-floating"
                    : ""
                } ${rightDrawerResizing ? "is-resizing" : ""}`}
                style={
                  rightDrawerPopout
                    ? rightDrawerMax
                      ? undefined
                      : {
                          left: `${Math.min(floatingPanelRect.x, Math.max(8, window.innerWidth - 340))}px`,
                          top: `${Math.min(floatingPanelRect.y, Math.max(46, window.innerHeight - 200))}px`,
                          width: `${Math.min(floatingPanelRect.w, window.innerWidth - 20)}px`,
                          height: `${Math.min(floatingPanelRect.h, window.innerHeight - 64)}px`,
                        }
                    : {
                        width: `${Math.max(
                          rightDrawerWidth,
                          rightTab === "research" ? 390 : 280
                        )}px`,
                      }
                }
              >
                {!rightDrawerPopout && (
                  <div
                    className="right-drawer-resizer"
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Drag to resize panel"
                    title="Drag to resize panel · Double-click to reset"
                    onPointerDown={startResizeRightDrawer}
                    onDoubleClick={() => setDrawerPresetWidth(rightDrawerWidth >= 480 ? 360 : 540)}
                  >
                    {rightDrawerResizing && (
                      <span className="drawer-resize-pill">{rightDrawerWidth}px</span>
                    )}
                  </div>
                )}
                <div
                  className={`right-drawer-bar ${rightDrawerPopout && !rightDrawerMax ? "is-draggable" : ""}`}
                  onPointerDown={startDragFloatingPanel}
                  title={
                    rightDrawerPopout && !rightDrawerMax
                      ? "Drag window bar to move anywhere on screen (Document stays editable!)"
                      : undefined
                  }
                >
                  <span className="right-drawer-title-text">
                    {rightDrawerPopout ? "⠿ " : ""}
                    {rightTab === "format"
                      ? "Format & Styles"
                      : rightTab === "ai"
                      ? "Local AI Editor"
                      : rightTab === "paraphrase"
                      ? "Offline English Paraphraser"
                      : rightTab === "dictionary"
                      ? "Offline Dictionary"
                      : rightTab === "grammar"
                      ? "Grammar & NLP"
                      : rightTab === "citations"
                      ? "Citations Library"
                      : rightTab === "collab"
                      ? "Sync & History"
                      : rightTab === "research"
                      ? "Research Browser (Images & Info)"
                      : "OCR & PDF Viewer"}
                  </span>
                  <div className="right-drawer-bar-actions">
                    {!rightDrawerPopout ? (
                      <div className="drawer-size-pills" role="group" aria-label="Panel Width">
                        <button
                          type="button"
                          className={rightDrawerWidth <= 370 ? "active" : ""}
                          onClick={() => setDrawerPresetWidth(330)}
                          title="Compact Width (330px)"
                        >
                          S
                        </button>
                        <button
                          type="button"
                          className={rightDrawerWidth > 370 && rightDrawerWidth <= 510 ? "active" : ""}
                          onClick={() => setDrawerPresetWidth(460)}
                          title="Medium Width (460px)"
                        >
                          M
                        </button>
                        <button
                          type="button"
                          className={rightDrawerWidth > 510 ? "active" : ""}
                          onClick={() => setDrawerPresetWidth(640)}
                          title="Wide Width (640px)"
                        >
                          L
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`icon-btn ${rightDrawerMax ? "active-icon" : ""}`}
                        onClick={() => setRightDrawerMax((m) => !m)}
                        title={rightDrawerMax ? "Restore Floating Size" : "Maximize Window"}
                      >
                        <ArrowLeftRight size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      className={`icon-btn ${rightDrawerPopout ? "active-icon" : ""}`}
                      onClick={() => {
                        setRightDrawerMax(false);
                        setRightDrawerPopout((v) => !v);
                      }}
                      title={
                        rightDrawerPopout
                          ? "Dock Panel Back into Right Sidebar"
                          : "Pop Out as Draggable Floating Window (Non-Blocking)"
                      }
                    >
                      {rightDrawerPopout ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setRightDrawerMax(false);
                        setRightDrawerPopout(false);
                        setRightTab(null);
                      }}
                      title="Close Panel"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                {rightTab === "format" && (
                  <FormatInspector
                    docTitle={activeDoc.title}
                    authorName={project.author}
                    wordCount={activeWords}
                    charCount={activeDoc.markdown.length}
                    selectionCtx={selectionCtx}
                    settings={settings}
                    fonts={fonts}
                    layout={layout}
                    a11yIssues={activeA11yIssues}
                    docStyles={ensureValidStyleList(project.styles)}
                    onChangeSettings={handleChangeSettings}
                    onChangeLayout={updateLayout}
                    onChangeDocTitle={(title) => updateDoc(activeDoc.id, { title })}
                    onAction={(act: InspectorAction) =>
                      window.dispatchEvent(
                        new CustomEvent("inkwell:inspector", { detail: act })
                      )
                    }
                    onSaveBackup={() => void handleSaveManualBackup()}
                    onOpenExport={() => setShowExport(true)}
                  />
                )}

                {rightTab === "ai" && (
                  <EditorialPanel
                    currentMarkdown={resolveDocMarkdown(activeDoc)}
                    selectedText={selectionCtx.selectedText}
                    bookContext={project.docs
                      .filter((d) => d.category === "character" || d.category === "note")
                      .map((d) => `## ${d.title}\n${resolveDocMarkdown(d)}`)
                      .join("\n\n")}
                    onApplyMarkdown={(markdown) =>
                      updateDoc(activeDoc.id, {
                        markdown,
                        richHtml: undefined,
                        pmJson: undefined,
                        markdownDirty: false,
                        wordCountCache: markdown.trim() ? markdown.trim().split(/\s+/).length : 0,
                      })
                    }
                  />
                )}

                {rightTab === "paraphrase" && (
                  <OptionalPanelBoundary name="Offline Paraphraser">
                    <ParaphrasePanel
                      selectedText={selectionCtx.selectedText}
                      currentMarkdown={resolveDocMarkdown(activeDoc)}
                      onReplaceSelection={(newText) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:replace-selection", {
                              detail: newText,
                            })
                          );
                        } else if (
                          selectionCtx.selectedText &&
                          activeDoc.markdown.includes(selectionCtx.selectedText)
                        ) {
                          updateDoc(activeDoc.id, {
                            markdown: activeDoc.markdown.replace(
                              selectionCtx.selectedText,
                              newText
                            ),
                            richHtml: undefined,
                          });
                        } else {
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}\n\n${newText}`,
                            richHtml: undefined,
                          });
                        }
                      }}
                      onInsertBelow={(newText) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:insert-text", {
                              detail: `\n${newText}`,
                            })
                          );
                        } else {
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}\n\n${newText}`,
                            richHtml: undefined,
                          });
                        }
                      }}
                      onClose={() => setRightTab(null)}
                    />
                  </OptionalPanelBoundary>
                )}

                {rightTab === "dictionary" && (
                  <OptionalPanelBoundary name="5-Language Offline Dictionary">
                    <DictionaryPanel
                      selectedText={selectionCtx.selectedText}
                      onInsertText={(snippet) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:insert-text", { detail: snippet })
                          );
                        } else {
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}${snippet}`,
                          });
                        }
                      }}
                      onClose={() => setRightTab(null)}
                    />
                  </OptionalPanelBoundary>
                )}

                {rightTab === "grammar" && (
                  <OptionalPanelBoundary name="Grammar & Myanmar Proofing">
                    <GrammarPanel
                      currentMarkdown={resolveDocMarkdown(activeDoc)}
                      onApplyMarkdown={(markdown) =>
                        updateDoc(activeDoc.id, {
                          markdown,
                          richHtml: undefined,
                          pmJson: undefined,
                          markdownDirty: false,
                          wordCountCache: markdown.trim() ? markdown.trim().split(/\s+/).length : 0,
                        })
                      }
                    />
                  </OptionalPanelBoundary>
                )}

                {rightTab === "citations" && (
                  <OptionalPanelBoundary name="Citations Manager">
                    <CitationPanel
                      citations={project.citations ?? []}
                      activeMarkdown={resolveDocMarkdown(activeDoc)}
                      onUpdateCitations={(citations) =>
                        setProject((prev) => (prev ? { ...prev, citations } : prev))
                      }
                      onInsertMarkdown={(snippet) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:insert-text", { detail: snippet })
                          );
                        } else {
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}${snippet}`,
                          });
                        }
                      }}
                    />
                  </OptionalPanelBoundary>
                )}

                {rightTab === "collab" && (
                  <OptionalPanelBoundary name="Collaboration Panel">
                    <CollaborationPanel
                      docId={activeDoc.id}
                      currentMarkdown={activeDoc.markdown}
                      onApplyMarkdown={(markdown) =>
                        updateDoc(activeDoc.id, { markdown, richHtml: undefined })
                      }
                    />
                  </OptionalPanelBoundary>
                )}

                {rightTab === "tools" && (
                  <OptionalPanelBoundary name="OCR & PDF Reader">
                    <ToolsPanel
                      onInsertMarkdown={(snippet) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:insert-text", { detail: snippet })
                          );
                        } else {
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}${snippet}`,
                            richHtml: undefined,
                          });
                        }
                      }}
                    />
                  </OptionalPanelBoundary>
                )}

                {rightTab === "research" && (
                  <OptionalPanelBoundary name="Research Browser">
                    <ResearchBrowserPanel
                      initialQuery={selectionCtx.selectedText || ""}
                      onInsertImageHtml={(html) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:insert-html", { detail: { html } })
                          );
                        } else {
                          const md = htmlToMarkdown(html);
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}\n\n${md}`,
                            richHtml: undefined,
                          });
                        }
                      }}
                      onInsertText={(snippet) => {
                        if (editorMode === "rich") {
                          window.dispatchEvent(
                            new CustomEvent("inkwell:insert-text", { detail: snippet })
                          );
                        } else {
                          updateDoc(activeDoc.id, {
                            markdown: `${activeDoc.markdown}${snippet}`,
                            richHtml: undefined,
                          });
                        }
                      }}
                      onClose={() => setRightTab(null)}
                    />
                  </OptionalPanelBoundary>
                )}
                {rightDrawerPopout && !rightDrawerMax && (
                  <div
                    className="floating-panel-resize-handle"
                    onPointerDown={startResizeFloatingPanel}
                    title="Drag corner to resize floating window"
                    aria-label="Resize floating panel"
                  />
                )}
              </div>
            )}

            <div className="right-icon-rail">
              <button
                type="button"
                className="rail-tab-icon"
                onClick={handleToggleRightSidebar}
                title={rightTab !== null ? "Close Right Sidebar" : "Open Right Sidebar"}
              >
                {rightTab !== null ? (
                  <PanelRightClose size={14} />
                ) : (
                  <PanelRightOpen size={14} />
                )}
              </button>
              <div className="rail-divider" />
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "format" ? "active" : ""}`}
                onClick={() => setRightTab((t) => (t === "format" ? null : "format"))}
                title="Format & Styles"
              >
                <SlidersHorizontal size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "ai" ? "active" : ""}`}
                onClick={() => setRightTab((t) => (t === "ai" ? null : "ai"))}
                title="AI Editorial Assistant"
              >
                <Sparkles size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "paraphrase" ? "active" : ""}`}
                onClick={() =>
                  setRightTab((t) => (t === "paraphrase" ? null : "paraphrase"))
                }
                title="Offline English Paraphraser (Ateeqq + Vamsi + RasaHQ)"
              >
                <Repeat2 size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "dictionary" ? "active" : ""}`}
                onClick={() =>
                  setRightTab((t) => (t === "dictionary" ? null : "dictionary"))
                }
                title="Offline Dictionaries (En↔My, WordNet, Th, Zh, Ja)"
              >
                <BookA size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "grammar" ? "active" : ""}`}
                onClick={() => setRightTab((t) => (t === "grammar" ? null : "grammar"))}
                title="Grammar & Myanmar NLP"
              >
                <ShieldCheck size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "citations" ? "active" : ""}`}
                onClick={() =>
                  setRightTab((t) => (t === "citations" ? null : "citations"))
                }
                title="Citations Library"
              >
                <BookMarked size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "collab" ? "active" : ""}`}
                onClick={() => setRightTab((t) => (t === "collab" ? null : "collab"))}
                title="Sync & History"
              >
                <Users size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "tools" ? "active" : ""}`}
                onClick={() => setRightTab((t) => (t === "tools" ? null : "tools"))}
                title="OCR & PDF Viewer"
              >
                <ScanText size={14} />
              </button>
              <button
                type="button"
                className={`rail-tab-icon ${rightTab === "research" ? "active" : ""}`}
                onClick={() => setRightTab((t) => (t === "research" ? null : "research"))}
                title="Built-in Safe Research Browser (Images & Info Search Only)"
              >
                <Globe size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {!zenMode && !cleanUi && layout.viewMode !== "read" && settings.showFloatingDock && (
        <FloatingDock
          markdown={activeDoc.markdown}
          dailyGoal={settings.dailyGoal}
          ttsRate={settings.ttsRate}
          ttsVoice={settings.ttsVoice}
          defaultVoiceLang={settings.dictationLang}
          zenMode={zenMode}
          cuteMode={Boolean(settings.preferences?.cuteMode)}
          inlineGrammarOn={settings.preferences?.inlineGrammarUnderlines !== false}
          onChangeGoal={(dailyGoal) => setSettings((s) => ({ ...s, dailyGoal }))}
          onToggleZen={() => setZenMode((z) => !z)}
          onToggleCuteMode={() =>
            setSettings((s) => ({
              ...s,
              preferences: {
                ...(s.preferences ?? {}),
                cuteMode: !Boolean(s.preferences?.cuteMode),
              },
            }))
          }
          onToggleInlineGrammar={() =>
            setSettings((s) => ({
              ...s,
              preferences: {
                ...(s.preferences ?? {}),
                inlineGrammarUnderlines:
                  s.preferences?.inlineGrammarUnderlines === false,
              },
            }))
          }
          onOpenTocStudio={() =>
            window.dispatchEvent(new CustomEvent("inkwell:open-toc"))
          }
          onOpenStickers={() =>
            window.dispatchEvent(
              new CustomEvent("inkwell:open-rich-object", { detail: "sticker" })
            )
          }
          onAppendText={(text) => {
            if (editorMode === "rich") {
              window.dispatchEvent(
                new CustomEvent("inkwell:insert-text", { detail: text })
              );
            } else {
              updateDoc(activeDoc.id, {
                markdown: `${activeDoc.markdown}${text}`,
                richHtml: undefined,
              });
            }
          }}
        />
      )}

      <DictationBar
        open={dictateOpen}
        autoStartSignal={dictateSignal}
        initialLang={settings.dictationLang}
        editorMode={editorMode}
        onInsertDictatedText={(text) => {
          if (editorMode === "rich") {
            window.dispatchEvent(
              new CustomEvent("inkwell:insert-text", { detail: text })
            );
          } else if (editorMode === "markdown") {
            updateDoc(activeDoc.id, {
              markdown: `${activeDoc.markdown}${text}`,
              richHtml: undefined,
            });
          }
        }}
        onUndoLastDictated={() => {
          if (editorMode === "rich") {
            window.dispatchEvent(new CustomEvent("inkwell:dictate-undo"));
          }
        }}
        onClose={() => setDictateOpen(false)}
      />
      {cuteToast && (
        <CuteToastBanner toast={cuteToast} onDismiss={() => setCuteToast(null)} />
      )}

      {showExport && (
        <OptionalPanelBoundary name="Export & Publishing Studio">
          <ExportModal
            project={{
              ...project,
              docs: project.docs.map((d) =>
                d.markdownDirty
                  ? {
                      ...d,
                      markdown: resolveDocMarkdown(d),
                      richHtml: resolveDocHtml(d),
                      markdownDirty: false,
                    }
                  : d
              ),
            }}
            activeDocId={activeDoc.id}
            layout={layout}
            settings={settings}
            docStyles={ensureValidStyleList(project.styles)}
            fontFamily={settings.fontFamily}
            tools={tools}
            onUpdateProjectMeta={(patch) =>
              setProject((prev) => (prev ? { ...prev, ...patch } : prev))
            }
            onClose={() => setShowExport(false)}
          />
        </OptionalPanelBoundary>
      )}

      <PerfBenchmarkModal
        open={showPerfBenchmark}
        onClose={() => setShowPerfBenchmark(false)}
        layout={layout}
        livePaginationTelemetry={paginationTelemetry}
      />

      {showSettings && (
        <SettingsModal
          settings={settings}
          layout={layout}
          project={project}
          activeDocTitle={activeDoc.title}
          initialSettingKey={initialSettingKey}
          fonts={fonts}
          voices={voices}
          tools={tools}
          onChange={setSettings}
          onChangeLayout={updateLayout}
          onRestoreBackupProject={handleRestoreBackupProject}
          onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
          onClearClipboardHistory={handleClearClipboardHistory}
          onOpenAbout={() => setShowAbout(true)}
          onClose={handleCloseSettings}
        />
      )}

      {showAbout && (
        <AboutModal
          onClose={() => setShowAbout(false)}
          onOpenShowcase={() => setShowShowcase(true)}
          onApplyPrideTheme={(mode) => {
            setSettings((s) => ({
              ...s,
              themeAccent: mode,
              customAccentColor: mode === "pride" ? "#e11d48" : "#0ea5e9",
            }));
            setShowAbout(false);
          }}
        />
      )}

      <DmgUpdateAndSupportModal
        open={updateSupportModal.open}
        initialTab={updateSupportModal.tab}
        lang={settings.uiLanguage}
        onClose={() => setUpdateSupportModal((m) => ({ ...m, open: false }))}
      />

      {showMyanmarMigration && (
        <OptionalPanelBoundary name="Myanmar Zawgyi Migration">
          <MyanmarMigrationModal
            open={showMyanmarMigration}
            docTitle={activeDoc.title || "Untitled Document"}
            currentHtml={resolveDocHtml(activeDoc)}
            currentMarkdown={resolveDocMarkdown(activeDoc)}
            canUndo={Boolean(migrationUndoSnap && migrationUndoSnap.docId === activeDoc.id)}
            onApplyMigration={(convertedHtml, convertedMd) => {
              setMigrationUndoSnap({
                docId: activeDoc.id,
                richHtml: activeDoc.richHtml,
                markdown: activeDoc.markdown,
              });
              updateDoc(activeDoc.id, {
                richHtml: convertedHtml,
                markdown: convertedMd,
                pmJson: undefined,
                markdownDirty: false,
              });
              emitCuteToast("success", "Converted Zawgyi → Myanmar Unicode (Formatting Preserved ✓)");
              setShowMyanmarMigration(false);
            }}
            onUndoMigration={() => {
              if (!migrationUndoSnap || migrationUndoSnap.docId !== activeDoc.id) return;
              updateDoc(activeDoc.id, {
                richHtml: migrationUndoSnap.richHtml,
                markdown: migrationUndoSnap.markdown,
                pmJson: undefined,
                markdownDirty: false,
              });
              setMigrationUndoSnap(null);
              emitCuteToast("info", "Restored pre-migration document cleanly ✓");
            }}
            onClose={() => setShowMyanmarMigration(false)}
          />
        </OptionalPanelBoundary>
      )}

      {(showKeyboardDock || (showCompanionBar && !showStartScreen && (editorMode === "rich" || editorMode === "markdown"))) && (
        <OptionalPanelBoundary name="Multilingual Keyboard Engine">
          <MultilingualKeyboardDock
            open={showKeyboardDock}
            companionVisible={!showKeyboardDock && showCompanionBar && !showStartScreen && (editorMode === "rich" || editorMode === "markdown")}
            onOpenFull={() => setShowKeyboardDock(true)}
            onInsertChar={(ch) => {
              if (editorMode === "rich" || editorMode === "markdown") {
                window.dispatchEvent(new CustomEvent("inkwell:insert-text", { detail: ch }));
              }
            }}
            onClose={() => {
              if (showKeyboardDock) setShowKeyboardDock(false);
              else setShowCompanionBar(false);
            }}
          />
        </OptionalPanelBoundary>
      )}

      {showCalculator && (
        <OptionalPanelBoundary name="Built-in Calculator">
          <CalculatorWidget
            open={showCalculator}
            activeAppMode={
              editorMode === "nekogrid"
                ? "grid"
                : editorMode === "nekoframe"
                ? "frame"
                : "word"
            }
            onClose={() => setShowCalculator(false)}
          />
        </OptionalPanelBoundary>
      )}

      {showLiteModules && (
        <OptionalPanelBoundary name="Neko Desktop Lite Modules">
          <LiteModulesModal open={showLiteModules} onClose={() => setShowLiteModules(false)} />
        </OptionalPanelBoundary>
      )}

      {isWebAppRuntime() && <WebAppChristmasOverlay cleanUi={cleanUi} />}

      {showShowcase && (
        <OptionalPanelBoundary name="App Guide & Showcase">
          <AppShowcaseScreen
            uiLanguage={settings.uiLanguage}
            hasActiveSession
            activeDocTitle={activeDoc.title}
            onClose={() => setShowShowcase(false)}
            onStartWriting={() => setShowShowcase(false)}
            onApplyTheme={(accent) =>
              setSettings((s) => ({
                ...s,
                themeAccent: accent,
                customAccentColor: "",
              }))
            }
          />
        </OptionalPanelBoundary>
      )}

      {showNewDocModal && (
        <NewDocumentModal
          uiLanguage={settings.uiLanguage}
          projectDocs={project.docs}
          activeDocId={activeDoc.id}
          onCreateBlankFormat={handleCreateBlankFormat}
          onOpenTemplateGallery={() => setShowStartScreen(true)}
          onCreateFromExisting={() => void handleOpenDocument()}
          onDuplicateDoc={handleDuplicateDoc}
          onImportDocument={() => void handleOpenDocument()}
          onCreateFromClipboard={() => void handleCreateFromClipboard()}
          onCreateFromUrl={handleCreateFromUrl}
          onClose={() => setShowNewDocModal(false)}
        />
      )}

      {showTutorial && (
        <WelcomeTutorialModal
          uiLanguage={settings.uiLanguage}
          onChangeUiLanguage={(uiLanguage: UiLang) =>
            setSettings((s) => ({ ...s, uiLanguage }))
          }
          onClose={() => {
            try {
              localStorage.setItem("inkwell_tutorial_seen_v1", "1");
            } catch {
              // ignore
            }
            setShowTutorial(false);
          }}
        />
      )}

      {showSaveAs && (
        <SaveAsStudioModal
          docTitle={activeDoc.title || "Untitled Document"}
          currentFormat={activeDoc.fileFormat || "docx"}
          currentPath={activeDoc.sourceFilePath}
          onSaveAs={handleSaveAsExecute}
          onOpenFile={(p) => void openFileNative(p)}
          onRevealFinder={(p) => void revealInFinder(p)}
          onClose={() => setShowSaveAs(false)}
        />
      )}

      {showShortcuts && (
        <ShortcutsStudioModal onClose={() => setShowShortcuts(false)} />
      )}
      {showDeviceGuide && (
        <OptionalPanelBoundary name="Device User Guide">
          <DeviceGuideModal
            open={showDeviceGuide}
            metrics={displayMetrics}
            onClose={() => setShowDeviceGuide(false)}
            onTryFindReplace={() => {
              setEditorMode("rich");
              window.setTimeout(() => {
                window.dispatchEvent(new CustomEvent("inkwell:edit", { detail: "findOpen" }));
              }, 60);
            }}
            onTryZenMode={() => setZenMode(true)}
            onTryFullDisplay={() => void enterFullDisplay()}
            onOpenSettings={handleOpenSettings}
          />
        </OptionalPanelBoundary>
      )}
      {inputCtxMenu && (
        <div
          className="ctx-menu"
          style={{
            top: Math.min(window.innerHeight - 150, Math.max(12, inputCtxMenu.y)),
            left: Math.min(window.innerWidth - 170, Math.max(12, inputCtxMenu.x)),
            width: 155,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              inputCtxMenu.target.focus();
              document.execCommand("cut");
              setInputCtxMenu(null);
            }}
          >
            Cut
          </button>
          <button
            type="button"
            onClick={() => {
              inputCtxMenu.target.focus();
              document.execCommand("copy");
              setInputCtxMenu(null);
            }}
          >
            Copy
          </button>
          <button
            type="button"
            onClick={() => {
              const el = inputCtxMenu.target;
              el.focus();
              void navigator.clipboard
                ?.readText()
                .then((txt) => {
                  if (txt) document.execCommand("insertText", false, txt);
                })
                .catch(() => document.execCommand("paste"));
              setInputCtxMenu(null);
            }}
          >
            Paste
          </button>
          <button
            type="button"
            onClick={() => {
              inputCtxMenu.target.focus();
              inputCtxMenu.target.select();
              setInputCtxMenu(null);
            }}
          >
            Select All
          </button>
        </div>
      )}
      {showSecretFlag && (
        <SecretStarFlagSurprise
          pinned={secretFlagPinned}
          onTogglePin={handleToggleSecretFlagPin}
          onClose={() => setShowSecretFlag(false)}
        />
      )}
      <CommandPalette
        open={showCommandPalette}
        uiLanguage={settings.uiLanguage}
        actions={commandPaletteActions}
        onClose={() => setShowCommandPalette(false)}
      />
      {isGlobalFileDragOver && (
        <div className="nf-global-drop-overlay" role="status" aria-live="polite">
          <div className="nf-global-drop-card">
            <FileUp size={36} />
            <strong>Drop Word or Document File to Open</strong>
            <span>{uiStrings.dropFilesHint}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
