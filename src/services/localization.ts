export type UiLang =
  | "en"
  | "my"
  | "bilingual"
  | "ja"
  | "zh"
  | "es"
  | "fr"
  | "de"
  | "th"
  | "ko"
  | "ar";

export interface UiLanguageMeta {
  code: UiLang;
  short: string;
  nativeName: string;
  englishName: string;
  flag: string;
  dir: "ltr" | "rtl";
  bcp47: string;
}

export const UI_LANGUAGE_OPTIONS: UiLanguageMeta[] = [
  { code: "en", short: "EN", nativeName: "English", englishName: "English (International)", flag: "🌐", dir: "ltr", bcp47: "en-US" },
  { code: "bilingual", short: "EN+MY", nativeName: "English + မြန်မာ", englishName: "Bilingual (EN + Myanmar)", flag: "🌏", dir: "ltr", bcp47: "en-US" },
  { code: "my", short: "မြန်မာ", nativeName: "မြန်မာ", englishName: "Myanmar (Burmese)", flag: "🇲🇲", dir: "ltr", bcp47: "my-MM" },
  { code: "ja", short: "日本語", nativeName: "日本語", englishName: "Japanese", flag: "🇯🇵", dir: "ltr", bcp47: "ja-JP" },
  { code: "zh", short: "中文", nativeName: "中文 (简体)", englishName: "Chinese (Simplified)", flag: "🇨🇳", dir: "ltr", bcp47: "zh-CN" },
  { code: "es", short: "ES", nativeName: "Español", englishName: "Spanish", flag: "🇪🇸", dir: "ltr", bcp47: "es-ES" },
  { code: "fr", short: "FR", nativeName: "Français", englishName: "French", flag: "🇫🇷", dir: "ltr", bcp47: "fr-FR" },
  { code: "de", short: "DE", nativeName: "Deutsch", englishName: "German", flag: "🇩🇪", dir: "ltr", bcp47: "de-DE" },
  { code: "th", short: "ไทย", nativeName: "ภาษาไทย", englishName: "Thai", flag: "🇹🇭", dir: "ltr", bcp47: "th-TH" },
  { code: "ko", short: "한국어", nativeName: "한국어", englishName: "Korean", flag: "🇰🇷", dir: "ltr", bcp47: "ko-KR" },
  { code: "ar", short: "العربية", nativeName: "العربية", englishName: "Arabic (RTL)", flag: "🇸🇦", dir: "rtl", bcp47: "ar-SA" },
];

export const ECOSYSTEM_PREFS_KEY = "neko_ecosystem_prefs_v1";

export function getLanguageMeta(lang: UiLang): UiLanguageMeta {
  return UI_LANGUAGE_OPTIONS.find((item) => item.code === lang) || UI_LANGUAGE_OPTIONS[0];
}

export function isRtlLanguage(lang: UiLang): boolean {
  return getLanguageMeta(lang).dir === "rtl";
}

export function isValidUiLang(val: unknown): val is UiLang {
  return typeof val === "string" && UI_LANGUAGE_OPTIONS.some((item) => item.code === val);
}

/**
 * Smart initial language detection for International & Myanmar users:
 * 1. Explicit URL query param `?lang=en|ja|es|my|...`
 * 2. Shared Neko Ecosystem preference (`neko_ecosystem_prefs_v1`)
 * 3. Browser `navigator.language` (English default for global visitors!)
 */
