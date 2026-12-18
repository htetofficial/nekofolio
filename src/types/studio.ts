import type { UiLang } from "../services/localization";

export type DocCategory = "chapter" | "scene" | "character" | "note";

export type DocFileFormat =
  | "docx"
  | "odt"
  | "rtf"
  | "txt"
  | "md"
  | "html"
  | "dotx"
  | "ott"
  | "tex"
  | "rst"
  | "adoc"
  | "org"
  | "typ"
  | "fountain"
  | "json"
  | "csv"
  | "xml"
  | "wiki";

export interface DocCommentReply {
  id: string;
  text: string;
  author: string;
  createdAt: number;
}

export interface DocComment {
  id: string;
  quote: string;
  text: string;
  author: string;
  createdAt: number;
  resolved?: boolean;
  replies?: DocCommentReply[];
}

export type ReviewMarkupMode = "all" | "simple" | "none" | "original";

export interface ManuscriptDoc {
  id: string;
  title: string;
  category: DocCategory;
  markdown: string;
  /** Canonical ProseMirror JSON document model — primary storage format during WYSIWYG editing */
  pmJson?: Record<string, unknown>;
  /** True when pmJson has been edited newer than cached markdown/richHtml (resolved lazily on demand) */
  markdownDirty?: boolean;
  /** Cached fast word count computed from ProseMirror JSON without DOM/Markdown serialization */
  wordCountCache?: number;
  updatedAt: number;
  order: number;
  comments?: DocComment[];
  pinned?: boolean;
  favorite?: boolean;
  shared?: boolean;
  trashed?: boolean;
  fileFormat?: DocFileFormat;
  richHtml?: string;
  docxBase64?: string;
  sourceFilePath?: string;
  docLayout?: Partial<PageLayoutConfig>;
}

export type InspectorContextKind =
  | "text"
  | "paragraph"
  | "image"
  | "shape"
  | "table"
  | "chart"
  | "page"
  | "headerFooter"
  | "document"
  | "accessibility";

export type LeftSidebarTab =
  | "navigation"
  | "search"
  | "headings"
  | "pages"
  | "outline"
  | "dictionary"
  | "comments"
  | "bookmarks"
  | "structure"
  | "find"
  | "changes";

export interface DocumentStyleDef {
  id: string;
  name: string;
  baseTag: "p" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "blockquote" | "pre";
  outlineLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  fontFamily?: string;
  fontSizePt: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  backgroundColor?: string;
  borderLeft?: string;
  textAlign?: "left" | "center" | "right" | "justify";
  lineHeight?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  isCustom?: boolean;
}

export interface DictPackInfo {
  id: string;
  title: string;
  langPair: string;
  license: string;
  count: number;
}

export interface DictSenseSynonymGroup {
  synsetId: string;
  pos: string;
  gloss: string;
  register?: "archaic" | "general";
  synonyms: string[];
}

export interface DictEntryResult {
  packId: string;
  packTitle: string;
  langPair: string;
  headword: string;
  reading: string;
  pos: string;
  definition: string;
  examples: string;
  synonyms: string[];
  synsetId?: string;
  senseRegister?: "archaic" | "general";
  senseGroups?: DictSenseSynonymGroup[];
}

export interface SelectedObjectContext {
  kind: InspectorContextKind;
  hasSelection: boolean;
  selectedText: string;
  inTable: boolean;
  inBlockquote: boolean;
  activeStyleId?: string;
  activeTableStyle?: TableStylePreset;
  imgPos?: number;
  imgSrc?: string;
  imgAlt?: string;
  imgStyle?: string;
  imgRotate?: number;
  imgWrap?: string;
  imgWrapMargin?: number;
  bookmarkList?: string[];
  headingsList?: {
    level: number;
    text: string;
    pos: number;
    styleId?: string;
    styleName?: string;
  }[];
  structureCounts?: {
    headings: number;
    tables: number;
    images: number;
    blockquotes: number;
    links: number;
    pageBreaks: number;
    bookmarks: number;
    footnotes: number;
  };
  livePages?: {
    pageNumber: number;
    totalPages: number;
    startPos: number;
    previewText: string;
    wordCount: number;
    headerLabel: string;
    footerLabel: string;
    pageLabel: string;
    showHeader: boolean;
    showFooter: boolean;
  }[];
  activePageNumber?: number;
}

