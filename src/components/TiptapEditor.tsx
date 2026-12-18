import { lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import TableRow from "@tiptap/extension-table-row";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Color from "@tiptap/extension-color";
import Subscript from "@tiptap/extension-subscript";
import Link from "@tiptap/extension-link";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Highlighter,
  MessageSquarePlus,
  Sparkles,
  Scissors,
  Copy,
  ClipboardPaste,
  X,
  CheckCircle2,
  Trash2,
  FileText,
  Globe,
  BookOpen,
  Maximize2,
  Minimize2,
  HelpCircle,
  ZoomIn,
  ZoomOut,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Columns2,
  Scan,
  Languages,
  BookA,
  Link2,
  Paintbrush,
  Volume2,
  Search,
  Crop,
  RotateCw,
  Image as ImageIcon,
  Wand2,
  SeparatorHorizontal,
  Eye,
  SpellCheck,
  SlidersHorizontal,
  Repeat2,
  Monitor,
  Tablet,
  Smartphone,
  ListTree,
} from "lucide-react";
import { NodeSelection } from "@tiptap/pm/state";
import { htmlToMarkdown, markdownToHtml } from "../services/markdown";
import { formatPageNumberLabel, getPaperMetric, paginateRichHtml } from "../services/pagination";
import {
  computePageGeometry,
  resolveActivePageAtPos,
  type ComputedPageBreak,
  type LivePageSummary,
  type MeasurableBlock,
} from "../services/livePagination";
import {
  countWordsFromPmJson,
  type PmJsonNode,
} from "../editor-core/documentModel";
import {
  ColumnBreakNode,
  DocStyleAttributes,
  ExtendedImage,
  ExtendedTable,
  ExtendedTableCell,
  ExtendedTableHeader,
  ExtendedTextStyle,
  FindHighlightExtension,
  InlineCitationMark,
  InlineGrammarExtension,
  inlineGrammarKey,
  LivePaginationExtension,
  livePaginationKey,
  NoteSuperscript,
  ReadingFocusExtension,
  SectionBreakNode,
  StyleHighlightExtension,
  styleHighlightKey,
  TrackChangesExtension,
  TrackDeleteMark,
  TrackInsertMark,
  trackChangesPluginKey,
  collectTrackedChanges,
  applyTrackedChangeDecision,
  applyAllTrackedChangesDecision,
  type TrackedChangeEntry,
} from "../editor-core/extensions";
import { ReviewingPanel } from "./ReviewingPanel";
import {
  applyDocumentVirtualization,
  IncrementalPaginationEngine,
  type DocBlockSnapshot,
  type PaginationTelemetry,
} from "../pagination/incrementalPaginator";
import { lintEditorBlocksOffMainThread } from "../proofing/proofingClient";
import {
  formatSimpleBibliographyLine,
  linkInlineCitationsInHtml,
  looksLikeReferenceList,
  matchInlineCitationItem,
  mergeCitationsUnique,
  parseParentheticalCitationEntries,
  parseReferenceListToCSL,
} from "../services/referenceParser";
import { speakTextNative, stopSpeakingNative, lookupDictionary, lookupSynonyms, getDictionaryStatus } from "../services/bridge";
import { buildStylesheetCss, DEFAULT_DOCUMENT_STYLES, ensureValidStyleList } from "../services/stylesEngine";
import { buildAllTableStylesCss, TABLE_STYLE_PRESETS } from "../services/tableStyles";
import type { InlineLintMatch, TextBlockSlice } from "../services/inlineEnglishGrammar";
import { SymbolIconStudio, type SymbolStudioTab } from "./SymbolIconStudio";
import type { ActiveTableFlags, TableInsertRequest } from "./TableStudioPopovers";
import { ReadingComfortPopover } from "./ReadingComfortPopover";
import { TocStudioModal, type TocHeadingEntry } from "./TocStudioModal";
import { DictionaryCardItem } from "./DictionaryCardView";
import { CuteEmptyState, CuteWritingBuddy, emitCuteToast } from "./CuteFeedback";
import { FindReplaceStudio } from "./FindReplaceStudio";
import {
  applyAutoFormatString,
  computeTextPrediction,
  convertTextToTableHtml,
  evaluateTableFormula,
  extractActiveTableWithBounds,
  findParentTablePos,
  sortActiveTableByColumn,
} from "../services/bookAndTableUtils";
import { WordRibbon, type WordRibbonTab } from "./WordRibbon";
import { FancyConvertStudio, LIVE_TYPING_MODE_META, type EditorLiveTypingMode } from "./FancyConvertStudio";
import {
  FANCY_FONT_OPTIONS,
  normalizeFancyToPlain,
  quickFixZawgyiToUnicode,
  stylizeFancyText,
  type FancyFontId,
} from "../services/nekoKeyboardModes";
import { applyVelthuisConversion } from "../services/paliUniversalEngine";
import { getSharedMyanglishEngine } from "../services/myanglishPhoneticEngine";
import { composeKeystroke, type CompositionState } from "../services/unicodeCompositionEngine";

const FLOW_EN_PHYSICAL_MAP: Record<string, string> = {
  q: "l", w: "d", e: "c", r: "u", t: "m", y: "f", u: "p", i: "g", o: "w", p: "y",
  a: "e", s: "a", d: "i", f: "s", g: "h", h: "r", j: "n", k: "o", l: "t",
  z: "b", x: "v", c: "k", v: "x", b: "j", n: "q", m: "z",
};
const FLOW_MY_PHYSICAL_MAP: Record<string, string> = {
  q: "အ", Q: "ဧ", w: "လ", W: "ဠ", e: "ည", E: "ဉ", r: "ခ", R: "ဃ", t: "ယ", T: "ျ",
  y: "ဖ", Y: "ဗ", u: "ထ", U: "ဌ", i: "ဆ", I: "ဈ", o: "ဘ", O: "ဨ", p: "ဝ", P: "ွ",
  a: "က", A: "္က", s: "င", S: "င်္", d: "သ", D: "ဿ", f: "ပ", F: "္ပ", g: "စ", G: "္စ",
  h: "ရ", H: "ြ", j: "န", J: "ဏ", k: "မ", K: "ှ", l: "တ", L: "ဋ",
  z: "ဒ", Z: "ဓ", x: "ဟ", X: "ှ", c: "ဂ", C: "ဃ", v: "ဗ", V: "ဘ", b: "ဇ", B: "ဈ", n: "ဉ", N: "ဋ", m: "ဏ", M: "ဿ",
  ";": "ေ", ":": "ဲ", "'": "ာ", "\"": "ါ", "[": "ိ", "{": "ီ", "]": "ု", "}": "ူ",
  "\\": "်", "|": "္", "/": "း", "?": "ံ", ",": "ျ", "<": "၊", ".": "ြ", ">": "။", "-": "ွ", "_": "့", "=": "ှ", "+": "၌",
};
import { CoverGalleryModal } from "./CoverGalleryModal";
import { OptionalPanelBoundary } from "./OptionalPanelBoundary";
const EquationModal = lazy(() =>
  import("./EquationModal").then((m) => ({ default: m.EquationModal }))
);
import { CompareModal } from "./CompareModal";
import { StyleEditorModal } from "./StyleEditorModal";
import { PaperSetupModal } from "./PaperSetupModal";
import { BatchConvertModal } from "./BatchConvertModal";
import { RichObjectsModal, type RichObjectTab } from "./RichObjectsModal";
import {
  LineSpacingStudioModal,
  MarginStudioModal,
  StyleQuickActionModal,
  WatermarkStudioModal,
} from "./LayoutStudiosModals";
import {
  FootnoteEndnoteStudioModal,
  HeaderFooterStudioModal,
} from "./NotesAndHfModals";
import { DeskCompanionCat } from "./CuteLiveCats";
import {
  formatNoteMarker,
  parseDocumentNotes,
  resolveHeaderFooterTemplate,
  type NoteKind,
  type NoteNumberStyle,
} from "../services/notesEngine";
import { RedWhiteStarFlagSvg, SECRET_FLAG_PIN_KEY } from "./SecretStarFlag";
import {
  ClipboardHistoryModal,
  CrossRefModal,
  DrawCanvasModal,
  FindReplaceFormattingModal,
  FootnoteBookModal,
  GoToModal,
  HelpModal,
  MailMergeModal,
  OnlineMediaModal,
  PluginsModal,
  TextToTableModal,
} from "./WordStudioModals";
import type { InspectorAction } from "./FormatInspector";
import type {
  ClipboardHistoryItem,
  CslCitationItem,
  DictEntryResult,
  DictPackInfo,
  DocComment,
  DocumentStyleDef,
  InspectorContextKind,
  ManuscriptDoc,
  PageLayoutConfig,
  ReviewMarkupMode,
  SelectedObjectContext,
  StudioSettings,
  SystemToolsStatus,
  TableStylePreset,
} from "../types/studio";

interface TiptapEditorProps {
  docId: string;
  docTitle: string;
  authorName: string;
  markdown: string;
  richHtml?: string;
  pmJson?: Record<string, unknown>;
  allDocs: ManuscriptDoc[];
  citations?: CslCitationItem[];
  comments: DocComment[];
  saving: boolean;
  zenMode: boolean;
  settings: StudioSettings;
  fonts: string[];
  layout: PageLayoutConfig;
  docStyles?: DocumentStyleDef[];
  tools?: SystemToolsStatus;
  clipboardHistory?: ClipboardHistoryItem[];
  onRecordClipboard?: (text: string) => void;
  onClearClipboardHistory?: () => void;
  onUpdateDocStyles?: (styles: DocumentStyleDef[]) => void;
  onUpdateCitations?: (items: CslCitationItem[]) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onChangeSettings: (patch: Partial<StudioSettings>) => void;
  onChangeMarkdown: (md: string) => void;
  onChangeContent?: (richHtml: string, md: string) => void;
  onChangePmJson?: (pmJson: Record<string, unknown>, wordCount: number) => void;
  onPaginationTelemetry?: (telemetry: PaginationTelemetry) => void;
  onChangeComments: (comments: DocComment[]) => void;
  onToggleSidebar: () => void;
  onToggleZen: () => void;
  onOpenSettings: () => void;
  onOpenPanel: (tab: "ai" | "paraphrase" | "grammar" | "dictionary" | "citations" | "collab" | "tools" | "research") => void;
  onSelectionContextChange?: (ctx: SelectedObjectContext) => void;
  onNewFile?: () => void;
  onOpenFile?: () => void;
  onSaveFile?: () => void;
  onSaveFileAsDocx?: () => void;
  onOpenExport?: () => void;
  onOpenStartScreen?: () => void;
  onOpenInspector?: () => void;
  onOpenShortcuts?: () => void;
  onOpenAbout?: () => void;
  isFullDisplay?: boolean;
  onToggleFullDisplay?: () => void;
  onOpenDeviceGuide?: () => void;
  onOpenDoubleDocx?: () => void;
  onOpenResearchBrowser?: () => void;
}

