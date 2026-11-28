export type UiLang = "en" | "my" | "bilingual";

export interface UiStrings {
  appName: string;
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
  menuView: string;
  menuTools: string;
  menuHelp: string;
}

const EN_STRINGS: UiStrings = {
  appName: "Inkwell Studio",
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
  optFromUrl: "Create from URL (Optional)",
  openFile: "Open File",
  importDoc: "Import Document",
  resumeEditor: "Resume Editor",
  exportPublish: "Export & Publish",
  settings: "Settings",
  welcomeTutorial: "Welcome Tutorial",
  aboutHtet: "About & Htet",
  dashHome: "Dashboard Home",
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
  dropFilesHint: "Drag & drop .docx, .odt, .rtf, .txt, .md, .html, .dotx, .ott, .pdf files or web links here",
  urlPromptPlaceholder: "https://example.com/article",
  createBtn: "Create",
  cancelBtn: "Cancel",
  totalDocs: "Total Documents",
  totalWords: "Total Words",
  readingTime: "Estimated Reading Time",
  formatBreakdown: "Format Breakdown",
  cleanupBackups: "Clean Old Backups",
  coverTitlePlaceholder: "Book or Document Title",
  coverSubtitlePlaceholder: "Subtitle or Monograph Series",
  coverAuthorPlaceholder: "Author Name (She/Her, He/Him, They/Them)",
  coverAffiliationPlaceholder: "Department / Organization / Publisher",
  coverAbstractPlaceholder: "Brief dedication, abstract, or back-cover summary…",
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
  menuView: "View",
  menuTools: "Tools",
  menuHelp: "Help",
};

const MY_STRINGS: UiStrings = {
  appName: "Inkwell Studio",
  greetingMorning: "မင်္ဂလာနံနက်ခင်းပါ",
  greetingAfternoon: "မင်္ဂလာနေ့လယ်ခင်းပါ",
  greetingEvening: "မင်္ဂလာညနေခင်းပါ",
  newDocument: "စာရွက်အသစ်ဖန်တီးရန်",
  createNewSection: "Document အသစ်ဖန်တီးရန် (Create New)",
  otherFormats: "အခြား Formats များ (Other Formats)",
  moreNewOptions: "နောက်ထပ် Document ဖန်တီးနည်းများ",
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
  optFromTemplate: "Template မှ ဖန်တီးမည်",
  optFromExisting: "ရှိပြီးသား Document မှ ဖန်တီးမည်",
  optDuplicate: "Document ပွားမည် (Duplicate)",
  optImport: "ဖိုင်သွင်းမည် (Import)",
  optClipboard: "Clipboard မှ ဖန်တီးမည်",
  optFromUrl: "URL လင့်ခ်မှ ဖန်တီးမည် (Optional)",
  openFile: "ဖိုင်ဖွင့်ရန်",
  importDoc: "Document သွင်းရန်",
  resumeEditor: "ပြန်တည်းဖြတ်ရန်",
  exportPublish: "Export နှင့် ထုတ်ဝေ",
  settings: "ဆက်တင်များ",
  welcomeTutorial: "အသုံးပြုနည်း လမ်းညွှန်",
  aboutHtet: "App နှင့် Htet",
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
  exploreAllTemplates: "Templates အားလုံးနှင့် နမူနာကြည့်ရန် →",
  useTemplate: "Template အသုံးပြုမည်",
  preview: "ကြိုကြည့်မည်",
  multiSelect: "အများအပြားရွေးမည်",
  selectAll: "အားလုံးရွေးမည်",
  clearSelection: "ပြန်ဖြုတ်မည်",
  batchRename: "အမည်စုပြောင်းမည်",
  batchExport: "အစုလိုက် Export ထုတ်မည်",
  duplicate: "ပွားမည်",
  pin: "Pin ထိုးမည်",
  moveToTrash: "Trash သို့ပို့မည်",
  fileAssocBanner: "Finder Open With ချိတ်ဆက်မှု အသင့်ဖြစ်ပါသည်",
  enableOpenWith: "Finder 'Open With' စာရင်းထဲ ထည့်သွင်းမည်",
  dropFilesHint: ".docx, .odt, .rtf, .txt, .md, .html, .dotx, .ott, .pdf ဖိုင်များ သို့မဟုတ် Web လင့်ခ်များကို ဤနေရာသို့ ဆွဲထည့်နိုင်သည်",
  urlPromptPlaceholder: "https://example.com/article",
  createBtn: "ဖန်တီးမည်",
  cancelBtn: "ပယ်ဖျက်မည်",
  totalDocs: "စုစုပေါင်းဖိုင်",
  totalWords: "စုစုပေါင်းစကားလုံး",
  readingTime: "ခန့်မှန်းဖတ်ချိန်",
  formatBreakdown: "Format အမျိုးအစားခွဲခြမ်းစိတ်ဖြာမှု",
  cleanupBackups: "Backup အဟောင်းများ ရှင်းမည်",
  coverTitlePlaceholder: "စာအုပ် သို့မဟုတ် စာတမ်း ခေါင်းစဉ်",
  coverSubtitlePlaceholder: "ခေါင်းစဉ်ခွဲ သို့မဟုတ် အတွဲအမှတ်",
  coverAuthorPlaceholder: "စာရေးသူအမည် (She/Her, He/Him, They/Them)",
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
  menuView: "မြင်ကွင်း",
  menuTools: "ကိရိယာများ",
  menuHelp: "အကူအညီ",
};

export function getUiStrings(lang: UiLang = "bilingual"): UiStrings {
  if (lang === "my") return MY_STRINGS;
  if (lang === "en") return EN_STRINGS;
  // Bilingual blends crystal-clear primary English + Burmese hints where helpful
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
    welcomeTutorial: "Welcome Tutorial · လမ်းညွှန်",
  };
}
