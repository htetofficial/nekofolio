import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Home,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutGrid,
  List,
  Clock,
  Pin,
  Star,
  Folder,
  Trash2,
  Search,
  Settings,
  RotateCcw,
  Sparkles,
  BookUp,
  Eye,
  X,
  BookOpen,
  Columns2,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  Heart,
  BarChart3,
  HardDrive,
  FolderPlus,
  CheckSquare,
  Square,
  Copy,
  ClipboardPaste,
  Globe,
  Compass,
  Command,
  ExternalLink,
  FileEdit,
  Download,
  FileCheck2,
  Loader2,
  Sun,
  Moon,
  Menu as MenuIcon,
  Save,
} from "lucide-react";
import { markdownToHtml } from "../services/markdown";
import {
  START_TEMPLATES,
  type TemplateCategory,
  type TemplateDef,
} from "../data/templates";
import { NewDocumentModal } from "./NewDocumentModal";
import { BatchRenameModal, type RenameTargetItem } from "./BatchRenameModal";
import { WelcomeTutorialModal } from "./WelcomeTutorialModal";
import { LesbianSunsetFlagSvg, TransgirlFlagSvg, WelcomeHeroCat } from "./CuteLiveCats";
import { WebAppChristmasStartBanner } from "./WebAppChristmasOverlay";
import { isWebAppRuntime } from "../services/runtime";
import { getUiStrings, type UiLang } from "../services/localization";
import {
  checkForDmgUpdate,
  type DmgUpdateCheckResult,
} from "../services/updateChecker";
import {
  NEKO_COMPANION_WEB_APPS,
  NEKO_ECOSYSTEM_APPS,
  type NekoAppId,
} from "../services/nekoEcosystem";
import { getNekoAppBaseUrl } from "../services/nekoConnectSdk";
import { LanguagePickerPopover } from "./LanguagePickerPopover";
import {
  DmgUpdateAvailableBanner,
  DmgUpdateCheckerCard,
  SupportDonateCard,
} from "./SupportAndUpdatePanels";
import {
  batchRenameDiskFiles,
  exportProjectDocToFile,
  getQuickAccessFolders,
  getStorageOverview,
  isLiteEdition,
  isTauriRuntime,
  listFolderDocuments,
  pickBatchOutputFolder,
  pickFolderToPin,
  pruneOldBackups,
  registerMacosFileAssociations,
  runBatchConversion,
  saveFormattedDocumentFile,
  supportsFolderBrowser,
} from "../services/bridge";
import { downloadEmergencyProjectBackup } from "../persistence/incrementalStore";
import { emitCuteToast } from "./CuteFeedback";
import type {
  BatchRenameOps,
  BookProject,
  DiskDocEntry,
  DocCategory,
  DocFileFormat,
  ManuscriptDoc,
  QuickFolderInfo,
  StorageOverviewInfo,
  ThemeAccent,
} from "../types/studio";

export { START_TEMPLATES, type TemplateDef, type TemplateCategory };

const PINNED_FOLDERS_KEY = "inkwell_pinned_folders_v1";

const TEMPLATE_CATEGORIES: ("All" | TemplateCategory)[] = [
  "All",
  "Personal",
  "Academic",
  "Business",
  "Publishing",
  "Technical",
];

type DashboardSection =
  | "home"
  | "templates"
  | "recent"
  | "pinned"
  | "favorites"
  | "shared"
  | "my-docs"
  | "folders"
  | "stats"
  | "storage"
  | "trash";

interface StartScreenProps {
  project: BookProject;
  uiLanguage: UiLang;
  themeAccent?: ThemeAccent;
  themeMode?: "light" | "dark" | "system";
  onChangeTheme?: (patch: {
    themeAccent?: ThemeAccent;
    themeMode?: "light" | "dark" | "system";
    dark?: boolean;
    customAccentColor?: string;
  }) => void;
  hasActiveSession: boolean;
  activeDocTitle?: string;
  activeDocFormat?: string;
  activeDocWords?: number;
  onChangeUiLanguage: (lang: UiLang) => void;
  onResumeEditor: () => void;
  onCreateFromTemplate: (tpl: TemplateDef) => void;
  onCreateBlankFormat: (format: DocFileFormat, customName?: string) => void;
  onDuplicateDoc: (docId: string) => void;
  onCreateFromClipboard: () => void;
  onCreateFromUrl: (url: string) => Promise<void>;
  onBatchRenameProjectDocs: (updates: { id: string; nextTitle: string }[]) => void;
  onOpenRecentDoc: (docId: string) => void;
  onImportFilePath: (filePath: string) => Promise<void>;
  onUpdateDocFlags: (
    docId: string,
    patch: Partial<Pick<ManuscriptDoc, "pinned" | "favorite" | "trashed">>
  ) => void;
  onEmptyTrash: () => void;
  onOpenLocalDocument: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onOpenShowcase?: () => void;
  onOpenNekoFrame?: () => void;
  onOpenNekoGrid?: () => void;
  onOpenEcosystemApp?: (app: NekoAppId) => void;
  onOpenDoubleDocx?: () => void;
  onDropFiles?: (files: FileList | File[]) => void;
  onOpenCommandPalette?: () => void;
  onSaveActiveToLocal?: () => void;
  cleanUi?: boolean;
  onToggleCleanUi?: () => void;
  showCuteCats?: boolean;
  onToggleCuteCats?: () => void;
}

function getGreeting(lang: UiLang): string {
  const s = getUiStrings(lang);
  const hr = new Date().getHours();
  if (hr < 12) return s.greetingMorning;
  if (hr < 17) return s.greetingAfternoon;
  return s.greetingEvening;
}