export interface BackupEntry {
  id: string;
  filename: string;
  label: string;
  createdAt: number;
  sizeBytes: number;
  docCount?: number;
}

export interface RecoverySnapshot {
  project: BookProject;
  activeDocId: string;
  savedAt: number;
  cleanExit: boolean;
}

export interface RecentEditEntry {
  id: string;
  docId: string;
  docTitle: string;
  timestamp: number;
  wordCount: number;
  wordDelta: number;
  summary: string;
}

export type PaperSizeUnit = "mm" | "cm" | "in" | "pt";

export interface PaperSizeDef {
  id: string;
  name: string;
  category:
    | "ISO A"
    | "ISO B"
    | "ISO C"
    | "US"
    | "ANSI"
    | "Architectural"
    | "JIS B"
    | "Envelopes"
    | "Fanfold"
    | "Publishing"
    | "Custom";
  width: number;
  height: number;
  unit: PaperSizeUnit;
  orientation: PageOrientation;
  isCustom: boolean;
  isEnvelope: boolean;
  ooxmlCode?: number;
}

export type PaperSize = string;
export type PageMargins =
  | "normal"
  | "narrow"
  | "moderate"
  | "wide"
  | "apa"
  | "book-mirror"
  | "custom";
export type PageOrientation = "portrait" | "landscape";

