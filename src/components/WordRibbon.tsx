import { memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/react";
import { TABLE_STYLE_PRESETS } from "../services/tableStyles";
import { FontPickerPopover } from "./FontPickerPopover";
import {
  TableDesignPopover,
  TableInsertPopover,
  type ActiveTableFlags,
  type TableInsertRequest,
} from "./TableStudioPopovers";
import type { SymbolStudioTab } from "./SymbolIconStudio";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Highlighter,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  ListTree,
  Table as TableIcon,
  Undo2,
  Redo2,
  Scissors,
  Copy,
  ClipboardPaste,
  BookOpen,
  PanelTop,
  PanelBottom,
  FileSpreadsheet,
  SeparatorHorizontal,
  Trash2,
  Link2,
  Image as ImageIcon,
  Search,
  Printer,
  RemoveFormatting,
  Calendar,
  Sparkles,
  MessageSquarePlus,
  ShieldCheck,
  Volume2,
  Columns,
  Eye,
  Maximize2,
  PanelLeft,
  Ruler,
  FileText,
  Globe,
  Paintbrush,
  Sigma,
  GitCompare,
  Accessibility,
  BarChart3,
  Shapes,
  Bookmark,
  Captions,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Plus,
  PlusCircle,
  Palette,
  Layout as LayoutIcon,
  Repeat2,
  Pencil,
  FolderOpen,
  FilePlus,
  Save,
  BookUp,
  Settings,
  Home as HomeIcon,
  ArrowUpDown,
  IndentIncrease,
  IndentDecrease,
  PenTool,
  Eraser,
  Pilcrow,
  AArrowUp,
  AArrowDown,
  Wand2,
  Camera,
  FileSignature,
  Mail,
  Users,
  Share2,
  Lock,
  Plug,
  HelpCircle,
  BookA,
  CheckSquare,
  Square,
  Tag,
  Navigation,
  BookMarked,
  SlidersHorizontal,
  Languages,
  Mic,
  Check,
  X as XIcon,
  Columns2,
} from "lucide-react";
import type {
  DocumentStyleDef,
  DocumentViewMode,
  PageBorder,
  PageLayoutConfig,
  PageMargins,
  PageOrientation,
  PaperSize,
  ReviewMarkupMode,
  StudioSettings,
  TableStylePreset,
  ThemeAccent,
} from "../types/studio";
import { COVER_TEMPLATES } from "./CoverGalleryModal";
import {
  DEFAULT_DOCUMENT_STYLES,
  getContrastSafePreviewColor,
  getStyleCategory,
  type StyleCategoryGroup,
} from "../services/stylesEngine";
import { getUiStrings } from "../services/localization";

export type WordRibbonTab =
  | "file"
  | "home"
  | "insert"
  | "draw"
  | "layout"
  | "design"
  | "references"
  | "review"
  | "view"
  | "mailings"
  | "collaborate"
  | "ai"
  | "plugins"
  | "help";

interface WordRibbonProps {
  editor: Editor;
  activeTab: WordRibbonTab;
  onChangeTab: (tab: WordRibbonTab) => void;
  settings: StudioSettings;
  fonts: string[];
  layout: PageLayoutConfig;
  showRuler: boolean;
  showComments: boolean;
  showFormattingMarks: boolean;
  readOnlyMode: boolean;
  zoom: number;
  hasSelection: boolean;
  inTable: boolean;
  formatPainterActive: boolean;
  onToggleFormatPainter: () => void;
  onToggleFormattingMarks: () => void;
  onToggleReadOnly: () => void;
  onChangeSettings: (patch: Partial<StudioSettings>) => void;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onToggleRuler: () => void;
  onToggleComments: () => void;
  onToggleSidebar: () => void;
  onToggleZen: () => void;
  onChangeZoom: (z: number) => void;
  onCut: () => void;
  onCopy: () => void;
  onCopyHtml: () => void;
  onPaste: (plain?: boolean) => void;
  onInsertLink: () => void;
  onPickImage: () => void;
  onToggleFind: () => void;
  onAddComment: () => void;
  onOpenPanel: (
    tab: "ai" | "paraphrase" | "grammar" | "dictionary" | "citations" | "collab" | "tools" | "research"
  ) => void;
  onSpeakSelectionOrDoc: () => void;
  onOpenWordCount: () => void;
  onOpenCoverGallery: () => void;
  onInsertToc: () => void;
  onInsertFootnote: () => void;
  onInsertEndnote: () => void;
  onInsertCallout: () => void;
  onOpenEquation: () => void;
  onInsertDiagram: (
    kind: "smartart" | "chart" | "shape" | "wordart" | "caption" | "bookmark"
  ) => void;
  onOpenCompare: () => void;
  onRunAccessibilityCheck: () => void;
  onCollapseRibbon: () => void;
  docStyles?: DocumentStyleDef[];
  activeStyleId?: string;
  styleCounts?: Record<string, number>;
  onApplyStyle?: (style: DocumentStyleDef) => void;
  onDoubleClickStyle?: (style: DocumentStyleDef) => void;
  onSelectStyleInstances?: (styleId: string) => void;
  onSelectAllDoc?: () => void;
  onCreateStyle?: () => void;
  onModifyStyle?: (style: DocumentStyleDef) => void;
  onOpenAbout?: () => void;
  onSortParagraphs: (desc?: boolean) => void;
  onIndentParagraph: (delta: 1 | -1) => void;
  onToggleParagraphBorder: () => void;
  onSetParagraphShading: (preset: string | null) => void;
  onSetTextEffect: (effect: string | null) => void;
  onOpenGoTo: () => void;
  onOpenDraw: (tool?: "pen" | "highlighter" | "eraser" | "ink2shape") => void;
  onOpenOnlineMedia: (tab: "icons" | "online-pic") => void;
  onOpenCrossRef: () => void;
  onOpenMailMerge: () => void;
  onOpenPlugins: () => void;
  onOpenHelp: () => void;
  onInsertSpecialBlock: (
    kind:
      | "blank-page"
      | "signature"
      | "object"
      | "envelope"
      | "labels"
      | "index-entry"
      | "build-index"
      | "screenshot"
  ) => void;
  onDefineWord?: () => void;
  onSynonymsWord?: () => void;
  onNewFile?: () => void;
  onOpenFile?: () => void;
  onSaveFile?: () => void;
  onSaveFileAsDocx?: () => void;
  onOpenExport?: () => void;
  onOpenSettings?: () => void;
  onOpenStartScreen?: () => void;
  onOpenInspector?: () => void;
  onOpenShortcuts?: () => void;
  onOpenClipboardHistory?: () => void;
  onOpenFindReplaceFmt?: () => void;
  onAutoFormatDoc?: () => void;
  onOpenTextToTable?: () => void;
  onConvertTableToText?: () => void;
  onSortTable?: (desc?: boolean) => void;
  onInsertTableFormula?: (formula: string) => void;
  onSetCellShading?: (color: string | null) => void;
  onSetTableBorders?: (preset: string) => void;
  onToggleRepeatHeader?: () => void;
  onSetTableAutoFit?: (mode: "window" | "contents" | "fixed") => void;
  onOpenFootnoteBook?: () => void;
  onOpenPaperSetup?: () => void;
  onOpenBatchConvert?: () => void;
  onInsertSectionBreak?: (kind: "nextPage" | "continuous") => void;
  onAutoLinkCitations?: () => void;
  onOpenRichObject?: (tab: "shape" | "sticker" | "textbox" | "wordart" | "chart" | "smartart" | "icon" | "object") => void;
  onChangeCaseExt?: (mode: "upper" | "lower" | "title" | "sentence" | "toggle" | "smallCaps" | "allCaps" | "fancyBold" | "fancySans" | "fancyScript" | "fancyNormal" | "zg2uni") => void;
  onSetCharSpacing?: (px: number) => void;
  activeTableFlags?: ActiveTableFlags;
  syncAllTablesStyle?: boolean;
  onToggleSyncAllTables?: () => void;
  onInsertStyledTable?: (req: TableInsertRequest) => void;
  onApplyTableStyle?: (styleId: TableStylePreset) => void;
  onToggleTableFlag?: (flag: "bandedRows" | "bandedCols" | "firstColBold" | "totalRow") => void;
  onOpenSymbolStudio?: (tab?: SymbolStudioTab) => void;
  onOpenReadingComfort?: () => void;
  onOpenLineSpacingStudio?: () => void;
  onOpenMarginStudio?: () => void;
  onOpenWatermarkStudio?: () => void;
  onOpenHeaderFooterStudio?: () => void;
  onOpenNotesStudio?: (kind: "footnote" | "endnote") => void;
  onApplyWrapText?: (mode: string) => void;
  trackChangesOn?: boolean;
  reviewMarkupMode?: ReviewMarkupMode;
  trackedChangesCount?: number;
  showReviewPane?: boolean;
  onToggleTrackChanges?: () => void;
  onChangeReviewMarkupMode?: (mode: ReviewMarkupMode) => void;
  onToggleReviewPane?: () => void;
  onAcceptAllChanges?: () => void;
  onRejectAllChanges?: () => void;
  onOpenDoubleDocx?: () => void;
  onOpenResearchBrowser?: () => void;
  liveTypingBadge?: string;
  onOpenFancyStudio?: (tab?: "live" | "convert" | "extras") => void;
}

const SYMBOLS = [
  "၊",
  "။",
  "၌",
  "၍",
  "၎င်း",
  "—",
  "–",
  "“",
  "”",
  "‘",
  "’",
  "•",
  "→",
  "★",
  "©",
  "®",
  "™",
  "§",
  "¶",
  "†",
];

const ALL_TABS: [WordRibbonTab, string][] = [
  ["file", "File"],
  ["home", "Home"],
  ["insert", "Insert"],
  ["draw", "Draw"],
  ["layout", "Layout"],
  ["design", "Design"],
  ["references", "References"],
  ["review", "Review"],
  ["view", "View"],
  ["mailings", "Mailings"],
  ["collaborate", "Collaborate"],
  ["ai", "AI Tools"],
  ["plugins", "Plugins"],
  ["help", "Help"],
];

