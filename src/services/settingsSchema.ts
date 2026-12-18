import { TABLE_STYLE_PRESETS } from "./tableStyles";

export type SettingControlType =
  | "toggle"
  | "select"
  | "radio"
  | "segmented"
  | "slider"
  | "number"
  | "text"
  | "color"
  | "folder"
  | "file"
  | "action";

export interface SettingOption {
  value: string;
  label: string;
}

export interface SettingItemDef {
  key: string;
  label: string;
  description: string;
  type: SettingControlType;
  defaultValue: string | number | boolean;
  binding?: "settings" | "layout" | "pref";
  options?: SettingOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  recommended?: boolean;
  advanced?: boolean;
  requiresRestart?: boolean;
  desktopOnly?: boolean;
  actionLabel?: string;
}

export interface SettingCategoryDef {
  id: string;
  title: string;
  subtitle: string;
  isAdvanced?: boolean;
  items: SettingItemDef[];
}

export interface SettingsProfile {
  id: string;
  name: string;
  createdAt: number;
  preferences: Record<string, string | number | boolean>;
}

export const SETTINGS_CATEGORIES: SettingCategoryDef[] = [
  {
    id: "general",
    title: "1. General",
    subtitle: "Application startup, files, windows & measurements",
    items: [
      { key: "startupBehavior", label: "Startup Behavior", description: "Choose what opens when NekoFolio launches.", type: "select", defaultValue: "home", recommended: true, options: [{ value: "home", label: "Home Dashboard" }, { value: "new", label: "New Blank Document" }, { value: "recent", label: "Most Recent Document" }] },
      { key: "defaultWindow", label: "Default Window Size", description: "Initial window geometry on desktop startup.", type: "segmented", defaultValue: "normal", options: [{ value: "normal", label: "Normal" }, { value: "maximized", label: "Maximized" }, { value: "last", label: "Last Size" }] },
      { key: "startPage", label: "Start Page Mode", description: "Landing screen view when opening app.", type: "radio", defaultValue: "home", options: [{ value: "home", label: "Home & Templates" }, { value: "blank", label: "Blank Document" }] },
      { key: "showStartScreenOnLaunch", label: "Welcome Screen on Startup", description: "Show dashboard & 13 templates when opening NekoFolio.", type: "toggle", defaultValue: true, binding: "settings", recommended: true },
      { key: "defaultSaveFolder", label: "Default Save Location", description: "Local folder used for new manuscripts & backups.", type: "folder", defaultValue: "~/Documents/NekoFolio", desktopOnly: true },
      { key: "defaultFileFormat", label: "Default File Format", description: "Preferred document export/save format.", type: "select", defaultValue: "docx", recommended: true, options: [{ value: "docx", label: "DOCX (Microsoft Word)" }, { value: "odt", label: "ODT (OpenDocument)" }, { value: "rtf", label: "RTF (Rich Text)" }, { value: "md", label: "Markdown (.md)" }] },
      { key: "defaultDocName", label: "Default Document Name Pattern", description: "Naming pattern for newly created files.", type: "text", defaultValue: "Untitled Document" },
      { key: "recentFilesCount", label: "Recently Opened Files Limit", description: "Maximum recent files retained in Home Dashboard.", type: "select", defaultValue: "20", options: [{ value: "5", label: "5 files" }, { value: "10", label: "10 files" }, { value: "20", label: "20 files" }, { value: "50", label: "50 files" }] },
      { key: "confirmBeforeClosing", label: "Confirm Before Closing Unsaved", description: "Ask before closing windows with unsaved edits.", type: "toggle", defaultValue: true },
      { key: "confirmBeforeDeleting", label: "Confirm Before Deleting", description: "Prompt confirmation before deleting files or trash items.", type: "toggle", defaultValue: true },
      { key: "openDocumentsIn", label: "Open Documents In", description: "Display multiple documents as tabs or separate windows.", type: "segmented", defaultValue: "tabs", options: [{ value: "tabs", label: "Tabs" }, { value: "windows", label: "Separate Windows" }] },
      { key: "multipleInstances", label: "Multiple App Instances", description: "Allow or restrict running multiple windows/instances.", type: "radio", defaultValue: "allow", options: [{ value: "allow", label: "Allow" }, { value: "restrict", label: "Restrict Single" }] },
      { key: "uiLanguage", label: "Application Language", description: "Interface display language across NekoOffice (11 international languages + RTL Arabic).", type: "select", defaultValue: "en", binding: "settings", options: [{ value: "en", label: "English (International)" }, { value: "bilingual", label: "Bilingual (EN + မြန်မာ)" }, { value: "my", label: "Myanmar (မြန်မာ)" }, { value: "ja", label: "Japanese (日本語)" }, { value: "zh", label: "Chinese (中文)" }, { value: "es", label: "Spanish (Español)" }, { value: "fr", label: "French (Français)" }, { value: "de", label: "German (Deutsch)" }, { value: "th", label: "Thai (ภาษาไทย)" }, { value: "ko", label: "Korean (한국어)" }, { value: "ar", label: "Arabic (العربية · RTL)" }] },
      { key: "dateFormat", label: "Date Format", description: "Format used when inserting Date & Time fields.", type: "select", defaultValue: "regional", options: [{ value: "regional", label: "Regional Standard" }, { value: "iso", label: "YYYY-MM-DD (ISO)" }, { value: "long", label: "Month DD, YYYY" }] },
      { key: "timeFormat", label: "Time Format", description: "12-hour or 24-hour clock for timestamps.", type: "segmented", defaultValue: "12h", options: [{ value: "12h", label: "12-hour" }, { value: "24h", label: "24-hour" }] },
      { key: "measurementUnits", label: "Measurement Units", description: "Unit used for rulers, margins, gutters and bleeds.", type: "select", defaultValue: "mm", options: [{ value: "in", label: "Inches (in)" }, { value: "cm", label: "Centimeters (cm)" }, { value: "mm", label: "Millimeters (mm)" }, { value: "pt", label: "Points (pt)" }] },
      { key: "defaultZoom", label: "Default Editor Zoom", description: "Initial page magnification when opening docs.", type: "slider", defaultValue: 100, min: 50, max: 200, step: 5, unit: "%" },
      { key: "restorePreviousSession", label: "Restore Previous Session", description: "Automatically reopen last session if closed unexpectedly.", type: "toggle", defaultValue: true },
      { key: "tipsAndTutorials", label: "Tips & Tutorials", description: "Show contextual feature tips inside panels.", type: "toggle", defaultValue: true },
      { key: "defaultTemplateName", label: "Default New Document Template", description: "Template applied when pressing Cmd+N.", type: "text", defaultValue: "Blank Document" },
      { key: "defaultStartupWorkspace", label: "Default Startup Workspace", description: "Workspace directory loaded automatically.", type: "text", defaultValue: "NekoFolio" },
      { key: "rememberLastFolder", label: "Remember Last Opened Folder", description: "Open file picker in last used folder.", type: "toggle", defaultValue: true, desktopOnly: true },
      { key: "rememberWindowPos", label: "Remember Window Position", description: "Restore exact window frame between launches.", type: "toggle", defaultValue: true, desktopOnly: true },
      { key: "openExternalInNewTab", label: "Open External Docs in New Tab", description: "Open imported .docx/.odt files inside a fresh tab.", type: "toggle", defaultValue: true },
      { key: "askBeforeReplacing", label: "Ask Before Replacing Files", description: "Warn before overwriting existing exported files.", type: "toggle", defaultValue: true },
      { key: "checkFileAssociations", label: "Auto-Check File Associations", description: "Verify .docx/.rtf/.md associations at startup.", type: "toggle", defaultValue: false, desktopOnly: true },
    ],
  },
  {
    id: "appearance",
    title: "2. Appearance & Themes",
    subtitle: "Themes, colors, interface density & paper surface",
    items: [
      { key: "themeMode", label: "Theme Mode", description: "Light, Dark, or follow macOS System appearance.", type: "segmented", defaultValue: "light", binding: "settings", recommended: true, options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }] },
      {
        key: "themeAccent",
        label: "Theme Palette Preset (20 Themes)",
        description: "Coordinated color scheme including Feminine Pastel, Transgirl Blossom, Lesbian Sunset, Editorial & High Contrast palettes.",
        type: "select",
        defaultValue: "blue",
        binding: "settings",
        recommended: true,
        options: [
          { value: "blue", label: "Academic Blue (Default)" },
          { value: "nordic-slate", label: "Nordic Slate" },
          { value: "emerald", label: "Emerald Press" },
          { value: "ocean-teal", label: "Ocean Teal" },
          { value: "midnight-aurora", label: "Midnight Aurora" },
          { value: "high-contrast", label: "High Contrast (WCAG AAA)" },
          { value: "amber-gold", label: "Amber Gold Heritage" },
          { value: "forest-sage", label: "Forest Sage" },
          { value: "crimson-ink", label: "Crimson Ink" },
          { value: "lavender", label: "Lavender Studio 💜" },
          { value: "rose", label: "Rose Blossom" },
          { value: "sakura-blush", label: "Sakura Blush 🌸" },
          { value: "matcha-milk", label: "Matcha Milk Tea 🍵" },
          { value: "peachy-kawaii", label: "Peachy Kawaii 🍑" },
          { value: "coquette-ribbon", label: "Coquette Ribbon 🎀" },
          { value: "cotton-candy", label: "Cotton Candy Dream ✨" },
          { value: "pride", label: "Pride Spectrum 🏳️‍🌈" },
          { value: "trans-pastel", label: "Pastel Horizon 🏳️‍⚧️" },
          { value: "transgirl-blossom", label: "Transgirl Blossom 🏳️‍⚧️🎀" },
          { value: "lesbian-sunset", label: "Lesbian Sunset 🧡🩷" },
        ],
      },
      { key: "cleanUi", label: "Clean Minimal UI Mode ✨ (StartScreen & Editor)", description: "Switch to a calm, ultra-clean minimalist interface on both StartScreen and Editor (hides extra badges, mascots & visual clutter).", type: "toggle", defaultValue: false, recommended: true },
      { key: "cuteMode", label: "Cute & Feminine Aesthetic Mode 🎀", description: "Soft pastel pill details, delicate sparkles & playful bouncy micro-animations.", type: "toggle", defaultValue: false, recommended: true },
      { key: "showCuteCats", label: "Animated Live Cute Cats 🐱", description: "Show adorable animated desk & welcome screen kittens (click to pet, or hide anytime).", type: "toggle", defaultValue: true, recommended: true },
      { key: "nekoSoundsEnabled", label: "Neko Cute Sound Effects 🐱🔊", description: "Play gentle Nyaa~ cat voices when petting NekoFolio Kitty, reaching writing goals, saving, or inserting stickers (silent in Zen Mode).", type: "toggle", defaultValue: true, recommended: true },
      { key: "nekoSoundVolume", label: "Neko Sound Volume", description: "Adjust the volume of Neko meow & purr effects.", type: "slider", defaultValue: 58, min: 0, max: 100, step: 5, unit: "%" },
      { key: "testNekoSoundBtn", label: "Preview Neko Voice", description: "Play a random cute Nyaa~ sound from the bundled offline Neko pack.", type: "action", defaultValue: "", actionLabel: "Play Nyaa~ 🐱🔊" },
      { key: "displayLayoutMode", label: "Adaptive Display Screen Mode", description: "Automatically adapt layout & File/Edit/Insert menus to your device (Phone Bottom Sheet, iPad/Tablet Touch, Windows Laptop, Desktop, Ultrawide).", type: "select", defaultValue: "auto", recommended: true, options: [{ value: "auto", label: "Auto-Adapt to Device Screen" }, { value: "phone", label: "Phone Compact UI (Bottom-Sheet Menu)" }, { value: "tablet", label: "iPad / Tablet Touch UI (44px Targets)" }, { value: "compact", label: "Compact / Split Screen" }, { value: "laptop", label: "Laptop / Windows (13\"–14\")" }, { value: "desktop", label: "Desktop Studio (Win / Mac)" }, { value: "ultrawide", label: "Ultrawide / Studio Display" }] },
      { key: "customAccentColor", label: "Accent Color", description: "Custom brand accent applied to active controls.", type: "color", defaultValue: "#2563eb", binding: "settings" },
      { key: "primaryColor", label: "Primary Color", description: "Primary interactive button color.", type: "color", defaultValue: "#2563eb" },
      { key: "secondaryColor", label: "Secondary Color", description: "Secondary subtle highlight tint.", type: "color", defaultValue: "#64748b" },
      { key: "customBgColor", label: "Canvas Background Color", description: "Outer workspace backdrop behind paper pages.", type: "color", defaultValue: "#f8fafc" },
      { key: "customSurfaceColor", label: "Surface Color", description: "Sidebar & modal panel card color.", type: "color", defaultValue: "#ffffff" },
      { key: "customTextColor", label: "Custom Text Color", description: "Default ink color for UI & body text.", type: "color", defaultValue: "#111827" },
      { key: "customBorderColor", label: "Border Color", description: "Subtle hairline borders for ribbon and cards.", type: "color", defaultValue: "#e2e8f0" },
      { key: "selectionColor", label: "Selection Highlight Color", description: "Text selection tint in editor.", type: "color", defaultValue: "#bfdbfe" },
      { key: "linkColor", label: "Hyperlink Color", description: "Foreground color for clickable hyperlinks.", type: "color", defaultValue: "#2563eb" },
      { key: "statusColorsPreset", label: "Status Color Profile (Error / Warning / Success)", description: "Semantic colors for grammar, AI & verification badges.", type: "select", defaultValue: "standard", options: [{ value: "standard", label: "Standard (Red/Amber/Green)" }, { value: "colorblind", label: "Okabe-Ito Colorblind Safe" }] },
      { key: "density", label: "Interface Density", description: "Spacing between controls in sidebars and ribbon.", type: "segmented", defaultValue: "comfortable", binding: "settings", options: [{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }] },
      { key: "uiScale", label: "UI Scaling", description: "Scale interface text and chrome size.", type: "slider", defaultValue: 100, min: 75, max: 150, step: 5, unit: "%" },
      { key: "sidebarPosition", label: "Primary Sidebar Position", description: "Anchor Navigation Pane to Left or Right.", type: "segmented", defaultValue: "left", binding: "settings", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
      { key: "sidebarWidth", label: "Sidebar Drawer Width", description: "Adjust Navigation & Inspector panel width.", type: "slider", defaultValue: 256, min: 210, max: 360, step: 8, unit: "px" },
      { key: "ribbonStyle", label: "Ribbon Style", description: "Classic MS Word multi-group or Simplified compact row.", type: "segmented", defaultValue: "classic", binding: "settings", options: [{ value: "classic", label: "Classic" }, { value: "simplified", label: "Simplified" }] },
      { key: "ribbonSize", label: "Ribbon Height", description: "Tighter compact bar vs roomier toolbar.", type: "select", defaultValue: "compact", options: [{ value: "compact", label: "Compact (58px)" }, { value: "standard", label: "Standard (68px)" }] },
      { key: "autoHideRibbon", label: "Auto-Hide Ribbon When Typing", description: "Minimize ribbon tabs automatically during continuous typing.", type: "toggle", defaultValue: false },
      { key: "tabBarStyle", label: "Document Tab Bar Style", description: "Visual appearance of multiple document tabs.", type: "select", defaultValue: "pills", options: [{ value: "pills", label: "Rounded Pills" }, { value: "classic", label: "Classic Rectangular" }] },
      { key: "windowTransparency", label: "Window Translucent Effect", description: "Subtle macOS Vibrancy feel in bars.", type: "toggle", defaultValue: true },
      { key: "roundedCorners", label: "Rounded / Square Corners", description: "Smooth rounded corners vs sharp rectangular frames.", type: "toggle", defaultValue: true, binding: "settings" },
      { key: "animations", label: "Enable UI Animations", description: "Smooth GPU-friendly hover, press, menu, dialog & tab transitions.", type: "toggle", defaultValue: true, binding: "settings", recommended: true },
      { key: "animationSpeed", label: "Animation Speed", description: "Natural motion speed multiplier (recommended 120–220ms).", type: "segmented", defaultValue: "normal", options: [{ value: "fast", label: "Snappy (0.75×)" }, { value: "normal", label: "Natural (1×)" }, { value: "relaxed", label: "Gentle (1.3×)" }] },
      { key: "transitionDurationMs", label: "Transition Duration (120–220ms)", description: "Base duration for buttons, menus, dialogs and tab switching.", type: "slider", defaultValue: 165, min: 100, max: 260, step: 15, unit: "ms" },
      { key: "reducedMotion", label: "Reduced Motion (Respects System)", description: "Minimize or disable non-essential UI animations instantly.", type: "toggle", defaultValue: false },
      { key: "hoverEffects", label: "Button & Card Hover Effects", description: "Subtle elevation and color transitions on pointer hover.", type: "toggle", defaultValue: true },
      { key: "smoothScrolling", label: "Smooth Scrolling", description: "Enable smooth animated scroll transitions for page jumps & navigation.", type: "toggle", defaultValue: true },
      { key: "loadingAnimations", label: "Loading Skeleton & Progress Animations", description: "Animate shimmer skeletons and progress indicators while loading.", type: "toggle", defaultValue: true },
      { key: "docBackground", label: "Document Reading Background", description: "Paper tone inside writing canvas (White, Sepia, Warm, Dark Ink, Custom).", type: "select", defaultValue: "white", binding: "settings", recommended: true, options: [{ value: "white", label: "Crisp White" }, { value: "sepia", label: "Sepia Reading Paper" }, { value: "warm", label: "Warm Cream Paper" }, { value: "dark", label: "Dark Ink Night" }, { value: "custom", label: "Custom Page Color" }] },
      { key: "customDocBackground", label: "Custom Page Background Color", description: "Used when Reading Background is set to Custom.", type: "color", defaultValue: "#fff8f6", binding: "settings" },
      { key: "customDocTextColor", label: "Custom Document Text Color", description: "Optional custom ink color inside the writing canvas.", type: "color", defaultValue: "", binding: "settings" },
      { key: "pageShadow", label: "Page Drop Shadow", description: "Soft elevation shadow around print pages.", type: "toggle", defaultValue: true },
      { key: "pageGap", label: "Page Gap", description: "Vertical space between paginated pages.", type: "slider", defaultValue: 18, min: 8, max: 40, step: 2, unit: "px" },
      { key: "paperTexture", label: "Subtle Paper Grain Texture", description: "Optional warm parchment texture overlay.", type: "toggle", defaultValue: false },
      { key: "scheduleDarkMode", label: "Schedule Automatic Dark Mode", description: "Switch automatically based on time of day.", type: "toggle", defaultValue: false },
      { key: "perDocAppearance", label: "Remember Per-Document Appearance", description: "Save custom page color/borders individually per document.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "editing",
    title: "3. Editing",
    subtitle: "AutoCapitalization, AutoCorrect, Smart Quotes, Text Prediction & Clipboard",
    items: [
      { key: "autoCapitalize", label: "Automatic Capitalization", description: "Automatically capitalize the first letter of new sentences.", type: "toggle", defaultValue: true, recommended: true },
      { key: "autoCorrect", label: "AutoCorrect & Replace Text While Typing", description: "Expand (c)→©, (tm)→™, --→—, fractions & symbols live.", type: "toggle", defaultValue: true, binding: "settings", recommended: true },
      { key: "autoFormat", label: "AutoFormat As You Type", description: "Auto-format Markdown emphasis, dashes, ordinals & links.", type: "toggle", defaultValue: true, recommended: true },
      { key: "smartQuotes", label: "Smart Quotes (“ ”)", description: "Replace straight double quotes with typographic curly quotes.", type: "toggle", defaultValue: true },
      { key: "smartApostrophes", label: "Smart Apostrophes (‘ ’)", description: "Replace straight single quotes with curly apostrophes.", type: "toggle", defaultValue: true },
      { key: "smartDashes", label: "Smart Dashes (-- → —)", description: "Convert double hyphens into em-dashes while typing.", type: "toggle", defaultValue: true },
      { key: "smartLists", label: "Smart Lists (Bullets & Numbering)", description: "Auto-start bullet/numbered lists when typing '-' or '1.'.", type: "toggle", defaultValue: true, recommended: true },
      { key: "autoHyperlinks", label: "Automatic Hyperlinks", description: "Turn typed URLs (https://...) into clickable links.", type: "toggle", defaultValue: true },
      { key: "autoFractions", label: "Automatic Fractions (1/2 → ½)", description: "Convert 1/2, 1/4, 3/4 to Unicode vulgar fractions.", type: "toggle", defaultValue: true },
      { key: "autoOrdinals", label: "Automatic Ordinals / Superscript (1st → 1ˢᵗ)", description: "Format ordinal suffixes cleanly while typing.", type: "toggle", defaultValue: false },
      { key: "textPrediction", label: "Text Prediction (Ghost Completions)", description: "Suggest next words/phrases from your dictionary & document.", type: "toggle", defaultValue: true, recommended: true },
      { key: "autoGrammarCheck", label: "Real-Time Spell & Grammar Check", description: "Run Harper + Myanmar NLP analysis continuously.", type: "toggle", defaultValue: true, binding: "settings" },
      { key: "defaultPasteBehavior", label: "Default Paste Behavior", description: "Formatting mode applied on Cmd+V.", type: "select", defaultValue: "merge", options: [{ value: "keep", label: "Keep Source Formatting" }, { value: "merge", label: "Merge Formatting" }, { value: "plain", label: "Keep Text Only" }] },
      { key: "preserveHyperlinks", label: "Preserve Hyperlinks on Paste", description: "Keep URL targets when pasting external rich text.", type: "toggle", defaultValue: true },
      { key: "preserveImagesPaste", label: "Preserve Images on Paste", description: "Allow pasting embedded PNG/JPEG bitmap images.", type: "toggle", defaultValue: true },
      { key: "enableClipboardHistory", label: "Clipboard History (Last 20 Clips)", description: "Keep recent copies/cuts accessible in Ribbon Clipboard History.", type: "toggle", defaultValue: true, recommended: true },
      { key: "clipboardFormatPriority", label: "Clipboard Format Priority", description: "Prefer Rich HTML vs Plain Markdown when reading clipboard.", type: "segmented", defaultValue: "html", options: [{ value: "html", label: "Rich HTML" }, { value: "plain", label: "Plain Text" }] },
      { key: "smartParagraphSelection", label: "Smart Paragraph & Word Selection", description: "Include trailing word spacing cleanly on double/triple click.", type: "toggle", defaultValue: true },
      { key: "confirmLargeDeletions", label: "Confirm Large Deletions", description: "Warn if deleting more than 500 words at once.", type: "toggle", defaultValue: true },
      { key: "maxUndoHistory", label: "Maximum Undo History Steps", description: "Depth of multi-step undo stack per open document.", type: "number", defaultValue: 200, min: 50, max: 1000, step: 50 },
      { key: "trackFormattingChanges", label: "Track Formatting Changes", description: "Record style and formatting modifications in revision history.", type: "toggle", defaultValue: false },
      { key: "showNonprintingChars", label: "Show Formatting Marks & Nonprinting Chars", description: "Default pilcrow (¶) visibility state for documents.", type: "toggle", defaultValue: false },
      { key: "showTextBoundaries", label: "Show Margin Text Boundaries", description: "Display faint dashed guide lines around editable page region.", type: "toggle", defaultValue: false },
      { key: "dragDropEditing", label: "Drag-and-Drop Text Editing", description: "Allow dragging selected text snippets to move them.", type: "toggle", defaultValue: true },
      { key: "overtypeMode", label: "Overtype Mode (Instead of Insert)", description: "Overwrite characters under cursor instead of inserting.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "fonts",
    title: "4. Fonts & Typography",
    subtitle: "Default fonts, size, weights, OpenType ligatures & kerning",
    items: [
      { key: "fontFamily", label: "Primary / Latin Font Family", description: "Primary font for English, numerals and document body.", type: "select", defaultValue: "Charter", binding: "settings", recommended: true },
      { key: "myanmarFontFamily", label: "Paired Myanmar Unicode Font", description: "Automatically applied to Burmese characters (U+1000–U+109F) inside mixed text.", type: "select", defaultValue: "Pyidaungsu", binding: "settings", recommended: true },
      { key: "uiFontFamily", label: "App UI Myanmar Font (Built-in)", description: "Interface Burmese typeface across Ribbon, Sidebars, Menus & Dashboard.", type: "select", defaultValue: "Pyidaungsu", binding: "settings", recommended: true },
      { key: "fontSize", label: "Default Font Size", description: "Base document body text size in px.", type: "slider", defaultValue: 17, binding: "settings", min: 11, max: 28, step: 1, unit: "px", recommended: true },
      { key: "lineHeight", label: "Default Line Height", description: "Line spacing multiplier optimized for Myanmar ascenders/descenders.", type: "slider", defaultValue: 1.8, binding: "settings", min: 1.1, max: 2.6, step: 0.1, unit: "×" },
      { key: "defaultHeadingFont", label: "Default Heading Font", description: "Font family applied to Heading 1–6 styles.", type: "text", defaultValue: "Pyidaungsu" },
      { key: "defaultMonoFont", label: "Default Monospace Font", description: "Font used for code blocks and inline code.", type: "text", defaultValue: "SF Mono, Menlo, monospace" },
      { key: "defaultEquationFont", label: "Default Equation Font", description: "Font family for KaTeX mathematical typography.", type: "select", defaultValue: "KaTeX_Main", options: [{ value: "KaTeX_Main", label: "KaTeX / Computer Modern" }, { value: "Cambria Math", label: "Cambria Math" }, { value: "STIX Two Math", label: "STIX Two Math" }] },
      { key: "letterSpacing", label: "Default Character Spacing", description: "Additional tracking between characters.", type: "number", defaultValue: 0, binding: "layout", min: -1, max: 6, step: 0.2, unit: "px" },
      { key: "paragraphSpacing", label: "Default Paragraph Spacing", description: "Vertical space below paragraphs.", type: "number", defaultValue: 14, binding: "layout", min: 0, max: 36, step: 2, unit: "px" },
      { key: "fontFallback", label: "Myanmar / Multilingual Font Fallback", description: "Fallback chain (Padauk, Noto Sans Myanmar, Pyidaungsu).", type: "text", defaultValue: "Padauk, Noto Sans Myanmar, Pyidaungsu, sans-serif" },
      { key: "missingFontWarnings", label: "Warn on Missing System Fonts", description: "Show notice when imported DOCX references uninstalled fonts.", type: "toggle", defaultValue: true },
      { key: "ligatures", label: "Enable Standard Ligatures & Kerning", description: "OpenType kerning and ligature shaping (always essential for Myanmar).", type: "toggle", defaultValue: true },
      { key: "openTypeFeatures", label: "OpenType Shaping", description: "Enable contextual alternates & Burmese stack shaping.", type: "toggle", defaultValue: true },
      { key: "fontSmoothing", label: "Font Antialiasing & Subpixel Smoothing", description: "macOS Retina antialiased text rendering.", type: "toggle", defaultValue: true },
      { key: "fontSizeUnits", label: "Display Font Units As", description: "Show sizes in Points (pt) or Pixels (px).", type: "segmented", defaultValue: "pt", options: [{ value: "pt", label: "Points (pt)" }, { value: "px", label: "Pixels (px)" }] },
    ],
  },
  {
    id: "documents",
    title: "5. Documents & Files",
    subtitle: "Defaults, AutoSave, Recovery, Backups & Import/Export rules",
    items: [
      { key: "defaultAuthor", label: "Default Author Name", description: "Author credit embedded in metadata and covers.", type: "text", defaultValue: "Author", binding: "settings", recommended: true },
      { key: "defaultOrg", label: "Default Organization / Publisher", description: "Institution or press name for templates and exports.", type: "text", defaultValue: "" },
      { key: "defaultSubject", label: "Default Document Subject", description: "Embedded PDF/DOCX metadata subject.", type: "text", defaultValue: "" },
      { key: "defaultKeywords", label: "Default Keywords / Tags", description: "Comma-separated metadata keywords.", type: "text", defaultValue: "" },
      { key: "autoSaveEnabled", label: "Enable AutoSave", description: "Persist edits automatically into project & recovery snapshots.", type: "toggle", defaultValue: true, recommended: true },
      { key: "autoSaveMs", label: "AutoSave Interval", description: "Debounce delay in milliseconds before saving changes.", type: "number", defaultValue: 800, binding: "settings", min: 300, max: 10000, step: 200, unit: "ms" },
      { key: "autoRecoveryEnabled", label: "Enable Crash AutoRecovery", description: "Maintain crash-safe recovery state on disk.", type: "toggle", defaultValue: true },
      { key: "backupVersionsKeep", label: "Number of Backup Versions Kept", description: "Rolling snapshots preserved in Backups folder.", type: "number", defaultValue: 25, min: 5, max: 100, step: 5 },
      { key: "saveBackupSameFolder", label: "Save Backup Copy Next to Source", description: "Keep .bak snapshot alongside imported files.", type: "toggle", defaultValue: false },
      { key: "duplicateFileHandling", label: "Duplicate Filename Handling", description: "Behavior when saving to existing path.", type: "select", defaultValue: "ask", options: [{ value: "ask", label: "Ask Before Overwrite" }, { value: "increment", label: "Auto Append (1), (2)" }, { value: "overwrite", label: "Overwrite Directly" }] },
      { key: "externalFileWatch", label: "Detect External File Changes", description: "Alert if linked file changes outside NekoFolio.", type: "toggle", defaultValue: true },
      { key: "pdfExportQuality", label: "PDF Export Quality", description: "DPI & raster quality for Print/Typst PDFs.", type: "select", defaultValue: "print", options: [{ value: "screen", label: "Screen (150 DPI)" }, { value: "print", label: "Print-Ready (300 DPI)" }, { value: "press", label: "Press High-Res (600 DPI)" }] },
      { key: "embedFontsExport", label: "Embed Fonts in DOCX / PDF", description: "Include font metadata cleanly in exported files.", type: "toggle", defaultValue: true },
      { key: "pdfASupport", label: "Archival PDF/A Compliance Mode", description: "Conform output toward archival standards when using Typst.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "layout",
    title: "6. Page, Book & Layout",
    subtitle: "Book Layout, Mirror Margins, Chapters, Running Headers, Gutter & Bleed",
    items: [
      { key: "paperSize", label: "Default Paper / Trim Size", description: "Standard paper or Book Trim format.", type: "select", defaultValue: "a4", binding: "layout", recommended: true, options: [{ value: "a4", label: "A4 (210×297mm)" }, { value: "letter", label: "US Letter (8.5×11\")" }, { value: "book6x9", label: "6×9 Trade Book" }, { value: "digest55x85", label: "5.5×8.5 Digest Book" }, { value: "a5", label: "A5 Pocket Book" }] },
      { key: "orientation", label: "Page Orientation", description: "Portrait vertical vs Landscape horizontal.", type: "segmented", defaultValue: "portrait", binding: "layout", options: [{ value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }] },
      { key: "margins", label: "Page Margins", description: "Standard or custom page margin preset.", type: "select", defaultValue: "normal", binding: "layout", options: [{ value: "normal", label: "Normal (25.4 mm / 1 in)" }, { value: "narrow", label: "Narrow (12.7 mm)" }, { value: "moderate", label: "Moderate (25.4 / 19.1 mm)" }, { value: "wide", label: "Wide (25.4 / 50.8 mm)" }, { value: "apa", label: "APA / Academic (25.4 mm)" }, { value: "book-mirror", label: "Book Mirror (22 / 16 mm)" }, { value: "custom", label: "Custom (4-Side mm/in)" }] },
      { key: "mirrorMargins", label: "Mirror Margins (Book Facing Pages)", description: "Mirror inside/outside margins for bound books.", type: "toggle", defaultValue: false, binding: "layout", recommended: true },
      { key: "gutterPosition", label: "Gutter Binding Position", description: "Binding edge for interior margin allowance.", type: "segmented", defaultValue: "left", binding: "layout", options: [{ value: "left", label: "Left / Inside" }, { value: "top", label: "Top" }] },
      { key: "gutterWidthMm", label: "Gutter Width", description: "Extra inner binding allowance in millimeters.", type: "slider", defaultValue: 0, binding: "layout", min: 0, max: 30, step: 1, unit: "mm" },
      { key: "bleedMm", label: "Print Bleed Allowance", description: "Outer bleed margin for commercial print-ready PDF.", type: "select", defaultValue: "0", binding: "layout", options: [{ value: "0", label: "0 mm (Standard Office)" }, { value: "3", label: "3 mm (Print-Ready Book)" }, { value: "5", label: "5 mm (Full Bleed Cover)" }] },
      { key: "printCropMarks", label: "Show Print Crop & Bleed Marks", description: "Display trim & bleed guides in Print Layout.", type: "toggle", defaultValue: false, binding: "layout" },
      { key: "bookLayoutSpread", label: "Book Facing Pages Spread Preview", description: "Preview two facing pages side-by-side in Multiple Pages.", type: "toggle", defaultValue: false, binding: "layout" },
      { key: "autoNumberChapters", label: "Automatic Chapter Numbering", description: "Prepend sequential Chapter numbers on H1 chapters.", type: "toggle", defaultValue: false, binding: "layout", recommended: true },
      { key: "runningHeaders", label: "Running Book Headers (Chapter Title)", description: "Display active chapter title inside running top header.", type: "toggle", defaultValue: true, binding: "layout" },
      { key: "sectionPageNumbering", label: "Page Numbering by Section", description: "Restart or format page numbers per section break.", type: "toggle", defaultValue: false, binding: "layout" },
      { key: "columns", label: "Page Columns", description: "Multi-column editorial layout.", type: "segmented", defaultValue: "1", binding: "layout", options: [{ value: "1", label: "1 Col" }, { value: "2", label: "2 Cols" }, { value: "3", label: "3 Cols" }] },
      { key: "differentFirstPage", label: "Different First Page", description: "Hide header/footer on cover/page 1.", type: "toggle", defaultValue: false, binding: "layout" },
      { key: "showLineNumbers", label: "Line Numbers", description: "Display left margin line numbering for manuscripts.", type: "toggle", defaultValue: false, binding: "layout" },
      { key: "pageNumberStyle", label: "Page Number Format", description: "English, Numeric, or Burmese numeral page numbering.", type: "select", defaultValue: "english", binding: "layout", options: [{ value: "english", label: "Page 1 of N" }, { value: "numeric", label: "1 / N" }, { value: "burmese", label: "စာမျက်နှာ ၁ / N" }] },
      { key: "widowOrphanControl", label: "Widow & Orphan Control", description: "Prevent single isolated lines at page boundaries.", type: "toggle", defaultValue: true },
      { key: "keepWithNext", label: "Keep Headings with Next Paragraph", description: "Avoid orphaned headings at bottom of a page.", type: "toggle", defaultValue: true },
      { key: "hyphenationEnabled", label: "Automatic Word Hyphenation", description: "Hyphenate long words cleanly across narrow columns.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "language",
    title: "7. Language & Proofing",
    subtitle: "Editing language, Custom Dictionary, Spelling & Grammar rules",
    items: [
      { key: "inlineGrammarUnderlines", label: "Show Inline English Spell & Grammar Underlines", description: "Highlight English spelling, grammar & style directly in your document (turn off anytime for distraction-free writing).", type: "toggle", defaultValue: true, recommended: true },
      { key: "inlineSpellUnderline", label: "Highlight English Spelling Errors (Red Wavy)", description: "Show red wavy underlines for misspelled English words with click-to-fix suggestions.", type: "toggle", defaultValue: true },
      { key: "inlineGrammarUnderline", label: "Highlight English Grammar Issues (Blue Wavy)", description: "Show blue wavy underlines for grammar, agreement, articles, capitalization & punctuation.", type: "toggle", defaultValue: true },
      { key: "inlineStyleUnderline", label: "Highlight English Style & Clarity Hints (Purple)", description: "Show subtle purple underlines for passive voice, wordiness & readability improvements.", type: "toggle", defaultValue: true },
      { key: "editingLang", label: "Primary Editing & Proofing Language", description: "Active dictionary & grammar check language.", type: "select", defaultValue: "my-en", recommended: true, options: [{ value: "my-en", label: "Myanmar + English (Bilingual)" }, { value: "en-US", label: "English (US)" }, { value: "en-GB", label: "English (UK)" }, { value: "en-AU", label: "English (AU)" }, { value: "en-CA", label: "English (CA)" }] },
      { key: "preferredDictionary", label: "Preferred Offline Dictionary Pack", description: "Default lookup source for Right-Click → Define.", type: "select", defaultValue: "all", recommended: true, options: [{ value: "all", label: "All Bundled Packs (Ornagai + WordNet + Multi)" }, { value: "ornagai", label: "Ornagai English ↔ Myanmar" }, { value: "oewn", label: "Open English WordNet" }, { value: "volubilis", label: "Volubilis Thai ↔ English" }, { value: "cedict", label: "CC-CEDICT Chinese ↔ English" }, { value: "edict2", label: "EDICT2 Japanese ↔ English" }] },
      { key: "ignoreUppercase", label: "Ignore Words in UPPERCASE", description: "Skip acronyms during English spell check.", type: "toggle", defaultValue: true },
      { key: "ignoreWithNumbers", label: "Ignore Words with Numbers", description: "Skip alphanumeric IDs like Law4 or v2.", type: "toggle", defaultValue: true },
      { key: "ignoreUrls", label: "Ignore Internet & DOI Addresses", description: "Do not flag URLs or DOIs as spelling errors.", type: "toggle", defaultValue: true },
      { key: "ignoreRepeatedWords", label: "Flag Repeated Words (the the)", description: "Detect accidental duplicate consecutive words.", type: "toggle", defaultValue: true },
      { key: "writingStyle", label: "Grammar Writing Style", description: "Tone strictness for Harper & passive-voice checks.", type: "segmented", defaultValue: "academic", options: [{ value: "formal", label: "Formal" }, { value: "academic", label: "Academic" }, { value: "casual", label: "Creative" }] },
      { key: "autoDetectLang", label: "Automatic Bilingual Language Detection", description: "Detect Myanmar Unicode vs English paragraphs automatically.", type: "toggle", defaultValue: true },
      { key: "inclusiveLanguageCheck", label: "Inclusive Pronoun & Affirming Language Hints", description: "Promote respectful gender-neutral & LGBTQIA+ inclusive phrasing while proofing.", type: "toggle", defaultValue: true, recommended: true },
      { key: "customDictAction", label: "Manage Custom Dictionary Words", description: "Add domain names, Pali/Burmese terms, or proper nouns below.", type: "action", defaultValue: "", actionLabel: "Open Offline Dictionary", recommended: true },
    ],
  },
  {
    id: "shortcuts",
    title: "8. Keyboard & Shortcuts",
    subtitle: "Profiles, Command/Ctrl mapping & shortcut reference",
    items: [
      { key: "shortcutProfile", label: "Platform Shortcut Profile", description: "Keybinding layout for shortcuts.", type: "segmented", defaultValue: "macos", options: [{ value: "macos", label: "macOS (⌘)" }, { value: "windows", label: "Windows (Ctrl)" }, { value: "linux", label: "Linux" }] },
      { key: "cmdCtrlSwap", label: "Treat Command (⌘) & Control equivalently", description: "Map external PC keyboard Ctrl shortcuts to ⌘ actions.", type: "toggle", defaultValue: false },
      { key: "a11yKeyboardNav", label: "Full Keyboard Focus Navigation", description: "Enable Tab navigation across every ribbon and toolbar item.", type: "toggle", defaultValue: true },
      { key: "openShortcutsAction", label: "View & Customize Shortcuts Guide", description: "Inspect active keyboard & trackpad shortcuts.", type: "action", defaultValue: "", actionLabel: "Open Shortcuts" },
    ],
  },
  {
    id: "accessibility",
    title: "9. Accessibility & Reading Comfort",
    subtitle: "Contrast, Scaling, Color Blind Modes, Caret, Reading Ruler & Focus Aids",
    items: [
      { key: "textScale", label: "UI Text Scaling", description: "Scale interface text size independently without blurring pages.", type: "slider", defaultValue: 100, min: 85, max: 140, step: 5, unit: "%" },
      { key: "colorBlindMode", label: "Color Blind Visual Filter", description: "Apply scientifically calibrated SVG color-vision assistance filters.", type: "select", defaultValue: "none", options: [{ value: "none", label: "None (Standard Vision)" }, { value: "protanopia", label: "Protanopia (Red-Weak)" }, { value: "deuteranopia", label: "Deuteranopia (Green-Weak)" }, { value: "tritanopia", label: "Tritanopia (Blue-Weak)" }, { value: "achromatopsia", label: "Achromatopsia (Monochrome)" }] },
      { key: "dyslexiaFont", label: "Dyslexia-Friendly Typography", description: "Apply high-clarity letterforms & generous tracking in editor.", type: "toggle", defaultValue: false, binding: "settings" },
      { key: "caretVisibility", label: "Caret / Cursor Visibility", description: "Enhance typing cursor contrast and accent visibility.", type: "segmented", defaultValue: "normal", options: [{ value: "normal", label: "Standard" }, { value: "thick", label: "High Contrast" }, { value: "accent-glow", label: "Accent Glow" }] },
      { key: "highSelectionContrast", label: "High Selection Contrast", description: "Use high-contrast text selection highlight for effortless scanning.", type: "toggle", defaultValue: false },
      { key: "readingParagraphWidth", label: "Reading Paragraph Width", description: "Constrain optimal line measure for comfortable long-form reading.", type: "segmented", defaultValue: "comfortable", options: [{ value: "narrow", label: "Narrow" }, { value: "comfortable", label: "Comfort" }, { value: "wide", label: "Wide" }, { value: "full", label: "Full" }] },
      { key: "readingRuler", label: "Interactive Reading Ruler", description: "Translucent horizontal reading guide band following pointer Y.", type: "toggle", defaultValue: false },
      { key: "focusLine", label: "Focus Line (Dim Surrounding Text)", description: "Softly dim inactive paragraphs so your eye stays on the active block.", type: "toggle", defaultValue: false },
      { key: "highlightCurrentParagraph", label: "Highlight Current Paragraph", description: "Subtly tint the paragraph where your cursor is currently placed.", type: "toggle", defaultValue: false },
      { key: "screenReaderSupport", label: "VoiceOver / Screen Reader Live Announcements", description: "Expose ARIA landmarks and polite live-region announcements.", type: "toggle", defaultValue: true, recommended: true },
      { key: "focusIndicators", label: "Enhanced Focus Indicators", description: "Show high-visibility keyboard focus rings across all interactive controls.", type: "toggle", defaultValue: true },
      { key: "altTextPrompts", label: "Prompt for Image Alt Text", description: "Remind to describe images for screen readers.", type: "toggle", defaultValue: true },
      { key: "a11yLiveCheck", label: "Continuous Heading & Table Accessibility Check", description: "Track H1 structure, image alt attributes, and minimum font sizes.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "ai",
    title: "10. AI & Writing Assistant",
    subtitle: "Built-in SmolLM2-360M offline model, Ollama, Tone & Privacy",
    items: [
      { key: "aiProvider", label: "Preferred AI Provider", description: "Use bundled offline SmolLM2-360M or local Ollama / Custom API.", type: "select", defaultValue: "builtin", recommended: true, options: [{ value: "builtin", label: "Built-in Offline AI (SmolLM2-360M · 8192 ctx)" }, { value: "ollama", label: "External Ollama Server" }, { value: "custom", label: "Custom OpenAI-Compatible Endpoint" }] },
      { key: "aiEndpoint", label: "Custom AI / Ollama Endpoint URL", description: "Local or self-hosted HTTP inference URL.", type: "text", defaultValue: "http://127.0.0.1:11434" },
      { key: "aiApiKey", label: "API Key (Optional Cloud Provider)", description: "Stored locally only when using an external cloud endpoint.", type: "text", defaultValue: "" },
      { key: "aiDefaultTone", label: "Default Writing Tone", description: "Preferred editorial rewriting style.", type: "select", defaultValue: "academic", options: [{ value: "academic", label: "Academic / Scholarly" }, { value: "narrative", label: "Literary Narrative" }, { value: "concise", label: "Crisp Business" }] },
      { key: "aiCreativity", label: "Creativity (Temperature ×100)", description: "Lower = factual editing, Higher = creative brainstorming.", type: "slider", defaultValue: 35, min: 0, max: 100, step: 5 },
      { key: "aiLocalOnly", label: "Strict Offline Local-Only Processing", description: "Never transmit document text to remote APIs.", type: "toggle", defaultValue: true, recommended: true },
      { key: "aiConfirmUpload", label: "Confirm Before External API Calls", description: "Ask before sending content outside localhost.", type: "toggle", defaultValue: true },
      { key: "aiCustomInstructions", label: "Custom AI Editorial Instructions", description: "Persistent instruction prepended to editorial tasks.", type: "text", defaultValue: "Preserve Burmese Unicode accuracy and scholarly tone." },
    ],
  },
  {
    id: "speech",
    title: "11. Speech & Audio",
    subtitle: "macOS Offline Voice, Read Speed, Dictation & Audio Follow-Along",
    items: [
      { key: "ttsVoice", label: "Offline System Voice (macOS)", description: "Default voice used by Text-to-Speech Read Aloud.", type: "select", defaultValue: "Default", binding: "settings" },
      { key: "ttsRate", label: "Speech Speed (WPM)", description: "Words-per-minute reading pace.", type: "slider", defaultValue: 185, binding: "settings", min: 100, max: 300, step: 5, unit: " WPM" },
      { key: "dictationLang", label: "Live Dictation Language", description: "Primary speech-to-text recognition language.", type: "segmented", defaultValue: "my-MM", binding: "settings", options: [{ value: "my-MM", label: "Burmese (my-MM)" }, { value: "en-US", label: "English (en-US)" }] },
      { key: "speechHighlightWords", label: "Highlight Spoken Paragraphs", description: "Visually follow reading progress.", type: "toggle", defaultValue: true },
      { key: "dictationAutoPunctuation", label: "Automatic Dictation Punctuation", description: "Insert Burmese ၊/။ or English punctuation during speech.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "storage",
    title: "12. Storage & Sync",
    subtitle: "Workspace folder, Cloud sync providers, Cache & Auto Backup",
    items: [
      { key: "cloudProvider", label: "Cloud Sync Target", description: "Folder/cloud storage destination for manuscripts.", type: "select", defaultValue: "local", options: [{ value: "local", label: "Local Disk Only (~/Documents/NekoFolio)" }, { value: "icloud", label: "iCloud Drive Folder" }, { value: "gdrive", label: "Google Drive Folder" }, { value: "webdav", label: "WebDAV Server" }] },
      { key: "autoSyncEnabled", label: "Automatic Sync & Git Snapshots", description: "Save clean version snapshots automatically.", type: "toggle", defaultValue: true },
      { key: "syncConflictRule", label: "Sync Conflict Resolution", description: "How conflicting concurrent edits are merged.", type: "select", defaultValue: "crdt", options: [{ value: "crdt", label: "Automatic Yjs CRDT Merge" }, { value: "keep-both", label: "Keep Both Copies" }] },
      { key: "clearCacheBtn", label: "Clear Local Render & Index Cache", description: "Remove temporary preview caches without touching manuscripts.", type: "action", defaultValue: "", actionLabel: "Clear Caches" },
    ],
  },
  {
    id: "privacy",
    title: "13. Privacy & Security",
    subtitle: "Read-only lock, Protected View, Macro security & Clear History",
    items: [
      { key: "protectedView", label: "Open Unknown External Files in Protected View", description: "Open external documents read-only until trusted.", type: "toggle", defaultValue: false },
      { key: "macroSecurity", label: "Macro & Automation Security", description: "Restrict untrusted custom scripts by default.", type: "select", defaultValue: "prompt", options: [{ value: "disable", label: "Disable All Untrusted" }, { value: "prompt", label: "Prompt Before Running" }, { value: "trusted", label: "Allow Signed/Trusted" }] },
      { key: "confirmExternalLinks", label: "Confirm Before Opening External URLs", description: "Prevent accidental browser navigation from pasted links.", type: "toggle", defaultValue: true },
      { key: "autoLockMinutes", label: "Inactivity Auto-Lock (Minutes, 0 = Off)", description: "Lock editing after idle duration.", type: "number", defaultValue: 0, min: 0, max: 120, step: 5, unit: "m" },
      { key: "biometricLock", label: "macOS Touch ID Prompt (Desktop Only)", description: "Requires native macOS LocalAuthentication entitlement.", type: "toggle", defaultValue: false, desktopOnly: true },
      { key: "clearClipboardHistoryBtn", label: "Clear Recent Clipboard History", description: "Wipe saved clipboard entries immediately.", type: "action", defaultValue: "", actionLabel: "Clear Clipboard" },
    ],
  },
  {
    id: "collaboration",
    title: "14. Collaboration",
    subtitle: "Co-editing, Presence cursors, Permissions & Comment alerts",
    items: [
      { key: "collabEnabled", label: "Enable Live Yjs CRDT Co-Editing", description: "Allow real-time WebSocket peer sync via Collaborate panel.", type: "toggle", defaultValue: true },
      { key: "showPresenceCursors", label: "Show Collaborator Cursors & Names", description: "Render peer selections when synced.", type: "toggle", defaultValue: true },
      { key: "defaultSharePermission", label: "Default Share Permission", description: "Control whether shared links allow editing or view-only.", type: "segmented", defaultValue: "edit", options: [{ value: "edit", label: "Can Edit" }, { value: "view", label: "View Only" }] },
      { key: "commentNotifications", label: "Highlight New Review Comments", description: "Notify when comments or @mentions arrive.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "printing",
    title: "15. Printing & Export",
    subtitle: "Print-ready PDF, Page range, Fonts embedding & Print markup",
    items: [
      { key: "printColorMode", label: "Print Color Output", description: "Full color vs grayscale manuscript proof printing.", type: "segmented", defaultValue: "color", options: [{ value: "color", label: "Full Color" }, { value: "bw", label: "Black & White" }] },
      { key: "duplexPrint", label: "Double-Sided (Duplex) Book Layout Hint", description: "Optimize spacing for two-sided book binding.", type: "toggle", defaultValue: true },
      { key: "printCommentsMarkup", label: "Include Comments & Track Markup in Print", description: "Render annotations when printing.", type: "toggle", defaultValue: false },
      { key: "printBgColors", label: "Print Page Background Colors & Shading", description: "Preserve paper tint and cell shading on PDF/Print.", type: "toggle", defaultValue: true },
      { key: "fitToPaper", label: "Scale Output to Fit Target Paper Size", description: "Automatically fit print pages onto selected tray paper.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "extensions",
    title: "16. Extensions & Integrations",
    subtitle: "ONLYOFFICE Bridge, Pandoc, Typst, Offline Dicts & Add-ons",
    items: [
      { key: "onlyofficeUrl", label: "ONLYOFFICE Document Server URL", description: "Optional local ONLYOFFICE server for native DOCX rendering.", type: "text", defaultValue: "http://localhost:8080", binding: "settings" },
      { key: "externalDictEnabled", label: "Enable Offline Multi-Dictionary Lookup", description: "Query bundled Ornagai, WordNet, Volubilis, CEDICT, EDICT2.", type: "toggle", defaultValue: true, recommended: true },
      { key: "zoteroCslSync", label: "Auto-Parse Pasted References (CSL-JSON)", description: "Detect and import pasted academic bibliographies automatically.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "notifications",
    title: "17. Notifications",
    subtitle: "Toast alerts, Save failures, AI & Spell status alerts",
    items: [
      { key: "enableNotifications", label: "Enable Workspace Toast Alerts", description: "Show subtle banners for auto-parsed citations & saves.", type: "toggle", defaultValue: true },
      { key: "doNotDisturb", label: "Do Not Disturb During Focus (Zen) Mode", description: "Suppress non-critical notifications while writing in Zen Mode.", type: "toggle", defaultValue: true },
      { key: "alertSounds", label: "Notification Alert Chime", description: "Play subtle audio feedback on completed long AI tasks.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "devices",
    title: "18. Platform & Devices",
    subtitle: "Trackpad gestures, Touch/Tablet optimization, HiDPI & Menu Bar",
    items: [
      { key: "pinchZoom", label: "Two-Finger Trackpad Pinch Zoom", description: "Smoothly zoom document canvas with trackpad pinch gestures.", type: "toggle", defaultValue: true, binding: "settings", recommended: true },
      { key: "tabletTouchMode", label: "Touch & Tablet Ergonomic Hit Targets", description: "Keep generous spacing for iPad Sidecar / touchscreens.", type: "toggle", defaultValue: false },
      { key: "showFloatingDock", label: "Floating Word Goal & Quick Dock", description: "Show bottom floating writing meter & voice quick controls.", type: "toggle", defaultValue: false, binding: "settings" },
      { key: "showRuler", label: "Horizontal Margin Ruler", description: "Show MS Word measurement ruler above canvas.", type: "toggle", defaultValue: true, binding: "settings" },
      { key: "batterySaver", label: "Battery Saver (Throttled Background Lint)", description: "Reduce background grammar frequency on low battery.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "performance",
    title: "19. Performance",
    subtitle: "Large document mode, debounce timing, lazy pagination & caching",
    items: [
      { key: "largeDocMode", label: "Large Manuscript Optimization (> 20,000 words)", description: "Defer pagination thumbnail updates during rapid typing.", type: "toggle", defaultValue: true, recommended: true },
      { key: "gpuAcceleration", label: "Hardware GPU Metal Acceleration (Built-in AI)", description: "Offload SmolLM2-360M inference onto Apple Silicon Metal GPU.", type: "toggle", defaultValue: true, desktopOnly: true },
      { key: "backgroundIndexing", label: "Background Full-Text Search Indexing", description: "Index open chapters for instant MiniSearch sidebar lookup.", type: "toggle", defaultValue: true },
      { key: "memoryLimitMb", label: "Soft Cache Memory Limit", description: "Maximum memory for offline page thumbnails.", type: "number", defaultValue: 512, min: 128, max: 4096, step: 128, unit: "MB" },
    ],
  },
  {
    id: "updates",
    title: "20. Updates & Maintenance",
    subtitle: "Release channel, Crash Recovery, Diagnostics & Cleanup",
    items: [
      { key: "updateChannel", label: "Release Update Channel", description: "Preferred stability tier for future releases.", type: "select", defaultValue: "stable", options: [{ value: "stable", label: "Stable Release" }, { value: "beta", label: "Beta Preview" }] },
      { key: "autoCheckUpdates", label: "Check for Updates Automatically", description: "Check release notes metadata periodically.", type: "toggle", defaultValue: false },
      { key: "resetWorkspaceBtn", label: "Reset Settings to Factory Defaults", description: "Restore every setting back to recommended defaults.", type: "action", defaultValue: "", actionLabel: "Reset All Settings" },
    ],
  },
  {
    id: "about",
    title: "21. About & Support",
    subtitle: "Developer Htet (She/Her) · Myanmar · Diagnostics & Open-source Stack",
    items: [
      { key: "aboutNotes", label: "Open About NekoFolio", description: "Developer: Htet (She/Her) · htethtet2025ideahub@gmail.com · Myanmar.", type: "action", defaultValue: "", actionLabel: "Open About", recommended: true },
    ],
  },
  {
    id: "templates",
    title: "22. Templates & Defaults",
    subtitle: "Academic, Thesis, Book, Business & Custom Template Settings",
    items: [
      { key: "defaultTemplateCategory", label: "Default Gallery Filter", description: "Category highlighted in Dashboard Templates.", type: "select", defaultValue: "all", options: [{ value: "all", label: "All Categories" }, { value: "academic", label: "Academic & Thesis" }, { value: "book", label: "Books & Literature" }, { value: "business", label: "Business & Reports" }] },
      { key: "templateFolder", label: "Custom Templates Folder", description: "Directory scanned for custom template packs.", type: "folder", defaultValue: "~/Documents/NekoFolio/templates", desktopOnly: true },
    ],
  },
  {
    id: "compatibility",
    title: "23. DOCX Compatibility",
    subtitle: "Microsoft Word OOXML, Legacy DOC/ODT & Element Preservation",
    items: [
      { key: "docxCompatVersion", label: "Microsoft Word Compatibility Mode", description: "Target OOXML feature level when importing/exporting DOCX.", type: "select", defaultValue: "word365", options: [{ value: "word365", label: "Word 365 / 2021 (Modern OOXML)" }, { value: "word2016", label: "Word 2016 Transitional" }, { value: "strict", label: "Strict Open XML" }] },
      { key: "preserveUnsupported", label: "Preserve Unsupported Elements & Equations", description: "Keep comments, footnotes, SmartArt & tables intact.", type: "toggle", defaultValue: true, recommended: true },
      { key: "warnUnsupported", label: "Warn on Legacy Feature Differences", description: "Notify when DOC binary features convert to modern OOXML.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "search_nav",
    title: "24. Search & Navigation",
    subtitle: "Search as you type, Regex, Formatting search & Go To history",
    items: [
      { key: "searchAsYouType", label: "Live Search As You Type", description: "Update matches immediately in sidebar Search & Find.", type: "toggle", defaultValue: true },
      { key: "searchCaseSensitive", label: "Default Case-Sensitive Search", description: "Distinguish uppercase/lowercase unless unchecked.", type: "toggle", defaultValue: false },
      { key: "searchWholeWord", label: "Match Whole Words Only", description: "Only match complete word boundaries.", type: "toggle", defaultValue: false },
      { key: "searchRegex", label: "Enable Regular Expression Search", description: "Support RegExp patterns inside Find & Replace.", type: "toggle", defaultValue: false },
    ],
  },
  {
    id: "tables_objects",
    title: "25. Advanced Tables & Objects",
    subtitle: "Default Table Style, AutoFit, Repeat Headers & Image DPI",
    items: [
      { key: "tableStyle", label: "Default Table Style (24 Designs)", description: "Visual theme for newly created tables.", type: "select", defaultValue: "classic", binding: "layout", options: TABLE_STYLE_PRESETS.map((t) => ({ value: t.id, label: t.name })) },
      { key: "defaultAutoFit", label: "Default Table AutoFit Mode", description: "Column sizing behavior for new tables.", type: "select", defaultValue: "window", options: [{ value: "window", label: "AutoFit Window (100%)" }, { value: "contents", label: "AutoFit Contents" }, { value: "fixed", label: "Fixed Column Width" }] },
      { key: "defaultRepeatHeaders", label: "Repeat Header Rows Across Pages", description: "Repeat first row on multi-page print tables.", type: "toggle", defaultValue: true },
      { key: "defaultImageWrap", label: "Default Image Wrapping Mode", description: "How inserted pictures flow with paragraphs.", type: "select", defaultValue: "inline", options: [{ value: "inline", label: "In Line with Text" }, { value: "square", label: "Square Left/Right" }, { value: "top-bottom", label: "Top & Bottom" }] },
    ],
  },
  {
    id: "citations",
    title: "26. Research & Citations",
    subtitle: "Default CSL Style, Footnote/Endnote numbering & DOI/URL Lookup",
    items: [
      { key: "defaultCitationStyle", label: "Default Citation Style", description: "CSL formatting standard in References / Cite panel.", type: "select", defaultValue: "apa", recommended: true, options: [{ value: "apa", label: "APA 7th Edition" }, { value: "chicago", label: "Chicago Author-Date" }, { value: "mla", label: "MLA 9th Edition" }, { value: "ieee", label: "IEEE Numeric" }, { value: "harvard", label: "Harvard" }, { value: "vancouver", label: "Vancouver" }] },
      { key: "footnoteNumbering", label: "Footnote Numbering Mode", description: "Continuous throughout book vs restart each page/chapter.", type: "select", defaultValue: "continuous", options: [{ value: "continuous", label: "Continuous (1, 2, 3…)" }, { value: "section", label: "Restart Each Chapter" }, { value: "page", label: "Restart Each Page" }] },
      { key: "doiAutoLookup", label: "Crossref DOI & Metadata Lookup", description: "Allow fetching bibliographic fields directly from doi.org.", type: "toggle", defaultValue: true },
    ],
  },
  {
    id: "macros",
    title: "27. Macros & Automation",
    subtitle: "Batch Processing, Automation rules & Script permissions",
    isAdvanced: true,
    items: [
      { key: "enableMacros", label: "Enable Document Macros & Custom Rules", description: "Allow batch cleanup and Find/Replace automation scripts.", type: "toggle", defaultValue: false, advanced: true },
      { key: "batchConvertConfirm", label: "Preview Before Batch Find & Replace", description: "Show change counts before mutating multiple documents.", type: "toggle", defaultValue: true, advanced: true },
    ],
  },
  {
    id: "database",
    title: "28. Database & App Data",
    subtitle: "Dexie IndexedDB, SQLite Dictionaries, Search Index & Storage",
    isAdvanced: true,
    items: [
      { key: "encryptRecovery", label: "Protected Local Recovery Snapshots", description: "Store crash-recovery data exclusively inside local app sandbox.", type: "toggle", defaultValue: true, advanced: true },
      { key: "rebuildSearchIndexBtn", label: "Rebuild Project Full-Text Search Index", description: "Re-index all project chapters, characters and notes.", type: "action", defaultValue: "", actionLabel: "Rebuild Index", advanced: true },
    ],
  },
  {
    id: "developer",
    title: "29. Developer Settings",
    subtitle: "Default Off — Engine diagnostics, Render logs & Experimental flags",
    isAdvanced: true,
    items: [
      { key: "developerMode", label: "Enable Developer Mode", description: "Expose experimental diagnostics & verbose console logging.", type: "toggle", defaultValue: false, advanced: true },
      { key: "renderDiagnostics", label: "Verbose OOXML / Pagination Diagnostics", description: "Log pagination boundaries & WordCraft CLI timings.", type: "toggle", defaultValue: false, advanced: true },
      { key: "experimentalAiChunking", label: "Experimental Multi-Chunk Long AI Context", description: "Automatically chunk > 3KB text for offline 8192-ctx inference.", type: "toggle", defaultValue: true, advanced: true },
    ],
  },
  {
    id: "profiles",
    title: "30. Settings Management & Profiles",
    subtitle: "Create, switch, compare, import/export & reset custom profiles",
    items: [],
  },
];

export function buildDefaultPreferences(): Record<string, string | number | boolean> {
  const prefs: Record<string, string | number | boolean> = {};
  for (const cat of SETTINGS_CATEGORIES) {
    for (const item of cat.items) {
      if (!item.binding || item.binding === "pref") {
        prefs[item.key] = item.defaultValue;
      }
    }
  }
  return prefs;
}