export interface CustomMarginsMm {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface WatermarkConfig {
  enabled?: boolean;
  mode?: "text" | "image";
  text?: string;
  imageUrl?: string;
  fontFamily?: string;
  fontSizePx?: number;
  color?: string;
  opacity?: number;
  angle?: number;
  tiled?: boolean;
  inFront?: boolean;
  skipFirstPage?: boolean;
}

export interface LineSpacingConfig {
  myanmarAutoBreathing?: boolean;
  myanmarExtraBuffer?: number;
  showBaselineGrid?: boolean;
  baselineGridPx?: number;
  dontAddSpaceSameStyle?: boolean;
  keepWithNext?: boolean;
  widowOrphanControl?: boolean;
}
export type CoverStyle =
  | "rose"
  | "velvet-plum"
  | "minimal"
  | "academic"
  | "vintage-parchment"
  | "midnight-ink"
  | "sakura-petal"
  | "botanical-sage"
  | "crimson-novel"
  | "ocean-horizon"
  | "sunset-amber"
  | "monochrome-noir"
  | "lavender-dream"
  | "gold-foil"
  | "geometric-modern"
  | "tech-blueprint"
  | "myanmar-classic"
  | "pastel-ribbon"
  | "pride-spectrum"
  | "trans-horizon"
  | "transgirl-blossom"
  | "lesbian-sunset"
  | "myanmar-lacquer"
  | "bagan-terracotta"
  | "editorial-magazine"
  | "emerald-monograph"
  | "pastel-storybook"
  | "cyber-indigo"
  | "linen-poetry"
  | "art-deco-gilded";
export type PageBorder = "none" | "thin" | "double" | "rose";
export type DocumentViewMode = "print" | "web" | "read";
export type PageNumberStyle = "english" | "numeric" | "burmese";
import type { TableStylePresetId } from "../services/tableStyles";
export type TableStylePreset = TableStylePresetId;
export type ThemeAccent =
  | "rose"
  | "blue"
  | "emerald"
  | "lavender"
  | "amber-gold"
  | "nordic-slate"
  | "ocean-teal"
  | "crimson-ink"
  | "sakura-blush"
  | "forest-sage"
  | "midnight-aurora"
  | "coquette-ribbon"
  | "cotton-candy"
  | "matcha-milk"
  | "peachy-kawaii"
  | "high-contrast"
  | "pride"
  | "trans-pastel"
  | "transgirl-blossom"
  | "lesbian-sunset"
  | "christmas-hearth";

export interface ClipboardHistoryItem {
  id: string;
  text: string;
  createdAt: number;
}

export interface PageLayoutConfig {
  paperSize: PaperSize;
  customPaperWidth?: number;
  customPaperHeight?: number;
  customPaperUnit?: PaperSizeUnit;
  margins: PageMargins;
  customMarginsMm?: CustomMarginsMm;
  marginUnit?: "mm" | "in" | "cm";
  orientation: PageOrientation;
  columns: 1 | 2 | 3 | 4;
  columnPreset?: "equal" | "left-wide" | "right-wide";
  columnGapMm?: number;
  columnRule?: boolean;
  columnRuleStyle?: "solid" | "dashed" | "dotted";
  multiplePages: boolean;
  firstLineIndent: boolean;
  firstLineIndentMm?: number;
  hangingIndentMm?: number;
  leftIndentMm?: number;
  rightIndentMm?: number;
  customTabsMm?: number[];
  hyphenation?: boolean;
  letterSpacing: number;
  paragraphSpacing: number;
  dropCap: boolean;
  showLineNumbers: boolean;
  differentFirstPage: boolean;
  differentOddEvenPages?: boolean;
  oddHeaderText?: string;
  evenHeaderText?: string;
  oddFooterText?: string;
  evenFooterText?: string;
  mirrorMargins: boolean;
  gutterPosition?: "left" | "top";
  gutterWidthMm?: number;
  bleedMm?: number;
  autoNumberChapters?: boolean;
  runningHeaders?: boolean;
  sectionPageNumbering?: boolean;
  sectionOverrides?: Record<number, Partial<PageLayoutConfig>>;
  bookLayoutSpread?: boolean;
  printCropMarks?: boolean;
  tableStyle: TableStylePreset;
  syncAllTablesStyle?: boolean;
  pageColor: string;
  pageBorder: PageBorder;
  watermark: string;
  watermarkConfig?: WatermarkConfig;
  lineSpacingConfig?: LineSpacingConfig;
  viewMode: DocumentViewMode;
  showHeader: boolean;
  headerText: string;
  headerLeft?: string;
  headerCenter?: string;
  headerRight?: string;
  showFooter: boolean;
  footerText: string;
  footerLeft?: string;
  footerCenter?: string;
  footerRight?: string;
  hfDividerStyle?: "none" | "thin" | "double" | "accent" | "dashed";
  hfFontSizePx?: number;
  hfEdgeDistanceMm?: number;
  footnoteNumberStyle?: "arabic" | "roman" | "alpha" | "burmese" | "symbols";
  endnoteNumberStyle?: "roman" | "arabic" | "alpha" | "burmese";
  footnoteSeparator?: "short" | "full" | "double" | "blossom";
  showPageNumbers: boolean;
  pageNumberStyle: PageNumberStyle;
  showCoverPage: boolean;
  coverTitle: string;
  coverSubtitle: string;
  coverAuthor: string;
  coverAffiliation?: string;
  coverDate?: string;
  coverEdition?: string;
  coverAbstract?: string;
  coverAccentColor?: string;
  coverStyle: CoverStyle;
}

export interface QuickFolderInfo {
  id: string;
  label: string;
  path: string;
  doc_count: number;
}

export interface DiskDocEntry {
  name: string;
  path: string;
  ext: string;
  size_bytes: number;
  modified_ms: number;
}

export interface BatchRenameOps {
  find?: string;
  replace?: string;
  prefix?: string;
  suffix?: string;
  seq_start?: number;
  case_mode?: "keep" | "lower" | "upper" | "title" | "kebab" | "snake";
}

export interface RenameResultEntry {
  old_path: string;
  new_path: string;
  ok: boolean;
  error?: string | null;
}

export interface FetchedUrlDoc {
  url: string;
  title: string;
  html: string;
}

export interface StorageOverviewInfo {
  workspace_path: string;
  project_bytes: number;
  manuscript_bytes: number;
  documents_bytes: number;
  backups_bytes: number;
  exports_bytes: number;
  dicts_bytes: number;
  binaries_bytes: number;
  backup_count: number;
  doc_file_count: number;
}

export interface CslAuthor {
  family?: string;
  given?: string;
  literal?: string;
}

export interface CslCitationItem {
  id: string;
  type: "article-journal" | "book" | "chapter" | "report" | "legislation" | "webpage";
  title: string;
  author?: CslAuthor[];
  editor?: CslAuthor[];
  "container-title"?: string;
  publisher?: string;
  volume?: string;
  issue?: string;
  page?: string;
  DOI?: string;
  URL?: string;
  issued?: { "date-parts"?: Array<Array<number | string>> };
  rawText?: string;
}

export interface BookProject {
  id: string;
  title: string;
  author: string;
  language: string;
  isbn?: string;
  publisher?: string;
  frontMatter?: string;
  backMatter?: string;
  autoNumberChapters?: boolean;
  docs: ManuscriptDoc[];
  layout?: PageLayoutConfig;
  citations?: CslCitationItem[];
  styles?: DocumentStyleDef[];
}

export interface SystemToolsStatus {
  ollama: boolean;
  pandoc: boolean;
  typst: boolean;
  tesseract: boolean;
  git: boolean;
  wordcraft: boolean;
  builtinAi: boolean;
}

export type EditorMode =
  | "rich"
  | "markdown"
  | "docx-render"
  | "double-docx"
  | "nekoframe"
  | "nekogrid"
  | "nekopress"
  | "nekoreader"
  | "nekonote";

export type EditorialTask =
  | "proofread"
  | "paraphrase"
  | "tone_academic"
  | "tone_narrative"
  | "translate_my_en"
  | "translate_en_my"
  | "summarize"
  | "expand"
  | "shorten"
  | "outline"
  | "title"
  | "citation_help"
  | "qa"
  | "write_continue";

export interface FontZonesConfig {
  ui?: string;
  body?: string;
  heading?: string;
  cover?: string;
  quote?: string;
  code?: string;
  headerFooter?: string;
}

export interface LanguageFontsConfig {
  myanmar?: string;
  latin?: string;
  cjk?: string;
  thai?: string;
  math?: string;
}

export interface StudioSettings {
  fontFamily: string;
  myanmarFontFamily?: string;
  uiFontFamily?: string;
  fontZones?: FontZonesConfig;
  languageFonts?: LanguageFontsConfig;
  favoriteFonts?: string[];
  fontSize: number;
  lineHeight: number;
  ttsRate: number;
  ttsVoice: string;
  dictationLang: "my-MM" | "en-US";
  dailyGoal: number;
  themeMode: "light" | "dark" | "system";
  dark: boolean;
  themeAccent: ThemeAccent;
  customAccentColor: string;
  ribbonStyle: "classic" | "simplified";
  sidebarPosition: "left" | "right";
  docBackground: "white" | "sepia" | "warm" | "dark" | "custom";
  customDocBackground: string;
  customDocTextColor?: string;
  pageWidth: "narrow" | "normal" | "wide";
  density: "compact" | "comfortable";
  animations: boolean;
  roundedCorners: boolean;
  uiLanguage: UiLang;
  autoCorrect: boolean;
  dyslexiaFont: boolean;
  showStartScreenOnLaunch: boolean;
  autoSaveMs: number;
  showFloatingDock: boolean;
  showRuler: boolean;
  pinchZoom: boolean;
  autoGrammarCheck: boolean;
  defaultAuthor: string;
  onlyofficeUrl: string;
  customDictionary?: string[];
  favoriteSettingKeys?: string[];
  changedSettingKeys?: string[];
  preferences?: Record<string, string | number | boolean>;
}