export function TiptapEditor({
  docId,
  docTitle,
  authorName,
  markdown,
  richHtml,
  pmJson,
  allDocs,
  citations = [],
  comments,
  saving,
  zenMode,
  settings,
  fonts,
  layout,
  docStyles,
  tools,
  clipboardHistory = [],
  onRecordClipboard,
  onClearClipboardHistory,
  onUpdateDocStyles,
  onUpdateCitations,
  onChangeLayout,
  onChangeSettings,
  onChangeMarkdown,
  onChangeContent,
  onChangePmJson,
  onPaginationTelemetry,
  onChangeComments,
  onToggleSidebar,
  onToggleZen,
  onOpenSettings,
  onOpenPanel,
  onSelectionContextChange,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onSaveFileAsDocx,
  onOpenExport,
  onOpenStartScreen,
  onOpenInspector,
  onOpenShortcuts,
  onOpenAbout,
  isFullDisplay = false,
  onToggleFullDisplay,
  onOpenDeviceGuide,
  onOpenDoubleDocx,
  onOpenResearchBrowser,
}: TiptapEditorProps) {
  const activeStyles = useMemo(() => ensureValidStyleList(docStyles), [docStyles]);
  const activeStylesRef = useRef(activeStyles);
  activeStylesRef.current = activeStyles;
  const [styleModal, setStyleModal] = useState<{
    mode: "create" | "modify";
    initialStyle?: DocumentStyleDef;
  } | null>(null);
  const [showFormattingMarks, setShowFormattingMarks] = useState(false);
  const [readOnlyMode, setReadOnlyMode] = useState(false);
  const [drawModalTool, setDrawModalTool] = useState<
    "pen" | "highlighter" | "eraser" | "ink2shape" | null
  >(null);
  const [showMailMerge, setShowMailMerge] = useState(false);
  const [showGoTo, setShowGoTo] = useState(false);
  const [showCrossRef, setShowCrossRef] = useState(false);
  const [onlineMediaTab, setOnlineMediaTab] = useState<"icons" | "online-pic" | null>(
    null
  );
  const [showPluginsModal, setShowPluginsModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showClipboardHistory, setShowClipboardHistory] = useState(false);
  const [showFindReplaceFmt, setShowFindReplaceFmt] = useState(false);
  const [showTextToTable, setShowTextToTable] = useState(false);
  const [showFootnoteBook, setShowFootnoteBook] = useState(false);
  const [showPaperSetup, setShowPaperSetup] = useState(false);
  const [showBatchConvert, setShowBatchConvert] = useState(false);
  const [fancyStudioTab, setFancyStudioTab] = useState<"live" | "convert" | "extras" | null>(null);
  const [liveTypingMode, setLiveTypingMode] = useState<EditorLiveTypingMode>("off");
  const [liveFancyStyle, setLiveFancyStyle] = useState<FancyFontId>("bold_serif");
  const liveTypingModeRef = useRef<EditorLiveTypingMode>("off");
  liveTypingModeRef.current = liveTypingMode;
  const liveFancyStyleRef = useRef<FancyFontId>("bold_serif");
  liveFancyStyleRef.current = liveFancyStyle;
  const flowCompStateRef = useRef<CompositionState>({ preBase: "" });
  const [richObjectTab, setRichObjectTab] = useState<RichObjectTab | null>(null);
  const [symbolStudioTab, setSymbolStudioTab] = useState<SymbolStudioTab | null>(null);
  const [showReadingComfort, setShowReadingComfort] = useState(false);
  const [showTocStudio, setShowTocStudio] = useState(false);
  const [showLineSpacingStudio, setShowLineSpacingStudio] = useState(false);
  const [showMarginStudio, setShowMarginStudio] = useState(false);
  const [showWatermarkStudio, setShowWatermarkStudio] = useState(false);
  const [noteStudioKind, setNoteStudioKind] = useState<NoteKind | null>(null);
  const [showHfStudio, setShowHfStudio] = useState(false);
  const [notePreviewPop, setNotePreviewPop] = useState<{
    x: number;
    y: number;
    kind: NoteKind;
    id: string;
    marker: string;
    text: string;
  } | null>(null);
  const shortcutHandlersRef = useRef<{
    insertLink?: () => void;
    addComment?: () => void;
    defineWord?: () => void;
    indent?: (d: 1 | -1) => void;
  }>({});
  const [quickStyleDef, setQuickStyleDef] = useState<DocumentStyleDef | null>(null);
  const [webSurface, setWebSurface] = useState<"white" | "paper" | "dark">("white");
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const [inlineLints, setInlineLints] = useState<InlineLintMatch[]>([]);
  const inlineLintsRef = useRef<InlineLintMatch[]>([]);
  inlineLintsRef.current = inlineLints;
  const [ignoredLintKeys, setIgnoredLintKeys] = useState<string[]>([]);
  const [activeLintPopover, setActiveLintPopover] = useState<{
    x: number;
    y: number;
    lint: InlineLintMatch;
  } | null>(null);
  const [readingRulerY, setReadingRulerY] = useState<number>(220);
  const tableStylesCss = useMemo(() => buildAllTableStylesCss(), []);
  const onChangeLayoutRef = useRef(onChangeLayout);
  onChangeLayoutRef.current = onChangeLayout;
  const [activeCitePopover, setActiveCitePopover] = useState<{
    x: number;
    y: number;
    raw: string;
    matched: CslCitationItem[];
    missing: { authorKey: string; year: string }[];
  } | null>(null);
  const [textPrediction, setTextPrediction] = useState<string | null>(null);
  const [selectedStyleState, setSelectedStyleState] = useState<{
    styleId: string;
    styleName: string;
    ranges: { from: number; to: number }[];
    activeIdx: number;
  } | null>(null);
  const [dblClickPopup, setDblClickPopup] = useState<
    | { kind: "image"; x: number; y: number; imgPos: number; alt: string; src: string; rotate: number }
    | { kind: "headerFooter"; x: number; y: number; zone: "header" | "footer" }
    | { kind: "table"; x: number; y: number }
    | { kind: "link"; x: number; y: number; href: string }
    | { kind: "margin"; x: number; y: number }
    | null
  >(null);
  const [dblLinkDraft, setDblLinkDraft] = useState("");
  const [dictPacks, setDictPacks] = useState<DictPackInfo[]>([]);
  const styleCss = useMemo(
    () => buildStylesheetCss(activeStyles, settings.docBackground === "dark"),
    [activeStyles, settings.docBackground]
  );
  const onSelCtxRef = useRef(onSelectionContextChange);
  onSelCtxRef.current = onSelectionContextChange;
  const lastEmittedMdRef = useRef(markdown);
  const syncTimerRef = useRef<number | null>(null);
  const rafTickRef = useRef<number | null>(null);
  const onChangeMarkdownRef = useRef(onChangeMarkdown);
  onChangeMarkdownRef.current = onChangeMarkdown;
  const onChangeContentRef = useRef(onChangeContent);
  onChangeContentRef.current = onChangeContent;
  const onChangePmJsonRef = useRef(onChangePmJson);
  onChangePmJsonRef.current = onChangePmJson;
  const onPaginationTelemetryRef = useRef(onPaginationTelemetry);
  onPaginationTelemetryRef.current = onPaginationTelemetry;
  const paginatorRef = useRef<IncrementalPaginationEngine | null>(null);
  if (!paginatorRef.current) paginatorRef.current = new IncrementalPaginationEngine();
  const [docEditTick, setDocEditTick] = useState(0);
  const richHtmlRef = useRef(richHtml);
  richHtmlRef.current = richHtml;
  const autoCorrectRef = useRef(settings.autoCorrect);
  autoCorrectRef.current = settings.autoCorrect;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const lastDocId = useRef(docId);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImagePosRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const livePagesRef = useRef<LivePageSummary[]>([]);
  const liveBreaksRef = useRef<ComputedPageBreak[]>([]);
  const lastPageSigRef = useRef("");
  const lastPagesEmitSigRef = useRef("");
  const lastToolbarSigRef = useRef("");
  const lastSelCtxSigRef = useRef("");
  const lastBlockCountRef = useRef(0);
  const paginationRafRef = useRef<number | null>(null);
  const paginationTimerRef = useRef<number | null>(null);
  const pendingJumpPageRef = useRef<number | null>(null);
  const prevActivePageRef = useRef(1);
  const badgeTimerRef = useRef<number | null>(null);
  const secretTapRef = useRef(0);
  const secretTapTimerRef = useRef<number | null>(null);
  const [livePageCount, setLivePageCount] = useState(1);
  const [activePageNum, setActivePageNum] = useState(1);
  const [activeSectionIndex, setActiveSectionIndex] = useState(1);
  const [floatingPageBadge, setFloatingPageBadge] = useState<string | null>(null);
  const [secretFlagPinned, setSecretFlagPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SECRET_FLAG_PIN_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPinChanged = (e: Event) => {
      setSecretFlagPinned(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener("inkwell:secret-flag-pin-changed", onPinChanged);
    return () => window.removeEventListener("inkwell:secret-flag-pin-changed", onPinChanged);
  }, []);

  const [ribbonTab, setRibbonTab] = useState<WordRibbonTab>("home");
  const [showRibbon, setShowRibbon] = useState(true);
  const [, setSelectionTick] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [myanmarStats, setMyanmarStats] = useState<{
    myanmarWords: number;
    myanmarSyllables: number;
  }>({ myanmarWords: 0, myanmarSyllables: 0 });
  const [showComments, setShowComments] = useState(false);
  const [trackChangesOn, setTrackChangesOn] = useState(false);
  const [reviewMarkupMode, setReviewMarkupMode] = useState<ReviewMarkupMode>("all");
  const [showReviewPane, setShowReviewPane] = useState(false);
  const [trackedChanges, setTrackedChanges] = useState<TrackedChangeEntry[]>([]);
  const [showWordCountModal, setShowWordCountModal] = useState(false);
  const [showCoverGallery, setShowCoverGallery] = useState(false);
  const [showEquationModal, setShowEquationModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [accessibilityReport, setAccessibilityReport] = useState<string[] | null>(
    null
  );
  const [lookupDialog, setLookupDialog] = useState<{
    title: string;
    body?: string;
    kind?: "dict" | "synonyms" | "info";
    query?: string;
    packFilter?: string;
    myanmarPos?: string | null;
    entries?: DictEntryResult[];
    synonyms?: string[];
    loading?: boolean;
  } | null>(null);
  const [webViewport, setWebViewport] = useState<
    "fluid" | "desktop" | "article" | "tablet" | "mobile"
  >("article");
  const [showWebToc, setShowWebToc] = useState(true);
  const [readTheme, setReadTheme] = useState<
    "paper" | "sepia" | "sage" | "blossom" | "night"
  >("paper");
  const [readSpread, setReadSpread] = useState<"single" | "book">("single");
  const [readSpreadIndex, setReadSpreadIndex] = useState(0);
  const [readFontDelta, setReadFontDelta] = useState(0);
  const [readProgressPct, setReadProgressPct] = useState(0);
  const [imgPropsDialog, setImgPropsDialog] = useState<{
    src: string;
    alt: string;
    style: string;
    width: number;
    height: number;
  } | null>(null);

  const [formatPainterActive, setFormatPainterActive] = useState(false);
  const copiedFormatRef = useRef<{
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    color?: string;
  } | null>(null);

  const [showFind, setShowFind] = useState(false);
  const [findReplaceExpanded, setFindReplaceExpanded] = useState(false);
  const [findSeedQuery, setFindSeedQuery] = useState("");

  const [miniBarPos, setMiniBarPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const [ctxMenu, setCtxMenu] = useState<{
    x: number;
    y: number;
    kind: "text" | "image";
    centered?: boolean;
    imgPos?: number;
    imgEl?: HTMLImageElement;
  } | null>(null);
  const ctxMenuOpenRef = useRef(false);
  ctxMenuOpenRef.current = Boolean(ctxMenu || dblClickPopup);
  const ctxMenuRef = useRef<HTMLDivElement | null>(null);
  const imgLongPressTimerRef = useRef<number | null>(null);
  const imgTouchOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [ctxMenuPos, setCtxMenuPos] = useState<{ top: number; left: number }>({
    top: 12,
    left: 12,
  });

  const isTouchUiActive = () =>
    typeof document !== "undefined" &&
    (document.documentElement.dataset.touch === "on" ||
      document.documentElement.dataset.screen === "tablet" ||
      document.documentElement.dataset.screen === "phone" ||
      Boolean(window.matchMedia?.("(pointer: coarse)").matches));

  useLayoutEffect(() => {
    if (!ctxMenu) return;
    const el = ctxMenuRef.current;
    const vv = window.visualViewport;
    const vw = vv?.width || window.innerWidth;
    const vh = vv?.height || window.innerHeight;
    const vTop = vv?.offsetTop || 0;
    const w = el?.offsetWidth || (ctxMenu.kind === "text" ? Math.min(410, vw - 24) : 240);
    const h = el?.offsetHeight || (ctxMenu.kind === "text" ? 370 : 340);
    const pad = 12;

    if (ctxMenu.centered) {
      const top = Math.max(vTop + pad, vTop + Math.round((vh - h) / 2) - 18);
      const left = Math.max(pad, Math.round((vw - w) / 2));
      setCtxMenuPos({
        top: Math.min(top, Math.max(vTop + pad, vTop + vh - h - pad)),
        left: Math.min(left, Math.max(pad, vw - w - pad)),
      });
      return;
    }

    let top = ctxMenu.y;
    let left = ctxMenu.x;
    if (top + h > vTop + vh - pad) {
      top = Math.max(vTop + pad, Math.min(ctxMenu.y - h, vTop + vh - h - pad));
    }
    if (left + w > vw - pad) {
      left = Math.max(pad, vw - w - pad);
    }
    setCtxMenuPos({ top: Math.max(vTop + pad, top), left: Math.max(pad, left) });
  }, [ctxMenu]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        history: { depth: 200, newGroupDelay: 300 },
      }),
      DocStyleAttributes,
      ExtendedTextStyle,
      Color,
      Underline,
      Subscript,
      NoteSuperscript,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({ openOnClick: false }),
      ExtendedImage.configure({ inline: false, allowBase64: true }),
      Placeholder.configure({
        placeholder:
          settings.uiLanguage === "my" || settings.uiLanguage === "bilingual"
            ? "စာရေးခြင်းကို ဤနေရာတွင် စတင်ပါ… (Start writing your document)"
            : "Start writing your document…",
      }),
      CharacterCount,
      ExtendedTable.configure({ resizable: true }),
      TableRow,
      ExtendedTableHeader,
      ExtendedTableCell,
      InlineCitationMark,
      SectionBreakNode,
      ColumnBreakNode,
      TrackInsertMark,
      TrackDeleteMark,
      TrackChangesExtension,
      LivePaginationExtension,
      FindHighlightExtension,
      StyleHighlightExtension,
      ReadingFocusExtension,
      InlineGrammarExtension,
    ],
    editorProps: {
      attributes: {
        spellcheck: "false",
      },
      handleTextInput: (view, from, to, text) => {
        const mode = liveTypingModeRef.current;
        if (mode === "off" || !text) return false;
        if (mode === "fancy" && liveFancyStyleRef.current !== "normal" && /[A-Za-z0-9]/.test(text)) {
          const styled = stylizeFancyText(text, liveFancyStyleRef.current);
          if (styled !== text) {
            view.dispatch(view.state.tr.insertText(styled, from, to));
            return true;
          }
          return false;
        }
        if (mode === "roman-pali" && text.length === 1) {
          const prevChar = from > 1 ? view.state.doc.textBetween(Math.max(1, from - 1), from, "") : "";
          const converted = applyVelthuisConversion(prevChar + text);
          if (converted !== prevChar + text) {
            view.dispatch(view.state.tr.insertText(converted, Math.max(0, from - prevChar.length), to));
            return true;
          }
          return false;
        }
        if (mode === "flow-en" && /^[A-Za-z]+$/.test(text)) {
          let out = "";
          for (const ch of text) {
            const mapped = FLOW_EN_PHYSICAL_MAP[ch.toLowerCase()];
            out += mapped ? (ch === ch.toUpperCase() ? mapped.toUpperCase() : mapped) : ch;
          }
          if (out !== text) {
            view.dispatch(view.state.tr.insertText(out, from, to));
            return true;
          }
          return false;
        }
        if (mode === "flow-my" && text.length === 1) {
          const mapped = FLOW_MY_PHYSICAL_MAP[text];
          if (mapped) {
            const liveBefore = from > 1 ? view.state.doc.textBetween(Math.max(1, from - 18), from, "\n") : "";
            const res = composeKeystroke(mapped, "myanmar3", "hybrid", flowCompStateRef.current, liveBefore);
            flowCompStateRef.current = res.nextState;
            const repFrom = Math.max(0, from - res.replacePrevChars);
            view.dispatch(view.state.tr.insertText(res.emit, repFrom, to));
            return true;
          }
          return false;
        }
        if (mode === "myanglish" && /^[\s.,!?;:\n]$/.test(text)) {
          const slice = from > 1 ? view.state.doc.textBetween(Math.max(1, from - 36), from, "\n") : "";
          const m = /([A-Za-z'-]{2,})$/.exec(slice);
          if (m) {
            const tok = m[1];
            const comp = getSharedMyanglishEngine().compose(tok, { mode: "myanglish", limit: 1 });
            const best = comp.candidates[0]?.text;
            if (best && best !== tok) {
              const delStart = Math.max(0, from - tok.length);
              view.dispatch(view.state.tr.insertText(`${best}${text}`, delStart, to));
              return true;
            }
          }
        }
        return false;
      },
      handleKeyDown: (view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          editor?.chain().focus().setHorizontalRule().run();
          return true;
        }
        if (event.key === "Tab" && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
          if (
            editor?.isActive("table") ||
            editor?.isActive("bulletList") ||
            editor?.isActive("orderedList")
          ) {
            return false;
          }
          event.preventDefault();
          view.dispatch(view.state.tr.insertText("\u00a0\u00a0\u00a0\u00a0"));
          return true;
        }
        return false;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved || !event.dataTransfer) return false;
        const dt = event.dataTransfer;
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        const targetPos = coords?.pos ?? view.state.selection.to;

        // 1. Dropped image files from Finder or web browser
        const imgFiles = Array.from(dt.files || []).filter((f) =>
          f.type.startsWith("image/")
        );
        if (imgFiles.length > 0) {
          event.preventDefault();
          for (const file of imgFiles) {
            const reader = new FileReader();
            reader.onload = () => {
              const src = typeof reader.result === "string" ? reader.result : "";
              if (!src || !editor) return;
              editor
                .chain()
                .focus()
                .insertContentAt(targetPos, {
                  type: "image",
                  attrs: { src, alt: file.name || "Dropped Image" },
                })
                .run();
            };
            reader.readAsDataURL(file);
          }
          return true;
        }

        // 2. Dropped custom Inkwell snippet (Dictionary card / Web Search clip / Research snippet)
        const inkwellSnippet = dt.getData("application/x-inkwell-snippet");
        if (inkwellSnippet && editor) {
          event.preventDefault();
          editor.chain().focus().insertContentAt(targetPos, inkwellSnippet).run();
          return true;
        }

        // 3. Dropped external Web Search link / web page HTML / URL
        const uriList = dt.getData("text/uri-list")?.trim();
        const droppedHtml = dt.getData("text/html")?.trim();
        const plain = dt.getData("text/plain")?.trim();

        // Let Tauri native file drop listener handle local document paths without pasting text paths
        if (
          dt.files?.length > 0 &&
          Array.from(dt.files).some((f) => /\.(docx?|odt|rtf|txt|md|html?|dotx|ott|pdf)$/i.test(f.name))
        ) {
          return false;
        }

        if (droppedHtml && /^https?:/i.test(uriList || plain || "") === false && editor) {
          // Clean external web snippet (e.g. highlighted paragraph dragged from Safari/Chrome web search)
          try {
            const doc = new DOMParser().parseFromString(droppedHtml, "text/html");
            doc.querySelectorAll("script,style,meta,link,iframe").forEach((n) => n.remove());
            const cleanBody = doc.body.innerHTML.trim();
            if (cleanBody) {
              event.preventDefault();
              const sourceFooter = uriList
                ? `<p><small>Source: <a href="${uriList}">${uriList}</a></small></p>`
                : "";
              editor
                .chain()
                .focus()
                .insertContentAt(targetPos, `${cleanBody}${sourceFooter}`)
                .run();
              return true;
            }
          } catch {
            // fall through to URI / plain handling
          }
        }

        if ((uriList && /^https?:\/\//i.test(uriList)) || (plain && /^https?:\/\//i.test(plain))) {
          const href = (uriList || plain).split(/\r?\n/)[0].trim();
          const label = plain && plain !== href ? plain : href;
          event.preventDefault();
          editor
            ?.chain()
            .focus()
            .insertContentAt(
              targetPos,
              `<blockquote><p><a href="${href}">${label}</a></p><p><small>Dragged Web Resource · ${new Date().toLocaleDateString()}</small></p></blockquote>`
            )
            .run();
          return true;
        }

        if (plain && editor && !moved) {
          event.preventDefault();
          editor
            .chain()
            .focus()
            .insertContentAt(targetPos, `<p>${plain.replace(/</g, "&lt;")}</p>`)
            .run();
          return true;
        }
        return false;
      },
    },
    content: (pmJson as Record<string, unknown> | undefined) || richHtml || markdownToHtml(markdown),
    onUpdate: ({ editor: ed }) => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        if (ed.isDestroyed) return;
        // ProseMirror JSON-first persistence: zero DOM HTML serialization and zero full-book
        // HTML→Markdown conversion during active typing! Markdown/HTML are generated lazily on demand.
        if (onChangePmJsonRef.current) {
          const json = ed.getJSON() as Record<string, unknown>;
          const wc = countWordsFromPmJson(json as unknown as PmJsonNode);
          onChangePmJsonRef.current(json, wc);
          setDocEditTick((t) => t + 1);
        } else {
          const curHtml = ed.getHTML();
          let md = htmlToMarkdown(curHtml);
          md = applyAutoFormatString(md, settingsRef.current);
          lastEmittedMdRef.current = md;
          richHtmlRef.current = curHtml;
          if (onChangeContentRef.current) {
            onChangeContentRef.current(curHtml, md);
          } else {
            onChangeMarkdownRef.current(md);
          }
        }

        const s = settingsRef.current;
        if (s.preferences?.textPrediction !== false && ed.state.selection.empty) {
          const { from } = ed.state.selection;
          const docSize = ed.state.doc.content.size;
          const beforeTxt = ed.state.doc.textBetween(Math.max(0, from - 40), from, " ");
          // Local 3,500-char context window instead of serializing the entire novel via ed.getText()!
          const localCorpus = ed.state.doc.textBetween(
            Math.max(0, from - 3500),
            Math.min(docSize, from + 800),
            " "
          );
          const nextPred = computeTextPrediction(beforeTxt, localCorpus, s.customDictionary ?? []);
          setTextPrediction((prev) => (prev === nextPred ? prev : nextPred));
        } else {
          setTextPrediction((prev) => (prev === null ? prev : null));
        }

        const styles = activeStylesRef.current;
        const chapters: NonNullable<SelectedObjectContext["headingsList"]> = [];
        ed.state.doc.descendants((node, pos) => {
          if (
            node.type.name === "heading" ||
            node.type.name === "paragraph" ||
            node.type.name === "blockquote"
          ) {
            const st = node.attrs?.styleId
              ? styles.find((x) => x.id === node.attrs.styleId)
              : undefined;
            const lvl =
              node.attrs?.outlineLevel != null
                ? Number(node.attrs.outlineLevel)
                : st
                ? st.outlineLevel
                : node.type.name === "heading"
                ? Number(node.attrs?.level || 1)
                : 0;
            if (lvl > 0) {
              const txt = node.textContent.trim();
              if (txt) {
                chapters.push({
                  level: lvl,
                  text: txt,
                  pos,
                  styleId: st?.id ?? (node.type.name === "heading" ? `h${node.attrs?.level}` : undefined),
                  styleName: st?.name,
                });
              }
            }
          }
          // Headings/paragraphs are top-level or inside blocks; don't recurse into inline text leaves
          return node.type.name !== "paragraph" && node.type.name !== "heading";
        });
        const headingsSig = chapters.map((c) => `${c.level}:${c.pos}:${c.text.slice(0, 32)}`).join("|");
        if (headingsSig !== lastSelCtxSigRef.current) {
          lastSelCtxSigRef.current = headingsSig;
          onSelCtxRef.current?.({
            kind: ed.isActive("table")
              ? "table"
              : ed.isActive("blockquote")
              ? "shape"
              : "text",
            hasSelection: !ed.state.selection.empty,
            selectedText: ed.state.selection.empty
              ? ""
              : ed.state.doc.textBetween(ed.state.selection.from, ed.state.selection.to, " "),
            inTable: ed.isActive("table"),
            inBlockquote: ed.isActive("blockquote"),
            headingsList: chapters,
          });
        }
      }, 850);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (rafTickRef.current === null) {
        rafTickRef.current = window.requestAnimationFrame(() => {
          rafTickRef.current = null;
          const sel = ed.state.selection;
          const { from, to, empty } = sel;
          const inTbl = ed.isActive("table");
          const inBq = ed.isActive("blockquote");
          const isImgNode =
            sel instanceof NodeSelection && sel.node.type.name === "image";

          let kind: InspectorContextKind = "text";
          let imgAttrs: Record<string, unknown> | undefined;
          if (isImgNode) {
            kind = "image";
            imgAttrs = sel.node.attrs;
          } else if (inTbl) {
            const tblText = ed.state.doc.textBetween(
              Math.max(0, from - 120),
              Math.min(ed.state.doc.content.size, to + 120),
              " "
            );
            kind = tblText.includes("█") || tblText.includes("░") ? "chart" : "table";
          } else if (inBq) {
            kind = "shape";
          } else if (
            ed.isActive("bulletList") ||
            ed.isActive("orderedList") ||
            ed.isActive("heading")
          ) {
            kind = empty ? "paragraph" : "text";
          }

          const curParent = sel.$from.parent;
          const curStyleId =
            (curParent.attrs?.styleId as string | undefined) ??
            (curParent.type.name === "heading"
              ? `h${curParent.attrs?.level || 1}`
              : curParent.type.name === "blockquote"
              ? "quote"
              : curParent.type.name === "codeBlock"
              ? "code"
              : "normal");

          const toolbarSig = [
            ed.isActive("bold") ? 1 : 0,
            ed.isActive("italic") ? 1 : 0,
            ed.isActive("underline") ? 1 : 0,
            ed.isActive("strike") ? 1 : 0,
            ed.isActive("subscript") ? 1 : 0,
            ed.isActive("superscript") ? 1 : 0,
            ed.isActive("bulletList") ? 1 : 0,
            ed.isActive("orderedList") ? 1 : 0,
            ed.isActive({ textAlign: "center" })
              ? "c"
              : ed.isActive({ textAlign: "right" })
              ? "r"
              : ed.isActive({ textAlign: "justify" })
              ? "j"
              : "l",
            inTbl ? 1 : 0,
            inBq ? 1 : 0,
            curStyleId,
            empty ? 0 : 1,
          ].join("|");
          if (toolbarSig !== lastToolbarSigRef.current) {
            lastToolbarSigRef.current = toolbarSig;
            setSelectionTick((t) => t + 1);
          }

          const selectedStr = empty ? "" : ed.state.doc.textBetween(from, to, " ");
          const activeTblNow = inTbl ? findParentTablePos(ed) : null;
          const activeTblStyleNow = (activeTblNow?.attrs?.tableStyle as TableStylePreset | undefined) || undefined;
          const imgWrapNow = (imgAttrs?.["data-wrap"] as string | undefined) || undefined;
          const imgWrapMarginNow = imgAttrs?.["data-wrap-margin"] != null ? Number(imgAttrs["data-wrap-margin"]) : undefined;
          const ctxSig = `${kind}|${empty ? 0 : 1}|${selectedStr.slice(0, 80)}|${inTbl ? 1 : 0}|${activeTblStyleNow || ""}|${inBq ? 1 : 0}|${curStyleId}|${isImgNode ? sel.from : -1}|${Number(imgAttrs?.["data-rotate"] || 0)}|${imgWrapNow || ""}|${imgWrapMarginNow ?? ""}`;
          if (ctxSig !== lastSelCtxSigRef.current) {
            lastSelCtxSigRef.current = ctxSig;
            onSelCtxRef.current?.({
              kind,
              hasSelection: !empty,
              selectedText: selectedStr,
              inTable: inTbl,
              inBlockquote: inBq,
              activeStyleId: curStyleId,
              activeTableStyle: activeTblStyleNow,
              imgPos: isImgNode ? sel.from : undefined,
              imgSrc: imgAttrs?.src as string | undefined,
              imgAlt: imgAttrs?.alt as string | undefined,
              imgStyle: imgAttrs?.style as string | undefined,
              imgRotate: Number(imgAttrs?.["data-rotate"] || 0),
              imgWrap: imgWrapNow,
              imgWrapMargin: imgWrapMarginNow,
            });
          }

          if (empty || ctxMenuOpenRef.current || isTouchUiActive()) {
            // On touch/iPad/tablet devices, the bottom Built-in Editing Dock automatically upgrades
            // to Selection Mode so we NEVER collide with iPadOS Safari's native system callout bar above text!
            setMiniBarPos((prev) => (prev === null ? prev : null));
            // Smooth Zen Typewriter Centering when enabled
            if (document.documentElement.dataset.zenTypewriter === "on") {
              try {
                const coords = ed.view.coordsAtPos(from);
                const scroller = ed.view.dom.closest(".editor-scroll") as HTMLElement | null;
                if (scroller) {
                  const rect = scroller.getBoundingClientRect();
                  const targetY = rect.top + rect.height * 0.44;
                  const delta = coords.top - targetY;
                  if (Math.abs(delta) > 48) {
                    scroller.scrollBy({ top: delta, behavior: "smooth" });
                  }
                }
              } catch {
                // ignore
              }
            }
            return;
          }
          try {
            const coords = ed.view.coordsAtPos(from);
            const endCoords = ed.view.coordsAtPos(to);
            const midX = (coords.left + endCoords.left) / 2;
            const preferredTop = coords.top - 50;
            const barWidth = 490;
            setMiniBarPos({
              top: preferredTop < 92 ? endCoords.bottom + 10 : preferredTop,
              left: Math.min(Math.max(16, window.innerWidth - barWidth - 16), Math.max(16, midX - barWidth / 2)),
            });
          } catch {
            setMiniBarPos(null);
          }
        });
      }
      if (
        formatPainterActive &&
        copiedFormatRef.current &&
        !ed.state.selection.empty
      ) {
        const fmt = copiedFormatRef.current;
        const ch = ed.chain().focus();
        if (fmt.bold) ch.setBold();
        else ch.unsetBold();
        if (fmt.italic) ch.setItalic();
        else ch.unsetItalic();
        if (fmt.underline) ch.setUnderline();
        else ch.unsetUnderline();
        if (fmt.strike) ch.setStrike();
        else ch.unsetStrike();
        if (fmt.color) ch.setColor(fmt.color);
        ch.run();
        setFormatPainterActive(false);
      }
    },
    onBlur: ({ editor: ed }) => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
        if (onChangePmJsonRef.current) {
          const json = ed.getJSON() as Record<string, unknown>;
          onChangePmJsonRef.current(json, countWordsFromPmJson(json as unknown as PmJsonNode));
        } else {
          const curHtml = ed.getHTML();
          const md = htmlToMarkdown(curHtml);
          lastEmittedMdRef.current = md;
          richHtmlRef.current = curHtml;
          if (onChangeContentRef.current) onChangeContentRef.current(curHtml, md);
          else onChangeMarkdownRef.current(md);
        }
      }
    },
  });

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
        if (editor && !editor.isDestroyed) {
          if (onChangePmJsonRef.current) {
            const json = editor.getJSON() as Record<string, unknown>;
            onChangePmJsonRef.current(json, countWordsFromPmJson(json as unknown as PmJsonNode));
          } else {
            const md = htmlToMarkdown(editor.getHTML());
            if (md !== lastEmittedMdRef.current) {
              lastEmittedMdRef.current = md;
              onChangeMarkdownRef.current(md);
            }
          }
        }
      }
      if (rafTickRef.current !== null) {
        window.cancelAnimationFrame(rafTickRef.current);
      }
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnlyMode);
  }, [editor, readOnlyMode]);

  useEffect(() => {
    if (showPluginsModal && dictPacks.length === 0) {
      void getDictionaryStatus().then(setDictPacks);
    }
  }, [showPluginsModal, dictPacks.length]);

  const applyDocStyle = useCallback(
    (style: DocumentStyleDef) => {
      if (!editor) return;
      const hMatch = /^h([1-6])$/.exec(style.baseTag);
      if (hMatch) {
        const level = Number(hMatch[1]) as 1 | 2 | 3 | 4 | 5 | 6;
        editor
          .chain()
          .focus()
          .setHeading({ level })
          .updateAttributes("heading", {
            styleId: style.id,
            outlineLevel: style.outlineLevel,
          })
          .run();
      } else if (style.baseTag === "blockquote") {
        editor
          .chain()
          .focus()
          .setBlockquote()
          .updateAttributes("blockquote", {
            styleId: style.id,
            outlineLevel: style.outlineLevel,
          })
          .run();
      } else if (style.baseTag === "pre") {
        editor
          .chain()
          .focus()
          .setCodeBlock()
          .updateAttributes("codeBlock", {
            styleId: style.id,
            outlineLevel: style.outlineLevel,
          })
          .run();
      } else {
        const isDefaultNorm = style.id === "normal";
        editor
          .chain()
          .focus()
          .setParagraph()
          .updateAttributes("paragraph", {
            styleId: isDefaultNorm ? null : style.id,
            outlineLevel: isDefaultNorm ? null : style.outlineLevel,
          })
          .run();
      }
    },
    [editor]
  );

  const handleIndentParagraph = useCallback(
    (delta: 1 | -1) => {
      if (!editor) return;
      if (editor.isActive("bulletList") || editor.isActive("orderedList")) {
        if (delta > 0 && editor.can().sinkListItem("listItem")) {
          editor.chain().focus().sinkListItem("listItem").run();
          return;
        }
        if (delta < 0 && editor.can().liftListItem("listItem")) {
          editor.chain().focus().liftListItem("listItem").run();
          return;
        }
      }
      const parent = editor.state.selection.$from.parent;
      const cur = Number(parent.attrs?.indent || 0);
      const next = Math.max(0, Math.min(5, cur + delta));
      editor.chain().focus().updateAttributes(parent.type.name, { indent: next }).run();
    },
    [editor]
  );

  const handleToggleParagraphBorder = useCallback(() => {
    if (!editor) return;
    const parent = editor.state.selection.$from.parent;
    const next = parent.attrs?.paraBorder ? null : "box";
    editor.chain().focus().updateAttributes(parent.type.name, { paraBorder: next }).run();
  }, [editor]);

  const handleSetParagraphShading = useCallback(
    (preset: string | null) => {
      if (!editor) return;
      const parent = editor.state.selection.$from.parent;
      const val = !preset || preset === "none" ? null : preset;
      editor.chain().focus().updateAttributes(parent.type.name, { paraBg: val }).run();
    },
    [editor]
  );

  const handleSetTextEffect = useCallback(
    (effect: string | null) => {
      if (!editor) return;
      const parent = editor.state.selection.$from.parent;
      const val = !effect || effect === "none" ? null : effect;
      editor.chain().focus().updateAttributes(parent.type.name, { textEffect: val }).run();
    },
    [editor]
  );

  const handleSortParagraphs = useCallback(
    (desc = false) => {
      if (!editor) return;
      const { from, to, empty } = editor.state.selection;
      const rawText = empty
        ? editor.getText()
        : editor.state.doc.textBetween(from, to, "\n");
      const lines = rawText
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length < 2) return;
      lines.sort((a, b) => (desc ? b.localeCompare(a) : a.localeCompare(b)));
      const html = lines.map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("");
      if (empty) {
        editor.commands.setContent(html, true);
      } else {
        editor.chain().focus().insertContent(html).run();
      }
    },
    [editor]
  );

  const handleInsertSpecialBlock = useCallback(
    async (
      kind:
        | "blank-page"
        | "signature"
        | "object"
        | "envelope"
        | "labels"
        | "index-entry"
        | "build-index"
        | "screenshot"
    ) => {
      if (!editor) return;
      switch (kind) {
        case "blank-page":
          editor.chain().focus().insertContent("<hr><p></p><hr>").run();
          break;
        case "signature":
          editor
            .chain()
            .focus()
            .insertContent(
              `<blockquote><p><strong>_______________________________</strong><br/>Signature · ${authorName || "Author"} · Date: ${new Date().toLocaleDateString()}</p></blockquote>`
            )
            .run();
          break;
        case "object":
          editor
            .chain()
            .focus()
            .insertContent(
              `<pre><code>{\n  "object": "Embedded Snippet",\n  "author": "${authorName || "Author"}",\n  "created": "${new Date().toISOString().slice(0, 10)}"\n}</code></pre>`
            )
            .run();
          break;
        case "envelope":
          editor
            .chain()
            .focus()
            .insertContent(
              `<blockquote><p><strong>FROM:</strong> ${authorName || "Sender"}<br/><strong>TO:</strong> [Recipient Name &amp; Mailing Address]</p></blockquote>`
            )
            .run();
          break;
        case "labels":
          editor
            .chain()
            .focus()
            .insertContent(
              `<table><thead><tr><th>Label 1</th><th>Label 2</th></tr></thead><tbody><tr><td>Recipient A<br/>Address Line</td><td>Recipient B<br/>Address Line</td></tr><tr><td>Recipient C<br/>Address Line</td><td>Recipient D<br/>Address Line</td></tr></tbody></table>`
            )
            .run();
          break;
        case "index-entry": {
          const sel = getSelectedText() || "Key Term";
          editor.chain().focus().insertContent(` ⟨IX: ${sel}⟩`).run();
          break;
        }
        case "build-index": {
          const txt = editor.getText();
          const ix = Array.from(txt.matchAll(/⟨IX:\s*([^⟩]+)⟩/g)).map((m) => m[1].trim());
          const unique = Array.from(new Set(ix)).sort((a, b) => a.localeCompare(b));
          const listHtml =
            unique.length > 0
              ? `<h2>Index</h2><ul>${unique.map((t) => `<li>${t}</li>`).join("")}</ul>`
              : `<h2>Index</h2><p><em>Mark terms with Mark Index first to populate alphabetical index.</em></p>`;
          editor.chain().focus().insertContent(listHtml).run();
          break;
        }
        case "screenshot": {
          try {
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const imgType = item.types.find((t) => t.startsWith("image/"));
              if (imgType) {
                const blob = await item.getType(imgType);
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") {
                    editor.chain().focus().setImage({ src: reader.result, alt: "Screenshot" }).run();
                  }
                };
                reader.readAsDataURL(blob);
                return;
              }
            }
          } catch {
            // Clipboard permission or empty -> open file picker for screenshot PNG
          }
          replaceImagePosRef.current = null;
          imageInputRef.current?.click();
          break;
        }
      }
    },
    [editor, authorName]
  );

  const applyDocStyleRef = useRef(applyDocStyle);
  applyDocStyleRef.current = applyDocStyle;

  useEffect(() => {
    if (!editor) return;
    if (lastDocId.current !== docId) {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      lastDocId.current = docId;
      lastEmittedMdRef.current = markdown;
      paginatorRef.current?.reset();
      editor.commands.setContent(
        (pmJson as Record<string, unknown> | undefined) || richHtml || markdownToHtml(markdown),
        false
      );
      setMiniBarPos(null);
    } else if (markdown !== lastEmittedMdRef.current) {
      lastEmittedMdRef.current = markdown;
      paginatorRef.current?.reset();
      editor.commands.setContent(
        (pmJson as Record<string, unknown> | undefined) || richHtml || markdownToHtml(markdown),
        false
      );
    } else {
      return;
    }

    const styles = activeStylesRef.current;
    const chapters: NonNullable<SelectedObjectContext["headingsList"]> = [];
    editor.state.doc.descendants((node, pos) => {
      if (
        node.type.name === "heading" ||
        node.type.name === "paragraph" ||
        node.type.name === "blockquote"
      ) {
        const st = styles.find((s) => s.id === node.attrs?.styleId);
        const lvl =
          node.attrs?.outlineLevel != null
            ? Number(node.attrs.outlineLevel)
            : st
            ? st.outlineLevel
            : node.type.name === "heading"
            ? Number(node.attrs?.level || 1)
            : 0;
        const txt = node.textContent.trim();
        if (lvl > 0 && txt) {
          chapters.push({
            level: lvl,
            text: txt,
            pos,
            styleId: st?.id ?? (node.type.name === "heading" ? `h${node.attrs?.level}` : undefined),
            styleName: st?.name,
          });
        }
      }
    });
    onSelCtxRef.current?.({
      kind: "text",
      hasSelection: false,
      selectedText: "",
      inTable: false,
      inBlockquote: false,
      activeStyleId: "normal",
      headingsList: chapters,
    });
  }, [docId, markdown, editor]);

  useEffect(() => {
    const closeCtx = () => {
      setCtxMenu(null);
      setShowReadingComfort(false);
      setActiveLintPopover(null);
    };
    const onOpenToc = () => setShowTocStudio(true);
    const onOpenRich = (e: Event) => {
      const t = (e as CustomEvent<RichObjectTab>).detail || "shape";
      setRichObjectTab(t);
    };
    const onOpenSym = (e: Event) => {
      const t = (e as CustomEvent<SymbolStudioTab>).detail || "unicode";
      setSymbolStudioTab(t);
    };
    window.addEventListener("click", closeCtx);
    window.addEventListener("inkwell:open-toc", onOpenToc);
    window.addEventListener("inkwell:open-rich-object", onOpenRich);
    window.addEventListener("inkwell:open-symbol-studio", onOpenSym);
    return () => {
      window.removeEventListener("click", closeCtx);
      window.removeEventListener("inkwell:open-toc", onOpenToc);
      window.removeEventListener("inkwell:open-rich-object", onOpenRich);
      window.removeEventListener("inkwell:open-symbol-studio", onOpenSym);
    };
  }, []);

  // Debounced Inline English Spell (Red), Grammar (Blue) & Style (Purple) Linter
  const inlineGrammarMasterOn =
    settings.preferences?.inlineGrammarUnderlines !== false;
  const inlineSpellOn = settings.preferences?.inlineSpellUnderline !== false;
  const inlineGramOn = settings.preferences?.inlineGrammarUnderline !== false;
  const inlineStyleOn = settings.preferences?.inlineStyleUnderline !== false;

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (!inlineGrammarMasterOn || (!inlineSpellOn && !inlineGramOn && !inlineStyleOn)) {
      setInlineLints([]);
      editor.view.dispatch(editor.state.tr.setMeta(inlineGrammarKey, []));
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled || !editor || editor.isDestroyed) return;
      const blocks: TextBlockSlice[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "codeBlock") return false;
        if (node.isTextblock && node.textContent.trim().length > 0) {
          // Only collect pure-text single-run offsets cleanly across inline nodes
          let assembled = "";
          let hasAtomicGap = false;
          node.forEach((child) => {
            if (child.isText && child.text) assembled += child.text;
            else hasAtomicGap = true;
          });
          if (!hasAtomicGap && assembled.length > 0) {
            blocks.push({ contentStartPos: pos + 1, text: assembled });
          }
          return false;
        }
        return true;
      });

      const matches = await lintEditorBlocksOffMainThread(blocks, {
        enableSpell: inlineSpellOn,
        enableGrammar: inlineGramOn,
        enableStyle: inlineStyleOn,
        customDictionary: settings.customDictionary,
        ignoredKeys: new Set(ignoredLintKeys),
      });
      if (cancelled || editor.isDestroyed) return;
      setInlineLints(matches);
      editor.view.dispatch(editor.state.tr.setMeta(inlineGrammarKey, matches));
    }, 620);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    editor,
    docId,
    markdown,
    docEditTick,
    inlineGrammarMasterOn,
    inlineSpellOn,
    inlineGramOn,
    inlineStyleOn,
    settings.customDictionary,
    ignoredLintKeys,
  ]);

  const handleCopy = useCallback(async () => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    if (empty) return;
    const selectedText = editor.state.doc.textBetween(from, to, "\n");
    onRecordClipboard?.(selectedText);
    try {
      await navigator.clipboard.writeText(selectedText);
    } catch {
      document.execCommand("copy");
    }
    emitCuteToast("success", "Copied to clipboard ✓");
    editor.chain().focus().run();
  }, [editor, onRecordClipboard]);

  const handleCut = useCallback(async () => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    if (empty) return;
    const selectedText = editor.state.doc.textBetween(from, to, "\n");
    onRecordClipboard?.(selectedText);
    try {
      await navigator.clipboard.writeText(selectedText);
      editor.chain().focus().deleteSelection().run();
    } catch {
      document.execCommand("cut");
    }
    emitCuteToast("success", "Cut to clipboard ✓");
  }, [editor, onRecordClipboard]);

  const handlePaste = useCallback(
    async (plainOnly = false) => {
      if (!editor) return;
      try {
        const text = await navigator.clipboard.readText();
        if (!text) return;
        if (looksLikeReferenceList(text)) {
          const parsed = parseReferenceListToCSL(text);
          if (parsed.length > 0) {
            window.dispatchEvent(
              new CustomEvent("inkwell:auto-add-citations", { detail: parsed })
            );
          }
        }
        if (plainOnly) {
          editor.chain().focus().insertContent(text).run();
        } else {
          editor.chain().focus().insertContent(markdownToHtml(text)).run();
        }
      } catch {
        document.execCommand("paste");
      }
    },
    [editor]
  );

  useEffect(() => {
    const onEditEvent = (e: Event) => {
      if (!editor) return;
      const action = (e as CustomEvent<string>).detail;
      switch (action) {
        case "undo":
          editor.chain().focus().undo().run();
          break;
        case "redo":
          editor.chain().focus().redo().run();
          break;
        case "copy":
          void handleCopy();
          break;
        case "cut":
          void handleCut();
          break;
        case "paste":
          void handlePaste(false);
          break;
        case "pastePlain":
          void handlePaste(true);
          break;
        case "selectAll":
          editor.chain().focus().selectAll().run();
          break;
        case "find":
        case "findOpen": {
          const sel = editor.state.selection;
          const seed =
            sel && !sel.empty
              ? editor.state.doc.textBetween(sel.from, sel.to, " ").trim()
              : "";
          if (seed) setFindSeedQuery(seed);
          if (action === "findOpen") setShowFind(true);
          else setShowFind((s) => !s);
          break;
        }
        case "print":
          window.print();
          break;
      }
    };
    window.addEventListener("inkwell:edit", onEditEvent);
    const onKeyboardOpened = () => {
      if (!editor || editor.isDestroyed) return;
      window.setTimeout(() => {
        try {
          editor.commands.scrollIntoView();
        } catch {
          // ignore
        }
      }, 90);
    };
    window.addEventListener("inkwell:keyboard-opened", onKeyboardOpened);
    return () => {
      window.removeEventListener("inkwell:edit", onEditEvent);
      window.removeEventListener("inkwell:keyboard-opened", onKeyboardOpened);
    };
  }, [editor, handleCopy, handleCut, handlePaste]);

  useEffect(() => {
    const onInspector = (e: Event) => {
      if (!editor) return;
      const act = (e as CustomEvent<InspectorAction>).detail;
      switch (act.type) {
        case "toggleMark": {
          const ch = editor.chain().focus();
          if (act.mark === "bold") ch.toggleBold().run();
          else if (act.mark === "italic") ch.toggleItalic().run();
          else if (act.mark === "underline") ch.toggleUnderline().run();
          else if (act.mark === "strike") ch.toggleStrike().run();
          else if (act.mark === "superscript") ch.toggleSuperscript().run();
          else if (act.mark === "subscript") ch.toggleSubscript().run();
          break;
        }
        case "setColor":
          editor.chain().focus().setColor(act.color).run();
          break;
        case "setHighlight":
          editor.chain().focus().toggleHighlight({ color: act.color }).run();
          break;
        case "clearFormatting":
          editor.chain().focus().unsetAllMarks().clearNodes().run();
          break;
        case "toggleSmallCaps": {
          const cur = editor.getAttributes("textStyle").fontVariant;
          editor.chain().focus().setMark("textStyle", { fontVariant: cur === "small-caps" ? null : "small-caps" }).run();
          break;
        }
        case "toggleAllCaps": {
          const cur = editor.getAttributes("textStyle").textTransform;
          editor.chain().focus().setMark("textStyle", { textTransform: cur === "uppercase" ? null : "uppercase" }).run();
          break;
        }
        case "setCharSpacing":
          editor.chain().focus().setMark("textStyle", { letterSpacing: act.px === 0 ? null : `${act.px}px` }).run();
          break;
        case "changeCase": {
          const { from: f, to: t, empty: em } = editor.state.selection;
          if (!em) {
            const raw = editor.state.doc.textBetween(f, t, " ");
            let next = raw;
            if (act.mode === "upper") next = raw.toUpperCase();
            else if (act.mode === "lower") next = raw.toLowerCase();
            else if (act.mode === "title") {
              next = raw.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
            } else if (act.mode === "sentence") {
              next = raw.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
            } else if (act.mode === "toggle") {
              next = Array.from(raw).map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");
            }
            editor.chain().focus().insertContent(next).run();
          }
          break;
        }
        case "setIndentMm": {
          const pName = editor.state.selection.$from.parent.type.name;
          if (act.mm === 0) {
            editor.chain().focus().updateAttributes(pName, { firstIndent: null, hangingIndent: null, rightIndent: null }).run();
          } else if (act.kind === "first") {
            editor.chain().focus().updateAttributes(pName, { firstIndent: String(act.mm), hangingIndent: null }).run();
          } else if (act.kind === "hanging") {
            editor.chain().focus().updateAttributes(pName, { hangingIndent: String(act.mm), firstIndent: null }).run();
          } else {
            editor.chain().focus().updateAttributes(pName, { rightIndent: String(act.mm) }).run();
          }
          break;
        }
        case "insertSectionBreak": {
          editor.chain().focus().insertContent({ type: "sectionBreak", attrs: { sectionType: act.kind } }).run();
          break;
        }
        case "openPaperSetup":
          setShowPaperSetup(true);
          break;
        case "compressImage":
          if (act.pos !== undefined) {
            const dom = editor.view.nodeDOM(act.pos);
            if (dom instanceof HTMLImageElement) {
              const canvas = document.createElement("canvas");
              const maxW = 1100;
              const scale = dom.naturalWidth > maxW ? maxW / dom.naturalWidth : 1;
              canvas.width = Math.max(40, Math.round((dom.naturalWidth || dom.width) * scale));
              canvas.height = Math.max(40, Math.round((dom.naturalHeight || dom.height) * scale));
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(dom, 0, 0, canvas.width, canvas.height);
                const jpegUrl = canvas.toDataURL("image/jpeg", act.quality ?? 0.68);
                editor.chain().focus().setNodeSelection(act.pos).updateAttributes("image", { src: jpegUrl }).run();
              }
            }
          }
          break;
        case "setAlign":
          editor.chain().focus().setTextAlign(act.align).run();
          break;
        case "setHeading":
          if (act.level === 0) editor.chain().focus().setParagraph().run();
          else editor.chain().focus().toggleHeading({ level: act.level }).run();
          break;
        case "toggleList":
          if (act.kind === "bullet") editor.chain().focus().toggleBulletList().run();
          else editor.chain().focus().toggleOrderedList().run();
          break;
        case "updateImage":
          if (act.pos !== undefined) {
            const node = editor.state.doc.nodeAt(act.pos);
            if (node && node.type.name === "image") {
              editor
                .chain()
                .focus()
                .setNodeSelection(act.pos)
                .updateAttributes("image", { ...node.attrs, ...act.patch })
                .run();
            }
          }
          break;
        case "removeImageBg":
          if (act.pos !== undefined) {
            const dom = editor.view.nodeDOM(act.pos);
            if (dom instanceof HTMLImageElement) {
              const canvas = document.createElement("canvas");
              canvas.width = dom.naturalWidth || dom.width;
              canvas.height = dom.naturalHeight || dom.height;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(dom, 0, 0);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const d = imgData.data;
                for (let i = 0; i < d.length; i += 4) {
                  if (d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238) d[i + 3] = 0;
                }
                ctx.putImageData(imgData, 0, 0);
                editor
                  .chain()
                  .focus()
                  .setNodeSelection(act.pos)
                  .updateAttributes("image", { src: canvas.toDataURL("image/png") })
                  .run();
              }
            }
          }
          break;
        case "replaceImage":
          replaceImagePosRef.current = act.pos ?? null;
          imageInputRef.current?.click();
          break;
        case "insertShape":
          editor
            .chain()
            .focus()
            .insertContent(
              `<blockquote><p>⬡ <strong>${act.title}:</strong> Write framed highlight content here.</p></blockquote>`
            )
            .run();
          break;
        case "unwrapShape":
          editor.chain().focus().lift("blockquote").run();
          break;
        case "tableCmd": {
          const ch = editor.chain().focus();
          if (act.cmd === "insert") {
            const defStyle = layoutRef.current.tableStyle || "classic";
            const html = `<table data-table-style="${defStyle}" data-banded-rows="true"><tbody><tr><th><p>Column 1</p></th><th><p>Column 2</p></th><th><p>Column 3</p></th></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr></tbody></table>`;
            ch.insertContent(html).run();
          } else if (act.cmd === "addRow") ch.addRowAfter().run();
          else if (act.cmd === "delRow") ch.deleteRow().run();
          else if (act.cmd === "addCol") ch.addColumnAfter().run();
          else if (act.cmd === "delCol") ch.deleteColumn().run();
          else if (act.cmd === "merge") ch.mergeCells().run();
          else if (act.cmd === "split") ch.splitCell().run();
          else if (act.cmd === "header") ch.toggleHeaderRow().run();
          else if (act.cmd === "delete") ch.deleteTable().run();
          break;
        }
        case "setTableStyle": {
          const syncAll = Boolean(layoutRef.current.syncAllTablesStyle);
          const fallbackStyle = layoutRef.current.tableStyle || "classic";
          const tbl = findParentTablePos(editor);
          const tr = editor.state.tr;
          let changed = false;
          if (syncAll) {
            editor.state.doc.descendants((node, pos) => {
              if (node.type.name === "table") {
                tr.setNodeMarkup(pos, undefined, {
                  ...node.attrs,
                  tableStyle: act.styleId,
                });
                changed = true;
              }
            });
            if (changed) editor.view.dispatch(tr);
            onChangeLayoutRef.current({ tableStyle: act.styleId });
          } else if (tbl) {
            editor.state.doc.descendants((node, pos) => {
              if (node.type.name === "table" && pos !== tbl.pos && !node.attrs.tableStyle) {
                tr.setNodeMarkup(pos, undefined, {
                  ...node.attrs,
                  tableStyle: fallbackStyle,
                });
                changed = true;
              }
            });
            tr.setNodeMarkup(tbl.pos, undefined, {
              ...tbl.attrs,
              tableStyle: act.styleId,
            });
            editor.view.dispatch(tr);
          }
          break;
        }
        case "toggleTableFlag": {
          const syncAll = Boolean(layoutRef.current.syncAllTablesStyle);
          const tbl = findParentTablePos(editor);
          if (tbl) {
            const cur =
              act.flag === "bandedRows"
                ? tbl.attrs.bandedRows !== false
                : Boolean(tbl.attrs[act.flag]);
            const nextVal = !cur;
            const tr = editor.state.tr;
            if (syncAll) {
              editor.state.doc.descendants((node, pos) => {
                if (node.type.name === "table") {
                  tr.setNodeMarkup(pos, undefined, {
                    ...node.attrs,
                    [act.flag]: nextVal,
                  });
                }
              });
            } else {
              tr.setNodeMarkup(tbl.pos, undefined, {
                ...tbl.attrs,
                [act.flag]: nextVal,
              });
            }
            editor.view.dispatch(tr);
          }
          break;
        }
        case "toggleSyncAllTables": {
          onChangeLayoutRef.current({
            syncAllTablesStyle: !layoutRef.current.syncAllTablesStyle,
          });
          break;
        }
        case "insertChart": {
          const rowsHtml = act.rows
            .map((r) => {
              const filled = Math.max(0, Math.min(10, Math.round(r.value / 10)));
              const bar = `${"█".repeat(filled)}${"░".repeat(10 - filled)} ${r.value}%`;
              return `<tr><td>${r.label}</td><td>${r.value}%</td><td>${bar}</td></tr>`;
            })
            .join("");
          editor
            .chain()
            .focus()
            .insertContent(
              `<table><thead><tr><th>${act.title}</th><th>Value</th><th>Chart</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
            )
            .run();
          break;
        }
        case "insertH1":
          editor.chain().focus().setHeading({ level: 1 }).run();
          break;
        case "jumpToPos":
          editor.chain().focus().setTextSelection(act.pos).scrollIntoView().run();
          break;
        case "applyStyle": {
          const found = activeStylesRef.current.find((s) => s.id === act.styleId);
          if (found) applyDocStyleRef.current(found);
          break;
        }
        case "selectStyleInstances":
          window.dispatchEvent(
            new CustomEvent("inkwell:select-style-instances", { detail: act.styleId })
          );
          break;
        case "selectAllDocument":
          editor.chain().focus().selectAll().run();
          break;
        case "createStyle":
          setStyleModal({ mode: "create" });
          break;
        case "modifyStyle": {
          const list = activeStylesRef.current;
          const found =
            (act.styleId && list.find((s) => s.id === act.styleId)) || list[0];
          if (found) setStyleModal({ mode: "modify", initialStyle: found });
          break;
        }
        case "openStyleQuickStudio": {
          const list = activeStylesRef.current;
          const found = list.find((s) => s.id === act.styleId) || list[0];
          if (found) setQuickStyleDef(found);
          break;
        }
        case "openLineSpacingStudio":
          setShowLineSpacingStudio(true);
          break;
        case "openMarginStudio":
          setShowMarginStudio(true);
          break;
        case "openWatermarkStudio":
          setShowWatermarkStudio(true);
          break;
        case "openHeaderFooterStudio":
          setShowHfStudio(true);
          break;
        case "openFootnoteStudio":
          setNoteStudioKind("footnote");
          break;
      }
    };

    const onJumpHeading = (e: Event) => {
      if (!editor) return;
      const targetPos = (e as CustomEvent<number>).detail;
      const docSize = editor.state.doc.content.size;
      let resolved = Math.max(1, Math.min(targetPos + 1, docSize));
      const directNode = targetPos >= 0 && targetPos < docSize ? editor.state.doc.nodeAt(targetPos) : null;
      if (!directNode) {
        let count = 0;
        const styles = activeStylesRef.current;
        editor.state.doc.descendants((node, pos) => {
          const st = styles.find((s) => s.id === node.attrs?.styleId);
          const lvl =
            node.attrs?.outlineLevel != null
              ? Number(node.attrs.outlineLevel)
              : st
              ? st.outlineLevel
              : node.type.name === "heading"
              ? Number(node.attrs?.level || 1)
              : 0;
          if (lvl > 0) {
            count += 1;
            if (count === targetPos) {
              resolved = Math.min(pos + 1, docSize);
              return false;
            }
          }
          return true;
        });
      }
      editor.chain().focus().setTextSelection(resolved).scrollIntoView().run();
    };

    const onSidebarFind = (e: Event) => {
      if (!editor) return;
      const { query, caseSensitive: cs } = (
        e as CustomEvent<{ query: string; caseSensitive: boolean }>
      ).detail;
      if (!query) return;
      const docText = editor.getText();
      const hay = cs ? docText : docText.toLowerCase();
      const needle = cs ? query : query.toLowerCase();
      const idx = hay.indexOf(needle);
      if (idx >= 0) {
        let pos = 1;
        let seen = 0;
        editor.state.doc.descendants((node, nodePos) => {
          if (seen > idx) return false;
          if (node.isText && node.text) {
            if (idx >= seen && idx < seen + node.text.length) {
              pos = nodePos + (idx - seen);
              return false;
            }
            seen += node.text.length;
          } else if (node.isBlock && nodePos > 0) {
            seen += 1;
          }
          return true;
        });
        editor
          .chain()
          .focus()
          .setTextSelection({ from: pos, to: pos + query.length })
          .scrollIntoView()
          .run();
      }
    };

    const onAddBookmarkEvt = (e: Event) => {
      if (!editor) return;
      const name = (e as CustomEvent<string>).detail;
      if (!name) return;
      editor.chain().focus().insertContent(`<p><strong>🔖 [${name}]</strong></p>`).run();
    };

    const onJumpPageEvt = (e: Event) => {
      const pageNum = Math.max(1, Number((e as CustomEvent<number>).detail || 1));
      if (pageNum === 1) {
        const firstSheet = document.querySelector(".paper-sheet");
        if (firstSheet) firstSheet.scrollIntoView({ behavior: "smooth", block: "start" });
        if (editor && !editor.isDestroyed) {
          editor.chain().focus().setTextSelection(1).run();
        }
        return;
      }
      const startBand = document.querySelector(`[data-page-start="${pageNum}"]`) as HTMLElement | null;
      const pgEl = document.querySelector(`[data-page-number="${pageNum}"]`) as HTMLElement | null;
      const targetEl = startBand || pgEl;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      const summary = livePagesRef.current.find((p) => p.pageNumber === pageNum);
      if (editor && !editor.isDestroyed) {
        const docSize = editor.state.doc.content.size;
        const targetPos = summary
          ? Math.max(1, Math.min(docSize, summary.startPos + 1))
          : Math.max(1, Math.min(docSize, Math.round(((pageNum - 1) / Math.max(1, livePagesRef.current.length || pageNum)) * docSize)));
        editor.chain().focus().setTextSelection(targetPos).scrollIntoView().run();
      }
    };

    const onReplaceAllEvt = (e: Event) => {
      if (!editor || editor.isDestroyed) return;
      const { query, replacement, caseSensitive: cs } = (
        e as CustomEvent<{ query: string; replacement: string; caseSensitive: boolean }>
      ).detail;
      if (!query) return;
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(escaped, cs ? "g" : "gi");
      const replacements: { from: number; to: number; text: string }[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (!node.isText || !node.text) return;
        let m: RegExpExecArray | null;
        re.lastIndex = 0;
        while ((m = re.exec(node.text)) !== null) {
          replacements.push({
            from: pos + m.index,
            to: pos + m.index + m[0].length,
            text: replacement,
          });
          if (m[0].length === 0) break;
        }
      });
      if (replacements.length === 0) return;
      const tr = editor.state.tr;
      for (let i = replacements.length - 1; i >= 0; i--) {
        const r = replacements[i];
        tr.insertText(r.text, r.from, r.to);
      }
      editor.view.dispatch(tr);
    };

    const onInsertTextEvt = (e: Event) => {
      if (!editor || editor.isDestroyed) return;
      const snippet = (e as CustomEvent<string>).detail;
      if (!snippet) return;
      if (snippet === "\n\n" || (snippet === "\n" && !editor.isActive("codeBlock"))) {
        editor.chain().focus().splitBlock().run();
      } else if (snippet === "\n") {
        const { from, to } = editor.state.selection;
        const tr = editor.state.tr.insertText("\n", from, to).scrollIntoView();
        editor.view.dispatch(tr);
      } else if (snippet.includes("\n")) {
        editor.chain().focus().insertContent(markdownToHtml(snippet)).run();
      } else {
        // Direct ProseMirror transaction preserves trailing spaces & Myanmar Unicode even if focus moved to DictationBar/Keyboard!
        const { from, to } = editor.state.selection;
        const tr = editor.state.tr.insertText(snippet, from, to).scrollIntoView();
        editor.view.dispatch(tr);
      }
    };

    const onDictateUndoEvt = () => {
      if (!editor || editor.isDestroyed) return;
      editor.chain().focus().undo().run();
    };

    const onReplaceSelectionEvt = (e: Event) => {
      if (!editor || editor.isDestroyed) return;
      const replacement = (e as CustomEvent<string>).detail;
      if (!replacement) return;
      const { empty } = editor.state.selection;
      if (!empty) {
        editor.chain().focus().deleteSelection().insertContent(replacement).run();
      } else {
        editor.chain().focus().insertContent(replacement).run();
      }
    };

    const onInsertPageBreakEvt = () => {
      if (!editor || editor.isDestroyed) return;
      editor.chain().focus().setHorizontalRule().run();
    };

    const onInsertHtmlEvt = (ev: Event) => {
      if (!editor || editor.isDestroyed) return;
      const html = (ev as CustomEvent<{ html?: string }>).detail?.html;
      if (html) {
        editor.chain().focus().insertContent(html).run();
      }
    };

    // Walk backward inside the current ProseMirror textblock strictly through contiguous text nodes
    // so Myanmar syllable replacements NEVER cross <p>, heading, or inline leaf boundaries.
    const resolveSafeReplaceStart = (delChars: number): number => {
      if (!editor) return 1;
      const { from, $from } = editor.state.selection;
      if (delChars <= 0 || $from.parentOffset <= 0) return from;
      const blockStart = $from.start();
      let remaining = Math.min(delChars, $from.parentOffset);
      let cursor = from;
      if ($from.textOffset > 0) {
        const take = Math.min(remaining, $from.textOffset);
        cursor -= take;
        remaining -= take;
      }
      let idx = $from.index($from.depth) - ($from.textOffset > 0 ? 1 : 0);
      while (remaining > 0 && idx > 0) {
        idx -= 1;
        const child = $from.parent.child(idx);
        if (!child.isText) break;
        const take = Math.min(remaining, child.nodeSize);
        cursor -= take;
        remaining -= take;
      }
      return Math.max(blockStart, cursor);
    };

    const onKbdBackspaceEvt = (ev: Event) => {
      if (!editor || editor.isDestroyed) return;
      const count = Math.max(1, Number((ev as CustomEvent<{ count?: number }>).detail?.count) || 1);
      const { from, to, empty, $from } = editor.state.selection;
      if (!empty) {
        editor.view.dispatch(editor.state.tr.deleteSelection().scrollIntoView());
      } else if ($from.parentOffset > 0) {
        const delFrom = resolveSafeReplaceStart(count);
        if (delFrom < to) {
          editor.view.dispatch(editor.state.tr.delete(delFrom, to).scrollIntoView());
        }
      } else if (from > 1) {
        editor.chain().focus().joinBackward().run();
      }
    };

    const onKbdReplaceBackEvt = (ev: Event) => {
      if (!editor || editor.isDestroyed) return;
      const detail = (ev as CustomEvent<{ deleteCount?: number; insertText?: string }>).detail;
      if (!detail) return;
      const del = Math.max(0, Number(detail.deleteCount) || 0);
      const text = detail.insertText ?? "";
      const { from, to, empty } = editor.state.selection;
      const replaceFrom = !empty ? from : resolveSafeReplaceStart(del);
      if (text === "\n" && !editor.isActive("codeBlock")) {
        if (replaceFrom < to) {
          editor.view.dispatch(editor.state.tr.delete(replaceFrom, to));
        }
        editor.chain().focus().splitBlock().run();
        return;
      }
      // Single atomic ProseMirror transaction preserves combining marks, trailing spaces, and active text marks!
      if (replaceFrom < to || text.length > 0) {
        const tr = editor.state.tr.insertText(text, replaceFrom, to).scrollIntoView();
        editor.view.dispatch(tr);
      }
    };

    const onKbdGetContextEvt = (ev: Event) => {
      if (!editor || editor.isDestroyed) return;
      const detail = (ev as CustomEvent<{ maxChars?: number; text?: string; active?: boolean }>).detail;
      if (!detail) return;
      const maxChars = Math.max(1, Number(detail.maxChars) || 32);
      const { $from } = editor.state.selection;
      const startOff = Math.max(0, $from.parentOffset - maxChars);
      detail.text = $from.parent.textBetween(startOff, $from.parentOffset, "\n", "\uFFFC");
      detail.active = true;
    };

    const onKbdMoveCursorEvt = (ev: Event) => {
      if (!editor || editor.isDestroyed) return;
      const delta = Number((ev as CustomEvent<{ delta?: number }>).detail?.delta || 0);
      if (!delta) return;
      const docSize = editor.state.doc.content.size;
      const curPos = editor.state.selection.from;
      const nextPos = Math.max(1, Math.min(docSize, curPos + delta));
      editor.chain().focus().setTextSelection(nextPos).run();
    };

    window.addEventListener("inkwell:inspector", onInspector);
    window.addEventListener("inkwell:jump-pos", onJumpHeading);
    window.addEventListener("inkwell:find-next", onSidebarFind);
    window.addEventListener("inkwell:add-bookmark", onAddBookmarkEvt);
    window.addEventListener("inkwell:jump-page", onJumpPageEvt);
    window.addEventListener("inkwell:replace-all", onReplaceAllEvt);
    window.addEventListener("inkwell:insert-text", onInsertTextEvt);
    window.addEventListener("inkwell:insert-html", onInsertHtmlEvt);
    window.addEventListener("inkwell:kbd-backspace", onKbdBackspaceEvt);
    window.addEventListener("inkwell:kbd-replace-back", onKbdReplaceBackEvt);
    window.addEventListener("inkwell:kbd-get-context", onKbdGetContextEvt);
    window.addEventListener("inkwell:kbd-move-cursor", onKbdMoveCursorEvt);
    window.addEventListener("inkwell:dictate-undo", onDictateUndoEvt);
    window.addEventListener("inkwell:replace-selection", onReplaceSelectionEvt);
    window.addEventListener("inkwell:insert-page-break", onInsertPageBreakEvt);
    return () => {
      window.removeEventListener("inkwell:inspector", onInspector);
      window.removeEventListener("inkwell:jump-pos", onJumpHeading);
      window.removeEventListener("inkwell:find-next", onSidebarFind);
      window.removeEventListener("inkwell:add-bookmark", onAddBookmarkEvt);
      window.removeEventListener("inkwell:jump-page", onJumpPageEvt);
      window.removeEventListener("inkwell:replace-all", onReplaceAllEvt);
      window.removeEventListener("inkwell:insert-text", onInsertTextEvt);
      window.removeEventListener("inkwell:insert-html", onInsertHtmlEvt);
      window.removeEventListener("inkwell:kbd-backspace", onKbdBackspaceEvt);
      window.removeEventListener("inkwell:kbd-replace-back", onKbdReplaceBackEvt);
      window.removeEventListener("inkwell:kbd-get-context", onKbdGetContextEvt);
      window.removeEventListener("inkwell:kbd-move-cursor", onKbdMoveCursorEvt);
      window.removeEventListener("inkwell:dictate-undo", onDictateUndoEvt);
      window.removeEventListener("inkwell:replace-selection", onReplaceSelectionEvt);
      window.removeEventListener("inkwell:insert-page-break", onInsertPageBreakEvt);
    };
  }, [editor]);

  // Sync Track Changes plugin toggle + author and keep live trackedChanges list updated
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    try {
      editor.view.dispatch(
        editor.state.tr.setMeta(trackChangesPluginKey, {
          enabled: trackChangesOn,
          author: authorName || "Author",
        })
      );
    } catch {
      // ignore during mount
    }
  }, [editor, trackChangesOn, authorName]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const refresh = () => {
      try {
        setTrackedChanges(collectTrackedChanges(editor.state.doc));
      } catch {
        // ignore
      }
    };
    refresh();
    editor.on("update", refresh);
    return () => {
      editor.off("update", refresh);
    };
  }, [editor, docId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const k = e.key.toLowerCase();

      // Core Navigation & Print
      if (!e.altKey && !e.shiftKey && k === "f") {
        e.preventDefault();
        const sel = editor?.state.selection;
        const seed =
          editor && sel && !sel.empty
            ? editor.state.doc.textBetween(sel.from, sel.to, " ").trim()
            : "";
        if (seed) setFindSeedQuery(seed);
        setFindReplaceExpanded(false);
        setShowFind(true);
        return;
      }
      if (!e.altKey && k === "h") {
        e.preventDefault();
        const sel = editor?.state.selection;
        const seed =
          editor && sel && !sel.empty
            ? editor.state.doc.textBetween(sel.from, sel.to, " ").trim()
            : "";
        if (seed) setFindSeedQuery(seed);
        setFindReplaceExpanded(true);
        setShowFind(true);
        return;
      }
      if (!e.altKey && !e.shiftKey && k === "g") {
        e.preventDefault();
        setShowGoTo(true);
        return;
      }
      if (!e.altKey && !e.shiftKey && k === "p") {
        e.preventDefault();
        window.print();
        return;
      }

      // Option + Cmd Studio & Publishing Shortcuts
      if (e.altKey && !e.shiftKey) {
        if (e.code === "KeyF" || k === "f") {
          e.preventDefault();
          setNoteStudioKind("footnote");
          return;
        }
        if (e.code === "KeyE" || k === "e") {
          e.preventDefault();
          setNoteStudioKind("endnote");
          return;
        }
        if (e.code === "KeyH" || k === "h") {
          e.preventDefault();
          setShowHfStudio(true);
          return;
        }
        if (e.code === "KeyL" || k === "l") {
          e.preventDefault();
          setShowLineSpacingStudio(true);
          return;
        }
        if (e.code === "KeyR" || k === "r") {
          e.preventDefault();
          onChangeSettings({ showRuler: !settings.showRuler });
          return;
        }
        if (e.code === "KeyM" || k === "m") {
          e.preventDefault();
          shortcutHandlersRef.current.addComment?.();
          return;
        }
        if (e.code === "KeyD" || k === "d") {
          e.preventDefault();
          shortcutHandlersRef.current.defineWord?.();
          return;
        }
        if (e.code === "KeyP" || k === "p") {
          e.preventDefault();
          onOpenPanel("paraphrase");
          return;
        }
        if (editor && !editor.isDestroyed) {
          if (e.code === "Digit1") {
            e.preventDefault();
            editor.chain().focus().setHeading({ level: 1 }).run();
            return;
          }
          if (e.code === "Digit2") {
            e.preventDefault();
            editor.chain().focus().setHeading({ level: 2 }).run();
            return;
          }
          if (e.code === "Digit3") {
            e.preventDefault();
            editor.chain().focus().setHeading({ level: 3 }).run();
            return;
          }
          if (e.code === "Digit0") {
            e.preventDefault();
            editor.chain().focus().setParagraph().run();
            return;
          }
        }
      }

      // Zoom Shortcuts (Cmd+= / Cmd+- / Cmd+0)
      if (!e.altKey && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        setZoom((z) => Math.min(200, z + 10));
        return;
      }
      if (!e.altKey && e.key === "-") {
        e.preventDefault();
        setZoom((z) => Math.max(50, z - 10));
        return;
      }
      if (!e.altKey && !e.shiftKey && e.key === "0") {
        e.preventDefault();
        setZoom(100);
        return;
      }

      // Editor Formatting Shortcuts (only when editor is active/focused)
      if (!editor || editor.isDestroyed) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        return;
      }

      if (!e.altKey && !e.shiftKey && k === "k") {
        e.preventDefault();
        shortcutHandlersRef.current.insertLink?.();
      } else if (!e.altKey && !e.shiftKey && e.key === "\\") {
        e.preventDefault();
        editor.chain().focus().unsetAllMarks().clearNodes().run();
      } else if (!e.altKey && !e.shiftKey && e.key === "]") {
        e.preventDefault();
        shortcutHandlersRef.current.indent?.(1);
      } else if (!e.altKey && !e.shiftKey && e.key === "[") {
        e.preventDefault();
        shortcutHandlersRef.current.indent?.(-1);
      } else if (e.shiftKey && !e.altKey) {
        if (k === "l") {
          e.preventDefault();
          editor.chain().focus().setTextAlign("left").run();
        } else if (k === "e") {
          e.preventDefault();
          editor.chain().focus().setTextAlign("center").run();
        } else if (k === "r") {
          e.preventDefault();
          editor.chain().focus().setTextAlign("right").run();
        } else if (k === "j") {
          e.preventDefault();
          editor.chain().focus().setTextAlign("justify").run();
        } else if (k === "x") {
          e.preventDefault();
          editor.chain().focus().toggleStrike().run();
        } else if (k === "h") {
          e.preventDefault();
          editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run();
        } else if (e.code === "Digit7" || e.key === "&") {
          e.preventDefault();
          editor.chain().focus().toggleOrderedList().run();
        } else if (e.code === "Digit8" || e.key === "*") {
          e.preventDefault();
          editor.chain().focus().toggleBulletList().run();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor, settings.showRuler, onChangeSettings, onOpenPanel]);

  useEffect(() => {
    if (!showWordCountModal) return;
    let alive = true;
    void import("../services/myanmarNlp")
      .then(({ analyzeMyanmarText }) => {
        if (!alive) return;
        const stats = analyzeMyanmarText(markdown);
        setMyanmarStats({
          myanmarWords: stats.myanmarWords,
          myanmarSyllables: stats.myanmarSyllables,
        });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [showWordCountModal, markdown]);

  const fastDocMeta = useMemo(() => {
    const hasMy = /[\u1000-\u109F]/.test(markdown);
    const hasEn = /[A-Za-z]{2,}/.test(markdown);
    const hasZawgyiHint =
      hasMy && /[\u1060-\u1097\u1033\u1034]|[\u1031][\u1000-\u1021]/.test(markdown);
    const hasPuncSpace = /\s+[၊။]/.test(markdown);
    const charsNoSpaces = markdown.replace(/\s+/g, "").length;
    const paragraphs = markdown
      .split(/\n{2,}/)
      .filter((p) => p.trim().length > 0).length;
    const hasA11yIssue =
      !/^#\s+/m.test(markdown) || /!\[\s*\]\(/g.test(markdown) || settings.fontSize < 14;
    return {
      hasMy,
      hasEn,
      hasSpellIssue: hasZawgyiHint || hasPuncSpace,
      charsNoSpaces,
      paragraphs,
      hasA11yIssue,
    };
  }, [markdown, settings.fontSize]);

  if (!editor) return null;

  const getSelectedText = () => {
    const { from, to, empty } = editor.state.selection;
    return empty ? "" : editor.state.doc.textBetween(from, to, " ").trim();
  };

  const handleInsertLink = () => {
    const prevUrl = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enter URL (https://…):", prevUrl ?? "https://");
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().setLink({ href: url.trim() }).run();
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        if (replaceImagePosRef.current !== null) {
          editor
            .chain()
            .focus()
            .setNodeSelection(replaceImagePosRef.current)
            .setImage({ src: reader.result })
            .run();
          replaceImagePosRef.current = null;
        } else {
          editor.chain().focus().setImage({ src: reader.result }).run();
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const updateSelectedImageAttrs = (
    pos: number | undefined,
    patch: Record<string, unknown>
  ) => {
    if (pos === undefined) return;
    const node = editor.state.doc.nodeAt(pos);
    if (!node || node.type.name !== "image") return;
    editor
      .chain()
      .focus()
      .setNodeSelection(pos)
      .updateAttributes("image", { ...node.attrs, ...patch })
      .run();
  };

  const handleRemoveImageBg = (pos: number | undefined, imgEl?: HTMLImageElement) => {
    if (pos === undefined || !imgEl) return;
    const canvas = document.createElement("canvas");
    canvas.width = imgEl.naturalWidth || imgEl.width;
    canvas.height = imgEl.naturalHeight || imgEl.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    updateSelectedImageAttrs(pos, { src: canvas.toDataURL("image/png") });
  };

  const handleAddComment = () => {
    const sel = getSelectedText();
    const quote = sel ? sel.slice(0, 80) : docTitle;
    const note = window.prompt("Add Review Comment:", "");
    if (!note || !note.trim()) return;
    const next: DocComment = {
      id: `cmt-${Date.now()}`,
      quote,
      text: note.trim(),
      author: authorName || "Editor",
      createdAt: Date.now(),
      resolved: false,
    };
    onChangeComments([next, ...comments]);
    setShowComments(true);
  };

  const handleSpeakSelectionOrDoc = async () => {
    const sel = getSelectedText();
    const text = sel || markdown.replace(/[#>*_`~-]/g, " ").trim();
    if (!text) return;
    await stopSpeakingNative();
    const ok = await speakTextNative(
      text,
      settings.ttsRate,
      settings.ttsVoice
    ).catch(() => false);
    if (!ok && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(
        new SpeechSynthesisUtterance(text.slice(0, 4000))
      );
    }
  };

  const runDictionaryPopupSearch = useCallback(
    async (rawWord: string, targetPack = "all") => {
      const word = rawWord.trim().replace(/^["'“”‘’()[\].,;:!?]+|["'“”‘’()[\].,;:!?]+$/g, "");
      if (!word) return;
      // Immediately clear mini-toolbar & context menu so they NEVER overlap the dictionary card
      setMiniBarPos(null);
      setCtxMenu(null);
      setLookupDialog({
        title: `Dictionary`,
        kind: "dict",
        query: word,
        packFilter: targetPack,
        myanmarPos: null,
        entries: [],
        synonyms: [],
        loading: true,
      });
      try {
        const [entries, syns, myPos] = await Promise.all([
          lookupDictionary(word, targetPack, 12),
          lookupSynonyms(word),
          import("../services/myanmarNlp")
            .then(({ getMyanmarPosTag }) => getMyanmarPosTag(word) ?? null)
            .catch(() => null),
        ]);
        const enriched = entries.map((e, idx) =>
          idx === 0 && syns.length > 0 && e.synonyms.length === 0
            ? { ...e, synonyms: syns }
            : e
        );
        setLookupDialog({
          title: `Dictionary`,
          kind: "dict",
          query: word,
          packFilter: targetPack,
          myanmarPos: myPos,
          entries: enriched,
          synonyms: syns,
          loading: false,
        });
      } catch {
        setLookupDialog({
          title: `Dictionary`,
          kind: "dict",
          query: word,
          packFilter: targetPack,
          myanmarPos: null,
          entries: [],
          synonyms: [],
          loading: false,
          body: "No offline definition found for this selection.",
        });
      }
    },
    []
  );

  const handleDefineSelection = async () => {
    const word = getSelectedText().split(/\s+/)[0];
    if (!word) return;
    await runDictionaryPopupSearch(word, "all");
  };

  const handleSynonymsSelection = async () => {
    const word = getSelectedText()
      .split(/\s+/)[0]
      ?.replace(/^["'“”‘’()[\].,;:!?]+|["'“”‘’()[\].,;:!?]+$/g, "");
    if (!word) return;
    setMiniBarPos(null);
    setCtxMenu(null);
    const offlineSyns = await lookupSynonyms(word);
    if (offlineSyns.length > 0) {
      setLookupDialog({
        title: `Synonyms for “${word}”`,
        kind: "synonyms",
        query: word,
        synonyms: offlineSyns,
        body: offlineSyns.join(", "),
      });
      return;
    }
    setLookupDialog({
      title: `Synonyms for “${word}”`,
      kind: "synonyms",
      query: word,
      synonyms: [],
      body: "No offline synonyms found in WordNet for this word.",
    });
  };

  const handleApplyTableStyle = (styleId: TableStylePreset) => {
    const syncAll = Boolean(layout.syncAllTablesStyle);
    const fallbackStyle = layout.tableStyle || "classic";
    const tbl = findParentTablePos(editor);
    const tr = editor.state.tr;
    if (syncAll) {
      let changed = false;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "table") {
          tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            tableStyle: styleId,
          });
          changed = true;
        }
      });
      if (changed) editor.view.dispatch(tr);
      onChangeLayout({ tableStyle: styleId });
    } else if (tbl) {
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "table" && pos !== tbl.pos && !node.attrs.tableStyle) {
          tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            tableStyle: fallbackStyle,
          });
        }
      });
      tr.setNodeMarkup(tbl.pos, undefined, {
        ...tbl.attrs,
        tableStyle: styleId,
      });
      editor.view.dispatch(tr);
    }
  };

  const handleToggleTableFlag = (
    flag: "bandedRows" | "bandedCols" | "firstColBold" | "totalRow"
  ) => {
    const tbl = findParentTablePos(editor);
    if (!tbl) return;
    const cur =
      flag === "bandedRows"
        ? tbl.attrs.bandedRows !== false
        : Boolean(tbl.attrs[flag]);
    const nextVal = !cur;
    const tr = editor.state.tr;
    if (layout.syncAllTablesStyle) {
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "table") {
          tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            [flag]: nextVal,
          });
        }
      });
    } else {
      tr.setNodeMarkup(tbl.pos, undefined, {
        ...tbl.attrs,
        [flag]: nextVal,
      });
    }
    editor.view.dispatch(tr);
  };

  const handleInsertStyledTable = (req: TableInsertRequest) => {
    if (layout.syncAllTablesStyle) {
      onChangeLayout({ tableStyle: req.styleId });
    }
    if (req.htmlTemplate) {
      const tagged = req.htmlTemplate.includes("data-table-style")
        ? req.htmlTemplate
        : req.htmlTemplate.replace(
            /<table\b/i,
            `<table data-table-style="${req.styleId}" data-banded-rows="${req.bandedRows ? "true" : "false"}"`
          );
      editor.chain().focus().insertContent(tagged).run();
      return;
    }
    const rCount = Math.max(1, Math.min(30, req.rows));
    const cCount = Math.max(1, Math.min(12, req.cols));
    let bodyHtml = "";
    for (let r = 0; r < rCount; r++) {
      const isHdr = req.withHeaderRow && r === 0;
      const cellTag = isHdr ? "th" : "td";
      const cells = Array.from({ length: cCount }, (_, c) =>
        isHdr ? `<${cellTag}><p>Column ${c + 1}</p></${cellTag}>` : `<${cellTag}><p></p></${cellTag}>`
      ).join("");
      bodyHtml += `<tr>${cells}</tr>`;
    }
    const html = `<table data-table-style="${req.styleId}" data-banded-rows="${req.bandedRows ? "true" : "false"}"><tbody>${bodyHtml}</tbody></table>`;
    editor.chain().focus().insertContent(html).run();
  };

  const handleSetCellShading = (color: string | null) => {
    editor
      .chain()
      .focus()
      .updateAttributes("tableCell", { backgroundColor: color })
      .updateAttributes("tableHeader", { backgroundColor: color })
      .run();
  };

  const handleSetTableBorders = (preset: string) => {
    const tbl = findParentTablePos(editor);
    if (!tbl) return;
    const tr = editor.state.tr.setNodeMarkup(tbl.pos, undefined, {
      ...tbl.attrs,
      tableBorders: preset === "all" ? null : preset,
    });
    editor.view.dispatch(tr);
  };

  const handleSetTableAutoFit = (mode: "window" | "contents" | "fixed") => {
    const tbl = findParentTablePos(editor);
    if (!tbl) return;
    const tr = editor.state.tr.setNodeMarkup(tbl.pos, undefined, {
      ...tbl.attrs,
      autoFit: mode,
    });
    editor.view.dispatch(tr);
  };

  const handleToggleRepeatHeader = () => {
    const tbl = findParentTablePos(editor);
    if (!tbl) return;
    const cur = tbl.attrs.repeatHeader !== false;
    const tr = editor.state.tr.setNodeMarkup(tbl.pos, undefined, {
      ...tbl.attrs,
      repeatHeader: !cur,
    });
    editor.view.dispatch(tr);
  };

  const handleInsertTableFormula = (formula: string) => {
    const val = evaluateTableFormula(formula, editor);
    editor.chain().focus().insertContent(val).run();
  };

  const handleSortTable = (desc = false) => {
    sortActiveTableByColumn(editor, desc);
  };

  const handleConvertTableToText = () => {
    const res = extractActiveTableWithBounds(editor, "\t");
    if (!res) return;
    const html = res.text
      .split("\n")
      .map((line) => `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`)
      .join("");
    editor
      .chain()
      .focus()
      .deleteRange({ from: res.pos, to: res.pos + res.size })
      .insertContent(html)
      .run();
  };

  const handleApplyFindReplaceFormatting = (opts: {
    findText: string;
    replaceText: string;
    matchMark: "any" | "bold" | "italic" | "highlight";
    applyBold: boolean;
    applyItalic: boolean;
    applyHighlight: boolean;
    applyColor: string;
  }) => {
    const matches: { from: number; to: number; text: string }[] = [];
    const targetLower = opts.findText.trim().toLowerCase();
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      const hasMark =
        opts.matchMark === "any" ||
        node.marks.some(
          (m) =>
            (opts.matchMark === "bold" && m.type.name === "bold") ||
            (opts.matchMark === "italic" && m.type.name === "italic") ||
            (opts.matchMark === "highlight" && m.type.name === "highlight")
        );
      if (!hasMark) return;
      if (!targetLower) {
        matches.push({ from: pos, to: pos + node.text.length, text: node.text });
        return;
      }
      const txtLower = node.text.toLowerCase();
      let idx = txtLower.indexOf(targetLower);
      while (idx !== -1) {
        matches.push({
          from: pos + idx,
          to: pos + idx + targetLower.length,
          text: node.text.slice(idx, idx + targetLower.length),
        });
        idx = txtLower.indexOf(targetLower, idx + targetLower.length);
      }
    });

    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      const ch = editor.chain().setTextSelection({ from: m.from, to: m.to });
      if (opts.replaceText.trim()) {
        ch.insertContent(opts.replaceText);
      }
      if (opts.applyBold) ch.setBold();
      if (opts.applyItalic) ch.setItalic();
      if (opts.applyHighlight) ch.setHighlight({ color: "#fef08a" });
      if (opts.applyColor) ch.setColor(opts.applyColor);
      ch.run();
    }
  };

  const handleInsertToc = () => {
    setShowTocStudio(true);
  };

  const handleInsertOrUpdateToc = (tocHtml: string, replaceExisting: boolean) => {
    if (replaceExisting) {
      let existingRange: { from: number; to: number } | null = null;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "blockquote" && node.attrs?.tocBlock === "true") {
          existingRange = { from: pos, to: pos + node.nodeSize };
          return false;
        }
        return true;
      });
      if (existingRange) {
        editor
          .chain()
          .focus()
          .deleteRange(existingRange)
          .insertContentAt((existingRange as { from: number }).from, tocHtml)
          .run();
        emitCuteToast("success", "Table of Contents updated! ✨");
        return;
      }
    }
    editor.chain().focus().insertContent(tocHtml).run();
    emitCuteToast("success", "Table of Contents inserted! ✨");
  };

  const handleInsertFootnote = () => {
    setNoteStudioKind("footnote");
  };

  const handleInsertEndnote = () => {
    setNoteStudioKind("endnote");
  };

  const renumberDocumentHtmlNotes = (
    rawHtml: string,
    fnStyle: NoteNumberStyle,
    enStyle: NoteNumberStyle
  ): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${rawHtml}</div>`, "text/html");
    const root = doc.body.firstElementChild as HTMLElement | null;
    if (!root) return rawHtml;

    let fnIdx = 0;
    let enIdx = 0;
    const idToMarker = new Map<string, string>();

    root.querySelectorAll("sup[data-note-ref]").forEach((sup) => {
      const id = sup.getAttribute("data-note-ref") || "";
      const kind = sup.getAttribute("data-note-kind") === "endnote" ? "endnote" : "footnote";
      const marker =
        kind === "footnote"
          ? formatNoteMarker(++fnIdx, fnStyle)
          : formatNoteMarker(++enIdx, enStyle);
      idToMarker.set(id, marker);
      sup.textContent = `[${marker}]`;
    });

    let fallbackFn = 0;
    let fallbackEn = 0;
    root.querySelectorAll("p[data-note-item]").forEach((p) => {
      const id = p.getAttribute("data-note-id") || "";
      const kind = p.getAttribute("data-note-item") === "endnote" ? "endnote" : "footnote";
      const marker =
        idToMarker.get(id) ??
        (kind === "footnote"
          ? formatNoteMarker(++fallbackFn, fnStyle)
          : formatNoteMarker(++fallbackEn, enStyle));
      const strong = p.querySelector("strong");
      if (strong) {
        strong.textContent = `[${marker}]`;
      }
    });

    return root.innerHTML;
  };

  const insertStructuredNote = (kind: NoteKind, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const existing = parseDocumentNotes(editor.getHTML(), markdown);
    const sameKindCount = existing.filter((n) => n.kind === kind).length;
    const fnStyle = (layout.footnoteNumberStyle || "arabic") as NoteNumberStyle;
    const enStyle = (layout.endnoteNumberStyle || "roman") as NoteNumberStyle;
    const marker = formatNoteMarker(
      sameKindCount + 1,
      kind === "footnote" ? fnStyle : enStyle
    );
    const noteId = `${kind === "footnote" ? "fn" : "en"}-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const escaped = clean
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    editor
      .chain()
      .focus()
      .insertContent(
        `<sup data-note-ref="${noteId}" data-note-kind="${kind}" class="doc-note-ref kind-${kind}">[${marker}]</sup>`
      )
      .run();

    const endPos = editor.state.doc.content.size;
    const curTxt = editor.getText();
    const needsEndnoteHeading = kind === "endnote" && !/\bEndnotes\b/.test(curTxt);
    const needsFootnoteHeading = kind === "footnote" && sameKindCount === 0 && !/\bFootnotes\b/.test(curTxt);
    const headerBlock = needsEndnoteHeading
      ? "<h3>Endnotes</h3>"
      : needsFootnoteHeading
      ? `<hr /><p><small><em>Footnotes</em></small></p>`
      : "";
    editor
      .chain()
      .insertContentAt(
        endPos,
        `${headerBlock}<p data-note-item="${kind}" data-note-id="${noteId}" class="doc-note-item kind-${kind}"><small><strong>[${marker}]</strong> ${escaped}</small></p>`
      )
      .run();
    emitCuteToast("success", `${kind === "footnote" ? "Footnote" : "Endnote"} [${marker}] inserted ✨`);
  };

  const updateStructuredNoteText = (noteId: string, kind: NoteKind, nextText: string) => {
    const clean = nextText.trim();
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${editor.getHTML()}</div>`, "text/html");
    const root = doc.body.firstElementChild as HTMLElement | null;
    if (!root) return;
    let updated = false;
    const byId = root.querySelector(`p[data-note-id="${noteId}"]`);
    if (byId) {
      const strong = byId.querySelector("strong");
      const markerText = strong?.textContent || `[${noteId}]`;
      byId.innerHTML = `<small><strong>${markerText}</strong> ${clean.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</small>`;
      updated = true;
    } else {
      // Legacy fallback: match paragraph starting with [n] or [en]
      root.querySelectorAll("p").forEach((p) => {
        if (updated) return;
        const txt = (p.textContent || "").trim();
        const prefix = kind === "endnote" ? `[e${noteId.replace(/^legacy-en-/, "")}]` : `[${noteId.replace(/^legacy-fn-/, "")}]`;
        if (txt.startsWith(prefix)) {
          p.innerHTML = `<small><strong>${prefix}</strong> ${clean.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</small>`;
          updated = true;
        }
      });
    }
    if (updated) {
      editor.commands.setContent(root.innerHTML, true);
      emitCuteToast("success", "Note updated ✨");
    }
  };

  const deleteStructuredNote = (noteId: string, kind: NoteKind) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${editor.getHTML()}</div>`, "text/html");
    const root = doc.body.firstElementChild as HTMLElement | null;
    if (!root) return;
    root.querySelectorAll(`sup[data-note-ref="${noteId}"]`).forEach((el) => el.remove());
    root.querySelectorAll(`p[data-note-id="${noteId}"]`).forEach((el) => el.remove());
    // Also clean legacy matching text if needed
    if (noteId.startsWith("legacy-")) {
      const token =
        kind === "endnote"
          ? `[e${noteId.replace(/^legacy-en-/, "")}]`
          : `[${noteId.replace(/^legacy-fn-/, "")}]`;
      root.querySelectorAll("sup").forEach((s) => {
        if ((s.textContent || "").trim() === token) s.remove();
      });
      root.querySelectorAll("p").forEach((p) => {
        if ((p.textContent || "").trim().startsWith(token)) p.remove();
      });
    }
    const fnStyle = (layout.footnoteNumberStyle || "arabic") as NoteNumberStyle;
    const enStyle = (layout.endnoteNumberStyle || "roman") as NoteNumberStyle;
    editor.commands.setContent(renumberDocumentHtmlNotes(root.innerHTML, fnStyle, enStyle), true);
    emitCuteToast("info", "Note removed & re-numbered");
  };

  const convertAllNotesKind = (fromKind: NoteKind, toKind: NoteKind) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${editor.getHTML()}</div>`, "text/html");
    const root = doc.body.firstElementChild as HTMLElement | null;
    if (!root) return;
    root.querySelectorAll(`sup[data-note-kind="${fromKind}"]`).forEach((el) => {
      el.setAttribute("data-note-kind", toKind);
      el.className = `doc-note-ref kind-${toKind}`;
    });
    root.querySelectorAll(`p[data-note-item="${fromKind}"]`).forEach((el) => {
      el.setAttribute("data-note-item", toKind);
      el.className = `doc-note-item kind-${toKind}`;
    });
    const fnStyle = (layout.footnoteNumberStyle || "arabic") as NoteNumberStyle;
    const enStyle = (layout.endnoteNumberStyle || "roman") as NoteNumberStyle;
    editor.commands.setContent(renumberDocumentHtmlNotes(root.innerHTML, fnStyle, enStyle), true);
    emitCuteToast(
      "success",
      `Converted all ${fromKind}s → ${toKind}s ✨`
    );
  };

  const renumberAllDocumentNotes = () => {
    const fnStyle = (layout.footnoteNumberStyle || "arabic") as NoteNumberStyle;
    const enStyle = (layout.endnoteNumberStyle || "roman") as NoteNumberStyle;
    const nextHtml = renumberDocumentHtmlNotes(editor.getHTML(), fnStyle, enStyle);
    editor.commands.setContent(nextHtml, true);
    emitCuteToast("success", "All footnotes & endnotes re-numbered ✨");
  };

  const handleInsertCallout = () => {
    editor
      .chain()
      .focus()
      .insertContent(
        `<blockquote><p><strong>Text Box / Note:</strong> Write an important highlight or tip here.</p></blockquote>`
      )
      .run();
  };

  const handleToggleFormatPainter = () => {
    if (formatPainterActive) {
      setFormatPainterActive(false);
      return;
    }
    copiedFormatRef.current = {
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      color: editor.getAttributes("textStyle").color as string | undefined,
    };
    setFormatPainterActive(true);
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(editor.getHTML());
    } catch {
      // ignore
    }
  };

  const handleInsertDiagram = (
    kind: "smartart" | "chart" | "shape" | "wordart" | "caption" | "bookmark"
  ) => {
    if (kind === "wordart") {
      const txt = window.prompt("WordArt Heading Text:", "Creative Studio");
      if (!txt) return;
      editor
        .chain()
        .focus()
        .insertContent(`<h1 style="text-align:center">✨ ${txt} ✨</h1>`)
        .run();
    } else if (kind === "caption") {
      const cap = window.prompt(
        "Figure / Table Caption:",
        "Figure 1: Manuscript Overview"
      );
      if (!cap) return;
      editor
        .chain()
        .focus()
        .insertContent(`<p style="text-align:center"><em>${cap}</em></p>`)
        .run();
    } else if (kind === "bookmark") {
      const bm = window.prompt("Bookmark Name:", "section-key");
      if (!bm) return;
      editor
        .chain()
        .focus()
        .insertContent(`<p><strong>🔖 [${bm}]</strong></p>`)
        .run();
    } else if (kind === "smartart") {
      editor
        .chain()
        .focus()
        .insertContent(
          `<blockquote><p><strong>Process Diagram:</strong> [Draft] → [AI Review] → [Grammar & NLP] → [Publish EPUB/PDF]</p></blockquote>`
        )
        .run();
    } else if (kind === "chart") {
      editor
        .chain()
        .focus()
        .insertContent(
          `<table><thead><tr><th>Section</th><th>Target Words</th><th>Progress</th></tr></thead><tbody><tr><td>Chapter 1</td><td>1,500</td><td>█████ 100%</td></tr><tr><td>Chapter 2</td><td>2,000</td><td>███░░ 60%</td></tr></tbody></table>`
        )
        .run();
    } else {
      editor
        .chain()
        .focus()
        .insertContent(
          `<blockquote><p>⬡ <strong>Shape Callout</strong> — Add framed concept notes here.</p></blockquote>`
        )
        .run();
    }
  };

  const handleRunAccessibilityCheck = () => {
    const issuesList: string[] = [];
    if (!docTitle.trim()) issuesList.push("Document is missing a title.");
    if (!/^#\s+/m.test(markdown)) {
      issuesList.push(
        "No Heading 1 (#) found — add a top-level heading for screen readers."
      );
    }
    const missingAlt = /!\[\s*\]\(/g.test(markdown);
    if (missingAlt) {
      issuesList.push("One or more images are missing Alt Text descriptions.");
    }
    if (settings.fontSize < 14) {
      issuesList.push(
        "Font size is under 14px — consider increasing for readability."
      );
    }
    if (issuesList.length === 0) {
      issuesList.push(
        "All checks passed! Headings, Alt Text, and Font Size are accessible."
      );
    }
    setAccessibilityReport(issuesList);
  };

  const handleAutoLinkInlineCitations = useCallback(() => {
    if (!editor) return;
    const rawHtml = editor.getHTML();
    const { html, matchedIds, unmatchedRefs } = linkInlineCitationsInHtml(rawHtml, citations);
    if (html !== rawHtml) {
      editor.commands.setContent(html, true);
    }
    if (unmatchedRefs.length > 0 && onUpdateCitations) {
      setLookupDialog({
        title: `Inline Citations Linked (${matchedIds.length} matched)`,
        body:
          unmatchedRefs.length > 0
            ? `Linked ${matchedIds.length} known references.\nUnmatched inline references (click them in the document or use Citations panel to add):\n• ${unmatchedRefs.join("\n• ")}`
            : `All ${matchedIds.length} inline citations linked successfully!`,
      });
    }
  }, [editor, citations, onUpdateCitations]);

  useEffect(() => {
    const onAutoLinkEvt = () => handleAutoLinkInlineCitations();
    window.addEventListener("inkwell:link-inline-citations", onAutoLinkEvt);
    return () => window.removeEventListener("inkwell:link-inline-citations", onAutoLinkEvt);
  }, [handleAutoLinkInlineCitations]);

  const recomputeLivePagination = useCallback(() => {
    if (!editor || editor.isDestroyed) return;
    if (layout.viewMode !== "print" || layout.multiplePages) {
      if (lastPageSigRef.current !== "off") {
        lastPageSigRef.current = "off";
        liveBreaksRef.current = [];
        livePagesRef.current = [];
        editor.view.dispatch(
          editor.state.tr.setMeta(livePaginationKey, { breaks: [], lastPageSpacerPx: 0 })
        );
      }
      return;
    }

    const baseGeom = computePageGeometry(layout);
    const zoomFactor = Math.max(0.5, zoom / 100);

    const measureElBox = (el: HTMLElement): { h: number; mt: number; mb: number } => {
      const cs = window.getComputedStyle(el);
      const mt = parseFloat(cs.marginTop) || 0;
      const mb = parseFloat(cs.marginBottom) || 0;
      let widgetH = 0;
      const bands = el.querySelectorAll?.(".pm-page-break-band");
      if (bands && bands.length > 0) {
        bands.forEach((b) => {
          widgetH += (b as HTMLElement).offsetHeight || 0;
        });
      }
      const rawH = el.offsetHeight || Math.round(el.getBoundingClientRect().height / zoomFactor);
      const netH = Math.max(20, rawH - widgetH);
      return { h: netH, mt, mb };
    };

    const measureParaLineSlices = (
      pEl: HTMLElement,
      node: Parameters<typeof editor.state.doc.forEach>[0] extends (n: infer N, ...a: never[]) => void ? N : never,
      offset: number
    ): { pos: number; heightPx: number }[] | undefined => {
      const textLen = node.textContent.length;
      if (textLen < 45) return undefined;
      const cs = window.getComputedStyle(pEl);
      const fallbackLineH = Math.max(18, parseFloat(cs.lineHeight) || settings.fontSize * settings.lineHeight);
      const slices: { pos: number; heightPx: number }[] = [];
      let lastTop: number | null = null;

      try {
        // Sample positions along text children inside the paragraph to detect exact visual line starts
        const startContentPos = offset + 1;
        const endContentPos = offset + node.nodeSize - 1;
        const step = textLen > 900 ? 12 : textLen > 300 ? 6 : 3;
        let lastPos = startContentPos;

        for (let p = startContentPos; p < endContentPos; p += step) {
          const coords = editor.view.coordsAtPos(p);
          const normTop = Math.round(coords.top / zoomFactor);
          const normH = Math.max(fallbackLineH * 0.75, (coords.bottom - coords.top) / zoomFactor);
          if (lastTop === null || normTop - lastTop >= fallbackLineH * 0.55) {
            // Refine backward to the very first character on this new visual line
            let lineStart = p;
            if (lastTop !== null && p > lastPos) {
              for (let q = Math.max(lastPos + 1, p - step + 1); q < p; q++) {
                const qc = editor.view.coordsAtPos(q);
                if (Math.round(qc.top / zoomFactor) - lastTop >= fallbackLineH * 0.55) {
                  lineStart = q;
                  break;
                }
              }
            }
            slices.push({ pos: lineStart, heightPx: Math.max(fallbackLineH, normH) });
            lastTop = normTop;
          }
          lastPos = p;
        }
      } catch {
        return undefined;
      }
      return slices.length > 1 ? slices : undefined;
    };

    // Collect lightweight immutable ProseMirror node snapshots (O(N) JS walk, ZERO DOM reads!)
    const snapshots: DocBlockSnapshot[] = [];
    const nodeByIndex: (Parameters<typeof editor.state.doc.forEach>[0] extends (n: infer N, ...a: never[]) => void ? N : never)[] = [];
    const selPos = editor.state.selection.from;
    let focusBlockIndex = 0;
    let curSecAtSel = 1;
    let blockIdx = 0;

    editor.state.doc.forEach((node, offset) => {
      const endPos = offset + node.nodeSize;
      if (offset <= selPos) {
        focusBlockIndex = blockIdx;
        if (offset < selPos && node.type.name === "sectionBreak") {
          curSecAtSel += 1;
        }
      }
      nodeByIndex.push(node);
      snapshots.push({
        nodeRef: node,
        pos: offset,
        endPos,
        nodeType: node.type.name,
        textContent: node.textContent,
        attrs: (node.attrs ?? {}) as Record<string, unknown>,
        childCount: node.childCount,
      });
      blockIdx++;
    });

    // Enable native browser CSS content-visibility virtualization on large (>120-block) manuscripts
    const paperEl = editor.view.dom.closest(".paper-page-sheet") as HTMLElement | null;
    applyDocumentVirtualization(paperEl, snapshots.length);

    // Run Incremental Pagination: WeakMap O(1) cache hits for all unchanged blocks + prefix reuse!
    const paginator = paginatorRef.current ?? new IncrementalPaginationEngine();
    paginatorRef.current = paginator;

    const { result, telemetry } = paginator.paginateIncremental({
      snapshots,
      docTitle,
      layout,
      fontSize: settings.fontSize,
      lineHeight: settings.lineHeight,
      zoom,
      focusBlockIndex,
      measureDomBlock: (snap, idx) => {
        const dom = editor.view.nodeDOM(snap.pos);
        if (!(dom instanceof HTMLElement)) return null;
        const box = measureElBox(dom);
        const pmNode = nodeByIndex[idx];

        let children: MeasurableBlock[] | undefined;
        if ((snap.nodeType === "bulletList" || snap.nodeType === "orderedList") && pmNode && pmNode.childCount > 1) {
          children = [];
          let childPos = snap.pos + 1;
          pmNode.forEach((liNode) => {
            const liDom = editor.view.nodeDOM(childPos);
            const liBox =
              liDom instanceof HTMLElement
                ? measureElBox(liDom)
                : { h: Math.max(22, Math.round(settings.fontSize * settings.lineHeight)), mt: 0, mb: 4 };
            const liTxt = liNode.textContent.trim();
            children!.push({
              pos: childPos,
              endPos: childPos + liNode.nodeSize,
              heightPx: liBox.h,
              marginTopPx: liBox.mt,
              marginBottomPx: liBox.mb,
              nodeType: liNode.type.name,
              previewText: liTxt.slice(0, 90),
              wordCount: liTxt ? liTxt.split(/\s+/).length : 0,
            });
            childPos += liNode.nodeSize;
          });
        }

        let lineSlices: { pos: number; heightPx: number }[] | undefined;
        if (
          snap.nodeType === "paragraph" &&
          pmNode &&
          box.h > baseGeom.contentHeightPx * 0.82
        ) {
          lineSlices = measureParaLineSlices(dom, pmNode, snap.pos);
        }

        return {
          heightPx: box.h,
          marginTopPx: box.mt,
          marginBottomPx: box.mb,
          children,
          lineSlices,
        };
      },
    });

    onPaginationTelemetryRef.current?.(telemetry);
    liveBreaksRef.current = result.breaks;
    livePagesRef.current = result.pages;

    setLivePageCount((prev) => (prev === result.totalPages ? prev : result.totalPages));

    // Track active page and section at cursor position
    const curPage = resolveActivePageAtPos(selPos, result.breaks);
    setActivePageNum((prev) => (prev === curPage ? prev : curPage));
    setActiveSectionIndex((prev) => (prev === curSecAtSel ? prev : curSecAtSel));

    // Emit live pages to ManuscriptSidebar Pages tab ONLY when page summary actually changes
    const pagesEmitSig = `${result.totalPages}|${curPage}|${result.pages.map((p) => `${p.pageNumber}:${p.wordCount}`).join(",")}`;
    if (pagesEmitSig !== lastPagesEmitSigRef.current) {
      lastPagesEmitSigRef.current = pagesEmitSig;
      const curSel = editor.state.selection;
      const isImgSel = curSel instanceof NodeSelection && curSel.node.type.name === "image";
      const ctxKind: InspectorContextKind = isImgSel
        ? "image"
        : editor.isActive("table")
        ? "table"
        : editor.isActive("blockquote")
        ? "shape"
        : "text";
      onSelCtxRef.current?.({
        kind: ctxKind,
        hasSelection: !curSel.empty,
        selectedText: curSel.empty
          ? ""
          : editor.state.doc.textBetween(curSel.from, curSel.to, " "),
        inTable: editor.isActive("table"),
        inBlockquote: editor.isActive("blockquote"),
        livePages: result.pages,
        activePageNumber: curPage,
      });
    }

    const sig =
      result.breaks.map((b) => `${b.pos}:${b.pageNum}:${b.spacerHeightPx}:${b.nestedMode}`).join(",") +
      `|tail:${result.lastPageSpacerPx}|${result.totalPages}|${layout.paperSize}|${layout.customPaperWidth ?? ""}|${layout.customPaperHeight ?? ""}|${layout.margins}|${layout.orientation}|${layout.headerText}|${layout.footerText}|${layout.oddHeaderText ?? ""}|${layout.evenHeaderText ?? ""}|${Boolean(layout.differentOddEvenPages)}|${layout.pageNumberStyle}|${layout.showHeader}|${layout.showFooter}|${layout.showPageNumbers}|${layout.differentFirstPage}`;
    if (sig === lastPageSigRef.current) return;
    lastPageSigRef.current = sig;

    editor.view.dispatch(
      editor.state.tr.setMeta(livePaginationKey, {
        breaks: result.breaks,
        lastPageSpacerPx: result.lastPageSpacerPx,
      })
    );

    // When pressing Enter / typing pushes the cursor onto a brand-new page, smoothly keep caret in view
    const prevPage = prevActivePageRef.current;
    prevActivePageRef.current = curPage;
    if (curPage > prevPage && editor.isFocused) {
      window.requestAnimationFrame(() => {
        if (!editor.isDestroyed) {
          editor.view.dispatch(editor.state.tr.scrollIntoView());
        }
      });
    }

    // If we just came back from Multiple Pages overview by clicking a specific page, scroll straight to it
    if (pendingJumpPageRef.current !== null) {
      const targetPg = pendingJumpPageRef.current;
      pendingJumpPageRef.current = null;
      window.requestAnimationFrame(() => {
        window.dispatchEvent(new CustomEvent("inkwell:jump-page", { detail: targetPg }));
      });
    }
  }, [editor, docTitle, layout, settings.fontSize, settings.lineHeight, zoom]);

  const scheduleLivePagination = useCallback(
    (immediate = true) => {
      if (paginationTimerRef.current !== null) {
        window.clearTimeout(paginationTimerRef.current);
        paginationTimerRef.current = null;
      }
      const runNow = () => {
        if (paginationRafRef.current !== null) {
          window.cancelAnimationFrame(paginationRafRef.current);
        }
        paginationRafRef.current = window.requestAnimationFrame(() => {
          paginationRafRef.current = null;
          recomputeLivePagination();
        });
      };
      if (immediate) {
        runNow();
      } else {
        paginationTimerRef.current = window.setTimeout(() => {
          paginationTimerRef.current = null;
          runNow();
        }, 420);
      }
    },
    [recomputeLivePagination]
  );

  // Adaptive zero-thrash pagination: immediate next-frame on Enter/block add/delete, 140ms gentle debounce while typing letters
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    lastBlockCountRef.current = editor.state.doc.childCount;
    const onUpdate = () => {
      const curCount = editor.state.doc.childCount;
      const structuralChange = curCount !== lastBlockCountRef.current;
      lastBlockCountRef.current = curCount;
      scheduleLivePagination(structuralChange);
    };
    const onSel = () => {
      const pg = resolveActivePageAtPos(editor.state.selection.from, liveBreaksRef.current);
      setActivePageNum((prev) => (prev === pg ? prev : pg));
    };
    editor.on("update", onUpdate);
    editor.on("selectionUpdate", onSel);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && editor.view?.dom) {
      ro = new ResizeObserver(() => scheduleLivePagination(false));
      ro.observe(editor.view.dom);
    }
    scheduleLivePagination(true);
    const settleTimer = window.setTimeout(() => scheduleLivePagination(true), 220);

    return () => {
      editor.off("update", onUpdate);
      editor.off("selectionUpdate", onSel);
      ro?.disconnect();
      window.clearTimeout(settleTimer);
      if (paginationTimerRef.current !== null) {
        window.clearTimeout(paginationTimerRef.current);
        paginationTimerRef.current = null;
      }
      if (paginationRafRef.current !== null) {
        window.cancelAnimationFrame(paginationRafRef.current);
        paginationRafRef.current = null;
      }
    };
  }, [
    editor,
    scheduleLivePagination,
    docId,
    settings.fontSize,
    settings.lineHeight,
    settings.fontFamily,
    settings.myanmarFontFamily,
    layout,
  ]);

  // Show brief floating Page X of Y indicator when navigating pages in multi-page documents
  useEffect(() => {
    if (livePageCount <= 1 || layout.viewMode !== "print") return;
    setFloatingPageBadge(formatPageNumberLabel(activePageNum, livePageCount, layout.pageNumberStyle));
    if (badgeTimerRef.current !== null) window.clearTimeout(badgeTimerRef.current);
    badgeTimerRef.current = window.setTimeout(() => setFloatingPageBadge(null), 1600);
    return () => {
      if (badgeTimerRef.current !== null) window.clearTimeout(badgeTimerRef.current);
    };
  }, [activePageNum, livePageCount, layout.viewMode, layout.pageNumberStyle]);

  const { from, to, empty } = editor.state.selection;
  const hasSelection = !empty;
  const selectedText = hasSelection
    ? editor.state.doc.textBetween(from, to, " ")
    : "";
  const selectedWords = selectedText.trim()
    ? selectedText.trim().split(/\s+/).length
    : 0;
  const inTable = editor.isActive("table");

  const paginatedPages = useMemo(() => {
    if (
      (layout.multiplePages && layout.viewMode === "print") ||
      (layout.viewMode === "read" && readSpread === "book")
    ) {
      const htmlSrc = richHtml || editor.getHTML() || markdownToHtml(markdown);
      return paginateRichHtml(htmlSrc, docTitle, layout);
    }
    return [];
  }, [richHtml, markdown, editor, docTitle, layout, readSpread]);

  // Extract headings for Web Layout Sticky Outline & Reading Mode Navigation
  // Detects true headings, outlineLevel > 0, styled headings/titles, AND prominent short bold title paragraphs!
  const docOutlineHeadings = useMemo(() => {
    const out: { level: number; text: string; pos: number }[] = [];
    if (!editor || editor.isDestroyed) return out;
    const headingStyleIds = new Set([
      "title",
      "subtitle",
      "chapter-title",
      "blossom-heading",
      "section-kicker",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
    ]);
    editor.state.doc.descendants((node, pos) => {
      if (
        node.type.name === "heading" ||
        node.type.name === "paragraph" ||
        node.type.name === "blockquote"
      ) {
        const txt = node.textContent.trim();
        if (!txt) return;
        const sid = (node.attrs?.styleId as string | undefined) || "";
        const st = sid ? activeStyles.find((x) => x.id === sid) : undefined;
        let lvl =
          node.attrs?.outlineLevel != null && Number(node.attrs.outlineLevel) > 0
            ? Number(node.attrs.outlineLevel)
            : st && st.outlineLevel > 0
            ? st.outlineLevel
            : node.type.name === "heading"
            ? Number(node.attrs?.level || 1)
            : headingStyleIds.has(sid)
            ? sid === "title" || sid === "chapter-title"
              ? 1
              : 2
            : 0;

        // Fallback heuristic: short standalone bold/large title paragraphs (common in imported DOCX / Myanmar essays)
        if (lvl === 0 && node.type.name === "paragraph" && txt.length >= 2 && txt.length <= 120) {
          let allBold = true;
          let hasBigFont = false;
          let textNodes = 0;
          node.forEach((child) => {
            if (child.isText && child.text && child.text.trim().length > 0) {
              textNodes += 1;
              const marks = child.marks || [];
              const isB = marks.some((m) => m.type.name === "bold");
              if (!isB) allBold = false;
              const ts = marks.find((m) => m.type.name === "textStyle");
              const fs = ts?.attrs?.fontSize ? parseInt(String(ts.attrs.fontSize), 10) : 0;
              if (fs >= 18) hasBigFont = true;
            }
          });
          if (textNodes > 0 && (hasBigFont || (allBold && !/[။.!?]$/.test(txt) && txt.length <= 95))) {
            lvl = hasBigFont ? 1 : 2;
          }
        }

        if (lvl > 0) {
          out.push({ level: lvl, text: txt, pos });
        }
      }
    });
    return out;
  }, [editor, markdown, activeStyles]);

  // Reading Mode keyboard navigation (Esc to exit, Left/Right to flip book spread pages)
  useEffect(() => {
    if (layout.viewMode !== "read") return;
    const onReadKey = (e: KeyboardEvent) => {
      if (lookupDialog) {
        if (e.key === "Escape") setLookupDialog(null);
        return;
      }
      if (e.key === "Escape") {
        onChangeLayout({ viewMode: "print" });
        return;
      }
      if (readSpread === "book") {
        const maxSpread = Math.max(0, Math.ceil(paginatedPages.length / 2) - 1);
        if (e.key === "ArrowRight" || e.key === "PageDown") {
          e.preventDefault();
          setReadSpreadIndex((i) => Math.min(maxSpread, i + 1));
        } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
          e.preventDefault();
          setReadSpreadIndex((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener("keydown", onReadKey);
    return () => window.removeEventListener("keydown", onReadKey);
  }, [layout.viewMode, readSpread, paginatedPages.length, lookupDialog, onChangeLayout]);

  // Reset spread index when switching doc or exiting book mode
  useEffect(() => {
    setReadSpreadIndex(0);
    setReadProgressPct(0);
  }, [docId, layout.viewMode, readSpread]);

  const words = editor.storage.characterCount?.words() ?? 0;
  const chars = editor.storage.characterCount?.characters() ?? 0;
  const { charsNoSpaces, paragraphs, hasA11yIssue, hasSpellIssue, hasMy, hasEn } =
    fastDocMeta;
  const estimatedPages =
    layout.multiplePages && layout.viewMode === "print"
      ? Math.max(paginatedPages.length, 1)
      : Math.max(livePageCount, 1);
  const clampedActivePage = Math.max(1, Math.min(activePageNum, estimatedPages));
  const statusPageLabel = formatPageNumberLabel(
    clampedActivePage,
    estimatedPages,
    layout.pageNumberStyle
  );
  const pageNumberLabel = formatPageNumberLabel(
    estimatedPages,
    estimatedPages,
    layout.pageNumberStyle
  );

  const docLanguageLabel =
    hasMy && hasEn ? "MY + EN" : hasMy ? "Burmese (Unicode)" : "English";

  const activeTblNode = inTable ? findParentTablePos(editor) : null;
  const activeTableFlags: ActiveTableFlags = {
    tableStyle:
      (activeTblNode?.attrs?.tableStyle as TableStylePreset | undefined) ||
      layout.tableStyle,
    bandedRows: activeTblNode ? activeTblNode.attrs?.bandedRows !== false : true,
    bandedCols: Boolean(activeTblNode?.attrs?.bandedCols),
    firstColBold: Boolean(activeTblNode?.attrs?.firstColBold),
    totalRow: Boolean(activeTblNode?.attrs?.totalRow),
  };

  const readingPrefs = settings.preferences ?? {};
  const readingParaWidth = String(readingPrefs.readingParagraphWidth || "comfortable");
  const readingRulerOn = Boolean(readingPrefs.readingRuler);
  const focusLineOn = Boolean(readingPrefs.focusLine);
  const highlightParaOn = Boolean(readingPrefs.highlightCurrentParagraph);

  const customInk = (settings.customDocTextColor || "").trim();
  const baseBgStyle: React.CSSProperties =
    settings.docBackground === "dark"
      ? { background: "#18181b", color: customInk || "#f4f4f5" }
      : settings.docBackground === "sepia"
        ? { background: "#f4ecd8", color: customInk || "#3b2f1e" }
        : settings.docBackground === "warm"
          ? { background: "#fdf6e3", color: customInk || "#2c241b" }
          : settings.docBackground === "custom"
            ? {
                background: settings.customDocBackground || "#fff8f6",
                ...(customInk ? { color: customInk } : {}),
              }
            : settings.docBackground === "white" && layout.pageColor === "default"
              ? { background: "#ffffff", color: customInk || "#181c24" }
              : customInk
                ? { color: customInk }
                : {};

  const paperMetric = getPaperMetric(layout);
  const pageGeom = computePageGeometry(layout);
  const READ_THEME_STYLES: Record<
    "paper" | "sepia" | "sage" | "blossom" | "night",
    { bg: string; fg: string; canvasBg: string }
  > = {
    paper: { bg: "#ffffff", fg: "#181c24", canvasBg: "#f4f5f8" },
    sepia: { bg: "#f7efdc", fg: "#3b2f1e", canvasBg: "#ebe0c8" },
    sage: { bg: "#eef5ef", fg: "#1f3224", canvasBg: "#dfeadd" },
    blossom: { bg: "#fff5f8", fg: "#3b1d2e", canvasBg: "#fbe8ef" },
    night: { bg: "#17181d", fg: "#eceef2", canvasBg: "#0e0f13" },
  };
  const activeReadPalette = READ_THEME_STYLES[readTheme];

  const lineSpaceCfg = layout.lineSpacingConfig ?? {};
  const rawBreathBuf = lineSpaceCfg.myanmarExtraBuffer ?? 18;
  const myBreathBuffer = rawBreathBuf > 2 ? rawBreathBuf / 100 : rawBreathBuf;
  const effectiveLineHeight =
    lineSpaceCfg.myanmarAutoBreathing && hasMy
      ? Number(Math.min(3.2, settings.lineHeight + myBreathBuffer).toFixed(2))
      : settings.lineHeight;

  const docBgStyle = {
    ...baseBgStyle,
    ...(layout.viewMode === "read"
      ? { background: activeReadPalette.bg, color: activeReadPalette.fg }
      : {}),
    ...(layout.viewMode === "print"
      ? {
          width: `${pageGeom.pageWidthPx}px`,
          maxWidth: `${pageGeom.pageWidthPx}px`,
          minHeight: `${pageGeom.pageHeightPx}px`,
          "--sheet-w": `${pageGeom.pageWidthPx}px`,
          "--sheet-h": `${pageGeom.pageHeightPx}px`,
          "--sheet-pad-top": `${pageGeom.padTopPx}px`,
          "--sheet-pad-bottom": `${pageGeom.padBottomPx}px`,
          "--sheet-pad-left": `${pageGeom.padLeftPx}px`,
          "--sheet-pad-right": `${pageGeom.padRightPx}px`,
        }
      : {}),
    "--gutter-px": `${(layout.gutterWidthMm ?? 0) * 2.5}px`,
    "--bleed-px": `${(layout.bleedMm ?? 0) * 3}px`,
    "--baseline-grid-px": `${lineSpaceCfg.baselineGridPx ?? 24}px`,
    "--my-breath-lh": String(effectiveLineHeight),
  } as React.CSSProperties;

  const paperClass = [
    "paper-sheet",
    layout.viewMode === "web"
      ? `paper-web web-vp-${webViewport} web-surf-${webSurface}`
      : layout.viewMode === "read"
        ? `paper-read read-theme-${readTheme} width-${settings.pageWidth}`
        : `paper-print-strict paper-${layout.paperSize}`,
    `margin-${layout.margins}`,
    layout.orientation === "landscape" ? "paper-landscape" : "",
    layout.mirrorMargins ? "margin-mirror" : "",
    layout.autoNumberChapters ? "auto-number-chapters" : "",
    layout.printCropMarks ? "print-crop-marks" : "",
    layout.hyphenation ? "hyphenation-on" : "",
    (layout.gutterWidthMm ?? 0) > 0 ? "has-gutter" : "",
    lineSpaceCfg.showBaselineGrid ? "baseline-grid-on" : "",
    lineSpaceCfg.myanmarAutoBreathing ? "myanmar-auto-breathing" : "",
    lineSpaceCfg.dontAddSpaceSameStyle ? "dont-add-same-style" : "",
    `page-bg-${layout.pageColor}`,
    `page-border-${layout.pageBorder}`,
    `tbl-style-${layout.tableStyle}`,
    layout.showLineNumbers ? "show-line-numbers" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const styleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!editor) return counts;
    editor.state.doc.descendants((node) => {
      if (
        node.type.name === "paragraph" ||
        node.type.name === "heading" ||
        node.type.name === "blockquote" ||
        node.type.name === "codeBlock"
      ) {
        const sid =
          (node.attrs?.styleId as string | undefined) ??
          (node.type.name === "heading"
            ? `h${node.attrs?.level || 1}`
            : node.type.name === "blockquote"
            ? "quote"
            : node.type.name === "codeBlock"
            ? "code"
            : "normal");
        counts[sid] = (counts[sid] || 0) + 1;
      }
    });
    return counts;
  }, [editor, markdown]);

  const handleSelectStyleInstances = useCallback(
    (styleId: string) => {
      if (!editor) return;
      const stDef = activeStyles.find((s) => s.id === styleId);
      const ranges: { from: number; to: number }[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (
          node.type.name === "paragraph" ||
          node.type.name === "heading" ||
          node.type.name === "blockquote" ||
          node.type.name === "codeBlock"
        ) {
          const sid =
            (node.attrs?.styleId as string | undefined) ??
            (node.type.name === "heading"
              ? `h${node.attrs?.level || 1}`
              : node.type.name === "blockquote"
              ? "quote"
              : node.type.name === "codeBlock"
              ? "code"
              : "normal");
          if (sid === styleId && node.content.size > 0) {
            ranges.push({ from: pos + 1, to: pos + 1 + node.content.size });
          }
        }
      });

      if (ranges.length === 0) {
        setSelectedStyleState(null);
        setLookupDialog({
          title: `Style "${stDef?.name ?? styleId}"`,
          body: "No non-empty blocks currently use this style in the document.",
        });
        return;
      }

      const first = ranges[0];
      editor.chain().focus().setTextSelection({ from: first.from, to: first.to }).scrollIntoView().run();
      setSelectedStyleState({
        styleId,
        styleName: stDef?.name ?? styleId,
        ranges,
        activeIdx: 0,
      });
    },
    [editor, activeStyles]
  );

  useEffect(() => {
    const onSelectInstances = (e: Event) => {
      const sid = (e as CustomEvent<string>).detail;
      if (sid) handleSelectStyleInstances(sid);
    };
    window.addEventListener("inkwell:select-style-instances", onSelectInstances);
    return () =>
      window.removeEventListener("inkwell:select-style-instances", onSelectInstances);
  }, [handleSelectStyleInstances]);

  // Synchronize live style-selection highlight decorations across the entire document
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.view.dispatch(
      editor.state.tr.setMeta(styleHighlightKey, selectedStyleState?.ranges ?? [])
    );
  }, [editor, selectedStyleState]);

  const handleLiveUpdateStyle = useCallback(
    (updated: DocumentStyleDef) => {
      const nextList = activeStyles.map((s) => (s.id === updated.id ? updated : s));
      onUpdateDocStyles?.(nextList);
      setQuickStyleDef(updated);
    },
    [activeStyles, onUpdateDocStyles]
  );

  const handleUpdateStyleToMatchSelection = useCallback(
    (styleId: string) => {
      if (!editor) return;
      const base = activeStyles.find((s) => s.id === styleId);
      if (!base) return;
      const ts = editor.getAttributes("textStyle") || {};
      const parent = editor.state.selection.$from.parent;
      const fsRaw = ts.fontSize ? parseInt(String(ts.fontSize), 10) : null;
      const updated: DocumentStyleDef = {
        ...base,
        ...(ts.fontFamily ? { fontFamily: String(ts.fontFamily) } : {}),
        ...(fsRaw && fsRaw >= 8 && fsRaw <= 72 ? { fontSizePt: fsRaw } : {}),
        ...(ts.color ? { color: String(ts.color) } : {}),
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        underline: editor.isActive("underline"),
        ...(parent.attrs?.textAlign
          ? { textAlign: parent.attrs.textAlign as DocumentStyleDef["textAlign"] }
          : {}),
      };
      handleLiveUpdateStyle(updated);
      emitCuteToast(
        "success",
        `Updated "${base.name}" to Match Selection ✨`,
        "All matching paragraphs updated live!"
      );
    },
    [editor, activeStyles, handleLiveUpdateStyle]
  );

  const handleDuplicateStyle = useCallback(
    (st: DocumentStyleDef) => {
      const copy: DocumentStyleDef = {
        ...st,
        id: `custom-${Date.now().toString(36)}`,
        name: `${st.name} Copy`,
        isCustom: true,
      };
      onUpdateDocStyles?.([...activeStyles, copy]);
      setQuickStyleDef(copy);
      emitCuteToast("success", `Duplicated "${copy.name}" ✨`);
    },
    [activeStyles, onUpdateDocStyles]
  );

  const handleResetOrDeleteStyle = useCallback(
    (styleId: string) => {
      const target = activeStyles.find((s) => s.id === styleId);
      if (!target) return;
      if (target.isCustom) {
        onUpdateDocStyles?.(activeStyles.filter((s) => s.id !== styleId));
        setQuickStyleDef(null);
        emitCuteToast("info", `Deleted custom style "${target.name}"`);
      } else {
        const def = DEFAULT_DOCUMENT_STYLES.find((d) => d.id === styleId);
        if (def) {
          handleLiveUpdateStyle(def);
          emitCuteToast("success", `Reset "${def.name}" to default ✨`);
        }
      }
    },
    [activeStyles, onUpdateDocStyles, handleLiveUpdateStyle]
  );

  const handleApplyWrapText = useCallback(
    (mode: string) => {
      if (!editor) return;
      const sel = editor.state.selection;
      if (sel instanceof NodeSelection && sel.node.type.name === "image") {
        editor
          .chain()
          .focus()
          .updateAttributes("image", { "data-wrap": mode })
          .run();
        emitCuteToast("info", `Wrap Text: ${mode}`);
      } else {
        emitCuteToast(
          "info",
          "Select an Image, Shape or Sticker First 🖼️",
          "Click any object on the page to drag, resize, rotate, or wrap text around it."
        );
      }
    },
    [editor]
  );

  const renderWatermarkLayer = (pageNum: number) => {
    const wc = layout.watermarkConfig;
    const enabled = wc?.enabled ?? Boolean(layout.watermark?.trim());
    if (!enabled) return null;
    if (wc?.skipFirstPage && pageNum === 1) return null;
    const mode = wc?.mode ?? "text";
    const text = (wc?.text ?? layout.watermark ?? "").trim();
    const imgUrl = wc?.imageUrl ?? "";
    if (mode === "text" && !text) return null;
    if (mode === "image" && !imgUrl) return null;

    const opacity = wc?.opacity ?? 0.14;
    const angle = wc?.angle ?? -32;
    const color = wc?.color ?? "#64748b";
    const fontSizePx = wc?.fontSizePx ?? 64;
    const fontFamily = wc?.fontFamily ?? "Pyidaungsu, Georgia, serif";
    const inFront = Boolean(wc?.inFront);
    const tiled = Boolean(wc?.tiled);

    return (
      <div
        className={`paper-watermark-layer ${inFront ? "wm-in-front" : ""} ${
          tiled ? "wm-is-tiled" : ""
        }`}
        aria-hidden="true"
      >
        {mode === "image" ? (
          tiled ? (
            <div className="paper-wm-tiled-grid">
              {Array.from({ length: 9 }).map((_, idx) => (
                <img
                  key={idx}
                  src={imgUrl}
                  alt=""
                  className="paper-wm-img-tile"
                  style={{ opacity, transform: `rotate(${angle}deg)` }}
                />
              ))}
            </div>
          ) : (
            <img
              src={imgUrl}
              alt=""
              className="paper-wm-img"
              style={{ opacity, transform: `rotate(${angle}deg)` }}
            />
          )
        ) : tiled ? (
          <div className="paper-wm-tiled-grid">
            {Array.from({ length: 9 }).map((_, idx) => (
              <span
                key={idx}
                className="paper-wm-tile-text"
                style={{
                  color,
                  opacity,
                  fontFamily,
                  fontSize: `${Math.max(18, Math.round(fontSizePx * 0.42))}px`,
                  transform: `rotate(${angle}deg)`,
                }}
              >
                {text}
              </span>
            ))}
          </div>
        ) : (
          <div
            className="paper-watermark"
            style={{
              color,
              opacity,
              fontFamily,
              fontSize: `${fontSizePx}px`,
              transform: `rotate(${angle}deg)`,
            }}
          >
            {text}
          </div>
        )}
      </div>
    );
  };

  const curParentNode = editor.state.selection.$from.parent;
  const currentStyleId =
    (curParentNode.attrs?.styleId as string | undefined) ??
    (curParentNode.type.name === "heading"
      ? `h${curParentNode.attrs?.level || 1}`
      : curParentNode.type.name === "blockquote"
      ? "quote"
      : curParentNode.type.name === "codeBlock"
      ? "code"
      : "normal");

  shortcutHandlersRef.current = {
    insertLink: handleInsertLink,
    addComment: handleAddComment,
    defineWord: () => void handleDefineSelection(),
    indent: handleIndentParagraph,
  };

  return (
    <div className="editor-shell">
      <style>{styleCss}</style>
      <style>{tableStylesCss}</style>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFile}
        hidden
      />

      {showRibbon && layout.viewMode !== "read" ? (
        <WordRibbon
          editor={editor}
          activeTab={ribbonTab}
          onChangeTab={setRibbonTab}
          settings={settings}
          fonts={fonts}
          layout={layout}
          showRuler={settings.showRuler}
          showComments={showComments}
          showFormattingMarks={showFormattingMarks}
          readOnlyMode={readOnlyMode}
          zoom={zoom}
          hasSelection={hasSelection}
          inTable={inTable}
          formatPainterActive={formatPainterActive}
          docStyles={activeStyles}
          activeStyleId={currentStyleId}
          styleCounts={styleCounts}
          onApplyStyle={(st) => applyDocStyle(st)}
          onDoubleClickStyle={(st) => setQuickStyleDef(st)}
          onSelectStyleInstances={handleSelectStyleInstances}
          onSelectAllDoc={() => editor.chain().focus().selectAll().run()}
          onCreateStyle={() => setStyleModal({ mode: "create" })}
          onModifyStyle={(st) => setStyleModal({ mode: "modify", initialStyle: st })}
          onOpenAbout={onOpenAbout}
          onToggleFormatPainter={handleToggleFormatPainter}
          onToggleFormattingMarks={() => setShowFormattingMarks((v) => !v)}
          onToggleReadOnly={() => setReadOnlyMode((v) => !v)}
          onChangeSettings={onChangeSettings}
          onChangeLayout={onChangeLayout}
          onToggleRuler={() =>
            onChangeSettings({ showRuler: !settings.showRuler })
          }
          onToggleComments={() => setShowComments((c) => !c)}
          onToggleSidebar={onToggleSidebar}
          onToggleZen={onToggleZen}
          onChangeZoom={setZoom}
          onCut={() => void handleCut()}
          onCopy={() => void handleCopy()}
          onCopyHtml={() => void handleCopyHtml()}
          onPaste={(p) => void handlePaste(p)}
          onInsertLink={handleInsertLink}
          onPickImage={() => {
            replaceImagePosRef.current = null;
            imageInputRef.current?.click();
          }}
          onToggleFind={() => setShowFind((s) => !s)}
          onAddComment={handleAddComment}
          onOpenPanel={onOpenPanel}
          onSpeakSelectionOrDoc={() => void handleSpeakSelectionOrDoc()}
          onOpenWordCount={() => setShowWordCountModal(true)}
          onOpenCoverGallery={() => setShowCoverGallery(true)}
          onInsertToc={handleInsertToc}
          onInsertFootnote={handleInsertFootnote}
          onInsertEndnote={handleInsertEndnote}
          onInsertCallout={handleInsertCallout}
          onOpenEquation={() => setShowEquationModal(true)}
          onInsertDiagram={handleInsertDiagram}
          onOpenCompare={() => setShowCompareModal(true)}
          onRunAccessibilityCheck={handleRunAccessibilityCheck}
          onCollapseRibbon={() => setShowRibbon(false)}
          onSortParagraphs={handleSortParagraphs}
          onIndentParagraph={handleIndentParagraph}
          onToggleParagraphBorder={handleToggleParagraphBorder}
          onSetParagraphShading={handleSetParagraphShading}
          onSetTextEffect={handleSetTextEffect}
          onOpenGoTo={() => setShowGoTo(true)}
          onOpenDraw={(t) => setDrawModalTool(t ?? "pen")}
          onOpenOnlineMedia={(t) => setOnlineMediaTab(t)}
          onOpenCrossRef={() => setShowCrossRef(true)}
          onOpenMailMerge={() => setShowMailMerge(true)}
          onOpenPlugins={() => setShowPluginsModal(true)}
          onOpenHelp={() => setShowHelpModal(true)}
          onInsertSpecialBlock={(k) => void handleInsertSpecialBlock(k)}
          onDefineWord={() => void handleDefineSelection()}
          onSynonymsWord={() => void handleSynonymsSelection()}
          onNewFile={onNewFile}
          onOpenFile={onOpenFile}
          onSaveFile={onSaveFile}
          onSaveFileAsDocx={onSaveFileAsDocx}
          onOpenExport={onOpenExport}
          onOpenSettings={onOpenSettings}
          onOpenStartScreen={onOpenStartScreen}
          onOpenInspector={onOpenInspector}
          onOpenShortcuts={onOpenShortcuts}
          onOpenClipboardHistory={() => setShowClipboardHistory(true)}
          onOpenFindReplaceFmt={() => setShowFindReplaceFmt(true)}
          onAutoFormatDoc={() => {
            const tr = editor.state.tr;
            const edits: { from: number; to: number; next: string }[] = [];
            editor.state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return;
              const formatted = applyAutoFormatString(node.text, settings);
              if (formatted !== node.text) {
                edits.push({ from: pos, to: pos + node.text.length, next: formatted });
              }
            });
            for (let i = edits.length - 1; i >= 0; i--) {
              tr.insertText(edits[i].next, edits[i].from, edits[i].to);
            }
            if (edits.length > 0) editor.view.dispatch(tr);
          }}
          onOpenTextToTable={() => setShowTextToTable(true)}
          onConvertTableToText={handleConvertTableToText}
          onSortTable={handleSortTable}
          onInsertTableFormula={handleInsertTableFormula}
          onSetCellShading={handleSetCellShading}
          onSetTableBorders={handleSetTableBorders}
          onToggleRepeatHeader={handleToggleRepeatHeader}
          onSetTableAutoFit={handleSetTableAutoFit}
          onOpenFootnoteBook={() => setShowFootnoteBook(true)}
          onOpenPaperSetup={() => setShowPaperSetup(true)}
          onOpenBatchConvert={() => setShowBatchConvert(true)}
          onInsertSectionBreak={(kind) =>
            editor.chain().focus().insertContent({ type: "sectionBreak", attrs: { sectionType: kind } }).run()
          }
          onAutoLinkCitations={handleAutoLinkInlineCitations}
          onOpenRichObject={(t) => setRichObjectTab(t)}
          onChangeCaseExt={(mode) => {
            if (mode === "smallCaps") {
              const cur = editor.getAttributes("textStyle").fontVariant;
              editor.chain().focus().setMark("textStyle", { fontVariant: cur === "small-caps" ? null : "small-caps" }).run();
            } else if (mode === "allCaps") {
              const cur = editor.getAttributes("textStyle").textTransform;
              editor.chain().focus().setMark("textStyle", { textTransform: cur === "uppercase" ? null : "uppercase" }).run();
            } else {
              const { from: f, to: t, empty: em } = editor.state.selection;
              if (!em) {
                const raw = editor.state.doc.textBetween(f, t, " ");
                let next = raw;
                if (mode === "upper") next = raw.toUpperCase();
                else if (mode === "lower") next = raw.toLowerCase();
                else if (mode === "title") {
                  next = raw.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
                } else if (mode === "sentence") {
                  next = raw.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
                } else if (mode === "toggle") {
                  next = Array.from(raw).map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");
                } else if (mode === "fancyBold") {
                  next = stylizeFancyText(raw, "bold_serif");
                } else if (mode === "fancySans") {
                  next = stylizeFancyText(raw, "bold_sans");
                } else if (mode === "fancyScript") {
                  next = stylizeFancyText(raw, "bold_script");
                } else if (mode === "fancyNormal") {
                  next = normalizeFancyToPlain(raw);
                } else if (mode === "zg2uni") {
                  next = quickFixZawgyiToUnicode(raw);
                }
                editor.chain().focus().insertContent(next).run();
              } else if (mode === "fancyBold" || mode === "fancySans" || mode === "fancyScript") {
                const st: FancyFontId = mode === "fancyBold" ? "bold_serif" : mode === "fancySans" ? "bold_sans" : "bold_script";
                setLiveFancyStyle(st);
                setLiveTypingMode("fancy");
                emitCuteToast("success", `Live Typing: ${FANCY_FONT_OPTIONS.find((x) => x.id === st)?.label} ON ✓`);
              } else if (mode === "fancyNormal") {
                setLiveFancyStyle("normal");
                if (liveTypingMode === "fancy") setLiveTypingMode("off");
                emitCuteToast("info", "Live Fancy OFF → Normal ✓");
              } else {
                setFancyStudioTab("convert");
              }
            }
          }}
          liveTypingBadge={
            liveTypingMode === "off"
              ? undefined
              : liveTypingMode === "fancy"
                ? `✨ ${FANCY_FONT_OPTIONS.find((f) => f.id === liveFancyStyle)?.preview || "𝐁"} Live`
                : `${LIVE_TYPING_MODE_META.find((m) => m.id === liveTypingMode)?.badge || "✨"} ${LIVE_TYPING_MODE_META.find((m) => m.id === liveTypingMode)?.label || "Live"}`
          }
          onOpenFancyStudio={(tab = "live") => setFancyStudioTab(tab)}
          onSetCharSpacing={(px) =>
            editor.chain().focus().setMark("textStyle", { letterSpacing: px === 0 ? null : `${px}px` }).run()
          }
          activeTableFlags={activeTableFlags}
          syncAllTablesStyle={Boolean(layout.syncAllTablesStyle)}
          onToggleSyncAllTables={() =>
            onChangeLayout({ syncAllTablesStyle: !layout.syncAllTablesStyle })
          }
          onInsertStyledTable={handleInsertStyledTable}
          onApplyTableStyle={handleApplyTableStyle}
          onToggleTableFlag={handleToggleTableFlag}
          onOpenSymbolStudio={(t) => setSymbolStudioTab(t ?? "unicode")}
          onOpenReadingComfort={() => setShowReadingComfort((v) => !v)}
          onOpenLineSpacingStudio={() => setShowLineSpacingStudio(true)}
          onOpenMarginStudio={() => setShowMarginStudio(true)}
          onOpenWatermarkStudio={() => setShowWatermarkStudio(true)}
          onOpenHeaderFooterStudio={() => setShowHfStudio(true)}
          onOpenNotesStudio={(k) => setNoteStudioKind(k)}
          onApplyWrapText={handleApplyWrapText}
          trackChangesOn={trackChangesOn}
          reviewMarkupMode={reviewMarkupMode}
          trackedChangesCount={trackedChanges.length}
          showReviewPane={showReviewPane}
          onToggleTrackChanges={() => {
            setTrackChangesOn((v) => {
              const next = !v;
              if (next) setShowReviewPane(true);
              emitCuteToast(
                next ? "info" : "success",
                next ? "Track Changes ON — edits are recorded" : "Track Changes OFF"
              );
              return next;
            });
          }}
          onChangeReviewMarkupMode={setReviewMarkupMode}
          onToggleReviewPane={() => setShowReviewPane((v) => !v)}
          onAcceptAllChanges={() => {
            if (!editor) return;
            const n = applyAllTrackedChangesDecision(editor, "accept");
            setTrackedChanges(collectTrackedChanges(editor.state.doc));
            emitCuteToast("success", `Accepted ${n} tracked change${n === 1 ? "" : "s"}`);
          }}
          onRejectAllChanges={() => {
            if (!editor) return;
            const n = applyAllTrackedChangesDecision(editor, "reject");
            setTrackedChanges(collectTrackedChanges(editor.state.doc));
            emitCuteToast("info", `Rejected ${n} tracked change${n === 1 ? "" : "s"}`);
          }}
          onOpenDoubleDocx={onOpenDoubleDocx}
          onOpenResearchBrowser={onOpenResearchBrowser}
        />
      ) : layout.viewMode === "read" ? (
        <div className={`read-mode-hud read-hud-${readTheme}`}>
          <div className="read-progress-track" aria-hidden="true">
            <div
              className="read-progress-fill"
              style={{
                width: `${
                  readSpread === "book"
                    ? Math.round(
                        ((readSpreadIndex + 1) /
                          Math.max(1, Math.ceil(paginatedPages.length / 2))) *
                          100
                      )
                    : readProgressPct
                }%`,
              }}
            />
          </div>
          <div className="read-hud-inner">
            <div className="read-hud-left">
              <button
                type="button"
                className="read-hud-exit"
                onClick={() => onChangeLayout({ viewMode: "print" })}
                title="Exit Reading Mode (Esc)"
              >
                <ArrowLeft size={14} /> Exit Read Mode
              </button>
              <span className="read-hud-title" title={docTitle}>
                {docTitle}
              </span>
              <span className="read-hud-meta">
                ~{Math.max(1, Math.ceil(words / 210))} min ·{" "}
                {readSpread === "book"
                  ? `Spread ${readSpreadIndex + 1}/${Math.max(
                      1,
                      Math.ceil(paginatedPages.length / 2)
                    )}`
                  : `${readProgressPct}% read`}
              </span>
            </div>

            <div className="read-hud-center">
              <div className="read-seg-group" title="Reading Layout">
                <button
                  type="button"
                  className={readSpread === "single" ? "active" : ""}
                  onClick={() => setReadSpread("single")}
                >
                  <FileText size={12} /> Single
                </button>
                <button
                  type="button"
                  className={readSpread === "book" ? "active" : ""}
                  onClick={() => setReadSpread("book")}
                >
                  <Columns2 size={12} /> Book Spread
                </button>
              </div>

              <div className="read-theme-dots" title="Reading Paper Theme">
                {(
                  [
                    ["paper", "Paper White", "#ffffff"],
                    ["sepia", "Warm Sepia", "#f4e6c8"],
                    ["sage", "Sage Calm", "#dcead9"],
                    ["blossom", "Blossom Cream 🌸", "#fde2ec"],
                    ["night", "Midnight Ink", "#1c1d24"],
                  ] as const
                ).map(([id, lbl, swatch]) => (
                  <button
                    key={id}
                    type="button"
                    className={`read-theme-dot ${readTheme === id ? "active" : ""}`}
                    style={{ background: swatch }}
                    onClick={() => setReadTheme(id)}
                    title={lbl}
                    aria-label={lbl}
                  />
                ))}
              </div>
            </div>

            <div className="read-hud-right">
              <button
                type="button"
                className="read-hud-btn"
                onClick={() => setReadFontDelta((d) => Math.max(-4, d - 1))}
                title="Decrease Reading Font Size"
              >
                A-
              </button>
              <button
                type="button"
                className="read-hud-btn"
                onClick={() => setReadFontDelta((d) => Math.min(10, d + 1))}
                title="Increase Reading Font Size"
              >
                A+
              </button>
              <button
                type="button"
                className={`read-hud-btn ${readingRulerOn ? "active" : ""}`}
                onClick={() =>
                  onChangeSettings({
                    preferences: {
                      ...(settings.preferences ?? {}),
                      readingRuler: !readingRulerOn,
                    },
                  })
                }
                title="Toggle Reading Focus Ruler"
              >
                <Eye size={13} /> Ruler
              </button>
              <button
                type="button"
                className="read-hud-btn"
                onClick={() => void handleSpeakSelectionOrDoc()}
                title="Read Aloud (Native TTS)"
              >
                <Volume2 size={13} /> Listen
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="ribbon-restore-bar">
          <button
            type="button"
            className="ribbon-pill-btn active"
            onClick={() => setShowRibbon(true)}
          >
            <ChevronDown size={14} /> Show Ribbon Tabs
          </button>
        </div>
      )}

      {layout.viewMode === "web" && (
        <div className="web-preview-bar">
          <div className="web-bar-left">
            <span className="web-bar-badge">
              <Globe size={13} /> Web Layout Preview
            </span>
            <div className="web-vp-group" role="group" aria-label="Web Viewport Width">
              {(
                [
                  ["fluid", "Fluid", Globe],
                  ["desktop", "Desktop", Monitor],
                  ["article", "Article", FileText],
                  ["tablet", "Tablet", Tablet],
                  ["mobile", "Mobile", Smartphone],
                ] as const
              ).map(([vpId, lbl, Icon]) => (
                <button
                  key={vpId}
                  type="button"
                  className={`web-vp-btn ${webViewport === vpId ? "active" : ""}`}
                  onClick={() => setWebViewport(vpId)}
                  title={`${lbl} responsive width`}
                >
                  <Icon size={12} /> {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="web-bar-right">
            <div className="web-vp-group" role="group" aria-label="Web Surface Tone">
              {(
                [
                  ["white", "Light"],
                  ["paper", "Soft"],
                  ["dark", "Dark"],
                ] as const
              ).map(([sid, lbl]) => (
                <button
                  key={sid}
                  type="button"
                  className={`web-vp-btn ${webSurface === sid ? "active" : ""}`}
                  onClick={() => setWebSurface(sid)}
                  title={`Web Preview Surface: ${lbl}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`web-vp-btn ${showWebToc ? "active" : ""}`}
              onClick={() => setShowWebToc((v) => !v)}
              title="Toggle Sticky Web Table of Contents"
            >
              <ListTree size={12} /> Web TOC ({docOutlineHeadings.length})
            </button>
            <button
              type="button"
              className="web-vp-btn"
              onClick={() => {
                void handleCopyHtml();
                emitCuteToast("success", "Clean Web HTML Copied ✨");
              }}
              title="Copy clean semantic HTML"
            >
              <Copy size={12} /> Copy HTML
            </button>
            <button
              type="button"
              className="web-vp-btn"
              onClick={() => onChangeLayout({ viewMode: "print" })}
              title="Return to Print Layout"
            >
              <FileText size={12} /> Print View
            </button>
          </div>
        </div>
      )}

      <FindReplaceStudio
        editor={editor}
        open={showFind}
        initialReplaceExpanded={findReplaceExpanded}
        initialQuery={findSeedQuery}
        onClose={() => setShowFind(false)}
        onOpenFormatFindReplace={() => setShowFindReplaceFmt(true)}
      />

      {settings.showRuler && layout.viewMode === "print" && (() => {
        const paperCm = Math.max(8, Math.round((pageGeom.pageWidthPx / 96) * 2.54));
        const scaledW = Math.round(pageGeom.pageWidthPx * (zoom / 100));
        const leftPct = Math.min(38, (pageGeom.padLeftPx / pageGeom.pageWidthPx) * 100);
        const rightPct = Math.min(38, (pageGeom.padRightPx / pageGeom.pageWidthPx) * 100);
        const startMarginDrag = (side: "left" | "right") => (e: React.PointerEvent<HTMLButtonElement>) => {
          e.stopPropagation();
          e.preventDefault();
          const rulerEl = e.currentTarget.parentElement;
          if (!rulerEl) return;
          const rect = rulerEl.getBoundingClientRect();
          const paperMm = paperCm * 10;
          const baseTop = layout.customMarginsMm?.top ?? Math.round((pageGeom.padTopPx / 96) * 25.4);
          const baseBottom = layout.customMarginsMm?.bottom ?? Math.round((pageGeom.padBottomPx / 96) * 25.4);
          const baseLeft = layout.customMarginsMm?.left ?? Math.round((pageGeom.padLeftPx / 96) * 25.4);
          const baseRight = layout.customMarginsMm?.right ?? Math.round((pageGeom.padRightPx / 96) * 25.4);
          const onMove = (ev: PointerEvent) => {
            const relPx =
              side === "left" ? ev.clientX - rect.left : rect.right - ev.clientX;
            const pct = Math.max(0.03, Math.min(0.38, relPx / Math.max(1, rect.width)));
            const mm = Math.max(6, Math.min(75, Math.round(pct * paperMm)));
            onChangeLayout({
              margins: "custom",
              customMarginsMm: {
                top: baseTop,
                bottom: baseBottom,
                left: side === "left" ? mm : baseLeft,
                right: side === "right" ? mm : baseRight,
              },
            });
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        };
        return (
          <div className="page-ruler-host">
            <div
              className="page-ruler"
              style={{ width: `${scaledW}px` }}
              title="Click to toggle Tab Stops · Drag Margin Handles · Double-click Margin for Margin Studio"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setShowMarginStudio(true);
              }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
                const mm = Math.round((pct / 100) * paperCm * 10);
                const cur = layout.customTabsMm ?? [12.7, 25.4, 50.8];
                const near = cur.find((x) => Math.abs(x - mm) < 8);
                const next = near
                  ? cur.filter((x) => x !== near)
                  : [...cur, mm].sort((a, b) => a - b);
                onChangeLayout({ customTabsMm: next });
              }}
            >
              <span className="ruler-margin-shade left" style={{ width: `${leftPct}%` }} />
              <span className="ruler-margin-shade right" style={{ width: `${rightPct}%` }} />
              <button
                type="button"
                className="ruler-margin-handle left"
                style={{ left: `${leftPct}%` }}
                onPointerDown={startMarginDrag("left")}
                onClick={(e) => e.stopPropagation()}
                title="Drag to resize Left Margin"
                aria-label="Drag Left Margin"
              />
              <button
                type="button"
                className="ruler-margin-handle right"
                style={{ right: `${rightPct}%` }}
                onPointerDown={startMarginDrag("right")}
                onClick={(e) => e.stopPropagation()}
                title="Drag to resize Right Margin"
                aria-label="Drag Right Margin"
              />
              {Array.from({ length: paperCm + 1 }, (_, i) => (
                <span key={i} className="ruler-tick">
                  {i}
                </span>
              ))}
              {(layout.customTabsMm ?? []).map((tMm) => (
                <span
                  key={tMm}
                  className="ruler-tab-marker"
                  style={{ left: `${Math.min(98, (tMm / (paperCm * 10)) * 100)}%` }}
                  title={`Tab stop ${tMm} mm (click to remove)`}
                >
                  ▾
                </span>
              ))}
            </div>
          </div>
        );
      })()}

      {selectedStyleState && (
        <div className="style-selection-banner">
          <span>
            Selected <strong>{selectedStyleState.ranges.length}</strong> instances of{" "}
            <strong>{selectedStyleState.styleName}</strong> ({selectedStyleState.activeIdx + 1}/
            {selectedStyleState.ranges.length})
          </span>
          <div className="diff-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                const idx =
                  (selectedStyleState.activeIdx - 1 + selectedStyleState.ranges.length) %
                  selectedStyleState.ranges.length;
                const r = selectedStyleState.ranges[idx];
                editor.chain().focus().setTextSelection({ from: r.from, to: r.to }).scrollIntoView().run();
                setSelectedStyleState({ ...selectedStyleState, activeIdx: idx });
              }}
            >
              Prev
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                const idx = (selectedStyleState.activeIdx + 1) % selectedStyleState.ranges.length;
                const r = selectedStyleState.ranges[idx];
                editor.chain().focus().setTextSelection({ from: r.from, to: r.to }).scrollIntoView().run();
                setSelectedStyleState({ ...selectedStyleState, activeIdx: idx });
              }}
            >
              Next
            </button>
            <select
              className="ribbon-size"
              value=""
              onChange={(e) => {
                const st = activeStyles.find((s) => s.id === e.target.value);
                if (!st) return;
                for (let i = selectedStyleState.ranges.length - 1; i >= 0; i--) {
                  const r = selectedStyleState.ranges[i];
                  editor.chain().setTextSelection({ from: r.from, to: r.to }).run();
                  applyDocStyle(st);
                }
                setSelectedStyleState(null);
              }}
            >
              <option value="">Change All {selectedStyleState.ranges.length} to Style…</option>
              {activeStyles.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                for (let i = selectedStyleState.ranges.length - 1; i >= 0; i--) {
                  const r = selectedStyleState.ranges[i];
                  editor.chain().setTextSelection({ from: r.from, to: r.to }).toggleBold().run();
                }
              }}
            >
              Bold All
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                for (let i = selectedStyleState.ranges.length - 1; i >= 0; i--) {
                  const r = selectedStyleState.ranges[i];
                  editor.chain().setTextSelection({ from: r.from, to: r.to }).unsetAllMarks().run();
                }
              }}
              title="Clear inline marks on all highlighted instances"
            >
              Clear Fmt
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                const st = activeStyles.find((s) => s.id === selectedStyleState.styleId);
                if (st) setQuickStyleDef(st);
              }}
              title="Open Quick Style Studio"
            >
              Edit Style
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                const combined = selectedStyleState.ranges
                  .map((r) => editor.state.doc.textBetween(r.from, r.to, " "))
                  .join("\n");
                void navigator.clipboard?.writeText(combined);
                onRecordClipboard?.(combined);
              }}
            >
              Copy All
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => editor.chain().focus().selectAll().run()}
            >
              Select Whole Doc
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSelectedStyleState(null)}
              title="Done"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {miniBarPos && hasSelection && !ctxMenu && !dblClickPopup && !lookupDialog && layout.viewMode !== "read" && (
        <div
          className="mini-toolbar"
          style={{ top: miniBarPos.top, left: miniBarPos.left }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            className="mini-style-pill"
            onClick={() => {
              const found = activeStyles.find((s) => s.id === currentStyleId);
              if (found) setQuickStyleDef(found);
            }}
            title="Current Style (Click for Quick Action Studio)"
          >
            {activeStyles.find((s) => s.id === currentStyleId)?.name ?? "Normal"}
          </button>
          <span className="tb-sep" />
          <button
            type="button"
            className="tb-btn"
            onClick={() => void handleCut()}
            title="Cut (⌘X)"
          >
            <Scissors size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => void handleCopy()}
            title="Copy (⌘C)"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => void handlePaste(false)}
            title="Paste (⌘V)"
          >
            <ClipboardPaste size={13} />
          </button>
          <span className="tb-sep" />
          <button
            type="button"
            className={`tb-btn ${editor.isActive("bold") ? "active" : ""}`}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold (⌘B)"
          >
            <Bold size={13} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor.isActive("italic") ? "active" : ""}`}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic (⌘I)"
          >
            <Italic size={13} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor.isActive("underline") ? "active" : ""}`}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline (⌘U)"
          >
            <UnderlineIcon size={13} />
          </button>
          <button
            type="button"
            className={`tb-btn ${editor.isActive("highlight") ? "active" : ""}`}
            onClick={() =>
              editor.chain().focus().toggleHighlight({ color: "#fbcfe8" }).run()
            }
            title="Highlight"
          >
            <Highlighter size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={handleInsertLink}
            title="Hyperlink"
          >
            <Link2 size={13} />
          </button>
          <span className="tb-sep" />
          <div className="mini-color-dots" title="Quick Text Color">
            {["#1e293b", "#db2777", "#2563eb", "#7c3aed", "#059669"].map((c) => (
              <button
                key={c}
                type="button"
                className="mini-clr-dot"
                style={{ background: c }}
                onClick={() => editor.chain().focus().setColor(c).run()}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>
          <span className="tb-sep" />
          <button
            type="button"
            className="tb-btn"
            onClick={() => void handleDefineSelection()}
            title="Define (En↔My Offline Dictionary)"
          >
            <BookA size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => void handleSynonymsSelection()}
            title="Synonyms (WordNet)"
          >
            <Search size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => void handleSpeakSelectionOrDoc()}
            title="Read Aloud"
          >
            <Volume2 size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={handleAddComment}
            title="New Comment"
          >
            <MessageSquarePlus size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => {
              setMiniBarPos(null);
              onOpenPanel("paraphrase");
            }}
            title="Offline Paraphrase (Ateeqq + Vamsi + RasaHQ)"
          >
            <Repeat2 size={13} />
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() => onOpenPanel("ai")}
            title="Ask AI"
          >
            <Sparkles size={13} />
          </button>
          <span className="tb-sep" />
          <button
            type="button"
            className="tb-btn"
            onClick={(e) => {
              e.stopPropagation();
              const pos = miniBarPos;
              setMiniBarPos(null);
              setCtxMenu({
                x: pos?.left ?? 80,
                y: (pos?.top ?? 120) + 40,
                kind: "text",
              });
            }}
            title="More Built-in Actions"
            aria-label="More built-in actions"
          >
            ⋯
          </button>
        </div>
      )}

      {/* Upgraded Built-in Context Menu (Portaled to body so iPad overflow/mask NEVER clips it!) */}
      {ctxMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <>
          <div
            className="ctx-menu-backdrop"
            aria-hidden="true"
            onMouseDown={(e) => {
              e.preventDefault();
              setCtxMenu(null);
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              setCtxMenu(null);
            }}
          />
          <div
            ref={ctxMenuRef}
            role="dialog"
            aria-label="Built-in Editing Actions"
            className={`ctx-menu ${ctxMenu.kind === "text" ? "ctx-menu-wide" : ""} ${
              ctxMenu.centered ? "ctx-menu-touch" : ""
            }`}
            style={{ top: ctxMenuPos.top, left: ctxMenuPos.left }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
          >
          <div className="ctx-menu-header">
            <span>
              {ctxMenu.kind === "image"
                ? "🖼 Image Actions"
                : "✨ Edit & Tools · တည်းဖြတ်ရန်"}
            </span>
            <button
              type="button"
              className="ctx-menu-close"
              onClick={() => setCtxMenu(null)}
              aria-label="Close actions menu"
            >
              <X size={14} />
            </button>
          </div>
          {ctxMenu.kind === "text" ? (
            <div className="ctx-menu-grid">
              <div className="ctx-menu-col">
                <div className="ctx-menu-section-lbl">Clipboard &amp; Selection</div>
                <button type="button" onClick={() => { void handleCut(); setCtxMenu(null); }}>
                  <Scissors size={14} /> Cut
                </button>
                <button type="button" onClick={() => { void handleCopy(); setCtxMenu(null); }}>
                  <Copy size={14} /> Copy
                </button>
                <button type="button" onClick={() => { void handlePaste(false); setCtxMenu(null); }}>
                  <ClipboardPaste size={14} /> Paste
                </button>
                <button type="button" onClick={() => { void handlePaste(true); setCtxMenu(null); }}>
                  <ClipboardPaste size={14} /> Paste Plain Text
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().selectAll().run();
                    setCtxMenu(null);
                  }}
                >
                  <Scan size={14} /> Select All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().unsetAllMarks().clearNodes().run();
                    setCtxMenu(null);
                  }}
                >
                  <Wand2 size={14} /> Clear Formatting
                </button>
                {hasSelection && (
                  <button
                    type="button"
                    className="ctx-danger-btn"
                    onClick={() => {
                      editor.chain().focus().deleteSelection().run();
                      setCtxMenu(null);
                    }}
                  >
                    <Trash2 size={14} /> Delete Selection
                  </button>
                )}
                <div className="menu-divider" />
                <div className="ctx-menu-section-lbl">Format &amp; Insert</div>
                <button type="button" onClick={() => { onOpenSettings(); setCtxMenu(null); }}>
                  Font &amp; Typography…
                </button>
                <button type="button" onClick={() => { setShowRibbon(true); setRibbonTab("layout"); setCtxMenu(null); }}>
                  Paragraph &amp; Layout…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const found = activeStyles.find((s) => s.id === currentStyleId) ?? activeStyles[0];
                    setStyleModal({ mode: "modify", initialStyle: found });
                    setCtxMenu(null);
                  }}
                >
                  Modify Style ({activeStyles.find((s) => s.id === currentStyleId)?.name ?? "Current"})…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStyleModal({ mode: "create" });
                    setCtxMenu(null);
                  }}
                >
                  + Create New Style…
                </button>
                <button type="button" onClick={() => { handleToggleFormatPainter(); setCtxMenu(null); }}>
                  <Paintbrush size={14} /> Format Painter
                </button>
                <button type="button" onClick={() => { handleInsertLink(); setCtxMenu(null); }}>
                  <Link2 size={14} /> New Hyperlink
                </button>
                <button type="button" onClick={() => { handleInsertFootnote(); setCtxMenu(null); }}>
                  Insert Footnote
                </button>
              </div>
              <div className="ctx-menu-col ctx-menu-col-sep">
                <div className="ctx-menu-section-lbl">Dictionary &amp; Language</div>
                <button type="button" onClick={() => { void handleDefineSelection(); setCtxMenu(null); }}>
                  <BookA size={14} /> Define (EN↔MY)
                </button>
                <button type="button" onClick={() => { void handleSynonymsSelection(); setCtxMenu(null); }}>
                  <BookOpen size={14} /> Synonyms (WordNet)
                </button>
                <button type="button" onClick={() => { onOpenPanel("ai"); setCtxMenu(null); }}>
                  <Languages size={14} /> Translate
                </button>
                <button type="button" onClick={() => { onOpenPanel("paraphrase"); setCtxMenu(null); }}>
                  <Repeat2 size={14} /> Paraphrase Offline
                </button>
                <button type="button" onClick={() => { void handleSpeakSelectionOrDoc(); setCtxMenu(null); }}>
                  <Volume2 size={14} /> Read Aloud (TTS)
                </button>
                <div className="menu-divider" />
                <div className="ctx-menu-section-lbl">Review &amp; AI</div>
                <button type="button" onClick={() => { handleAddComment(); setCtxMenu(null); }}>
                  <MessageSquarePlus size={14} /> Add Comment
                </button>
                <button type="button" onClick={() => { onOpenPanel("grammar"); setCtxMenu(null); }}>
                  <SpellCheck size={14} /> Grammar &amp; Spelling
                </button>
                <button type="button" onClick={() => { onOpenPanel("ai"); setCtxMenu(null); }}>
                  <Sparkles size={14} /> AI Rewrite
                </button>
                <button type="button" onClick={() => { onOpenPanel("ai"); setCtxMenu(null); }}>
                  <Sparkles size={14} /> AI Explain
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = getSelectedText();
                    if (q) window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, "_blank");
                    setCtxMenu(null);
                  }}
                >
                  <Search size={14} /> Search Web
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  updateSelectedImageAttrs(ctxMenu.imgPos, {
                    style: "aspect-ratio:16/9;object-fit:cover;width:100%",
                  });
                  setCtxMenu(null);
                }}
              >
                <Crop size={13} /> Crop (16:9 Fit)
              </button>
              <button
                type="button"
                onClick={() => {
                  const pct = window.prompt("Resize width (e.g. 50%, 75%, 100%):", "60%");
                  if (pct) {
                    updateSelectedImageAttrs(ctxMenu.imgPos, {
                      style: `width:${pct};height:auto`,
                    });
                  }
                  setCtxMenu(null);
                }}
              >
                <ImageIcon size={13} /> Resize…
              </button>
              <button
                type="button"
                onClick={() => {
                  replaceImagePosRef.current = ctxMenu.imgPos ?? null;
                  imageInputRef.current?.click();
                  setCtxMenu(null);
                }}
              >
                <ImageIcon size={13} /> Replace Image…
              </button>
              <button
                type="button"
                onClick={() => {
                  handleRemoveImageBg(ctxMenu.imgPos, ctxMenu.imgEl);
                  setCtxMenu(null);
                }}
              >
                <Wand2 size={13} /> Remove Background
              </button>
              <button
                type="button"
                onClick={() => {
                  const alt = window.prompt(
                    "Alt Text for Accessibility:",
                    ctxMenu.imgEl?.alt ?? ""
                  );
                  if (alt !== null) {
                    updateSelectedImageAttrs(ctxMenu.imgPos, { alt });
                  }
                  setCtxMenu(null);
                }}
              >
                Add Alt Text
              </button>
              <div className="menu-divider" />
              <button
                type="button"
                onClick={() => {
                  updateSelectedImageAttrs(ctxMenu.imgPos, {
                    style: "float:left;margin:0 16px 12px 0;max-width:48%",
                  });
                  setCtxMenu(null);
                }}
              >
                Wrap Text (Float Left)
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSelectedImageAttrs(ctxMenu.imgPos, {
                    style: "display:block;margin:12px auto;max-width:85%",
                  });
                  setCtxMenu(null);
                }}
              >
                Position (Center)
              </button>
              <button
                type="button"
                onClick={() => {
                  const cur = Number(
                    ctxMenu.imgEl?.getAttribute("data-rotate") || 0
                  );
                  const next = (cur + 90) % 360;
                  updateSelectedImageAttrs(ctxMenu.imgPos, {
                    "data-rotate": next,
                    style: `transform:rotate(${next}deg);margin:20px auto;display:block`,
                  });
                  setCtxMenu(null);
                }}
              >
                <RotateCw size={13} /> Rotate 90°
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSelectedImageAttrs(ctxMenu.imgPos, {
                    style: "position:relative;z-index:20",
                  });
                  setCtxMenu(null);
                }}
              >
                Bring Forward
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSelectedImageAttrs(ctxMenu.imgPos, {
                    style: "position:relative;z-index:1",
                  });
                  setCtxMenu(null);
                }}
              >
                Send Backward
              </button>
              <div className="menu-divider" />
              <button
                type="button"
                onClick={() => {
                  if (ctxMenu.imgEl) {
                    setImgPropsDialog({
                      src: ctxMenu.imgEl.src.slice(0, 80) + "…",
                      alt: ctxMenu.imgEl.alt || "(none)",
                      style: ctxMenu.imgEl.getAttribute("style") || "Default",
                      width: ctxMenu.imgEl.naturalWidth,
                      height: ctxMenu.imgEl.naturalHeight,
                    });
                  }
                  setCtxMenu(null);
                }}
              >
                Image Properties…
              </button>
            </>
          )}
        </div>
        </>,
          document.body
        )}

      <div className="canvas-with-comments">
        <div
          ref={canvasRef}
          className={[
            "editor-canvas",
            showFormattingMarks ? "show-formatting-marks" : "",
            focusLineOn ? "focus-line-mode" : "",
            highlightParaOn ? "highlight-active-para" : "",
            readingRulerOn ? "reading-ruler-active" : "",
            layout.viewMode === "read" ? `canvas-read-mode read-theme-${readTheme}` : "",
            layout.viewMode === "web" ? "canvas-web-mode" : "",
            `para-width-${readingParaWidth}`,
          ]
            .filter(Boolean)
            .join(" ")}
          style={
            layout.viewMode === "read"
              ? { background: activeReadPalette.canvasBg }
              : undefined
          }
          onScroll={(e) => {
            if (layout.viewMode === "read") {
              const el = e.currentTarget;
              const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
              setReadProgressPct(
                Math.max(0, Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)))
              );
            }
          }}
          onMouseMove={(e) => {
            if (!readingRulerOn || !canvasRef.current) return;
            const rect = canvasRef.current.getBoundingClientRect();
            const relY = e.clientY - rect.top;
            setReadingRulerY(Math.max(12, Math.min(rect.height - 48, Math.round(relY))));
          }}
          onKeyDownCapture={(e) => {
            if (e.key === "Tab" && textPrediction && !inTable && !readOnlyMode) {
              e.preventDefault();
              editor.chain().focus().insertContent(`${textPrediction} `).run();
              setTextPrediction(null);
            }
          }}
          onPaste={(e) => {
            const plain = e.clipboardData?.getData("text/plain") || "";
            if (plain && looksLikeReferenceList(plain)) {
              const parsed = parseReferenceListToCSL(plain);
              if (parsed.length > 0) {
                window.dispatchEvent(
                  new CustomEvent("inkwell:auto-add-citations", { detail: parsed })
                );
              }
            }
          }}
          onWheel={(e) => {
            if (settings.pinchZoom && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              setZoom((z) =>
                Math.min(250, Math.max(50, Math.round(z - e.deltaY * 0.4)))
              );
            }
          }}
          onClick={(e) => {
            if (dblClickPopup) setDblClickPopup(null);
            if (activeCitePopover) setActiveCitePopover(null);
            if (activeLintPopover) setActiveLintPopover(null);
            const target = e.target as HTMLElement;
            const lintSpan = target.closest?.("[data-lint-id]") as HTMLElement | null;
            if (lintSpan) {
              const lid = lintSpan.getAttribute("data-lint-id");
              const foundLint = inlineLintsRef.current.find((l) => l.id === lid);
              if (foundLint) {
                e.stopPropagation();
                setActiveLintPopover({
                  x: Math.min(window.innerWidth - 330, Math.max(16, e.clientX - 40)),
                  y: Math.min(window.innerHeight - 230, Math.max(60, e.clientY + 14)),
                  lint: foundLint,
                });
                return;
              }
            }
            const noteSup = target.closest?.("sup[data-note-ref], sup") as HTMLElement | null;
            if (noteSup) {
              const refId = noteSup.getAttribute("data-note-ref") || "";
              const rawTxt = (noteSup.textContent || "").trim();
              if (refId || /^\[e?[\d\u1040-\u1049ivxlcdma-z*†‡§¶]+\]$/i.test(rawTxt)) {
                e.stopPropagation();
                const allNotes = parseDocumentNotes(editor.getHTML(), markdown);
                const cleanMarker = rawTxt.replace(/^\[|\]$/g, "");
                const matchedNote =
                  allNotes.find((n) => refId && n.id === refId) ??
                  allNotes.find((n) => n.marker === cleanMarker || `e${n.marker}` === cleanMarker);
                if (matchedNote) {
                  setNotePreviewPop({
                    x: Math.min(window.innerWidth - 340, Math.max(16, e.clientX - 40)),
                    y: Math.min(window.innerHeight - 180, Math.max(60, e.clientY + 14)),
                    kind: matchedNote.kind,
                    id: matchedNote.id,
                    marker: matchedNote.marker,
                    text: matchedNote.text,
                  });
                  return;
                }
              }
            }
            const tocJumpRow = target.closest?.("[data-toc-jump]") as HTMLElement | null;
            if (tocJumpRow) {
              const jumpPos = Number(tocJumpRow.getAttribute("data-toc-jump") || 0);
              if (jumpPos > 0) {
                e.stopPropagation();
                editor
                  .chain()
                  .focus()
                  .setTextSelection(Math.min(jumpPos + 1, editor.state.doc.content.size))
                  .scrollIntoView()
                  .run();
                return;
              }
            }
            const citeSpan = target.closest?.(".inline-cite-link, .inline-cite-pending") as HTMLElement | null;
            if (citeSpan) {
              e.stopPropagation();
              const rawText = citeSpan.getAttribute("data-cite-raw") || citeSpan.textContent?.replace(/^\(|\)$/g, "") || "";
              const idsAttr = (citeSpan.getAttribute("data-cite-ids") || "").split(",").filter(Boolean);
              const matchedByIds = idsAttr
                .map((id) => citations.find((c) => c.id === id))
                .filter((x): x is CslCitationItem => Boolean(x));
              const entries = parseParentheticalCitationEntries(rawText);
              const matchedList: CslCitationItem[] = [...matchedByIds];
              const missingList: { authorKey: string; year: string }[] = [];
              if (matchedList.length === 0) {
                for (const ent of entries) {
                  const m = matchInlineCitationItem(ent.authorKey, ent.year, citations);
                  if (m) matchedList.push(m);
                  else missingList.push({ authorKey: ent.authorKey, year: ent.year });
                }
              }
              setActiveCitePopover({
                x: Math.min(window.innerWidth - 360, Math.max(16, e.clientX)),
                y: Math.min(window.innerHeight - 220, Math.max(60, e.clientY + 14)),
                raw: citeSpan.textContent || rawText,
                matched: matchedList,
                missing: missingList,
              });
              return;
            }
            if (target.closest?.(".doc-section-break-bar")) {
              setShowPaperSetup(true);
              return;
            }
            if (target instanceof HTMLImageElement) {
              try {
                const pos = Math.max(0, editor.view.posAtDOM(target, 0) - 1);
                editor.chain().focus().setNodeSelection(pos).run();
              } catch {
                // ignore
              }
            }
          }}
          onDoubleClick={(e) => {
            const target = e.target as HTMLElement;
            const x = Math.min(window.innerWidth - 320, Math.max(16, e.clientX - 60));
            const y = Math.min(window.innerHeight - 240, Math.max(70, e.clientY + 14));

            if (target instanceof HTMLImageElement) {
              try {
                const pos = Math.max(0, editor.view.posAtDOM(target, 0) - 1);
                editor.chain().focus().setNodeSelection(pos).run();
                onOpenInspector?.();
                setDblClickPopup({
                  kind: "image",
                  x,
                  y,
                  imgPos: pos,
                  alt: target.alt || "",
                  src: target.src,
                  rotate: Number(target.getAttribute("data-rotate") || 0),
                });
              } catch {
                // ignore
              }
              return;
            }

            if (target.closest("[data-katex]") || target.classList.contains("katex")) {
              setShowEquationModal(true);
              return;
            }

            const linkEl = target.closest("a") as HTMLAnchorElement | null;
            if (linkEl) {
              e.preventDefault();
              const href = linkEl.getAttribute("href") || "";
              setDblLinkDraft(href);
              setDblClickPopup({ kind: "link", x, y, href });
              return;
            }

            const hfHeader = target.closest(".page-header-bar");
            const hfFooter = target.closest(".page-footer-bar");
            const paperEl = target.closest(".paper-sheet") as HTMLElement | null;
            if (hfHeader || hfFooter) {
              setDblClickPopup({
                kind: "headerFooter",
                x,
                y,
                zone: hfHeader ? "header" : "footer",
              });
              return;
            }

            if (paperEl) {
              const pr = paperEl.getBoundingClientRect();
              const relY = e.clientY - pr.top;
              const relX = e.clientX - pr.left;
              if (relY < 46) {
                if (!layout.showHeader) onChangeLayout({ showHeader: true });
                setDblClickPopup({ kind: "headerFooter", x, y: pr.top + 48, zone: "header" });
                return;
              }
              if (pr.bottom - e.clientY < 46) {
                if (!layout.showFooter) onChangeLayout({ showFooter: true });
                setDblClickPopup({ kind: "headerFooter", x, y: pr.bottom - 180, zone: "footer" });
                return;
              }
              if (relX < 40 || pr.right - e.clientX < 40) {
                setDblClickPopup({ kind: "margin", x, y });
                return;
              }
            }

            const thCell = target.closest("th") as HTMLElement | null;
            const tdCell = target.closest("td") as HTMLElement | null;
            if (thCell || (tdCell && !tdCell.textContent?.trim())) {
              onOpenInspector?.();
              setDblClickPopup({ kind: "table", x, y });
              return;
            }

            // Double-click word -> in Reading Mode, pop open the beautiful Offline Dictionary Card!
            window.requestAnimationFrame(() => {
              if (layout.viewMode === "read") {
                const selWord = window.getSelection()?.toString().trim().split(/\s+/)[0];
                if (selWord && selWord.length >= 2) {
                  void runDictionaryPopupSearch(selWord, "all");
                }
                return;
              }
              const { from, to, empty } = editor.state.selection;
              if (!empty) {
                try {
                  const sCoords = editor.view.coordsAtPos(from);
                  const eCoords = editor.view.coordsAtPos(to);
                  setMiniBarPos({
                    top: Math.max(56, sCoords.top - 48),
                    left: Math.min(
                      window.innerWidth - 360,
                      Math.max(12, (sCoords.left + eCoords.left) / 2 - 140)
                    ),
                  });
                } catch {
                  // ignore
                }
              }
            });
          }}
          onTouchStart={(e) => {
            if (imgLongPressTimerRef.current !== null) {
              window.clearTimeout(imgLongPressTimerRef.current);
              imgLongPressTimerRef.current = null;
            }
            const target = e.target as HTMLElement | null;
            if (target instanceof HTMLImageElement && e.touches.length === 1) {
              const t = e.touches[0];
              imgTouchOriginRef.current = { x: t.clientX, y: t.clientY };
              imgLongPressTimerRef.current = window.setTimeout(() => {
                imgLongPressTimerRef.current = null;
                try {
                  const pos = editor.view.posAtDOM(target, 0);
                  setMiniBarPos(null);
                  setDblClickPopup(null);
                  setCtxMenu({
                    x: t.clientX,
                    y: t.clientY,
                    kind: "image",
                    centered: true,
                    imgPos: Math.max(0, pos - 1),
                    imgEl: target,
                  });
                } catch {
                  // ignore
                }
              }, 480);
            }
          }}
          onTouchMove={(e) => {
            if (imgLongPressTimerRef.current !== null && imgTouchOriginRef.current && e.touches.length === 1) {
              const t = e.touches[0];
              if (
                Math.hypot(
                  t.clientX - imgTouchOriginRef.current.x,
                  t.clientY - imgTouchOriginRef.current.y
                ) > 10
              ) {
                window.clearTimeout(imgLongPressTimerRef.current);
                imgLongPressTimerRef.current = null;
              }
            }
          }}
          onTouchEnd={() => {
            if (imgLongPressTimerRef.current !== null) {
              window.clearTimeout(imgLongPressTimerRef.current);
              imgLongPressTimerRef.current = null;
            }
          }}
          onTouchCancel={() => {
            if (imgLongPressTimerRef.current !== null) {
              window.clearTimeout(imgLongPressTimerRef.current);
              imgLongPressTimerRef.current = null;
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMiniBarPos(null);
            setDblClickPopup(null);
            const target = e.target as HTMLElement;
            const touchCentered = isTouchUiActive();
            if (target instanceof HTMLImageElement) {
              const pos = editor.view.posAtDOM(target, 0);
              setCtxMenu({
                x: e.clientX,
                y: e.clientY,
                kind: "image",
                centered: touchCentered,
                imgPos: Math.max(0, pos - 1),
                imgEl: target,
              });
            } else {
              setCtxMenu({
                x: e.clientX,
                y: e.clientY,
                kind: "text",
                centered: touchCentered,
              });
            }
          }}
        >
          <div
            className={`zoom-stage ${layout.multiplePages ? "multi-page-grid" : ""} ${
              layout.viewMode === "web" ? "web-stage" : ""
            }`}
            style={{
              zoom: layout.viewMode === "web" ? 1 : zoom / 100,
            }}
          >
            {layout.showCoverPage && (
              <div
                className={`${paperClass} cover-page cover-${layout.coverStyle}`}
                style={{
                  ...(layout.coverAccentColor
                    ? { ["--cover-accent" as string]: layout.coverAccentColor }
                    : {}),
                }}
              >
                <div className="cover-ornament-top" aria-hidden="true" />
                <div className="cover-top-actions">
                  <input
                    className="cover-edition-input"
                    value={layout.coverEdition || ""}
                    onChange={(e) => onChangeLayout({ coverEdition: e.target.value })}
                    placeholder="EDITION / SERIES"
                  />
                  <button
                    type="button"
                    className="cover-customize-btn"
                    onClick={() => setShowCoverGallery(true)}
                  >
                    Customize Cover (22 Designs)
                  </button>
                </div>

                <div className="cover-inner">
                  <input
                    className="cover-title-input"
                    value={layout.coverTitle}
                    onChange={(e) =>
                      onChangeLayout({ coverTitle: e.target.value })
                    }
                    placeholder="Book or Document Title"
                  />
                  <input
                    className="cover-subtitle-input"
                    value={layout.coverSubtitle}
                    onChange={(e) =>
                      onChangeLayout({ coverSubtitle: e.target.value })
                    }
                    placeholder="Subtitle or Research Monograph Series"
                  />
                  <div className="cover-divider" />
                  <textarea
                    className="cover-abstract-input"
                    rows={2}
                    value={layout.coverAbstract || ""}
                    onChange={(e) =>
                      onChangeLayout({ coverAbstract: e.target.value })
                    }
                    placeholder="Optional dedication, abstract, or summary blurb…"
                  />
                  <div className="cover-meta-stack">
                    <input
                      className="cover-author-input"
                      value={layout.coverAuthor}
                      onChange={(e) =>
                        onChangeLayout({ coverAuthor: e.target.value })
                      }
                      placeholder="Author Name & Pronouns"
                    />
                    <input
                      className="cover-affiliation-input"
                      value={layout.coverAffiliation || ""}
                      onChange={(e) =>
                        onChangeLayout({ coverAffiliation: e.target.value })
                      }
                      placeholder="Department / Publisher / Organization"
                    />
                    <input
                      className="cover-date-input"
                      value={layout.coverDate || ""}
                      onChange={(e) =>
                        onChangeLayout({ coverDate: e.target.value })
                      }
                      placeholder={new Date().toLocaleDateString()}
                    />
                  </div>
                </div>
                <div className="cover-ornament-bottom" aria-hidden="true" />
              </div>
            )}

            {layout.viewMode === "read" && readSpread === "book" ? (
              <div className={`read-book-spread-stage read-theme-${readTheme}`}>
                <div className="read-book-spread">
                  {(() => {
                    const leftIdx = readSpreadIndex * 2;
                    const pair = [
                      paginatedPages[leftIdx],
                      paginatedPages[leftIdx + 1],
                    ].filter(Boolean);
                    return pair.length === 0 ? (
                      <div className="read-book-leaf" style={docBgStyle}>
                        <div
                          className="tiptap-prose"
                          style={{
                            fontFamily: settings.dyslexiaFont
                              ? `"Arial Rounded MT Bold", "Verdana", "Padauk", sans-serif`
                              : `"${settings.fontFamily}", "Padauk", "Pyidaungsu", serif`,
                            fontSize: `${settings.fontSize + readFontDelta}px`,
                            lineHeight: Math.max(1.65, settings.lineHeight),
                          }}
                          dangerouslySetInnerHTML={{
                            __html: richHtml || editor.getHTML() || markdownToHtml(markdown),
                          }}
                        />
                      </div>
                    ) : (
                      pair.map((pg, idx) => (
                        <div
                          key={pg.pageNumber}
                          className={`read-book-leaf ${idx === 0 ? "leaf-left" : "leaf-right"}`}
                          style={docBgStyle}
                        >
                          <div className="read-leaf-top">
                            <span>{docTitle}</span>
                            <span>Page {pg.pageNumber}</span>
                          </div>
                          <div
                            className="tiptap-prose"
                            style={{
                              flex: 1,
                              fontFamily: settings.dyslexiaFont
                                ? `"Arial Rounded MT Bold", "Verdana", "Padauk", sans-serif`
                                : `"${settings.fontFamily}", "Padauk", "Pyidaungsu", serif`,
                              fontSize: `${settings.fontSize + readFontDelta}px`,
                              lineHeight: Math.max(1.65, settings.lineHeight),
                            }}
                            dangerouslySetInnerHTML={{
                              __html: pg.htmlContent || markdownToHtml(pg.markdown),
                            }}
                          />
                          <div className="read-leaf-foot">
                            <span>{pg.pageLabel}</span>
                          </div>
                        </div>
                      ))
                    );
                  })()}
                </div>
                <div className="read-book-nav">
                  <button
                    type="button"
                    className="read-nav-pill"
                    disabled={readSpreadIndex <= 0}
                    onClick={() => setReadSpreadIndex((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft size={15} /> Previous Spread
                  </button>
                  <span className="read-nav-counter">
                    Pages {readSpreadIndex * 2 + 1}–
                    {Math.min(paginatedPages.length || 1, readSpreadIndex * 2 + 2)} of{" "}
                    {Math.max(1, paginatedPages.length)} · Tip: Double-click any word to define 📖
                  </span>
                  <button
                    type="button"
                    className="read-nav-pill"
                    disabled={
                      readSpreadIndex >=
                      Math.max(0, Math.ceil(paginatedPages.length / 2) - 1)
                    }
                    onClick={() =>
                      setReadSpreadIndex((i) =>
                        Math.min(
                          Math.max(0, Math.ceil(paginatedPages.length / 2) - 1),
                          i + 1
                        )
                      )
                    }
                  >
                    Next Spread <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            ) : layout.multiplePages && layout.viewMode === "print" ? (
              paginatedPages.map((pg) => {
                const pgPaperClass = [
                  ...paperClass
                    .split(" ")
                    .filter((c) => c && c !== "paper-landscape" && !c.startsWith("paper-iso-") && c !== `paper-${layout.paperSize}`),
                  `paper-${pg.paperSize}`,
                  pg.orientation === "landscape" ? "paper-landscape" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                <div
                  key={pg.pageNumber}
                  data-page-number={pg.pageNumber}
                  data-section-index={pg.sectionIndex}
                  className={pgPaperClass}
                  style={{
                    ...docBgStyle,
                    maxWidth: `${pg.widthPx}px`,
                    minHeight: `${pg.minHeightPx}px`,
                  }}
                  title={`Section ${pg.sectionIndex + 1} · ${pg.paperSize} (${pg.orientation}) — Click to edit Page ${pg.pageNumber}`}
                  onClick={() => {
                    pendingJumpPageRef.current = pg.pageNumber;
                    onChangeLayout({ multiplePages: false, viewMode: "print" });
                  }}
                >
                  {renderWatermarkLayer(pg.pageNumber)}
                  {pg.showHeader && (() => {
                    const has3ZoneH = Boolean(layout.headerLeft || layout.headerCenter || layout.headerRight);
                    const hfCtx = {
                      title: docTitle || "Untitled Document",
                      author: authorName || "Author",
                      page: pg.pageNumber,
                      totalPages: Math.max(1, paginatedPages.length),
                      chapter: docOutlineHeadings[0]?.text || docTitle || "Chapter 1",
                      words,
                    };
                    return has3ZoneH ? (
                      <div
                        className={`page-header-bar page-hf-3zone hf-div-${layout.hfDividerStyle || "thin"}`}
                        style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
                      >
                        <span className="hf-z-left">{resolveHeaderFooterTemplate(layout.headerLeft, hfCtx)}</span>
                        <span className="hf-z-center">{resolveHeaderFooterTemplate(layout.headerCenter, hfCtx)}</span>
                        <span className="hf-z-right">{resolveHeaderFooterTemplate(layout.headerRight, hfCtx)}</span>
                      </div>
                    ) : (
                      <div
                        className={`page-header-bar hf-div-${layout.hfDividerStyle || "thin"}`}
                        style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
                      >
                        <span className="hf-input">{resolveHeaderFooterTemplate(pg.headerLabel, hfCtx)}</span>
                      </div>
                    );
                  })()}
                  <div
                    className={`prose-columns cols-${pg.columns} ${
                      layout.columnRule ? `col-rule-on col-rule-${layout.columnRuleStyle || "solid"}` : ""
                    } ${layout.firstLineIndent ? "first-line-indent" : ""} ${
                      layout.dropCap ? "enable-dropcap" : ""
                    }`}
                    data-review-mode={reviewMarkupMode}
                    style={{
                      flex: 1,
                      ["--para-gap" as string]: `${layout.paragraphSpacing}px`,
                      ["--col-gap" as string]: `${layout.columnGapMm ?? 10}mm`,
                    }}
                  >
                    <div
                      className="tiptap-prose paginated-html-page"
                      style={{
                        fontFamily: settings.dyslexiaFont
                          ? `"Arial Rounded MT Bold", "Verdana", "Padauk", sans-serif`
                          : `"${settings.fontFamily}", "Padauk", "Pyidaungsu", serif`,
                        fontSize: `${settings.fontSize}px`,
                        lineHeight: settings.lineHeight,
                        letterSpacing: `${layout.letterSpacing}px`,
                      }}
                      dangerouslySetInnerHTML={{
                        __html: pg.htmlContent || markdownToHtml(pg.markdown),
                      }}
                    />
                  </div>
                  {pg.showFooter && (() => {
                    const has3ZoneF = Boolean(layout.footerLeft || layout.footerCenter || layout.footerRight);
                    const hfCtx = {
                      title: docTitle || "Untitled Document",
                      author: authorName || "Author",
                      page: pg.pageNumber,
                      totalPages: Math.max(1, paginatedPages.length),
                      chapter: docOutlineHeadings[0]?.text || docTitle || "Chapter 1",
                      words,
                    };
                    return has3ZoneF ? (
                      <div
                        className={`page-footer-bar page-hf-3zone hf-div-${layout.hfDividerStyle || "thin"}`}
                        style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
                      >
                        <span className="hf-z-left">{resolveHeaderFooterTemplate(layout.footerLeft, hfCtx)}</span>
                        <span className="hf-z-center">{resolveHeaderFooterTemplate(layout.footerCenter, hfCtx)}</span>
                        <span className="hf-z-right">
                          {resolveHeaderFooterTemplate(layout.footerRight, hfCtx) ||
                            (layout.showPageNumbers ? pg.pageLabel : "")}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`page-footer-bar hf-div-${layout.hfDividerStyle || "thin"}`}
                        style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
                      >
                        <span className="hf-input">{resolveHeaderFooterTemplate(pg.footerLabel, hfCtx)}</span>
                        {layout.showPageNumbers && (
                          <span className="page-num-pill">{pg.pageLabel}</span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                );
              })
            ) : (
              <div
                className={
                  layout.viewMode === "web" && showWebToc && docOutlineHeadings.length > 0
                    ? "web-layout-shell"
                    : "single-sheet-shell"
                }
              >
                {layout.viewMode === "web" &&
                  showWebToc &&
                  docOutlineHeadings.length > 0 && (
                    <aside className="web-sticky-toc" aria-label="Web Document Outline">
                      <div className="web-toc-head">
                        <ListTree size={13} />
                        <span>On this page</span>
                      </div>
                      <nav className="web-toc-list">
                        {docOutlineHeadings.map((h, i) => (
                          <button
                            key={`${h.pos}-${i}`}
                            type="button"
                            className={`web-toc-item lvl-${Math.min(4, h.level)}`}
                            onClick={() =>
                              editor
                                .chain()
                                .focus()
                                .setTextSelection(
                                  Math.min(h.pos + 1, editor.state.doc.content.size)
                                )
                                .scrollIntoView()
                                .run()
                            }
                          >
                            {h.text}
                          </button>
                        ))}
                      </nav>
                    </aside>
                  )}

                <div key={docId} className={`${paperClass} doc-open-anim`} data-page-number={1} style={docBgStyle}>
                  {layout.viewMode === "web" &&
                    (webViewport === "tablet" || webViewport === "mobile") && (
                      <div className="web-device-chrome" aria-hidden="true">
                        <span className="wdc-dot r" />
                        <span className="wdc-dot y" />
                        <span className="wdc-dot g" />
                        <span className="wdc-url">
                          nekofolio.local/{docTitle.toLowerCase().replace(/\s+/g, "-")}
                        </span>
                      </div>
                    )}
                  {renderWatermarkLayer(1)}

                  {layout.showHeader && !layout.differentFirstPage && layout.viewMode === "print" && (() => {
                    const has3ZoneH = Boolean(layout.headerLeft || layout.headerCenter || layout.headerRight);
                    const hfCtx = {
                      title: docTitle || "Untitled Document",
                      author: authorName || "Author",
                      page: 1,
                      totalPages: Math.max(1, paginatedPages.length),
                      chapter: docOutlineHeadings[0]?.text || docTitle || "Chapter 1",
                      words,
                    };
                    return has3ZoneH ? (
                      <div
                        className={`page-header-bar page-hf-3zone hf-div-${layout.hfDividerStyle || "thin"}`}
                        style={{ fontSize: `${layout.hfFontSizePx ?? 11}px`, cursor: "pointer" }}
                        onClick={() => setShowHfStudio(true)}
                        title="Click or Double-Click to customize 3-Zone Header & Footer Studio (⌥⌘H)"
                      >
                        <span className="hf-z-left">{resolveHeaderFooterTemplate(layout.headerLeft, hfCtx)}</span>
                        <span className="hf-z-center">{resolveHeaderFooterTemplate(layout.headerCenter, hfCtx)}</span>
                        <span className="hf-z-right">{resolveHeaderFooterTemplate(layout.headerRight, hfCtx)}</span>
                      </div>
                    ) : (
                      <div
                        className={`page-header-bar hf-div-${layout.hfDividerStyle || "thin"}`}
                        style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
                      >
                        <input
                          className="hf-input"
                          value={layout.headerText}
                          onFocus={() =>
                            onSelCtxRef.current?.({
                              kind: "headerFooter",
                              hasSelection: false,
                              selectedText: "",
                              inTable: false,
                              inBlockquote: false,
                            })
                          }
                          onChange={(e) =>
                            onChangeLayout({ headerText: e.target.value })
                          }
                          placeholder={`${docTitle} — Header (Double-click for 3-Zone Studio)`}
                        />
                      </div>
                    );
                  })()}

                  <div
                    className={`prose-columns cols-${layout.viewMode === "web" ? 1 : layout.columns} ${
                      layout.columnRule && layout.viewMode !== "web"
                        ? `col-rule-on col-rule-${layout.columnRuleStyle || "solid"}`
                        : ""
                    } ${layout.firstLineIndent ? "first-line-indent" : ""} ${
                      layout.dropCap ? "enable-dropcap" : ""
                    }`}
                    data-review-mode={reviewMarkupMode}
                    style={{
                      flex: 1,
                      ["--para-gap" as string]: `${layout.paragraphSpacing}px`,
                      ["--col-gap" as string]: `${layout.columnGapMm ?? 10}mm`,
                    }}
                  >
                    <EditorContent
                      editor={editor}
                      className="tiptap-prose"
                      style={{
                        fontFamily: settings.dyslexiaFont
                          ? `"Arial Rounded MT Bold", "Verdana", "Padauk", sans-serif`
                          : `"${settings.fontFamily}", "Padauk", "Pyidaungsu", serif`,
                        fontSize: `${
                          settings.fontSize +
                          (layout.viewMode === "read" ? readFontDelta : 0)
                        }px`,
                        lineHeight:
                          layout.viewMode === "read"
                            ? Math.max(1.65, effectiveLineHeight)
                            : effectiveLineHeight,
                        letterSpacing: `${layout.letterSpacing}px`,
                      }}
                    />
                  </div>

                  {(layout.showFooter || layout.showPageNumbers) &&
                    !layout.differentFirstPage &&
                    layout.viewMode === "print" && (() => {
                      const has3ZoneF = Boolean(layout.footerLeft || layout.footerCenter || layout.footerRight);
                      const hfCtx = {
                        title: docTitle || "Untitled Document",
                        author: authorName || "Author",
                        page: 1,
                        totalPages: Math.max(1, paginatedPages.length),
                        chapter: docOutlineHeadings[0]?.text || docTitle || "Chapter 1",
                        words,
                      };
                      return has3ZoneF ? (
                        <div
                          className={`page-footer-bar page-hf-3zone hf-div-${layout.hfDividerStyle || "thin"}`}
                          style={{ fontSize: `${layout.hfFontSizePx ?? 11}px`, cursor: "pointer" }}
                          onClick={() => setShowHfStudio(true)}
                          title="Click or Double-Click to customize 3-Zone Header & Footer Studio (⌥⌘H)"
                        >
                          <span className="hf-z-left">{resolveHeaderFooterTemplate(layout.footerLeft, hfCtx)}</span>
                          <span className="hf-z-center">{resolveHeaderFooterTemplate(layout.footerCenter, hfCtx)}</span>
                          <span className="hf-z-right">
                            {resolveHeaderFooterTemplate(layout.footerRight, hfCtx) ||
                              (layout.showPageNumbers ? pageNumberLabel : "")}
                          </span>
                        </div>
                      ) : (
                        <div
                          className={`page-footer-bar hf-div-${layout.hfDividerStyle || "thin"}`}
                          style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
                        >
                          {layout.showFooter ? (
                            <input
                              className="hf-input"
                              value={layout.footerText}
                              onFocus={() =>
                                onSelCtxRef.current?.({
                                  kind: "headerFooter",
                                  hasSelection: false,
                                  selectedText: "",
                                  inTable: false,
                                  inBlockquote: false,
                                })
                              }
                              onChange={(e) =>
                                onChangeLayout({ footerText: e.target.value })
                              }
                              placeholder="Footer text… (Double-click for 3-Zone Studio)"
                            />
                          ) : (
                            <span />
                          )}
                          {layout.showPageNumbers && (
                            <span className="page-num-pill">{pageNumberLabel}</span>
                          )}
                        </div>
                      );
                    })()}
                </div>
              </div>
            )}
          </div>
          {floatingPageBadge && layout.viewMode === "print" && (
            <div className="floating-page-pill" aria-live="polite">
              {floatingPageBadge}
            </div>
          )}
        </div>
        {readingRulerOn && (
          <div
            className="reading-ruler-band"
            style={{ transform: `translate3d(0, ${readingRulerY - 18}px, 0)` }}
            aria-hidden="true"
          />
        )}

        {showReviewPane && (
          <ReviewingPanel
            trackChangesOn={trackChangesOn}
            markupMode={reviewMarkupMode}
            trackedChanges={trackedChanges}
            comments={comments}
            authorName={authorName || "Author"}
            onToggleTrackChanges={() => {
              setTrackChangesOn((v) => {
                const next = !v;
                emitCuteToast(
                  next ? "info" : "success",
                  next ? "Track Changes ON — edits are recorded" : "Track Changes OFF"
                );
                return next;
              });
            }}
            onChangeMarkupMode={setReviewMarkupMode}
            onJumpToChange={(ch) => {
              if (!editor || editor.isDestroyed) return;
              const maxPos = editor.state.doc.content.size;
              editor
                .chain()
                .focus()
                .setTextSelection({
                  from: Math.max(1, Math.min(ch.from, maxPos)),
                  to: Math.max(1, Math.min(ch.to, maxPos)),
                })
                .scrollIntoView()
                .run();
            }}
            onStepChange={(delta) => {
              if (!editor || editor.isDestroyed || trackedChanges.length === 0) return;
              const cur = editor.state.selection.from;
              let idx = trackedChanges.findIndex((c) => c.from > cur);
              if (delta > 0) {
                if (idx === -1) idx = 0;
              } else {
                const prevList = trackedChanges.filter((c) => c.to < cur);
                idx = prevList.length > 0 ? prevList.length - 1 : trackedChanges.length - 1;
              }
              const target = trackedChanges[idx];
              if (target) {
                const maxPos = editor.state.doc.content.size;
                editor
                  .chain()
                  .focus()
                  .setTextSelection({
                    from: Math.max(1, Math.min(target.from, maxPos)),
                    to: Math.max(1, Math.min(target.to, maxPos)),
                  })
                  .scrollIntoView()
                  .run();
              }
            }}
            onDecisionChange={(ch, decision) => {
              if (!editor || editor.isDestroyed) return;
              applyTrackedChangeDecision(editor, ch, decision);
              setTrackedChanges(collectTrackedChanges(editor.state.doc));
            }}
            onDecisionAll={(decision) => {
              if (!editor || editor.isDestroyed) return;
              const n = applyAllTrackedChangesDecision(editor, decision);
              setTrackedChanges(collectTrackedChanges(editor.state.doc));
              emitCuteToast(
                decision === "accept" ? "success" : "info",
                `${decision === "accept" ? "Accepted" : "Rejected"} ${n} change${n === 1 ? "" : "s"}`
              );
            }}
            onAddComment={(text) => {
              const { from, to, empty } = editor.state.selection;
              const quote = empty
                ? docTitle
                : editor.state.doc.textBetween(from, to, " ").slice(0, 120);
              const next: DocComment = {
                id: `cmt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                quote,
                text,
                author: authorName || "Author",
                createdAt: Date.now(),
                resolved: false,
                replies: [],
              };
              onChangeComments([next, ...comments]);
            }}
            onReplyComment={(commentId, replyText) => {
              onChangeComments(
                comments.map((c) =>
                  c.id === commentId
                    ? {
                        ...c,
                        replies: [
                          ...(c.replies || []),
                          {
                            id: `rep-${Date.now().toString(36)}`,
                            author: authorName || "Author",
                            text: replyText,
                            createdAt: Date.now(),
                          },
                        ],
                      }
                    : c
                )
              );
            }}
            onToggleResolveComment={(commentId) => {
              onChangeComments(
                comments.map((c) =>
                  c.id === commentId ? { ...c, resolved: !c.resolved } : c
                )
              );
            }}
            onDeleteComment={(commentId) => {
              onChangeComments(comments.filter((c) => c.id !== commentId));
            }}
            onClose={() => setShowReviewPane(false)}
          />
        )}

        {showComments && !showReviewPane && (
          <div className="comments-pane">
            <div className="ai-header">
              <span className="ai-title">Comments ({comments.length})</span>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowComments(false)}
              >
                <X size={14} />
              </button>
            </div>
            <div className="comments-list">
              {comments.length === 0 ? (
                <p className="empty-hint">
                  Select text and click "New Comment" to add review notes.
                </p>
              ) : (
                comments.map((c) => (
                  <div
                    key={c.id}
                    className={`comment-card ${c.resolved ? "resolved" : ""}`}
                  >
                    <div className="comment-meta">
                      <strong>{c.author}</strong>
                      <div className="diff-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() =>
                            onChangeComments(
                              comments.map((x) =>
                                x.id === c.id
                                  ? { ...x, resolved: !x.resolved }
                                  : x
                              )
                            )
                          }
                          title="Resolve"
                        >
                          <CheckCircle2 size={13} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() =>
                            onChangeComments(
                              comments.filter((x) => x.id !== c.id)
                            )
                          }
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="comment-quote">“{c.quote}”</div>
                    <div className="comment-body">{c.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Complete Upgraded Word Bottom Status Bar */}
      <div className="word-statusbar">
        <div className="ws-left">
          <button
            type="button"
            className="ws-btn ws-page-pill"
            onClick={() => (layout.viewMode === "web" ? setShowWebToc((v) => !v) : setShowGoTo(true))}
            title={layout.viewMode === "web" ? "Toggle Web Outline TOC" : "Go To Page (⌘G)"}
          >
            {layout.viewMode === "web" ? `Web Layout · ${webViewport}` : statusPageLabel}
          </button>
          <span className="ws-sep">|</span>
          <button
            type="button"
            className="ws-btn"
            onClick={() => (layout.viewMode === "web" ? onChangeLayout({ viewMode: "print" }) : setShowMarginStudio(true))}
            title={layout.viewMode === "web" ? "Switch to Print Layout" : "Open Margin & Page Setup Studio"}
          >
            {layout.viewMode === "web"
              ? "Continuous Responsive"
              : `${paperMetric.label.split(" (")[0]} · ${layout.orientation === "landscape" ? "Landscape" : "Portrait"} · ${layout.margins}`}
          </button>
          <span className="ws-sep">|</span>
          <button
            type="button"
            className="ws-btn"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            title="Insert Page Break (⌘Enter)"
          >
            <SeparatorHorizontal size={11} /> +Page
          </button>
          <span className="ws-sep">|</span>
          <button
            type="button"
            className="ws-btn"
            onClick={() => setShowWordCountModal(true)}
            title="Word Count & Myanmar Syllables"
          >
            {words.toLocaleString()} words
          </button>
          <span className="ws-sep">|</span>
          <span>{chars.toLocaleString()} chars</span>
          {hasSelection && (
            <>
              <span className="ws-sep">|</span>
              <span className="sel-badge">{selectedWords} selected</span>
            </>
          )}
          <span className="ws-sep">|</span>
          <span>{docLanguageLabel}</span>
          <span className="ws-sep">|</span>
          {(() => {
            const activeDocFmt = (allDocs.find((d) => d.id === docId)?.fileFormat || "docx").toUpperCase();
            const isWord = activeDocFmt === "DOCX" || activeDocFmt === "DOTX" || activeDocFmt === "DOC";
            return (
              <span
                className={`nf-word-compat-pill ${isWord ? "is-word" : ""}`}
                title={`Active Format: .${activeDocFmt} · High-Fidelity Word OOXML Round-Trip (Lists, Merged Tables, Track Changes, Comments, Footnotes & Custom Margins)`}
              >
                {activeDocFmt === "DOCX"
                  ? "DOCX · OOXML"
                  : activeDocFmt === "DOC"
                  ? "DOC · Compat"
                  : activeDocFmt}
              </span>
            );
          })()}
          <span className="ws-sep">|</span>
          {(() => {
            const spellCnt = inlineLints.filter((l) => l.severity === "spell").length;
            const gramCnt = inlineLints.filter((l) => l.severity === "grammar").length;
            const styleCnt = inlineLints.filter((l) => l.severity === "style").length;
            const totalEn = spellCnt + gramCnt + styleCnt;
            const showMyLabel =
              settings.uiLanguage === "my" ||
              settings.uiLanguage === "bilingual" ||
              /[\u1000-\u109F]/.test(markdown);
            return (
              <button
                type="button"
                className={`ws-btn ws-lint-pill ${inlineGrammarMasterOn ? "active" : ""}`}
                onClick={() =>
                  onChangeSettings({
                    preferences: {
                      ...(settings.preferences ?? {}),
                      inlineGrammarUnderlines: !inlineGrammarMasterOn,
                    },
                  })
                }
                title="Click to Show / Hide Spell (Red), Grammar (Blue) & Style (Purple) Underlines"
              >
                <SpellCheck size={12} />
                {!inlineGrammarMasterOn ? (
                  <span>Lint Off</span>
                ) : totalEn === 0 && !hasSpellIssue ? (
                  <span>{showMyLabel ? "✓ MY+EN OK" : "✓ Spelling OK"}</span>
                ) : (
                  <span className="ws-lint-counts">
                    {spellCnt > 0 && <span className="lc-spell">{spellCnt} Spell</span>}
                    {gramCnt > 0 && <span className="lc-gram">{gramCnt} Gram</span>}
                    {styleCnt > 0 && <span className="lc-style">{styleCnt} Style</span>}
                    {totalEn === 0 && hasSpellIssue && <span>⚠ Script Hint</span>}
                  </span>
                )}
              </button>
            );
          })()}
          <span className="ws-sep">|</span>
          <CuteWritingBuddy
            words={words}
            dailyGoal={settings.dailyGoal}
            issueCount={inlineLints.length}
            cuteMode={Boolean(settings.preferences?.cuteMode)}
            onCheerClick={() => {
              const isMy = settings.uiLanguage === "my" || settings.uiLanguage === "bilingual";
              const cheers = isMy
                ? [
                    "You’re writing wonderfully today! ✨ စာရေးတာ အရမ်းကောင်းနေပါတယ်နော် 🎀",
                    "Every sentence brings your work to life! 🌸 ဆက်ရေးကြစို့~",
                    "Take a cozy sip of tea & keep shining! 🍵✨",
                  ]
                : [
                    "You’re writing wonderfully today! ✨",
                    "Every sentence brings your work to life!",
                    "Steady progress — keep up the great flow!",
                  ];
              emitCuteToast(
                "info",
                "NekoOffice Writing Buddy",
                cheers[words % cheers.length]
              );
            }}
          />
          <span className="ws-sep">|</span>
          <button
            type="button"
            className="ws-btn"
            onClick={handleRunAccessibilityCheck}
            title="Accessibility Status"
          >
            {hasA11yIssue ? "⚠ A11y" : "✓ A11y OK"}
          </button>
          <span className="ws-sep">|</span>
          <button
            type="button"
            className="ws-btn ws-save-pill"
            onClick={() => {
              onSaveFile?.();
              secretTapRef.current += 1;
              if (secretTapTimerRef.current !== null) window.clearTimeout(secretTapTimerRef.current);
              secretTapTimerRef.current = window.setTimeout(() => {
                secretTapRef.current = 0;
              }, 1400);
              if (secretTapRef.current >= 3) {
                secretTapRef.current = 0;
                window.dispatchEvent(new CustomEvent("inkwell:secret-star-flag"));
              }
            }}
            title="Save Document Now (⌘S / Ctrl+S)"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          {secretFlagPinned && (
            <button
              type="button"
              className="ws-secret-flag-pin"
              onClick={() => window.dispatchEvent(new CustomEvent("inkwell:secret-star-flag"))}
              title="★ Secret Red-Star Emblem"
            >
              <RedWhiteStarFlagSvg width={18} height={12} />
            </button>
          )}
        </div>

        <div className="ws-right">
          <button
            type="button"
            className={`ws-btn ${settings.showFloatingDock ? "active" : ""}`}
            onClick={() =>
              onChangeSettings({ showFloatingDock: !settings.showFloatingDock })
            }
            title="Show / Hide Floating Studio Bar"
          >
            <SlidersHorizontal size={11} /> Dock
          </button>
          <span className="ws-sep">|</span>
          <button
            type="button"
            className={`ws-btn ${showReadingComfort || readingRulerOn || focusLineOn || highlightParaOn || settings.docBackground === "sepia" || settings.docBackground === "warm" ? "active" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              setShowReadingComfort((v) => !v);
            }}
            title="Reading Comfort (Sepia, Warm, Reading Ruler, Focus Line) & Accessibility"
          >
            <Eye size={12} /> Comfort
          </button>
          <span className="ws-sep">|</span>
          <button
            type="button"
            className={`ws-icon ${layout.viewMode === "read" ? "active" : ""}`}
            onClick={() =>
              onChangeLayout({
                viewMode: layout.viewMode === "read" ? "print" : "read",
              })
            }
            title="Reading Mode"
          >
            <BookOpen size={13} />
          </button>
          <button
            type="button"
            className={`ws-icon ${layout.viewMode === "print" && !layout.multiplePages ? "active" : ""}`}
            onClick={() => onChangeLayout({ viewMode: "print", multiplePages: false })}
            title="Print Layout (Auto-Paginated)"
          >
            <FileText size={13} />
          </button>
          <button
            type="button"
            className={`ws-icon ${layout.viewMode === "web" ? "active" : ""}`}
            onClick={() => onChangeLayout({ viewMode: "web", multiplePages: false })}
            title="Web Layout (Continuous)"
          >
            <Globe size={13} />
          </button>
          <button
            type="button"
            className={`ws-icon ${zenMode ? "active" : ""}`}
            onClick={onToggleZen}
            title="Zen Writing Mode (Calm Focus)"
            aria-label="Toggle Zen Mode"
          >
            <Maximize2 size={13} />
          </button>
          {onToggleFullDisplay && (
            <button
              type="button"
              className={`ws-icon ws-fullscreen-btn ${isFullDisplay ? "active" : ""}`}
              onClick={onToggleFullDisplay}
              title={
                isFullDisplay
                  ? "Exit Full Display (Esc)"
                  : "Full Display — Request Browser / Device Fullscreen (F11)"
              }
              aria-label={isFullDisplay ? "Exit Full Display" : "Enter Full Display"}
              aria-pressed={isFullDisplay}
            >
              {isFullDisplay ? <Minimize2 size={13} /> : <Scan size={13} />}
            </button>
          )}
          <button
            type="button"
            className={`ws-icon ${layout.multiplePages ? "active" : ""}`}
            onClick={() =>
              onChangeLayout({ viewMode: "print", multiplePages: !layout.multiplePages })
            }
            title="Multiple Pages Spread Overview"
          >
            <Columns2 size={13} />
          </button>
          {onOpenDeviceGuide && (
            <button
              type="button"
              className="ws-btn ws-guide-btn"
              onClick={onOpenDeviceGuide}
              title="User Guide for This Device · သင့်စက်အတွက် အသုံးပြုနည်း"
            >
              <HelpCircle size={12} /> Guide
            </button>
          )}
          <span className="ws-sep">|</span>
          <button
            type="button"
            className="ws-icon"
            onClick={() => setZoom((z) => Math.max(50, z - 10))}
            title="Zoom Out"
          >
            <ZoomOut size={13} />
          </button>
          <input
            type="range"
            className="zoom-slider"
            min={50}
            max={250}
            step={5}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
          <button
            type="button"
            className="ws-icon"
            onClick={() => setZoom((z) => Math.min(250, z + 10))}
            title="Zoom In"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="ws-btn ws-zoom-label"
            onClick={() => setZoom(100)}
            title="Click to reset zoom to 100%"
          >
            {zoom}%
          </button>
        </div>
      </div>

      {showPaperSetup && (
        <PaperSetupModal
          layout={layout}
          activeSectionIndex={activeSectionIndex}
          onApply={(patch, scope, secIdx) => {
            if (scope === "section" && secIdx > 1) {
              const curOv = layout.sectionOverrides ?? {};
              onChangeLayout({
                sectionOverrides: {
                  ...curOv,
                  [secIdx]: { ...(curOv[secIdx] ?? {}), ...patch },
                },
              });
            } else {
              onChangeLayout(patch);
            }
          }}
          onClose={() => setShowPaperSetup(false)}
        />
      )}

      {symbolStudioTab && (
        <SymbolIconStudio
          initialTab={symbolStudioTab}
          onInsertSymbol={(sym) => {
            editor.chain().focus().insertContent(sym).run();
          }}
          onInsertSvgImage={(src, alt, sizePx) => {
            editor
              .chain()
              .focus()
              .insertContent(
                `<img src="${src}" alt="${alt.replace(/"/g, "&quot;")}" style="display:inline-block;width:${sizePx}px;height:${sizePx}px;vertical-align:middle;margin:0 3px" />`
              )
              .run();
          }}
          onClose={() => setSymbolStudioTab(null)}
        />
      )}

      {showReadingComfort && (
        <ReadingComfortPopover
          pos={{ bottom: 52, right: 16 }}
          settings={settings}
          layout={layout}
          zenMode={zenMode}
          onChangeSettings={onChangeSettings}
          onChangeLayout={onChangeLayout}
          onToggleZen={onToggleZen}
          onClose={() => setShowReadingComfort(false)}
        />
      )}

      {showBatchConvert && (
        <BatchConvertModal onClose={() => setShowBatchConvert(false)} />
      )}

      {richObjectTab && (
        <RichObjectsModal
          initialTab={richObjectTab}
          onInsertHtml={(html) => editor.chain().focus().insertContent(html).run()}
          onOpenSymbolStudio={() => setSymbolStudioTab("open-symbols")}
          onClose={() => setRichObjectTab(null)}
        />
      )}

      {showTocStudio && (() => {
        const tocEntries: TocHeadingEntry[] = [];
        let hasToc = false;
        editor.state.doc.descendants((node, pos) => {
          if (node.type.name === "blockquote" && node.attrs?.tocBlock === "true") {
            hasToc = true;
          }
          const st = activeStyles.find((s) => s.id === node.attrs?.styleId);
          const lvl =
            node.attrs?.outlineLevel != null
              ? Number(node.attrs.outlineLevel)
              : st
              ? st.outlineLevel
              : node.type.name === "heading"
              ? Number(node.attrs?.level || 1)
              : 0;
          const txt = node.textContent.trim();
          if (lvl > 0 && txt) {
            tocEntries.push({
              level: lvl,
              text: txt,
              pos,
              pageNumber: resolveActivePageAtPos(pos, liveBreaksRef.current),
            });
          }
        });
        return (
          <TocStudioModal
            headings={tocEntries}
            hasExistingToc={hasToc}
            onInsertOrUpdateToc={handleInsertOrUpdateToc}
            onJumpToPos={(pos) =>
              editor
                .chain()
                .focus()
                .setTextSelection(Math.min(pos + 1, editor.state.doc.content.size))
                .scrollIntoView()
                .run()
            }
            onClose={() => setShowTocStudio(false)}
          />
        );
      })()}

      {activeLintPopover && (
        <div
          className={`inline-lint-popover sev-${activeLintPopover.lint.severity}`}
          style={{ top: activeLintPopover.y, left: activeLintPopover.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="ilp-head">
            <span className={`ilp-badge sev-${activeLintPopover.lint.severity}`}>
              {activeLintPopover.lint.kindLabel}
            </span>
            <code className="ilp-problem">“{activeLintPopover.lint.problem}”</code>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setActiveLintPopover(null)}
              aria-label="Close"
            >
              <X size={13} />
            </button>
          </div>
          <p className="ilp-msg">{activeLintPopover.lint.message}</p>
          {activeLintPopover.lint.suggestions.length > 0 && (
            <div className="ilp-sugs">
              {activeLintPopover.lint.suggestions.map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="ilp-sug-btn"
                  onClick={() => {
                    const { from, to } = activeLintPopover.lint;
                    const docSize = editor.state.doc.content.size;
                    const safeFrom = Math.max(1, Math.min(docSize, from));
                    const safeTo = Math.max(safeFrom, Math.min(docSize, to));
                    editor
                      .chain()
                      .focus()
                      .insertContentAt({ from: safeFrom, to: safeTo }, sug)
                      .run();
                    setActiveLintPopover(null);
                  }}
                >
                  {sug === "" ? "(Remove)" : sug}
                </button>
              ))}
            </div>
          )}
          <div className="ilp-actions">
            {activeLintPopover.lint.severity === "spell" && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  const word = activeLintPopover.lint.problem.trim();
                  if (word) {
                    onChangeSettings({
                      customDictionary: Array.from(
                        new Set([...(settings.customDictionary ?? []), word])
                      ),
                    });
                    emitCuteToast("success", `Added “${word}” to Dictionary ✨`);
                  }
                  setActiveLintPopover(null);
                }}
              >
                + Dictionary
              </button>
            )}
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                const key = `${activeLintPopover.lint.from}:${activeLintPopover.lint.problem.toLowerCase()}`;
                setIgnoredLintKeys((prev) =>
                  prev.includes(key) ? prev : [...prev, key]
                );
                setActiveLintPopover(null);
              }}
            >
              Ignore
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                onChangeSettings({
                  preferences: {
                    ...(settings.preferences ?? {}),
                    inlineGrammarUnderlines: false,
                  },
                });
                setActiveLintPopover(null);
              }}
            >
              Hide Underlines
            </button>
          </div>
        </div>
      )}

      {activeCitePopover && (
        <div
          className="cite-popover-card"
          style={{ top: activeCitePopover.y, left: activeCitePopover.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header" style={{ marginBottom: 4 }}>
            <strong style={{ fontSize: 12 }}>Inline Citation {activeCitePopover.raw}</strong>
            <button type="button" className="icon-btn" onClick={() => setActiveCitePopover(null)}>
              <X size={13} />
            </button>
          </div>
          {activeCitePopover.matched.map((item) => (
            <div key={item.id} className="cite-item-card">
              <div className="cite-item-title">{formatSimpleBibliographyLine(item)}</div>
            </div>
          ))}
          {activeCitePopover.missing.map((m, i) => (
            <div key={i} className="cite-item-meta">
              <span>Missing: {m.authorKey} ({m.year})</span>
              {onUpdateCitations && (
                <button
                  type="button"
                  className="ribbon-pill-btn active"
                  onClick={() => {
                    const newItem: CslCitationItem = {
                      id: `${m.authorKey.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${m.year}`,
                      type: "book",
                      title: `${m.authorKey} (${m.year})`,
                      author: [{ literal: m.authorKey }],
                      issued: { "date-parts": [[parseInt(m.year, 10) || 2024]] },
                      rawText: `${m.authorKey} (${m.year}).`,
                    };
                    const { merged } = mergeCitationsUnique(citations, [newItem]);
                    onUpdateCitations(merged);
                    setActiveCitePopover(null);
                  }}
                >
                  + Add Source
                </button>
              )}
            </div>
          ))}
          <div className="fi-btn-grid">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                onOpenPanel("citations");
                setActiveCitePopover(null);
              }}
            >
              Open Citations Panel
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                handleAutoLinkInlineCitations();
                setActiveCitePopover(null);
              }}
            >
              Link &amp; Sync All
            </button>
          </div>
        </div>
      )}

      {showCoverGallery && (
        <CoverGalleryModal
          currentStyle={layout.coverStyle}
          layout={layout}
          onChangeLayout={onChangeLayout}
          onSelect={(coverStyle) =>
            onChangeLayout({ showCoverPage: true, coverStyle })
          }
          onClose={() => setShowCoverGallery(false)}
        />
      )}

      {showEquationModal && (
        <OptionalPanelBoundary name="Equation Studio">
          <EquationModal
            onInsertHtml={(html) => editor.chain().focus().insertContent(html).run()}
            onClose={() => setShowEquationModal(false)}
          />
        </OptionalPanelBoundary>
      )}

      {showCompareModal && (
        <CompareModal
          docs={allDocs}
          activeDocId={docId}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {lookupDialog && (
        <div
          className="modal-backdrop dict-modal-backdrop"
          onClick={() => setLookupDialog(null)}
        >
          <div
            className="modal-card dict-studio-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={lookupDialog.title}
          >
            <div className="dict-modal-head">
              <div className="dict-modal-title-row">
                <span className="dict-modal-ico">
                  <BookA size={16} />
                </span>
                <div>
                  <h3>
                    {lookupDialog.kind === "dict" && lookupDialog.query
                      ? `Dictionary · ${lookupDialog.query}`
                      : lookupDialog.title}
                  </h3>
                  <small>
                    {lookupDialog.kind === "dict"
                      ? "100% Offline · Ornagai EN↔MY · WordNet · Multilingual"
                      : lookupDialog.kind === "synonyms"
                      ? "Offline Open English WordNet Thesaurus"
                      : "NekoFolio Inspector"}
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setLookupDialog(null)}
                aria-label="Close Dictionary Dialog"
              >
                <X size={16} />
              </button>
            </div>

            {lookupDialog.kind === "dict" && (
              <div className="dict-modal-toolbar">
                <div className="dict-modal-search">
                  <Search size={13} />
                  <input
                    type="text"
                    value={lookupDialog.query ?? ""}
                    onChange={(e) =>
                      setLookupDialog((prev) =>
                        prev ? { ...prev, query: e.target.value } : prev
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && lookupDialog.query?.trim()) {
                        void runDictionaryPopupSearch(
                          lookupDialog.query,
                          lookupDialog.packFilter || "all"
                        );
                      }
                    }}
                    placeholder="Look up another English or Myanmar word…"
                  />
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      if (lookupDialog.query?.trim()) {
                        void runDictionaryPopupSearch(
                          lookupDialog.query,
                          lookupDialog.packFilter || "all"
                        );
                      }
                    }}
                  >
                    Lookup
                  </button>
                </div>
                <div className="dict-pack-pills">
                  {(
                    [
                      ["all", "All"],
                      ["ornagai", "EN↔MY"],
                      ["oewn", "WordNet"],
                      ["volubilis", "TH↔EN"],
                      ["cedict", "ZH↔EN"],
                      ["edict2", "JA↔EN"],
                    ] as const
                  ).map(([pid, lbl]) => (
                    <button
                      key={pid}
                      type="button"
                      className={`dict-filter-pill ${
                        (lookupDialog.packFilter || "all") === pid ? "active" : ""
                      }`}
                      onClick={() => {
                        if (lookupDialog.query?.trim()) {
                          void runDictionaryPopupSearch(lookupDialog.query, pid);
                        }
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="dict-modal-scroll">
              {lookupDialog.loading ? (
                <div className="dict-modal-loading">
                  <span>✨ Looking up offline dictionary entries…</span>
                </div>
              ) : lookupDialog.kind === "dict" ? (
                <>
                  {lookupDialog.myanmarPos && (
                    <div className="dict-v2-card pos-noun compact">
                      <div className="dict-v2-head">
                        <div className="dict-v2-word-group">
                          <h4 className="dict-v2-headword">{lookupDialog.query}</h4>
                          <div className="dict-v2-badges">
                            <span className="dict-pos-pill pos-noun">
                              {lookupDialog.myanmarPos}
                            </span>
                            <span className="dict-pack-pill pack-ornagai">
                              MYANMAR 65K LEXICON
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  {(lookupDialog.entries ?? []).length > 0 ? (
                    (lookupDialog.entries ?? []).map((entry, idx) => (
                      <DictionaryCardItem
                        key={`${entry.packId}-${entry.headword}-${idx}`}
                        entry={entry}
                        onSelectWord={(w) =>
                          void runDictionaryPopupSearch(w, lookupDialog.packFilter || "all")
                        }
                        onInsertText={(snippet) => {
                          editor.chain().focus().insertContent(snippet).run();
                          setLookupDialog(null);
                        }}
                      />
                    ))
                  ) : !lookupDialog.myanmarPos ? (
                    <CuteEmptyState
                      mascot="bunny"
                      title={`No offline entry for “${lookupDialog.query || ""}”`}
                      subtitle="Try a base root word or switch the language pack filter above."
                    />
                  ) : null}
                </>
              ) : lookupDialog.kind === "synonyms" ? (
                (lookupDialog.synonyms ?? []).length > 0 ? (
                  <div className="dict-syn-modal-body">
                    <p className="dict-syn-hint">
                      Click any synonym to replace your selected word, or double-click to define it:
                    </p>
                    <div className="dict-syn-modal-grid">
                      {(lookupDialog.synonyms ?? []).map((syn) => (
                        <button
                          key={syn}
                          type="button"
                          className="dict-syn-modal-chip"
                          onClick={() => {
                            const { empty } = editor.state.selection;
                            if (!empty) {
                              editor
                                .chain()
                                .focus()
                                .deleteSelection()
                                .insertContent(syn)
                                .run();
                            } else {
                              editor.chain().focus().insertContent(syn).run();
                            }
                            setLookupDialog(null);
                            emitCuteToast("success", `Replaced with “${syn}” ✨`);
                          }}
                        >
                          {syn}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <CuteEmptyState
                    mascot="owl"
                    title="No WordNet Synonyms Found"
                    subtitle={lookupDialog.body || "Try selecting a single English root word."}
                  />
                )
              ) : (
                <pre className="dict-result">{lookupDialog.body}</pre>
              )}
            </div>
          </div>
        </div>
      )}

      {imgPropsDialog && (
        <div
          className="modal-backdrop"
          onClick={() => setImgPropsDialog(null)}
        >
          <div
            className="modal-card"
            style={{ width: 400 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Image Properties</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setImgPropsDialog(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="wc-table">
              <div><span>Dimensions</span><strong>{imgPropsDialog.width} × {imgPropsDialog.height}px</strong></div>
              <div><span>Alt Text</span><strong>{imgPropsDialog.alt}</strong></div>
              <div><span>Layout Style</span><strong>{imgPropsDialog.style}</strong></div>
            </div>
          </div>
        </div>
      )}

      {accessibilityReport && (
        <div
          className="modal-backdrop"
          onClick={() => setAccessibilityReport(null)}
        >
          <div
            className="modal-card"
            style={{ width: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Accessibility Checker</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setAccessibilityReport(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="wc-table">
              {accessibilityReport.map((msg, i) => (
                <div key={i}>
                  <span>{msg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showWordCountModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowWordCountModal(false)}
        >
          <div
            className="modal-card"
            style={{ width: 380 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Word Count & Readability</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowWordCountModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="wc-table">
              <div><span>Pages (Estimated)</span><strong>{estimatedPages}</strong></div>
              <div><span>Total Words</span><strong>{words.toLocaleString()}</strong></div>
              <div><span>Myanmar Words (Lexicon)</span><strong>{myanmarStats.myanmarWords.toLocaleString()}</strong></div>
              <div><span>Myanmar Syllables</span><strong>{myanmarStats.myanmarSyllables.toLocaleString()}</strong></div>
              <div><span>Characters (with spaces)</span><strong>{chars.toLocaleString()}</strong></div>
              <div><span>Characters (no spaces)</span><strong>{charsNoSpaces.toLocaleString()}</strong></div>
              <div><span>Paragraphs</span><strong>{paragraphs}</strong></div>
              <div><span>Reading Time</span><strong>~{Math.max(1, Math.ceil(words / 200))} min</strong></div>
              <div>
                <span>Flesch Readability (Est.)</span>
                <strong>
                  {Math.max(
                    10,
                    Math.min(
                      99,
                      Math.round(
                        206.835 - 1.015 * (words / Math.max(1, paragraphs)) - 60
                      )
                    )
                  )}{" "}
                  / 100
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {styleModal && (
        <StyleEditorModal
          mode={styleModal.mode}
          initialStyle={styleModal.initialStyle}
          fonts={fonts}
          onSave={(saved, applyNow) => {
            const exists = activeStyles.some((s) => s.id === saved.id);
            const updatedList = exists
              ? activeStyles.map((s) => (s.id === saved.id ? saved : s))
              : [...activeStyles, saved];
            onUpdateDocStyles?.(updatedList);
            if (applyNow) {
              applyDocStyle(saved);
            }
            setStyleModal(null);
          }}
          onDelete={(styleId) => {
            onUpdateDocStyles?.(activeStyles.filter((s) => s.id !== styleId));
            setStyleModal(null);
          }}
          onResetDefault={(styleId) => {
            const cleaned = activeStyles.filter((s) => s.id !== styleId);
            onUpdateDocStyles?.(ensureValidStyleList(cleaned));
          }}
          onClose={() => setStyleModal(null)}
        />
      )}

      {drawModalTool && (
        <DrawCanvasModal
          initialTool={drawModalTool}
          onInsertDrawing={(src, alt) =>
            editor.chain().focus().setImage({ src, alt }).run()
          }
          onClose={() => setDrawModalTool(null)}
        />
      )}

      {showMailMerge && (
        <MailMergeModal
          activeMarkdown={markdown}
          onInsertPlaceholder={(token) =>
            editor.chain().focus().insertContent(token).run()
          }
          onGenerateMerged={(mergedMd) =>
            editor.commands.setContent(markdownToHtml(mergedMd), true)
          }
          onClose={() => setShowMailMerge(false)}
        />
      )}

      {(showGoTo || showCrossRef) && (() => {
        const curChapters: NonNullable<SelectedObjectContext["headingsList"]> = [];
        editor.state.doc.descendants((node, pos) => {
          const st = activeStyles.find((s) => s.id === node.attrs?.styleId);
          const lvl =
            node.attrs?.outlineLevel != null
              ? Number(node.attrs.outlineLevel)
              : st
              ? st.outlineLevel
              : node.type.name === "heading"
              ? Number(node.attrs?.level || 1)
              : 0;
          const txt = node.textContent.trim();
          if (lvl > 0 && txt) {
            curChapters.push({ level: lvl, text: txt, pos });
          }
        });
        const curBookmarks = Array.from(
          editor.getText().matchAll(/🔖\s*\[([^\]]+)\]/g)
        ).map((m) => m[1]);
        return showGoTo ? (
          <GoToModal
            headings={curChapters}
            bookmarks={curBookmarks}
            estimatedPages={estimatedPages}
            onJumpPage={(pg) =>
              window.dispatchEvent(new CustomEvent("inkwell:jump-page", { detail: pg }))
            }
            onJumpPos={(pos) =>
              editor.chain().focus().setTextSelection(Math.min(pos + 1, editor.state.doc.content.size)).scrollIntoView().run()
            }
            onFindText={(txt) =>
              window.dispatchEvent(
                new CustomEvent("inkwell:find-next", {
                  detail: { query: txt, caseSensitive: false },
                })
              )
            }
            onClose={() => setShowGoTo(false)}
          />
        ) : (
          <CrossRefModal
            headings={curChapters}
            bookmarks={curBookmarks}
            onInsertText={(snippet) =>
              editor.chain().focus().insertContent(markdownToHtml(snippet)).run()
            }
            onClose={() => setShowCrossRef(false)}
          />
        );
      })()}

      {onlineMediaTab && (
        <OnlineMediaModal
          initialTab={onlineMediaTab}
          onInsertImageUrl={(src, alt) =>
            editor.chain().focus().setImage({ src, alt }).run()
          }
          onInsertIconOrText={(txt) =>
            editor.chain().focus().insertContent(txt).run()
          }
          onClose={() => setOnlineMediaTab(null)}
        />
      )}

      {showPluginsModal && (
        <PluginsModal
          tools={tools}
          dictPacks={dictPacks}
          settings={settings}
          onChangeSettings={onChangeSettings}
          onClose={() => setShowPluginsModal(false)}
        />
      )}

      {showHelpModal && (
        <HelpModal
          onOpenShortcuts={onOpenShortcuts}
          onClose={() => setShowHelpModal(false)}
        />
      )}

      {textPrediction && layout.viewMode !== "read" && (
        <button
          type="button"
          className="text-prediction-bar"
          onClick={() => {
            editor.chain().focus().insertContent(`${textPrediction} `).run();
            setTextPrediction(null);
          }}
          title="Press Tab or click to insert predicted completion"
        >
          <span>✨ Tab to complete:</span>
          <strong>…{textPrediction}</strong>
        </button>
      )}

      {fancyStudioTab && (
        <FancyConvertStudio
          open={Boolean(fancyStudioTab)}
          initialTab={fancyStudioTab}
          onClose={() => setFancyStudioTab(null)}
          editor={editor}
          liveTypingMode={liveTypingMode}
          onChangeLiveTypingMode={setLiveTypingMode}
          liveFancyStyle={liveFancyStyle}
          onChangeLiveFancyStyle={setLiveFancyStyle}
          onOpenKeyboardDock={() => window.dispatchEvent(new CustomEvent("nekofolio:open-keyboard-dock"))}
        />
      )}

      {liveTypingMode !== "off" && (
        <div
          style={{
            position: "fixed",
            bottom: 42,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 85,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 14px",
            borderRadius: 99,
            background: "rgba(15, 23, 42, 0.92)",
            color: "#fff",
            fontSize: 12,
            boxShadow: "0 8px 24px rgba(0,0,0,0.26)",
            backdropFilter: "blur(10px)",
          }}
        >
          <span>
            {liveTypingMode === "fancy"
              ? `✨ Live Fancy: ${FANCY_FONT_OPTIONS.find((f) => f.id === liveFancyStyle)?.preview || "𝐁"}`
              : `${LIVE_TYPING_MODE_META.find((m) => m.id === liveTypingMode)?.badge} ${LIVE_TYPING_MODE_META.find((m) => m.id === liveTypingMode)?.label} ON`}
          </span>
          <button
            type="button"
            style={{
              background: "rgba(255,255,255,0.18)",
              border: "none",
              color: "#fff",
              borderRadius: 99,
              padding: "2px 8px",
              cursor: "pointer",
              fontSize: 11,
            }}
            onClick={() => setFancyStudioTab("live")}
          >
            Switch
          </button>
          <button
            type="button"
            style={{
              background: "#ef4444",
              border: "none",
              color: "#fff",
              borderRadius: 99,
              padding: "2px 8px",
              cursor: "pointer",
              fontSize: 11,
              fontWeight: 700,
            }}
            onClick={() => {
              setLiveTypingMode("off");
              if (liveTypingMode === "fancy") setLiveFancyStyle("normal");
            }}
          >
            ✕ Off
          </button>
        </div>
      )}

      {showClipboardHistory && (
        <ClipboardHistoryModal
          history={clipboardHistory}
          onPasteItem={(txt) => editor.chain().focus().insertContent(txt).run()}
          onClearHistory={() => onClearClipboardHistory?.()}
          onClose={() => setShowClipboardHistory(false)}
        />
      )}

      {showFindReplaceFmt && (
        <FindReplaceFormattingModal
          onApply={handleApplyFindReplaceFormatting}
          onClose={() => setShowFindReplaceFmt(false)}
        />
      )}

      {showTextToTable && (
        <TextToTableModal
          initialText={getSelectedText()}
          onConvert={(txt, delim) => {
            const html = convertTextToTableHtml(txt, delim);
            if (html) editor.chain().focus().insertContent(html).run();
          }}
          onClose={() => setShowTextToTable(false)}
        />
      )}

      {dblClickPopup && (
        <div
          className="dblclick-popover"
          style={{ top: dblClickPopup.y, left: dblClickPopup.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="dbl-pop-head">
            <strong>
              {dblClickPopup.kind === "image"
                ? "Image Quick Actions"
                : dblClickPopup.kind === "headerFooter"
                ? `${dblClickPopup.zone === "header" ? "Header" : "Footer"} Setup`
                : dblClickPopup.kind === "table"
                ? "Table Quick Design & Formulas"
                : dblClickPopup.kind === "link"
                ? "Edit Hyperlink"
                : "Page & Margin Setup"}
            </strong>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setDblClickPopup(null)}
            >
              <X size={13} />
            </button>
          </div>

          {dblClickPopup.kind === "image" && (
            <div className="dbl-pop-body">
              <div className="fi-btn-grid">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    updateSelectedImageAttrs(dblClickPopup.imgPos, {
                      style: "width:50%;height:auto;display:block;margin:8px auto",
                    });
                  }}
                >
                  Resize 50%
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    updateSelectedImageAttrs(dblClickPopup.imgPos, {
                      style: "width:100%;height:auto",
                    });
                  }}
                >
                  Full 100%
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    const nextRot = (dblClickPopup.rotate + 90) % 360;
                    updateSelectedImageAttrs(dblClickPopup.imgPos, {
                      "data-rotate": nextRot,
                      style: `transform:rotate(${nextRot}deg);margin:16px auto;display:block`,
                    });
                    setDblClickPopup({ ...dblClickPopup, rotate: nextRot });
                  }}
                >
                  <RotateCw size={12} /> Rotate 90°
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    const alt = window.prompt("Alt Text:", dblClickPopup.alt);
                    if (alt !== null) {
                      updateSelectedImageAttrs(dblClickPopup.imgPos, { alt });
                      setDblClickPopup({ ...dblClickPopup, alt });
                    }
                  }}
                >
                  Alt Text
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    replaceImagePosRef.current = dblClickPopup.imgPos;
                    imageInputRef.current?.click();
                    setDblClickPopup(null);
                  }}
                >
                  <ImageIcon size={12} /> Replace
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    onOpenInspector?.();
                    setDblClickPopup(null);
                  }}
                >
                  <Crop size={12} /> Full Panel
                </button>
              </div>
            </div>
          )}

          {dblClickPopup.kind === "headerFooter" && (
            <div className="dbl-pop-body">
              <label className="field-label">
                {dblClickPopup.zone === "header" ? "Header Text" : "Footer Text"}
                <input
                  className="text-input"
                  value={
                    dblClickPopup.zone === "header"
                      ? layout.headerText
                      : layout.footerText
                  }
                  onChange={(e) =>
                    onChangeLayout(
                      dblClickPopup.zone === "header"
                        ? { headerText: e.target.value, showHeader: true }
                        : { footerText: e.target.value, showFooter: true }
                    )
                  }
                  placeholder={
                    dblClickPopup.zone === "header"
                      ? `${docTitle} — Header`
                      : "Footer note…"
                  }
                />
              </label>
              <label className="toggle-row">
                <span>Different First Page</span>
                <input
                  type="checkbox"
                  checked={layout.differentFirstPage}
                  onChange={(e) =>
                    onChangeLayout({ differentFirstPage: e.target.checked })
                  }
                />
              </label>
              <label className="toggle-row">
                <span>Running Chapter Headers</span>
                <input
                  type="checkbox"
                  checked={Boolean(layout.runningHeaders)}
                  onChange={(e) =>
                    onChangeLayout({ runningHeaders: e.target.checked })
                  }
                />
              </label>
              <label className="toggle-row">
                <span>Show Page Numbers</span>
                <input
                  type="checkbox"
                  checked={layout.showPageNumbers}
                  onChange={(e) =>
                    onChangeLayout({ showPageNumbers: e.target.checked })
                  }
                />
              </label>
              <button
                type="button"
                className="primary-btn"
                style={{ width: "100%", marginTop: 6, justifyContent: "center" }}
                onClick={() => {
                  setDblClickPopup(null);
                  setShowHfStudio(true);
                }}
              >
                <Sparkles size={13} /> Open 3-Zone Header &amp; Footer Studio… (⌥⌘H)
              </button>
            </div>
          )}

          {dblClickPopup.kind === "table" && (
            <div className="dbl-pop-body">
              <label className="field-label">
                Table Design (24 Styles)
                <select
                  className="text-input"
                  value={activeTableFlags.tableStyle}
                  onChange={(e) =>
                    handleApplyTableStyle(e.target.value as TableStylePreset)
                  }
                >
                  {TABLE_STYLE_PRESETS.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="fi-btn-grid">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => handleInsertTableFormula("=SUM(ABOVE)")}
                >
                  =SUM(ABOVE)
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => handleSortTable(false)}
                >
                  Sort A→Z
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => editor.chain().focus().addRowAfter().run()}
                >
                  + Row
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => editor.chain().focus().addColumnAfter().run()}
                >
                  + Column
                </button>
              </div>
            </div>
          )}

          {dblClickPopup.kind === "link" && (
            <div className="dbl-pop-body">
              <input
                className="text-input"
                value={dblLinkDraft}
                onChange={(e) => setDblLinkDraft(e.target.value)}
                placeholder="https://…"
              />
              <div className="fi-btn-grid" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    if (dblLinkDraft.trim()) {
                      editor.chain().focus().extendMarkRange("link").setLink({ href: dblLinkDraft.trim() }).run();
                    }
                    setDblClickPopup(null);
                  }}
                >
                  Update Link
                </button>
                <button
                  type="button"
                  className="reject-btn"
                  onClick={() => {
                    editor.chain().focus().extendMarkRange("link").unsetLink().run();
                    setDblClickPopup(null);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          )}

          {dblClickPopup.kind === "margin" && (
            <div className="dbl-pop-body">
              <div className="settings-row">
                <label className="field-label" style={{ flex: 1 }}>
                  Paper / Book Trim
                  <select
                    className="text-input"
                    value={layout.paperSize}
                    onChange={(e) =>
                      onChangeLayout({ paperSize: e.target.value as PageLayoutConfig["paperSize"] })
                    }
                  >
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                    <option value="book6x9">6×9 Trade</option>
                    <option value="digest55x85">5.5×8.5 Digest</option>
                    <option value="a5">A5</option>
                  </select>
                </label>
                <label className="field-label" style={{ flex: 1 }}>
                  Margins
                  <select
                    className="text-input"
                    value={layout.margins}
                    onChange={(e) =>
                      onChangeLayout({ margins: e.target.value as PageLayoutConfig["margins"] })
                    }
                  >
                    <option value="narrow">Narrow</option>
                    <option value="normal">Normal</option>
                    <option value="wide">Wide</option>
                  </select>
                </label>
              </div>
              <label className="toggle-row">
                <span>Mirror Book Margins</span>
                <input
                  type="checkbox"
                  checked={layout.mirrorMargins}
                  onChange={(e) => onChangeLayout({ mirrorMargins: e.target.checked })}
                />
              </label>
              <button
                type="button"
                className="secondary-btn"
                style={{ width: "100%", marginTop: 4 }}
                onClick={() => {
                  setDblClickPopup(null);
                  setShowPaperSetup(true);
                }}
              >
                All 80+ Paper Sizes &amp; Custom Setup…
              </button>
            </div>
          )}
        </div>
      )}

      {/* iPad / Tablet Built-in Editing & Selection Dock (Collision-Free Replacement for System Callout Bar) */}
      {layout.viewMode !== "read" && (
        <div
          className={`tablet-quick-bar ${hasSelection ? "selection-mode" : ""}`}
          role="toolbar"
          aria-label={hasSelection ? "Built-in Selection Editing Menu" : "Tablet Quick Format"}
          onMouseDown={(e) => e.preventDefault()}
        >
          {hasSelection ? (
            <>
              <button
                type="button"
                className="tqb-btn tqb-accent-chip"
                onClick={() => void handleCut()}
                title="Cut"
                aria-label="Cut selection"
              >
                <Scissors size={13} /> Cut
              </button>
              <button
                type="button"
                className="tqb-btn tqb-accent-chip"
                onClick={() => void handleCopy()}
                title="Copy"
                aria-label="Copy selection"
              >
                <Copy size={13} /> Copy
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => void handlePaste(false)}
                title="Paste"
                aria-label="Paste"
              >
                <ClipboardPaste size={13} /> Paste
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => editor.chain().focus().selectAll().run()}
                title="Select All"
                aria-label="Select all text"
              >
                All
              </button>
              <span className="tqb-sep" />
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("bold") ? "active" : ""}`}
                onClick={() => editor.chain().focus().toggleBold().run()}
                aria-label="Bold"
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("italic") ? "active" : ""}`}
                onClick={() => editor.chain().focus().toggleItalic().run()}
                aria-label="Italic"
              >
                <em>I</em>
              </button>
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("underline") ? "active" : ""}`}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                aria-label="Underline"
              >
                <u>U</u>
              </button>
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("highlight") ? "active" : ""}`}
                onClick={() =>
                  editor.chain().focus().toggleHighlight({ color: "#fbcfe8" }).run()
                }
                title="Highlight"
                aria-label="Highlight selection"
              >
                <Highlighter size={13} />
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={handleInsertLink}
                title="Insert Link"
                aria-label="Insert hyperlink"
              >
                <Link2 size={13} />
              </button>
              <span className="tqb-sep" />
              <button
                type="button"
                className="tqb-btn"
                onClick={() => void handleDefineSelection()}
                title="Define (Offline EN↔MY Dictionary)"
              >
                <BookA size={13} /> Define
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => void handleSynonymsSelection()}
                title="Synonyms (WordNet)"
              >
                <BookOpen size={13} /> Syn
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => onOpenPanel("paraphrase")}
                title="Paraphrase Offline"
              >
                <Repeat2 size={13} /> Rewrite
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={handleAddComment}
                title="Add Comment"
                aria-label="Add comment"
              >
                <MessageSquarePlus size={13} />
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => void handleSpeakSelectionOrDoc()}
                title="Read Aloud"
                aria-label="Read aloud"
              >
                <Volume2 size={13} />
              </button>
              <span className="tqb-sep" />
              <button
                type="button"
                className="tqb-btn tqb-more-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setCtxMenu({
                    x: Math.round(window.innerWidth / 2),
                    y: Math.round(window.innerHeight / 2),
                    kind: "text",
                    centered: true,
                  });
                }}
                title="All Built-in Editing Actions"
                aria-label="Open all built-in editing actions"
              >
                ⋯ More
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => editor.chain().focus().undo().run()}
                title="Undo"
                aria-label="Undo"
              >
                ↩
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => editor.chain().focus().redo().run()}
                title="Redo"
                aria-label="Redo"
              >
                ↪
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => void handlePaste(false)}
                title="Paste"
                aria-label="Paste"
              >
                <ClipboardPaste size={13} />
              </button>
              <span className="tqb-sep" />
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("bold") ? "active" : ""}`}
                onClick={() => editor.chain().focus().toggleBold().run()}
                aria-label="Bold"
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("italic") ? "active" : ""}`}
                onClick={() => editor.chain().focus().toggleItalic().run()}
                aria-label="Italic"
              >
                <em>I</em>
              </button>
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("underline") ? "active" : ""}`}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                aria-label="Underline"
              >
                <u>U</u>
              </button>
              <button
                type="button"
                className={`tqb-btn ${editor.isActive("highlight") ? "active" : ""}`}
                onClick={() =>
                  editor.chain().focus().toggleHighlight({ color: "#fbcfe8" }).run()
                }
                title="Highlight"
                aria-label="Highlight"
              >
                <Highlighter size={13} />
              </button>
              <span className="tqb-sep" />
              <button
                type="button"
                className="tqb-btn"
                onClick={() => setShowLineSpacingStudio(true)}
                title="Line Spacing Studio"
              >
                ↕ Space
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => setShowMarginStudio(true)}
                title="Margins Studio"
              >
                ▭ Margin
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => setRichObjectTab("shape")}
                title="Insert Shapes & Stickers"
              >
                + Obj
              </button>
              <button
                type="button"
                className="tqb-btn"
                onClick={() => onOpenInspector?.()}
                title="Format Inspector"
              >
                ⚙ Format
              </button>
              <span className="tqb-sep" />
              <button
                type="button"
                className="tqb-btn tqb-more-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setCtxMenu({
                    x: Math.round(window.innerWidth / 2),
                    y: Math.round(window.innerHeight / 2),
                    kind: "text",
                    centered: true,
                  });
                }}
                title="Built-in Actions Menu"
                aria-label="Open built-in actions menu"
              >
                ⋯ Menu
              </button>
            </>
          )}
        </div>
      )}

      {/* 4 Upgraded Pro Studios: Line Spacing, Margins, Watermark & Double-Click Style Studio */}
      {showLineSpacingStudio && (
        <LineSpacingStudioModal
          settings={settings}
          layout={layout}
          onChangeSettings={onChangeSettings}
          onChangeLayout={onChangeLayout}
          onApplyParagraphSpacing={(patch) => {
            const parent = editor.state.selection.$from.parent;
            if (parent.type.name === "paragraph" || parent.type.name === "heading") {
              const nextLh = patch.lineHeight ? parseFloat(patch.lineHeight) : null;
              if (nextLh && Number.isFinite(nextLh) && nextLh <= 4) {
                onChangeSettings({ lineHeight: nextLh });
              }
              if (patch.spaceAfterPt != null) {
                onChangeLayout({ paragraphSpacing: Math.round(patch.spaceAfterPt * 1.33) });
              }
            }
          }}
          onClose={() => setShowLineSpacingStudio(false)}
        />
      )}

      {showMarginStudio && (
        <MarginStudioModal
          layout={layout}
          onChangeLayout={onChangeLayout}
          onClose={() => setShowMarginStudio(false)}
        />
      )}

      {showWatermarkStudio && (
        <WatermarkStudioModal
          layout={layout}
          fonts={fonts}
          onChangeLayout={onChangeLayout}
          onClose={() => setShowWatermarkStudio(false)}
        />
      )}

      {noteStudioKind && (
        <FootnoteEndnoteStudioModal
          initialKind={noteStudioKind}
          html={editor.getHTML()}
          markdown={markdown}
          layout={layout}
          citations={citations}
          onChangeLayout={onChangeLayout}
          onInsertNote={insertStructuredNote}
          onUpdateNoteText={updateStructuredNoteText}
          onDeleteNote={deleteStructuredNote}
          onConvertAllNotes={convertAllNotesKind}
          onRenumberAllNotes={renumberAllDocumentNotes}
          onClose={() => setNoteStudioKind(null)}
        />
      )}

      {showHfStudio && (
        <HeaderFooterStudioModal
          layout={layout}
          docTitle={docTitle}
          authorName={authorName}
          wordCount={words}
          onChangeLayout={onChangeLayout}
          onClose={() => setShowHfStudio(false)}
        />
      )}

      {notePreviewPop && (
        <div
          className="note-preview-popover"
          style={{ top: notePreviewPop.y, left: notePreviewPop.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="note-pop-head">
            <span className={`fn-sup-demo ${notePreviewPop.kind}`}>
              {notePreviewPop.kind === "footnote" ? "Footnote" : "Endnote"} [{notePreviewPop.marker}]
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setNotePreviewPop(null)}
            >
              <X size={12} />
            </button>
          </div>
          <p className="note-pop-body">{notePreviewPop.text || "(Empty note)"}</p>
          <div className="note-pop-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setNoteStudioKind(notePreviewPop.kind);
                setNotePreviewPop(null);
              }}
            >
              Manage in Notes Studio…
            </button>
          </div>
        </div>
      )}

      <DeskCompanionCat
        visible={
          settings.preferences?.showCuteCats !== false &&
          !zenMode &&
          layout.viewMode !== "read"
        }
        themeAccent={settings.themeAccent}
        words={words}
        dailyGoal={settings.dailyGoal}
        soundEnabled={settings.preferences?.nekoSoundsEnabled !== false}
        onToggleSound={() =>
          onChangeSettings({
            preferences: {
              ...(settings.preferences ?? {}),
              nekoSoundsEnabled: settings.preferences?.nekoSoundsEnabled === false,
            },
          })
        }
        onDismiss={() =>
          onChangeSettings({
            preferences: {
              ...(settings.preferences ?? {}),
              showCuteCats: false,
            },
          })
        }
      />

      {quickStyleDef && (
        <StyleQuickActionModal
          styleDef={activeStyles.find((s) => s.id === quickStyleDef.id) ?? quickStyleDef}
          instanceCount={styleCounts[quickStyleDef.id] ?? 0}
          onApplyToSelection={(st) => {
            applyDocStyle(st);
            setQuickStyleDef(null);
          }}
          onSelectAllInstances={(sid) => {
            handleSelectStyleInstances(sid);
            setQuickStyleDef(null);
          }}
          onUpdateToMatchSelection={handleUpdateStyleToMatchSelection}
          onUpdateStyleLive={handleLiveUpdateStyle}
          onOpenFullEditor={(st) => {
            setQuickStyleDef(null);
            setStyleModal({ mode: "modify", initialStyle: st });
          }}
          onDuplicateStyle={handleDuplicateStyle}
          onResetOrDelete={(st) => handleResetOrDeleteStyle(st.id)}
          onClose={() => setQuickStyleDef(null)}
        />
      )}

      {showFootnoteBook && (() => {
        const curChapters: NonNullable<SelectedObjectContext["headingsList"]> = [];
        editor.state.doc.descendants((node, pos) => {
          const st = activeStyles.find((s) => s.id === node.attrs?.styleId);
          const lvl =
            node.attrs?.outlineLevel != null
              ? Number(node.attrs.outlineLevel)
              : st
              ? st.outlineLevel
              : node.type.name === "heading"
              ? Number(node.attrs?.level || 1)
              : 0;
          const txt = node.textContent.trim();
          if (lvl > 0 && txt) {
            curChapters.push({ level: lvl, text: txt, pos });
          }
        });
        return (
          <FootnoteBookModal
            markdown={markdown}
            headings={curChapters}
            onJumpPos={(pos) =>
              editor.chain().focus().setTextSelection(Math.min(pos + 1, editor.state.doc.content.size)).scrollIntoView().run()
            }
            onInsertFootnote={handleInsertFootnote}
            onBuildIndex={() => void handleInsertSpecialBlock("build-index")}
            onPrintPdf={() => (onOpenExport ? onOpenExport() : window.print())}
            onClose={() => setShowFootnoteBook(false)}
          />
        );
      })()}
    </div>
  );
}