function countWords(md: string): number {
  const t = md.trim();
  return t ? t.split(/\s+/).length : 0;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function TemplateThumbnail({ tpl }: { tpl: TemplateDef }) {
  const c = tpl.accent;
  if (tpl.id === "blank") {
    return (
      <div className="tpl-thumb tpl-thumb-blank">
        <span className="tpl-thumb-badge">{tpl.badge}</span>
      </div>
    );
  }
  if (tpl.enableCover) {
    return (
      <div
        className="tpl-thumb tpl-thumb-cover"
        style={{
          background:
            tpl.id === "pride-zine"
              ? "linear-gradient(155deg, #e11d48 0%, #f59e0b 28%, #10b981 55%, #3b82f6 80%, #8b5cf6 100%)"
              : tpl.id === "book"
              ? "linear-gradient(155deg, #3b0764 0%, #9d174d 60%, #db2777 100%)"
              : tpl.id === "inclusive-charter"
              ? "linear-gradient(155deg, #0ea5e9 0%, #f472b6 50%, #38bdf8 100%)"
              : `linear-gradient(155deg, #0f172a 0%, ${c} 100%)`,
        }}
      >
        <span className="tpl-cover-tag">{tpl.badge}</span>
        <div className="tpl-cover-mini-title">
          {tpl.name.split(" ").slice(0, 2).join("\n")}
        </div>
        <div className="tpl-cover-mini-rule" />
        <div className="tpl-cover-mini-sub">
          {tpl.coverEdition || "Edition I"}
        </div>
      </div>
    );
  }
  if (tpl.id === "resume") {
    return (
      <div className="tpl-thumb tpl-thumb-cv">
        <div className="tpl-cv-rail" style={{ background: c }}>
          <div className="tpl-cv-avatar" />
          <span className="tpl-wline light" />
          <span className="tpl-wline light short" />
        </div>
        <div className="tpl-cv-body">
          <div className="tpl-h-bar" style={{ background: c, width: "80%" }} />
          <span className="tpl-line" />
          <span className="tpl-line" />
          <div className="tpl-h-sub" style={{ background: c }} />
          <span className="tpl-line short" />
          <span className="tpl-line" />
        </div>
      </div>
    );
  }
  if (tpl.columns === 2) {
    return (
      <div className="tpl-thumb tpl-thumb-editorial">
        <div className="tpl-ed-banner" style={{ background: c }}>
          <span>{tpl.id === "magazine" ? "MAGAZINE" : "DIGEST"}</span>
        </div>
        <div className="tpl-ed-cols">
          <div className="tpl-ed-col">
            <span className="tpl-line" />
            <span className="tpl-line" />
            <span className="tpl-line short" />
          </div>
          <div className="tpl-ed-col">
            <div className="tpl-ed-quote" style={{ borderLeftColor: c }} />
            <span className="tpl-line" />
            <span className="tpl-line short" />
          </div>
        </div>
      </div>
    );
  }
  if (tpl.id === "meeting-minutes" || tpl.id === "legal-brief") {
    return (
      <div className="tpl-thumb tpl-thumb-structured">
        <div className="tpl-st-head" style={{ borderBottomColor: c }}>
          <div className="tpl-h-bar" style={{ background: c, width: "68%" }} />
          <span className="tpl-line short" />
        </div>
        <div className="tpl-mini-tbl">
          <div className="tpl-mini-tr head" style={{ background: `${c}22` }} />
          <div className="tpl-mini-tr" />
          <div className="tpl-mini-tr" />
        </div>
        <span className="tpl-line" />
        <span className="tpl-line short" />
      </div>
    );
  }
  return (
    <div className="tpl-thumb tpl-thumb-doc">
      <div className="tpl-h-bar" style={{ background: c, width: "74%" }} />
      <span className="tpl-line short" />
      <div className="tpl-doc-gap" />
      <div className="tpl-h-sub" style={{ background: c }} />
      <span className="tpl-line" />
      <span className="tpl-line" />
      <span className="tpl-line short" />
      <div className="tpl-h-sub" style={{ background: c }} />
      <span className="tpl-line" />
    </div>
  );
}

function TemplateLivePreview({
  tpl,
  uiLanguage,
  customTitle,
  onChangeCustomTitle,
  onCreate,
  compact,
}: {
  tpl: TemplateDef;
  uiLanguage: UiLang;
  customTitle: string;
  onChangeCustomTitle: (val: string) => void;
  onCreate: (t: TemplateDef) => void;
  compact?: boolean;
}) {
  const html = useMemo(() => markdownToHtml(tpl.markdown), [tpl.markdown]);
  const s = getUiStrings(uiLanguage);
  const displayName = uiLanguage === "my" && tpl.nameMy ? tpl.nameMy : tpl.name;
  const displaySub = uiLanguage === "my" && tpl.subtitleMy ? tpl.subtitleMy : tpl.subtitle;

  return (
    <div className={`tpl-preview-box ${compact ? "is-modal" : ""}`}>
      <div className="tpl-preview-meta">
        <div className="tpl-preview-badges">
          <span className="tpl-cat-pill" style={{ background: `${tpl.accent}18`, color: tpl.accent }}>
            {tpl.category}
          </span>
          <span className="tpl-spec-pill">
            <FileSpreadsheet size={11} /> {(tpl.fileFormat || "docx").toUpperCase()} · {tpl.paperSize?.toUpperCase() || "A4"}
          </span>
          {tpl.columns === 2 && (
            <span className="tpl-spec-pill">
              <Columns2 size={11} /> 2 Columns
            </span>
          )}
          {tpl.enableCover && (
            <span className="tpl-spec-pill">
              <BookOpen size={11} /> {tpl.coverStyle || "Cover"}
            </span>
          )}
        </div>
        <h3 className="tpl-preview-title">{displayName}</h3>
        <p className="tpl-preview-desc">{displaySub}</p>
      </div>

      <div className="tpl-live-stage">
        <div
          className={`tpl-live-paper ${tpl.columns === 2 ? "cols-2" : ""} ${
            tpl.enableCover ? "has-cover" : ""
          }`}
        >
          {tpl.enableCover && (
            <div
              className="tpl-live-cover-banner"
              style={{
                background:
                  tpl.id === "pride-zine"
                    ? "linear-gradient(135deg, #e11d48, #f59e0b, #10b981, #3b82f6, #8b5cf6)"
                    : `linear-gradient(135deg, #1e293b, ${tpl.accent})`,
              }}
            >
              <span>{tpl.coverEdition || "COVER PAGE"}</span>
              <strong>{customTitle || displayName}</strong>
              {tpl.coverSubtitle && <small style={{ opacity: 0.9 }}>{tpl.coverSubtitle}</small>}
            </div>
          )}
          <div className="tpl-live-html" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>

      <div className="tpl-preview-footer">
        <input
          type="text"
          className="text-input"
          value={customTitle}
          onChange={(e) => onChangeCustomTitle(e.target.value)}
          placeholder={uiLanguage === "my" ? "Document အမည် (ရွေးချယ်နိုင်)…" : "Document title (optional)…"}
        />
        <button
          type="button"
          className="primary-btn"
          onClick={() =>
            onCreate({
              ...tpl,
              name: customTitle.trim() || tpl.name,
            })
          }
        >
          {s.useTemplate} <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

export const StartScreen = memo(function StartScreen({
  project,
  uiLanguage,
  themeAccent = "blue",
  themeMode = "light",
  onChangeTheme,
  hasActiveSession,
  activeDocTitle,
  activeDocFormat,
  activeDocWords,
  onChangeUiLanguage,
  onResumeEditor,
  onCreateFromTemplate,
  onCreateBlankFormat,
  onDuplicateDoc,
  onCreateFromClipboard,
  onCreateFromUrl,
  onBatchRenameProjectDocs,
  onOpenRecentDoc,
  onImportFilePath,
  onUpdateDocFlags,
  onEmptyTrash,
  onOpenLocalDocument,
  onOpenExport,
  onOpenSettings,
  onOpenAbout,
  onOpenShowcase,
  onOpenNekoFrame,
  onOpenNekoGrid,
  onOpenEcosystemApp,
  onOpenDoubleDocx,
  onDropFiles,
  onOpenCommandPalette,
  onSaveActiveToLocal,
  cleanUi = false,
  onToggleCleanUi,
  showCuteCats = true,
  onToggleCuteCats,
}: StartScreenProps) {
  const s = getUiStrings(uiLanguage);
  const [section, setSection] = useState<DashboardSection>("home");
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"updated" | "title" | "words">("updated");
  const [filterCat, setFilterCat] = useState<"all" | DocCategory>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  // Templates gallery state
  const [tplCategory, setTplCategory] = useState<"All" | TemplateCategory>("All");
  const [tplQuery, setTplQuery] = useState("");
  const [selectedTpl, setSelectedTpl] = useState<TemplateDef>(START_TEMPLATES[1]);
  const [previewModalTpl, setPreviewModalTpl] = useState<TemplateDef | null>(null);
  const [customTitle, setCustomTitle] = useState("");

  // New Doc / Tutorial / URL / Multi-Select / Batch / Folders / Storage state
  const [showNewDocModal, setShowNewDocModal] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showHomeUrlBox, setShowHomeUrlBox] = useState(false);
  const [homeUrlInput, setHomeUrlInput] = useState("");
  const [homeUrlBusy, setHomeUrlBusy] = useState(false);
  const [homeUrlErr, setHomeUrlErr] = useState<string | null>(null);

  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [showBatchRename, setShowBatchRename] = useState(false);
  const [batchExportFmt, setBatchExportFmt] = useState<string>("pdf");
  const [batchStatusMsg, setBatchStatusMsg] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);

  // Quick Access Folders state
  const [quickFolders, setQuickFolders] = useState<QuickFolderInfo[]>([]);
  const [pinnedFolders, setPinnedFolders] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PINNED_FOLDERS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [activeFolderPath, setActiveFolderPath] = useState<string>("");
  const [folderDocs, setFolderDocs] = useState<DiskDocEntry[]>([]);
  const [selectedDiskPaths, setSelectedDiskPaths] = useState<string[]>([]);
  const [showDiskRename, setShowDiskRename] = useState(false);

  // Storage & Finder Open With status
  const [storageInfo, setStorageInfo] = useState<StorageOverviewInfo | null>(null);
  const [assocStatus, setAssocStatus] = useState<string | null>(null);
  const [dragHover, setDragHover] = useState(false);
  const brandTapRef = useRef(0);
  const brandTapTimerRef = useRef<number | null>(null);
  const handleSecretBrandTap = () => {
    brandTapRef.current += 1;
    if (brandTapTimerRef.current !== null) window.clearTimeout(brandTapTimerRef.current);
    brandTapTimerRef.current = window.setTimeout(() => {
      brandTapRef.current = 0;
    }, 1800);
    if (brandTapRef.current >= 5) {
      brandTapRef.current = 0;
      window.dispatchEvent(new CustomEvent("inkwell:secret-star-flag"));
    }
  };

  const refreshQuickFolders = useCallback(async () => {
    const folders = await getQuickAccessFolders();
    setQuickFolders(folders);
    if (!activeFolderPath && folders[0]) {
      setActiveFolderPath(folders[0].path);
    }
  }, [activeFolderPath]);

  const refreshFolderListing = useCallback(async (dirPath: string) => {
    if (!dirPath) return;
    const files = await listFolderDocuments(dirPath);
    setFolderDocs(files);
    setSelectedDiskPaths([]);
  }, []);

  const refreshStorage = useCallback(async () => {
    const info = await getStorageOverview();
    setStorageInfo(info);
  }, []);

  const [dmgUpdateBanner, setDmgUpdateBanner] = useState<DmgUpdateCheckResult | null>(null);
  const [dmgBannerDismissed, setDmgBannerDismissed] = useState(false);
  const [devNoticeDismissed, setDevNoticeDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("nekooffice_dev_notice_dismissed_v1") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    void refreshQuickFolders();
    void refreshStorage();
  }, [refreshQuickFolders, refreshStorage]);

  useEffect(() => {
    let alive = true;
    void checkForDmgUpdate({ force: false }).then((res) => {
      if (alive && res.status === "update-available") {
        setDmgUpdateBanner(res);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (section === "folders" && activeFolderPath) {
      void refreshFolderListing(activeFolderPath);
    }
    if (section === "storage") {
      void refreshStorage();
    }
  }, [section, activeFolderPath, refreshFolderListing, refreshStorage]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = project.docs.filter((d) => {
      if (section === "trash") return Boolean(d.trashed);
      if (d.trashed) return false;
      if (section === "pinned") return Boolean(d.pinned);
      if (section === "favorites") return Boolean(d.favorite);
      if (section === "shared") return Boolean(d.shared);
      return true;
    });

    if (filterCat !== "all") list = list.filter((d) => d.category === filterCat);
    if (q) {
      list = list.filter(
        (d) => d.title.toLowerCase().includes(q) || d.markdown.toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "words") return countWords(b.markdown) - countWords(a.markdown);
      return b.updatedAt - a.updatedAt;
    });
    return list;
  }, [project.docs, section, search, sortBy, filterCat]);

  const filteredTemplates = useMemo(() => {
    const q = tplQuery.trim().toLowerCase();
    return START_TEMPLATES.filter((t) => {
      if (tplCategory !== "All" && t.category !== tplCategory) return false;
      if (
        q &&
        !t.name.toLowerCase().includes(q) &&
        !(t.nameMy || "").toLowerCase().includes(q) &&
        !t.subtitle.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tplCategory, tplQuery]);

  const groupedTemplates = useMemo(() => {
    const cats: TemplateCategory[] = ["Personal", "Academic", "Business", "Publishing", "Technical"];
    return cats
      .map((cat) => ({
        category: cat,
        items: filteredTemplates.filter((t) => t.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredTemplates]);

  // Document Statistics calculations
  const docStats = useMemo(() => {
    const active = project.docs.filter((d) => !d.trashed);
    const totalWords = active.reduce((sum, d) => sum + countWords(d.markdown), 0);
    const avgWords = active.length ? Math.round(totalWords / active.length) : 0;
    const readMinutes = Math.max(1, Math.round(totalWords / 200));
    const byFormat: Record<string, number> = {};
    for (const d of active) {
      const f = (d.fileFormat || "docx").toUpperCase();
      byFormat[f] = (byFormat[f] || 0) + 1;
    }
    const longest = [...active]
      .map((d) => ({ doc: d, words: countWords(d.markdown) }))
      .sort((a, b) => b.words - a.words)
      .slice(0, 5);
    return {
      totalCount: active.length,
      trashedCount: project.docs.filter((d) => d.trashed).length,
      totalWords,
      avgWords,
      readMinutes,
      byFormat: Object.entries(byFormat).sort((a, b) => b[1] - a[1]),
      longest,
    };
  }, [project.docs]);

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleBatchExportSelectedDocs = async () => {
    if (selectedDocIds.length === 0) return;
    setBatchBusy(true);
    setBatchStatusMsg(null);
    try {
      const folder = await pickBatchOutputFolder();
      if (folder === null) {
        setBatchBusy(false);
        return;
      }
      let okCount = 0;
      for (const id of selectedDocIds) {
        const doc = project.docs.find((d) => d.id === id);
        if (!doc) continue;
        await exportProjectDocToFile(doc, batchExportFmt, folder);
        okCount += 1;
      }
      setBatchStatusMsg(`Exported ${okCount} document(s) to .${batchExportFmt.toUpperCase()} cleanly.`);
      setSelectedDocIds([]);
    } catch (err) {
      setBatchStatusMsg(err instanceof Error ? err.message : "Batch export failed");
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchExportDiskFiles = async () => {
    if (selectedDiskPaths.length === 0) return;
    setBatchBusy(true);
    setBatchStatusMsg(null);
    try {
      const folder = await pickBatchOutputFolder();
      const res = await runBatchConversion(selectedDiskPaths, batchExportFmt, folder || "");
      setBatchStatusMsg(`Converted ${res.length} disk file(s) to .${batchExportFmt.toUpperCase()}.`);
      setSelectedDiskPaths([]);
    } catch (err) {
      setBatchStatusMsg(err instanceof Error ? err.message : "Disk batch conversion failed");
    } finally {
      setBatchBusy(false);
    }
  };

  const handlePinCustomFolder = async () => {
    const picked = await pickFolderToPin();
    if (!picked) return;
    const clean = picked.replace(/\/+$/, "");
    setPinnedFolders((prev) => {
      const next = prev.includes(clean) ? prev : [...prev, clean];
      localStorage.setItem(PINNED_FOLDERS_KEY, JSON.stringify(next));
      return next;
    });
    setActiveFolderPath(clean);
    setSection("folders");
  };

  const handleDropOnDashboard = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragHover(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onDropFiles) {
      onDropFiles(e.dataTransfer.files);
      return;
    }
    const uri = e.dataTransfer.getData("text/uri-list")?.trim();
    if (uri && /^https?:\/\//i.test(uri)) {
      setHomeUrlBusy(true);
      try {
        await onCreateFromUrl(uri.split(/\r?\n/)[0].trim());
      } catch (err) {
        setHomeUrlErr(err instanceof Error ? err.message : "Failed to load URL");
      } finally {
        setHomeUrlBusy(false);
      }
      return;
    }
    const text = e.dataTransfer.getData("text/plain")?.trim();
    if (text && /^https?:\/\//i.test(text)) {
      setHomeUrlBusy(true);
      try {
        await onCreateFromUrl(text.split(/\s+/)[0]);
      } finally {
        setHomeUrlBusy(false);
      }
    }
  };

  const totalStorageBytes = storageInfo
    ? storageInfo.project_bytes +
      storageInfo.manuscript_bytes +
      storageInfo.documents_bytes +
      storageInfo.backups_bytes +
      storageInfo.exports_bytes
    : 0;

  return (
    <div className="startscreen-root">
      {(themeAccent === "pride" ||
        themeAccent === "trans-pastel" ||
        themeAccent === "transgirl-blossom" ||
        themeAccent === "lesbian-sunset") && (
        <div
          className={`global-pride-strip ${
            themeAccent === "trans-pastel"
              ? "trans"
              : themeAccent === "transgirl-blossom"
              ? "transgirl"
              : themeAccent === "lesbian-sunset"
              ? "lesbian"
              : ""
          }`}
          aria-hidden="true"
        />
      )}
    <div
      className={`backstage-shell ${dragHover ? "is-drag-hover" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragHover(true);
      }}
      onDragLeave={() => setDragHover(false)}
      onDrop={(e) => void handleDropOnDashboard(e)}
    >
      {mobileRailOpen && (
        <div
          className="backstage-rail-backdrop"
          onClick={() => setMobileRailOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`backstage-rail ${mobileRailOpen ? "open" : ""}`}>
        <div className="rail-head">
          <div className="rail-brand" onClick={handleSecretBrandTap} style={{ cursor: "pointer" }}>
            <Sparkles size={16} />
            <span>NekoOffice</span>
            {!cleanUi && (
              <span className="nf-alpha-pill" title="NekoOffice · 6-App Offline Suite">SUITE</span>
            )}
            <button
              type="button"
              className="backstage-rail-close-btn"
              onClick={(e) => {
                e.stopPropagation();
                setMobileRailOpen(false);
              }}
              aria-label="Close sidebar menu"
            >
              <X size={15} />
            </button>
          </div>

          <button
            type="button"
            className="rail-item rail-primary"
            onClick={() => setShowNewDocModal(true)}
          >
            <FilePlus2 size={15} /> {s.newDocument}
          </button>

          <button
            type="button"
            className="rail-item"
            onClick={onOpenLocalDocument}
          >
            <FolderOpen size={15} /> {s.openFile}
          </button>

          {onSaveActiveToLocal && (
            <button
              type="button"
              className="rail-item"
              onClick={onSaveActiveToLocal}
              title="Save current document directly to your local device"
            >
              <Save size={15} />{" "}
              {uiLanguage === "my" ? "စက်ထဲသို့ သိမ်းမည်" : "Save to Local"}
            </button>
          )}
        </div>

        <div className="rail-sep" />

        <nav className="rail-nav-scroll" aria-label="Workspace navigation">
          {(
            [
              ["home", s.dashHome, Home],
              ["templates", `${s.templatesLabel} (${START_TEMPLATES.length})`, LayoutGrid],
              ["recent", s.recentDocs, Clock],
              ["pinned", s.pinnedDocs, Pin],
              ["favorites", s.favorites, Star],
              ["my-docs", s.myDocs, Folder],
              ...(supportsFolderBrowser() ? ([["folders", s.quickFolders, FolderOpen]] as [DashboardSection, string, typeof Home][]) : []),
              ["stats", s.docStats, BarChart3],
              ["storage", s.storageOverview, HardDrive],
              ["trash", s.trash, Trash2],
            ] as [DashboardSection, string, typeof Home][]
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              className={`rail-item ${section === key ? "active" : ""}`}
              onClick={() => {
                setSection(key);
                setMobileRailOpen(false);
              }}
            >
              <Icon size={15} /> {label}
            </button>
          ))}

          <div className="rail-sep" />

          {hasActiveSession && (
            <button
              type="button"
              className="rail-item rail-resume-highlight"
              onClick={onResumeEditor}
              title={`Back to "${activeDocTitle || "Active Document"}"`}
            >
              <ArrowLeft size={15} />{" "}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {uiLanguage === "my"
                  ? `← ${activeDocTitle || s.resumeEditor}`
                  : `Back to ${activeDocTitle || "Document"}`}
              </span>
            </button>
          )}
          <button type="button" className="rail-item" onClick={onOpenExport}>
            <BookUp size={15} /> {s.exportPublish}
          </button>
          <button
            type="button"
            className="rail-item"
            onClick={() => {
              setMobileRailOpen(false);
              window.dispatchEvent(new CustomEvent("inkwell:open-device-guide"));
            }}
            title="Auto-detected User Guide tailored for your current device"
          >
            <Compass size={15} />{" "}
            {uiLanguage === "my" ? "စက်အတွက် လမ်းညွှန်" : "Device Guide"}
          </button>
        </nav>

        <div className="rail-foot">
          {isTauriRuntime() && (
            <button
              type="button"
              className="rail-item"
              onClick={() => window.dispatchEvent(new CustomEvent("inkwell:open-dmg-update"))}
              title="Check GitHub Releases for a newer macOS .dmg installer"
            >
              <Download size={15} />{" "}
              {uiLanguage === "my" ? ".dmg ဗားရှင်းသစ်" : "Check .dmg Update"}
            </button>
          )}
          <button
            type="button"
            className="rail-item rail-donate-cute"
            onClick={() => window.dispatchEvent(new CustomEvent("inkwell:open-support-donate"))}
            title="Support NekoFolio development"
          >
            <Heart size={15} />{" "}
            {uiLanguage === "my" ? "💝 Support / လှူဒါန်းရန်" : "💝 Support & Donate"}
          </button>
          <button type="button" className="rail-item" onClick={onOpenSettings}>
            <Settings size={15} /> {s.settings}
          </button>
          <button type="button" className="rail-item" onClick={onOpenAbout}>
            <Heart size={15} /> {s.aboutHtet}{" "}
            <span style={{ display: "inline-flex", gap: 3, alignItems: "center", marginLeft: 3 }}>
              <TransgirlFlagSvg width={15} height={10} />
              <LesbianSunsetFlagSvg width={15} height={10} />
            </span>
          </button>
        </div>
      </aside>

      <main className="backstage-main">
        {hasActiveSession && (
          <div className="back-to-doc-banner">
            <button
              type="button"
              className="back-to-doc-btn"
              onClick={onResumeEditor}
              title="Return immediately to your in-progress document"
            >
              <ArrowLeft size={15} />
              <span className="btd-label">
                {uiLanguage === "my"
                  ? `ရေးလက်စ «${activeDocTitle || "Untitled Document"}» သို့ ပြန်သွားမည်`
                  : `Back to “${activeDocTitle || "Untitled Document"}”`}
              </span>
              {activeDocFormat && (
                <span className="btd-fmt">.{activeDocFormat.toUpperCase()}</span>
              )}
              {typeof activeDocWords === "number" && (
                <span className="btd-meta">{activeDocWords.toLocaleString()} words</span>
              )}
            </button>
          </div>
        )}

        <div className="dash-top">
          <div className="dash-greeting-row">
            <button
              type="button"
              className="backstage-mobile-menu-btn"
              onClick={() => setMobileRailOpen((v) => !v)}
              aria-label="Open Dashboard Menu"
            >
              <MenuIcon size={17} />
            </button>
            {!cleanUi && showCuteCats ? (
              <WelcomeHeroCat
                visible={showCuteCats}
                themeAccent={themeAccent}
                onHide={onToggleCuteCats}
              />
            ) : !cleanUi ? (
              <div className="dash-cute-badge" aria-hidden="true" title="Cozy NekoFolio Desk">
                🌸
              </div>
            ) : null}
            <div>
              <h1 className="backstage-greeting">{getGreeting(uiLanguage)}</h1>
              <div className="dash-sub">
                {project.title} · {docStats.totalCount} documents · {docStats.totalWords.toLocaleString()} words · ✨ Cozy Offline Studio
                <span
                  className="nf-dash-alpha-pill"
                  title="Neko Ecosystem v0.3.1 — NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader & NekoNote"
                  onClick={onOpenAbout}
                  style={{ cursor: "pointer" }}
                >
                  ✨ {isLiteEdition() ? "Neko Desktop Lite · v0.3.1" : "v0.3.1 · Neko Ecosystem"}
                </span>
                {isLiteEdition() && (
                  <button
                    type="button"
                    className="dash-inline-guide-pill"
                    onClick={() => window.dispatchEvent(new CustomEvent("inkwell:open-lite-modules"))}
                    title="Download Optional AI, Dictionaries & OCR Packs On-Demand"
                  >
                    🧩 {uiLanguage === "my" ? "AI · Dict · OCR ဒေါင်းမည်" : "Modules (AI · Dict · OCR)"}
                  </button>
                )}
                <span
                  className="dash-pride-mini-badge"
                  title="Affirming Transgirl & Lesbian Creative Space"
                  onClick={onOpenAbout}
                  style={{ cursor: "pointer" }}
                >
                  <TransgirlFlagSvg width={15} height={10} />
                  <LesbianSunsetFlagSvg width={15} height={10} />
                  <span>Safe Space</span>
                </span>
                {onOpenShowcase && (
                  <button
                    type="button"
                    className="dash-inline-guide-pill"
                    onClick={onOpenShowcase}
                  >
                    🌸 {uiLanguage === "my" ? "App အကြောင်း အပြည့်အစုံနှင့် နှိုင်းယှဉ်ချက် ကြည့်ရန် →" : "Full App Guide & Comparisons →"}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="dash-quick-actions">
            {onChangeTheme && (
              <div className="dash-compact-theme-bar">
                <select
                  className="ribbon-select"
                  value={themeAccent}
                  onChange={(e) =>
                    onChangeTheme({
                      themeAccent: e.target.value as ThemeAccent,
                      customAccentColor: "",
                    })
                  }
                  title="App Theme Palette"
                >
                  <optgroup label="Professional">
                    <option value="blue">Academic Blue</option>
                    <option value="nordic-slate">Nordic Slate</option>
                    <option value="emerald">Emerald Press</option>
                    <option value="ocean-teal">Ocean Teal</option>
                    <option value="midnight-aurora">Midnight Aurora</option>
                    <option value="amber-gold">Amber Gold</option>
                    <option value="high-contrast">High Contrast</option>
                  </optgroup>
                  <optgroup label="Studio & Pastel">
                    <option value="lavender">Lavender Studio</option>
                    <option value="rose">Rose Blossom</option>
                    <option value="matcha-milk">Matcha Milk 🍵</option>
                    <option value="coquette-ribbon">Coquette Ribbon 🎀</option>
                    <option value="cotton-candy">Cotton Candy ✨</option>
                    <option value="pride">Pride Spectrum 🏳️‍🌈</option>
                    <option value="transgirl-blossom">Transgirl Blossom 🏳️‍⚧️</option>
                    <option value="lesbian-sunset">Lesbian Sunset 🧡🩷</option>
                    {isWebAppRuntime() && (
                      <option value="christmas-hearth">Cozy Christmas 🎄❄️</option>
                    )}
                  </optgroup>
                </select>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    onChangeTheme({
                      themeMode: themeMode === "dark" ? "light" : "dark",
                      dark: themeMode !== "dark",
                    })
                  }
                  title="Toggle Light / Dark Theme"
                >
                  {themeMode === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                </button>
              </div>
            )}

            <LanguagePickerPopover
              value={uiLanguage}
              onChange={onChangeUiLanguage}
            />

            {onOpenCommandPalette && (
              <button
                type="button"
                className="secondary-btn dash-cmdk-btn"
                onClick={onOpenCommandPalette}
                title={`${s.commandPaletteButton} (⌘K / Ctrl+K)`}
              >
                <Command size={13} aria-hidden="true" /> ⌘K
              </button>
            )}

            {onToggleCleanUi && (
              <button
                type="button"
                className={`secondary-btn dash-clean-toggle-btn ${cleanUi ? "active" : ""}`}
                onClick={onToggleCleanUi}
                title="Switch between Clean Minimal UI and Cozy Studio UI"
              >
                <Sparkles size={13} /> {cleanUi ? "Clean ✓" : "Clean"}
              </button>
            )}

            {isTauriRuntime() && (
              <button
                type="button"
                className="secondary-btn"
                onClick={async () => {
                  const msg = await registerMacosFileAssociations();
                  setAssocStatus(msg);
                }}
                title="Refresh macOS Finder Right-Click Open With menu"
              >
                <FileCheck2 size={14} /> Open With (Finder)
              </button>
            )}

            {onSaveActiveToLocal && (
              <button
                type="button"
                className="secondary-btn"
                onClick={onSaveActiveToLocal}
                title="Save active document to your local device"
              >
                <Save size={14} />{" "}
                {uiLanguage === "my" ? "စက်ထဲသိမ်းမည်" : "Save Local"}
              </button>
            )}

            <button
              type="button"
              className="primary-btn"
              onClick={() => setShowNewDocModal(true)}
            >
              <FilePlus2 size={14} /> {s.newDocument}
            </button>
          </div>
        </div>

        {!cleanUi && isWebAppRuntime() && (
          <WebAppChristmasStartBanner
            uiLanguage={uiLanguage}
            themeAccent={themeAccent}
            onApplyChristmasTheme={
              onChangeTheme
                ? () =>
                    onChangeTheme({
                      themeAccent: "christmas-hearth",
                      customAccentColor: "",
                    })
                : undefined
            }
            onCreateChristmasLetter={onCreateFromTemplate}
          />
        )}

        {(assocStatus || batchStatusMsg) && (
          <div className="dash-notice-bar">
            <span>{assocStatus || batchStatusMsg}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setAssocStatus(null);
                setBatchStatusMsg(null);
              }}
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* AUTOMATIC NEW .dmg UPDATE BANNER (DESKTOP ONLY) */}
        {isTauriRuntime() && dmgUpdateBanner && !dmgBannerDismissed && (
          <DmgUpdateAvailableBanner
            update={dmgUpdateBanner}
            lang={uiLanguage}
            onDismiss={() => setDmgBannerDismissed(true)}
          />
        )}

        {/* HOME VIEW */}
        {section === "home" && (
          <>
            {!cleanUi && !devNoticeDismissed && (
              <div
                className="dash-notice-bar"
                style={{
                  marginBottom: 14,
                  alignItems: "flex-start",
                  gap: 10,
                  background: "color-mix(in srgb, var(--accent) 8%, var(--bg-surface))",
                  border: "1px solid color-mix(in srgb, var(--accent) 30%, var(--border))",
                }}
              >
                <div style={{ flex: 1, fontSize: 12.5, lineHeight: 1.55 }}>
                  <strong>
                    ⏸️{" "}
                    {uiLanguage === "my"
                      ? "Developer ခဏယာယီရပ်နားမှုနှင့် App Community အသိပေးချက်"
                      : "Community & Feedback Notice"}
                  </strong>
                  <div>
                    {uiLanguage === "my"
                      ? "Developer အနေဖြင့် ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများကြောင့် Feature အသစ်ပြုစုမှုကို ခဏယာယီရပ်နားထားပါမည်။ Error များရှိပါက htethtet2025ideahub@gmail.com သို့ Email ပို့ပြောကြားနိုင်ပါသည်။"
                      : "Found an issue or want to share feedback? Email htethtet2025ideahub@gmail.com anytime — our NekoOffice community is open worldwide."}
                  </div>
                </div>
                <a
                  href="mailto:htethtet2025ideahub@gmail.com?subject=NekoOffice%20Feedback"
                  className="secondary-btn"
                  style={{ whiteSpace: "nowrap", textDecoration: "none" }}
                >
                  📧 Feedback
                </a>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Dismiss notice"
                  onClick={() => {
                    setDevNoticeDismissed(true);
                    try {
                      localStorage.setItem("nekooffice_dev_notice_dismissed_v1", "1");
                    } catch {
                      // ignore
                    }
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {/* FLAGSHIP NEKO SUITE + REAL FILE FORMATS HUB */}
            <div className="dash-section new-doc-hub-card">
              <div className="dash-sec-head">
                <h2>
                  {uiLanguage === "my"
                    ? "🐾 NekoOffice Ecosystem · သီးခြား App ၆ ခု"
                    : "🐾 NekoOffice Ecosystem · 6 Integrated Apps"}
                </h2>
                <button
                  type="button"
                  className="more-tpl-btn"
                  onClick={() => setShowNewDocModal(true)}
                >
                  All 20 Formats &amp; Import Options →
                </button>
              </div>

              <p className="nf-eco-hub-sub">
                {uiLanguage === "my"
                  ? "NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader နှင့် NekoNote တို့သည် NekoOffice Ecosystem တစ်ခုတည်းအတွင်း Word (.docx), Spreadsheet (.xlsx), Slides (.pptx), EPUB နှင့် မှတ်စုများကို ချိတ်ဆက်အသုံးပြုနိုင်ပါသည်။"
                  : "Six offline-first productivity studios unified in NekoOffice — open or drop Microsoft Word (.docx/.doc), ODT, RTF, spreadsheets, slides, EPUB books, and notes seamlessly."}
              </p>

              {/* 6 Standalone Neko Ecosystem App Cards */}
              <div className="nf-eco-hub-grid">
                {NEKO_ECOSYSTEM_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className="nf-eco-app-card"
                    onClick={() => {
                      if (onOpenEcosystemApp) {
                        onOpenEcosystemApp(app.id);
                      } else if (app.id === "nekoframe" && onOpenNekoFrame) {
                        onOpenNekoFrame();
                      } else if (app.id === "nekogrid" && onOpenNekoGrid) {
                        onOpenNekoGrid();
                      } else {
                        onCreateBlankFormat("docx");
                      }
                    }}
                  >
                    <div
                      className="nf-eco-app-icon"
                      style={{ background: app.color }}
                      aria-hidden="true"
                    >
                      <span className="nf-eco-app-emoji">{app.emoji}</span>
                      <span className="nf-eco-app-ext">{app.extBadge}</span>
                    </div>
                    <div className="nf-eco-app-info">
                      <strong>
                        {app.name}
                        {app.experimental && (
                          <em className="nf-card-exp-tag">Beta</em>
                        )}
                      </strong>
                      <span>
                        {uiLanguage === "my" ? app.taglineMy : app.taglineEn}
                      </span>
                    </div>
                    <ArrowRight size={14} className="nd-arrow" />
                  </button>
                ))}
              </div>

              {/* Connected Neko Companion Web Apps */}
              <div className="nf-dash-companion-strip" aria-label={s.companionAppsTitle}>
                <span className="nd-row-tag">{s.companionAppsTitle}:</span>
                <div className="nf-dash-companion-links">
                  {NEKO_COMPANION_WEB_APPS.map((comp) => (
                    <a
                      key={comp.id}
                      href={`${getNekoAppBaseUrl()}${comp.path}?lang=${encodeURIComponent(uiLanguage)}&theme=${themeMode === "dark" ? "dark" : "light"}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nf-dash-companion-pill"
                      title={`${comp.name} — ${uiLanguage === "my" ? comp.taglineMy : comp.taglineEn}`}
                    >
                      <span aria-hidden="true">{comp.emoji}</span>
                      <span>{comp.name}</span>
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Real Document Formats Strip */}
              <div className="nd-other-row">
                <span className="nd-row-tag">Quick Create:</span>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => (onOpenDoubleDocx ? onOpenDoubleDocx() : onCreateBlankFormat("docx"))}
                  title="Double DOCX Side-by-Side Edit & Diff"
                >
                  <strong>2×</strong> Split DOCX
                </button>
                {(
                  [
                    ["odt", ".odt", "OpenDocument"],
                    ["rtf", ".rtf", "Rich Text"],
                    ["md", ".md", "Markdown"],
                    ["html", ".html", "HTML5"],
                    ["txt", ".txt", "Plain Text"],
                    ["tex", ".tex", "LaTeX"],
                    ["typ", ".typ", "Typst"],
                    ["fountain", ".fountain", "Screenplay"],
                    ["csv", ".csv", "CSV Table"],
                    ["json", ".json", "JSON"],
                  ] as [DocFileFormat, string, string][]
                ).map(([fmt, badge, label]) => (
                  <button
                    key={fmt}
                    type="button"
                    className="secondary-btn"
                    onClick={() => onCreateBlankFormat(fmt)}
                    title={`Create real ${badge} (${label}) file`}
                  >
                    <strong>{badge}</strong> {label}
                  </button>
                ))}
              </div>

              {/* Local File & Save to Local Actions Bar */}
              <div className="nd-options-bar">
                {onSaveActiveToLocal && (
                  <button
                    type="button"
                    className="nd-chip-btn active"
                    onClick={onSaveActiveToLocal}
                    title="Save active document to your device disk / Files app in its real file format"
                  >
                    <Save size={13} />{" "}
                    {uiLanguage === "my"
                      ? "စက်ထဲသို့ သိမ်းမည် (Save to Local)"
                      : "Save Active to Local"}
                  </button>
                )}
                <button
                  type="button"
                  className="nd-chip-btn"
                  onClick={() => {
                    downloadEmergencyProjectBackup(project);
                    emitCuteToast("success", "Saved full local backup (.nekofolio.json) ✓");
                  }}
                  title="Download a complete local backup of all documents, citations & layouts"
                >
                  <HardDrive size={13} />{" "}
                  {uiLanguage === "my" ? "အားလုံး Local Backup သိမ်းမည်" : "Backup All to Local"}
                </button>
                <button
                  type="button"
                  className="nd-chip-btn"
                  onClick={onOpenLocalDocument}
                  title="Open .docx, .odt, .rtf, .md, .txt, .html, .csv from your device (auto-detects Zawgyi!)"
                >
                  <FolderOpen size={13} /> {s.openFile}
                </button>
                <button
                  type="button"
                  className="nd-chip-btn"
                  onClick={() => setSection("templates")}
                >
                  <LayoutGrid size={13} /> Templates ({START_TEMPLATES.length})
                </button>
                <button
                  type="button"
                  className="nd-chip-btn"
                  onClick={onCreateFromClipboard}
                >
                  <ClipboardPaste size={13} /> {s.optClipboard}
                </button>
                <button
                  type="button"
                  className={`nd-chip-btn ${showHomeUrlBox ? "active" : ""}`}
                  onClick={() => setShowHomeUrlBox((v) => !v)}
                >
                  <Globe size={13} /> {s.optFromUrl}
                </button>
              </div>

              {showHomeUrlBox && (
                <div className="nd-inline-drawer" style={{ marginTop: 10 }}>
                  <input
                    className="text-input"
                    value={homeUrlInput}
                    onChange={(e) => setHomeUrlInput(e.target.value)}
                    placeholder={s.urlPromptPlaceholder}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && homeUrlInput.trim()) {
                        setHomeUrlBusy(true);
                        setHomeUrlErr(null);
                        void onCreateFromUrl(homeUrlInput.trim())
                          .then(() => {
                            setShowHomeUrlBox(false);
                            setHomeUrlInput("");
                          })
                          .catch((err) =>
                            setHomeUrlErr(err instanceof Error ? err.message : "Fetch failed")
                          )
                          .finally(() => setHomeUrlBusy(false));
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={homeUrlBusy || !homeUrlInput.trim()}
                    onClick={() => {
                      setHomeUrlBusy(true);
                      setHomeUrlErr(null);
                      void onCreateFromUrl(homeUrlInput.trim())
                        .then(() => {
                          setShowHomeUrlBox(false);
                          setHomeUrlInput("");
                        })
                        .catch((err) =>
                          setHomeUrlErr(err instanceof Error ? err.message : "Fetch failed")
                        )
                        .finally(() => setHomeUrlBusy(false));
                    }}
                  >
                    {homeUrlBusy ? <Loader2 size={13} className="spin" /> : <Globe size={13} />}
                    {s.createBtn}
                  </button>
                  {homeUrlErr && <span className="ps-error-inline">{homeUrlErr}</span>}
                </div>
              )}
            </div>

            {/* QUICK INSIGHTS ROW (HIDE EMPTY FINDER CARD ON WEB) */}
            <div className="dash-insights-grid">
              {supportsFolderBrowser() && (
                <div className="insight-card">
                  <div className="insight-head">
                    <strong><FolderOpen size={14} /> {s.quickFolders}</strong>
                    <button
                      type="button"
                      className="mini-chip"
                      onClick={() => setSection("folders")}
                    >
                      Browse →
                    </button>
                  </div>
                  <div className="quick-folder-pills">
                    {quickFolders.map((qf) => (
                      <button
                        key={qf.id}
                        type="button"
                        className="qf-pill"
                        onClick={() => {
                          setActiveFolderPath(qf.path);
                          setSection("folders");
                        }}
                      >
                        <Folder size={12} />
                        <span>{qf.label}</span>
                        <small>{qf.doc_count}</small>
                      </button>
                    ))}
                    {pinnedFolders.map((pf) => (
                      <button
                        key={pf}
                        type="button"
                        className="qf-pill pinned"
                        onClick={() => {
                          setActiveFolderPath(pf);
                          setSection("folders");
                        }}
                      >
                        <Pin size={11} />
                        <span>{pf.split("/").pop() || pf}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div
                className="insight-card clickable"
                onClick={() => setSection("stats")}
              >
                <div className="insight-head">
                  <strong><BarChart3 size={14} /> {s.docStats}</strong>
                  <span className="mini-chip">{docStats.totalCount} docs</span>
                </div>
                <div className="insight-kpi-row">
                  <div>
                    <strong>{docStats.totalWords.toLocaleString()}</strong>
                    <small>{s.totalWords}</small>
                  </div>
                  <div>
                    <strong>{docStats.readMinutes} min</strong>
                    <small>{s.readingTime}</small>
                  </div>
                  <div>
                    <strong>{docStats.avgWords}</strong>
                    <small>Avg Words/Doc</small>
                  </div>
                </div>
              </div>

              <div
                className="insight-card clickable"
                onClick={() => setSection("storage")}
              >
                <div className="insight-head">
                  <strong><HardDrive size={14} /> {s.storageOverview}</strong>
                  <span className="mini-chip">{formatBytes(totalStorageBytes)}</span>
                </div>
                <div className="insight-kpi-row">
                  <div>
                    <strong>{storageInfo?.backup_count ?? 0}</strong>
                    <small>Snapshots</small>
                  </div>
                  <div>
                    <strong>{storageInfo ? formatBytes(storageInfo.dicts_bytes) : "Offline"}</strong>
                    <small>5 SQLite Dicts</small>
                  </div>
                </div>
              </div>
            </div>

            {/* FEATURED TEMPLATES */}
            <div className="dash-section">
              <div className="dash-sec-head">
                <h2>{s.featuredTemplates}</h2>
                <button
                  type="button"
                  className="more-tpl-btn"
                  onClick={() => setSection("templates")}
                >
                  {s.exploreAllTemplates}
                </button>
              </div>
              <div className="tpl-row">
                {START_TEMPLATES.slice(0, 6).map((tpl) => (
                  <div key={tpl.id} className="tpl-card-wrap">
                    <button
                      type="button"
                      className="tpl-card"
                      onClick={() => onCreateFromTemplate(tpl)}
                    >
                      <TemplateThumbnail tpl={tpl} />
                      <div className="tpl-name">
                        {uiLanguage === "my" && tpl.nameMy ? tpl.nameMy : tpl.name}
                      </div>
                      <div className="tpl-sub">
                        {uiLanguage === "my" && tpl.subtitleMy ? tpl.subtitleMy : tpl.subtitle}
                      </div>
                    </button>
                    <button
                      type="button"
                      className="tpl-hover-preview"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCustomTitle("");
                        setPreviewModalTpl(tpl);
                      }}
                      title={s.preview}
                    >
                      <Eye size={12} /> {s.preview}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* DESKTOP .dmg CHECKER ONLY ON DESKTOP; COMPACT SUPPORT CARD WHEN NOT CLEAN UI */}
            {!cleanUi && (
              <div className="nf-dash-support-grid">
                {isTauriRuntime() && <DmgUpdateCheckerCard lang={uiLanguage} compact />}
                <SupportDonateCard lang={uiLanguage} compact />
              </div>
            )}
          </>
        )}

        {/* TEMPLATES GALLERY */}
        {section === "templates" && (
          <div className="tpl-gallery-view">
            <div className="tpl-gallery-bar">
              <div className="tpl-cat-pills">
                {TEMPLATE_CATEGORIES.map((cat) => {
                  const count =
                    cat === "All"
                      ? START_TEMPLATES.length
                      : START_TEMPLATES.filter((t) => t.category === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`tpl-cat-btn ${tplCategory === cat ? "active" : ""}`}
                      onClick={() => setTplCategory(cat)}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="search-box" style={{ width: 220 }}>
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  value={tplQuery}
                  onChange={(e) => setTplQuery(e.target.value)}
                  placeholder="Search templates…"
                />
              </div>
            </div>

            <div className="tpl-chooser-layout">
              <div className="tpl-chooser-list">
                {groupedTemplates.length === 0 ? (
                  <p className="empty-hint">No templates match “{tplQuery}”.</p>
                ) : (
                  groupedTemplates.map((grp) => (
                    <div key={grp.category} className="tpl-group-block">
                      <div className="tpl-group-heading">
                        <span>{grp.category}</span>
                        <span className="tpl-group-count">{grp.items.length}</span>
                      </div>
                      <div className="tpl-grid">
                        {grp.items.map((tpl) => {
                          const isSelected = selectedTpl.id === tpl.id;
                          return (
                            <div
                              key={tpl.id}
                              className={`tpl-card-wrap tpl-chooser-card ${
                                isSelected ? "selected" : ""
                              }`}
                            >
                              <button
                                type="button"
                                className="tpl-card"
                                onClick={() => {
                                  setSelectedTpl(tpl);
                                  setCustomTitle("");
                                }}
                                onDoubleClick={() => onCreateFromTemplate(tpl)}
                                title="Click to preview · Double-click to open"
                              >
                                <TemplateThumbnail tpl={tpl} />
                                <div className="tpl-name">
                                  {uiLanguage === "my" && tpl.nameMy ? tpl.nameMy : tpl.name}
                                </div>
                                <div className="tpl-sub">
                                  {uiLanguage === "my" && tpl.subtitleMy ? tpl.subtitleMy : tpl.subtitle}
                                </div>
                              </button>
                              <button
                                type="button"
                                className="tpl-hover-preview"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCustomTitle("");
                                  setPreviewModalTpl(tpl);
                                }}
                                title={s.preview}
                              >
                                <Eye size={12} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <aside className="tpl-preview-inspector">
                <TemplateLivePreview
                  tpl={selectedTpl}
                  uiLanguage={uiLanguage}
                  customTitle={customTitle}
                  onChangeCustomTitle={setCustomTitle}
                  onCreate={onCreateFromTemplate}
                />
              </aside>
            </div>
          </div>
        )}

        {/* QUICK ACCESS FOLDERS VIEW */}
        {section === "folders" && (
          <div className="folders-browser-view">
            <div className="dash-controls">
              <h2>{s.quickFolders}</h2>
              <div className="dash-tools">
                <button type="button" className="secondary-btn" onClick={() => void handlePinCustomFolder()}>
                  <FolderPlus size={14} /> Pin Custom Folder…
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => void refreshFolderListing(activeFolderPath)}
                >
                  <RotateCcw size={13} /> Refresh
                </button>
              </div>
            </div>

            <div className="folder-tabs-row">
              {quickFolders.map((qf) => (
                <button
                  key={qf.id}
                  type="button"
                  className={`tpl-cat-btn ${activeFolderPath === qf.path ? "active" : ""}`}
                  onClick={() => setActiveFolderPath(qf.path)}
                >
                  <Folder size={12} /> {qf.label} ({qf.doc_count})
                </button>
              ))}
              {pinnedFolders.map((pf) => (
                <button
                  key={pf}
                  type="button"
                  className={`tpl-cat-btn ${activeFolderPath === pf ? "active" : ""}`}
                  onClick={() => setActiveFolderPath(pf)}
                >
                  <Pin size={11} /> {pf.split("/").pop() || pf}
                </button>
              ))}
            </div>

            {selectedDiskPaths.length > 0 && (
              <div className="multi-action-bar">
                <strong>{selectedDiskPaths.length} file(s) selected</strong>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowDiskRename(true)}
                >
                  <FileEdit size={13} /> {s.batchRename}
                </button>
                <select
                  className="ribbon-select"
                  value={batchExportFmt}
                  onChange={(e) => setBatchExportFmt(e.target.value)}
                >
                  <option value="pdf">Export .pdf</option>
                  <option value="docx">Export .docx</option>
                  <option value="odt">Export .odt</option>
                  <option value="rtf">Export .rtf</option>
                  <option value="md">Export .md</option>
                  <option value="html">Export .html</option>
                  <option value="txt">Export .txt</option>
                </select>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={batchBusy}
                  onClick={() => void handleBatchExportDiskFiles()}
                >
                  <Download size={13} /> {s.batchExport}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setSelectedDiskPaths([])}
                >
                  {s.clearSelection}
                </button>
              </div>
            )}

            {folderDocs.length === 0 ? (
              <p className="empty-hint">No supported documents in {activeFolderPath || "this folder"}.</p>
            ) : (
              <div className="recent-list">
                {folderDocs.map((f) => {
                  const checked = selectedDiskPaths.includes(f.path);
                  return (
                    <div key={f.path} className={`recent-row ${checked ? "is-selected" : ""}`}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() =>
                          setSelectedDiskPaths((prev) =>
                            prev.includes(f.path)
                              ? prev.filter((p) => p !== f.path)
                              : [...prev, f.path]
                          )
                        }
                        title={s.multiSelect}
                      >
                        {checked ? <CheckSquare size={15} /> : <Square size={15} />}
                      </button>
                      <button
                        type="button"
                        className="recent-open-btn"
                        onClick={() => void onImportFilePath(f.path)}
                      >
                        <FileText size={17} className="recent-icon" />
                        <div className="recent-meta">
                          <div className="recent-title">
                            {f.name}
                            <span className={`doc-ext-badge ${f.ext}`}>{f.ext.toUpperCase()}</span>
                          </div>
                          <div className="recent-path">
                            {formatBytes(f.size_bytes)} · {new Date(f.modified_ms).toLocaleString()}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* DOCUMENT STATISTICS VIEW */}
        {section === "stats" && (
          <div className="stats-dashboard-view">
            <h2>{s.docStats}</h2>
            <div className="stats-kpi-grid">
              <div className="stat-big-card">
                <small>{s.totalDocs}</small>
                <strong>{docStats.totalCount}</strong>
                <span>{docStats.trashedCount} in Trash</span>
              </div>
              <div className="stat-big-card">
                <small>{s.totalWords}</small>
                <strong>{docStats.totalWords.toLocaleString()}</strong>
                <span>Myanmar + English normalized</span>
              </div>
              <div className="stat-big-card">
                <small>{s.readingTime}</small>
                <strong>{docStats.readMinutes} min</strong>
                <span>@ 200 words/min</span>
              </div>
              <div className="stat-big-card">
                <small>Average Length</small>
                <strong>{docStats.avgWords}</strong>
                <span>words per manuscript</span>
              </div>
            </div>

            <div className="stats-split-grid">
              <div className="insight-card">
                <h3>{s.formatBreakdown}</h3>
                <div className="fmt-bars-list">
                  {docStats.byFormat.map(([fmt, cnt]) => {
                    const pct = Math.round((cnt / Math.max(1, docStats.totalCount)) * 100);
                    return (
                      <div key={fmt} className="fmt-bar-row">
                        <span className="fmt-name">.{fmt.toLowerCase()}</span>
                        <div className="fmt-track">
                          <div className="fmt-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="fmt-count">{cnt} ({pct}%)</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="insight-card">
                <h3>Longest Manuscripts</h3>
                <div className="fmt-bars-list">
                  {docStats.longest.map(({ doc, words }) => (
                    <button
                      key={doc.id}
                      type="button"
                      className="longest-doc-row"
                      onClick={() => onOpenRecentDoc(doc.id)}
                    >
                      <span>{doc.title}.{doc.fileFormat || "docx"}</span>
                      <strong>{words.toLocaleString()} words</strong>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STORAGE OVERVIEW VIEW */}
        {section === "storage" && (
          <div className="storage-overview-view">
            <div className="dash-controls">
              <h2>{s.storageOverview}</h2>
              <div className="dash-tools">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={async () => {
                    const n = await pruneOldBackups(5);
                    await refreshStorage();
                    setBatchStatusMsg(`Removed ${n} older backup snapshots; kept latest 5.`);
                  }}
                >
                  <Trash2 size={13} /> {s.cleanupBackups}
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={async () => {
                    const msg = await registerMacosFileAssociations();
                    setAssocStatus(msg);
                  }}
                >
                  <FileCheck2 size={13} /> {s.enableOpenWith}
                </button>
              </div>
            </div>

            {!storageInfo ? (
              <p className="empty-hint">Storage telemetry reads local workspace inside NekoFolio desktop app.</p>
            ) : (
              <div className="storage-card-stack">
                <div className="insight-card">
                  <div className="insight-head">
                    <strong>Workspace Location</strong>
                    <code>{storageInfo.workspace_path}</code>
                  </div>
                  <div className="storage-stacked-bar">
                    {[
                      { label: "Saved Documents", val: storageInfo.documents_bytes, color: "#2563eb" },
                      { label: "Backups", val: storageInfo.backups_bytes, color: "#f59e0b" },
                      { label: "Exports", val: storageInfo.exports_bytes, color: "#10b981" },
                      { label: "Manuscript Cache", val: storageInfo.manuscript_bytes + storageInfo.project_bytes, color: "#8b5cf6" },
                    ].map((seg) => {
                      const pct = Math.max(4, Math.round((seg.val / Math.max(1, totalStorageBytes)) * 100));
                      return (
                        <div
                          key={seg.label}
                          style={{ width: `${pct}%`, background: seg.color }}
                          title={`${seg.label}: ${formatBytes(seg.val)}`}
                        />
                      );
                    })}
                  </div>
                  <div className="storage-legend-grid">
                    <div><span className="dot" style={{ background: "#2563eb" }} /> Documents ({storageInfo.doc_file_count}): <strong>{formatBytes(storageInfo.documents_bytes)}</strong></div>
                    <div><span className="dot" style={{ background: "#f59e0b" }} /> Backups ({storageInfo.backup_count}): <strong>{formatBytes(storageInfo.backups_bytes)}</strong></div>
                    <div><span className="dot" style={{ background: "#10b981" }} /> Exports: <strong>{formatBytes(storageInfo.exports_bytes)}</strong></div>
                    <div><span className="dot" style={{ background: "#8b5cf6" }} /> Project &amp; Drafts: <strong>{formatBytes(storageInfo.project_bytes + storageInfo.manuscript_bytes)}</strong></div>
                    <div><span className="dot" style={{ background: "#06b6d4" }} /> Offline Dictionaries (5): <strong>{formatBytes(storageInfo.dicts_bytes)}</strong></div>
                    <div><span className="dot" style={{ background: "#64748b" }} /> Bundled Wordcraft/AI: <strong>{formatBytes(storageInfo.binaries_bytes)}</strong></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PROJECT DOCUMENTS LIST / MULTI-SELECT / BATCH ACTIONS */}
        {section !== "templates" &&
          section !== "folders" &&
          section !== "stats" &&
          section !== "storage" && (
            <div className="recent-section">
              <div className="dash-controls">
                <h2>
                  {section === "home" || section === "recent"
                    ? s.recentDocs
                    : section === "pinned"
                    ? s.pinnedDocs
                    : section === "favorites"
                    ? s.favorites
                    : section === "shared"
                    ? s.sharedWithMe
                    : section === "trash"
                    ? s.trash
                    : s.myDocs}
                </h2>

                <div className="dash-tools">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() =>
                      setSelectedDocIds((prev) =>
                        prev.length === filteredDocs.length
                          ? []
                          : filteredDocs.map((d) => d.id)
                      )
                    }
                  >
                    <CheckSquare size={13} />{" "}
                    {selectedDocIds.length === filteredDocs.length && filteredDocs.length > 0
                      ? s.clearSelection
                      : s.selectAll}
                  </button>

                  <div className="search-box" style={{ width: 190 }}>
                    <Search size={13} className="search-icon" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search documents…"
                    />
                  </div>

                  <select
                    className="ribbon-select"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as "updated" | "title" | "words")
                    }
                  >
                    <option value="updated">Sort: Last Updated</option>
                    <option value="title">Sort: Title A–Z</option>
                    <option value="words">Sort: Word Count</option>
                  </select>

                  <select
                    className="ribbon-select"
                    value={filterCat}
                    onChange={(e) =>
                      setFilterCat(e.target.value as "all" | DocCategory)
                    }
                  >
                    <option value="all">Filter: All</option>
                    <option value="chapter">Chapters</option>
                    <option value="scene">Scenes</option>
                    <option value="character">Characters</option>
                    <option value="note">Notes</option>
                  </select>

                  <div className="segmented">
                    <button
                      type="button"
                      className={viewMode === "list" ? "active" : ""}
                      onClick={() => setViewMode("list")}
                      title="List View"
                    >
                      <List size={13} />
                    </button>
                    <button
                      type="button"
                      className={viewMode === "grid" ? "active" : ""}
                      onClick={() => setViewMode("grid")}
                      title="Grid View"
                    >
                      <LayoutGrid size={13} />
                    </button>
                  </div>

                  {section === "trash" && filteredDocs.length > 0 && (
                    <button
                      type="button"
                      className="reject-btn"
                      onClick={onEmptyTrash}
                    >
                      Empty Trash
                    </button>
                  )}
                </div>
              </div>

              {selectedDocIds.length > 0 && (
                <div className="multi-action-bar">
                  <strong>{selectedDocIds.length} selected</strong>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setShowBatchRename(true)}
                  >
                    <FileEdit size={13} /> {s.batchRename}
                  </button>
                  <select
                    className="ribbon-select"
                    value={batchExportFmt}
                    onChange={(e) => setBatchExportFmt(e.target.value)}
                  >
                    <option value="pdf">Export .pdf</option>
                    <option value="docx">Export .docx</option>
                    <option value="odt">Export .odt</option>
                    <option value="rtf">Export .rtf</option>
                    <option value="txt">Export .txt</option>
                    <option value="md">Export .md</option>
                    <option value="html">Export .html</option>
                    <option value="dotx">Export .dotx</option>
                    <option value="ott">Export .ott</option>
                  </select>
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={batchBusy}
                    onClick={() => void handleBatchExportSelectedDocs()}
                  >
                    <Download size={13} /> {s.batchExport}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      selectedDocIds.forEach((id) => onDuplicateDoc(id));
                      setSelectedDocIds([]);
                    }}
                  >
                    <Copy size={13} /> {s.duplicate}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      selectedDocIds.forEach((id) => onUpdateDocFlags(id, { pinned: true }));
                      setSelectedDocIds([]);
                    }}
                  >
                    <Pin size={13} /> {s.pin}
                  </button>
                  <button
                    type="button"
                    className="reject-btn"
                    onClick={() => {
                      selectedDocIds.forEach((id) => onUpdateDocFlags(id, { trashed: true }));
                      setSelectedDocIds([]);
                    }}
                  >
                    <Trash2 size={13} /> {s.moveToTrash}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setSelectedDocIds([])}
                  >
                    {s.clearSelection}
                  </button>
                </div>
              )}

              {filteredDocs.length === 0 ? (
                <p className="empty-hint">No documents found in this view.</p>
              ) : (
                <div className={viewMode === "grid" ? "doc-grid" : "recent-list"}>
                  {filteredDocs.map((doc) => {
                    const fmt = doc.fileFormat || "docx";
                    const checked = selectedDocIds.includes(doc.id);
                    const cleanTitle =
                      (doc.title || "Untitled")
                        .replace(/\.(docx|odt|rtf|txt|md|html|dotx|ott)$/i, "")
                        .trim() || "Untitled";
                    return (
                      <div
                        key={doc.id}
                        className={`${
                          viewMode === "grid" ? "doc-grid-card" : "recent-row"
                        } ${checked ? "is-selected" : ""}`}
                      >
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleDocSelection(doc.id);
                          }}
                          title="Multi-Select"
                        >
                          {checked ? <CheckSquare size={15} /> : <Square size={15} />}
                        </button>

                        <button
                          type="button"
                          className="recent-open-btn"
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey) {
                              toggleDocSelection(doc.id);
                            } else {
                              onOpenRecentDoc(doc.id);
                            }
                          }}
                        >
                          <FileText size={18} className="recent-icon" />
                          <div className="recent-meta">
                            <div className="recent-title">
                              {cleanTitle}.{fmt}
                              <span className={`doc-ext-badge ${fmt}`}>
                                {fmt.toUpperCase()}
                              </span>
                            </div>
                            <div className="recent-path">
                              {countWords(doc.markdown)} words ·{" "}
                              {new Date(doc.updatedAt).toLocaleString()}
                            </div>
                          </div>
                        </button>

                        <div className="doc-row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={async () => {
                              try {
                                await saveFormattedDocumentFile(doc, fmt as DocFileFormat, {
                                  customName: cleanTitle,
                                });
                                emitCuteToast(
                                  "success",
                                  `Saved "${cleanTitle}.${fmt}" to Local Device ✓`
                                );
                              } catch (err) {
                                emitCuteToast(
                                  "error",
                                  err instanceof Error ? err.message : "Local save failed"
                                );
                              }
                            }}
                            title={`Save "${cleanTitle}.${fmt}" directly to your local device`}
                          >
                            <Download size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => onDuplicateDoc(doc.id)}
                            title={s.duplicate}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            type="button"
                            className={`icon-btn ${doc.pinned ? "pin-active" : ""}`}
                            onClick={() =>
                              onUpdateDocFlags(doc.id, { pinned: !doc.pinned })
                            }
                            title={doc.pinned ? "Unpin" : s.pin}
                          >
                            <Pin size={13} />
                          </button>
                          <button
                            type="button"
                            className={`icon-btn ${doc.favorite ? "fav-active" : ""}`}
                            onClick={() =>
                              onUpdateDocFlags(doc.id, { favorite: !doc.favorite })
                            }
                            title={doc.favorite ? "Remove Favorite" : "Favorite"}
                          >
                            <Star size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() =>
                              onUpdateDocFlags(doc.id, { trashed: !doc.trashed })
                            }
                            title={doc.trashed ? "Restore" : s.moveToTrash}
                          >
                            {doc.trashed ? <RotateCcw size={13} /> : <Trash2 size={13} />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
      </main>

      {previewModalTpl && (
        <div
          className="modal-backdrop"
          onClick={() => setPreviewModalTpl(null)}
        >
          <div
            className="modal-card tpl-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Template Preview</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setPreviewModalTpl(null)}
              >
                <X size={16} />
              </button>
            </div>
            <TemplateLivePreview
              tpl={previewModalTpl}
              uiLanguage={uiLanguage}
              customTitle={customTitle}
              onChangeCustomTitle={setCustomTitle}
              onCreate={(t) => {
                setPreviewModalTpl(null);
                onCreateFromTemplate(t);
              }}
              compact
            />
          </div>
        </div>
      )}

      {showNewDocModal && (
        <NewDocumentModal
          uiLanguage={uiLanguage}
          projectDocs={project.docs}
          onCreateBlankFormat={onCreateBlankFormat}
          onOpenTemplateGallery={() => setSection("templates")}
          onCreateFromExisting={onOpenLocalDocument}
          onDuplicateDoc={onDuplicateDoc}
          onImportDocument={onOpenLocalDocument}
          onCreateFromClipboard={onCreateFromClipboard}
          onCreateFromUrl={onCreateFromUrl}
          onClose={() => setShowNewDocModal(false)}
        />
      )}

      {showBatchRename && (
        <BatchRenameModal
          items={selectedDocIds
            .map((id) => project.docs.find((d) => d.id === id))
            .filter((d): d is ManuscriptDoc => Boolean(d))
            .map<RenameTargetItem>((d) => ({
              id: d.id,
              currentName: d.title,
              ext: d.fileFormat || "docx",
            }))}
          onConfirm={(renamed) => {
            onBatchRenameProjectDocs(
              renamed.map((r) => ({ id: r.id, nextTitle: r.nextStem }))
            );
            setSelectedDocIds([]);
            setBatchStatusMsg(`Renamed ${renamed.length} document(s).`);
          }}
          onClose={() => setShowBatchRename(false)}
        />
      )}

      {showDiskRename && (
        <BatchRenameModal
          items={selectedDiskPaths
            .map((p) => folderDocs.find((f) => f.path === p))
            .filter((f): f is DiskDocEntry => Boolean(f))
            .map<RenameTargetItem>((f) => ({
              id: f.path,
              currentName: f.name,
              ext: f.ext,
              isDiskPath: true,
            }))}
          onConfirm={async (_renamed, ops: BatchRenameOps) => {
            const res = await batchRenameDiskFiles(selectedDiskPaths, ops);
            const ok = res.filter((r) => r.ok).length;
            setBatchStatusMsg(`Renamed ${ok}/${res.length} disk file(s).`);
            setSelectedDiskPaths([]);
            await refreshFolderListing(activeFolderPath);
          }}
          onClose={() => setShowDiskRename(false)}
        />
      )}

      {showTutorial && (
        <WelcomeTutorialModal
          uiLanguage={uiLanguage}
          onChangeUiLanguage={onChangeUiLanguage}
          onClose={() => setShowTutorial(false)}
        />
      )}
    </div>
    </div>
  );
});