export function detectInitialUiLanguage(): UiLang {
  if (typeof window !== "undefined") {
    try {
      const qs = new URLSearchParams(window.location.search).get("lang");
      if (qs && isValidUiLang(qs)) return qs;
    } catch {
      // ignore URL parse errors
    }
    try {
      const shared = localStorage.getItem(ECOSYSTEM_PREFS_KEY);
      if (shared) {
        const parsed = JSON.parse(shared) as { uiLanguage?: string };
        if (parsed.uiLanguage && isValidUiLang(parsed.uiLanguage)) {
          return parsed.uiLanguage;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    const low = navigator.language.toLowerCase();
    if (low.startsWith("my")) return "bilingual";
    if (low.startsWith("ja")) return "ja";
    if (low.startsWith("zh")) return "zh";
    if (low.startsWith("es")) return "es";
    if (low.startsWith("fr")) return "fr";
    if (low.startsWith("de")) return "de";
    if (low.startsWith("th")) return "th";
    if (low.startsWith("ko")) return "ko";
    if (low.startsWith("ar")) return "ar";
  }
  return "en";
}

export function detectDefaultPaperSize(): "us-letter" | "iso-a4" {
  if (typeof navigator !== "undefined" && navigator.language) {
    const low = navigator.language.toLowerCase();
    if (low === "en-us" || low === "en-ca" || low === "es-mx" || low === "fr-ca") {
      return "us-letter";
    }
  }
  return "iso-a4";
}

export function detectDefaultDictationLang(lang: UiLang): string {
  return getLanguageMeta(lang).bcp47;
}

export interface UiStrings {
  appName: string;
  suiteName: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  newDocument: string;
  createNewSection: string;
  otherFormats: string;
  moreNewOptions: string;
  blankDocxTitle: string;
  blankDocxSub: string;
  odtTitle: string;
  odtSub: string;
  rtfTitle: string;
  rtfSub: string;
  txtTitle: string;
  txtSub: string;
  mdTitle: string;
  htmlTitle: string;
  dotxTitle: string;
  ottTitle: string;
  optFromTemplate: string;
  optFromExisting: string;
  optDuplicate: string;
  optImport: string;
  optClipboard: string;
  optFromUrl: string;
  openFile: string;
  importDoc: string;
  resumeEditor: string;
  exportPublish: string;
  settings: string;
  welcomeTutorial: string;
  aboutHtet: string;
  dashHome: string;
  templatesLabel: string;
  recentDocs: string;
  pinnedDocs: string;
  favorites: string;
  sharedWithMe: string;
  myDocs: string;
  quickFolders: string;
  docStats: string;
  storageOverview: string;
  trash: string;
  featuredTemplates: string;
  exploreAllTemplates: string;
  useTemplate: string;
  preview: string;
  multiSelect: string;
  selectAll: string;
  clearSelection: string;
  batchRename: string;
  batchExport: string;
  duplicate: string;
  pin: string;
  moveToTrash: string;
  fileAssocBanner: string;
  enableOpenWith: string;
  dropFilesHint: string;
  urlPromptPlaceholder: string;
  createBtn: string;
  cancelBtn: string;
  totalDocs: string;
  totalWords: string;
  readingTime: string;
  formatBreakdown: string;
  cleanupBackups: string;
  coverTitlePlaceholder: string;
  coverSubtitlePlaceholder: string;
  coverAuthorPlaceholder: string;
  coverAffiliationPlaceholder: string;
  coverAbstractPlaceholder: string;
  tabFile: string;
  tabHome: string;
  tabInsert: string;
  tabDraw: string;
  tabLayout: string;
  tabDesign: string;
  tabReferences: string;
  tabReview: string;
  tabView: string;
  tabMailings: string;
  tabCollaborate: string;
  tabAi: string;
  tabPlugins: string;
  tabHelp: string;
  menuFile: string;
  menuEdit: string;
  menuInsert: string;
  menuView: string;
  menuTools: string;
  menuHelp: string;
  commandPalettePlaceholder: string;
  commandPaletteButton: string;
  saveLocal: string;
  backupAllLocal: string;
  wordCompatReady: string;
  sendToSlides: string;
  sendToGrid: string;
  sendToNote: string;
  typesetInPress: string;
  companionAppsTitle: string;
}

const EN_STRINGS: UiStrings = {
  appName: "NekoFolio",
  suiteName: "NekoOffice",
  greetingMorning: "Good morning",
  greetingAfternoon: "Good afternoon",
  greetingEvening: "Good evening",
  newDocument: "New Document",
  createNewSection: "Create New Document",
  otherFormats: "Other Formats",
  moreNewOptions: "Additional Creation Options",
  blankDocxTitle: "Blank Document",
  blankDocxSub: "DOCX",
  odtTitle: "ODT Document",
  odtSub: "OpenDocument",
  rtfTitle: "RTF Document",
  rtfSub: "Rich Text",
  txtTitle: "TXT Document",
  txtSub: "Plain Text",
  mdTitle: "Markdown (.md)",
  htmlTitle: "HTML (.html)",
  dotxTitle: "DOCX Template (.dotx)",
  ottTitle: "ODT Template (.ott)",
  optFromTemplate: "Create from Template",
  optFromExisting: "Create from Existing Document",
  optDuplicate: "Duplicate Document",
  optImport: "Import Document",
  optClipboard: "Create from Clipboard",
  optFromUrl: "Create from URL",
  openFile: "Open Word / File",
  importDoc: "Import Document",
  resumeEditor: "Resume Editor",
  exportPublish: "Export & Publish",
  settings: "Settings",
  welcomeTutorial: "Quick Start Guide",
  aboutHtet: "About NekoOffice",
  dashHome: "Workspace Home",
  templatesLabel: "Templates",
  recentDocs: "Recent Documents",
  pinnedDocs: "Pinned Documents",
  favorites: "Favorites",
  sharedWithMe: "Shared with Me",
  myDocs: "My Documents",
  quickFolders: "Quick Access Folders",
  docStats: "Document Statistics",
  storageOverview: "Storage Overview",
  trash: "Trash",
  featuredTemplates: "Featured Templates",
  exploreAllTemplates: "Explore all templates & previews →",
  useTemplate: "Use Template",
  preview: "Preview",
  multiSelect: "Multi-Select",
  selectAll: "Select All",
  clearSelection: "Clear",
  batchRename: "Batch Rename",
  batchExport: "Batch Export",
  duplicate: "Duplicate",
  pin: "Pin",
  moveToTrash: "Trash",
  fileAssocBanner: "Open With Integration Ready",
  enableOpenWith: "Register in Finder Open With",
  dropFilesHint: "Drag & drop .docx, .doc, .odt, .rtf, .txt, .md, .html, .epub files anywhere to open",
  urlPromptPlaceholder: "https://example.com/article",
  createBtn: "Create",
  cancelBtn: "Cancel",
  totalDocs: "Total Documents",
  totalWords: "Total Words",
  readingTime: "Estimated Reading Time",
  formatBreakdown: "Format Breakdown",
  cleanupBackups: "Clean Old Backups",
  coverTitlePlaceholder: "Document or Book Title",
  coverSubtitlePlaceholder: "Subtitle or Monograph Series",
  coverAuthorPlaceholder: "Author Name",
  coverAffiliationPlaceholder: "Department / Organization / Publisher",
  coverAbstractPlaceholder: "Brief abstract, executive summary, or dedication…",
  tabFile: "File",
  tabHome: "Home",
  tabInsert: "Insert",
  tabDraw: "Draw",
  tabLayout: "Layout",
  tabDesign: "Design",
  tabReferences: "References",
  tabReview: "Review",
  tabView: "View",
  tabMailings: "Mailings",
  tabCollaborate: "Collaborate",
  tabAi: "AI Tools",
  tabPlugins: "Plugins",
  tabHelp: "Help",
  menuFile: "File",
  menuEdit: "Edit",
  menuInsert: "Insert",
  menuView: "View",
  menuTools: "Tools",
  menuHelp: "Help",
  commandPalettePlaceholder: "Search commands, Word tools, templates, or switch NekoOffice app…",
  commandPaletteButton: "Quick Command",
  saveLocal: "Save Local",
  backupAllLocal: "Backup All",
  wordCompatReady: "Word OOXML Ready",
  sendToSlides: "Send Doc to Slides",
  sendToGrid: "Send Table to Grid",
  sendToNote: "Clip to NekoNote",
  typesetInPress: "Typeset in NekoPress",
  companionAppsTitle: "Companion Ecosystem Web Apps",
};

const MY_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appName: "NekoFolio",
  suiteName: "NekoOffice",
  greetingMorning: "မင်္ဂလာနံနက်ခင်းပါ",
  greetingAfternoon: "မင်္ဂလာနေ့လယ်ခင်းပါ",
  greetingEvening: "မင်္ဂလာညနေခင်းပါ",
  newDocument: "စာရွက်အသစ်ဖန်တီးရန်",
  createNewSection: "Document အသစ်ဖန်တီးရန်",
  otherFormats: "အခြား Formats များ",
  moreNewOptions: "နောက်ထပ် Document ဖန်တီးနည်းများ",
  optFromTemplate: "Template မှ ဖန်တီးမည်",
  optFromExisting: "ရှိပြီးသား Document မှ ဖန်တီးမည်",
  optDuplicate: "Document ပွားမည်",
  optImport: "ဖိုင်သွင်းမည်",
  optClipboard: "Clipboard မှ ဖန်တီးမည်",
  optFromUrl: "URL လင့်ခ်မှ ဖန်တီးမည်",
  openFile: "Word / ဖိုင်ဖွင့်ရန်",
  importDoc: "Document သွင်းရန်",
  resumeEditor: "ပြန်တည်းဖြတ်ရန်",
  exportPublish: "Export နှင့် ထုတ်ဝေ",
  settings: "ဆက်တင်များ",
  welcomeTutorial: "အသုံးပြုနည်း လမ်းညွှန်",
  aboutHtet: "NekoOffice အကြောင်း",
  dashHome: "ပင်မစာမျက်နှာ",
  templatesLabel: "Templates",
  recentDocs: "မကြာသေးမီဖိုင်များ",
  pinnedDocs: "Pin ဖိုင်များ",
  favorites: "အကြိုက်ဆုံးဖိုင်များ",
  sharedWithMe: "မျှဝေထားသောဖိုင်များ",
  myDocs: "ကျွန်ုပ်၏ဖိုင်များ",
  quickFolders: "အမြန် Folders",
  docStats: "စာရင်းအင်း",
  storageOverview: "သိုလှောင်မှု",
  trash: "အမှိုက်ပုံး",
  featuredTemplates: "အထူး Templates များ",
  exploreAllTemplates: "Templates အားလုံးကြည့်ရန် →",
  useTemplate: "Template သုံးမည်",
  preview: "ကြိုကြည့်မည်",
  multiSelect: "အများအပြားရွေးမည်",
  selectAll: "အားလုံးရွေးမည်",
  clearSelection: "ပြန်ဖြုတ်မည်",
  batchRename: "အမည်စုပြောင်းမည်",
  batchExport: "အစုလိုက် Export",
  duplicate: "ပွားမည်",
  pin: "Pin ထိုးမည်",
  moveToTrash: "Trash သို့ပို့မည်",
  fileAssocBanner: "Finder Open With ချိတ်ဆက်မှု အသင့်ဖြစ်ပါသည်",
  enableOpenWith: "Finder 'Open With' စာရင်းထဲ ထည့်မည်",
  dropFilesHint: ".docx, .doc, .odt, .rtf, .txt, .md, .html ဖိုင်များကို ဆွဲထည့်ဖွင့်နိုင်သည်",
  createBtn: "ဖန်တီးမည်",
  cancelBtn: "ပယ်ဖျက်မည်",
  totalDocs: "စုစုပေါင်းဖိုင်",
  totalWords: "စုစုပေါင်းစကားလုံး",
  readingTime: "ခန့်မှန်းဖတ်ချိန်",
  formatBreakdown: "Format အမျိုးအစားခွဲခြမ်းစိတ်ဖြာမှု",
  cleanupBackups: "Backup အဟောင်းများ ရှင်းမည်",
  coverTitlePlaceholder: "စာအုပ် သို့မဟုတ် စာတမ်း ခေါင်းစဉ်",
  coverSubtitlePlaceholder: "ခေါင်းစဉ်ခွဲ သို့မဟုတ် အတွဲအမှတ်",
  coverAuthorPlaceholder: "စာရေးသူအမည်",
  coverAffiliationPlaceholder: "ဌာန / အဖွဲ့အစည်း / ထုတ်ဝေသူ",
  coverAbstractPlaceholder: "အမှာစာ၊ အကျဉ်းချုပ် သို့မဟုတ် ကျောဖုံးစာသား…",
  tabFile: "ဖိုင်",
  tabHome: "ပင်မ",
  tabInsert: "ထည့်သွင်း",
  tabDraw: "ဆွဲရန်",
  tabLayout: "စာမျက်နှာ",
  tabDesign: "ဒီဇိုင်း",
  tabReferences: "ကိုးကား",
  tabReview: "စစ်ဆေး",
  tabView: "မြင်ကွင်း",
  tabMailings: "စာပို့",
  tabCollaborate: "ပူးပေါင်း",
  tabAi: "AI",
  tabPlugins: "Plugins",
  tabHelp: "အကူအညီ",
  menuFile: "ဖိုင်",
  menuEdit: "တည်းဖြတ်",
  menuInsert: "ထည့်သွင်း",
  menuView: "မြင်ကွင်း",
  menuTools: "ကိရိယာများ",
  menuHelp: "အကူအညီ",
  commandPalettePlaceholder: "Command၊ Word Tool၊ App သို့မဟုတ် Document ရှာဖွေရန်…",
  commandPaletteButton: "အမြန်ရှာရန်",
  saveLocal: "စက်ထဲသိမ်းမည်",
  backupAllLocal: "Backup သိမ်းမည်",
  wordCompatReady: "Word OOXML အသင့်",
  sendToSlides: "Slides သို့ပို့မည်",
  sendToGrid: "ဇယား NekoGrid သို့ပို့မည်",
  sendToNote: "NekoNote တွင်မှတ်မည်",
  typesetInPress: "NekoPress ဖြင့်စာအုပ်စီမည်",
  companionAppsTitle: "တွဲဖက် Neko Ecosystem Web Apps များ",
};

const INTERNATIONAL_PARTIALS: Record<
  Exclude<UiLang, "en" | "my" | "bilingual">,
  Partial<UiStrings>
> = {
  ja: {
    greetingMorning: "おはようございます",
    greetingAfternoon: "こんにちは",
    greetingEvening: "こんばんは",
    newDocument: "新規ドキュメント",
    createNewSection: "新規作成",
    openFile: "Word / ファイルを開く",
    resumeEditor: "編集に戻る",
    exportPublish: "書き出し・公開",
    settings: "設定",
    dashHome: "ホーム",
    templatesLabel: "テンプレート",
    recentDocs: "最近のファイル",
    pinnedDocs: "ピン留め",
    favorites: "お気に入り",
    myDocs: "マイドキュメント",
    trash: "ゴミ箱",
    featuredTemplates: "おすすめテンプレート",
    useTemplate: "テンプレートを使う",
    preview: "プレビュー",
    createBtn: "作成",
    cancelBtn: "キャンセル",
    saveLocal: "ローカル保存",
    backupAllLocal: "すべてバックアップ",
    tabFile: "ファイル",
    tabHome: "ホーム",
    tabInsert: "挿入",
    tabDraw: "描画",
    tabLayout: "レイアウト",
    tabDesign: "デザイン",
    tabReferences: "参考資料",
    tabReview: "校閲",
    tabView: "表示",
    tabHelp: "ヘルプ",
    menuFile: "ファイル",
    menuEdit: "編集",
    menuInsert: "挿入",
    menuView: "表示",
    menuTools: "ツール",
    menuHelp: "ヘルプ",
    commandPalettePlaceholder: "コマンド・Word機能・NekoOfficeアプリを検索…",
    commandPaletteButton: "クイック検索",
    sendToSlides: "スライドに変換",
    sendToGrid: "表をGridへ送る",
    sendToNote: "ノートに保存",
    typesetInPress: "NekoPressで組版",
  },
  zh: {
    greetingMorning: "早上好",
    greetingAfternoon: "下午好",
    greetingEvening: "晚上好",
    newDocument: "新建文档",
    createNewSection: "创建新文档",
    openFile: "打开 Word / 文件",
    resumeEditor: "返回编辑",
    exportPublish: "导出与发布",
    settings: "设置",
    dashHome: "工作台首页",
    templatesLabel: "模板",
    recentDocs: "最近文档",
    pinnedDocs: "已固定",
    favorites: "收藏夹",
    myDocs: "我的文档",
    trash: "回收站",
    featuredTemplates: "精选模板",
    useTemplate: "使用模板",
    preview: "预览",
    createBtn: "创建",
    cancelBtn: "取消",
    saveLocal: "本地保存",
    backupAllLocal: "全部备份",
    tabFile: "文件",
    tabHome: "开始",
    tabInsert: "插入",
    tabDraw: "绘图",
    tabLayout: "布局",
    tabDesign: "设计",
    tabReferences: "引用",
    tabReview: "审阅",
    tabView: "视图",
    tabHelp: "帮助",
    menuFile: "文件",
    menuEdit: "编辑",
    menuInsert: "插入",
    menuView: "视图",
    menuTools: "工具",
    menuHelp: "帮助",
    commandPalettePlaceholder: "搜索命令、Word 工具或切换 NekoOffice 应用…",
    commandPaletteButton: "快捷命令",
    sendToSlides: "转为演示文稿",
    sendToGrid: "发送表格至 Grid",
    sendToNote: "保存到笔记",
    typesetInPress: "在 NekoPress 排版",
  },
  es: {
    greetingMorning: "Buenos días",
    greetingAfternoon: "Buenas tardes",
    greetingEvening: "Buenas noches",
    newDocument: "Nuevo documento",
    createNewSection: "Crear nuevo documento",
    openFile: "Abrir Word / archivo",
    resumeEditor: "Volver al editor",
    exportPublish: "Exportar y publicar",
    settings: "Configuración",
    dashHome: "Inicio",
    templatesLabel: "Plantillas",
    recentDocs: "Recientes",
    pinnedDocs: "Fijados",
    favorites: "Favoritos",
    myDocs: "Mis documentos",
    trash: "Papelera",
    featuredTemplates: "Plantillas destacadas",
    useTemplate: "Usar plantilla",
    preview: "Vista previa",
    createBtn: "Crear",
    cancelBtn: "Cancelar",
    saveLocal: "Guardar local",
    backupAllLocal: "Respaldar todo",
    tabFile: "Archivo",
    tabHome: "Inicio",
    tabInsert: "Insertar",
    tabDraw: "Dibujar",
    tabLayout: "Diseño de página",
    tabDesign: "Diseño",
    tabReferences: "Referencias",
    tabReview: "Revisar",
    tabView: "Vista",
    tabHelp: "Ayuda",
    menuFile: "Archivo",
    menuEdit: "Editar",
    menuInsert: "Insertar",
    menuView: "Ver",
    menuTools: "Herramientas",
    menuHelp: "Ayuda",
    commandPalettePlaceholder: "Buscar comandos, herramientas Word o cambiar app NekoOffice…",
    commandPaletteButton: "Comandos",
    sendToSlides: "Enviar a diapositivas",
    sendToGrid: "Enviar tabla a Grid",
    sendToNote: "Guardar en NekoNote",
    typesetInPress: "Maquetar en NekoPress",
  },
  fr: {
    greetingMorning: "Bonjour",
    greetingAfternoon: "Bon après-midi",
    greetingEvening: "Bonsoir",
    newDocument: "Nouveau document",
    createNewSection: "Créer un document",
    openFile: "Ouvrir Word / fichier",
    resumeEditor: "Reprendre l'édition",
    exportPublish: "Exporter et publier",
    settings: "Paramètres",
    dashHome: "Accueil",
    templatesLabel: "Modèles",
    recentDocs: "Récents",
    pinnedDocs: "Épinglés",
    favorites: "Favoris",
    myDocs: "Mes documents",
    trash: "Corbeille",
    featuredTemplates: "Modèles recommandés",
    useTemplate: "Utiliser le modèle",
    preview: "Aperçu",
    createBtn: "Créer",
    cancelBtn: "Annuler",
    saveLocal: "Enregistrer",
    backupAllLocal: "Tout sauvegarder",
    tabFile: "Fichier",
    tabHome: "Accueil",
    tabInsert: "Insertion",
    tabDraw: "Dessin",
    tabLayout: "Mise en page",
    tabDesign: "Création",
    tabReferences: "Références",
    tabReview: "Révision",
    tabView: "Affichage",
    tabHelp: "Aide",
    menuFile: "Fichier",
    menuEdit: "Édition",
    menuInsert: "Insertion",
    menuView: "Affichage",
    menuTools: "Outils",
    menuHelp: "Aide",
    commandPalettePlaceholder: "Rechercher des commandes, outils Word ou apps NekoOffice…",
    commandPaletteButton: "Commandes",
    sendToSlides: "Convertir en slides",
    sendToGrid: "Envoyer au tableur",
    sendToNote: "Enregistrer dans Note",
    typesetInPress: "Mettre en page (Press)",
  },
  de: {
    greetingMorning: "Guten Morgen",
    greetingAfternoon: "Guten Tag",
    greetingEvening: "Guten Abend",
    newDocument: "Neues Dokument",
    createNewSection: "Dokument erstellen",
    openFile: "Word / Datei öffnen",
    resumeEditor: "Zum Editor",
    exportPublish: "Exportieren",
    settings: "Einstellungen",
    dashHome: "Startseite",
    templatesLabel: "Vorlagen",
    recentDocs: "Zuletzt verwendet",
    pinnedDocs: "Angeheftet",
    favorites: "Favoriten",
    myDocs: "Meine Dokumente",
    trash: "Papierkorb",
    featuredTemplates: "Empfohlene Vorlagen",
    useTemplate: "Vorlage verwenden",
    preview: "Vorschau",
    createBtn: "Erstellen",
    cancelBtn: "Abbrechen",
    saveLocal: "Lokal speichern",
    backupAllLocal: "Alles sichern",
    tabFile: "Datei",
    tabHome: "Start",
    tabInsert: "Einfügen",
    tabDraw: "Zeichnen",
    tabLayout: "Layout",
    tabDesign: "Entwurf",
    tabReferences: "Referenzen",
    tabReview: "Überprüfen",
    tabView: "Ansicht",
    tabHelp: "Hilfe",
    menuFile: "Datei",
    menuEdit: "Bearbeiten",
    menuInsert: "Einfügen",
    menuView: "Ansicht",
    menuTools: "Werkzeuge",
    menuHelp: "Hilfe",
    commandPalettePlaceholder: "Befehle, Word-Tools oder NekoOffice-Apps durchsuchen…",
    commandPaletteButton: "Befehle",
    sendToSlides: "Zu Folien senden",
    sendToGrid: "Tabelle an Grid",
    sendToNote: "In NekoNote merken",
    typesetInPress: "In NekoPress setzen",
  },
  th: {
    greetingMorning: "สวัสดีตอนเช้า",
    greetingAfternoon: "สวัสดีตอนบ่าย",
    greetingEvening: "สวัสดีตอนเย็น",
    newDocument: "สร้างเอกสารใหม่",
    openFile: "เปิดไฟล์ Word / เอกสาร",
    resumeEditor: "กลับไปแก้ไข",
    exportPublish: "ส่งออกและเผยแพร่",
    settings: "ตั้งค่า",
    dashHome: "หน้าหลัก",
    templatesLabel: "เทมเพลต",
    recentDocs: "เอกสารล่าสุด",
    favorites: "รายการโปรด",
    myDocs: "เอกสารของฉัน",
    trash: "ถังขยะ",
    featuredTemplates: "เทมเพลตแนะนำ",
    useTemplate: "ใช้เทมเพลต",
    preview: "ดูตัวอย่าง",
    createBtn: "สร้าง",
    cancelBtn: "ยกเลิก",
    saveLocal: "บันทึกในเครื่อง",
    tabFile: "ไฟล์",
    tabHome: "หน้าแรก",
    tabInsert: "แทรก",
    tabLayout: "เค้าโครง",
    tabDesign: "ออกแบบ",
    tabReferences: "อ้างอิง",
    tabReview: "รีวิว",
    tabView: "มุมมอง",
    tabHelp: "ช่วยเหลือ",
    menuFile: "ไฟล์",
    menuEdit: "แก้ไข",
    menuInsert: "แทรก",
    menuView: "มุมมอง",
    menuTools: "เครื่องมือ",
    menuHelp: "ช่วยเหลือ",
    commandPalettePlaceholder: "ค้นหาคำสั่ง, เครื่องมือ Word หรือแอป NekoOffice…",
    commandPaletteButton: "ค้นหาด่วน",
  },
  ko: {
    greetingMorning: "좋은 아침입니다",
    greetingAfternoon: "안녕하세요",
    greetingEvening: "좋은 저녁입니다",
    newDocument: "새 문서",
    openFile: "Word / 파일 열기",
    resumeEditor: "편집으로 돌아가기",
    exportPublish: "내보내기 및 출판",
    settings: "설정",
    dashHome: "홈",
    templatesLabel: "템플릿",
    recentDocs: "최근 문서",
    favorites: "즐겨찾기",
    myDocs: "내 문서",
    trash: "휴지통",
    featuredTemplates: "추천 템플릿",
    useTemplate: "템플릿 사용",
    preview: "미리보기",
    createBtn: "만들기",
    cancelBtn: "취소",
    saveLocal: "로컬 저장",
    tabFile: "파일",
    tabHome: "홈",
    tabInsert: "삽입",
    tabLayout: "레이아웃",
    tabDesign: "디자인",
    tabReferences: "참조",
    tabReview: "검토",
    tabView: "보기",
    tabHelp: "도움말",
    menuFile: "파일",
    menuEdit: "편집",
    menuInsert: "삽입",
    menuView: "보기",
    menuTools: "도구",
    menuHelp: "도움말",
    commandPalettePlaceholder: "명령, Word 도구 또는 NekoOffice 앱 검색…",
    commandPaletteButton: "빠른 명령",
  },
  ar: {
    greetingMorning: "صباح الخير",
    greetingAfternoon: "مساء الخير",
    greetingEvening: "مساء النور",
    newDocument: "مستند جديد",
    createNewSection: "إنشاء مستند جديد",
    openFile: "فتح ملف Word",
    resumeEditor: "العودة للمحرر",
    exportPublish: "تصدير ونشر",
    settings: "الإعدادات",
    dashHome: "الرئيسية",
    templatesLabel: "القوالب",
    recentDocs: "المستندات الأخيرة",
    pinnedDocs: "المثبتة",
    favorites: "المفضلة",
    myDocs: "مستنداتي",
    trash: "سلة المهملات",
    featuredTemplates: "قوالب مميزة",
    useTemplate: "استخدام القالب",
    preview: "معاينة",
    createBtn: "إنشاء",
    cancelBtn: "إلغاء",
    saveLocal: "حفظ محلي",
    backupAllLocal: "نسخ احتياطي",
    tabFile: "ملف",
    tabHome: "الرئيسية",
    tabInsert: "إدراج",
    tabDraw: "رسم",
    tabLayout: "تخطيط",
    tabDesign: "تصميم",
    tabReferences: "مراجع",
    tabReview: "مراجعة",
    tabView: "عرض",
    tabHelp: "مساعدة",
    menuFile: "ملف",
    menuEdit: "تحرير",
    menuInsert: "إدراج",
    menuView: "عرض",
    menuTools: "أدوات",
    menuHelp: "مساعدة",
    commandPalettePlaceholder: "ابحث في الأوامر أو أدوات Word أو تطبيقات NekoOffice…",
    commandPaletteButton: "الأوامر السريعة",
  },
};

export function getUiStrings(lang: UiLang = "en"): UiStrings {
  if (lang === "my") return MY_STRINGS;
  if (lang === "en") return EN_STRINGS;
  if (lang === "bilingual") {
    return {
      ...EN_STRINGS,
      greetingMorning: "Good morning · မင်္ဂလာနံနက်ခင်းပါ",
      greetingAfternoon: "Good afternoon · မင်္ဂလာနေ့လယ်ခင်းပါ",
      greetingEvening: "Good evening · မင်္ဂလာညနေခင်းပါ",
      createNewSection: "Create New Document · စာရွက်အသစ်ဖန်တီးရန်",
      otherFormats: "Other Formats · အခြား Formats များ",
      moreNewOptions: "Additional Options · နောက်ထပ်ဖန်တီးနည်းများ",
      quickFolders: "Quick Access Folders · အမြန် Folders",
      docStats: "Document Statistics · စာရင်းအင်း",
      storageOverview: "Storage Overview · သိုလှောင်မှု",
      welcomeTutorial: "Quick Start · လမ်းညွှန်",
    };
  }
  return {
    ...EN_STRINGS,
    ...(INTERNATIONAL_PARTIALS[lang] || {}),
  };
}