export const WordRibbon = memo(function WordRibbon({
  editor,
  activeTab,
  onChangeTab,
  settings,
  fonts,
  layout,
  showRuler,
  showComments,
  showFormattingMarks,
  readOnlyMode,
  zoom,
  hasSelection,
  inTable,
  formatPainterActive,
  onToggleFormatPainter,
  onToggleFormattingMarks,
  onToggleReadOnly,
  onChangeSettings,
  onChangeLayout,
  onToggleRuler,
  onToggleComments,
  onToggleSidebar,
  onToggleZen,
  onChangeZoom,
  onCut,
  onCopy,
  onCopyHtml,
  onPaste,
  onInsertLink,
  onPickImage,
  onToggleFind,
  onAddComment,
  onOpenPanel,
  onSpeakSelectionOrDoc,
  onOpenWordCount,
  onOpenCoverGallery,
  onInsertToc,
  onInsertFootnote,
  onInsertEndnote,
  onInsertCallout,
  onOpenEquation,
  onInsertDiagram,
  onOpenCompare,
  onRunAccessibilityCheck,
  onCollapseRibbon,
  docStyles,
  activeStyleId,
  styleCounts,
  onApplyStyle,
  onDoubleClickStyle,
  onSelectStyleInstances,
  onSelectAllDoc,
  onCreateStyle,
  onModifyStyle,
  onOpenAbout,
  onSortParagraphs,
  onIndentParagraph,
  onToggleParagraphBorder,
  onSetParagraphShading,
  onSetTextEffect,
  onOpenGoTo,
  onOpenDraw,
  onOpenOnlineMedia,
  onOpenCrossRef,
  onOpenMailMerge,
  onOpenPlugins,
  onOpenHelp,
  onInsertSpecialBlock,
  onDefineWord,
  onSynonymsWord,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onSaveFileAsDocx,
  onOpenExport,
  onOpenSettings,
  onOpenStartScreen,
  onOpenInspector,
  onOpenShortcuts,
  onOpenClipboardHistory,
  onOpenFindReplaceFmt,
  onAutoFormatDoc,
  onOpenTextToTable,
  onConvertTableToText,
  onSortTable,
  onInsertTableFormula,
  onSetCellShading,
  onSetTableBorders,
  onToggleRepeatHeader,
  onSetTableAutoFit,
  onOpenFootnoteBook,
  onOpenPaperSetup,
  onOpenBatchConvert,
  onInsertSectionBreak,
  onAutoLinkCitations,
  onOpenRichObject,
  onChangeCaseExt,
  onSetCharSpacing,
  activeTableFlags,
  syncAllTablesStyle,
  onToggleSyncAllTables,
  onInsertStyledTable,
  onApplyTableStyle,
  onToggleTableFlag,
  onOpenSymbolStudio,
  onOpenReadingComfort,
  onOpenLineSpacingStudio,
  onOpenMarginStudio,
  onOpenWatermarkStudio,
  onOpenHeaderFooterStudio,
  onOpenNotesStudio,
  onApplyWrapText,
  trackChangesOn = false,
  reviewMarkupMode = "all",
  trackedChangesCount = 0,
  showReviewPane = false,
  onToggleTrackChanges,
  onChangeReviewMarkupMode,
  onToggleReviewPane,
  onAcceptAllChanges,
  onRejectAllChanges,
  onOpenDoubleDocx,
  onOpenResearchBrowser,
  liveTypingBadge,
  onOpenFancyStudio,
}: WordRibbonProps) {
  const [showSymbols, setShowSymbols] = useState(false);
  const [showAllStyles, setShowAllStyles] = useState(false);
  const [showTableGallery, setShowTableGallery] = useState(false);
  const [showTableInsert, setShowTableInsert] = useState(false);
  const [styleQuery, setStyleQuery] = useState("");
  const [styleCat, setStyleCat] = useState<"All" | StyleCategoryGroup>("All");
  const isDarkUi =
    settings.themeAccent === "high-contrast" ||
    settings.themeMode === "dark" ||
    (settings.themeMode === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  const [stylesPos, setStylesPos] = useState<{ top: number; left: number }>({ top: 112, left: 320 });
  const [symPos, setSymPos] = useState<{ top: number; left: number }>({ top: 112, left: 420 });
  const [tblPos, setTblPos] = useState<{ top: number; left: number }>({ top: 145, left: 180 });
  const [tblInsertPos, setTblInsertPos] = useState<{ top: number; left: number }>({ top: 145, left: 160 });
  const stylesBtnRef = useRef<HTMLButtonElement | null>(null);
  const symBtnRef = useRef<HTMLButtonElement | null>(null);
  const tblBtnRef = useRef<HTMLButtonElement | null>(null);
  const designTblBtnRef = useRef<HTMLButtonElement | null>(null);
  const tblInsertBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!showAllStyles && !showSymbols && !showTableGallery && !showTableInsert) return;
    const closeAll = () => {
      setShowAllStyles(false);
      setShowSymbols(false);
      setShowTableGallery(false);
      setShowTableInsert(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAll();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", closeAll);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", closeAll);
    };
  }, [showAllStyles, showSymbols, showTableGallery, showTableInsert]);

  const filteredStyles = useMemo(() => {
    const list = docStyles ?? DEFAULT_DOCUMENT_STYLES;
    const q = styleQuery.trim().toLowerCase();
    return list.filter((s) => {
      if (styleCat !== "All" && getStyleCategory(s) !== styleCat) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.baseTag.toLowerCase().includes(q) ||
        (s.outlineLevel > 0 && `h${s.outlineLevel}`.includes(q))
      );
    });
  }, [docStyles, styleQuery, styleCat]);

  const handleChangeCase = (mode: "upper" | "lower" | "title") => {
    const { from, to, empty } = editor.state.selection;
    if (empty) return;
    const text = editor.state.doc.textBetween(from, to, " ");
    let next = text;
    if (mode === "upper") next = text.toUpperCase();
    else if (mode === "lower") next = text.toLowerCase();
    else {
      next = text.replace(
        /\w\S*/g,
        (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      );
    }
    editor.chain().focus().insertContent(next).run();
  };

  const handleInsertDate = () => {
    const now = new Date();
    const formatted = now.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    editor.chain().focus().insertContent(formatted).run();
  };

  const ui = getUiStrings(settings.uiLanguage);
  const TAB_ICONS: Record<WordRibbonTab, typeof FileText> = {
    file: FileText,
    home: HomeIcon,
    insert: PlusCircle,
    draw: PenTool,
    layout: LayoutIcon,
    design: Palette,
    references: BookMarked,
    review: ShieldCheck,
    view: Eye,
    mailings: Mail,
    collaborate: Users,
    ai: Sparkles,
    plugins: Plug,
    help: HelpCircle,
  };
  const localizedTabs: [WordRibbonTab, string, string][] = ALL_TABS.map(([key, def]) => {
    const map: Record<WordRibbonTab, string> = {
      file: ui.tabFile,
      home: ui.tabHome,
      insert: ui.tabInsert,
      draw: ui.tabDraw,
      layout: ui.tabLayout,
      design: ui.tabDesign,
      references: ui.tabReferences,
      review: ui.tabReview,
      view: ui.tabView,
      mailings: ui.tabMailings,
      collaborate: ui.tabCollaborate,
      ai: ui.tabAi,
      plugins: ui.tabPlugins,
      help: ui.tabHelp,
    };
    const lbl = map[key] || def;
    const tip = lbl === def ? def : `${lbl} (${def})`;
    return [key, lbl, tip];
  });

  const tabsScrollRef = useRef<HTMLDivElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [bodyCanLeft, setBodyCanLeft] = useState(false);
  const [bodyCanRight, setBodyCanRight] = useState(false);

  const syncTabScrollButtons = () => {
    const el = tabsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  const syncBodyScrollButtons = () => {
    const el = bodyScrollRef.current;
    if (!el) return;
    setBodyCanLeft(el.scrollLeft > 4);
    setBodyCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    syncTabScrollButtons();
    syncBodyScrollButtons();
    const el = tabsScrollRef.current;
    const bodyEl = bodyScrollRef.current;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncTabScrollButtons();
            syncBodyScrollButtons();
          })
        : null;
    if (el) ro?.observe(el);
    if (bodyEl) ro?.observe(bodyEl);
    window.addEventListener("resize", syncTabScrollButtons);
    window.addEventListener("resize", syncBodyScrollButtons);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", syncTabScrollButtons);
      window.removeEventListener("resize", syncBodyScrollButtons);
    };
  }, [settings.uiLanguage, inTable, readOnlyMode, activeTab, settings.ribbonStyle]);

  const scrollTabsBy = (delta: number) => {
    tabsScrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const scrollBodyBy = (delta: number) => {
    bodyScrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <div className="ribbon-wrap">
      <div className="ribbon-tabs-shell">
        {canScrollLeft && (
          <button
            type="button"
            className="ribbon-scroll-btn left"
            onClick={() => scrollTabsBy(-180)}
            title="Scroll tabs left"
            aria-label="Scroll ribbon tabs left"
          >
            <ChevronLeft size={14} />
          </button>
        )}

        <div
          ref={tabsScrollRef}
          className={`ribbon-tabs ${canScrollLeft ? "fade-left" : ""} ${
            canScrollRight ? "fade-right" : ""
          }`}
          role="tablist"
          aria-label="Ribbon Tabs"
          onScroll={syncTabScrollButtons}
        >
          {localizedTabs.map(([key, label, tooltip]) => {
            const TabIcon = TAB_ICONS[key];
            const isAct = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isAct}
                title={tooltip}
                className={`ribbon-tab ${isAct ? "active" : ""} ${key === "ai" ? "tab-accent-ai" : ""}`}
                onClick={(e) => {
                  onChangeTab(key);
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    inline: "nearest",
                    block: "nearest",
                  });
                }}
              >
                <TabIcon size={12.5} className="ribbon-tab-ico" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            className="ribbon-scroll-btn right"
            onClick={() => scrollTabsBy(180)}
            title="Scroll tabs right"
            aria-label="Scroll ribbon tabs right"
          >
            <ChevronRight size={14} />
          </button>
        )}

        <div className="ribbon-tabs-end">
          {inTable && (
            <span className="context-tab-badge">Table Tools</span>
          )}
          {readOnlyMode && (
            <span className="context-tab-badge">Read-Only</span>
          )}
          <button
            type="button"
            className="icon-btn ribbon-collapse-btn"
            onClick={onCollapseRibbon}
            title="Collapse Ribbon Tabs"
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>

      <div className="ribbon-body-shell">
        {bodyCanLeft && (
          <button
            type="button"
            className="ribbon-body-scroll-btn left"
            onClick={() => scrollBodyBy(-240)}
            title="Scroll toolbar left"
            aria-label="Scroll ribbon tools left"
          >
            <ChevronLeft size={14} />
          </button>
        )}
        <div
          ref={bodyScrollRef}
          onScroll={syncBodyScrollButtons}
          className={`word-ribbon-body ${
            settings.ribbonStyle === "simplified" ? "ribbon-simplified" : ""
          } ${bodyCanLeft ? "fade-left" : ""} ${bodyCanRight ? "fade-right" : ""}`}
        >
        {/* 1. FILE TAB */}
        {activeTab === "file" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onNewFile}
                >
                  <FilePlus size={13} /> New (.docx)
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenFile}
                >
                  <FolderOpen size={13} /> Open (.docx)…
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onSaveFile}
                  title="Save to native .docx (⌘S)"
                >
                  <Save size={13} /> Save .docx
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onSaveFileAsDocx}
                  title="Save As new .docx file"
                >
                  Save As .docx…
                </button>
              </div>
              <div className="rg-label">DOCX Document</div>
            </div>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenExport}
                >
                  <BookUp size={13} /> Export (DOCX/PDF/EPUB)
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenBatchConvert}
                  title="Convert multiple .doc/.docx/.odt/.rtf/.md files in batch"
                >
                  Batch Convert…
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => window.print()}
                >
                  <Printer size={13} /> Print
                </button>
              </div>
              <div className="rg-label">Share &amp; Output</div>
            </div>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenStartScreen}
                >
                  <HomeIcon size={13} /> Dashboard &amp; Templates
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenSettings}
                >
                  <Settings size={13} /> Settings
                </button>
              </div>
              <div className="rg-label">Workspace</div>
            </div>
          </>
        )}

        {/* 2. HOME TAB */}
        {activeTab === "home" && (
          <>
            {/* Clipboard */}
            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => onPaste(false)}
                    title="Paste (⌘V)"
                  >
                    <ClipboardPaste size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${hasSelection ? "ready" : ""}`}
                    onClick={onCut}
                    disabled={!hasSelection}
                    title="Cut (⌘X)"
                  >
                    <Scissors size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${hasSelection ? "ready" : ""}`}
                    onClick={onCopy}
                    disabled={!hasSelection}
                    title="Copy (⌘C)"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${formatPainterActive ? "active" : ""}`}
                    onClick={onToggleFormatPainter}
                    title="Format Painter"
                  >
                    <Paintbrush size={13} />
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => editor.chain().focus().undo().run()}
                    disabled={!editor.can().undo()}
                    title="Undo (⌘Z)"
                  >
                    <Undo2 size={13} />
                  </button>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => editor.chain().focus().redo().run()}
                    disabled={!editor.can().redo()}
                    title="Redo (⇧⌘Z)"
                  >
                    <Redo2 size={13} />
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    style={{ padding: "1px 5px", fontSize: 10 }}
                    onClick={() => onPaste(true)}
                    title="Paste Plain Text"
                  >
                    Plain
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    style={{ padding: "1px 5px", fontSize: 10 }}
                    onClick={onOpenClipboardHistory}
                    title="Clipboard History"
                  >
                    History
                  </button>
                </div>
              </div>
              <div className="rg-label">Clipboard</div>
            </div>

            {/* Font */}
            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <FontPickerPopover
                    fonts={fonts}
                    activeFont={settings.fontFamily}
                    myanmarFont={settings.myanmarFontFamily || "Pyidaungsu"}
                    settings={settings}
                    selectionFont={editor.getAttributes("textStyle")?.fontFamily as string | undefined}
                    hasSelection={hasSelection}
                    onChangeSettings={onChangeSettings}
                    onSelectFont={(font, scope) => {
                      if (scope === "selection" && hasSelection) {
                        editor.chain().focus().setMark("textStyle", { fontFamily: font }).run();
                      } else if (scope === "myanmar") {
                        onChangeSettings({ myanmarFontFamily: font });
                      } else {
                        onChangeSettings({ fontFamily: font });
                      }
                    }}
                  />
                  <select
                    className="ribbon-size"
                    value={
                      hasSelection && editor.getAttributes("textStyle")?.fontSize
                        ? parseInt(String(editor.getAttributes("textStyle").fontSize), 10) ||
                          settings.fontSize
                        : settings.fontSize
                    }
                    onChange={(e) => {
                      const sz = Number(e.target.value);
                      if (hasSelection) {
                        editor.chain().focus().setMark("textStyle", { fontSize: `${sz}px` }).run();
                      } else {
                        onChangeSettings({ fontSize: sz });
                      }
                    }}
                    title="Font Size (Selection or Document Default)"
                  >
                    {[10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36].map(
                      (sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      )
                    )}
                  </select>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => {
                      const cur =
                        hasSelection && editor.getAttributes("textStyle")?.fontSize
                          ? parseInt(String(editor.getAttributes("textStyle").fontSize), 10) ||
                            settings.fontSize
                          : settings.fontSize;
                      const next = Math.min(48, cur + 2);
                      if (hasSelection) {
                        editor.chain().focus().setMark("textStyle", { fontSize: `${next}px` }).run();
                      } else {
                        onChangeSettings({ fontSize: next });
                      }
                    }}
                    title="Increase Font Size"
                  >
                    <AArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => {
                      const cur =
                        hasSelection && editor.getAttributes("textStyle")?.fontSize
                          ? parseInt(String(editor.getAttributes("textStyle").fontSize), 10) ||
                            settings.fontSize
                          : settings.fontSize;
                      const next = Math.max(10, cur - 2);
                      if (hasSelection) {
                        editor.chain().focus().setMark("textStyle", { fontSize: `${next}px` }).run();
                      } else {
                        onChangeSettings({ fontSize: next });
                      }
                    }}
                    title="Decrease Font Size"
                  >
                    <AArrowDown size={13} />
                  </button>
                  <select
                    className="ribbon-size"
                    value=""
                    onChange={(e) => {
                      onSetTextEffect(e.target.value || null);
                    }}
                    title="Text Effects (Shadow, Glow, Outline, Gradient)"
                  >
                    <option value="">Effects</option>
                    <option value="shadow">Drop Shadow</option>
                    <option value="glow">Soft Glow</option>
                    <option value="outline">Text Outline</option>
                    <option value="gradient">Rose Gradient</option>
                    <option value="none">Clear Effect</option>
                  </select>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() =>
                      editor
                        .chain()
                        .focus()
                        .unsetAllMarks()
                        .clearNodes()
                        .run()
                    }
                    title="Clear All Formatting"
                  >
                    <RemoveFormatting size={13} />
                  </button>
                </div>
                <div className="rg-row">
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
                    onClick={() =>
                      editor.chain().focus().toggleUnderline().run()
                    }
                    title="Underline (⌘U)"
                  >
                    <UnderlineIcon size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive("strike") ? "active" : ""}`}
                    onClick={() => editor.chain().focus().toggleStrike().run()}
                    title="Strikethrough"
                  >
                    <Strikethrough size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive("subscript") ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().toggleSubscript().run()
                    }
                    title="Subscript"
                  >
                    <SubscriptIcon size={12} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive("superscript") ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().toggleSuperscript().run()
                    }
                    title="Superscript"
                  >
                    <SuperscriptIcon size={12} />
                  </button>
                  <input
                    type="color"
                    className="color-dot"
                    title="Font Color"
                    value={
                      (editor.getAttributes("textStyle").color as string) ||
                      "#3b1d2e"
                    }
                    onChange={(e) =>
                      editor.chain().focus().setColor(e.target.value).run()
                    }
                  />
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive("highlight") ? "active" : ""}`}
                    onClick={() =>
                      editor
                        .chain()
                        .focus()
                        .toggleHighlight({ color: "#fef08a" })
                        .run()
                    }
                    title="Highlight Color"
                  >
                    <Highlighter size={13} />
                  </button>
                  <select
                    className="ribbon-size"
                    value=""
                    onChange={(e) => {
                      const val = e.target.value as "upper" | "lower" | "title" | "sentence" | "toggle" | "smallCaps" | "allCaps";
                      if (!val) return;
                      if (onChangeCaseExt) onChangeCaseExt(val);
                      else if (val === "upper" || val === "lower" || val === "title") handleChangeCase(val);
                    }}
                    title="Change Case / Small Caps / All Caps"
                  >
                    <option value="">Aa Case</option>
                    <option value="sentence">Sentence case</option>
                    <option value="lower">lowercase</option>
                    <option value="upper">UPPERCASE</option>
                    <option value="title">Title Case</option>
                    <option value="toggle">tOGGLE cASE</option>
                    <option value="smallCaps">Small Caps</option>
                    <option value="allCaps">All Caps (CSS)</option>
                    <option value="fancyBold">✨ 𝐁𝐨𝐥𝐝 𝐒𝐞𝐫𝐢𝐟</option>
                    <option value="fancySans">✨ 𝗕𝗼𝗹𝗱 𝗦𝗮𝗻𝘀</option>
                    <option value="fancyScript">✨ 𝓐 𝓢𝓬𝓻𝓲𝓹𝓽</option>
                    <option value="fancyNormal">Abc Normal (Unstyle)</option>
                    <option value="zg2uni">🇲🇲 Zawgyi → Unicode</option>
                  </select>
                  {onOpenFancyStudio && (
                    <>
                      <button
                        type="button"
                        className={`ribbon-pill-btn ${liveTypingBadge ? "active" : ""}`}
                        style={{ padding: "2px 7px", fontSize: 10.5 }}
                        onClick={() => onOpenFancyStudio("live")}
                        title="Fancy Fonts & Live Keyboard Auto-Convert (ရိုက်တာနဲ့ Live ပြောင်းစနစ်)"
                      >
                        <Sparkles size={11} /> {liveTypingBadge || "Fancy · Live"}
                      </button>
                      <button
                        type="button"
                        className="ribbon-pill-btn"
                        style={{ padding: "2px 7px", fontSize: 10.5 }}
                        onClick={() => onOpenFancyStudio("convert")}
                        title="Convert Text (Fancy / Zawgyi→Unicode / Pāḷi / Clean)"
                      >
                        Convert
                      </button>
                    </>
                  )}
                  <select
                    className="ribbon-size"
                    value=""
                    onChange={(e) => {
                      if (e.target.value !== "" && onSetCharSpacing) {
                        onSetCharSpacing(Number(e.target.value));
                      }
                    }}
                    title="Character Spacing"
                  >
                    <option value="">Spacing</option>
                    <option value="-0.5">Condensed (-0.5px)</option>
                    <option value="0">Normal (0px)</option>
                    <option value="1.5">Expanded (+1.5px)</option>
                    <option value="3">Very Loose (+3px)</option>
                  </select>
                </div>
              </div>
              <div className="rg-label">Font</div>
            </div>

            {/* Paragraph */}
            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive("bulletList") ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().toggleBulletList().run()
                    }
                    title="Bullets"
                  >
                    <List size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive("orderedList") ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().toggleOrderedList().run()
                    }
                    title="Numbering"
                  >
                    <ListOrdered size={13} />
                  </button>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => {
                      if (!editor.isActive("orderedList") && !editor.isActive("bulletList")) {
                        editor.chain().focus().toggleOrderedList().run();
                      } else if (editor.can().sinkListItem("listItem")) {
                        editor.chain().focus().sinkListItem("listItem").run();
                      }
                    }}
                    title="Multilevel List (Nest List Item)"
                  >
                    <ListTree size={13} />
                  </button>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => onIndentParagraph(-1)}
                    title="Decrease Indent"
                  >
                    <IndentDecrease size={13} />
                  </button>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => onIndentParagraph(1)}
                    title="Increase Indent"
                  >
                    <IndentIncrease size={13} />
                  </button>
                  <select
                    className="ribbon-size"
                    value={settings.lineHeight}
                    onChange={(e) => {
                      if (e.target.value === "__studio__") {
                        onOpenLineSpacingStudio?.();
                        return;
                      }
                      onChangeSettings({ lineHeight: Number(e.target.value) });
                    }}
                    title="Line Spacing (Single, 1.15, 1.5, Golden φ, Myanmar, Double, or Studio)"
                  >
                    {[1.0, 1.15, 1.4, 1.5, 1.618, 1.8, 2.0, 2.5, 3.0].map((lh) => (
                      <option key={lh} value={lh}>
                        {lh === 1.618 ? "1.62φ" : `${lh}×`}
                      </option>
                    ))}
                    <option value="__studio__">Line Spacing Studio…</option>
                  </select>
                  {onOpenLineSpacingStudio && (
                    <button
                      type="button"
                      className="ribbon-pill-btn"
                      style={{ padding: "2px 6px", fontSize: 10.5 }}
                      onClick={onOpenLineSpacingStudio}
                      title="Open Line & Paragraph Spacing Studio (MS Word + Myanmar Auto-Breathing & Baseline Grid)"
                    >
                      Spacing…
                    </button>
                  )}
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive({ textAlign: "left" }) ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().setTextAlign("left").run()
                    }
                    title="Align Left"
                  >
                    <AlignLeft size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive({ textAlign: "center" }) ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().setTextAlign("center").run()
                    }
                    title="Center"
                  >
                    <AlignCenter size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive({ textAlign: "right" }) ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().setTextAlign("right").run()
                    }
                    title="Align Right"
                  >
                    <AlignRight size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${editor.isActive({ textAlign: "justify" }) ? "active" : ""}`}
                    onClick={() =>
                      editor.chain().focus().setTextAlign("justify").run()
                    }
                    title="Justify"
                  >
                    <AlignJustify size={13} />
                  </button>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={onToggleParagraphBorder}
                    title="Paragraph Borders"
                  >
                    <Square size={12} />
                  </button>
                  <select
                    className="ribbon-size"
                    value=""
                    onChange={(e) =>
                      onSetParagraphShading(e.target.value || null)
                    }
                    title="Paragraph Shading"
                  >
                    <option value="">Shade</option>
                    <option value="tint-gray">Light Gray</option>
                    <option value="tint-rose">Soft Rose</option>
                    <option value="tint-blue">Sky Blue</option>
                    <option value="tint-amber">Warm Amber</option>
                    <option value="none">No Shading</option>
                  </select>
                  <button
                    type="button"
                    className="tb-btn"
                    onClick={() => onSortParagraphs(false)}
                    title="Sort Paragraphs A→Z"
                  >
                    <ArrowUpDown size={13} />
                  </button>
                  <button
                    type="button"
                    className={`tb-btn ${showFormattingMarks ? "active" : ""}`}
                    onClick={onToggleFormattingMarks}
                    title="Show / Hide Formatting Marks (¶)"
                  >
                    <Pilcrow size={13} />
                  </button>
                </div>
              </div>
              <div className="rg-label">Paragraph</div>
            </div>

            {/* Styles (Compact Top 4 + All Styles Dropdown so Editing always stays visible) */}
            <div className="ribbon-group" style={{ position: "relative" }}>
              <div className="styles-ribbon-wrap">
                <div className="styles-gallery">
                  {(() => {
                    const list = docStyles ?? DEFAULT_DOCUMENT_STYLES;
                    const quickIds = ["normal", "h1", "h2"];
                    const quick = quickIds
                      .map((id) => list.find((s) => s.id === id))
                      .filter((s): s is DocumentStyleDef => Boolean(s));
                    const shown = quick.length > 0 ? quick : list.slice(0, 3);
                    return shown.map((st) => {
                      const isAct = activeStyleId === st.id;
                      const safeColor = getContrastSafePreviewColor(st.color, isDarkUi);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          className={`style-card ${isAct ? "active" : ""}`}
                          onClick={() => {
                            if (onApplyStyle) onApplyStyle(st);
                            else editor.chain().focus().setParagraph().run();
                          }}
                          onDoubleClick={() =>
                            onDoubleClickStyle ? onDoubleClickStyle(st) : onModifyStyle?.(st)
                          }
                          title={`${st.name}${st.outlineLevel > 0 ? ` · Chapter Level ${st.outlineLevel}` : ""} · Click Apply · Double-click Action Studio`}
                        >
                          <span
                            className="sc-preview"
                            style={{
                              color: safeColor || undefined,
                              fontWeight: st.bold ? 700 : 400,
                              fontStyle: st.italic ? "italic" : "normal",
                              fontSize: st.outlineLevel === 1 ? 13 : 11.5,
                            }}
                          >
                            AaBb
                          </span>
                          <span className="sc-name">{st.name}</span>
                        </button>
                      );
                    });
                  })()}
                </div>
                <div className="styles-manage-col">
                  <button
                    ref={stylesBtnRef}
                    type="button"
                    className={`ribbon-pill-btn ${showAllStyles ? "active" : ""}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      const r = stylesBtnRef.current?.getBoundingClientRect();
                      if (r) {
                        setStylesPos({
                          top: r.bottom + 6,
                          left: Math.max(12, Math.min(window.innerWidth - 465, r.left - 160)),
                        });
                      }
                      setShowSymbols(false);
                      setShowTableGallery(false);
                      setShowAllStyles((v) => !v);
                    }}
                    title="Browse, Search, Apply & Select Styles"
                  >
                    Styles ▾
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onCreateStyle?.()}
                    title="Create New Style"
                  >
                    <Plus size={11} /> New
                  </button>
                </div>
              </div>
              <div className="rg-label">Styles</div>

              {showAllStyles &&
                createPortal(
                  <div
                    className="styles-dropdown-popover"
                    style={{ position: "fixed", top: stylesPos.top, left: stylesPos.left }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="styles-pop-head">
                      <span>Styles Gallery &amp; Selector</span>
                      <div className="diff-actions">
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            onSelectAllDoc?.();
                            setShowAllStyles(false);
                          }}
                          title="Select entire document (⌘A)"
                        >
                          Select All Doc
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            if (activeStyleId) onSelectStyleInstances?.(activeStyleId);
                            setShowAllStyles(false);
                          }}
                          title="Select all paragraphs matching current cursor style"
                        >
                          Select Matching
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            onCreateStyle?.();
                            setShowAllStyles(false);
                          }}
                        >
                          <Plus size={11} /> New
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            const list = docStyles ?? DEFAULT_DOCUMENT_STYLES;
                            const cur = list.find((s) => s.id === activeStyleId) ?? list[0];
                            if (cur) onModifyStyle?.(cur);
                            setShowAllStyles(false);
                          }}
                        >
                          <Pencil size={11} /> Modify
                        </button>
                      </div>
                    </div>

                    <div className="search-box" style={{ marginBottom: 8 }}>
                      <Search size={12} className="search-icon" />
                      <input
                        type="text"
                        value={styleQuery}
                        onChange={(e) => setStyleQuery(e.target.value)}
                        placeholder="Search styles (Heading, Title, Quote, Custom)…"
                        autoFocus
                      />
                      {styleQuery && (
                        <button
                          type="button"
                          className="search-clear-btn"
                          onClick={() => setStyleQuery("")}
                        >
                          ×
                        </button>
                      )}
                    </div>

                    <div className="style-cat-pills">
                      {(["All", "Headings", "Body & Book", "Boxes & Academic", "Aesthetic & Cute", "Custom"] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className={`style-cat-pill ${styleCat === cat ? "active" : ""}`}
                          onClick={() => setStyleCat(cat)}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="styles-pop-grid">
                      {filteredStyles.map((st) => {
                        const cnt = styleCounts?.[st.id] ?? 0;
                        const safeColor = getContrastSafePreviewColor(st.color, isDarkUi);
                        return (
                          <div
                            key={st.id}
                            className={`style-card-item ${activeStyleId === st.id ? "active" : ""}`}
                          >
                            <button
                              type="button"
                              className={`style-card ${activeStyleId === st.id ? "active" : ""}`}
                              onClick={() => {
                                onApplyStyle?.(st);
                                setShowAllStyles(false);
                              }}
                              onDoubleClick={() => {
                                if (onDoubleClickStyle) onDoubleClickStyle(st);
                                else onModifyStyle?.(st);
                                setShowAllStyles(false);
                              }}
                              title={`${st.name}${st.outlineLevel > 0 ? ` · H${st.outlineLevel}` : ""} · Click Apply · Double-click Action Studio`}
                            >
                              <span
                                className="sc-preview"
                                style={{
                                  color: safeColor || undefined,
                                  fontWeight: st.bold ? 700 : 400,
                                  fontStyle: st.italic ? "italic" : "normal",
                                  fontSize: st.id === "title" || st.id === "chapter-title" ? 13.5 : 12,
                                }}
                              >
                                {st.id === "code"
                                  ? "</>"
                                  : st.id === "quote" || st.id === "intense-quote"
                                  ? "“Aa”"
                                  : st.id === "callout"
                                  ? "◈ Aa"
                                  : "AaBb"}
                              </span>
                              <span className="sc-name">
                                {st.color && (
                                  <span
                                    className="style-ink-dot"
                                    style={{ backgroundColor: st.color }}
                                    aria-hidden="true"
                                  />
                                )}
                                {st.name}
                              </span>
                            </button>
                            <div className="style-card-actions">
                              <button
                                type="button"
                                className="style-mini-btn"
                                onClick={() => {
                                  onSelectStyleInstances?.(st.id);
                                  setShowAllStyles(false);
                                }}
                                title={`Select all ${cnt} instances of ${st.name}`}
                              >
                                Select ({cnt})
                              </button>
                              <button
                                type="button"
                                className="style-mini-btn"
                                onClick={() => {
                                  onModifyStyle?.(st);
                                  setShowAllStyles(false);
                                }}
                                title={`Modify ${st.name}`}
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>,
                  document.body
                )}
            </div>

            {/* Editing */}
            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onToggleFind}
                    title="Find & Replace (⌘F)"
                  >
                    <Search size={12} /> Find / Replace
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenFindReplaceFmt}
                    title="Find & Replace Formatting"
                  >
                    Fmt
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn ribbon-dictate-btn"
                    onClick={() => window.dispatchEvent(new CustomEvent("inkwell:toggle-dictate"))}
                    title="Live Voice Dictation / Speech-to-Text (⌥⌘D)"
                  >
                    <Mic size={12} /> Dictate
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onAutoFormatDoc}
                    title="Run AutoFormat (Smart Quotes, Dashes, Fractions, AutoCap)"
                  >
                    AutoFmt
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => editor.chain().focus().selectAll().run()}
                    title="Select All (⌘A)"
                  >
                    <CheckSquare size={12} /> Select All
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenGoTo}
                    title="Go To Page / Chapter / Bookmark"
                  >
                    <Navigation size={12} /> Go To
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onCopyHtml}
                    title="Copy HTML"
                  >
                    HTML
                  </button>
                </div>
              </div>
              <div className="rg-label">Editing</div>
            </div>
          </>
        )}

        {/* 3. INSERT TAB */}
        {activeTab === "insert" && (
          <>
            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${layout.showCoverPage ? "active" : ""}`}
                    onClick={() =>
                      onChangeLayout({ showCoverPage: !layout.showCoverPage })
                    }
                  >
                    <BookOpen size={12} /> Cover Page
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onInsertSpecialBlock("blank-page")}
                  >
                    Blank Page
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => editor.chain().focus().setHorizontalRule().run()}
                  >
                    <SeparatorHorizontal size={12} /> Page Break
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenCoverGallery}
                  >
                    18 Cover Designs…
                  </button>
                  <button
                    ref={tblInsertBtnRef}
                    type="button"
                    className={`ribbon-pill-btn ${showTableInsert ? "active" : ""}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      const r = tblInsertBtnRef.current?.getBoundingClientRect();
                      if (r) {
                        setTblInsertPos({
                          top: r.bottom + 6,
                          left: Math.max(12, Math.min(window.innerWidth - 360, r.left)),
                        });
                      }
                      setShowAllStyles(false);
                      setShowSymbols(false);
                      setShowTableGallery(false);
                      setShowTableInsert((v) => !v);
                    }}
                    title="Insert Table with Visual 10×8 Grid, Styles & Quick Templates"
                  >
                    <TableIcon size={12} /> Table ▾
                  </button>
                  {showTableInsert && (
                    <TableInsertPopover
                      pos={tblInsertPos}
                      defaultStyleId={layout.tableStyle}
                      onInsert={(req) => {
                        if (onInsertStyledTable) {
                          onInsertStyledTable(req);
                        } else {
                          editor
                            .chain()
                            .focus()
                            .insertTable({
                              rows: req.rows,
                              cols: req.cols,
                              withHeaderRow: req.withHeaderRow,
                            })
                            .run();
                        }
                      }}
                      onOpenTextToTable={onOpenTextToTable}
                      onClose={() => setShowTableInsert(false)}
                    />
                  )}
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenTextToTable}
                    title="Convert Text to Table"
                  >
                    Text→Table
                  </button>
                </div>
              </div>
              <div className="rg-label">Pages &amp; Tables</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onPickImage}
                  >
                    <ImageIcon size={12} /> Picture
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenOnlineMedia("online-pic")}
                  >
                    <Globe size={12} /> Online Picture
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn active"
                    onClick={() =>
                      onOpenResearchBrowser
                        ? onOpenResearchBrowser()
                        : onOpenPanel("research")
                    }
                    title="Built-in Safe Research Browser — Images & Info Search Only"
                  >
                    <Search size={12} /> Image &amp; Info Search
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("shape") : onInsertDiagram("shape")}
                  >
                    <Shapes size={12} /> Shapes
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("sticker") : onInsertDiagram("shape")}
                    title="Cute Stickers & Floral/Ribbon Dividers 🎀"
                  >
                    🎀 Stickers
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() =>
                      onOpenSymbolStudio
                        ? onOpenSymbolStudio("open-symbols")
                        : onOpenRichObject
                        ? onOpenRichObject("icon")
                        : onOpenOnlineMedia("icons")
                    }
                    title="Open-Symbols Vector Pack & Iconify Icon Sets (50,000+)"
                  >
                    Icons &amp; SVG
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("smartart") : onInsertDiagram("smartart")}
                  >
                    SmartArt
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("chart") : onInsertDiagram("chart")}
                  >
                    <BarChart3 size={12} /> Chart
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onInsertSpecialBlock("screenshot")}
                  >
                    <Camera size={12} /> Screenshot
                  </button>
                </div>
              </div>
              <div className="rg-label">Illustrations</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("textbox") : onInsertCallout()}
                  >
                    Text Box
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("wordart") : onInsertDiagram("wordart")}
                  >
                    WordArt
                  </button>
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${layout.dropCap ? "active" : ""}`}
                    onClick={() => onChangeLayout({ dropCap: !layout.dropCap })}
                  >
                    Drop Cap
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onInsertSpecialBlock("signature")}
                  >
                    <FileSignature size={12} /> Signature Line
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={handleInsertDate}
                  >
                    <Calendar size={12} /> Date &amp; Time
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onOpenRichObject ? onOpenRichObject("object") : onInsertSpecialBlock("object")}
                  >
                    Object
                  </button>
                </div>
              </div>
              <div className="rg-label">Text &amp; Objects</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${editor.isActive("link") ? "active" : ""}`}
                    onClick={onInsertLink}
                  >
                    <Link2 size={12} /> Hyperlink
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onInsertDiagram("bookmark")}
                  >
                    <Bookmark size={12} /> Bookmark
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenCrossRef}
                  >
                    Cross-reference
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${layout.showHeader ? "active" : ""}`}
                    onClick={() =>
                      onChangeLayout({ showHeader: !layout.showHeader })
                    }
                  >
                    <PanelTop size={12} /> Header
                  </button>
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${layout.showFooter ? "active" : ""}`}
                    onClick={() =>
                      onChangeLayout({ showFooter: !layout.showFooter })
                    }
                  >
                    <PanelBottom size={12} /> Footer
                  </button>
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${layout.showPageNumbers ? "active" : ""}`}
                    onClick={() =>
                      onChangeLayout({ showPageNumbers: !layout.showPageNumbers })
                    }
                  >
                    <FileSpreadsheet size={12} /> Page #
                  </button>
                  {onOpenHeaderFooterStudio && (
                    <button
                      type="button"
                      className="ribbon-pill-btn active"
                      onClick={onOpenHeaderFooterStudio}
                      title="Open 3-Zone Header & Footer Designer Studio (⌥⌘H)"
                    >
                      <Sparkles size={12} /> H&amp;F Studio…
                    </button>
                  )}
                </div>
              </div>
              <div className="rg-label">Links, Header &amp; Footer</div>
            </div>

            <div className="ribbon-group" style={{ position: "relative" }}>
              <div className="rg-stack">
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenEquation}
                  >
                    <Sigma size={12} /> Equation
                  </button>
                  <button
                    ref={symBtnRef}
                    type="button"
                    className={`ribbon-pill-btn ${showSymbols ? "active" : ""}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      const r = symBtnRef.current?.getBoundingClientRect();
                      if (r) {
                        setSymPos({
                          top: r.bottom + 6,
                          left: Math.max(12, Math.min(window.innerWidth - 260, r.left)),
                        });
                      }
                      setShowAllStyles(false);
                      setShowTableGallery(false);
                      setShowSymbols((s) => !s);
                    }}
                  >
                    Ω Symbol
                  </button>
                </div>
                <div className="rg-row">
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onInsertFootnote}
                  >
                    Footnote
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onInsertEndnote}
                  >
                    Endnote
                  </button>
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onAddComment}
                  >
                    <MessageSquarePlus size={12} /> Comment
                  </button>
                </div>
              </div>
              <div className="rg-label">Math, Notes &amp; Comment</div>
              {showSymbols &&
                createPortal(
                  <div
                    className="symbol-popover upgraded"
                    style={{ position: "fixed", top: symPos.top, left: symPos.left, zIndex: 999 }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="sym-quick-grid">
                      {SYMBOLS.map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          className="sym-btn"
                          onClick={() => {
                            editor.chain().focus().insertContent(sym).run();
                            setShowSymbols(false);
                          }}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                    {onOpenSymbolStudio && (
                      <div className="sym-pop-footer">
                        <button
                          type="button"
                          className="primary-btn"
                          style={{ width: "100%", fontSize: 11, padding: "5px 8px" }}
                          onClick={() => {
                            setShowSymbols(false);
                            onOpenSymbolStudio("unicode");
                          }}
                        >
                          More Symbols, Open-Symbols &amp; Iconify (50K+)…
                        </button>
                      </div>
                    )}
                  </div>,
                  document.body
                )}
            </div>
          </>
        )}

        {/* 4. DRAW TAB */}
        {activeTab === "draw" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenDraw("pen")}
                >
                  <PenTool size={13} /> Pen
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenDraw("highlighter")}
                >
                  <Highlighter size={13} /> Highlighter
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenDraw("eraser")}
                >
                  <Eraser size={13} /> Eraser
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenDraw("ink2shape")}
                >
                  <Wand2 size={13} /> Ink to Shape
                </button>
              </div>
              <div className="rg-label">Ink &amp; Sketch Canvas</div>
            </div>
          </>
        )}

        {/* 5. LAYOUT TAB */}
        {activeTab === "layout" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                <select
                  className="ribbon-select"
                  value={layout.margins}
                  onChange={(e) => {
                    const v = e.target.value as PageMargins;
                    if (v === "custom") {
                      onChangeLayout({ margins: "custom" });
                      onOpenMarginStudio?.();
                    } else {
                      onChangeLayout({ margins: v });
                    }
                  }}
                >
                  <option value="normal">Margins: Normal (25.4mm)</option>
                  <option value="narrow">Margins: Narrow (12.7mm)</option>
                  <option value="moderate">Margins: Moderate</option>
                  <option value="wide">Margins: Wide (50.8mm)</option>
                  <option value="apa">Margins: APA Academic</option>
                  <option value="book-mirror">Margins: Book Mirror</option>
                  <option value="custom">Margins: Custom 4-Side…</option>
                </select>
                {onOpenMarginStudio && (
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenMarginStudio}
                    title="4-Side Custom Margins, Mirror Book Binding & Gutter Studio"
                  >
                    Margins…
                  </button>
                )}
                {onOpenLineSpacingStudio && (
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={onOpenLineSpacingStudio}
                    title="MS Word + Pro Line Spacing Studio (Baseline Grid & Myanmar Breathing)"
                  >
                    Line Space…
                  </button>
                )}
                {onApplyWrapText && (
                  <select
                    className="ribbon-select"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) onApplyWrapText(e.target.value);
                    }}
                    title="Wrap Text Around Selected Image, Shape or Sticker"
                  >
                    <option value="">Wrap Text ▾</option>
                    <option value="inline">In Line with Text</option>
                    <option value="square-left">Square (Float Left)</option>
                    <option value="square-right">Square (Float Right)</option>
                    <option value="tight-left">Tight (Wrap Left)</option>
                    <option value="tight-right">Tight (Wrap Right)</option>
                    <option value="top-bottom">Top and Bottom</option>
                    <option value="behind">Behind Text</option>
                    <option value="front">In Front of Text</option>
                  </select>
                )}
                <select
                  className="ribbon-select"
                  value={layout.orientation}
                  onChange={(e) =>
                    onChangeLayout({
                      orientation: e.target.value as PageOrientation,
                    })
                  }
                >
                  <option value="portrait">Orientation: Portrait</option>
                  <option value="landscape">Orientation: Landscape</option>
                </select>
                <select
                  className="ribbon-select"
                  value={layout.paperSize}
                  onChange={(e) => {
                    if (e.target.value === "__more__") {
                      onOpenPaperSetup?.();
                    } else {
                      onChangeLayout({ paperSize: e.target.value as PaperSize });
                    }
                  }}
                >
                  <option value="iso-a4">Size: A4 (210×297mm)</option>
                  <option value="us-letter">Size: US Letter (8.5×11in)</option>
                  <option value="us-legal">Size: Legal (8.5×14in)</option>
                  <option value="iso-a3">Size: A3 (297×420mm)</option>
                  <option value="iso-a5">Size: A5 (148×210mm)</option>
                  <option value="us-tabloid">Size: Tabloid (11×17in)</option>
                  {![
                    "iso-a4",
                    "a4",
                    "us-letter",
                    "letter",
                    "us-legal",
                    "legal",
                    "iso-a3",
                    "a3",
                    "iso-a5",
                    "a5",
                    "us-tabloid",
                    "tabloid",
                  ].includes(layout.paperSize) && (
                    <option value={layout.paperSize}>Active: {layout.paperSize}</option>
                  )}
                  <option value="__more__">All 80+ Sizes &amp; Custom…</option>
                </select>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenPaperSetup}
                  title="ISO A/B/C, US, ANSI, ARCH, JIS B, Envelopes, Fanfold & Custom Sizes"
                >
                  Paper Setup…
                </button>
              </div>
              <div className="rg-label">Page Setup</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-controls">
                <Columns size={13} className="dock-icon" />
                <select
                  className="ribbon-select"
                  value={layout.columns}
                  onChange={(e) =>
                    onChangeLayout({
                      columns: Number(e.target.value) as 1 | 2 | 3 | 4,
                    })
                  }
                  title="Page Columns (1 to 4 Columns)"
                >
                  <option value={1}>1 Column</option>
                  <option value={2}>2 Columns</option>
                  <option value={3}>3 Columns</option>
                  <option value={4}>4 Columns</option>
                </select>
                {layout.columns > 1 && (
                  <>
                    <button
                      type="button"
                      className={`ribbon-pill-btn ${layout.columnRule ? "active" : ""}`}
                      onClick={() =>
                        onChangeLayout({
                          columnRule: !layout.columnRule,
                          columnRuleStyle: layout.columnRuleStyle || "solid",
                        })
                      }
                      title="Show Divider Line Between Columns"
                    >
                      | Rule
                    </button>
                    <select
                      className="ribbon-select"
                      value={layout.columnGapMm ?? 10}
                      onChange={(e) =>
                        onChangeLayout({ columnGapMm: Number(e.target.value) })
                      }
                      title="Column Spacing / Gutter Width"
                    >
                      <option value={6}>Gap 6mm</option>
                      <option value={10}>Gap 10mm</option>
                      <option value={14}>Gap 14mm</option>
                      <option value={20}>Gap 20mm</option>
                    </select>
                    <button
                      type="button"
                      className="ribbon-pill-btn"
                      onClick={() =>
                        editor.chain().focus().insertContent({ type: "columnBreak" }).run()
                      }
                      title="Insert Column Break (Jump to Next Column)"
                    >
                      +Col Break
                    </button>
                  </>
                )}
                <select
                  className="ribbon-select"
                  value=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "page") editor.chain().focus().setHorizontalRule().run();
                    else if (v === "column") {
                      editor.chain().focus().insertContent({ type: "columnBreak" }).run();
                    } else if (v === "nextPage" || v === "continuous") {
                      onInsertSectionBreak?.(v);
                    }
                  }}
                  title="Page, Column & Section Breaks"
                >
                  <option value="">Breaks ▾</option>
                  <option value="page">Page Break</option>
                  <option value="column">Column Break</option>
                  <option value="nextPage">Section Break (Next Page)</option>
                  <option value="continuous">Section Break (Continuous)</option>
                </select>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.hyphenation ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ hyphenation: !layout.hyphenation })
                  }
                  title="Automatic Word Hyphenation"
                >
                  Hyphen
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.differentOddEvenPages ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({
                      differentOddEvenPages: !layout.differentOddEvenPages,
                    })
                  }
                  title="Different Odd & Even Page Headers/Footers"
                >
                  Odd/Even
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.showLineNumbers ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ showLineNumbers: !layout.showLineNumbers })
                  }
                >
                  Line #
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.firstLineIndent ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ firstLineIndent: !layout.firstLineIndent })
                  }
                >
                  First Indent
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.differentFirstPage ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({
                      differentFirstPage: !layout.differentFirstPage,
                    })
                  }
                >
                  Diff First Page
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.mirrorMargins ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ mirrorMargins: !layout.mirrorMargins })
                  }
                >
                  Mirror Margins
                </button>
              </div>
              <div className="rg-label">Columns, Breaks &amp; Layout</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-controls">
                <select
                  className="ribbon-size"
                  value={layout.gutterWidthMm ?? 0}
                  onChange={(e) =>
                    onChangeLayout({ gutterWidthMm: Number(e.target.value) })
                  }
                  title="Binding Gutter Width (mm)"
                >
                  <option value={0}>Gutter: 0mm</option>
                  <option value={6}>Gutter: 6mm</option>
                  <option value={10}>Gutter: 10mm</option>
                  <option value={15}>Gutter: 15mm</option>
                  <option value={20}>Gutter: 20mm</option>
                </select>
                <select
                  className="ribbon-size"
                  value={layout.bleedMm ?? 0}
                  onChange={(e) =>
                    onChangeLayout({ bleedMm: Number(e.target.value) })
                  }
                  title="Print-Ready Bleed Allowance (mm)"
                >
                  <option value={0}>Bleed: 0mm</option>
                  <option value={3}>Bleed: 3mm</option>
                  <option value={5}>Bleed: 5mm</option>
                </select>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.autoNumberChapters ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({
                      autoNumberChapters: !layout.autoNumberChapters,
                    })
                  }
                  title="Automatic Chapter Numbering (Chapter 1, 2…)"
                >
                  Auto Ch#
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.runningHeaders ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ runningHeaders: !layout.runningHeaders })
                  }
                  title="Running Chapter Headers"
                >
                  Run Header
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.sectionPageNumbering ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({
                      sectionPageNumbering: !layout.sectionPageNumbering,
                    })
                  }
                  title="Page Numbering by Section"
                >
                  Sec Page#
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.printCropMarks ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ printCropMarks: !layout.printCropMarks })
                  }
                  title="Print-Ready Crop & Bleed Guides"
                >
                  Crop Marks
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenFootnoteBook}
                  title="Book Chapters & Footnote Manager"
                >
                  Book &amp; Footnotes
                </button>
              </div>
              <div className="rg-label">Book Layout, Gutter &amp; Print-Ready PDF</div>
            </div>
          </>
        )}

        {/* 6. DESIGN TAB */}
        {activeTab === "design" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                <div className="theme-swatches-bar" role="group" aria-label="Theme Presets">
                  {(
                    [
                      ["transgirl-blossom", "Transgirl 🏳️‍⚧️", "linear-gradient(135deg,#5bcefa,#f5a9b8,#ffffff)"],
                      ["lesbian-sunset", "Lesbian 🧡", "linear-gradient(135deg,#d52d00,#ff9a56,#d162a4,#a30262)"],
                      ["coquette-ribbon", "Coquette 🎀", "linear-gradient(135deg,#f472b6,#fbcfe8)"],
                      ["cotton-candy", "Candy ✨", "linear-gradient(135deg,#f472b6,#60a5fa)"],
                      ["matcha-milk", "Matcha 🍵", "linear-gradient(135deg,#84cc16,#d9f99d)"],
                      ["peachy-kawaii", "Peach 🍑", "linear-gradient(135deg,#fb7185,#fdba74)"],
                      ["blue", "Blue", "#2563eb"],
                      ["rose", "Rose", "#db2777"],
                      ["lavender", "Lavender", "#7c3aed"],
                      ["emerald", "Emerald", "#059669"],
                      ["midnight-aurora", "Aurora", "linear-gradient(135deg,#312e81,#6366f1,#06b6d4)"],
                      ["pride", "Pride", "linear-gradient(135deg,#e40303,#ff8c00,#008026,#24408e,#732982)"],
                      ["high-contrast", "HC", "#111827"],
                    ] as [ThemeAccent, string, string][]
                  ).map(([id, label, swatchBg]) => (
                    <button
                      key={id}
                      type="button"
                      className={`theme-swatch-pill ${settings.themeAccent === id ? "active" : ""}`}
                      onClick={() =>
                        onChangeSettings({
                          themeAccent: id,
                          customAccentColor: "",
                        })
                      }
                      title={`Apply ${label} Theme`}
                    >
                      <span className="theme-dot" style={{ background: swatchBg }} />
                      {label}
                    </button>
                  ))}
                </div>
                <select
                  className="ribbon-select"
                  value={settings.themeAccent}
                  onChange={(e) =>
                    onChangeSettings({
                      themeAccent: e.target.value as ThemeAccent,
                      customAccentColor: "",
                    })
                  }
                  title="Document & App Theme (20 Palettes)"
                >
                  <option value="transgirl-blossom">Theme: Transgirl Blossom 🏳️‍⚧️🎀</option>
                  <option value="lesbian-sunset">Theme: Lesbian Sunset 🧡🩷</option>
                  <option value="coquette-ribbon">Theme: Coquette Ribbon 🎀</option>
                  <option value="cotton-candy">Theme: Cotton Candy Dream ✨</option>
                  <option value="matcha-milk">Theme: Matcha Milk Tea 🍵</option>
                  <option value="peachy-kawaii">Theme: Peachy Kawaii 🍑</option>
                  <option value="sakura-blush">Theme: Sakura Blush 🌸</option>
                  <option value="blue">Theme: Academic Blue</option>
                  <option value="rose">Theme: Rose Blossom</option>
                  <option value="emerald">Theme: Emerald Press</option>
                  <option value="lavender">Theme: Lavender Studio</option>
                  <option value="amber-gold">Theme: Amber Gold Heritage</option>
                  <option value="nordic-slate">Theme: Nordic Slate</option>
                  <option value="ocean-teal">Theme: Ocean Teal</option>
                  <option value="crimson-ink">Theme: Crimson Ink</option>
                  <option value="forest-sage">Theme: Forest Sage</option>
                  <option value="midnight-aurora">Theme: Midnight Aurora</option>
                  <option value="pride">Theme: Pride Spectrum 🏳️‍🌈</option>
                  <option value="trans-pastel">Theme: Pastel Horizon 🏳️‍⚧️</option>
                  <option value="high-contrast">Theme: High Contrast</option>
                </select>
                <input
                  type="color"
                  className="color-dot"
                  value={settings.customAccentColor || "#2563eb"}
                  onChange={(e) =>
                    onChangeSettings({
                      themeAccent:
                        settings.themeAccent === "high-contrast"
                          ? "blue"
                          : settings.themeAccent,
                      customAccentColor: e.target.value,
                    })
                  }
                  title="Custom Theme Accent Color"
                />
                <button
                  type="button"
                  className={`ribbon-pill-btn ${settings.themeMode === "dark" ? "active" : ""}`}
                  onClick={() =>
                    onChangeSettings({
                      themeMode: settings.themeMode === "dark" ? "light" : "dark",
                      dark: settings.themeMode !== "dark",
                    })
                  }
                  title="Toggle Light / Dark Theme Mode"
                >
                  {settings.themeMode === "dark" ? "Dark Mode" : "Light Mode"}
                </button>
                <select
                  className="ribbon-select"
                  value={settings.fontFamily}
                  onChange={(e) =>
                    onChangeSettings({ fontFamily: e.target.value })
                  }
                  title="Theme Font"
                >
                  {fonts.map((f) => (
                    <option key={f} value={f}>
                      Font: {f}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenCoverGallery}
                >
                  <BookOpen size={13} />{" "}
                  {COVER_TEMPLATES.find((t) => t.id === layout.coverStyle)?.name ??
                    "Cover Designs"}
                </button>
              </div>
              <div className="rg-label">Themes, Colors &amp; Fonts</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-controls">
                <select
                  className="ribbon-select"
                  value={layout.pageBorder}
                  onChange={(e) =>
                    onChangeLayout({ pageBorder: e.target.value as PageBorder })
                  }
                >
                  <option value="none">Borders: None</option>
                  <option value="thin">Borders: Classic Thin</option>
                  <option value="double">Borders: Academic Double</option>
                  <option value="rose">Borders: Rose Accent</option>
                </select>
                <select
                  className="ribbon-select"
                  value={layout.watermark}
                  onChange={(e) => {
                    if (e.target.value === "__studio__") {
                      onOpenWatermarkStudio?.();
                      return;
                    }
                    onChangeLayout({
                      watermark: e.target.value,
                      watermarkConfig: {
                        ...(layout.watermarkConfig ?? {}),
                        enabled: Boolean(e.target.value),
                        mode: "text",
                        text: e.target.value,
                      },
                    });
                  }}
                >
                  <option value="">Watermark: None</option>
                  <option value="DRAFT">Watermark: DRAFT</option>
                  <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  <option value="SAMPLE">SAMPLE</option>
                  <option value="DO NOT COPY">DO NOT COPY</option>
                  <option value="မူကြမ်း">မူကြမ်း (Draft MY)</option>
                  <option value="လျှို့ဝှက်">လျှို့ဝှက် (Confidential MY)</option>
                  <option value="မိတ္တူမကူးရ">မိတ္တူမကူးရ (Do Not Copy MY)</option>
                  <option value="__studio__">Custom Watermark / Logo Studio…</option>
                </select>
                {onOpenWatermarkStudio && (
                  <button
                    type="button"
                    className={`ribbon-pill-btn ${layout.watermark || layout.watermarkConfig?.enabled ? "active" : ""}`}
                    onClick={onOpenWatermarkStudio}
                    title="Open Watermark Studio (Custom Text, Logo Image, Tiled Pattern, Angle, Opacity)"
                  >
                    Watermark…
                  </button>
                )}
                <select
                  className="ribbon-select"
                  value={layout.pageColor}
                  onChange={(e) =>
                    onChangeLayout({ pageColor: e.target.value })
                  }
                >
                  <option value="default">Page: Default</option>
                  <option value="white">White</option>
                  <option value="cream">Ivory Cream</option>
                  <option value="blush">Soft Rose</option>
                  <option value="mint">Calm Mint</option>
                </select>
                <button
                  ref={designTblBtnRef}
                  type="button"
                  className={`ribbon-pill-btn ${showTableGallery ? "active" : ""}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    const r = designTblBtnRef.current?.getBoundingClientRect();
                    if (r) {
                      setTblPos({
                        top: r.bottom + 6,
                        left: Math.max(12, Math.min(window.innerWidth - 580, r.left - 180)),
                      });
                    }
                    setShowAllStyles(false);
                    setShowSymbols(false);
                    setShowTableInsert(false);
                    setShowTableGallery((v) => !v);
                  }}
                  title="Browse All 24 Table Designs"
                >
                  <TableIcon size={12} /> Table Designs (24) ▾
                </button>
              </div>
              <div className="rg-label">Page Borders, Watermarks &amp; Tables</div>
            </div>
          </>
        )}

        {/* 7. REFERENCES TAB */}
        {activeTab === "references" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onInsertToc}
                >
                  <ListTree size={13} /> Table of Contents
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenPanel("citations")}
                >
                  <BookMarked size={13} /> Citations &amp; Bibliography
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn active"
                  onClick={onAutoLinkCitations}
                  title="Auto-detect and link (Author, Year) inline citations to your Citations Library"
                >
                  Auto-Link Inline Citations
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    onOpenResearchBrowser
                      ? onOpenResearchBrowser()
                      : onOpenPanel("research")
                  }
                  title="Search Wikipedia (EN/MY), Crossref Academic Papers, Open Library & Images"
                >
                  <Globe size={13} /> Research Browser
                </button>
              </div>
              <div className="rg-label">TOC &amp; Bibliography</div>
            </div>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onInsertFootnote}
                  title="Insert Footnote & Configure Numbering (⌥⌘F)"
                >
                  Footnote
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onInsertEndnote}
                  title="Insert Endnote & Manage Notes (⌥⌘E)"
                >
                  Endnote
                </button>
                {onOpenNotesStudio && (
                  <button
                    type="button"
                    className="ribbon-pill-btn active"
                    onClick={() => onOpenNotesStudio("footnote")}
                    title="Manage, Convert & Renumber All Footnotes & Endnotes"
                  >
                    Notes Studio…
                  </button>
                )}
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onInsertDiagram("caption")}
                >
                  <Captions size={13} /> Captions
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenCrossRef}
                >
                  Cross-reference
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onInsertSpecialBlock("index-entry")}
                >
                  Mark Index
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onInsertSpecialBlock("build-index")}
                >
                  Build Index
                </button>
              </div>
              <div className="rg-label">Footnotes, Cross-Ref &amp; Index</div>
            </div>
          </>
        )}

        {/* 8. REVIEW TAB */}
        {activeTab === "review" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenPanel("grammar")}
                  title="Offline Myanmar (mySpellChecker + mySpellCorrect) & English (Harper + Hunspell) Proofing"
                >
                  <ShieldCheck size={13} /> MY &amp; EN Spell
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => onOpenPanel("paraphrase")}
                  title="Offline English Paraphraser (Ateeqq + Vamsi PAWS + RasaHQ + 52MB WordNet)"
                >
                  <Repeat2 size={13} /> Paraphrase
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${
                    settings.preferences?.inlineGrammarUnderlines !== false ? "active" : ""
                  }`}
                  onClick={() =>
                    onChangeSettings({
                      preferences: {
                        ...(settings.preferences ?? {}),
                        inlineGrammarUnderlines:
                          settings.preferences?.inlineGrammarUnderlines === false,
                      },
                    })
                  }
                  title="Show or Hide Colored English Spelling (Red), Grammar (Blue) & Style (Purple) Underlines in Document"
                >
                  {settings.preferences?.inlineGrammarUnderlines !== false
                    ? "● Inline Highlights: ON"
                    : "○ Inline Highlights: OFF"}
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    onDefineWord ? onDefineWord() : onOpenPanel("dictionary")
                  }
                >
                  <BookA size={13} /> Define (Offline)
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    onSynonymsWord ? onSynonymsWord() : onOpenPanel("dictionary")
                  }
                >
                  Synonyms
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenWordCount}
                >
                  Word Count
                </button>
              </div>
              <div className="rg-label">Proofing &amp; Dictionary</div>
            </div>
            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onAddComment}
                >
                  <MessageSquarePlus size={13} /> Comment
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${showComments ? "active" : ""}`}
                  onClick={onToggleComments}
                >
                  <Eye size={13} /> Comments
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${trackChangesOn ? "active" : ""}`}
                  style={
                    trackChangesOn
                      ? { background: "rgba(220,38,38,0.14)", color: "#dc2626", borderColor: "rgba(220,38,38,0.35)" }
                      : undefined
                  }
                  onClick={() => onToggleTrackChanges?.()}
                  title="Record live insertions & deletions as Tracked Changes"
                >
                  <GitCompare size={13} /> Track Changes {trackChangesOn ? "ON" : "OFF"}
                  {trackedChangesCount > 0 ? ` (${trackedChangesCount})` : ""}
                </button>
                <select
                  className="ribbon-select"
                  value={reviewMarkupMode}
                  onChange={(e) =>
                    onChangeReviewMarkupMode?.(e.target.value as ReviewMarkupMode)
                  }
                  title="Display for Review Markup Mode"
                >
                  <option value="all">All Markup</option>
                  <option value="simple">Simple Markup</option>
                  <option value="none">No Markup</option>
                  <option value="original">Original</option>
                </select>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${showReviewPane ? "active" : ""}`}
                  onClick={() => onToggleReviewPane?.()}
                  title="Open Reviewing Pane (Tracked Changes & Threaded Comments)"
                >
                  Reviewing Pane
                </button>
                {trackedChangesCount > 0 && (
                  <>
                    <button
                      type="button"
                      className="ribbon-pill-btn"
                      onClick={() => onAcceptAllChanges?.()}
                      title="Accept All Tracked Changes"
                    >
                      <Check size={12} /> Accept All
                    </button>
                    <button
                      type="button"
                      className="ribbon-pill-btn"
                      onClick={() => onRejectAllChanges?.()}
                      title="Reject All Tracked Changes"
                    >
                      <XIcon size={12} /> Reject All
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenCompare}
                >
                  Compare
                </button>
                {onOpenDoubleDocx && (
                  <button
                    type="button"
                    className="ribbon-pill-btn active"
                    onClick={onOpenDoubleDocx}
                    title="Open Two DOCX Documents Side-by-Side (Edit, Preview or Diff)"
                  >
                    <Columns2 size={13} /> 2× DOCX
                  </button>
                )}
                <button
                  type="button"
                  className="ribbon-pill-btn ribbon-dictate-btn"
                  onClick={() => window.dispatchEvent(new CustomEvent("inkwell:toggle-dictate"))}
                  title="Live Voice Dictation / Speech-to-Text (⌥⌘D)"
                >
                  <Mic size={13} /> Dictate
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onSpeakSelectionOrDoc}
                >
                  <Volume2 size={13} /> Read Aloud
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onRunAccessibilityCheck}
                >
                  <Accessibility size={13} /> Accessibility
                </button>
              </div>
              <div className="rg-label">Comments, Track Changes &amp; Speech</div>
            </div>
          </>
        )}

        {/* 9. VIEW TAB */}
        {activeTab === "view" && (
          <>
            <div className="ribbon-group">
              <div className="rg-controls">
                {(
                  [
                    ["print", "Print Layout", FileText],
                    ["web", "Web Layout", Globe],
                    ["read", "Read Mode", BookOpen],
                  ] as [DocumentViewMode, string, typeof FileText][]
                ).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`ribbon-pill-btn ${layout.viewMode === mode ? "active" : ""}`}
                    onClick={() => onChangeLayout({ viewMode: mode })}
                  >
                    <Icon size={12} /> {label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`ribbon-pill-btn ${layout.multiplePages ? "active" : ""}`}
                  onClick={() =>
                    onChangeLayout({ multiplePages: !layout.multiplePages })
                  }
                >
                  Multiple Pages
                </button>
                {onOpenDoubleDocx && (
                  <button
                    type="button"
                    className="ribbon-pill-btn active"
                    onClick={onOpenDoubleDocx}
                    title="Double DOCX Side-by-Side Workspace"
                  >
                    <Columns2 size={12} /> Double DOCX
                  </button>
                )}
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    onOpenResearchBrowser
                      ? onOpenResearchBrowser()
                      : onOpenPanel("research")
                  }
                  title="Built-in Safe Research Browser (Images & Info Only)"
                >
                  <Globe size={12} /> Research Browser
                </button>
              </div>
              <div className="rg-label">Page Views</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-controls">
                <button
                  type="button"
                  className={`ribbon-pill-btn ${showRuler ? "active" : ""}`}
                  onClick={onToggleRuler}
                >
                  <Ruler size={12} /> Ruler
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onToggleSidebar}
                >
                  <PanelLeft size={12} /> Navigation
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onOpenInspector}
                >
                  <SlidersHorizontal size={12} /> Inspector
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={onToggleZen}
                >
                  <Maximize2 size={12} /> Focus
                </button>
                {onOpenReadingComfort && (
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenReadingComfort();
                    }}
                    title="Sepia, Warm Paper, Reading Ruler, Focus Line & Accessibility"
                  >
                    <Eye size={12} /> Reading Comfort
                  </button>
                )}
                <button
                  type="button"
                  className={`ribbon-pill-btn ${settings.showFloatingDock ? "active" : ""}`}
                  onClick={() =>
                    onChangeSettings({ showFloatingDock: !settings.showFloatingDock })
                  }
                  title="Show or Hide Floating Studio Bar"
                >
                  Floating Bar
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${settings.preferences?.showCuteCats !== false ? "active" : ""}`}
                  onClick={() =>
                    onChangeSettings({
                      preferences: {
                        ...(settings.preferences ?? {}),
                        showCuteCats: settings.preferences?.showCuteCats === false,
                      },
                    })
                  }
                  title="Show or Hide Animated Live Cute Cats 🐱"
                >
                  🐱 Live Cats
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${settings.preferences?.nekoSoundsEnabled !== false ? "active" : ""}`}
                  onClick={() =>
                    onChangeSettings({
                      preferences: {
                        ...(settings.preferences ?? {}),
                        nekoSoundsEnabled: settings.preferences?.nekoSoundsEnabled === false,
                      },
                    })
                  }
                  title="Enable or Mute Neko Cute Sound Effects 🐱🔊"
                >
                  {settings.preferences?.nekoSoundsEnabled !== false ? "🔊 Neko SFX" : "🔇 Neko SFX"}
                </button>
                <button
                  type="button"
                  className={`ribbon-pill-btn ${settings.preferences?.cuteMode ? "active" : ""}`}
                  onClick={() =>
                    onChangeSettings({
                      preferences: {
                        ...(settings.preferences ?? {}),
                        cuteMode: !Boolean(settings.preferences?.cuteMode),
                      },
                    })
                  }
                  title="Toggle Cute & Feminine Aesthetic Mode 🎀"
                >
                  🎀 Cute Mode
                </button>
              </div>
              <div className="rg-label">Show, Comfort &amp; Panels</div>
            </div>

            <div className="ribbon-group">
              <div className="rg-controls">
                <select
                  className="ribbon-select"
                  value={zoom}
                  onChange={(e) => onChangeZoom(Number(e.target.value))}
                >
                  <option value={75}>75%</option>
                  <option value={90}>90%</option>
                  <option value={100}>100% (Fit Page)</option>
                  <option value={115}>115%</option>
                  <option value={130}>130%</option>
                  <option value={150}>150%</option>
                </select>
              </div>
              <div className="rg-label">Zoom</div>
            </div>
          </>
        )}

        {/* 10. MAILINGS TAB */}
        {activeTab === "mailings" && (
          <div className="ribbon-group">
            <div className="rg-controls">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenMailMerge}
              >
                <Mail size={13} /> Mail Merge Wizard
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onInsertSpecialBlock("labels")}
              >
                <Tag size={13} /> Labels (Sheet)
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onInsertSpecialBlock("envelope")}
              >
                <Mail size={13} /> Envelopes
              </button>
            </div>
            <div className="rg-label">Create &amp; Mail Merge</div>
          </div>
        )}

        {/* 11. COLLABORATE TAB */}
        {activeTab === "collaborate" && (
          <div className="ribbon-group">
            <div className="rg-controls">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenExport}
              >
                <Share2 size={13} /> Share / Package
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onOpenPanel("collab")}
              >
                <Users size={13} /> Live Co-editing (Sync)
              </button>
              <button
                type="button"
                className={`ribbon-pill-btn ${readOnlyMode ? "active" : ""}`}
                onClick={onToggleReadOnly}
              >
                <Lock size={13} /> {readOnlyMode ? "Locked (Read-Only)" : "Permissions: Editable"}
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onAddComment}
              >
                <MessageSquarePlus size={13} /> Comments
              </button>
            </div>
            <div className="rg-label">Team Collaboration</div>
          </div>
        )}

        {/* 12. AI TOOLS TAB */}
        {activeTab === "ai" && (
          <div className="ribbon-group">
            <div className="rg-controls">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onOpenPanel("ai")}
              >
                <Sparkles size={13} /> AI Writer &amp; Workspace
              </button>
              <button
                type="button"
                className="ribbon-pill-btn active"
                onClick={() => onOpenPanel("paraphrase")}
                title="Offline English Paraphraser (Ateeqq Rewriter + Vamsi PAWS + RasaHQ Diverse)"
              >
                <Repeat2 size={13} /> Offline Paraphraser
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onOpenPanel("ai")}
              >
                Rewrite / Polish
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onOpenPanel("ai")}
              >
                Summarize
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onOpenPanel("ai")}
              >
                <Languages size={13} /> Translate (My↔En)
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => onOpenPanel("dictionary")}
              >
                <BookA size={13} /> Offline Dictionaries
              </button>
            </div>
            <div className="rg-label">Built-in Offline AI &amp; Language Tools</div>
          </div>
        )}

        {/* 13. PLUGINS TAB */}
        {activeTab === "plugins" && (
          <div className="ribbon-group">
            <div className="rg-controls">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenPlugins}
              >
                <Plug size={13} /> Extensions &amp; Language Packs
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenPlugins}
              >
                Add-ons
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenPlugins}
              >
                Plugin Manager
              </button>
            </div>
            <div className="rg-label">Extensions &amp; Engines</div>
          </div>
        )}

        {/* 14. HELP TAB */}
        {activeTab === "help" && (
          <div className="ribbon-group">
            <div className="rg-controls">
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenHelp}
              >
                <HelpCircle size={13} /> Help Center
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenHelp}
              >
                Tutorials &amp; Guides
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenShortcuts}
              >
                Keyboard Shortcuts
              </button>
              <button
                type="button"
                className="ribbon-pill-btn active"
                onClick={() => window.dispatchEvent(new CustomEvent("inkwell:open-showcase"))}
                title="Full Cute Guide & Feature Comparisons vs Word, Docs, Pages, Notion"
              >
                <Sparkles size={13} /> 🌸 Full App Guide &amp; Comparisons
              </button>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={onOpenAbout}
              >
                About NekoFolio (Htet · 🏳️‍🌈)
              </button>
            </div>
            <div className="rg-label">Support &amp; Learning</div>
          </div>
        )}
        </div>
        {bodyCanRight && (
          <button
            type="button"
            className="ribbon-body-scroll-btn right"
            onClick={() => scrollBodyBy(240)}
            title="Scroll toolbar right"
            aria-label="Scroll ribbon tools right"
          >
            <ChevronRight size={14} />
          </button>
        )}
      </div>

      {/* Global Table Design Gallery Portal (24 Live Designs + Style Flags) */}
      {showTableGallery && (
        <TableDesignPopover
          pos={tblPos}
          activeFlags={
            activeTableFlags ?? {
              tableStyle: layout.tableStyle,
              bandedRows: true,
              bandedCols: false,
              firstColBold: false,
              totalRow: false,
            }
          }
          syncAllTables={Boolean(syncAllTablesStyle)}
          onToggleSyncAllTables={onToggleSyncAllTables}
          onApplyStyle={(styleId) => {
            if (onApplyTableStyle) onApplyTableStyle(styleId);
            else onChangeLayout({ tableStyle: styleId });
          }}
          onToggleFlag={(flag) => onToggleTableFlag?.(flag)}
          onClose={() => setShowTableGallery(false)}
        />
      )}

      {/* Contextual Table Design & Layout Tools (24 Live Themes + Flags) */}
      {inTable && (
        <div className="context-toolbar">
          <span className="context-label">Table Design (24):</span>
          {onToggleSyncAllTables && (
            <button
              type="button"
              className={`ribbon-pill-btn ${syncAllTablesStyle ? "active" : ""}`}
              onClick={onToggleSyncAllTables}
              title={
                syncAllTablesStyle
                  ? "Sync All Tables is ON — styling changes apply to all tables"
                  : "Independent Table Mode — styling changes apply ONLY to this table"
              }
            >
              {syncAllTablesStyle ? "🔗 Sync All: ON" : "🔓 This Table Only"}
            </button>
          )}
          <button
            ref={tblBtnRef}
            type="button"
            className={`ribbon-pill-btn ${showTableGallery ? "active" : ""}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              const r = tblBtnRef.current?.getBoundingClientRect();
              if (r) {
                setTblPos({
                  top: r.bottom + 6,
                  left: Math.max(12, Math.min(window.innerWidth - 580, r.left)),
                });
              }
              setShowAllStyles(false);
              setShowSymbols(false);
              setShowTableInsert(false);
              setShowTableGallery((v) => !v);
            }}
            title="Visual Gallery of 24 Distinct Table Designs & Options"
          >
            24 Designs ▾
          </button>
          <select
            className="ribbon-size"
            value={activeTableFlags?.tableStyle ?? layout.tableStyle}
            onChange={(e) => {
              const nextStyle = e.target.value as TableStylePreset;
              if (onApplyTableStyle) onApplyTableStyle(nextStyle);
              else onChangeLayout({ tableStyle: nextStyle });
            }}
            title="Table Styles (24 Designs)"
          >
            {TABLE_STYLE_PRESETS.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.name}
              </option>
            ))}
          </select>
          <select
            className="ribbon-size"
            value=""
            onChange={(e) => {
              onSetCellShading?.(e.target.value === "none" ? null : e.target.value);
            }}
            title="Cell Shading"
          >
            <option value="">Shading</option>
            <option value="#fdf2f8">Soft Rose</option>
            <option value="#eff6ff">Sky Blue</option>
            <option value="#fefce8">Warm Cream</option>
            <option value="#ecfdf5">Mint Tint</option>
            <option value="#f1f5f9">Slate Gray</option>
            <option value="none">Clear Shading</option>
          </select>
          <select
            className="ribbon-size"
            value=""
            onChange={(e) => {
              if (e.target.value) onSetTableBorders?.(e.target.value);
            }}
            title="Cell Borders"
          >
            <option value="">Borders</option>
            <option value="all">All Borders</option>
            <option value="outside">Outside Box</option>
            <option value="header-only">Header Line Only</option>
            <option value="none">No Borders</option>
          </select>
          <select
            className="ribbon-size"
            value=""
            onChange={(e) => {
              if (e.target.value) onSetTableAutoFit?.(e.target.value as "window" | "contents" | "fixed");
            }}
            title="Table AutoFit"
          >
            <option value="">AutoFit</option>
            <option value="window">AutoFit Window</option>
            <option value="contents">AutoFit Contents</option>
            <option value="fixed">Fixed Width</option>
          </select>
          <select
            className="ribbon-size"
            value=""
            onChange={(e) => {
              if (e.target.value === "custom") {
                const f = window.prompt("Formula (e.g. =SUM(ABOVE), =AVG(LEFT), =COUNT(ALL)):", "=SUM(ABOVE)");
                if (f) onInsertTableFormula?.(f);
              } else if (e.target.value) {
                onInsertTableFormula?.(e.target.value);
              }
            }}
            title="Formula Support"
          >
            <option value="">fx Formula</option>
            <option value="=SUM(ABOVE)">=SUM(ABOVE)</option>
            <option value="=SUM(LEFT)">=SUM(LEFT)</option>
            <option value="=AVERAGE(ABOVE)">=AVERAGE(ABOVE)</option>
            <option value="=COUNT(ABOVE)">=COUNT(ABOVE)</option>
            <option value="=MIN(ABOVE)">=MIN(ABOVE)</option>
            <option value="=MAX(ABOVE)">=MAX(ABOVE)</option>
            <option value="custom">Custom Formula…</option>
          </select>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => onSortTable?.(false)}
            title="Sort Table Rows Ascending by Current Column"
          >
            Sort A→Z
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => onSortTable?.(true)}
            title="Sort Table Rows Descending"
          >
            Z→A
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={onToggleRepeatHeader}
            title="Repeat Header Rows Across Pages"
          >
            Repeat Header
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().mergeCells().run()}
          >
            Merge
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().splitCell().run()}
          >
            Split
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().addRowAfter().run()}
          >
            +Row
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
          >
            +Col
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().deleteRow().run()}
          >
            -Row
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().deleteColumn().run()}
          >
            -Col
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => editor.chain().focus().toggleHeaderRow().run()}
          >
            Header
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={onConvertTableToText}
            title="Convert Table to Plain Text"
          >
            Table→Text
          </button>
          <button
            type="button"
            className="ribbon-pill-btn danger-pill"
            onClick={() => editor.chain().focus().deleteTable().run()}
          >
            <Trash2 size={12} /> Del
          </button>
        </div>
      )}
    </div>
  );
});
