import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeftRight,
  ArrowUp,
  Blocks,
  BookA,
  BookOpen,
  Calculator,
  Camera,
  Check,
  ClipboardList,
  ClipboardPaste,
  Columns2,
  Copy,
  CornerDownLeft,
  Delete,
  Eye,
  EyeOff,
  Globe,
  GripHorizontal,
  HelpCircle,
  KeyRound,
  Keyboard,
  Languages,
  LayoutGrid,
  Lock,
  Mail,
  MapPin,
  Maximize2,
  Mic,
  Minimize2,
  Move,
  Palette,
  PanelBottom,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Smile,
  Space,
  Sparkles,
  Star,
  Trash2,
  Type,
  User,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from "lucide-react";
import {
  autoFixMyanmarVisualOrder,
  composeKeystroke,
  computeSmartBackspaceCount,
  flushMyanmarPreBaseAtWordEnd,
  type CompositionState,
  type KeyboardLangId,
  type MyanmarInputMethod,
} from "../services/unicodeCompositionEngine";
import {
  ALL_SELLER_WORDS,
  DEFAULT_SELLER_PROFILE,
  SELLER_CATEGORIES,
  SELLER_COSMETICS_VOCAB,
  SELLER_FASHION_VOCAB,
  SELLER_ORDER_FORM,
  SELLER_PAYMENT_ABBREVS,
  SELLER_PROMO_FESTIVALS,
  SELLER_SHOP_VOCAB,
  SELLER_SHORTCUTS,
  SELLER_WORD_BANKS,
  adaptToneString,
  calculateSellerInvoice,
  filterSellerTemplates,
  generateSellerPromoCaption,
  loadSellerProfile,
  matchSellerShortcutAtEnd,
  renderSellerText,
  saveSellerProfile,
  suggestSellerShortcuts,
  type SellerProfile,
} from "../services/nekoSellerEngine";
import {
  getSharedMyanglishEngine,
  MYANGLISH_STATS,
  type MyanglishCandidate,
  type MyanglishTypingMode,
} from "../services/myanglishPhoneticEngine";
import {
  analyzeEnglishClauseUD,
  checkEnglishTextGrammar,
  CONNECTOR_GROUPS,
  ENGLISH_GRAMMAR_DATASET,
  getContextualGrammarSuggestions,
  GRAMMAR_CATEGORY_META,
  GRAMMAR_NOTATION_GLOSSARY,
  IRREGULAR_VERB_LEXICON,
  transformWritingRegister,
  UD_EWT_METADATA,
  type GrammarCheckFinding,
  type GrammarRegisterMode,
} from "../services/nekoEnglishGrammarEngine";
import { classifyHarperKind, getSharedHarperLinter } from "../services/inlineEnglishGrammar";
import {
  applyVelthuisConversion,
  CATEGORIZED_SYMBOLS,
  CONTROL_FORMAT_KEYS,
  convertPaliAnyScript,
  convertRomanPaliToMyanmar,
  ETHNIC_EXTENSION_GROUPS,
  getUnicodeBlockChars,
  KINZI_SEQ,
  MYANMAR_UNICODE_BLOCKS,
  PALI_CONJUNCTS,
  PALI_CONVERSION_TARGETS,
  PALI_IMPORTANT_CONSONANTS,
  PALI_KINZI_COMBOS,
  PALI_VOWELS,
  ROMAN_PALI_LOWER,
  ROMAN_PALI_UPPER,
  SANSKRIT_IAST_LOWER,
  SANSKRIT_IAST_UPPER,
  SANSKRIT_MYANMAR_CHARS,
  VIRAMA_MARK,
  type UnicodeBlockMeta,
} from "../services/paliUniversalEngine";
import {
  installGlobalAudioUnlock,
  playKeyboardSound,
  speakKeyboardTextWeb,
  unlockKeyboardAudio,
  type KeyboardSoundProfile,
} from "../services/keyboardAudio";
import {
  EMOJI_GENDER_OPTIONS,
  EMOJI_SKIN_TONE_OPTIONS,
  NEKO_EMOJI_CATEGORIES,
  applyEmojiVariations,
  searchNekoEmojis,
  type EmojiGenderPref,
  type EmojiSkinTone,
} from "../services/nekoEmojiCatalog";
import {
  ALL_KEYBOARD_TOOLS_CATALOG,
  TOOLBAR_TIER_PRESETS,
  TRANSLATE_LANG_OPTIONS,
  deleteSavedFancyClipItem,
  evaluateCalculatorExpression,
  expandDynamicVariables,
  extractClipboardEntities,
  loadSavedFancyClips,
  saveFancyClipItem,
  translateKeyboardText,
  type KeyboardToolbarTier,
  type SavedFancyClip,
  type ToolbarToolId,
  type TranslateLangCode,
} from "../services/nekoKeyboardExtras";
import { runWebOfflineOcr } from "../services/webOfflineOcr";
import {
  studioDb,
  type AutofillCategory,
  type AutofillVaultRecord,
  type ClipboardClipRecord,
  type PersonalDictRecord,
} from "../persistence/incrementalStore";
import type { ModelMetaInfo, PredictionCandidate } from "../workers/keyboardPrediction.worker";
import {
  decryptVaultSecret,
  encryptVaultSecret,
  isEncryptedSecretString,
  parseEncryptedSecret,
  serializeEncryptedSecret,
} from "../services/securityGuard";
import { emitCuteToast } from "./CuteFeedback";
import {
  DEFAULT_ENABLED_MODES,
  DOMAIN_MODE_SNIPPETS,
  FANCY_FONT_OPTIONS,
  KEYBOARD_MODE_CATALOG,
  LANGUAGE_LEARNER_FLASHCARDS,
  detectSensitiveClipboardSecret,
  getClipboardTtlMs,
  quickFixZawgyiToUnicode,
  stylizeFancyText,
  type ClipboardTtlOption,
  type FancyFontId,
  type KeyboardModeId,
} from "../services/nekoKeyboardModes";
import { extractContextWindow } from "../services/myanmarContextPredictor";
import {
  analyzeMyanmarWriting,
  type HonorificTarget,
  type RegisterTarget,
} from "../services/myanmarWritingAssistant";
import {
  loadTouchCalibration,
  recordKeyTapDelta,
  resetTouchCalibration,
  resolveTouchCorrectedChar,
  saveTouchCalibration,
  type TouchCalibrationMap,
} from "../services/touchCorrectionEngine";

export type EthnicKeyboardId = KeyboardLangId;
export type KeyboardThemeVariant = "liquid-glass" | "sakura-glass" | "midnight-glass" | "jade-glass" | "classic";
export type KeyboardKeyShape = "squircle" | "pill" | "soft-square";

type KeyboardFormFactor =
  | "docked"
  | "floating"
  | "split"
  | "onehand-left"
  | "onehand-right";

type SymbolLayerMode = "letters" | "symbols1" | "symbols2";
type SettingsTab = "languages" | "privacy" | "layout" | "dictionary" | "appearance";
type UniversalTab = "pali" | "symbols" | "ethnic" | "unicode";

interface KeySpec {
  code: string;
  base: string;
  shift: string;
  alts?: string[];
}

interface KeyboardLayoutDef {
  id: EthnicKeyboardId;
  shortTag: string;
  name: string;
  nativeLabel: string;
  scriptBadge: string;
  credit: string;
  rows: KeySpec[][];
}

interface CustomKeyOverride {
  base?: string;
  shift?: string;
  alts?: string[];
}

interface KeyboardPrefs {
  hiddenLangs: EthnicKeyboardId[];
  myanmarMethod: MyanmarInputMethod;
  myanglishMode: MyanglishTypingMode;
  myanglishClauseBuffer: boolean;
  formFactor: KeyboardFormFactor;
  sizeScale: number; // 0.80 .. 1.40
  largeMode: boolean; // Elder / Easy-Tap Large Mode
  autoCorrect: boolean; // Auto-correct typos on Space
  velthuisPali: boolean; // Roman Pāḷi Velthuis shortcuts (aa -> ā, .t -> ṭ)
  soundProfile: KeyboardSoundProfile;
  soundVolume: number; // 0.1 .. 1.0
  learnPersonalWords: boolean; // Privacy-first: OFF by default until user opts in!
  allowExternalClipboard: boolean; // Security-first: OFF by default until user grants opt-in!
  incognito: boolean; // Pauses learning, personal bigrams, touch calibration & clipboard capture
  clipboardTtl: ClipboardTtlOption; // Auto-delete unpinned clipboard history TTL
  adaptiveTouch: boolean; // Adaptive Touch Correction via calibrated tap offsets
  themeVariant: KeyboardThemeVariant;
  keyShape: KeyboardKeyShape;
  enabledModes: KeyboardModeId[]; // Modular System: only enabled domain modes show on toolbar
  toolbarTier: KeyboardToolbarTier;
  customToolbarTools: ToolbarToolId[];
  emojiSkinTone: EmojiSkinTone;
  emojiGender: EmojiGenderPref;
  suppressOsKeyboard: boolean;
  capturePhysical: boolean;
  physicalStandard: "auto" | "ansi" | "iso" | "jis";
  customOverrides: Partial<Record<EthnicKeyboardId, Record<string, CustomKeyOverride>>>;
}

const PREFS_STORAGE_KEY = "nekofolio_kbd_prefs_v3";
const MYANGLISH_LEARN_STORAGE_KEY = "nekofolio_myanglish_learn_v1";
const PERSONAL_BIGRAMS_STORAGE_KEY = "nekofolio_personal_bigrams_v1";

interface PersonalBigramRecord {
  id: string;
  lang: EthnicKeyboardId;
  prev: string;
  word: string;
  freq: number;
}

function loadPersonalBigrams(): PersonalBigramRecord[] {
  try {
    const raw = localStorage.getItem(PERSONAL_BIGRAMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PersonalBigramRecord[]) : [];
  } catch {
    return [];
  }
}

const DEFAULT_PREFS: KeyboardPrefs = {
  hiddenLangs: [],
  myanmarMethod: "hybrid", // Default: Intelligent Hybrid (Cross-Syllable Guard + Safe CLDR)
  myanglishMode: "myanglish", // Default: Myanglish Phonetic with Space-to-Commit + Candidate Bar
  myanglishClauseBuffer: false,
  formFactor: "docked",
  sizeScale: 1.0,
  largeMode: false,
  autoCorrect: true,
  velthuisPali: true,
  soundProfile: "soft",
  soundVolume: 0.78,
  learnPersonalWords: false, // Opt-in ONLY!
  allowExternalClipboard: false, // Opt-in ONLY! Never reads external OS clipboard silently without consent.
  incognito: false,
  clipboardTtl: "1h",
  adaptiveTouch: true,
  themeVariant: "liquid-glass",
  keyShape: "squircle",
  enabledModes: DEFAULT_ENABLED_MODES,
  toolbarTier: "student",
  customToolbarTools: TOOLBAR_TIER_PRESETS.student.tools,
  emojiSkinTone: "",
  emojiGender: "neutral",
  suppressOsKeyboard: true,
  capturePhysical: true,
  physicalStandard: "auto",
  customOverrides: {},
};

function loadPrefs(): KeyboardPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<KeyboardPrefs>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      hiddenLangs: Array.isArray(parsed.hiddenLangs) ? parsed.hiddenLangs : [],
      enabledModes: Array.isArray(parsed.enabledModes) ? parsed.enabledModes : DEFAULT_ENABLED_MODES,
      customToolbarTools: Array.isArray(parsed.customToolbarTools)
        ? parsed.customToolbarTools
        : TOOLBAR_TIER_PRESETS[(parsed.toolbarTier as KeyboardToolbarTier) || "student"]?.tools || TOOLBAR_TIER_PRESETS.student.tools,
      sizeScale:
        typeof parsed.sizeScale === "number" && parsed.sizeScale >= 0.8 && parsed.sizeScale <= 1.35
          ? parsed.sizeScale
          : 1.0,
      customOverrides: parsed.customOverrides || {},
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Built-in Multilingual Layouts with Long-Press Variants
 * Includes English (QWERTY) + Myanmar (Visual & Logical Myanmar3) + Shan + Sgaw Karen + Geba Karen + Mon
 */
export const ENGLISH_QWERTY_ROWS: KeySpec[][] = [
  [
    { code: "1", base: "1", shift: "!", alts: ["¹", "½", "⅓", "¼", "၁"] },
    { code: "2", base: "2", shift: "@", alts: ["²", "⅔", "၂"] },
    { code: "3", base: "3", shift: "#", alts: ["³", "¾", "၃"] },
    { code: "4", base: "4", shift: "$", alts: ["€", "£", "¥", "ကျပ်", "၄"] },
    { code: "5", base: "5", shift: "%", alts: ["‰", "၅"] },
    { code: "6", base: "6", shift: "^", alts: ["၆"] },
    { code: "7", base: "7", shift: "&", alts: ["၇"] },
    { code: "8", base: "8", shift: "*", alts: ["×", "•", "★", "၈"] },
    { code: "9", base: "9", shift: "(", alts: ["[", "{", "«", "၉"] },
    { code: "0", base: "0", shift: ")", alts: ["]", "}", "»", "°", "၀"] },
  ],
  [
    { code: "q", base: "q", shift: "Q" },
    { code: "w", base: "w", shift: "W" },
    { code: "e", base: "e", shift: "E", alts: ["é", "è", "ê", "ë", "ē"] },
    { code: "r", base: "r", shift: "R", alts: ["®"] },
    { code: "t", base: "t", shift: "T", alts: ["™"] },
    { code: "y", base: "y", shift: "Y", alts: ["ý", "ÿ"] },
    { code: "u", base: "u", shift: "U", alts: ["ú", "ù", "û", "ü", "ū"] },
    { code: "i", base: "i", shift: "I", alts: ["í", "ì", "î", "ï", "ī"] },
    { code: "o", base: "o", shift: "O", alts: ["ó", "ò", "ô", "ö", "õ", "ø", "œ"] },
    { code: "p", base: "p", shift: "P", alts: ["π"] },
  ],
  [
    { code: "a", base: "a", shift: "A", alts: ["á", "à", "â", "ä", "ã", "å", "æ"] },
    { code: "s", base: "s", shift: "S", alts: ["ß", "§", "š"] },
    { code: "d", base: "d", shift: "D", alts: ["đ", "°"] },
    { code: "f", base: "f", shift: "F" },
    { code: "g", base: "g", shift: "G" },
    { code: "h", base: "h", shift: "H" },
    { code: "j", base: "j", shift: "J" },
    { code: "k", base: "k", shift: "K" },
    { code: "l", base: "l", shift: "L", alts: ["ł"] },
    { code: ";", base: ";", shift: ":", alts: ["—", "–", "…", "“", "”"] },
  ],
  [
    { code: "z", base: "z", shift: "Z", alts: ["ž"] },
    { code: "x", base: "x", shift: "X", alts: ["×"] },
    { code: "c", base: "c", shift: "C", alts: ["ç", "©", "ć"] },
    { code: "v", base: "v", shift: "V", alts: ["√"] },
    { code: "b", base: "b", shift: "B" },
    { code: "n", base: "n", shift: "N", alts: ["ñ", "ń"] },
    { code: "m", base: "m", shift: "M", alts: ["µ"] },
    { code: ",", base: ",", shift: "?", alts: ["!", "¿", "၊", "‘", "’"] },
    { code: ".", base: ".", shift: "/", alts: ["…", "。", "။", "“", "”"] },
  ],
];

export const MULTILINGUAL_KEYBOARDS: KeyboardLayoutDef[] = [
  {
    id: "english",
    shortTag: "EN",
    name: "English",
    nativeLabel: "English (US)",
    scriptBadge: "en-Latin",
    credit: "Standard QWERTY",
    rows: ENGLISH_QWERTY_ROWS,
  },
  {
    id: "myanmar3",
    shortTag: "မြန်မာ",
    name: "Myanmar",
    nativeLabel: "မြန်မာ (Unicode 18.0)",
    scriptBadge: "my-UTN11",
    credit: "Visual + Myanmar3 SIL · Complete 33+2",
    rows: [
      [
        { code: "1", base: "၁", shift: "ဍ", alts: ["1", "ဍ", "ဎ", "ဋ", "ဌ"] },
        { code: "2", base: "၂", shift: "@", alts: ["2", "@", "ဎ", "ဏ", "#"] },
        { code: "3", base: "၃", shift: "ဋ", alts: ["3", "ဋ", "ဌ", "ဿ"] },
        { code: "4", base: "၄", shift: "ကျပ်", alts: ["4", "ကျပ်", "$", "€"] },
        { code: "5", base: "၅", shift: "%", alts: ["5", "%", "‰", "ဣ"] },
        { code: "6", base: "၆", shift: "၌", alts: ["6", "၌", "၍", "၎", "၎င်း", "၏"] },
        { code: "7", base: "၇", shift: "ရ", alts: ["7", "ရ", "ဪ", "ဩ"] },
        { code: "8", base: "၈", shift: "၎", alts: ["8", "၎", "၎င်း", "ဂ", "ဃ", "×"] },
        { code: "9", base: "၉", shift: "(", alts: ["9", "(", "«", "“"] },
        { code: "0", base: "၀", shift: ")", alts: ["0", ")", "»", "”", "°"] },
      ],
      [
        { code: "q", base: "ဆ", shift: "ဈ", alts: ["ဈ", "္ဆ", "စ္ဆ", "ဇ", "စ"] },
        { code: "w", base: "တ", shift: "ဝ", alts: ["ဝ", "တ္တ", "တ္ထ", "္တ", "ထ", "ဒ", "ဓ", "ဋ"] },
        { code: "e", base: "န", shift: "ဏ", alts: ["ဏ", "န္တ", "န္ဒ", "န္န", "ဣ", "ဤ", "္န", "နှ"] },
        { code: "r", base: "မ", shift: "ဌ", alts: ["ဌ", "မ္မ", "မ္ပ", "မ္ဗ", "္မ", "၎", "၎င်း", "မှ"] },
        { code: "t", base: "အ", shift: "ဤ", alts: ["ဤ", "ဣ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"] },
        { code: "y", base: "ပ", shift: "ဎ", alts: ["ဎ", "ပ္ပ", "ပ္ဖ", "၌", "္ပ", "ဖ", "ဗ", "ဘ"] },
        { code: "u", base: "က", shift: "ဥ", alts: ["ဥ", "က္က", "က္ခ", "ဦ", "္က", "ခ", "ဂ", "ဃ"] },
        { code: "i", base: "င", shift: "၍", alts: ["င်္", "၍", "င်္က", "င်္ဂ", "ငှ", "င့်"] },
        { code: "o", base: "သ", shift: "ဿ", alts: ["ဿ", "သ္သ", "ဩ", "ဪ", "သြ", "သွ"] },
        { code: "p", base: "စ", shift: "ဟ", alts: ["ဟ", "စ္စ", "စ္ဆ", "္စ", "ဆ", "ဇ", "ဈ"] },
        { code: "[", base: "ဟ", shift: "ဩ", alts: ["ဩ", "ဪ", "ဟ္မ", "ဟ္န", "ဟှ", "၏"] },
      ],
      [
        { code: "a", base: "ေ", shift: "ဗ", alts: ["ဗ", "ဗ္ဗ", "ဗ္ဘ", "ဲ", "ော", "ေါ", "ော်"] },
        { code: "s", base: "ျ", shift: "ှ", alts: ["ှ", "ြ", "ွ", "ျွ", "ြွ", "ွှ"] },
        { code: "d", base: "ိ", shift: "ီ", alts: ["ီ", "ို", "ို့", "ိုး", "ိတ်"] },
        { code: "f", base: "်", shift: "္", alts: ["္", "င်္", "့်", "်း"] },
        { code: "g", base: "ါ", shift: "ွ", alts: ["ွ", "ာ", "ါး", "ါ်"] },
        { code: "h", base: "့", shift: "ံ", alts: ["ံ", "ုံး", "ုံ့", "ံ့"] },
        { code: "j", base: "ြ", shift: "ဲ", alts: ["ဲ", "ဲ့", "ြွ", "ြှ"] },
        { code: "k", base: "ု", shift: "ဒ", alts: ["ဒ", "ဒ္ဒ", "ဒ္ဓ", "္ဒ", "ဓ", "္ဓ", "ူ"] },
        { code: "l", base: "ူ", shift: "ဓ", alts: ["ဓ", "ဒ္ဓ", "္ဓ", "ူး", "ု"] },
        { code: ";", base: "း", shift: "ဂ", alts: ["ဂ", "ဂ္ဂ", "ဂ္ဃ", "္ဂ", "ဃ", "၏"] },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဇ", alts: ["ဇ", "ဇ္ဇ", "္ဖ", "္ဇ", "ဈ"] },
        { code: "x", base: "ထ", shift: "ဋ", alts: ["ဋ", "ဋ္ဋ", "ဋ္ဌ", "ဌ", "္ထ", "္ဌ"] },
        { code: "c", base: "ခ", shift: "ဃ", alts: ["ဃ", "က္ခ", "ဂ္ဃ", "္ခ", "္ဃ", "ဂ"] },
        { code: "v", base: "လ", shift: "ဠ", alts: ["ဠ", "လ္လ", "္လ", "လှ", "လျ"] },
        { code: "b", base: "ဘ", shift: "ယ", alts: ["ယ", "ယ္ယ", "္ဘ", "ဗ", "္ဗ", "ယှ"] },
        { code: "n", base: "ည", shift: "ဉ", alts: ["ဉ", "ည္ည", "ဉ္စ", "ဉ္ဇ", "ညှ", "ဉ်"] },
        { code: "m", base: "ာ", shift: "ဦ", alts: ["ဦ", "ဥ", "ါ", "ား"] },
        { code: ",", base: "၊", shift: "ရ", alts: ["ရ", "ဧ", "၌", "၍", "၎င်း", "@"] },
        { code: ".", base: "။", shift: "၏", alts: ["၏", "ဪ", "ဩ", "@", "?", "!", "…"] },
      ],
    ],
  },
  {
    id: "myanglish",
    shortTag: "Phonetic",
    name: "Myanglish Phonetic",
    nativeLabel: "MY · Phonetic",
    scriptBadge: "my-Latn→Mymr",
    credit: "Neko Phonetic IME · Hybrid Rules + 3.3k+ Words · DatarrX & myRoman",
    rows: ENGLISH_QWERTY_ROWS,
  },
  {
    id: "pali",
    shortTag: "ပါဠိ",
    name: "Pāḷi & Monastic",
    nativeLabel: "ပါဠိ ကျမ်းစာ (Stack + Kinzi)",
    scriptBadge: "pi-Mymr",
    credit: "Theravāda Pāḷi · Stacking + Kinzi + Sanskrit",
    rows: [
      [
        { code: "1", base: "၁", shift: "ၐ", alts: ["ၐ", "ၑ", "ၒ", "ၓ", "ၔ", "ၕ"] },
        { code: "2", base: "၂", shift: "@", alts: ["@", "ၖ", "ၗ", "ၘ", "ၙ"] },
        { code: "3", base: "၃", shift: "ဋ", alts: ["ဋ", "ဋ္ဋ", "ဋ္ဌ"] },
        { code: "4", base: "၄", shift: "ဌ", alts: ["ဌ", "ဏ္ဌ"] },
        { code: "5", base: "၅", shift: "ဍ", alts: ["ဍ", "ဍ္ဍ", "ဍ္ဎ", "ဏ္ဍ"] },
        { code: "6", base: "၆", shift: "ဎ", alts: ["ဎ", "ဍ္ဎ"] },
        { code: "7", base: "၇", shift: "ဏ", alts: ["ဏ", "ဏ္ဏ", "ဏ္ဍ"] },
        { code: "8", base: "၈", shift: "ဉ", alts: ["ဉ", "ဉ္စ", "ဉ္ဇ"] },
        { code: "9", base: "၉", shift: "ဿ", alts: ["ဿ", "သ္သ"] },
        { code: "0", base: "၀", shift: "☸", alts: ["☸", "ॐ", "卍", "卐"] },
      ],
      [
        { code: "q", base: "က", shift: "ခ", alts: ["က္က", "က္ခ", "ခ", "ကျ", "ကြ"] },
        { code: "w", base: "ဂ", shift: "ဃ", alts: ["ဂ္ဂ", "ဂ္ဃ", "ဃ", "င်္ဂ"] },
        { code: "e", base: "စ", shift: "ဆ", alts: ["စ္စ", "စ္ဆ", "ဆ", "ဉ္စ"] },
        { code: "r", base: "ဇ", shift: "ဈ", alts: ["ဇ္ဇ", "ဈ", "ဉ္ဇ"] },
        { code: "t", base: "တ", shift: "ထ", alts: ["တ္တ", "တ္ထ", "ထ", "န္တ"] },
        { code: "y", base: "ဒ", shift: "ဓ", alts: ["ဒ္ဒ", "ဒ္ဓ", "ဓ", "န္ဒ"] },
        { code: "u", base: "န", shift: "ဏ", alts: ["န္န", "န္တ", "န္ဒ", "ဏ္ဏ"] },
        { code: "i", base: "ပ", shift: "ဖ", alts: ["ပ္ပ", "ပ္ဖ", "မ္ပ", "ဖ"] },
        { code: "o", base: "ဗ", shift: "ဘ", alts: ["ဗ္ဗ", "ဗ္ဘ", "မ္ဗ", "ဘ"] },
        { code: "p", base: "မ", shift: "ယ", alts: ["မ္မ", "မ္ပ", "မ္ဗ", "ယ္ယ", "ဟ္မ"] },
      ],
      [
        { code: "a", base: "္", shift: "င်္", alts: ["င်္", "င်္က", "င်္ခ", "င်္ဂ", "င်္ဃ"] },
        { code: "s", base: "င်္", shift: "်", alts: ["င်္က", "င်္ခ", "င်္ဂ", "င်္ဃ"] },
        { code: "d", base: "ာ", shift: "ါ", alts: ["ါ", "ော", "ေါ"] },
        { code: "f", base: "ိ", shift: "ီ", alts: ["ီ", "ဣ", "ဤ"] },
        { code: "g", base: "ု", shift: "ူ", alts: ["ူ", "ဥ", "ဦ"] },
        { code: "h", base: "ေ", shift: "ဧ", alts: ["ဧ", "ော", "ေါ", "ဩ", "ဪ"] },
        { code: "j", base: "ံ", shift: "သ", alts: ["သ္သ", "ဿ", "သ"] },
        { code: "k", base: "ရ", shift: "လ", alts: ["လ္လ", "ဠ", "ျ", "ြ"] },
        { code: "l", base: "ဝ", shift: "ဟ", alts: ["ဟ္မ", "ဟ္န", "ွ", "ှ"] },
        { code: ";", base: "အ", shift: "ဠ", alts: ["ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"] },
      ],
      [
        { code: "z", base: "ည", shift: "ဉ", alts: ["ည္ည", "ဉ္စ", "ဉ္ဇ"] },
        { code: "x", base: "ဋ", shift: "ဌ", alts: ["ဋ္ဋ", "ဋ္ဌ"] },
        { code: "c", base: "ဍ", shift: "ဎ", alts: ["ဍ္ဍ", "ဍ္ဎ"] },
        { code: "v", base: "ဿ", shift: "ၐ", alts: ["ၐ", "ၑ", "ၒ", "ၓ", "ၔ", "ၕ"] },
        { code: "b", base: "ဣ", shift: "ဤ", alts: ["ဥ", "ဦ", "ဧ", "ဩ", "ဪ"] },
        { code: "n", base: "ဥ", shift: "ဦ", alts: ["ဧ", "ဩ", "ဪ"] },
        { code: "m", base: "ဧ", shift: "ဩ", alts: ["ဩ", "ဪ", "၏", "၌", "၍"] },
        { code: ",", base: "၊", shift: "၌", alts: ["၌", "၍", "၎င်း", "၏"] },
        { code: ".", base: "။", shift: "☸", alts: ["☸", "…", "—"] },
      ],
    ],
  },
  {
    id: "roman-pali",
    shortTag: "Pāḷi EN",
    name: "Roman Pāḷi / IAST",
    nativeLabel: "Roman Pāḷi + Yuttadhammo + PNFO Converter",
    scriptBadge: "pi-Latn",
    credit: "Yuttadhammo ask-pali + SIL Indic + PNFO Converter",
    rows: [
      [
        { code: "1", base: "ā", shift: "Ā", alts: ["1", "ā", "Ā", "!", "ṛ", "Ṛ"] },
        { code: "2", base: "ī", shift: "Ī", alts: ["2", "@", "ī", "Ī", "ṝ", "Ṝ"] },
        { code: "3", base: "ū", shift: "Ū", alts: ["3", "#", "ū", "Ū", "ḹ", "Ḷ"] },
        { code: "4", base: "ṅ", shift: "Ṅ", alts: ["4", "$", "ṅ", "Ṅ"] },
        { code: "5", base: "ñ", shift: "Ñ", alts: ["5", "%", "ñ", "Ñ"] },
        { code: "6", base: "ṭ", shift: "Ṭ", alts: ["6", "^", "ṭ", "Ṭ"] },
        { code: "7", base: "ḍ", shift: "Ḍ", alts: ["7", "&", "ḍ", "Ḍ"] },
        { code: "8", base: "ṇ", shift: "Ṇ", alts: ["8", "*", "ṇ", "Ṇ"] },
        { code: "9", base: "ḷ", shift: "Ḷ", alts: ["9", "(", "ḷ", "Ḷ"] },
        { code: "0", base: "ṃ", shift: "Ṃ", alts: ["0", ")", "ṃ", "ṁ", "Ṃ", "Ṁ", "ś", "ṣ", "ḥ"] },
      ],
      [
        { code: "q", base: "q", shift: "Q", alts: ["ś", "Ś"] },
        { code: "w", base: "w", shift: "W" },
        { code: "e", base: "e", shift: "E", alts: ["ē", "Ē", "é", "è"] },
        { code: "r", base: "r", shift: "R", alts: ["ṛ", "ṝ", "Ṛ", "Ṝ"] },
        { code: "t", base: "t", shift: "T", alts: ["ṭ", "Ṭ"] },
        { code: "y", base: "y", shift: "Y", alts: ["ñ", "Ñ", "ṅ", "Ṅ"] },
        { code: "u", base: "u", shift: "U", alts: ["ū", "Ū"] },
        { code: "i", base: "i", shift: "I", alts: ["ī", "Ī"] },
        { code: "o", base: "o", shift: "O", alts: ["ō", "Ō"] },
        { code: "p", base: "p", shift: "P" },
      ],
      [
        { code: "a", base: "a", shift: "A", alts: ["ā", "Ā"] },
        { code: "s", base: "s", shift: "S", alts: ["ṣ", "ś", "Ṣ", "Ś"] },
        { code: "d", base: "d", shift: "D", alts: ["ḍ", "Ḍ"] },
        { code: "f", base: "f", shift: "F" },
        { code: "g", base: "g", shift: "G", alts: ["ṅ", "Ṅ"] },
        { code: "h", base: "h", shift: "H", alts: ["ḥ", "Ḥ"] },
        { code: "j", base: "j", shift: "J" },
        { code: "k", base: "k", shift: "K" },
        { code: "l", base: "l", shift: "L", alts: ["ḷ", "ḹ", "Ḷ", "Ḹ"] },
        { code: ";", base: "@", shift: ":", alts: [";", ":", "—", "–", "…"] },
      ],
      [
        { code: "z", base: "z", shift: "Z" },
        { code: "x", base: "x", shift: "X", alts: ["ś", "Ś"] },
        { code: "c", base: "c", shift: "C" },
        { code: "v", base: "v", shift: "V" },
        { code: "b", base: "b", shift: "B" },
        { code: "n", base: "n", shift: "N", alts: ["ṇ", "ñ", "ṅ", "Ṇ", "Ñ", "Ṅ"] },
        { code: "m", base: "m", shift: "M", alts: ["ṃ", "ṁ", "Ṃ", "Ṁ"] },
        { code: ",", base: ",", shift: "?", alts: ["!", "‘", "’"] },
        { code: ".", base: ".", shift: "/", alts: ["…", "☸", "“", "”"] },
      ],
    ],
  },
  {
    id: "shan",
    shortTag: "တႆး",
    name: "Shan",
    nativeLabel: "လိၵ်ႈတႆး",
    scriptBadge: "shn-Unicode",
    credit: "Keyman Shan Unicode",
    rows: [
      [
        { code: "1", base: "႑", shift: "!", alts: ["1", "၁", "!"] },
        { code: "2", base: "႒", shift: "@", alts: ["2", "၂", "@"] },
        { code: "3", base: "႓", shift: "#", alts: ["3", "၃", "#"] },
        { code: "4", base: "႔", shift: "฿", alts: ["4", "၄", "฿", "ကျပ်"] },
        { code: "5", base: "႕", shift: "%", alts: ["5", "၅", "%"] },
        { code: "6", base: "႖", shift: "^", alts: ["6", "၆"] },
        { code: "7", base: "႗", shift: "&", alts: ["7", "၇"] },
        { code: "8", base: "႘", shift: "*", alts: ["8", "၈"] },
        { code: "9", base: "႙", shift: "(", alts: ["9", "၉", "("] },
        { code: "0", base: "႐", shift: ")", alts: ["0", "၀", ")"] },
      ],
      [
        { code: "q", base: "ၸ", shift: "ၹ", alts: ["ၹ", "သ"] },
        { code: "w", base: "တ", shift: "ဝ", alts: ["ဝ", "ထ", "ၻ"] },
        { code: "e", base: "ၼ", shift: "ႄ", alts: ["ႄ", "ၺ"] },
        { code: "r", base: "မ", shift: "ရ", alts: ["ရ", "မႂ်ႇ"] },
        { code: "t", base: "ဢ", shift: "ၻ", alts: ["ၻ", "ႀ"] },
        { code: "y", base: "ပ", shift: "ႀ", alts: ["ၽ", "ၾ", "ၿ"] },
        { code: "u", base: "ၵ", shift: "ၷ", alts: ["ၶ", "ၷ"] },
        { code: "i", base: "င", shift: "ၻ", alts: ["ၺ"] },
        { code: "o", base: "သ", shift: "႟", alts: ["႟", "ႁ"] },
        { code: "p", base: "ၺ", shift: "ၿ", alts: ["ၿ", "ၼ"] },
      ],
      [
        { code: "a", base: "ေ", shift: "ႄ", alts: ["ေ", "ႄ", "ႅ"] },
        { code: "s", base: "ျ", shift: "ႅ", alts: ["ျ", "ြ", "ႂ", "ႅ"] },
        { code: "d", base: "ိ", shift: "ီ", alts: ["ိ", "ီ", "ိူ"] },
        { code: "f", base: "်", shift: "ႆ", alts: ["်", "ႆ", "ႂ်"] },
        { code: "g", base: "ၢ", shift: "ႂ", alts: ["ၢ", "ႃ", "ႂ"] },
        { code: "h", base: "ႇ", shift: "ႈ", alts: ["ႇ", "ႈ", "ႉ", "ႊ"] },
        { code: "j", base: "ြ", shift: "ႉ", alts: ["ြ", "ႉ", "ႊ"] },
        { code: "k", base: "ု", shift: "ႊ", alts: ["ု", "ူ", "ႊ"] },
        { code: "l", base: "ူ", shift: "ံ", alts: ["ူ", "ံ", "ို"] },
        { code: ";", base: "ႃ", shift: "း", alts: ["ႃ", "ၢ", "း"] },
      ],
      [
        { code: "z", base: "ၽ", shift: "ၾ", alts: ["ၾ", "ၿ"] },
        { code: "x", base: "ထ", shift: "ၻ", alts: ["ၻ", "တ"] },
        { code: "c", base: "ၶ", shift: "ၷ", alts: ["ၷ", "ၵ"] },
        { code: "v", base: "လ", shift: "ႁ", alts: ["ႁ", "ရ"] },
        { code: "b", base: "ၾ", shift: "ယ", alts: ["ယ", "ၿ"] },
        { code: "n", base: "ႁ", shift: "ၺ", alts: ["ၺ", "ၼ"] },
        { code: "m", base: "ႃ", shift: "ၢ", alts: ["ၢ", "ႃ"] },
        { code: ",", base: "၊", shift: "«", alts: ["«", "“"] },
        { code: ".", base: "။", shift: "»", alts: ["»", "”", "…"] },
      ],
    ],
  },
  {
    id: "sgaw-karen",
    shortTag: "ကညီ",
    name: "Sgaw Karen",
    nativeLabel: "စှီၤကညီ",
    scriptBadge: "ksw-Unicode",
    credit: "SIL Sgaw Karen Unicode",
    rows: [
      [
        { code: "1", base: "၁", shift: "!", alts: ["1", "!"] },
        { code: "2", base: "၂", shift: "ၡ", alts: ["2", "ၡ"] },
        { code: "3", base: "၃", shift: "ၢ", alts: ["3", "ၢ"] },
        { code: "4", base: "၄", shift: "ၣ", alts: ["4", "ၣ"] },
        { code: "5", base: "၅", shift: "ၤ", alts: ["5", "ၤ"] },
        { code: "6", base: "၆", shift: "ၥ", alts: ["6", "ၥ"] },
        { code: "7", base: "၇", shift: "ၦ", alts: ["7", "ၦ"] },
        { code: "8", base: "၈", shift: "ဧ", alts: ["8", "ဧ"] },
        { code: "9", base: "၉", shift: "(", alts: ["9", "("] },
        { code: "0", base: "၀", shift: ")", alts: ["0", ")"] },
      ],
      [
        { code: "q", base: "ဆ", shift: "ၡ", alts: ["ၡ", "စ"] },
        { code: "w", base: "တ", shift: "ဝ", alts: ["ဝ", "ထ", "ဒ"] },
        { code: "e", base: "န", shift: "ဧ", alts: ["ဧ", "ည"] },
        { code: "r", base: "မ", shift: "ရ", alts: ["ရ", "မုၢ်"] },
        { code: "t", base: "အ", shift: "ၥ", alts: ["ၥ", "ၦ"] },
        { code: "y", base: "ပ", shift: "ၦ", alts: ["ၦ", "ဖ", "ဘ"] },
        { code: "u", base: "က", shift: "ဂ", alts: ["ခ", "ဂ", "ဃ"] },
        { code: "i", base: "င", shift: "ဃ", alts: ["ဃ", "ည"] },
        { code: "o", base: "သ", shift: "ဟ", alts: ["ဟ", "ၡ"] },
        { code: "p", base: "စ", shift: "ည", alts: ["ဆ", "ည"] },
      ],
      [
        { code: "a", base: "ေ", shift: "ဲ", alts: ["ေ", "ဲ", "ၢ", "ၣ"] },
        { code: "s", base: "ျ", shift: "ှ", alts: ["ျ", "ြ", "ွ", "ှ"] },
        { code: "d", base: "ိ", shift: "ီ", alts: ["ိ", "ီ", "ံ"] },
        { code: "f", base: "ၢ", shift: "ၣ", alts: ["ၢ", "ၣ", "ၤ", "်"] },
        { code: "g", base: "ၤ", shift: "ွ", alts: ["ၤ", "ွ", "ါ"] },
        { code: "h", base: "့", shift: "ံ", alts: ["့", "ံ", "း"] },
        { code: "j", base: "ြ", shift: "်", alts: ["ြ", "်", "ၣ"] },
        { code: "k", base: "ု", shift: "ဒ", alts: ["ု", "ူ", "ဒ"] },
        { code: "l", base: "ူ", shift: "ဘ", alts: ["ူ", "ဘ"] },
        { code: ";", base: "း", shift: "ါ", alts: ["း", "ါ", "ာ"] },
      ],
      [
        { code: "z", base: "ဖ", shift: "ၡ", alts: ["ၡ", "ပ"] },
        { code: "x", base: "ထ", shift: "ဒ", alts: ["ဒ", "တ"] },
        { code: "c", base: "ခ", shift: "ဂ", alts: ["ဂ", "ဃ"] },
        { code: "v", base: "လ", shift: "ရ", alts: ["ရ", "ဝ"] },
        { code: "b", base: "ဘ", shift: "ယ", alts: ["ယ", "ပ"] },
        { code: "n", base: "ည", shift: "ဟ", alts: ["ဟ", "န"] },
        { code: "m", base: "ာ", shift: "ဧ", alts: ["ါ", "ဧ"] },
        { code: ",", base: "၊", shift: "«", alts: ["«", "“"] },
        { code: ".", base: "။", shift: "»", alts: ["»", "”", "…"] },
      ],
    ],
  },
  {
    id: "geba-karen",
    shortTag: "ဂေဘား",
    name: "Geba Karen",
    nativeLabel: "ဂေဘားကရင်",
    scriptBadge: "kvq-Unicode",
    credit: "Geba Karen Unicode",
    rows: [
      [
        { code: "1", base: "၁", shift: "!", alts: ["1", "!"] },
        { code: "2", base: "၂", shift: "@", alts: ["2"] },
        { code: "3", base: "၃", shift: "ၦ", alts: ["3", "ၦ"] },
        { code: "4", base: "၄", shift: "ၧ", alts: ["4", "ၧ"] },
        { code: "5", base: "၅", shift: "ၨ", alts: ["5", "ၨ"] },
        { code: "6", base: "၆", shift: "ၩ", alts: ["6", "ၩ"] },
        { code: "7", base: "၇", shift: "ၪ", alts: ["7", "ၪ"] },
        { code: "8", base: "၈", shift: "ၫ", alts: ["8", "ၫ"] },
        { code: "9", base: "၉", shift: "(", alts: ["9", "("] },
        { code: "0", base: "၀", shift: ")", alts: ["0", ")"] },
      ],
      [
        { code: "q", base: "ဆ", shift: "ၡ" },
        { code: "w", base: "တ", shift: "ဝ" },
        { code: "e", base: "န", shift: "ၬ" },
        { code: "r", base: "မ", shift: "ရ" },
        { code: "t", base: "အ", shift: "ၭ" },
        { code: "y", base: "ပ", shift: "ၦ" },
        { code: "u", base: "က", shift: "ဂ" },
        { code: "i", base: "င", shift: "ဃ" },
        { code: "o", base: "သ", shift: "ဟ" },
        { code: "p", base: "စ", shift: "ည" },
      ],
      [
        { code: "a", base: "ေ", shift: "ဲ", alts: ["ေ", "ဲ", "ၢ", "ၣ"] },
        { code: "s", base: "ျ", shift: "ှ", alts: ["ျ", "ြ", "ွ", "ှ"] },
        { code: "d", base: "ိ", shift: "ီ", alts: ["ိ", "ီ", "ံ"] },
        { code: "f", base: "ၢ", shift: "ၣ", alts: ["ၢ", "ၣ", "ၤ"] },
        { code: "g", base: "ၤ", shift: "ွ", alts: ["ၤ", "ွ"] },
        { code: "h", base: "့", shift: "ံ", alts: ["့", "ံ", "း"] },
        { code: "j", base: "ြ", shift: "်", alts: ["ြ", "်"] },
        { code: "k", base: "ု", shift: "ဒ" },
        { code: "l", base: "ူ", shift: "ဘ" },
        { code: ";", base: "း", shift: "ါ" },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဇ" },
        { code: "x", base: "ထ", shift: "ဒ" },
        { code: "c", base: "ခ", shift: "ဂ" },
        { code: "v", base: "လ", shift: "ရ" },
        { code: "b", base: "ဘ", shift: "ယ" },
        { code: "n", base: "ည", shift: "ဟ" },
        { code: "m", base: "ာ", shift: "ဧ" },
        { code: ",", base: "၊", shift: "«" },
        { code: ".", base: "။", shift: "»" },
      ],
    ],
  },
  {
    id: "mon",
    shortTag: "မန်",
    name: "Mon",
    nativeLabel: "ဘာသာမန်",
    scriptBadge: "mnw-Unicode",
    credit: "SIL Mon Unicode",
    rows: [
      [
        { code: "1", base: "၁", shift: "ဍ", alts: ["1", "ဍ", "ဎ"] },
        { code: "2", base: "၂", shift: "ဎ", alts: ["2", "ဎ"] },
        { code: "3", base: "၃", shift: "ဋ", alts: ["3", "ဋ", "ဌ"] },
        { code: "4", base: "၄", shift: "ၚ", alts: ["4", "ၚ", "ကျပ်"] },
        { code: "5", base: "၅", shift: "ၛ", alts: ["5", "ၛ"] },
        { code: "6", base: "၆", shift: "ၜ", alts: ["6", "ၜ", "ၝ"] },
        { code: "7", base: "၇", shift: "ၝ", alts: ["7", "ၝ"] },
        { code: "8", base: "၈", shift: "ဂ", alts: ["8", "ဂ", "ဃ"] },
        { code: "9", base: "၉", shift: "(", alts: ["9", "("] },
        { code: "0", base: "၀", shift: ")", alts: ["0", ")"] },
      ],
      [
        { code: "q", base: "ဆ", shift: "ၛ", alts: ["ၛ", "ဇ", "စ"] },
        { code: "w", base: "တ", shift: "ဝ", alts: ["ဝ", "ထ", "ဒ", "ဓ"] },
        { code: "e", base: "န", shift: "ၞ", alts: ["ၞ", "ဏ", "ည"] },
        { code: "r", base: "မ", shift: "ၟ", alts: ["ၟ", "မန်"] },
        { code: "t", base: "အ", shift: "ၜ", alts: ["ၜ", "ၝ", "ဣ", "ဤ"] },
        { code: "y", base: "ပ", shift: "ၝ", alts: ["ၝ", "ဖ", "ဗ", "ဘ"] },
        { code: "u", base: "က", shift: "ဂ", alts: ["ခ", "ဂ", "ဃ"] },
        { code: "i", base: "ၚ", shift: "င", alts: ["င", "ၚ"] },
        { code: "o", base: "သ", shift: "ဟ", alts: ["ဟ", "ဿ"] },
        { code: "p", base: "စ", shift: "ဏ", alts: ["ဆ", "ဇ", "ဏ"] },
      ],
      [
        { code: "a", base: "ေ", shift: "ဲ", alts: ["ေ", "ဲ", "ော", "ေါ"] },
        { code: "s", base: "ျ", shift: "ၠ", alts: ["ျ", "ြ", "ွ", "ှ", "ၞ", "ၟ", "ၠ"] },
        { code: "d", base: "ိ", shift: "ီ", alts: ["ိ", "ီ", "ဳ", "ဵ"] },
        { code: "f", base: "်", shift: "္", alts: ["်", "္", "်ှ"] },
        { code: "g", base: "ါ", shift: "ွ", alts: ["ါ", "ာ", "ွ"] },
        { code: "h", base: "ဳ", shift: "ံ", alts: ["ဳ", "ံ", "့"] },
        { code: "j", base: "ြ", shift: "ဵ", alts: ["ြ", "ဵ", "ဲ"] },
        { code: "k", base: "ု", shift: "ဒ", alts: ["ု", "ူ", "ဒ", "ဓ"] },
        { code: "l", base: "ူ", shift: "ဓ", alts: ["ူ", "ဓ"] },
        { code: ";", base: "း", shift: "ဗ", alts: ["း", "ဗ"] },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဇ" },
        { code: "x", base: "ထ", shift: "ဌ" },
        { code: "c", base: "ခ", shift: "ဃ" },
        { code: "v", base: "လ", shift: "ဠ", alts: ["ဠ", "ၠ"] },
        { code: "b", base: "ဗ", shift: "ယ", alts: ["ဘ", "ယ"] },
        { code: "n", base: "ည", shift: "ဉ", alts: ["ဉ", "ၞ"] },
        { code: "m", base: "ာ", shift: "ဦ", alts: ["ါ", "ဦ"] },
        { code: ",", base: "၊", shift: "«", alts: ["«", "“"] },
        { code: ".", base: "။", shift: "»", alts: ["»", "”", "…"] },
      ],
    ],
  },
];

// Dedicated Numbers, Math Symbols & Burmese Literary Punctuation Pages (၁၂၃ / #+=)
const SYMBOL_ROWS_PAGE_1: string[][] = [
  ["၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉", "၀"],
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["@", "#", "+", "−", "=", "%", "ကျပ်", "$", "!", "?"],
  ["၊", "။", "၌", "၍", "၎င်း", "၏", "«", "»", "“", "”"],
];

const SYMBOL_ROWS_PAGE_2: string[][] = [
  ["≠", "≤", "≥", "≈", "±", "√", "∞", "π", "×", "÷"],
  ["²", "³", "½", "¼", "¾", "—", "–", "…", "•", "☸"],
  ["(", ")", "[", "]", "{", "}", "<", ">", "/", "\\"],
  ["&", "*", "_", "~", "^", "|", ":", ";", "'", "\""],
];

// Physical keyCode -> KeySpec.code mapping (hardware-position independent of OS layout!)
const PHYSICAL_CODE_TO_KEY: Record<string, string> = {
  Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4", Digit5: "5",
  Digit6: "6", Digit7: "7", Digit8: "8", Digit9: "9", Digit0: "0",
  KeyQ: "q", KeyW: "w", KeyE: "e", KeyR: "r", KeyT: "t",
  KeyY: "y", KeyU: "u", KeyI: "i", KeyO: "o", KeyP: "p", BracketLeft: "[",
  KeyA: "a", KeyS: "s", KeyD: "d", KeyF: "f", KeyG: "g",
  KeyH: "h", KeyJ: "j", KeyK: "k", KeyL: "l", Semicolon: ";",
  KeyZ: "z", KeyX: "x", KeyC: "c", KeyV: "v", KeyB: "b",
  KeyN: "n", KeyM: "m", Comma: ",", Period: ".",
};

// Extra hardware keys across Laptop & Desktop standards (ANSI, ISO, JIS, Full-Size Numpad)
// that sit outside the compact 36-key mobile grid.
const PHYSICAL_EXTRA_PUNCT: Record<string, { base: string; shift: string; label: string }> = {
  Backquote: { base: "`", shift: "~", label: "`" },
  Minus: { base: "-", shift: "_", label: "-" },
  Equal: { base: "=", shift: "+", label: "=" },
  BracketRight: { base: "]", shift: "}", label: "]" },
  Backslash: { base: "\\", shift: "|", label: "\\" },
  IntlBackslash: { base: "\\", shift: "|", label: "ISO \\" }, // UK / EU / Nordic ISO key beside Left Shift
  IntlYen: { base: "¥", shift: "|", label: "JIS ¥" },       // Japanese JIS yen key beside Backspace
  IntlRo: { base: "\\", shift: "_", label: "JIS ろ" },      // Japanese JIS ro key beside Right Shift
  Quote: { base: "'", shift: "\"", label: "'" },
  Slash: { base: "/", shift: "?", label: "/" },
};

const PHYSICAL_NUMPAD_KEYS: Record<string, { digit?: string; sym?: string; label: string }> = {
  Numpad0: { digit: "0", label: "Num0" },
  Numpad1: { digit: "1", label: "Num1" },
  Numpad2: { digit: "2", label: "Num2" },
  Numpad3: { digit: "3", label: "Num3" },
  Numpad4: { digit: "4", label: "Num4" },
  Numpad5: { digit: "5", label: "Num5" },
  Numpad6: { digit: "6", label: "Num6" },
  Numpad7: { digit: "7", label: "Num7" },
  Numpad8: { digit: "8", label: "Num8" },
  Numpad9: { digit: "9", label: "Num9" },
  NumpadDecimal: { sym: ".", label: "Num." },
  NumpadAdd: { sym: "+", label: "Num+" },
  NumpadSubtract: { sym: "-", label: "Num-" },
  NumpadMultiply: { sym: "*", label: "Num*" },
  NumpadDivide: { sym: "/", label: "Num/" },
};

interface MultilingualKeyboardDockProps {
  open: boolean;
  companionVisible?: boolean;
  onOpenFull?: () => void;
  onInsertChar: (ch: string) => void;
  onClose: () => void;
}

export function MultilingualKeyboardDock({
  open,
  companionVisible = false,
  onOpenFull,
  onInsertChar,
  onClose,
}: MultilingualKeyboardDockProps) {
  const isCompactCompanion = !open && Boolean(companionVisible);
  const isActive = open || isCompactCompanion;
  const [prefs, setPrefs] = useState<KeyboardPrefs>(loadPrefs);
  const [layoutId, setLayoutId] = useState<EthnicKeyboardId>("myanmar3");
  const [shifted, setShifted] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [symbolLayer, setSymbolLayer] = useState<SymbolLayerMode>("letters");
  const [minimized, setMinimized] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("languages");
  const [pressedCode, setPressedCode] = useState<string | null>(null);

  // Composition & Prediction state (backed by synchronous refs so rapid typing never reads stale React closures)
  const [compState, setCompState] = useState<CompositionState>({ preBase: "" });
  const compStateRef = useRef<CompositionState>({ preBase: "" });
  const [currentWord, setCurrentWord] = useState<string>("");
  const currentWordRef = useRef<string>("");
  const [prevWord, setPrevWord] = useState<string>("");
  const recentTrailRef = useRef<string>("");
  const [recentTrailText, setRecentTrailText] = useState<string>("");
  const [hwLastHint, setHwLastHint] = useState<string | null>(null);
  const hwHintTimerRef = useRef<number | null>(null);
  const [osImeDetected, setOsImeDetected] = useState(false);
  const [predictions, setPredictions] = useState<PredictionCandidate[]>([]);
  const predictionsRef = useRef<PredictionCandidate[]>([]);
  const predictionsWordRef = useRef<string>("");
  const predictionsLayoutRef = useRef<EthnicKeyboardId>("myanmar3");
  const pendingReqMetaRef = useRef<Record<number, { word: string; lang: EthnicKeyboardId }>>({});
  const [loadedModels, setLoadedModels] = useState<Partial<Record<EthnicKeyboardId, ModelMetaInfo>>>({});

  const updateCompState = useCallback((next: CompositionState) => {
    compStateRef.current = next;
    setCompState(next);
  }, []);

  const updateCurrentWord = useCallback((next: string) => {
    currentWordRef.current = next;
    setCurrentWord(next);
  }, []);

  const updateRecentTrail = useCallback((next: string) => {
    recentTrailRef.current = next;
    setRecentTrailText(next);
  }, []);

  // Neko Phonetic IME (Myanglish -> Myanmar Unicode) composing state + personal adaptive learning
  const myanglishEngine = useMemo(() => getSharedMyanglishEngine(), []);
  const [phoneticRaw, setPhoneticRaw] = useState<string>("");
  const phoneticRawRef = useRef<string>("");
  const phoneticEditorLenRef = useRef<number>(0);
  const phoneticExpectedEditorRef = useRef<string>("");
  const [phoneticLastCommit, setPhoneticLastCommit] = useState<{
    raw: string;
    committed: string;
    candidates: MyanglishCandidate[];
  } | null>(null);
  const phoneticLastCommitRef = useRef<{
    raw: string;
    committed: string;
    candidates: MyanglishCandidate[];
  } | null>(null);
  const [phoneticCustomWord, setPhoneticCustomWord] = useState("");
  const [phoneticCustomAlias, setPhoneticCustomAlias] = useState("");
  const [candNavIdx, setCandNavIdx] = useState<number>(-1);
  const candNavIdxRef = useRef<number>(-1);

  const updateCandNavIdx = useCallback((next: number) => {
    candNavIdxRef.current = next;
    setCandNavIdx(next);
  }, []);

  useEffect(() => {
    predictionsRef.current = predictions;
    updateCandNavIdx(-1);
  }, [predictions, updateCandNavIdx]);

  const updatePhoneticRaw = useCallback(
    (next: string, editorLenOrPreview?: number | string) => {
      phoneticRawRef.current = next;
      setPhoneticRaw(next);
      candNavIdxRef.current = -1;
      setCandNavIdx(-1);
      if (typeof editorLenOrPreview === "string") {
        phoneticExpectedEditorRef.current = editorLenOrPreview;
        phoneticEditorLenRef.current = editorLenOrPreview.length;
      } else if (typeof editorLenOrPreview === "number") {
        phoneticEditorLenRef.current = editorLenOrPreview;
        if (editorLenOrPreview === 0) phoneticExpectedEditorRef.current = "";
      }
    },
    []
  );

  /**
   * Keeps the Phonetic composing buffer 100% locked in sync with the actual text
   * right before the caret in TipTap / CodeMirror / Input.
   * Eliminates drift & duplication (like `naynay` -> delete -> `naynaynay`) after
   * Option+Backspace, Cmd+A+Delete, Undo, selection delete, or rapid repeat backspaces.
   */
  const reconcilePhoneticWithEditor = useCallback(
    (liveBefore: string): string => {
      const curRaw = phoneticRawRef.current;
      if (!curRaw) {
        if (phoneticEditorLenRef.current !== 0 || phoneticExpectedEditorRef.current) {
          phoneticEditorLenRef.current = 0;
          phoneticExpectedEditorRef.current = "";
        }
        return "";
      }
      const expected = phoneticExpectedEditorRef.current;
      if (expected && liveBefore.endsWith(expected)) {
        if (phoneticEditorLenRef.current !== expected.length) {
          phoneticEditorLenRef.current = expected.length;
        }
        return curRaw;
      }
      // Editor was externally shortened/edited (selection delete, Option/Cmd+Backspace, Undo, caret move).
      if (prefs.myanglishMode !== "live") {
        const tailAscii = liveBefore.match(/([A-Za-z'’\-]+(?: [A-Za-z'’\-]+)*)$/)?.[1] || "";
        if (tailAscii && curRaw.startsWith(tailAscii)) {
          updatePhoneticRaw(tailAscii, tailAscii);
          return tailAscii;
        }
      }
      updatePhoneticRaw("", "");
      return "";
    },
    [prefs.myanglishMode, updatePhoneticRaw]
  );

  const updatePhoneticLastCommit = useCallback(
    (next: { raw: string; committed: string; candidates: MyanglishCandidate[] } | null) => {
      phoneticLastCommitRef.current = next;
      setPhoneticLastCommit(next);
    },
    []
  );

  // Hydrate persisted adaptive Myanglish learning & install global audio unlock listeners once on mount
  useEffect(() => {
    installGlobalAudioUnlock();
    try {
      const saved = localStorage.getItem(MYANGLISH_LEARN_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) myanglishEngine.importLearning(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [myanglishEngine]);

  // Long-press character & language popup state (press-and-hold, slide-to-select, desktop right-click, 1..9 quick pick)
  const [longPressPopup, setLongPressPopup] = useState<{
    kind?: "chars" | "langs";
    code: string;
    chars: string[];
    langItems?: Array<{ id: EthnicKeyboardId; label: string; badge: string }>;
    x: number;
    y: number;
  } | null>(null);
  const [longPressActiveIdx, setLongPressActiveIdx] = useState<number>(-1);
  const [holdingKeyCode, setHoldingKeyCode] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressActiveIdxRef = useRef<number>(-1);
  const spaceHoldTimerRef = useRef<number | null>(null);
  const spaceHoldTriggeredRef = useRef(false);

  // Floating window drag position + reactive Laptop / Desktop / Mobile viewport tracking
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }));
  const [floatPos, setFloatPos] = useState<{ x: number; y: number }>(() => {
    const w = typeof window !== "undefined" ? window.innerWidth : 1200;
    const h = typeof window !== "undefined" ? window.innerHeight : 800;
    return { x: Math.max(8, Math.round((w - Math.min(560, w - 16)) / 2)), y: Math.max(64, h - 360) };
  });

  useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewportSize({ w, h });
      setFloatPos((prev) => {
        const maxX = Math.max(8, w - Math.min(560, w - 16) - 8);
        const maxY = Math.max(44, h - 140);
        const nx = Math.max(8, Math.min(maxX, prev.x));
        const ny = Math.max(44, Math.min(maxY, prev.y));
        return nx === prev.x && ny === prev.y ? prev : { x: nx, y: ny };
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Reset active phonetic buffer & arrow candidate selection cleanly when layout changes
  useEffect(() => {
    updateCandNavIdx(-1);
    if (layoutId !== "myanglish" && phoneticRawRef.current) {
      updatePhoneticRaw("", "");
      updatePhoneticLastCommit(null);
    }
  }, [layoutId, updateCandNavIdx, updatePhoneticLastCommit, updatePhoneticRaw]);

  // Personal Dictionary records (IndexedDB) + Custom Layout Editor state
  const [personalEntries, setPersonalEntries] = useState<PersonalDictRecord[]>([]);
  const [newDictWord, setNewDictWord] = useState("");
  const [editingKeyCode, setEditingKeyCode] = useState<string | null>(null);
  const [editBaseVal, setEditBaseVal] = useState("");
  const [editShiftVal, setEditShiftVal] = useState("");
  const [editAltsVal, setEditAltsVal] = useState("");

  // Copy/Paste Clipboard Manager + Universal Myanmar/Pali/Unicode Studio + English Grammar + Myanmar Writing Assistant + Modular Domain Modes + Content Writer
  const [activeTray, setActiveTray] = useState<
    | "none"
    | "all-tools"
    | "modes"
    | "clipboard"
    | "vault"
    | "universal"
    | "english-grammar"
    | "myanmar-assistant"
    | "translate"
    | "ocr"
    | "calculator"
    | "fancy-vault"
    | "guide"
    | "emoji"
    | "seller"
    | "domain"
    | "content-writer"
  >("none");
  const [emojiSearchActive, setEmojiSearchActive] = useState(false);
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [editingClipText, setEditingClipText] = useState("");
  const [clipSelectMode, setClipSelectMode] = useState(false);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [clipFilterTab, setClipFilterTab] = useState<"all" | "pinned" | "images" | "extracted">("all");
  const [transInputText, setTransInputText] = useState("");
  const [transSourceLang, setTransSourceLang] = useState<"auto" | TranslateLangCode>("auto");
  const [transTargetLang, setTransTargetLang] = useState<TranslateLangCode>("en");
  const [transOutputText, setTransOutputText] = useState("");
  const [transStatus, setTransStatus] = useState<string>("");
  const [transBusy, setTransBusy] = useState(false);
  const [ocrLang, setOcrLang] = useState<"mya+eng" | "mya" | "eng">("mya+eng");
  const [ocrStatus, setOcrStatus] = useState("");
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrResultText, setOcrResultText] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const ocrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [calcExpr, setCalcExpr] = useState("");
  const [savedFancyClips, setSavedFancyClips] = useState<SavedFancyClip[]>(loadSavedFancyClips);
  const [fancyDraftText, setFancyDraftText] = useState("");
  const [ignoredGrammarRules, setIgnoredGrammarRules] = useState<string[]>([]);
  const [toolbarCustomizeOpen, setToolbarCustomizeOpen] = useState(false);
  const [newPersonalScKey, setNewPersonalScKey] = useState("");
  const [newPersonalScVal, setNewPersonalScVal] = useState("");
  const [activeDomainMode, setActiveDomainMode] = useState<Exclude<KeyboardModeId, "seller" | "content_writer">>("student");
  const [domainCatFilter, setDomainCatFilter] = useState<string>("all");
  const [flashcardIdx, setFlashcardIdx] = useState<number>(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState<boolean>(false);
  const [fancyFont, setFancyFont] = useState<FancyFontId>("normal");
  const [contentWriterDraft, setContentWriterDraft] = useState<string>("");
  const contentWriterInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [myAssistantRegister, setMyAssistantRegister] = useState<RegisterTarget>("literary");
  const [myAssistantHonorific, setMyAssistantHonorific] = useState<HonorificTarget>("neutral");
  const [personalBigrams, setPersonalBigrams] = useState<PersonalBigramRecord[]>(loadPersonalBigrams);
  const [dictSearchQuery, setDictSearchQuery] = useState<string>("");
  const [touchCalibration, setTouchCalibration] = useState<TouchCalibrationMap>(loadTouchCalibration);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile>(loadSellerProfile);
  const [sellerTab, setSellerTab] = useState<
    "replies" | "calc" | "shortcuts" | "form" | "vocab" | "shop"
  >("replies");
  const [sellerCategory, setSellerCategory] = useState<string>("all");
  const [sellerSearch, setSellerSearch] = useState<string>("");
  const [sellerFavOnly, setSellerFavOnly] = useState<boolean>(false);
  const [calcUnitPrice, setCalcUnitPrice] = useState<string>("15000");
  const [calcQty, setCalcQty] = useState<string>("2");
  const [calcDiscountPct, setCalcDiscountPct] = useState<string>("10");
  const [calcDeliveryFee, setCalcDeliveryFee] = useState<string>("2500");
  const [calcPaidAmount, setCalcPaidAmount] = useState<string>("0");
  const [calcItemName, setCalcItemName] = useState<string>("");
  const [customScKey, setCustomScKey] = useState<string>("");
  const [customScText, setCustomScText] = useState<string>("");
  const [promoProduct, setPromoProduct] = useState<string>("Cotton Oversized Tee");
  const [promoPrice, setPromoPrice] = useState<string>("18,500");
  const [promoFestival, setPromoFestival] = useState<string>(SELLER_PROMO_FESTIVALS[0]?.label || "Thingyan Promotion");
  const [guideTab, setGuideTab] = useState<"phonetic" | "overview">("phonetic");
  const [emojiSearchQuery, setEmojiSearchQuery] = useState("");
  const [emojiCategoryId, setEmojiCategoryId] = useState<string>("smileys");
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("nekofolio_kbd_recent_emojis_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return ["😊", "❤️", "🙏", "🌸", "🎀", "✨", "👍", "😭", "🔥", "🎉", "🐱", "☕"];
  });
  const [grammarTab, setGrammarTab] = useState<"assistant" | "patterns" | "irregular" | "connectors">("assistant");
  const [grammarRegister, setGrammarRegister] = useState<GrammarRegisterMode>("all");
  const [grammarCategory, setGrammarCategory] = useState<string>("all");
  const [grammarSearch, setGrammarSearch] = useState("");
  const [verbSearch, setVerbSearch] = useState("");
  const [verbCat, setVerbCat] = useState<"all" | "base_or_established" | "less_common" | "modals">("all");
  const [harperFindings, setHarperFindings] = useState<
    Array<GrammarCheckFinding & { allSuggestions?: string[]; ruleKey?: string }>
  >([]);
  const [showNotationGuide, setShowNotationGuide] = useState(false);
  const [sentenceContextText, setSentenceContextText] = useState<string>("");
  const [universalTab, setUniversalTab] = useState<UniversalTab>("pali");
  const [unicodeBlockIdx, setUnicodeBlockIdx] = useState(0);
  const [unicodeSearch, setUnicodeSearch] = useState("");
  const [romanPaliInput, setRomanPaliInput] = useState("");
  const [paliTargetScript, setPaliTargetScript] = useState(PALI_CONVERSION_TARGETS[0].code);
  const [symbolCatIdx, setSymbolCatIdx] = useState(0);
  const [clipboardItems, setClipboardItems] = useState<ClipboardClipRecord[]>([]);
  const [externalClipBanner, setExternalClipBanner] = useState<string | null>(null);
  const lastSeenClipTextRef = useRef<string>("");

  // Local Autofill Vault (Name, Email, Address + AES-256-GCM Encrypted Passwords — RAM-only passphrase!)
  const [vaultItems, setVaultItems] = useState<AutofillVaultRecord[]>([]);
  const [vaultFilter, setVaultFilter] = useState<"all" | AutofillCategory>("all");
  const [vaultNewCat, setVaultNewCat] = useState<AutofillCategory>("email");
  const [vaultNewLabel, setVaultNewLabel] = useState("");
  const [vaultNewValue, setVaultNewValue] = useState("");
  const [vaultPassphrase, setVaultPassphrase] = useState("");
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [revealedPassValues, setRevealedPassValues] = useState<Record<string, string>>({});
  const [focusedFieldHint, setFocusedFieldHint] = useState<AutofillCategory | null>(null);
  const [isSensitiveInput, setIsSensitiveInput] = useState(false);

  const persistMyanglishLearning = useCallback(() => {
    if (isSensitiveInput || prefs.incognito) return;
    try {
      localStorage.setItem(MYANGLISH_LEARN_STORAGE_KEY, JSON.stringify(myanglishEngine.exportLearning()));
    } catch {
      // ignore
    }
  }, [isSensitiveInput, myanglishEngine, prefs.incognito]);

  // Fast accelerating Delete (Backspace) repeat refs
  const deleteHoldTimeoutRef = useRef<number | null>(null);
  const deleteRepeatIntervalRef = useRef<number | null>(null);
  const deleteTickCountRef = useRef(0);
  const triggerSmartBackspaceRef = useRef<(burstCount?: number) => void>(() => undefined);

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const externalDocInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  // Persist prefs to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  const updatePref = useCallback(<K extends keyof KeyboardPrefs>(key: K, value: KeyboardPrefs[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Visible languages (respecting user's Hide/Show choices; always at least 1 visible)
  const visibleKeyboards = useMemo(() => {
    const visible = MULTILINGUAL_KEYBOARDS.filter((k) => !prefs.hiddenLangs.includes(k.id));
    return visible.length > 0 ? visible : [MULTILINGUAL_KEYBOARDS[0]];
  }, [prefs.hiddenLangs]);

  // If currently selected layout got hidden, jump cleanly to first visible layout
  useEffect(() => {
    if (!visibleKeyboards.some((k) => k.id === layoutId)) {
      setLayoutId(visibleKeyboards[0].id);
    }
  }, [visibleKeyboards, layoutId]);

  const baseLayout =
    visibleKeyboards.find((k) => k.id === layoutId) || visibleKeyboards[0];

  // Apply user's Custom Layout Key Overrides on top of active layout!
  const activeLayout: KeyboardLayoutDef = useMemo(() => {
    const overrides = prefs.customOverrides[baseLayout.id];
    if (!overrides || Object.keys(overrides).length === 0) return baseLayout;
    return {
      ...baseLayout,
      rows: baseLayout.rows.map((row) =>
        row.map((k) => {
          const ov = overrides[k.code];
          if (!ov) return k;
          return {
            ...k,
            base: ov.base !== undefined ? ov.base : k.base,
            shift: ov.shift !== undefined ? ov.shift : k.shift,
            alts: ov.alts !== undefined ? ov.alts : k.alts,
          };
        })
      ),
    };
  }, [baseLayout, prefs.customOverrides]);

  const cycleLanguage = useCallback(() => {
    playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
    updateCompState({ preBase: "" });
    updatePhoneticRaw("", 0);
    updatePhoneticLastCommit(null);
    updateCurrentWord("");
    updateRecentTrail("");
    setPrevWord("");
    setSymbolLayer("letters");
    setLayoutId((cur) => {
      const idx = visibleKeyboards.findIndex((k) => k.id === cur);
      return visibleKeyboards[(idx + 1) % visibleKeyboards.length].id;
    });
  }, [visibleKeyboards, prefs.soundProfile, prefs.soundVolume, updateCompState, updateCurrentWord, updateRecentTrail]);

  // --- Boot Off-Main-Thread Prediction Web Worker + Hydrate Local IndexedDB Dictionary ---
  const syncPersonalDictToWorker = useCallback(
    (records: PersonalDictRecord[], bigrams: PersonalBigramRecord[] = personalBigrams) => {
      workerRef.current?.postMessage({
        type: "load-personal",
        entries: records.map((r) => ({ lang: r.lang, word: r.word, freq: r.freq })),
        bigrams: bigrams.map((b) => ({ lang: b.lang, prev: b.prev, word: b.word, freq: b.freq })),
      });
    },
    [personalBigrams]
  );

  const reloadPersonalDict = useCallback(async () => {
    try {
      const all = await studioDb.personalDictionary.orderBy("freq").reverse().toArray();
      setPersonalEntries(all);
      syncPersonalDictToWorker(all);
    } catch {
      // ignore if IndexedDB unavailable
    }
  }, [syncPersonalDictToWorker]);

  useEffect(() => {
    if (!isActive) return;
    try {
      const w = new Worker(
        new URL("../workers/keyboardPrediction.worker.ts", import.meta.url),
        { type: "module" }
      );
      w.onmessage = (
        ev: MessageEvent<
          | { type: "predictions"; reqId: number; candidates: PredictionCandidate[] }
          | { type: "model-loaded"; meta: ModelMetaInfo }
        >
      ) => {
        if (ev.data?.type === "predictions" && ev.data.reqId === reqIdRef.current) {
          const meta = pendingReqMetaRef.current[ev.data.reqId];
          if (meta) {
            predictionsWordRef.current = meta.word;
            predictionsLayoutRef.current = meta.lang;
          }
          setPredictions(ev.data.candidates || []);
        } else if (ev.data?.type === "model-loaded" && ev.data.meta) {
          const meta = ev.data.meta;
          setLoadedModels((prev) => ({ ...prev, [meta.lang]: meta }));
          // Refresh predictions immediately once the real corpus lexical model finishes loading!
          const reqId = ++reqIdRef.current;
          pendingReqMetaRef.current[reqId] = { word: "", lang: meta.lang as EthnicKeyboardId };
          w.postMessage({
            type: "predict",
            reqId,
            lang: meta.lang,
            prefix: "",
            prevWord: "",
          });
        }
      };
      workerRef.current = w;
      void reloadPersonalDict();
      return () => {
        w.terminate();
        workerRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, [isActive, reloadPersonalDict]);

  // Lazily load the REAL open-source Keyman / myWord / ShanNLP / KanyawTech lexical model for the active language!
  useEffect(() => {
    if (!isActive || !workerRef.current) return;
    const baseUrl =
      typeof window !== "undefined"
        ? new URL(import.meta.env.BASE_URL || "/", window.location.origin).href
        : "/";
    workerRef.current.postMessage({
      type: "load-model",
      lang: layoutId === "myanglish" ? "myanmar3" : layoutId,
      baseUrl,
    });
  }, [isActive, layoutId]);

  // Active enabled mode prediction boost words (combined cleanly from user's enabled Modular Modes)
  const activeModeBoostWords = useMemo(() => {
    const out: string[] = [];
    for (const meta of KEYBOARD_MODE_CATALOG) {
      if (prefs.enabledModes.includes(meta.id)) {
        for (const w of meta.predictionBoostWords) {
          if (!out.includes(w)) out.push(w);
        }
      }
    }
    return out;
  }, [prefs.enabledModes]);

  // Helper to resolve live sentence context before caret (used right below in Worker predict)
  const readContextWindowQuick = useCallback((wordPrefix: string): { prevPrevWord: string; prevWord: string } => {
    const inp = lastFocusedInputRef.current;
    let raw = "";
    if (inp && document.contains(inp) && document.activeElement === inp) {
      const pos = inp.selectionStart ?? inp.value.length;
      raw = inp.value.slice(Math.max(0, pos - 120), pos);
    } else {
      raw = recentTrailRef.current;
    }
    return extractContextWindow(raw, wordPrefix);
  }, []);

  // Request fresh Trie / Context N-gram / Spelling predictions from Web Worker on every word change!
  useEffect(() => {
    if (!isActive || !workerRef.current) return;
    const workerLang = layoutId === "myanglish" ? "myanmar3" : layoutId;
    const reqId = ++reqIdRef.current;
    pendingReqMetaRef.current[reqId] = { word: currentWord, lang: layoutId };
    // Prune older request metadata entries
    if (reqId > 24) delete pendingReqMetaRef.current[reqId - 24];
    const ctxWin = isSensitiveInput ? { prevPrevWord: "", prevWord: "" } : readContextWindowQuick(currentWord);
    const effPrev = ctxWin.prevWord || prevWord;
    const rawContextForWorker = isSensitiveInput
      ? ""
      : lastFocusedInputRef.current && document.contains(lastFocusedInputRef.current)
      ? (lastFocusedInputRef.current.value || "").slice(
          Math.max(0, (lastFocusedInputRef.current.selectionStart ?? lastFocusedInputRef.current.value.length) - 96),
          lastFocusedInputRef.current.selectionStart ?? lastFocusedInputRef.current.value.length
        )
      : recentTrailRef.current;
    workerRef.current.postMessage({
      type: "predict",
      reqId,
      lang: workerLang,
      prefix: currentWord,
      prevWord: isSensitiveInput ? "" : effPrev,
      prevPrevWord: isSensitiveInput ? "" : ctxWin.prevPrevWord,
      beforeCaretRaw: rawContextForWorker,
      myanmarMethod: prefs.myanmarMethod,
      activeDomainBias: prefs.enabledModes,
      modeBoostWords: isSensitiveInput ? [] : activeModeBoostWords,
      includePersonal: !prefs.incognito && !isSensitiveInput,
    });
  }, [
    isActive,
    layoutId,
    currentWord,
    prevWord,
    personalEntries.length,
    personalBigrams.length,
    prefs.incognito,
    prefs.myanmarMethod,
    prefs.enabledModes,
    isSensitiveInput,
    activeModeBoostWords,
    readContextWindowQuick,
  ]);

  // Opt-In Local Personal Word & Bigram Learning (strictly paused in Incognito & Password/Sensitive inputs!)
  const recordPersonalBigram = useCallback(
    (prevW: string, nextW: string, lang: EthnicKeyboardId) => {
      if (!prefs.learnPersonalWords || prefs.incognito || isSensitiveInput) return;
      const p = prevW.trim();
      const w = nextW.trim();
      if (p.length < 2 || w.length < 2 || p.length > 40 || w.length > 40) return;
      const id = `${lang}::${p}=>${w}`;
      setPersonalBigrams((cur) => {
        const idx = cur.findIndex((x) => x.id === id);
        let nextList: PersonalBigramRecord[];
        if (idx >= 0) {
          nextList = cur.map((x, i) => (i === idx ? { ...x, freq: x.freq + 1 } : x));
        } else {
          nextList = [{ id, lang, prev: p, word: w, freq: 1 }, ...cur].slice(0, 120);
        }
        try {
          localStorage.setItem(PERSONAL_BIGRAMS_STORAGE_KEY, JSON.stringify(nextList));
        } catch {
          // ignore
        }
        return nextList;
      });
    },
    [prefs.learnPersonalWords, prefs.incognito, isSensitiveInput]
  );

  const maybeLearnWordLocally = useCallback(
    async (word: string, lang: EthnicKeyboardId, precedingWord = "") => {
      if (!prefs.learnPersonalWords || prefs.incognito || isSensitiveInput) return;
      const clean = word.trim();
      if (clean.length < 2 || clean.length > 40) return;
      if (precedingWord) {
        recordPersonalBigram(precedingWord, clean, lang);
      }
      const id = `${lang}::${clean}`;
      try {
        const existing = await studioDb.personalDictionary.get(id);
        await studioDb.personalDictionary.put({
          id,
          lang,
          word: clean,
          freq: (existing?.freq || 0) + 1,
          custom: existing?.custom || false,
          updatedAt: Date.now(),
        });
        void reloadPersonalDict();
      } catch {
        // ignore
      }
    },
    [prefs.learnPersonalWords, prefs.incognito, isSensitiveInput, recordPersonalBigram, reloadPersonalDict]
  );

  // Track last focused text input + detect field hint AND sensitive password/payment fields!
  // Automatically pauses keyboard learning, prediction tracking & clipboard capture in sensitive inputs.
  useEffect(() => {
    if (!isActive) return;
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".nf-kbd-dock") && target.dataset.writerInput !== "1") return;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
        const inp = target as HTMLInputElement | HTMLTextAreaElement;
        const type = ((inp as HTMLInputElement).type || "text").toLowerCase();
        if (!["checkbox", "radio", "range", "file", "color", "button", "submit"].includes(type)) {
          lastFocusedInputRef.current = inp;
          if (target.dataset.writerInput !== "1") {
            externalDocInputRef.current = inp;
          }
          const auto = (inp.getAttribute("autocomplete") || "").toLowerCase();
          const sig = `${type} ${inp.name || ""} ${inp.id || ""} ${inp.placeholder || ""} ${auto}`.toLowerCase();
          const sensitive =
            type === "password" ||
            auto.includes("password") ||
            auto.includes("one-time-code") ||
            auto.startsWith("cc-") ||
            sig.includes("passphrase") ||
            sig.includes("secret") ||
            sig.includes("cvv");
          setIsSensitiveInput(sensitive);
          if (sensitive) {
            updateCurrentWord("");
            setPrevWord("");
          }
          if (type === "password" || sig.includes("pass")) setFocusedFieldHint("password");
          else if (type === "email" || sig.includes("email") || sig.includes("mail")) setFocusedFieldHint("email");
          else if (sig.includes("address") || sig.includes("street") || sig.includes("city") || sig.includes("လိပ်စာ")) setFocusedFieldHint("address");
          else if (sig.includes("name") || sig.includes("author") || sig.includes("အမည်")) setFocusedFieldHint("name");
          else setFocusedFieldHint(null);
        }
      } else if (target.closest(".ProseMirror")) {
        lastFocusedInputRef.current = null;
        setFocusedFieldHint(null);
        setIsSensitiveInput(false);
      }
    };
    const onOutsidePointer = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || t.closest(".nf-kbd-dock")) return;
      // Cursor likely moved to a different line/word -> clear stale composition buffer cleanly!
      updateCompState({ preBase: "" });
      updateCurrentWord("");
      updateRecentTrail("");
    };
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("pointerdown", onOutsidePointer, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("pointerdown", onOutsidePointer, true);
    };
  }, [isActive]);

  // --- Hydrate & Manage Local IndexedDB Clipboard History (with Auto-Delete TTL & OTP/Secret Protection) ---
  const reloadClipboard = useCallback(async () => {
    try {
      const all = await studioDb.clipboardClips.orderBy("createdAt").reverse().toArray();
      const ttlMs = getClipboardTtlMs(prefs.clipboardTtl);
      const now = Date.now();
      const expiredIds: string[] = [];
      const active = all.filter((c) => {
        if (!c.pinned && ttlMs > 0 && now - c.createdAt > ttlMs) {
          expiredIds.push(c.id);
          return false;
        }
        return true;
      });
      if (expiredIds.length > 0) {
        void Promise.all(expiredIds.map((id) => studioDb.clipboardClips.delete(id)));
      }
      active.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);
      setClipboardItems(active.slice(0, 24));
    } catch {
      // ignore
    }
  }, [prefs.clipboardTtl]);

  const recordClip = useCallback(
    async (text: string, source: "local" | "external") => {
      const clean = text.trim();
      if (!clean) return;
      if (prefs.incognito || isSensitiveInput) return;
      const secretReason = detectSensitiveClipboardSecret(clean);
      if (secretReason) {
        emitCuteToast("info", `🛡️ ${secretReason} blocked from Clipboard History`);
        return;
      }
      lastSeenClipTextRef.current = text;
      try {
        const existing = await studioDb.clipboardClips.toArray();
        const dup = existing.find((c) => c.text === text);
        if (dup) {
          await studioDb.clipboardClips.put({ ...dup, createdAt: Date.now(), source });
        } else {
          await studioDb.clipboardClips.put({
            id: `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            text: text.slice(0, 2000),
            pinned: false,
            source,
            createdAt: Date.now(),
          });
          // Trim unpinned clips beyond 25
          const unpinned = existing.filter((c) => !c.pinned).sort((a, b) => b.createdAt - a.createdAt);
          if (unpinned.length > 24) {
            await Promise.all(unpinned.slice(24).map((c) => studioDb.clipboardClips.delete(c.id)));
          }
        }
        void reloadClipboard();
      } catch {
        // ignore
      }
    },
    [isSensitiveInput, prefs.incognito, reloadClipboard]
  );

  // Periodically enforce Clipboard Auto-Delete TTL while keyboard is open
  useEffect(() => {
    if (!open || prefs.clipboardTtl === "never") return;
    const id = window.setInterval(() => void reloadClipboard(), 30000);
    return () => window.clearInterval(id);
  }, [open, prefs.clipboardTtl, reloadClipboard]);

  // Detect text copied from OTHER apps/tabs when user returns to NekoFolio or opens keyboard!
  const checkExternalClipboard = useCallback(
    async (explicitUserTap = false): Promise<string | null> => {
      try {
        if (!navigator.clipboard?.readText) return null;
        if (!explicitUserTap && navigator.permissions?.query) {
          try {
            const perm = await navigator.permissions.query({
              name: "clipboard-read" as PermissionName,
            });
            if (perm.state === "denied") return null;
          } catch {
            // Safari doesn't support clipboard-read in Permissions API; only prompt on explicit tap on Safari
            const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
            if (isSafari) return null;
          }
        }
        const txt = await navigator.clipboard.readText();
        if (txt && txt.trim()) {
          if (txt !== lastSeenClipTextRef.current) {
            lastSeenClipTextRef.current = txt;
            setExternalClipBanner(txt);
            void recordClip(txt, "external");
          }
          return txt;
        }
      } catch {
        // Browser blocked silent read (normal on Safari without tap) -> ignore silently
      }
      return null;
    },
    [recordClip]
  );

  // Hydrate Autofill Vault & scrub any legacy unencrypted plaintext password rows automatically!
  const reloadVault = useCallback(async () => {
    try {
      const all = await studioDb.autofillVault.orderBy("updatedAt").reverse().toArray();
      const legacyPlainPasswords = all.filter(
        (item) => item.category === "password" && !isEncryptedSecretString(item.value)
      );
      if (legacyPlainPasswords.length > 0) {
        await Promise.all(legacyPlainPasswords.map((p) => studioDb.autofillVault.delete(p.id)));
        const clean = all.filter((item) => !(item.category === "password" && !isEncryptedSecretString(item.value)));
        setVaultItems(clean);
        return;
      }
      setVaultItems(all);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void reloadClipboard();
    void reloadVault();
    // Privacy-first: ONLY probe external OS clipboard automatically if user explicitly opted in!
    if (prefs.allowExternalClipboard) {
      void checkExternalClipboard(false);
    }

    const onWindowFocus = () => {
      if (prefs.allowExternalClipboard) void checkExternalClipboard(false);
    };
    const onVisChange = () => {
      if (document.visibilityState === "visible" && prefs.allowExternalClipboard) {
        void checkExternalClipboard(false);
      }
    };
    const onDomCopyOrCut = () => {
      if (isSensitiveInput) return;
      window.setTimeout(() => {
        const sel = window.getSelection()?.toString() || "";
        if (sel.trim()) {
          setExternalClipBanner(sel);
          void recordClip(sel, "local");
        }
      }, 40);
    };
    const onDomPaste = (ev: ClipboardEvent) => {
      if (isSensitiveInput) return;
      const items = ev.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (it.type.startsWith("image/")) {
            const blob = it.getAsFile();
            if (blob) {
              const reader = new FileReader();
              reader.onload = () => {
                const dataUrl = typeof reader.result === "string" ? reader.result : "";
                if (!dataUrl || dataUrl.length > 2_000_000) return;
                void studioDb.clipboardClips
                  .put({
                    id: `img-${Date.now().toString(36)}`,
                    text: `[Image Screenshot · ${new Date().toTimeString().slice(0, 5)}]`,
                    pinned: false,
                    source: "external",
                    createdAt: Date.now(),
                    imageDataUrl: dataUrl,
                    mimeType: it.type,
                  })
                  .then(() => reloadClipboard())
                  .catch(() => undefined);
              };
              reader.readAsDataURL(blob);
            }
          }
        }
      }
      const txt = ev.clipboardData?.getData("text/plain") || "";
      if (txt.trim() && txt !== lastSeenClipTextRef.current) {
        void recordClip(txt, "external");
      }
    };

    window.addEventListener("focus", onWindowFocus);
    document.addEventListener("visibilitychange", onVisChange);
    document.addEventListener("copy", onDomCopyOrCut, true);
    document.addEventListener("cut", onDomCopyOrCut, true);
    document.addEventListener("paste", onDomPaste, true);
    return () => {
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", onVisChange);
      document.removeEventListener("copy", onDomCopyOrCut, true);
      document.removeEventListener("cut", onDomCopyOrCut, true);
      document.removeEventListener("paste", onDomPaste, true);
    };
  }, [open, prefs.allowExternalClipboard, isSensitiveInput, reloadClipboard, reloadVault, checkExternalClipboard, recordClip]);

  // Suppress Tablet / iPad Built-In OS Touch Keyboard (`inputMode="none"`) ONLY when full Neko Keyboard is expanded
  useEffect(() => {
    if (!open || minimized || !prefs.suppressOsKeyboard) {
      document.documentElement.removeAttribute("data-neko-kbd-open");
      return;
    }
    document.documentElement.setAttribute("data-neko-kbd-open", "on");
    const savedModes = new Map<HTMLElement, string | null>();
    const applySuppress = (el: HTMLElement) => {
      if (el.closest(".nf-kbd-dock")) return;
      if (!savedModes.has(el)) {
        savedModes.set(el, el.getAttribute("inputmode"));
      }
      el.setAttribute("inputmode", "none");
    };
    const targets = document.querySelectorAll<HTMLElement>(
      '.ProseMirror, [contenteditable="true"], .nf-grid-cell-input, .nf-grid-formula-input, .nf-frame-el-textarea, .nf-dd-editor'
    );
    targets.forEach(applySuppress);
    const onFocusSuppress = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || t.closest(".nf-kbd-dock")) return;
      if (t.isContentEditable || t.tagName === "TEXTAREA" || t.tagName === "INPUT") {
        applySuppress(t);
      }
    };
    document.addEventListener("focusin", onFocusSuppress, true);
    return () => {
      document.documentElement.removeAttribute("data-neko-kbd-open");
      document.removeEventListener("focusin", onFocusSuppress, true);
      savedModes.forEach((orig, el) => {
        if (orig === null) el.removeAttribute("inputmode");
        else el.setAttribute("inputmode", orig);
      });
    };
  }, [open, minimized, prefs.suppressOsKeyboard]);

  // Read REAL text immediately before the blinking cursor (Input/Textarea OR Tiptap ProseMirror OR CodeMirror!)
  // Eliminates stale context bugs across styled <span>/<strong> nodes so ALL typing orders ALWAYS work!
  const getActualTextBeforeCaret = useCallback((maxChars = 32): string => {
    const inp = lastFocusedInputRef.current;
    if (inp && document.contains(inp) && document.activeElement === inp) {
      const pos = inp.selectionStart ?? inp.value.length;
      return inp.value.slice(Math.max(0, pos - maxChars), pos);
    }
    try {
      const detail = { maxChars, text: "", active: false };
      window.dispatchEvent(new CustomEvent("inkwell:kbd-get-context", { detail }));
      if (detail.active) {
        return detail.text;
      }
    } catch {
      // ignore
    }
    try {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.anchorNode) {
        const anchorEl =
          sel.anchorNode.nodeType === Node.ELEMENT_NODE
            ? (sel.anchorNode as Element)
            : sel.anchorNode.parentElement;
        const block = anchorEl?.closest(
          ".ProseMirror p, .ProseMirror h1, .ProseMirror h2, .ProseMirror h3, .ProseMirror h4, .ProseMirror h5, .ProseMirror h6, .ProseMirror li, .ProseMirror blockquote, .ProseMirror td, .ProseMirror th, .ProseMirror pre, [contenteditable='true']"
        );
        if (block) {
          const r = document.createRange();
          r.setStart(block, 0);
          r.setEnd(sel.anchorNode, sel.anchorOffset);
          const lastLine = r.toString().split("\n").pop() || "";
          return lastLine.slice(-maxChars);
        }
        if (sel.anchorNode.nodeType === Node.TEXT_NODE && sel.anchorNode.textContent) {
          const off = Math.min(sel.anchorOffset, sel.anchorNode.textContent.length);
          return sel.anchorNode.textContent.slice(Math.max(0, off - maxChars), off);
        }
      }
    } catch {
      // fallback to tracked trail
    }
    return recentTrailRef.current.slice(-maxChars);
  }, []);

  const refreshEnglishSentenceContext = useCallback(() => {
    if (isSensitiveInput) {
      setSentenceContextText("");
      return;
    }
    const raw = getActualTextBeforeCaret(180);
    // Keep only the active trailing sentence/clause window so grammar checks stay crisp & fast
    const boundaryIdx = Math.max(
      raw.lastIndexOf(". "),
      raw.lastIndexOf("! "),
      raw.lastIndexOf("? "),
      raw.lastIndexOf("\n")
    );
    const activeSlice = boundaryIdx >= 0 ? raw.slice(boundaryIdx + 1).replace(/^\s+/, "") : raw;
    setSentenceContextText(activeSlice);
  }, [getActualTextBeforeCaret, isSensitiveInput]);

  // --- Low-Level Editor / Input Insert, Replace-Back & Smart Backspace ---
  const replaceInTarget = useCallback(
    (deleteCount: number, insertText: string) => {
      const inp = lastFocusedInputRef.current;
      if (inp && document.contains(inp) && document.activeElement === inp) {
        const start = inp.selectionStart ?? inp.value.length;
        const end = inp.selectionEnd ?? inp.value.length;
        const cutFrom = Math.max(0, start - deleteCount);
        const nextVal = inp.value.slice(0, cutFrom) + insertText + inp.value.slice(end);
        const proto =
          inp.tagName === "TEXTAREA"
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(inp, nextVal);
        else inp.value = nextVal;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        const nextPos = cutFrom + insertText.length;
        try {
          inp.setSelectionRange(nextPos, nextPos);
        } catch {
          // ignore
        }
        window.setTimeout(refreshEnglishSentenceContext, 0);
        return;
      }
      if (deleteCount > 0) {
        window.dispatchEvent(
          new CustomEvent("inkwell:kbd-replace-back", {
            detail: { deleteCount, insertText },
          })
        );
      } else if (insertText) {
        onInsertChar(insertText);
      }
      window.setTimeout(refreshEnglishSentenceContext, 0);
    },
    [onInsertChar, refreshEnglishSentenceContext]
  );

  // --- Shared English Grammar Engine Computeds + Harper WASM + UD_English-EWT + 1-Tap Fixes ---
  const showEnglishAssistant =
    (layoutId === "english" || layoutId === "roman-pali" || activeTray === "english-grammar") &&
    !isSensitiveInput;

  useEffect(() => {
    if (!showEnglishAssistant || !/[A-Za-z]{2,}/.test(sentenceContextText)) {
      setHarperFindings([]);
      return;
    }
    let cancelled = false;
    const textSnap = sentenceContextText;
    const timer = window.setTimeout(async () => {
      try {
        const linter = await getSharedHarperLinter();
        if (!linter || cancelled) return;
        const lints = await linter.lint(textSnap, { language: "plaintext" });
        if (cancelled) return;
        const next: Array<GrammarCheckFinding & { allSuggestions?: string[]; ruleKey?: string }> = [];
        for (const l of lints) {
          if (next.length >= 12) break;
          const pretty = l.lint_kind_pretty();
          const sev = classifyHarperKind(pretty);
          const sugs = l
            .suggestions()
            .slice(0, 3)
            .map((s) => (s.kind() === 1 ? "" : s.get_replacement_text()))
            .filter(Boolean);
          const rep = sugs[0];
          if (!rep || (sev === "style" && sugs.length === 0)) continue;
          const sp = l.span();
          if (sp.end <= sp.start) continue;
          const ruleKey = `${pretty}:${l.get_problem_text().toLowerCase()}`;
          next.push({
            id: `hp-kbd-${sp.start}-${sp.end}`,
            category: sev,
            categoryLabel: `Harper WASM · ${pretty || (sev === "spell" ? "Spelling" : "Grammar")}`,
            title: `${pretty || "Suggestion"}: “${rep}”`,
            message: l.message(),
            startOffset: sp.start,
            endOffset: sp.end,
            incorrectText: l.get_problem_text(),
            replacementText: rep,
            replaceFromEndLen: textSnap.length - sp.start,
            replaceFromEndInsert: rep + textSnap.slice(sp.end),
            allSuggestions: sugs,
            ruleKey,
          });
        }
        setHarperFindings(next);
      } catch {
        if (!cancelled) setHarperFindings([]);
      }
    }, 140);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sentenceContextText, showEnglishAssistant]);

  const localGrammarFindings: GrammarCheckFinding[] = useMemo(() => {
    if (!showEnglishAssistant || !sentenceContextText.trim()) return [];
    return checkEnglishTextGrammar(sentenceContextText);
  }, [sentenceContextText, showEnglishAssistant]);

  const grammarFindings: Array<GrammarCheckFinding & { allSuggestions?: string[]; ruleKey?: string }> = useMemo(() => {
    const base: Array<GrammarCheckFinding & { allSuggestions?: string[]; ruleKey?: string }> =
      localGrammarFindings.length === 0
        ? harperFindings
        : harperFindings.length === 0
        ? localGrammarFindings
        : (() => {
            const merged: Array<GrammarCheckFinding & { allSuggestions?: string[]; ruleKey?: string }> = [
              ...localGrammarFindings,
            ];
            for (const hp of harperFindings) {
              const overlaps = merged.some(
                (m) => hp.startOffset < m.endOffset && hp.endOffset > m.startOffset
              );
              if (!overlaps) merged.push(hp);
            }
            return merged.sort((a, b) => a.startOffset - b.startOffset);
          })();
    return ignoredGrammarRules.length === 0
      ? base
      : base.filter((f) => !ignoredGrammarRules.includes(f.ruleKey || f.id));
  }, [harperFindings, ignoredGrammarRules, localGrammarFindings]);

  const udClauseTokens = useMemo(() => {
    if (!showEnglishAssistant || !sentenceContextText.trim()) return [];
    return analyzeEnglishClauseUD(sentenceContextText);
  }, [sentenceContextText, showEnglishAssistant]);

  const filteredIrregularVerbs = useMemo(() => {
    const q = verbSearch.trim().toLowerCase();
    return IRREGULAR_VERB_LEXICON.verbs
      .filter((v) => {
        if (verbCat === "base_or_established" && v.category !== "base_or_established") return false;
        if (verbCat === "less_common" && v.category !== "less_common") return false;
        if (verbCat === "modals") return false;
        if (!q) return true;
        return (
          v.v1.toLowerCase().includes(q) ||
          v.v2.some((f) => f.toLowerCase().includes(q)) ||
          v.v3.some((f) => f.toLowerCase().includes(q)) ||
          v.v4.toLowerCase().includes(q) ||
          v.v5.toLowerCase().includes(q)
        );
      })
      .slice(0, q ? 120 : 80);
  }, [verbCat, verbSearch]);

  const topGrammarIssue = grammarFindings.length > 0 ? grammarFindings[grammarFindings.length - 1] : null;

  const contextualHint = useMemo(() => {
    if (!showEnglishAssistant) return null;
    return getContextualGrammarSuggestions(sentenceContextText, grammarRegister);
  }, [sentenceContextText, grammarRegister, showEnglishAssistant]);

  const filteredGrammarPatterns = useMemo(() => {
    const q = grammarSearch.trim().toLowerCase();
    return ENGLISH_GRAMMAR_DATASET.patterns
      .filter((p) => {
        if (grammarCategory !== "all" && p.category !== grammarCategory) return false;
        if (grammarCategory === "all" && grammarRegister !== "all") {
          const meta = GRAMMAR_CATEGORY_META[p.category];
          if (meta && meta.register !== "all" && meta.register !== grammarRegister) return false;
        }
        if (!q) return true;
        return (
          p.pattern.toLowerCase().includes(q) ||
          p.example.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [grammarCategory, grammarRegister, grammarSearch]);

  const updateSellerProfile = useCallback(
    (updater: (prev: SellerProfile) => SellerProfile) => {
      setSellerProfile((prev) => {
        const next = updater(prev);
        saveSellerProfile(next);
        return next;
      });
    },
    []
  );

  const toggleSellerFavorite = useCallback(
    (templateId: string) => {
      updateSellerProfile((prev) => {
        const has = prev.favorites.includes(templateId);
        return {
          ...prev,
          favorites: has
            ? prev.favorites.filter((id) => id !== templateId)
            : [templateId, ...prev.favorites],
        };
      });
    },
    [updateSellerProfile]
  );

  const insertSellerSnippet = useCallback(
    (rawText: string, appendSpace = false) => {
      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
      const rendered = expandDynamicVariables(
        adaptToneString(
          rawText
            .replace(/\{pay\}/g, sellerProfile.paymentAccounts || "KBZPay / WavePay")
            .replace(/\{price\}/g, sellerProfile.defaultPrice || "15000")
            .replace(/\{fee\}/g, String(sellerProfile.defaultDeliveryFee ?? 2500))
            .replace(/\{days\}/g, sellerProfile.defaultDays || "2-3")
            .replace(/\{deposit\}/g, "10000"),
          sellerProfile.tone
        ),
        sellerProfile.shopName || "Neko Shop"
      );
      if (phoneticRawRef.current) {
        updatePhoneticRaw("", "");
        updatePhoneticLastCommit(null);
      }
      updateCompState({ preBase: "" });
      replaceInTarget(0, appendSpace ? `${rendered} ` : rendered);
      updateRecentTrail(rendered.slice(-32));
      updateCurrentWord("");
    },
    [
      prefs.soundProfile,
      prefs.soundVolume,
      replaceInTarget,
      sellerProfile,
      updateCompState,
      updateCurrentWord,
      updatePhoneticLastCommit,
      updatePhoneticRaw,
      updateRecentTrail,
      activeTray,
      emojiSearchActive,
    ]
  );

  const sellerInvoice = useMemo(
    () =>
      calculateSellerInvoice({
        unitPrice: Number(calcUnitPrice) || 0,
        qty: Math.max(1, Number(calcQty) || 1),
        discountPct: Math.max(0, Math.min(100, Number(calcDiscountPct) || 0)),
        deliveryFee: Math.max(0, Number(calcDeliveryFee) || 0),
        paidAmount: Math.max(0, Number(calcPaidAmount) || 0),
        itemName: calcItemName,
        tone: sellerProfile.tone,
        shopName: sellerProfile.shopName,
        paymentAccounts: sellerProfile.paymentAccounts,
      }),
    [calcDeliveryFee, calcDiscountPct, calcItemName, calcPaidAmount, calcQty, calcUnitPrice, sellerProfile.paymentAccounts, sellerProfile.shopName, sellerProfile.tone]
  );

  const filteredSellerTemplates = useMemo(
    () => filterSellerTemplates(sellerCategory, sellerSearch, sellerProfile, sellerFavOnly),
    [sellerCategory, sellerFavOnly, sellerProfile, sellerSearch]
  );

  const matchingSellerShortcuts = useMemo(
    () => (isSensitiveInput ? [] : suggestSellerShortcuts(recentTrailText, sellerProfile, 6)),
    [isSensitiveInput, recentTrailText, sellerProfile]
  );

  const mergedPredictions = useMemo(() => {
    if (
      isSensitiveInput ||
      (layoutId !== "myanmar3" && layoutId !== "pali") ||
      currentWord.trim().length < 1
    ) {
      return predictions;
    }
    const q = currentWord.trim();
    const existing = new Set(predictions.map((p) => p.text));
    const sellerHits: PredictionCandidate[] = [];
    for (const w of ALL_SELLER_WORDS) {
      if (w.startsWith(q) && w !== q && !existing.has(w)) {
        sellerHits.push({ text: w, kind: "prefix", replaceLen: q.length });
        existing.add(w);
        if (sellerHits.length >= 3) break;
      }
    }
    return sellerHits.length > 0 ? [...predictions, ...sellerHits].slice(0, 8) : predictions;
  }, [currentWord, isSensitiveInput, layoutId, predictions]);

  const handleApplyGrammarFix = useCallback(
    (issue: GrammarCheckFinding) => {
      if (!issue.replaceFromEndLen || issue.replaceFromEndInsert === undefined) return;
      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
      replaceInTarget(issue.replaceFromEndLen, issue.replaceFromEndInsert);
      emitCuteToast("success", `Fixed: “${issue.incorrectText}” → “${issue.replacementText}” ✓`);
    },
    [prefs.soundProfile, prefs.soundVolume, replaceInTarget]
  );

  const handleFixAllGrammarInSentence = useCallback(() => {
    if (!sentenceContextText || grammarFindings.length === 0) return;
    let fixed = sentenceContextText;
    const sorted = [...grammarFindings].sort((a, b) => b.startOffset - a.startOffset);
    for (const f of sorted) {
      fixed = fixed.slice(0, f.startOffset) + f.replacementText + fixed.slice(f.endOffset);
    }
    if (fixed !== sentenceContextText) {
      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
      replaceInTarget(sentenceContextText.length, fixed);
      emitCuteToast("success", `Applied ${grammarFindings.length} grammar fixes ✓`);
    }
  }, [grammarFindings, prefs.soundProfile, prefs.soundVolume, replaceInTarget, sentenceContextText]);

  const handleApplyRegister = useCallback(
    (target: "casual" | "formal" | "academic") => {
      const live = getActualTextBeforeCaret(180);
      const boundaryIdx = Math.max(live.lastIndexOf(". "), live.lastIndexOf("! "), live.lastIndexOf("? "), live.lastIndexOf("\n"));
      const slice = boundaryIdx >= 0 ? live.slice(boundaryIdx + 1).replace(/^\s+/, "") : live;
      if (!slice.trim()) {
        setGrammarRegister(target);
        emitCuteToast("info", `Switched English suggestions to ${target.toUpperCase()} tone ✓`);
        return;
      }
      const transformed = transformWritingRegister(slice, target);
      if (transformed !== slice) {
        playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
        replaceInTarget(slice.length, transformed);
        emitCuteToast("success", `Rewrote active clause in ${target.toUpperCase()} style ✓`);
      } else {
        setGrammarRegister(target);
        emitCuteToast("info", `${target.toUpperCase()} tone suggestions active ✓`);
      }
    },
    [getActualTextBeforeCaret, prefs.soundProfile, prefs.soundVolume, replaceInTarget]
  );

  // Copy active selection from Document or focused Input/Textarea
  const handleKeyboardCopy = useCallback(async () => {
    playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
    let selected = "";
    const inp = lastFocusedInputRef.current;
    if (inp && document.contains(inp) && document.activeElement === inp) {
      const s = inp.selectionStart ?? 0;
      const e = inp.selectionEnd ?? 0;
      if (e > s) selected = inp.value.slice(s, e);
      else selected = inp.value;
    } else {
      selected = window.getSelection()?.toString() || "";
    }
    if (!selected.trim()) {
      emitCuteToast("info", "Select text first to Copy · ကူးယူလိုသောစာကို ရွေးပေးပါ");
      return;
    }
    try {
      await navigator.clipboard?.writeText(selected);
    } catch {
      try {
        document.execCommand("copy");
      } catch {
        // ignore
      }
    }
    setExternalClipBanner(selected);
    await recordClip(selected, "local");
    emitCuteToast("success", `Copied "${selected.slice(0, 26)}${selected.length > 26 ? "…" : ""}" ✓`);
  }, [prefs.soundProfile, prefs.soundVolume, recordClip]);

  // Paste directly from live OS Clipboard (works for text copied from OTHER apps!)
  const handleKeyboardPaste = useCallback(
    async (explicitText?: string) => {
      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
      let text = explicitText ?? "";
      if (!text) {
        const live = await checkExternalClipboard(true);
        text = live || clipboardItems[0]?.text || "";
      }
      if (!text) {
        emitCuteToast("info", "Clipboard is empty · ကူးထားသောစာ မရှိသေးပါ");
        return;
      }
      updateCompState({ preBase: "" });
      replaceInTarget(0, text);
      setExternalClipBanner(null);
      updateCurrentWord("");
      updateRecentTrail(text.slice(-32));
      emitCuteToast("success", "Pasted ✓");
    },
    [checkExternalClipboard, clipboardItems, prefs.soundProfile, prefs.soundVolume, replaceInTarget, updateCompState, updateCurrentWord, updateRecentTrail]
  );

  // Full Keystroke Pipeline: Synchronous Ref Guard -> Live Caret Context -> Composition Engine -> Editor -> Prediction
  const emitComposedChar = useCallback(
    (rawChar: string, soundKind: "char" | "space" | "enter" = "char", skipSound = false) => {
      if (!skipSound) {
        playKeyboardSound(soundKind, prefs.soundProfile, prefs.soundVolume);
      }

      if (activeTray === "emoji" && emojiSearchActive) {
        if (rawChar === "\n") {
          setEmojiSearchActive(false);
          return;
        }
        setEmojiSearchQuery((q) => (q + rawChar).slice(0, 48));
        return;
      }

      const isWordBreak = rawChar === " " || rawChar === "\n" || /^[.,!?;:()၊။«»“”]$/.test(rawChar);

      // Online Shop Seller Text-Expansion (;mg -> မင်္ဂလာပါရှင့်။) + Dynamic {date}/{time} on Space across ALL layouts
      if (rawChar === " " && !isSensitiveInput) {
        const scHit = matchSellerShortcutAtEnd(getActualTextBeforeCaret(48), sellerProfile);
        if (scHit) {
          if (phoneticRawRef.current) {
            updatePhoneticRaw("", "");
            updatePhoneticLastCommit(null);
          }
          updateCompState({ preBase: "" });
          const finalExpanded = expandDynamicVariables(scHit.expanded, sellerProfile.shopName || "Neko Shop");
          replaceInTarget(scHit.replaceLen, finalExpanded + " ");
          updateCurrentWord("");
          updateRecentTrail("");
          emitCuteToast("success", `⚡ ${scHit.shortcut} → Expanded ✓`);
          return;
        }
      }

      // Clear pre-base buffer when in myanglish mode; run Hybrid Myanglish Phonetic pipeline
      if (layoutId === "myanglish") {
        const liveBefore = getActualTextBeforeCaret(96);
        const syncedRaw = reconcilePhoneticWithEditor(liveBefore);
        // If user starts a Seller ;shortcut (e.g. ;mg), keep it literal instead of Myanglish syllables
        if (
          !isSensitiveInput &&
          syncedRaw.length === 0 &&
          ((rawChar === ";") || (/;[a-z0-9_]{0,16}$/i.test(liveBefore) && /^[A-Za-z0-9_]$/.test(rawChar)))
        ) {
          replaceInTarget(0, rawChar);
          updateRecentTrail((liveBefore + rawChar).slice(-32));
          updateCurrentWord("");
          return;
        }
        const isContinuePhonetic =
          /^[A-Za-z'’\-]$/.test(rawChar) ||
          (syncedRaw.length > 0 && /^[123\u1037]$/.test(rawChar));
        if (isContinuePhonetic) {
          const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
          const nextRaw = syncedRaw + rawChar;
          const comp = myanglishEngine.compose(nextRaw, {
            mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
            prevMyanmarContext: prevCtx,
          });
          const editorPreview = prefs.myanglishMode === "live" && comp.preview ? comp.preview : nextRaw;
          replaceInTarget(phoneticEditorLenRef.current, editorPreview);
          updatePhoneticRaw(nextRaw, editorPreview);
          updatePhoneticLastCommit(null);
          updateCurrentWord(comp.preview || nextRaw);
          return;
        }
        if (rawChar === " " && syncedRaw) {
          if (
            prefs.myanglishClauseBuffer &&
            !syncedRaw.endsWith(" ") &&
            syncedRaw.length < 48
          ) {
            const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
            const nextRaw = syncedRaw + " ";
            const comp = myanglishEngine.compose(nextRaw, {
              mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
              prevMyanmarContext: prevCtx,
            });
            const editorPreview = prefs.myanglishMode === "live" && comp.preview ? comp.preview : nextRaw;
            replaceInTarget(phoneticEditorLenRef.current, editorPreview);
            updatePhoneticRaw(nextRaw, editorPreview);
            updateCurrentWord(comp.preview || nextRaw);
            return;
          }
          const rawClean = syncedRaw.trimEnd();
          const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
          const comp = myanglishEngine.compose(rawClean, {
            mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
            prevMyanmarContext: prevCtx,
          });
          const best = comp.candidates[0];
          const bestText = best ? best.text : rawClean;
          const isRawAscii = best?.source === "raw" || /^[A-Za-z0-9]/.test(bestText);
          const trailingSep = isRawAscii || prefs.myanglishClauseBuffer ? " " : "";
          replaceInTarget(phoneticEditorLenRef.current, bestText + trailingSep);
          if (!isSensitiveInput && /[\u1000-\u109F]/.test(bestText)) {
            myanglishEngine.learn(rawClean, bestText);
            persistMyanglishLearning();
          }
          updatePhoneticLastCommit({ raw: rawClean, committed: bestText, candidates: comp.candidates });
          updatePhoneticRaw("", "");
          setPrevWord(bestText);
          updateCurrentWord("");
          return;
        }
        if (syncedRaw) {
          const rawClean = syncedRaw.trimEnd();
          const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
          const comp = myanglishEngine.compose(rawClean, {
            mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
            prevMyanmarContext: prevCtx,
          });
          const best = comp.candidates[0];
          const bestText = best ? best.text : rawClean;
          replaceInTarget(phoneticEditorLenRef.current, bestText + rawChar);
          if (!isSensitiveInput && /[\u1000-\u109F]/.test(bestText)) {
            myanglishEngine.learn(rawClean, bestText);
            persistMyanglishLearning();
          }
          updatePhoneticLastCommit(
            isWordBreak && rawChar !== "\n" ? null : { raw: rawClean, committed: bestText, candidates: comp.candidates }
          );
          updatePhoneticRaw("", "");
          setPrevWord(bestText);
          updateCurrentWord("");
          return;
        }
        updatePhoneticLastCommit(null);
      }

      const activePreBase = compStateRef.current.preBase;
      if (isWordBreak) {
        const liveBefore = getActualTextBeforeCaret();
        const extractedLiveWord = (() => {
          if (layoutId === "myanmar3" || layoutId === "pali") {
            const m = liveBefore.match(/[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]+$/);
            return m ? m[0] : "";
          }
          const m = liveBefore.match(/[A-Za-zÀ-ỹ\u1E00-\u1EFF']+$/);
          return m ? m[0] : "";
        })();
        let committedWord = (extractedLiveWord || currentWordRef.current).trim();
        const isLatinAutoCorrect = layoutId === "english" || layoutId === "roman-pali";
        const topPred = predictions[0];
        const predFreshForWord =
          predictionsLayoutRef.current === layoutId && predictionsWordRef.current === committedWord;
        const isMyanmarVisualFlip =
          (layoutId === "myanmar3" || layoutId === "pali") &&
          predFreshForWord &&
          topPred?.kind === "spell" &&
          committedWord.length >= 2 &&
          topPred.replaceLen === committedWord.length &&
          autoFixMyanmarVisualOrder(committedWord) !== committedWord;

          // Auto-Correct on Space: STRICTLY requires fresh worker match for exact current word!
        if (
          rawChar === " " &&
          prefs.autoCorrect &&
          !isSensitiveInput &&
          !prefs.incognito &&
          predFreshForWord &&
          committedWord.length >= 2 &&
          topPred?.kind === "spell" &&
          topPred.replaceLen > 0 &&
          ((isLatinAutoCorrect && topPred.replaceLen === committedWord.length) || isMyanmarVisualFlip)
        ) {
          const fix = topPred;
          const finalEmit = activePreBase ? activePreBase + fix.text + " " : fix.text + " ";
          if (activePreBase) updateCompState({ preBase: "" });
          replaceInTarget(fix.replaceLen, finalEmit);
          void maybeLearnWordLocally(fix.text, layoutId, prevWord);
          committedWord = fix.text;
          setPrevWord(committedWord);
          updateCurrentWord("");
          updateRecentTrail("");
          return;
        }
        const flushed =
          layoutId === "myanmar3" || layoutId === "pali"
            ? flushMyanmarPreBaseAtWordEnd(liveBefore, activePreBase, rawChar)
            : { replacePrevChars: 0, emit: activePreBase ? activePreBase + rawChar : rawChar };
        if (activePreBase) updateCompState({ preBase: "" });
        replaceInTarget(flushed.replacePrevChars, flushed.emit);
        if (committedWord) {
          void maybeLearnWordLocally(committedWord, layoutId, prevWord);
          setPrevWord(committedWord);
        }
        updateCurrentWord("");
        updateRecentTrail("");
        return;
      }

      const liveTrail = getActualTextBeforeCaret();

      // Velthuis Roman Pāḷi real-time digraph conversion (aa -> ā, "n -> ṅ, ~n -> ñ, .t -> ṭ)
      if (layoutId === "roman-pali" && prefs.velthuisPali && rawChar.length === 1 && liveTrail.length >= 1) {
        const lastTwo = liveTrail.slice(-1) + rawChar;
        const converted = applyVelthuisConversion(lastTwo);
        if (converted !== lastTwo) {
          replaceInTarget(1, converted);
          updateRecentTrail((liveTrail.slice(0, -1) + converted).slice(-32));
          updateCurrentWord(isSensitiveInput ? "" : (currentWordRef.current.slice(0, -1) + converted).slice(-32));
          return;
        }
      }

      const effectiveChar =
        fancyFont !== "normal" &&
        !isSensitiveInput &&
        (layoutId === "english" || layoutId === "roman-pali") &&
        rawChar.length === 1
          ? stylizeFancyText(rawChar, fancyFont)
          : rawChar;

      const composed = composeKeystroke(
        effectiveChar,
        layoutId,
        prefs.myanmarMethod,
        compStateRef.current,
        liveTrail
      );
      updateCompState(composed.nextState);

      if (composed.emit || composed.replacePrevChars > 0) {
        replaceInTarget(composed.replacePrevChars, composed.emit);
        const cutTrail = composed.replacePrevChars > 0 ? liveTrail.slice(0, -composed.replacePrevChars) : liveTrail;
        updateRecentTrail((cutTrail + composed.emit).slice(-32));
        if (isSensitiveInput) {
          updateCurrentWord("");
        } else {
          const curW = currentWordRef.current;
          const cutWord = composed.replacePrevChars > 0 ? curW.slice(0, -composed.replacePrevChars) : curW;
          updateCurrentWord((cutWord + composed.emit).slice(-32));
        }
      }
    },
    [
      activeTray,
      fancyFont,
      getActualTextBeforeCaret,
      isSensitiveInput,
      layoutId,
      maybeLearnWordLocally,
      myanglishEngine,
      persistMyanglishLearning,
      predictions,
      prefs.autoCorrect,
      prefs.incognito,
      prefs.myanglishClauseBuffer,
      prefs.myanglishMode,
      prefs.myanmarMethod,
      prefs.soundProfile,
      prefs.soundVolume,
      prefs.velthuisPali,
      prevWord,
      reconcilePhoneticWithEditor,
      replaceInTarget,
      sellerProfile,
      updateCompState,
      updateCurrentWord,
      updatePhoneticLastCommit,
      updatePhoneticRaw,
      updateRecentTrail,
      activeTray,
      emojiSearchActive,
    ]
  );

  // Fast Smart Backspace (supports burstCount for Turbo Press-and-Hold deletion!)
  const triggerSmartBackspace = useCallback(
    (burstCount?: number) => {
      playKeyboardSound("backspace", prefs.soundProfile, prefs.soundVolume);

      if (activeTray === "emoji" && emojiSearchActive) {
        setEmojiSearchQuery((q) => (q.length > 0 ? q.slice(0, -1) : ""));
        return;
      }

      if (layoutId === "myanglish") {
        const liveBefore = getActualTextBeforeCaret(96);
        const syncedRaw = reconcilePhoneticWithEditor(liveBefore);
        if (syncedRaw.length > 0) {
          const cutChars = Math.max(1, burstCount || 1);
          const nextRaw = cutChars >= syncedRaw.length ? "" : syncedRaw.slice(0, -cutChars);
          if (!nextRaw) {
            replaceInTarget(phoneticEditorLenRef.current, "");
            updatePhoneticRaw("", "");
            updateCurrentWord("");
            return;
          }
          const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
          const comp = myanglishEngine.compose(nextRaw, {
            mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
            prevMyanmarContext: prevCtx,
          });
          const editorPreview = prefs.myanglishMode === "live" && comp.preview ? comp.preview : nextRaw;
          replaceInTarget(phoneticEditorLenRef.current, editorPreview);
          updatePhoneticRaw(nextRaw, editorPreview);
          updateCurrentWord(comp.preview || nextRaw);
          return;
        }
      }

      if (compStateRef.current.preBase) {
        updateCompState({ preBase: compStateRef.current.preBase.slice(0, -1) });
        return;
      }

      const liveTrail = getActualTextBeforeCaret();
      const delCount = burstCount
        ? burstCount
        : Math.max(1, computeSmartBackspaceCount(liveTrail || currentWordRef.current));
      const inp = lastFocusedInputRef.current;
      if (inp && document.contains(inp) && document.activeElement === inp) {
        const start = inp.selectionStart ?? inp.value.length;
        const end = inp.selectionEnd ?? inp.value.length;
        const cutStart = start === end ? Math.max(0, start - delCount) : start;
        const nextVal = inp.value.slice(0, cutStart) + inp.value.slice(end);
        const proto =
          inp.tagName === "TEXTAREA"
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(inp, nextVal);
        else inp.value = nextVal;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        try {
          inp.setSelectionRange(cutStart, cutStart);
        } catch {
          // ignore
        }
      } else {
        window.dispatchEvent(new CustomEvent("inkwell:kbd-backspace", { detail: { count: delCount } }));
      }

      updateRecentTrail(recentTrailRef.current.slice(0, Math.max(0, recentTrailRef.current.length - delCount)));
      updateCurrentWord(currentWordRef.current.slice(0, Math.max(0, currentWordRef.current.length - delCount)));
      window.setTimeout(refreshEnglishSentenceContext, 0);
    },
    [
      getActualTextBeforeCaret,
      activeTray,
      emojiSearchActive,
      layoutId,
      myanglishEngine,
      prefs.myanglishMode,
      prefs.soundProfile,
      prefs.soundVolume,
      reconcilePhoneticWithEditor,
      refreshEnglishSentenceContext,
      replaceInTarget,
      updateCompState,
      updateCurrentWord,
      updatePhoneticRaw,
      updateRecentTrail,
      activeTray,
      emojiSearchActive,
    ]
  );

  useEffect(() => {
    triggerSmartBackspaceRef.current = triggerSmartBackspace;
  }, [triggerSmartBackspace]);

  // Precision cursor step left/right (ideal for editing Burmese clusters on tablets!)
  const moveCursorBy = useCallback(
    (delta: -1 | 1) => {
      playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
      const inp = lastFocusedInputRef.current;
      if (inp && document.contains(inp) && document.activeElement === inp) {
        const cur = inp.selectionStart ?? inp.value.length;
        const next = Math.max(0, Math.min(inp.value.length, cur + delta));
        try {
          inp.setSelectionRange(next, next);
        } catch {
          // ignore
        }
      } else {
        window.dispatchEvent(new CustomEvent("inkwell:kbd-move-cursor", { detail: { delta } }));
      }
      updateCompState({ preBase: "" });
    },
    [prefs.soundProfile, prefs.soundVolume, updateCompState]
  );

  // Flash key highlight for tactile feedback
  const flashKey = useCallback((code: string) => {
    setPressedCode(code);
    window.setTimeout(() => setPressedCode((cur) => (cur === code ? null : cur)), 110);
  }, []);

  const stopFastDelete = useCallback(() => {
    if (deleteHoldTimeoutRef.current !== null) {
      window.clearTimeout(deleteHoldTimeoutRef.current);
      deleteHoldTimeoutRef.current = null;
    }
    if (deleteRepeatIntervalRef.current !== null) {
      window.clearInterval(deleteRepeatIntervalRef.current);
      deleteRepeatIntervalRef.current = null;
    }
    deleteTickCountRef.current = 0;
  }, []);

  // Ultra-Responsive 0ms Delete + Accelerating Hold-to-Erase (just like iPadOS & Gboard!)
  const startFastDelete = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      unlockKeyboardAudio();
      stopFastDelete();
      flashKey("backspace");
      triggerSmartBackspaceRef.current(undefined);

      deleteHoldTimeoutRef.current = window.setTimeout(() => {
        deleteTickCountRef.current = 0;
        deleteRepeatIntervalRef.current = window.setInterval(() => {
          deleteTickCountRef.current += 1;
          flashKey("backspace");
          // After 10 ticks (~450ms of rapid repeat), accelerate to 2 chars per tick for instant line clearing!
          const burst = deleteTickCountRef.current > 10 ? 2 : 1;
          triggerSmartBackspaceRef.current(burst);
        }, 42);
      }, 240);
    },
    [flashKey, stopFastDelete]
  );

  useEffect(() => {
    window.addEventListener("pointerup", stopFastDelete);
    window.addEventListener("pointercancel", stopFastDelete);
    return () => {
      stopFastDelete();
      window.removeEventListener("pointerup", stopFastDelete);
      window.removeEventListener("pointercancel", stopFastDelete);
    };
  }, [stopFastDelete]);

  // Autofill Vault Save / Delete / AES-256-GCM Encrypted Password Insert
  const handleSaveVaultEntry = async () => {
    const val = vaultNewValue.trim();
    if (!val) {
      emitCuteToast("info", "Please enter a value to save");
      return;
    }
    let storedValue = val;
    if (vaultNewCat === "password") {
      if (vaultPassphrase.trim().length < 4) {
        emitCuteToast(
          "info",
          "Set a Vault Master Passphrase (4+ chars) to AES-256 encrypt passwords"
        );
        return;
      }
      try {
        const enc = await encryptVaultSecret(val, vaultPassphrase.trim());
        storedValue = serializeEncryptedSecret(enc);
        setVaultUnlocked(true);
      } catch (err) {
        emitCuteToast("error", err instanceof Error ? err.message : "Encryption unavailable");
        return;
      }
    }
    const defaultLbl =
      vaultNewCat === "email"
        ? "Email"
        : vaultNewCat === "password"
        ? "Encrypted Password"
        : vaultNewCat === "address"
        ? "Address"
        : "Name";
    try {
      await studioDb.autofillVault.put({
        id: `vault-${Date.now().toString(36)}`,
        category: vaultNewCat,
        label: vaultNewLabel.trim() || defaultLbl,
        value: storedValue,
        updatedAt: Date.now(),
      });
      setVaultNewLabel("");
      setVaultNewValue("");
      await reloadVault();
      emitCuteToast(
        "success",
        vaultNewCat === "password"
          ? "Encrypted & saved password with AES-256-GCM ✓"
          : `Saved ${vaultNewCat} locally ✓`
      );
    } catch {
      emitCuteToast("error", "Could not save Autofill item");
    }
  };

  const handleInsertVaultValue = async (item: AutofillVaultRecord) => {
    let textToInsert = item.value;
    if (item.category === "password") {
      const blob = parseEncryptedSecret(item.value);
      if (!blob) {
        emitCuteToast("error", "Corrupted or legacy unencrypted password blocked");
        return;
      }
      if (!vaultUnlocked || !vaultPassphrase.trim()) {
        setActiveTray("vault");
        emitCuteToast("info", "Enter your Vault Passphrase to unlock & autofill encrypted passwords");
        return;
      }
      try {
        textToInsert = await decryptVaultSecret(blob, vaultPassphrase.trim());
      } catch {
        emitCuteToast("error", "Wrong Vault Passphrase — decryption failed");
        return;
      }
    }
    playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
    updateCompState({ preBase: "" });
    replaceInTarget(0, textToInsert);
    updateCurrentWord("");
    updateRecentTrail("");
    emitCuteToast("success", `Inserted ${item.label} ✓`);
  };

  const handleToggleRevealPassword = async (item: AutofillVaultRecord) => {
    if (revealedPassValues[item.id]) {
      setRevealedPassValues((p) => {
        const next = { ...p };
        delete next[item.id];
        return next;
      });
      return;
    }
    const blob = parseEncryptedSecret(item.value);
    if (!blob || !vaultUnlocked || !vaultPassphrase.trim()) {
      emitCuteToast("info", "Unlock Vault with your Master Passphrase first");
      return;
    }
    try {
      const plain = await decryptVaultSecret(blob, vaultPassphrase.trim());
      setRevealedPassValues((p) => ({ ...p, [item.id]: plain }));
    } catch {
      emitCuteToast("error", "Wrong Vault Passphrase — cannot decrypt");
    }
  };

  const handleInsertEmojiGlyph = useCallback(
    (glyph: string) => {
      unlockKeyboardAudio();
      playKeyboardSound("char", prefs.soundProfile, prefs.soundVolume);
      replaceInTarget(0, glyph);
      setRecentEmojis((prev) => {
        const next = [glyph, ...prev.filter((x) => x !== glyph)].slice(0, 36);
        try {
          localStorage.setItem("nekofolio_kbd_recent_emojis_v1", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [prefs.soundProfile, prefs.soundVolume, replaceInTarget]
  );

  // Apply 1-tap Prediction / Spelling Correction / 102k Context Completion (with exact joinMode!)
  const handleSelectPrediction = useCallback(
    (cand: PredictionCandidate) => {
      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
      updateCandNavIdx(-1);
      updateCompState({ preBase: "" });
      const liveBefore = getActualTextBeforeCaret(16);
      const leadSpace =
        cand.kind === "context102k" &&
        cand.replaceLen === 0 &&
        cand.joinMode === "space" &&
        liveBefore.length > 0 &&
        !/[\s\n]$/.test(liveBefore)
          ? " "
          : "";
      const addSpace = layoutId === "english" && cand.kind !== "spell" ? " " : "";
      replaceInTarget(cand.replaceLen, leadSpace + cand.text + addSpace);
      void maybeLearnWordLocally(cand.text, layoutId, prevWord);
      setPrevWord(cand.text);
      updateCurrentWord("");
      updateRecentTrail("");
    },
    [getActualTextBeforeCaret, layoutId, maybeLearnWordLocally, prefs.soundProfile, prefs.soundVolume, prevWord, replaceInTarget, updateCandNavIdx, updateCompState, updateCurrentWord, updateRecentTrail]
  );

  // Live Neko Phonetic Candidates (active composing buffer OR post-commit swap options!)
  const phoneticCompose = useMemo(() => {
    if (layoutId !== "myanglish" || !phoneticRaw) return null;
    const liveBefore = getActualTextBeforeCaret(64);
    const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
    return myanglishEngine.compose(phoneticRaw.trimEnd(), {
      mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
      prevMyanmarContext: prevCtx,
      limit: 8,
    });
  }, [getActualTextBeforeCaret, layoutId, myanglishEngine, phoneticRaw, prefs.myanglishMode]);

  const handleSelectPhoneticCandidate = useCallback(
    (text: string, isRawFallback = false) => {
      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
      updateCandNavIdx(-1);
      const isAscii = isRawFallback || /^[A-Za-z0-9]/.test(text);
      if (phoneticRawRef.current) {
        const rawClean = phoneticRawRef.current.trimEnd();
        const trail = isAscii ? " " : "";
        replaceInTarget(phoneticEditorLenRef.current, text + trail);
        if (!isAscii && !isSensitiveInput && /[\u1000-\u109F]/.test(text)) {
          myanglishEngine.learn(rawClean, text);
          persistMyanglishLearning();
        }
        updatePhoneticLastCommit(isAscii ? null : { raw: rawClean, committed: text, candidates: phoneticCompose?.candidates || [] });
        updatePhoneticRaw("", 0);
        setPrevWord(text);
        updateCurrentWord("");
        return;
      }
      if (phoneticLastCommitRef.current) {
        const prevCommit = phoneticLastCommitRef.current;
        const liveBefore = getActualTextBeforeCaret(Math.max(32, prevCommit.committed.length + 8));
        if (prevCommit.committed && liveBefore.endsWith(prevCommit.committed)) {
          replaceInTarget(prevCommit.committed.length, text);
          if (!isAscii && !isSensitiveInput && /[\u1000-\u109F]/.test(text)) {
            myanglishEngine.learn(prevCommit.raw, text);
            persistMyanglishLearning();
          }
          updatePhoneticLastCommit({ ...prevCommit, committed: text });
          setPrevWord(text);
          return;
        }
      }
      replaceInTarget(0, text);
    },
    [
      getActualTextBeforeCaret,
      isSensitiveInput,
      myanglishEngine,
      persistMyanglishLearning,
      phoneticCompose?.candidates,
      prefs.soundProfile,
      prefs.soundVolume,
      replaceInTarget,
      updateCandNavIdx,
      updateCurrentWord,
      updatePhoneticLastCommit,
      updatePhoneticRaw,
    ]
  );

  const handlePhoneticBulkConvert = useCallback(() => {
    playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
    if (phoneticRawRef.current) {
      const converted = myanglishEngine.convert(phoneticRawRef.current, {
        mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
      });
      replaceInTarget(phoneticEditorLenRef.current, converted);
      updatePhoneticRaw("", 0);
      emitCuteToast("success", `Converted → ${converted.slice(0, 24)} ✓`);
      return;
    }
    const before = getActualTextBeforeCaret(220);
    const latinChunk = before.match(/[A-Za-z0-9\s'’\-.,!?]+$/);
    if (!latinChunk || !/[A-Za-z]{2,}/.test(latinChunk[0])) {
      emitCuteToast("info", "Type or place cursor after Myanglish text to convert");
      return;
    }
    const rawSlice = latinChunk[0];
    const converted = myanglishEngine.convert(rawSlice, {
      mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
    });
    if (converted && converted !== rawSlice) {
      replaceInTarget(rawSlice.length, converted);
      emitCuteToast("success", `Converted → “${converted.slice(0, 26)}” ✓`);
    } else {
      emitCuteToast("info", "No convertible Myanglish words found before cursor");
    }
  }, [
    getActualTextBeforeCaret,
    myanglishEngine,
    prefs.myanglishMode,
    prefs.soundProfile,
    prefs.soundVolume,
    replaceInTarget,
    updatePhoneticRaw,
  ]);

  // --- Physical Laptop / Desktop / Tablet Hardware Keyboard Connection ---
  // Works seamlessly in BOTH Full Keyboard AND Compact Companion Bar modes!
  // Auto-detects OS IME / composition so it NEVER fights macOS/Windows native Myanmar keyboards.
  useEffect(() => {
    if (!isActive) return;

    const flashHwHint = (msg: string) => {
      setHwLastHint(msg);
      if (hwHintTimerRef.current) window.clearTimeout(hwHintTimerRef.current);
      hwHintTimerRef.current = window.setTimeout(() => setHwLastHint(null), 1100);
    };

    const isEditableElement = (el: HTMLElement | null): boolean => {
      if (!el) return false;
      if (el.dataset.writerInput === "1") return true;
      if (el.closest(".nf-kbd-settings-panel") || el.closest(".nf-kbd-tray-panel") || el.closest(".nf-kbd-dock")) {
        return false;
      }
      if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
        const type = ((el as HTMLInputElement).type || "text").toLowerCase();
        return !["checkbox", "radio", "range", "file", "color", "button", "submit", "hidden"].includes(type);
      }
      return Boolean(el.isContentEditable || el.closest(".ProseMirror, .cm-content, [contenteditable='true']"));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Global shortcuts even inside editor: Ctrl+Space / Alt+Space cycles language; Ctrl+Shift+M toggles HW capture
      if (e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.ctrlKey || e.altKey) && e.code === "Space") {
          e.preventDefault();
          e.stopPropagation();
          cycleLanguage();
          return;
        }
        if ((e.ctrlKey || e.altKey) && e.shiftKey && e.code === "KeyM") {
          e.preventDefault();
          e.stopPropagation();
          updatePref("capturePhysical", !prefs.capturePhysical);
          emitCuteToast(
            "info",
            !prefs.capturePhysical
              ? "⌨️ Hardware KeyMap ON · Laptop keys map to active Neko layout"
              : "🌐 OS Keyboard Direct Mode · Using system keyboard with live predictions"
          );
          return;
        }
        if ((e.ctrlKey || e.altKey || e.metaKey) && (e.code === "Backspace" || e.code === "Delete" || e.code === "KeyZ" || e.code === "KeyX")) {
          if (layoutId === "myanglish") {
            window.setTimeout(() => reconcilePhoneticWithEditor(getActualTextBeforeCaret(96)), 0);
          }
        }
        return;
      }

      // Quick Pick 1..9, Arrow Left/Right/Up/Down, Enter/Space or Esc when Long-Press Variant Popover is open
      if (longPressPopup) {
        const totalItems =
          longPressPopup.kind === "langs"
            ? longPressPopup.langItems?.length || 0
            : longPressPopup.chars.length;
        if (e.code === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setLongPressPopup(null);
          return;
        }
        if (totalItems > 0 && ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.code)) {
          e.preventDefault();
          e.stopPropagation();
          const cur = longPressActiveIdxRef.current >= 0 ? longPressActiveIdxRef.current : 0;
          const delta = e.code === "ArrowRight" || e.code === "ArrowDown" ? 1 : -1;
          const next = (cur + delta + totalItems) % totalItems;
          longPressActiveIdxRef.current = next;
          setLongPressActiveIdx(next);
          playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
          return;
        }
        if (totalItems > 0 && (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space")) {
          const pickIdx = longPressActiveIdxRef.current >= 0 ? longPressActiveIdxRef.current : 0;
          e.preventDefault();
          e.stopPropagation();
          commitLongPressSelection(pickIdx, longPressPopup);
          return;
        }
        if (/^[1-9]$/.test(e.key)) {
          const idx = Number(e.key) - 1;
          if (longPressPopup.kind === "langs" && longPressPopup.langItems?.[idx]) {
            e.preventDefault();
            e.stopPropagation();
            const chosenLang = longPressPopup.langItems[idx];
            playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
            updateCompState({ preBase: "" });
            updateCurrentWord("");
            updateRecentTrail("");
            setPrevWord("");
            setSymbolLayer("letters");
            setLayoutId(chosenLang.id);
            setLongPressPopup(null);
            emitCuteToast("info", `Language: ${chosenLang.label}`);
            return;
          }
          const pick = longPressPopup.chars[idx];
          if (pick) {
            e.preventDefault();
            e.stopPropagation();
            emitComposedChar(pick, "char");
            if (shifted && !capsLock) setShifted(false);
            setLongPressPopup(null);
            return;
          }
        }
      }

      if (!prefs.capturePhysical) return;

      // Never intercept OS dead-key / IME composition or non-ASCII characters produced by macOS/Windows native IME!
      if (e.isComposing || e.key === "Process" || e.keyCode === 229) {
        setOsImeDetected(true);
        return;
      }
      if (e.key && e.key.length === 1 && e.key.charCodeAt(0) > 127) {
        setOsImeDetected(true);
        return;
      }
      if (osImeDetected && /^[A-Za-z0-9]$/.test(e.key)) {
        setOsImeDetected(false);
      }

      const target = (e.target as HTMLElement | null) || (document.activeElement as HTMLElement | null);
      if (!isEditableElement(target)) return;

      // Helper: true when caret is on a single-line input or at the end of the editor text (no lines below)
      const isAtEditorBottom = (): boolean => {
        if (!target) return true;
        if (target.tagName === "INPUT") return true;
        if (target.tagName === "TEXTAREA") {
          const ta = target as HTMLTextAreaElement;
          const after = ta.value.slice(ta.selectionEnd ?? ta.value.length);
          return !after.includes("\n");
        }
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return true;
        const range = sel.getRangeAt(0);
        const block = target.closest(".ProseMirror, .cm-content, [contenteditable='true']") || target;
        try {
          const afterRange = document.createRange();
          afterRange.setStart(range.endContainer, range.endOffset);
          afterRange.setEnd(block, block.childNodes.length);
          const trailing = afterRange.toString();
          return !trailing.includes("\n");
        } catch {
          return true;
        }
      };

      // Helper: build synchronous list of live Phonetic Myanglish candidates + raw fallback
      const getPhoneticNavItems = (): Array<{ text: string; isRaw: boolean }> => {
        const rawCur = phoneticRawRef.current.trimEnd();
        if (!rawCur) return [];
        const liveBefore = getActualTextBeforeCaret(64);
        const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
        const comp = myanglishEngine.compose(rawCur, {
          mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
          prevMyanmarContext: prevCtx,
          limit: 8,
        });
        const list = comp.candidates.map((c) => ({ text: c.text, isRaw: false }));
        list.push({ text: rawCur, isRaw: true });
        return list;
      };

      // Esc clears active candidate selection, long-press popup, or raw Latin in Phonetic mode
      if (e.code === "Escape") {
        if (candNavIdxRef.current >= 0) {
          e.preventDefault();
          e.stopPropagation();
          updateCandNavIdx(-1);
          return;
        }
        if (longPressPopup) setLongPressPopup(null);
        if (layoutId === "myanglish" && phoneticRawRef.current) {
          replaceInTarget(phoneticEditorLenRef.current, phoneticRawRef.current);
          updatePhoneticRaw("", 0);
          updatePhoneticLastCommit(null);
        }
        updateCompState({ preBase: "" });
        return;
      }

      // Arrow-key Candidate Picker (Phonetic Myanglish active buffer OR general prediction bar)
      if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.code)) {
        if (layoutId === "myanglish" && phoneticRawRef.current) {
          const items = getPhoneticNavItems();
          if (items.length > 0) {
            if (e.code === "ArrowUp") {
              if (candNavIdxRef.current >= 0) {
                e.preventDefault();
                e.stopPropagation();
                updateCandNavIdx(-1);
                return;
              }
            } else {
              e.preventDefault();
              e.stopPropagation();
              const cur = candNavIdxRef.current;
              let nextIdx = 0;
              if (e.code === "ArrowDown") {
                nextIdx = cur < 0 ? 0 : (cur + 1) % items.length;
              } else if (e.code === "ArrowRight") {
                nextIdx = cur < 0 ? (items.length > 1 ? 1 : 0) : (cur + 1) % items.length;
              } else {
                // ArrowLeft
                nextIdx = cur < 0 ? items.length - 1 : (cur - 1 + items.length) % items.length;
              }
              updateCandNavIdx(nextIdx);
              playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
              return;
            }
          }
        } else {
          const predList = predictionsRef.current;
          if (predList.length > 0) {
            if (candNavIdxRef.current >= 0) {
              if (e.code === "ArrowUp") {
                e.preventDefault();
                e.stopPropagation();
                updateCandNavIdx(-1);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              const cur = candNavIdxRef.current;
              const delta = e.code === "ArrowLeft" ? -1 : 1;
              const nextIdx = (cur + delta + predList.length) % predList.length;
              updateCandNavIdx(nextIdx);
              playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
              return;
            }
            if (e.code === "ArrowDown" && isAtEditorBottom()) {
              e.preventDefault();
              e.stopPropagation();
              updateCandNavIdx(0);
              playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
              return;
            }
          }
        }
      }

      // Commit arrow-selected candidate via Enter, Tab, or Space
      if (
        candNavIdxRef.current >= 0 &&
        (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Tab" || e.code === "Space")
      ) {
        if (layoutId === "myanglish" && phoneticRawRef.current) {
          const items = getPhoneticNavItems();
          const picked = items[candNavIdxRef.current];
          if (picked) {
            e.preventDefault();
            e.stopPropagation();
            handleSelectPhoneticCandidate(picked.text, picked.isRaw);
            return;
          }
        } else if (e.code !== "Space") {
          const picked = predictionsRef.current[candNavIdxRef.current];
          if (picked) {
            e.preventDefault();
            e.stopPropagation();
            handleSelectPrediction(picked);
            return;
          }
        }
      }

      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown", "Tab"].includes(e.code)) {
        updateCandNavIdx(-1);
        if (layoutId === "myanglish" && phoneticRawRef.current) {
          updatePhoneticRaw("", 0);
          updatePhoneticLastCommit(null);
        }
        if (compStateRef.current.preBase) {
          const live = getActualTextBeforeCaret();
          const flushed = flushMyanmarPreBaseAtWordEnd(live, compStateRef.current.preBase, "");
          updateCompState({ preBase: "" });
          if (flushed.emit || flushed.replacePrevChars > 0) {
            replaceInTarget(flushed.replacePrevChars, flushed.emit);
          }
        }
        updateCurrentWord("");
        updateRecentTrail("");
        return;
      }
      if (e.code === "Enter" || e.code === "NumpadEnter") {
        updateCandNavIdx(-1);
        if (layoutId === "myanglish" && phoneticRawRef.current) {
          const rawClean = phoneticRawRef.current.trimEnd();
          const liveBefore = getActualTextBeforeCaret(64);
          const prevCtx = liveBefore.slice(0, Math.max(0, liveBefore.length - phoneticEditorLenRef.current));
          const comp = myanglishEngine.compose(rawClean, {
            mode: prefs.myanglishMode === "mixed" ? "mixed" : "myanglish",
            prevMyanmarContext: prevCtx,
          });
          const bestText = comp.candidates[0]?.text || rawClean;
          replaceInTarget(phoneticEditorLenRef.current, bestText);
          if (!isSensitiveInput && /[\u1000-\u109F]/.test(bestText)) {
            myanglishEngine.learn(rawClean, bestText);
            persistMyanglishLearning();
          }
          updatePhoneticRaw("", 0);
          updatePhoneticLastCommit(null);
        }
        if (compStateRef.current.preBase) {
          const live = getActualTextBeforeCaret();
          const flushed = flushMyanmarPreBaseAtWordEnd(live, compStateRef.current.preBase, "");
          updateCompState({ preBase: "" });
          if (flushed.emit || flushed.replacePrevChars > 0) {
            replaceInTarget(flushed.replacePrevChars, flushed.emit);
          }
        }
        updateCurrentWord("");
        updateRecentTrail("");
        // Let native editor/TipTap split paragraph or submit form cleanly
        return;
      }

      unlockKeyboardAudio();

      // In English mode, support Live Fancy Font physical typing + ;shortcut expansion cleanly
      if (layoutId === "english") {
        if (
          fancyFont !== "normal" &&
          !isSensitiveInput &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.altKey &&
          e.key.length === 1 &&
          /^[A-Za-z0-9]$/.test(e.key)
        ) {
          e.preventDefault();
          e.stopPropagation();
          emitComposedChar(e.key, "char");
          return;
        }
        if (e.code === "Space" && !isSensitiveInput) {
          const scHit = matchSellerShortcutAtEnd(getActualTextBeforeCaret(48), sellerProfile);
          if (scHit) {
            e.preventDefault();
            e.stopPropagation();
            if (prefs.soundProfile !== "off") {
              playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
            }
            replaceInTarget(scHit.replaceLen, scHit.expanded + " ");
            updateCurrentWord("");
            updateRecentTrail("");
            emitCuteToast("success", `⚡ ${scHit.shortcut} → Expanded ✓`);
            return;
          }
        }
        if (prefs.soundProfile !== "off" && !e.repeat && (e.key.length === 1 || e.code === "Backspace" || e.code === "Space")) {
          playKeyboardSound(
            e.code === "Space" ? "space" : e.code === "Backspace" ? "backspace" : "char",
            prefs.soundProfile,
            prefs.soundVolume
          );
        }
        if (!e.repeat && (e.key.length === 1 || e.code === "Backspace")) {
          window.setTimeout(() => updateRecentTrail(getActualTextBeforeCaret(32)), 0);
        }
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
        flashKey("space");
        flashHwHint("Space");
        emitComposedChar(" ", "space");
        return;
      }
      if (e.code === "Backspace") {
        e.preventDefault();
        e.stopPropagation();
        flashKey("backspace");
        triggerSmartBackspace();
        return;
      }
      if (e.code === "Delete" && layoutId === "myanglish") {
        window.setTimeout(() => reconcilePhoneticWithEditor(getActualTextBeforeCaret(96)), 0);
        return;
      }

      const mappedCode = PHYSICAL_CODE_TO_KEY[e.code];
      if (!mappedCode) {
        // Desktop Full-Size Numpad keys (0-9, ., +, -, *, / when NumLock is active)
        const numpadSpec = PHYSICAL_NUMPAD_KEYS[e.code];
        if (numpadSpec) {
          if (numpadSpec.digit && !/^[0-9]$/.test(e.key)) {
            // NumLock is OFF — let browser treat Numpad as Arrow/Home/End navigation
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          const out = numpadSpec.digit ?? numpadSpec.sym ?? e.key;
          flashHwHint(`${numpadSpec.label} → ${out}`);
          emitComposedChar(out, "char");
          return;
        }

        // ANSI / ISO (IntlBackslash) / JIS (IntlYen, IntlRo) / Laptop & Desktop Extra Hardware Keys
        const extraPunct = PHYSICAL_EXTRA_PUNCT[e.code];
        if (extraPunct) {
          e.preventDefault();
          e.stopPropagation();
          const useShift = e.shiftKey || shifted;
          const out = useShift ? extraPunct.shift : extraPunct.base;
          flashHwHint(`${extraPunct.label} → ${out}`);
          emitComposedChar(out, "char");
          if (shifted && !capsLock) setShifted(false);
          return;
        }

        if (layoutId === "myanglish" && (e.key === "'" || e.key === "-" || e.key === "’")) {
          e.preventDefault();
          e.stopPropagation();
          emitComposedChar(e.key, "char");
          return;
        }
        // Flush pending visual mark if user hits an unmapped punctuation key like '-', '/', '\''
        if (compStateRef.current.preBase && e.key.length === 1) {
          const pre = compStateRef.current.preBase;
          updateCompState({ preBase: "" });
          replaceInTarget(0, pre);
        }
        return;
      }

      for (const row of activeLayout.rows) {
        const found = row.find((k) => k.code === mappedCode);
        if (found) {
          e.preventDefault();
          e.stopPropagation();
          const useShift = e.shiftKey || shifted || capsLock;
          const out = useShift ? found.shift : found.base;
          flashKey(found.code);
          flashHwHint(`${e.code.replace(/^Key|^Digit/, "")} → ${out}`);
          emitComposedChar(out, "char");
          if (shifted && !capsLock) setShifted(false);
          return;
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      if (hwHintTimerRef.current) window.clearTimeout(hwHintTimerRef.current);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [
    isActive,
    layoutId,
    prefs.capturePhysical,
    activeLayout,
    shifted,
    capsLock,
    osImeDetected,
    longPressPopup,
    cycleLanguage,
    updatePref,
    emitComposedChar,
    triggerSmartBackspace,
    flashKey,
    getActualTextBeforeCaret,
    handleSelectPhoneticCandidate,
    handleSelectPrediction,
    isSensitiveInput,
    myanglishEngine,
    persistMyanglishLearning,
    prefs.myanglishMode,
    prefs.soundProfile,
    prefs.soundVolume,
    replaceInTarget,
    sellerProfile,
    updateCandNavIdx,
    updateCompState,
    updateCurrentWord,
    updateRecentTrail,
  ]);

  // --- Passive Physical / OS Keyboard Context Sync (Works in Companion Bar & OS Direct Mode!) ---
  useEffect(() => {
    if (!isActive) return;
    let timer: number | null = null;
    const syncCaretContext = () => {
      const selTarget = document.activeElement as HTMLElement | null;
      if (selTarget && (selTarget.closest(".nf-kbd-dock") || selTarget.closest("button"))) return;
      const before = getActualTextBeforeCaret(96);
      if (layoutId === "myanglish") {
        reconcilePhoneticWithEditor(before);
      }
      if (!before) {
        updateCurrentWord("");
        setPrevWord("");
        return;
      }
      // Extract active trailing token + preceding token for live predictions regardless of OS IME
      const tailMatch =
        layoutId === "english" || layoutId === "roman-pali"
          ? before.match(/([A-Za-zÀ-ỹ\u1E00-\u1EFF']+)$/)
          : before.match(/([\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]+)$/);
      const activeTok = tailMatch ? tailMatch[1] : "";
      const beforeActive = activeTok ? before.slice(0, before.length - activeTok.length).trimEnd() : before.trimEnd();
      const prevMatch =
        layoutId === "english" || layoutId === "roman-pali"
          ? beforeActive.match(/([A-Za-zÀ-ỹ\u1E00-\u1EFF']+)$/)
          : beforeActive.match(/([\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]+)$/);
      updateCurrentWord(activeTok.slice(-32));
      setPrevWord(prevMatch ? prevMatch[1].slice(-24) : "");
      updateRecentTrail(before.slice(-32));
      refreshEnglishSentenceContext();
    };
    const scheduleSync = (ev: Event) => {
      const t = ev.target as HTMLElement | null;
      if (t && t.closest(".nf-kbd-dock")) return;
      if (prefs.capturePhysical && layoutId !== "english" && ev.type === "keyup" && !osImeDetected) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(syncCaretContext, 25);
    };
    document.addEventListener("keyup", scheduleSync, true);
    document.addEventListener("input", scheduleSync, true);
    document.addEventListener("pointerup", scheduleSync, true);
    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("keyup", scheduleSync, true);
      document.removeEventListener("input", scheduleSync, true);
      document.removeEventListener("pointerup", scheduleSync, true);
    };
  }, [isActive, prefs.capturePhysical, layoutId, osImeDetected, getActualTextBeforeCaret, reconcilePhoneticWithEditor, updateCurrentWord, updateRecentTrail]);

  const longPressSlidRef = useRef(false);

  const getPopupButtonIdxAtPoint = (clientX: number, clientY: number): number => {
    if (typeof document === "undefined" || !document.elementsFromPoint) return -1;
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const holder = (el as HTMLElement | null)?.closest?.("[data-lp-idx]") as HTMLElement | null;
      if (holder) {
        const parsed = Number(holder.getAttribute("data-lp-idx"));
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
    return -1;
  };

  const commitLongPressSelection = (idx: number, popupSnap = longPressPopup) => {
    if (!popupSnap) return;
    if (popupSnap.kind === "langs" && popupSnap.langItems?.[idx]) {
      const chosenLang = popupSnap.langItems[idx];
      playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
      updateCompState({ preBase: "" });
      updateCurrentWord("");
      updateRecentTrail("");
      setPrevWord("");
      setSymbolLayer("letters");
      setLayoutId(chosenLang.id);
      setLongPressPopup(null);
      emitCuteToast("info", `Language: ${chosenLang.label}`);
      return;
    }
    const ch = popupSnap.chars[idx];
    if (ch) {
      emitComposedChar(ch, "char");
      if (shifted && !capsLock) setShifted(false);
      setLongPressPopup(null);
    }
  };

  // Close open long-press popup if tapping anywhere outside it
  useEffect(() => {
    if (!longPressPopup) return;
    const closeOutside = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest?.(".nf-kbd-longpress-pop")) return;
      setLongPressPopup(null);
    };
    const t = window.setTimeout(() => {
      window.addEventListener("pointerdown", closeOutside, true);
    }, 40);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", closeOutside, true);
    };
  }, [longPressPopup]);

  // --- Touch/Mouse Key Press (0ms audio + Long-Press Picker + Slide-to-Select + Desktop Right-Click) ---
  const openVariantsForKey = (targetEl: HTMLButtonElement, keySpec: KeySpec) => {
    const variants = keySpec.alts && keySpec.alts.length > 0 ? keySpec.alts : null;
    if (!variants) return;
    const rect = targetEl.getBoundingClientRect();
    const estW = Math.min(360, variants.length * 44 + 44);
    const clampedX = Math.max(
      estW / 2 + 10,
      Math.min(window.innerWidth - estW / 2 - 10, rect.left + rect.width / 2)
    );
    longPressTriggeredRef.current = true;
    longPressSlidRef.current = false;
    longPressActiveIdxRef.current = 0;
    setLongPressActiveIdx(0);
    setHoldingKeyCode(null);
    playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
    setLongPressPopup({
      kind: "chars",
      code: keySpec.code,
      chars: variants,
      x: clampedX,
      y: Math.max(52, rect.top - 56),
    });
  };

  const handleKeyPointerDown = (e: React.PointerEvent<HTMLButtonElement>, keySpec: KeySpec) => {
    if (e.button === 2) return; // Handled cleanly by onContextMenu for desktop right-click
    e.preventDefault();
    unlockKeyboardAudio();
    playKeyboardSound("char", prefs.soundProfile, prefs.soundVolume);
    flashKey(keySpec.code);
    longPressTriggeredRef.current = false;
    longPressSlidRef.current = false;
    longPressOriginRef.current = { x: e.clientX, y: e.clientY };
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);

    const variants = keySpec.alts && keySpec.alts.length > 0 ? keySpec.alts : null;
    if (variants) {
      const btnEl = e.currentTarget;
      try {
        btnEl.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore on synthetic events
      }
      setHoldingKeyCode(keySpec.code);
      longPressTimerRef.current = window.setTimeout(() => {
        openVariantsForKey(btnEl, keySpec);
      }, 265);
    }
  };

  const handleKeyPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (longPressTriggeredRef.current) {
      const hitIdx = getPopupButtonIdxAtPoint(e.clientX, e.clientY);
      if (hitIdx >= 0) {
        longPressSlidRef.current = true;
        if (longPressActiveIdxRef.current !== hitIdx) {
          longPressActiveIdxRef.current = hitIdx;
          setLongPressActiveIdx(hitIdx);
        }
      }
      return;
    }
    if (longPressTimerRef.current && longPressOriginRef.current) {
      const dx = e.clientX - longPressOriginRef.current.x;
      const dy = e.clientY - longPressOriginRef.current.y;
      // Tolerate 28px of natural finger-pad wobble without cancelling press-and-hold!
      if (Math.hypot(dx, dy) > 28) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
        setHoldingKeyCode(null);
      }
    }
  };

  const handleKeyPointerUp = (e: React.PointerEvent<HTMLButtonElement>, keySpec: KeySpec) => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setHoldingKeyCode(null);
    longPressOriginRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      const hitIdx = getPopupButtonIdxAtPoint(e.clientX, e.clientY);
      if (hitIdx >= 0 || longPressSlidRef.current) {
        const pickIdx = hitIdx >= 0 ? hitIdx : longPressActiveIdxRef.current;
        if (pickIdx >= 0) {
          commitLongPressSelection(pickIdx);
        }
      }
      longPressSlidRef.current = false;
      return;
    }
    const ch = shifted || capsLock ? keySpec.shift : keySpec.base;
    let finalOut = ch;
    // Adaptive Touch Correction: record subtle normalized tap center delta & rescue extreme edge slips
    if (prefs.adaptiveTouch && !prefs.incognito && !isSensitiveInput && e.clientX > 0 && e.clientY > 0) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width > 12 && rect.height > 12) {
        const normDx = (e.clientX - (rect.left + rect.width / 2)) / rect.width;
        const normDy = (e.clientY - (rect.top + rect.height / 2)) / rect.height;
        const nextCal = recordKeyTapDelta(touchCalibration, keySpec.code, normDx, normDy);
        setTouchCalibration(nextCal);
        if (Math.random() < 0.25) saveTouchCalibration(nextCal);
        // Find adjacent keys in the current row for edge-slip rescue
        for (const r of activeLayout.rows) {
          const idx = r.findIndex((x) => x.code === keySpec.code);
          if (idx >= 0) {
            const leftK = idx > 0 ? r[idx - 1] : undefined;
            const rightK = idx < r.length - 1 ? r[idx + 1] : undefined;
            const resolved = resolveTouchCorrectedChar(
              ch,
              normDx,
              {
                leftChar: leftK ? (shifted || capsLock ? leftK.shift : leftK.base) : undefined,
                rightChar: rightK ? (shifted || capsLock ? rightK.shift : rightK.base) : undefined,
              },
              touchCalibration[keySpec.code]
            );
            finalOut = resolved.char;
            break;
          }
        }
      }
    }
    // skipSound=true because tactile click already played on pointerDown with 0ms latency!
    emitComposedChar(finalOut, "char", true);
    if (shifted && !capsLock) setShifted(false);
  };

  const handleKeyContextMenu = (e: React.MouseEvent<HTMLButtonElement>, keySpec: KeySpec) => {
    if (!keySpec.alts || keySpec.alts.length === 0) return;
    e.preventDefault();
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setHoldingKeyCode(null);
    openVariantsForKey(e.currentTarget, keySpec);
  };

  const cancelLongPressTimer = () => {
    if (longPressTriggeredRef.current) return;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setHoldingKeyCode(null);
  };

  // Spacebar Long-Press Language Switcher
  const handleSpacePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button === 2) return;
    e.preventDefault();
    unlockKeyboardAudio();
    spaceHoldTriggeredRef.current = false;
    if (spaceHoldTimerRef.current) window.clearTimeout(spaceHoldTimerRef.current);
    const rect = e.currentTarget.getBoundingClientRect();
    spaceHoldTimerRef.current = window.setTimeout(() => {
      spaceHoldTriggeredRef.current = true;
      playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
      const langItems = visibleKeyboards.map((kb) => ({
        id: kb.id,
        label: kb.nativeLabel,
        badge: kb.shortTag,
      }));
      const activeI = Math.max(0, langItems.findIndex((x) => x.id === layoutId));
      longPressActiveIdxRef.current = activeI;
      setLongPressActiveIdx(activeI);
      setLongPressPopup({
        kind: "langs",
        code: "space",
        chars: langItems.map((l) => l.badge),
        langItems,
        x: Math.max(160, Math.min(window.innerWidth - 160, rect.left + rect.width / 2)),
        y: Math.max(52, rect.top - 58),
      });
    }, 320);
  };

  const handleSpacePointerUp = () => {
    if (spaceHoldTimerRef.current) {
      window.clearTimeout(spaceHoldTimerRef.current);
      spaceHoldTimerRef.current = null;
    }
    if (spaceHoldTriggeredRef.current) {
      spaceHoldTriggeredRef.current = false;
      return;
    }
    emitComposedChar(" ", "space");
  };

  const cancelSpaceHold = () => {
    if (spaceHoldTimerRef.current) {
      window.clearTimeout(spaceHoldTimerRef.current);
      spaceHoldTimerRef.current = null;
    }
  };

  // Drag Floating Keyboard window cleanly anywhere on screen
  const startDragFloating = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefs.formFactor !== "floating") return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...floatPos };
    const onMove = (ev: PointerEvent) => {
      setFloatPos({
        x: Math.max(8, Math.min(window.innerWidth - 300, orig.x + (ev.clientX - startX))),
        y: Math.max(44, Math.min(window.innerHeight - 120, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // Add custom word to local IndexedDB personal dictionary
  const handleAddCustomWord = async () => {
    const clean = newDictWord.trim();
    if (!clean) return;
    const id = `${layoutId}::${clean}`;
    try {
      await studioDb.personalDictionary.put({
        id,
        lang: layoutId,
        word: clean,
        freq: 25,
        custom: true,
        updatedAt: Date.now(),
      });
      setNewDictWord("");
      await reloadPersonalDict();
      emitCuteToast("success", `Added "${clean}" to Personal Dictionary ✓`);
    } catch {
      emitCuteToast("error", "Could not save word to local dictionary");
    }
  };

  // Save custom key override in Layout Editor
  const handleSaveKeyOverride = () => {
    if (!editingKeyCode) return;
    const altsList = editAltsVal
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setPrefs((prev) => ({
      ...prev,
      customOverrides: {
        ...prev.customOverrides,
        [activeLayout.id]: {
          ...(prev.customOverrides[activeLayout.id] || {}),
          [editingKeyCode]: {
            base: editBaseVal || undefined,
            shift: editShiftVal || undefined,
            alts: altsList.length > 0 ? altsList : undefined,
          },
        },
      },
    }));
    setEditingKeyCode(null);
    emitCuteToast("success", `Updated key "${editingKeyCode.toUpperCase()}" on ${activeLayout.name} ✓`);
  };

  if (!isActive) return null;

  const showFullGrid = (open && !minimized) || activeTray === "content-writer";

  // Open any Modular Domain Mode cleanly
  const openKeyboardMode = (modeId: KeyboardModeId) => {
    setShowSettings(false);
    if (modeId === "seller") {
      setActiveTray((t) => (t === "seller" ? "none" : "seller"));
      return;
    }
    if (modeId === "content_writer") {
      setMinimized(false);
      setActiveTray((t) => (t === "content-writer" ? "none" : "content-writer"));
      return;
    }
    setDomainCatFilter("all");
    if (activeTray === "domain" && activeDomainMode === modeId) {
      setActiveTray("none");
    } else {
      setActiveDomainMode(modeId);
      setActiveTray("domain");
    }
  };

  const toggleModeEnabled = (modeId: KeyboardModeId) => {
    setPrefs((prev) => {
      const exists = prev.enabledModes.includes(modeId);
      const next = exists
        ? prev.enabledModes.filter((id) => id !== modeId)
        : [...prev.enabledModes, modeId];
      return { ...prev, enabledModes: next };
    });
  };

  const applyToolbarTier = (tier: KeyboardToolbarTier) => {
    setPrefs((prev) => ({
      ...prev,
      toolbarTier: tier,
      customToolbarTools: TOOLBAR_TIER_PRESETS[tier].tools,
    }));
    emitCuteToast("success", `Toolbar switched to ${TOOLBAR_TIER_PRESETS[tier].labelEn} Mode ✓`);
  };

  const toggleCustomToolbarTool = (toolId: ToolbarToolId) => {
    setPrefs((prev) => {
      const cur = prev.customToolbarTools || [];
      const exists = cur.includes(toolId);
      const next = exists ? cur.filter((x) => x !== toolId) : [...cur, toolId];
      return { ...prev, customToolbarTools: next.length > 0 ? next : ["emoji"] };
    });
  };

  const openTranslateWithContext = () => {
    const live = getActualTextBeforeCaret(160).trim() || sentenceContextText.trim();
    if (live && !transInputText.trim()) setTransInputText(live);
    setActiveTray((t) => (t === "translate" ? "none" : "translate"));
    setShowSettings(false);
  };

  const handleRunTranslation = async (overrideSrc?: string) => {
    const src = (overrideSrc ?? transInputText).trim();
    if (!src) return;
    setTransBusy(true);
    try {
      const res = await translateKeyboardText(src, transSourceLang, transTargetLang);
      setTransOutputText(res.translated);
      setTransStatus(res.mode === "google-live" ? "🌐 Google Translate" : "📦 Offline Mini Dictionary");
    } finally {
      setTransBusy(false);
    }
  };

  const handleRunWebOcrFile = async (fileOrBlob: File | Blob | string) => {
    setOcrBusy(true);
    setOcrProgress(5);
    setOcrStatus("Initializing offline OCR engine…");
    try {
      const txt = await runWebOfflineOcr(fileOrBlob, ocrLang, (st, pct) => {
        setOcrStatus(st);
        setOcrProgress(pct);
      });
      setOcrResultText(txt);
      setOcrStatus(txt ? "Scan complete ✓" : "No readable text found");
    } catch {
      setOcrStatus("OCR could not scan this image");
    } finally {
      setOcrBusy(false);
    }
  };

  const runKeyboardToolAction = (toolId: ToolbarToolId) => {
    setShowSettings(false);
    switch (toolId) {
      case "copy":
        void handleKeyboardCopy();
        return;
      case "paste":
        void handleKeyboardPaste();
        return;
      case "clipboard": {
        const next = activeTray === "clipboard" ? "none" : "clipboard";
        setActiveTray(next);
        if (next === "clipboard") void checkExternalClipboard(true);
        return;
      }
      case "emoji":
        setActiveTray((t) => (t === "emoji" ? "none" : "emoji"));
        return;
      case "translate":
        openTranslateWithContext();
        return;
      case "ocr":
        setActiveTray((t) => (t === "ocr" ? "none" : "ocr"));
        return;
      case "calculator":
        setActiveTray((t) => (t === "calculator" ? "none" : "calculator"));
        return;
      case "vault":
        setActiveTray((t) => (t === "vault" ? "none" : "vault"));
        return;
      case "pali":
        setUniversalTab("pali");
        setActiveTray((t) => (t === "universal" ? "none" : "universal"));
        return;
      case "grammar":
        refreshEnglishSentenceContext();
        setActiveTray((t) => (t === "english-grammar" ? "none" : "english-grammar"));
        return;
      case "myanmar_assist":
        setActiveTray((t) => (t === "myanmar-assistant" ? "none" : "myanmar-assistant"));
        return;
      case "fancy_vault":
        setActiveTray((t) => (t === "fancy-vault" ? "none" : "fancy-vault"));
        return;
      case "modes":
        setActiveTray((t) => (t === "modes" ? "none" : "modes"));
        return;
      case "incognito": {
        const next = !prefs.incognito;
        updatePref("incognito", next);
        emitCuteToast(
          "info",
          next
            ? "🕶️ Incognito Mode ON — Learning, bigrams, touch tracking & clipboard history paused"
            : "🌐 Incognito Mode OFF"
        );
        return;
      }
    }
  };

  const nextLangIndex =
    (visibleKeyboards.findIndex((k) => k.id === activeLayout.id) + 1) % visibleKeyboards.length;
  const nextLang = visibleKeyboards[nextLangIndex];

  const isSplit = prefs.formFactor === "split";
  const isFloating = prefs.formFactor === "floating";
  const isOneHand = prefs.formFactor === "onehand-left" || prefs.formFactor === "onehand-right";

  // Helper to render a single letter key button (with visible long-press hint, hold ring, right-click & slide-to-select)
  const renderLetterKey = (k: KeySpec) => {
    const primary = shifted || capsLock ? k.shift : k.base;
    const secondary = shifted || capsLock ? k.base : k.shift;
    const isPressed = pressedCode === k.code;
    const isHolding = holdingKeyCode === k.code;
    const alts = k.alts || [];
    const hasAlts = alts.length > 0;
    const extraAltsHint = alts.filter((a) => a !== primary && a !== secondary).slice(0, 2).join(" ");
    return (
      <button
        key={k.code}
        type="button"
        data-key-code={k.code}
        className={`nf-kbd-key ${isPressed ? "pressed" : ""} ${isHolding ? "holding" : ""} ${hasAlts ? "has-alts" : ""}`}
        onPointerDown={(e) => handleKeyPointerDown(e, k)}
        onPointerMove={handleKeyPointerMove}
        onPointerUp={(e) => handleKeyPointerUp(e, k)}
        onPointerLeave={cancelLongPressTimer}
        onPointerCancel={cancelLongPressTimer}
        onContextMenu={(e) => handleKeyContextMenu(e, k)}
        title={`${primary} (Shift: ${secondary})${hasAlts ? ` · Hold / Right-click: ${alts.join(" ")}` : ""}`}
      >
        {hasAlts && (
          <span className="nf-kbd-alt-hint" aria-hidden="true">
            {extraAltsHint || "⋯"}
          </span>
        )}
        <span className="nf-kbd-key-main">{primary}</span>
        <span className="nf-kbd-key-sub">{secondary}</span>
      </button>
    );
  };

  const viewportTier =
    viewportSize.w <= 640
      ? "mobile"
      : viewportSize.w <= 980
      ? "tablet"
      : viewportSize.w <= 1320
      ? "laptop"
      : "desktop";
  const effectiveScale = prefs.largeMode ? Math.max(1.22, prefs.sizeScale) : prefs.sizeScale;
  const dockStyle: React.CSSProperties = {
    ["--kbd-scale" as string]: String(effectiveScale),
    maxWidth: viewportSize.w <= 640 ? "calc(100vw - 8px)" : "calc(100vw - 16px)",
    ...(isFloating
      ? {
          left: Math.max(8, Math.min(floatPos.x, Math.max(8, viewportSize.w - Math.min(560, viewportSize.w - 16) - 8))),
          top: Math.max(44, Math.min(floatPos.y, Math.max(44, viewportSize.h - 140))),
          right: "auto",
          bottom: "auto",
        }
      : {}),
  };

  return (
    <section
      className={`nf-kbd-dock form-${prefs.formFactor} vp-${viewportTier} theme-${prefs.themeVariant} key-shape-${prefs.keyShape} ${prefs.largeMode ? "is-large-mode" : ""} ${prefs.incognito ? "is-incognito" : ""} ${minimized ? "is-minimized" : ""} ${isCompactCompanion ? "is-companion" : ""}`}
      style={dockStyle}
      aria-label="Neko Multilingual Keyboard Engine"
      onPointerDown={() => {
        unlockKeyboardAudio();
      }}
    >
      {/* Long-Press Floating Character Variants & Language Switcher Popover (Portal to document.body for exact viewport coords) */}
      {longPressPopup &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={`nf-kbd-longpress-pop ${longPressPopup.kind === "langs" ? "is-langs" : ""}`}
            style={{ left: longPressPopup.x, top: longPressPopup.y }}
            role="menu"
            aria-label={longPressPopup.kind === "langs" ? "Switch Language" : "Character Variants"}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {longPressPopup.kind === "langs" && longPressPopup.langItems
              ? longPressPopup.langItems.map((langItem, idx) => (
                  <button
                    key={langItem.id}
                    type="button"
                    data-lp-idx={idx}
                    className={`nf-kbd-lp-btn is-lang ${
                      langItem.id === layoutId || longPressActiveIdx === idx ? "is-highlighted" : ""
                    }`}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => commitLongPressSelection(idx, longPressPopup)}
                  >
                    {idx < 9 && <span className="nf-kbd-lp-num">{idx + 1}</span>}
                    <span>{langItem.label}</span>
                  </button>
                ))
              : longPressPopup.chars.map((ch, idx) => (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    data-lp-idx={idx}
                    className={`nf-kbd-lp-btn ${longPressActiveIdx === idx ? "is-highlighted" : ""}`}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => commitLongPressSelection(idx, longPressPopup)}
                  >
                    {idx < 9 && <span className="nf-kbd-lp-num">{idx + 1}</span>}
                    <span>{ch}</span>
                  </button>
                ))}
            <button
              type="button"
              className="nf-kbd-lp-close"
              onClick={() => setLongPressPopup(null)}
              aria-label="Close variants"
            >
              <X size={12} />
            </button>
          </div>,
          document.body
        )}

      {/* Top Chrome Bar: Drag Grip (Floating) + Language Tabs + Quick Controls */}
      <div className="nf-kbd-head" onPointerDown={startDragFloating}>
        <div className="nf-kbd-title">
          {isFloating ? <GripHorizontal size={15} className="nf-kbd-drag-ico" /> : <Keyboard size={14} />}
          <span className="nf-kbd-active-pill">{activeLayout.nativeLabel}</span>
          <span className="nf-kbd-script-tag" title="Language-aware Unicode isolation active">
            {activeLayout.scriptBadge}
          </span>
          {activeLayout.id === "myanmar3" && (
            <button
              type="button"
              className="nf-kbd-method-pill"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                const order: MyanmarInputMethod[] = ["hybrid", "visual", "logical"];
                const next = order[(order.indexOf(prefs.myanmarMethod) + 1) % order.length];
                updatePref("myanmarMethod", next);
                updateCompState({ preBase: "" });
                emitCuteToast(
                  "info",
                  next === "hybrid"
                    ? "⚡ Smart Hybrid (Auto Cross-Syllable Protection + CLDR)"
                    : next === "visual"
                    ? "✍️ Visual CLDR (◌ေ / ◌ြ အရင်ရိုက်စနစ် — မြန်မာကလေ မှန်ကန်စွာ စီပေးသည်)"
                    : "🔤 Strict Unicode (Pure Myanmar3 Logical Order)"
                );
              }}
              title="Switch Myanmar typing method: Smart Hybrid · Visual CLDR (◌ေ/◌ြ) · Strict Unicode"
            >
              {prefs.myanmarMethod === "hybrid"
                ? "⚡ Hybrid"
                : prefs.myanmarMethod === "visual"
                ? "✍️ Visual ◌ေ"
                : "🔤 Strict Uni"}
            </button>
          )}
          <button
            type="button"
            className={`nf-kbd-method-pill ${prefs.capturePhysical ? "is-hw-on" : "is-hw-os"}`}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !prefs.capturePhysical;
              updatePref("capturePhysical", next);
              setOsImeDetected(false);
              emitCuteToast(
                "info",
                next
                  ? "⌨️ HW KeyMap ON · Hardware keyboard maps to active layout (Ctrl+Space switches language)"
                  : "🌐 OS Keyboard Direct · Your system keyboard passes straight through + live suggestions"
              );
            }}
            title="Physical Keyboard Connection Mode (Ctrl+Shift+M): HW KeyMap maps hardware keys to Myanmar/Pāḷi/Shan; OS Direct lets your system IME type directly"
          >
            {osImeDetected && prefs.capturePhysical
              ? "🌐 OS IME Auto"
              : prefs.capturePhysical
              ? "⌨️ HW: KeyMap"
              : "🌐 HW: OS"}
          </button>
        </div>

        <div className="nf-kbd-tabs" role="tablist">
          {visibleKeyboards.map((kb) => (
            <button
              key={kb.id}
              type="button"
              role="tab"
              aria-selected={kb.id === activeLayout.id}
              className={`nf-kbd-tab ${kb.id === activeLayout.id ? "active" : ""}`}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
                updateCompState({ preBase: "" });
                updateCurrentWord("");
                updateRecentTrail("");
                setPrevWord("");
                setSymbolLayer("letters");
                setLayoutId(kb.id);
              }}
            >
              {kb.shortTag}
            </button>
          ))}
        </div>

        <div className="nf-kbd-actions" role="toolbar" aria-label="Keyboard Quick Toolbar">
          {/* Gboard-style All Tools Launcher Button */}
          <button
            type="button"
            className={`nf-kbd-mode-pill nf-kbd-alltools-btn ${activeTray === "all-tools" ? "active" : ""}`}
            aria-pressed={activeTray === "all-tools"}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              setActiveTray((t) => (t === "all-tools" ? "none" : "all-tools"));
              setShowSettings(false);
            }}
            title={`All Tools & Tier Modes (${TOOLBAR_TIER_PRESETS[prefs.toolbarTier].labelEn})`}
            aria-label="All Tools"
          >
            <LayoutGrid size={13} />
            <span className="nf-kbd-mode-pill-lbl">Tools</span>
          </button>

          {/* Clean Tiered / Customizable Toolbar Icons */}
          {(prefs.customToolbarTools || TOOLBAR_TIER_PRESETS.student.tools).slice(0, 7).map((toolId) => {
            const meta = ALL_KEYBOARD_TOOLS_CATALOG.find((x) => x.id === toolId);
            if (!meta) return null;
            const isOn =
              (toolId === "clipboard" && activeTray === "clipboard") ||
              (toolId === "emoji" && activeTray === "emoji") ||
              (toolId === "translate" && activeTray === "translate") ||
              (toolId === "ocr" && activeTray === "ocr") ||
              (toolId === "calculator" && activeTray === "calculator") ||
              (toolId === "vault" && activeTray === "vault") ||
              (toolId === "pali" && activeTray === "universal") ||
              (toolId === "grammar" && activeTray === "english-grammar") ||
              (toolId === "myanmar_assist" && activeTray === "myanmar-assistant") ||
              (toolId === "fancy_vault" && activeTray === "fancy-vault") ||
              (toolId === "modes" && activeTray === "modes") ||
              (toolId === "incognito" && prefs.incognito);
            return (
              <button
                key={toolId}
                type="button"
                className={`nf-kbd-mini-btn ${isOn ? "active" : ""} ${toolId === "incognito" && prefs.incognito ? "is-incognito-btn" : ""}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => runKeyboardToolAction(toolId)}
                aria-label={meta.labelEn}
                title={`${meta.labelEn} · ${meta.labelMy}`}
              >
                {toolId === "copy" ? (
                  <Copy size={13} />
                ) : toolId === "paste" ? (
                  <ClipboardPaste size={13} />
                ) : toolId === "clipboard" ? (
                  <ClipboardList size={13} />
                ) : toolId === "emoji" ? (
                  <Smile size={14} />
                ) : toolId === "translate" ? (
                  <Languages size={13} />
                ) : toolId === "ocr" ? (
                  <Camera size={13} />
                ) : toolId === "calculator" ? (
                  <Calculator size={13} />
                ) : toolId === "myanmar_assist" ? (
                  <Wand2 size={13} />
                ) : toolId === "incognito" ? (
                  <EyeOff size={13} />
                ) : (
                  <span style={{ fontSize: 13, lineHeight: 1 }}>{meta.icon}</span>
                )}
              </button>
            );
          })}

          {/* Dynamically Pinned Modular Modes (Max 2 on main strip to keep bar uncluttered) */}
          {prefs.enabledModes.slice(0, 2).map((mId) => {
            const meta = KEYBOARD_MODE_CATALOG.find((x) => x.id === mId);
            if (!meta) return null;
            const isModeActive =
              (mId === "seller" && activeTray === "seller") ||
              (mId === "content_writer" && activeTray === "content-writer") ||
              (mId !== "seller" && mId !== "content_writer" && activeTray === "domain" && activeDomainMode === mId);
            return (
              <button
                key={mId}
                type="button"
                className={`nf-kbd-mode-pill ${isModeActive ? "active" : ""}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => openKeyboardMode(mId)}
                aria-label={meta.nameEn}
                title={`${meta.nameEn} · ${meta.nameMy}`}
              >
                <span>{meta.icon}</span>
                <span className="nf-kbd-mode-pill-lbl">{meta.nameEn.split(" ")[0]}</span>
              </button>
            );
          })}

          <button
            type="button"
            className={`nf-kbd-mini-btn ${showSettings ? "active" : ""}`}
            aria-pressed={showSettings}
            onClick={() => {
              setShowSettings((v) => {
                if (!v) setActiveTray("none");
                return !v;
              });
            }}
            title="Settings · Themes · Emoji Skin/Gender · Input Method · Dictionary"
            aria-label="Keyboard Settings"
          >
            <Settings size={13} />
          </button>
          <button
            type="button"
            className="nf-kbd-mini-btn"
            onClick={() => {
              if (isCompactCompanion && onOpenFull) {
                setMinimized(false);
                onOpenFull();
              } else {
                setMinimized((v) => !v);
              }
            }}
            title={
              !showFullGrid
                ? "Expand Full Keyboard (ကီးဘုတ်အပြည့်ဖွင့်ရန်)"
                : "Minimize to Companion Prediction Bar (Physical Keyboard + Suggestions)"
            }
          >
            {!showFullGrid ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
          </button>
          <button
            type="button"
            className="nf-kbd-mini-btn"
            onClick={onClose}
            title={isCompactCompanion ? "Hide Companion Bar" : "Collapse / Close Keyboard"}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Inline Keyboard Settings, Layout Customizer & Local Personal Dictionary Drawer */}
      {showSettings && !minimized && (
        <div className="nf-kbd-settings-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-set-tabs">
            <button
              type="button"
              className={settingsTab === "languages" ? "active" : ""}
              onClick={() => setSettingsTab("languages")}
            >
              <Globe size={12} /> Languages
            </button>
            <button
              type="button"
              className={settingsTab === "privacy" ? "active" : ""}
              onClick={() => setSettingsTab("privacy")}
            >
              <Lock size={12} /> Privacy &amp; Voice
            </button>
            <button
              type="button"
              className={settingsTab === "dictionary" ? "active" : ""}
              onClick={() => setSettingsTab("dictionary")}
            >
              <BookA size={12} /> Dictionary
            </button>
            <button
              type="button"
              className={settingsTab === "layout" ? "active" : ""}
              onClick={() => setSettingsTab("layout")}
            >
              <Sliders size={12} /> Custom Keys
            </button>
            <button
              type="button"
              className={settingsTab === "appearance" ? "active" : ""}
              onClick={() => setSettingsTab("appearance")}
            >
              <Palette size={12} /> Liquid Glass &amp; Size
            </button>
            <button
              type="button"
              className="nf-kbd-mini-btn"
              style={{ marginLeft: "auto" }}
              onClick={() => setShowSettings(false)}
            >
              <X size={13} />
            </button>
          </div>

          {settingsTab === "privacy" && (
            <div className="nf-kbd-set-body">
              <div className="nf-kbd-privacy-bar">
                <ShieldCheck size={14} />
                <span>
                  <strong>Privacy Architecture:</strong> Password &amp; Payment fields automatically pause Personal Learning, Bigrams, and Clipboard tracking.
                  {isSensitiveInput ? " (🔒 Active Sensitive Field Detected)" : ""}
                </span>
              </div>

              <div className="nf-kbd-set-row inline">
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.incognito}
                    onChange={(e) => updatePref("incognito", e.target.checked)}
                  />
                  <strong>🕶️ Incognito Mode (Personal Learning &amp; Clipboard History အားလုံး ခေတ္တရပ်နားရန်)</strong>
                </label>
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.adaptiveTouch}
                    onChange={(e) => updatePref("adaptiveTouch", e.target.checked)}
                  />
                  <span>🎯 Adaptive Touch Correction (လက်ချောင်းနှိပ်တတ်ပုံအလိုက် အမှားလျှော့ချစနစ်)</span>
                </label>
                {Object.keys(touchCalibration).length > 0 && (
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={() => {
                      resetTouchCalibration();
                      setTouchCalibration({});
                      emitCuteToast("info", "Adaptive Touch Calibration reset ✓");
                    }}
                  >
                    <RotateCcw size={11} /> Reset Calibration ({Object.keys(touchCalibration).length} keys)
                  </button>
                )}
              </div>

              <div className="nf-kbd-set-row">
                <strong>🗑️ Clipboard Auto-Delete (သိမ်းဆည်းမှု သက်တမ်းသတ်မှတ်ရန် · OTP/Password အလိုအလျောက် ကာကွယ်ပြီး):</strong>
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["15m", "15 Minutes"],
                      ["1h", "1 Hour"],
                      ["24h", "24 Hours"],
                      ["never", "Manual Only"],
                    ] as Array<[ClipboardTtlOption, string]>
                  ).map(([ttl, lbl]) => (
                    <button
                      key={ttl}
                      type="button"
                      className={prefs.clipboardTtl === ttl ? "active" : ""}
                      onClick={() => {
                        updatePref("clipboardTtl", ttl);
                        void reloadClipboard();
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-voice-privacy-card">
                <Mic size={14} />
                <div>
                  <strong>Voice Input Processing Mode (အသံဖြင့်စာရိုက်စနစ်):</strong>
                  <p>
                    Desktop App (macOS Tauri Native) တွင် Supported ဘာသာစကားများကို <strong>🔒 Offline On-Device (100% Local)</strong> ဖြင့် အသုံးပြုနိုင်ပြီး၊ Browser / Web Speech API တွင် <strong>🌐 Online Cloud Speech Recognition</strong> ဖြင့် လုပ်ဆောင်ပါသည်။
                  </p>
                </div>
              </div>
            </div>
          )}

          {settingsTab === "languages" && (
            <div className="nf-kbd-set-body">
              <div className="nf-kbd-set-row">
                <strong>မြန်မာစာရိုက်နည်းစနစ် (Myanmar Input Method):</strong>
                <div className="nf-kbd-seg">
                  <button
                    type="button"
                    className={prefs.myanmarMethod === "hybrid" ? "active" : ""}
                    onClick={() => updatePref("myanmarMethod", "hybrid")}
                  >
                    ⚡ Smart Hybrid (Recommended)
                  </button>
                  <button
                    type="button"
                    className={prefs.myanmarMethod === "visual" ? "active" : ""}
                    onClick={() => updatePref("myanmarMethod", "visual")}
                  >
                    ✍️ Visual CLDR (◌ေ/◌ြ အရင်ရိုက်)
                  </button>
                  <button
                    type="button"
                    className={prefs.myanmarMethod === "logical" ? "active" : ""}
                    onClick={() => updatePref("myanmarMethod", "logical")}
                  >
                    🔤 Strict Unicode (Myanmar3)
                  </button>
                </div>
              </div>

              <div className="nf-kbd-set-row">
                <strong>Emoji Skin Tone &amp; Gender Variations (အီမိုဂျီ အသားအရောင်နှင့် ကျား/မ ပုံစံ):</strong>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <div className="nf-kbd-seg">
                    {EMOJI_SKIN_TONE_OPTIONS.map((st) => (
                      <button
                        key={st.label}
                        type="button"
                        className={prefs.emojiSkinTone === st.id ? "active" : ""}
                        onClick={() => updatePref("emojiSkinTone", st.id)}
                        title={st.label}
                      >
                        {st.preview}
                      </button>
                    ))}
                  </div>
                  <div className="nf-kbd-seg">
                    {EMOJI_GENDER_OPTIONS.map((gp) => (
                      <button
                        key={gp.id}
                        type="button"
                        className={prefs.emojiGender === gp.id ? "active" : ""}
                        onClick={() => updatePref("emojiGender", gp.id)}
                      >
                        {gp.icon} {gp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="nf-kbd-set-row">
                <strong>ဘာသာစကားများ ပြ/ဖျောက်ရန် (Show / Hide Languages):</strong>
                <div className="nf-kbd-lang-grid">
                  {MULTILINGUAL_KEYBOARDS.map((kb) => {
                    const isHidden = prefs.hiddenLangs.includes(kb.id);
                    return (
                      <button
                        key={kb.id}
                        type="button"
                        className={`nf-kbd-lang-toggle ${isHidden ? "is-hidden" : ""}`}
                        onClick={() => {
                          if (!isHidden && visibleKeyboards.length <= 1) {
                            emitCuteToast("info", "Keep at least 1 language visible");
                            return;
                          }
                          const next = isHidden
                            ? prefs.hiddenLangs.filter((id) => id !== kb.id)
                            : [...prefs.hiddenLangs, kb.id];
                          updatePref("hiddenLangs", next);
                        }}
                      >
                        {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                        <span>{kb.nativeLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="nf-kbd-set-row inline">
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.autoCorrect}
                    onChange={(e) => updatePref("autoCorrect", e.target.checked)}
                  />
                  <span>✨ Auto-Correct spelling on Space (မြန်မာ + English)</span>
                </label>
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.velthuisPali}
                    onChange={(e) => updatePref("velthuisPali", e.target.checked)}
                  />
                  <span>Velthuis Roman Pāḷi (aa→ā, .t→ṭ, ~n→ñ)</span>
                </label>
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.largeMode}
                    onChange={(e) => updatePref("largeMode", e.target.checked)}
                  />
                  <span>👵 Large Keyboard Mode (သက်ကြီးရွယ်အို / စာလုံးကြီး)</span>
                </label>
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.suppressOsKeyboard}
                    onChange={(e) => updatePref("suppressOsKeyboard", e.target.checked)}
                  />
                  <span>Hide Tablet/iPad built-in OS Keyboard while open</span>
                </label>
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.capturePhysical}
                    onChange={(e) => updatePref("capturePhysical", e.target.checked)}
                  />
                  <span>Map Laptop Physical Keyboard to active layout</span>
                </label>
              </div>
            </div>
          )}

          {settingsTab === "layout" && (
            <div className="nf-kbd-set-body">
              <div className="nf-kbd-set-row inline">
                <span>
                  Editing <strong>{activeLayout.nativeLabel}</strong> — click any key below to customize Base, Shift &amp; Long-Press characters:
                </span>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    setPrefs((p) => {
                      const next = { ...p.customOverrides };
                      delete next[activeLayout.id];
                      return { ...p, customOverrides: next };
                    });
                    setEditingKeyCode(null);
                    emitCuteToast("info", `Reset ${activeLayout.name} layout to default ✓`);
                  }}
                >
                  <RotateCcw size={12} /> Reset Layout
                </button>
              </div>
              <div className="nf-kbd-edit-chips">
                {activeLayout.rows.flat().map((k) => (
                  <button
                    key={k.code}
                    type="button"
                    className={`nf-kbd-edit-chip ${editingKeyCode === k.code ? "active" : ""}`}
                    onClick={() => {
                      setEditingKeyCode(k.code);
                      setEditBaseVal(k.base);
                      setEditShiftVal(k.shift);
                      setEditAltsVal((k.alts || []).join(" "));
                    }}
                  >
                    <small>{k.code.toUpperCase()}</small> {k.base}
                  </button>
                ))}
              </div>
              {editingKeyCode && (
                <div className="nf-kbd-key-editor-form">
                  <label>
                    Base
                    <input value={editBaseVal} onChange={(e) => setEditBaseVal(e.target.value)} />
                  </label>
                  <label>
                    Shift
                    <input value={editShiftVal} onChange={(e) => setEditShiftVal(e.target.value)} />
                  </label>
                  <label style={{ flex: 2 }}>
                    Long-Press Variants (space separated)
                    <input
                      value={editAltsVal}
                      onChange={(e) => setEditAltsVal(e.target.value)}
                      placeholder="e.g. ္က ခ ဂ ဃ"
                    />
                  </label>
                  <button type="button" className="nf-dd-btn primary" onClick={handleSaveKeyOverride}>
                    <Check size={12} /> Save Key
                  </button>
                </div>
              )}
            </div>
          )}

          {settingsTab === "dictionary" && (
            <div className="nf-kbd-set-body">
              <div className="nf-kbd-privacy-bar">
                <ShieldCheck size={14} />
                <span>
                  <strong>100% Local Processing (IndexedDB):</strong> သင်ရိုက်သောစာများကို မည်သည့် Server သို့မျှ မပို့ပါ။ Learning ကို ဖွင့်မှသာ စက်ထဲတွင် မှတ်သားပေးပါမည်။
                </span>
              </div>

              <div className="nf-kbd-set-row inline">
                <label className="nf-kbd-chk">
                  <input
                    type="checkbox"
                    checked={prefs.learnPersonalWords}
                    onChange={(e) => {
                      updatePref("learnPersonalWords", e.target.checked);
                      emitCuteToast(
                        "info",
                        e.target.checked
                          ? "Local Personal Dictionary Learning: ON ✓"
                          : "Local Personal Dictionary Learning: OFF"
                      );
                    }}
                  />
                  <strong>Learn my frequent words locally (Opt-In)</strong>
                </label>

                <div className="nf-kbd-dict-add">
                  <input
                    value={newDictWord}
                    onChange={(e) => setNewDictWord(e.target.value)}
                    placeholder={`Add custom ${activeLayout.shortTag} word…`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleAddCustomWord();
                    }}
                  />
                  <button type="button" className="nf-dd-btn primary" onClick={() => void handleAddCustomWord()}>
                    <Plus size={12} /> Add
                  </button>
                </div>
              </div>

              {/* Custom Myanglish Phonetic Alias + Adaptive Learning Reset */}
              <div className="nf-kbd-set-row inline">
                <div className="nf-kbd-dict-add" style={{ flex: 1 }}>
                  <input
                    value={phoneticCustomAlias}
                    onChange={(e) => setPhoneticCustomAlias(e.target.value)}
                    placeholder="Myanglish (e.g. nekofolio)"
                    style={{ maxWidth: 150 }}
                  />
                  <input
                    value={phoneticCustomWord}
                    onChange={(e) => setPhoneticCustomWord(e.target.value)}
                    placeholder="Myanmar (e.g. နီကိုဖိုလီယို)"
                  />
                  <button
                    type="button"
                    className="nf-dd-btn primary"
                    onClick={() => {
                      const alias = phoneticCustomAlias.trim();
                      const txt = phoneticCustomWord.trim();
                      if (!alias || !txt) return;
                      myanglishEngine.addEntry({ text: txt, aliases: [alias], category: "custom", priority: 10 });
                      myanglishEngine.learn(alias, txt);
                      persistMyanglishLearning();
                      setPhoneticCustomAlias("");
                      setPhoneticCustomWord("");
                      emitCuteToast("success", `Added Myanglish: ${alias} → ${txt} ✓`);
                    }}
                  >
                    <Plus size={12} /> Add Phonetic Alias
                  </button>
                </div>
              </div>

              {/* Personal Text-Expansion Shortcuts (;shortcuts with {date} / {time} / {shop}) */}
              <div className="nf-kbd-set-row">
                <strong>⚡ Personal Text-Expansion Shortcuts (ဥပမာ <code>;sig</code> → <code>{`{date} {time}`}</code> + Space):</strong>
                <div className="nf-kbd-dict-add" style={{ marginTop: 4 }}>
                  <input
                    value={newPersonalScKey}
                    onChange={(e) => setNewPersonalScKey(e.target.value)}
                    placeholder="Shortcut (e.g. ;sig)"
                    style={{ maxWidth: 140 }}
                  />
                  <input
                    value={newPersonalScVal}
                    onChange={(e) => setNewPersonalScVal(e.target.value)}
                    placeholder="Expands to… (supports {date}, {time}, {shop})"
                  />
                  <button
                    type="button"
                    className="nf-dd-btn primary"
                    onClick={() => {
                      let sc = newPersonalScKey.trim();
                      const val = newPersonalScVal.trim();
                      if (!sc || !val) return;
                      if (!sc.startsWith(";")) sc = `;${sc}`;
                      updateSellerProfile((prev) => ({
                        ...prev,
                        customShortcuts: [
                          { shortcut: sc, text: val },
                          ...prev.customShortcuts.filter((c) => c.shortcut.toLowerCase() !== sc.toLowerCase()),
                        ],
                      }));
                      setNewPersonalScKey("");
                      setNewPersonalScVal("");
                      emitCuteToast("success", `Saved shortcut ${sc} ✓`);
                    }}
                  >
                    <Plus size={12} /> Save Shortcut
                  </button>
                </div>
                {sellerProfile.customShortcuts.length > 0 && (
                  <div className="nf-kbd-dict-list" style={{ marginTop: 4 }}>
                    {sellerProfile.customShortcuts.slice(0, 12).map((cs) => (
                      <span key={cs.shortcut} className="nf-kbd-dict-pill">
                        <code>{cs.shortcut}</code>
                        <span>→ {cs.text.slice(0, 22)}{cs.text.length > 22 ? "…" : ""}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSellerProfile((prev) => ({
                              ...prev,
                              customShortcuts: prev.customShortcuts.filter((x) => x.shortcut !== cs.shortcut),
                            }))
                          }
                          aria-label={`Remove shortcut ${cs.shortcut}`}
                        >
                          <X size={10} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="nf-kbd-set-row inline">
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    myanglishEngine.resetLearning();
                    try {
                      localStorage.removeItem(MYANGLISH_LEARN_STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                    emitCuteToast("info", "Myanglish Adaptive Learning cleared");
                  }}
                >
                  <RotateCcw size={12} /> Reset Myanglish Learning
                </button>
              </div>

              <div className="nf-kbd-set-row inline">
                <input
                  value={dictSearchQuery}
                  onChange={(e) => setDictSearchQuery(e.target.value)}
                  placeholder="Search personal words or learned bigrams…"
                  className="nf-kbd-dict-filter"
                />
                {personalEntries.length > 0 && (
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={async () => {
                      await studioDb.personalDictionary.clear();
                      void reloadPersonalDict();
                      emitCuteToast("info", "Cleared local personal words ✓");
                    }}
                  >
                    <Trash2 size={11} /> Clear All Words ({personalEntries.length})
                  </button>
                )}
                {personalBigrams.length > 0 && (
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={() => {
                      setPersonalBigrams([]);
                      try {
                        localStorage.removeItem(PERSONAL_BIGRAMS_STORAGE_KEY);
                      } catch {
                        // ignore
                      }
                      emitCuteToast("info", "Cleared learned N-gram bigrams ✓");
                    }}
                  >
                    <Trash2 size={11} /> Clear Bigrams ({personalBigrams.length})
                  </button>
                )}
              </div>

              <div className="nf-kbd-dict-list">
                {personalEntries.length === 0 && personalBigrams.length === 0 ? (
                  <span className="nf-kbd-dict-empty">
                    No personal words yet — add custom words above or enable Opt-In Learning.
                  </span>
                ) : (
                  <>
                    {personalEntries
                      .filter((item) => !dictSearchQuery.trim() || item.word.includes(dictSearchQuery.trim()))
                      .slice(0, 36)
                      .map((item) => (
                        <span key={item.id} className="nf-kbd-dict-pill">
                          <span>{item.word}</span>
                          <small>×{item.freq}</small>
                          <button
                            type="button"
                            onClick={async () => {
                              await studioDb.personalDictionary.delete(item.id);
                              void reloadPersonalDict();
                            }}
                            aria-label={`Remove ${item.word}`}
                          >
                            <X size={10} />
                          </button>
                        </span>
                      ))}
                    {personalBigrams
                      .filter(
                        (b) =>
                          !dictSearchQuery.trim() ||
                          b.prev.includes(dictSearchQuery.trim()) ||
                          b.word.includes(dictSearchQuery.trim())
                      )
                      .slice(0, 20)
                      .map((b) => (
                        <span key={b.id} className="nf-kbd-dict-pill is-bigram" title="Learned N-gram phrase">
                          <span>{b.prev} → {b.word}</span>
                          <small>×{b.freq}</small>
                          <button
                            type="button"
                            onClick={() => {
                              const next = personalBigrams.filter((x) => x.id !== b.id);
                              setPersonalBigrams(next);
                              try {
                                localStorage.setItem(PERSONAL_BIGRAMS_STORAGE_KEY, JSON.stringify(next));
                              } catch {
                                // ignore
                              }
                            }}
                            aria-label={`Remove phrase ${b.prev} ${b.word}`}
                          >
                            <X size={10} />
                          </button>
                        </span>
                      ))}
                  </>
                )}
              </div>
            </div>
          )}

          {settingsTab === "appearance" && (
            <div className="nf-kbd-set-body">
              <div className="nf-kbd-set-row">
                <strong>Liquid Glass &amp; Surface Theme (မှန်ကြည်ဒီဇိုင်း):</strong>
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["liquid-glass", "🧊 Frosted Liquid Glass"],
                      ["sakura-glass", "🌸 Sakura Glass"],
                      ["midnight-glass", "🌙 Midnight Glass"],
                      ["jade-glass", "🍃 Jade Glass"],
                      ["classic", "Minimal Matte"],
                    ] as Array<[KeyboardThemeVariant, string]>
                  ).map(([tv, lbl]) => (
                    <button
                      key={tv}
                      type="button"
                      className={prefs.themeVariant === tv ? "active" : ""}
                      onClick={() => updatePref("themeVariant", tv)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-set-row">
                <strong>Keycap Shape (ခလုတ်ပုံစံ):</strong>
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["squircle", "Marshmallow"],
                      ["pill", "Cute Pill"],
                      ["soft-square", "Crisp Rectangle"],
                    ] as Array<[KeyboardKeyShape, string]>
                  ).map(([ks, lbl]) => (
                    <button
                      key={ks}
                      type="button"
                      className={prefs.keyShape === ks ? "active" : ""}
                      onClick={() => updatePref("keyShape", ks)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-set-row">
                <strong>Keyboard Mode (ပုံစံရွေးချယ်ရန်):</strong>
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["docked", "Docked"],
                      ["floating", "Floating (ရွှေ့နိုင်)"],
                      ["split", "Split (၂ ခြမ်း)"],
                      ["onehand-left", "1-Hand Left"],
                      ["onehand-right", "1-Hand Right"],
                    ] as Array<[KeyboardFormFactor, string]>
                  ).map(([mode, lbl]) => (
                    <button
                      key={mode}
                      type="button"
                      className={prefs.formFactor === mode ? "active" : ""}
                      onClick={() => updatePref("formFactor", mode)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-set-row inline">
                <label className="nf-kbd-slider-lbl">
                  <strong>Key Size ({Math.round(prefs.sizeScale * 100)}%):</strong>
                  <input
                    type="range"
                    min={0.8}
                    max={1.35}
                    step={0.05}
                    value={prefs.sizeScale}
                    onChange={(e) => updatePref("sizeScale", Number(e.target.value))}
                  />
                </label>
                <div className="nf-kbd-seg">
                  {[
                    [0.85, "S"],
                    [1.0, "M"],
                    [1.15, "L"],
                    [1.3, "XL"],
                  ].map(([val, lbl]) => (
                    <button
                      key={String(lbl)}
                      type="button"
                      className={Math.abs(prefs.sizeScale - Number(val)) < 0.03 ? "active" : ""}
                      onClick={() => updatePref("sizeScale", Number(val))}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-set-row inline">
                <strong>Sound (အသံ):</strong>
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["soft", "Soft Tap"],
                      ["mechanical", "Mechanical"],
                      ["off", "Silent"],
                    ] as Array<[KeyboardSoundProfile, string]>
                  ).map(([sp, lbl]) => (
                    <button
                      key={sp}
                      type="button"
                      className={prefs.soundProfile === sp ? "active" : ""}
                      onClick={() => {
                        updatePref("soundProfile", sp);
                        if (sp !== "off") playKeyboardSound("char", sp, prefs.soundVolume);
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {prefs.soundProfile !== "off" && (
                  <>
                    <label className="nf-kbd-slider-lbl">
                      <span>Vol</span>
                      <input
                        type="range"
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={prefs.soundVolume}
                        onChange={(e) => updatePref("soundVolume", Number(e.target.value))}
                      />
                    </label>
                    <button
                      type="button"
                      className="nf-dd-btn"
                      onClick={() => {
                        unlockKeyboardAudio();
                        playKeyboardSound("char", prefs.soundProfile, prefs.soundVolume);
                      }}
                    >
                      <Volume2 size={12} /> Test Sound
                    </button>
                    <button
                      type="button"
                      className="nf-dd-btn"
                      onClick={() => {
                        const spoke = speakKeyboardTextWeb("Mingalaba! Neko Keyboard voice is ready.", 1.0);
                        if (!spoke) emitCuteToast("info", "Web Speech TTS not supported in this browser");
                      }}
                    >
                      🗣️ Test Voice
                    </button>
                  </>
                )}
              </div>

              <div className="nf-kbd-set-row">
                <strong>Laptop &amp; Desktop Physical Standard (Hardware Keyboard):</strong>
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["auto", "Auto (ANSI / ISO / JIS / Numpad)"],
                      ["ansi", "US ANSI"],
                      ["iso", "EU/UK ISO"],
                      ["jis", "Japan JIS"],
                    ] as Array<[KeyboardPrefs["physicalStandard"], string]>
                  ).map(([std, lbl]) => (
                    <button
                      key={std}
                      type="button"
                      className={prefs.physicalStandard === std ? "active" : ""}
                      onClick={() => updatePref("physicalStandard", std)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upgraded Clipboard Manager (Images & Screenshots, Edit, Multi-Select, Pin, Extracted Info) */}
      {activeTray === "clipboard" && !minimized && (() => {
        const extractedPool = extractClipboardEntities(clipboardItems.map((c) => c.text).join("\n"));
        const shownClips = clipboardItems.filter((c) => {
          if (clipFilterTab === "pinned") return c.pinned;
          if (clipFilterTab === "images") return Boolean(c.imageDataUrl);
          return true;
        });
        return (
          <div className="nf-kbd-tray-panel nf-kbd-clip-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="nf-kbd-tray-head">
              <strong>
                <ClipboardList size={13} /> Clipboard Manager · {clipboardItems.length} Clips · OTP Guard ✓
              </strong>
              <div className="nf-kbd-tray-acts">
                <label className="nf-kbd-chk" style={{ fontSize: 11 }} title="Auto-detect external clipboard">
                  <input
                    type="checkbox"
                    checked={prefs.allowExternalClipboard}
                    onChange={(e) => {
                      updatePref("allowExternalClipboard", e.target.checked);
                      if (e.target.checked) void checkExternalClipboard(true);
                    }}
                  />
                  <span>Auto-Detect</span>
                </label>
                <button
                  type="button"
                  className={`nf-dd-btn ${clipSelectMode ? "active" : ""}`}
                  onClick={() => {
                    setClipSelectMode((v) => !v);
                    setSelectedClipIds([]);
                  }}
                >
                  {clipSelectMode ? "Done Select" : "Multi-Select"}
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={async () => {
                    const txt = await checkExternalClipboard(true);
                    if (txt) emitCuteToast("success", "Detected external clipboard ✓");
                    else emitCuteToast("info", "No new text (or paste image/screenshot directly)");
                  }}
                >
                  <RefreshCw size={11} /> Check
                </button>
                <button type="button" className="nf-dd-btn primary" onClick={() => void handleKeyboardPaste()}>
                  <ClipboardPaste size={11} /> Paste
                </button>
                {clipboardItems.some((c) => !c.pinned) && (
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={async () => {
                      const unpinned = clipboardItems.filter((c) => !c.pinned);
                      await Promise.all(unpinned.map((c) => studioDb.clipboardClips.delete(c.id)));
                      void reloadClipboard();
                      emitCuteToast("info", "Cleared unpinned clips ✓");
                    }}
                  >
                    <Trash2 size={11} /> Clear
                  </button>
                )}
                <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Filter Tabs & Multi-Select Action Bar */}
            <div className="nf-kbd-uni-cats" style={{ marginBottom: 6 }}>
              {(
                [
                  ["all", `All (${clipboardItems.length})`],
                  ["pinned", `📌 Pinned (${clipboardItems.filter((c) => c.pinned).length})`],
                  ["images", `🖼️ Images (${clipboardItems.filter((c) => c.imageDataUrl).length})`],
                  ["extracted", `✨ Extracted (${extractedPool.length})`],
                ] as const
              ).map(([tid, lbl]) => (
                <button
                  key={tid}
                  type="button"
                  className={`nf-kbd-pill-tab ${clipFilterTab === tid ? "active" : ""}`}
                  onClick={() => setClipFilterTab(tid)}
                >
                  {lbl}
                </button>
              ))}
              {clipSelectMode && selectedClipIds.length > 0 && (
                <>
                  <button
                    type="button"
                    className="nf-dd-btn primary"
                    style={{ marginLeft: "auto" }}
                    onClick={() => {
                      const joined = clipboardItems
                        .filter((c) => selectedClipIds.includes(c.id))
                        .map((c) => c.text)
                        .join("\n");
                      void handleKeyboardPaste(joined);
                      setClipSelectMode(false);
                      setSelectedClipIds([]);
                    }}
                  >
                    Merge &amp; Paste ({selectedClipIds.length})
                  </button>
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={async () => {
                      await Promise.all(selectedClipIds.map((id) => studioDb.clipboardClips.delete(id)));
                      setSelectedClipIds([]);
                      void reloadClipboard();
                    }}
                  >
                    Delete ({selectedClipIds.length})
                  </button>
                </>
              )}
            </div>

            {clipFilterTab === "extracted" ? (
              <div className="nf-kbd-clip-extracted-grid">
                {extractedPool.length === 0 ? (
                  <div className="nf-kbd-dict-empty">
                    No phone numbers, emails, links, MMK amounts, or OTP codes found in recent clips yet.
                  </div>
                ) : (
                  extractedPool.map((ent, idx) => (
                    <button
                      key={`${ent.kind}-${idx}`}
                      type="button"
                      className="nf-kbd-pred-chip kind-next"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => void handleKeyboardPaste(ent.value)}
                      title={`Tap to paste ${ent.value}`}
                    >
                      <span>{ent.label}</span>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="nf-kbd-clip-list">
                {shownClips.length === 0 ? (
                  <div className="nf-kbd-dict-empty">
                    No clips yet — copy text or paste a screenshot (Ctrl/Cmd+V) to store it here.
                  </div>
                ) : (
                  shownClips.map((clip) => {
                    const isChecked = selectedClipIds.includes(clip.id);
                    return (
                      <div key={clip.id} className={`nf-kbd-clip-card ${clip.pinned ? "is-pinned" : ""}`}>
                        {clipSelectMode && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setSelectedClipIds((prev) =>
                                isChecked ? prev.filter((id) => id !== clip.id) : [...prev, clip.id]
                              )
                            }
                          />
                        )}
                        {editingClipId === clip.id ? (
                          <div className="nf-kbd-clip-edit-row" style={{ flex: 1, display: "flex", gap: 6 }}>
                            <input
                              value={editingClipText}
                              onChange={(e) => setEditingClipText(e.target.value)}
                              style={{ flex: 1 }}
                            />
                            <button
                              type="button"
                              className="nf-dd-btn primary"
                              onClick={async () => {
                                await studioDb.clipboardClips.put({ ...clip, text: editingClipText });
                                setEditingClipId(null);
                                void reloadClipboard();
                                emitCuteToast("success", "Clip updated ✓");
                              }}
                            >
                              Save
                            </button>
                            <button type="button" className="nf-dd-btn" onClick={() => setEditingClipId(null)}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="nf-kbd-clip-text"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={() =>
                              clipSelectMode
                                ? setSelectedClipIds((prev) =>
                                    isChecked ? prev.filter((id) => id !== clip.id) : [...prev, clip.id]
                                  )
                                : void handleKeyboardPaste(clip.text)
                            }
                            title="Tap to Paste at cursor"
                          >
                            {clip.imageDataUrl && (
                              <img
                                src={clip.imageDataUrl}
                                alt="Clipboard screenshot"
                                className="nf-kbd-clip-thumb"
                              />
                            )}
                            {clip.source === "external" && <span className="nf-kbd-clip-src">External</span>}
                            <span>{clip.text}</span>
                          </button>
                        )}
                        <div className="nf-kbd-clip-btns">
                          {clip.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTray("ocr");
                                void handleRunWebOcrFile(clip.imageDataUrl!);
                              }}
                              title="Scan Text (OCR) from this image"
                            >
                              <Camera size={11} />
                            </button>
                          )}
                          {!clip.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingClipId(clip.id);
                                setEditingClipText(clip.text);
                              }}
                              title="Edit clip text"
                            >
                              <Pencil size={11} />
                            </button>
                          )}
                          <button
                            type="button"
                            className={clip.pinned ? "active" : ""}
                            onClick={async () => {
                              await studioDb.clipboardClips.put({ ...clip, pinned: !clip.pinned });
                              void reloadClipboard();
                            }}
                            title={clip.pinned ? "Unpin clip" : "Pin clip"}
                          >
                            <Pin size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await studioDb.clipboardClips.delete(clip.id);
                              void reloadClipboard();
                            }}
                            title="Delete clip"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Inline 100% Local Autofill Vault Tray (Name · Email · Password · Address) */}
      {activeTray === "vault" && !minimized && (
        <div className="nf-kbd-tray-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong><KeyRound size={13} /> Encrypted Autofill Vault · Name, Email, Password &amp; Address</strong>
            <span className="nf-kbd-vault-priv">
              <ShieldCheck size={11} /> AES-256-GCM · Local Only
            </span>
            <button
              type="button"
              className="nf-kbd-mini-btn"
              style={{ marginLeft: "auto" }}
              onClick={() => setActiveTray("none")}
            >
              <X size={13} />
            </button>
          </div>

          {/* Passphrase Unlock / Lock Bar for AES-256-GCM Encrypted Passwords */}
          <div className="nf-kbd-vault-form" style={{ background: "var(--bg-surface)", padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)" }}>
            <input
              type="password"
              value={vaultPassphrase}
              onChange={(e) => setVaultPassphrase(e.target.value)}
              placeholder="Master Passphrase (encrypts/unlocks passwords in RAM only)…"
              style={{ flex: 1, minWidth: 160 }}
            />
            <button
              type="button"
              className={`nf-dd-btn ${vaultUnlocked ? "active" : "primary"}`}
              onClick={() => {
                if (vaultUnlocked) {
                  setVaultUnlocked(false);
                  setVaultPassphrase("");
                  setRevealedPassValues({});
                  emitCuteToast("info", "Vault locked — passphrase wiped from memory 🔒");
                } else if (vaultPassphrase.trim().length < 4) {
                  emitCuteToast("info", "Enter a passphrase (4+ chars) to unlock password encryption");
                } else {
                  setVaultUnlocked(true);
                  emitCuteToast("success", "AES-256-GCM Password Vault Unlocked ✓");
                }
              }}
            >
              {vaultUnlocked ? "🔒 Lock" : "🔓 Unlock"}
            </button>
            {vaultItems.some((v) => v.category === "password") && (
              <button
                type="button"
                className="nf-dd-btn"
                onClick={async () => {
                  const pws = vaultItems.filter((v) => v.category === "password");
                  await Promise.all(pws.map((p) => studioDb.autofillVault.delete(p.id)));
                  setRevealedPassValues({});
                  void reloadVault();
                  emitCuteToast("info", "Removed all saved passwords from Vault ✓");
                }}
                title="Wipe all saved passwords from local IndexedDB"
              >
                <Trash2 size={11} /> Wipe Passwords
              </button>
            )}
          </div>

          <div className="nf-kbd-vault-filters">
            {(
              [
                ["all", "All"],
                ["name", "👤 Name"],
                ["email", "📧 Email"],
                ["password", "🔑 Password"],
                ["address", "📍 Address"],
              ] as Array<["all" | AutofillCategory, string]>
            ).map(([cat, lbl]) => (
              <button
                key={cat}
                type="button"
                className={vaultFilter === cat ? "active" : ""}
                onClick={() => setVaultFilter(cat)}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Add New Saved Autofill Item */}
          <div className="nf-kbd-vault-form">
            <select
              value={vaultNewCat}
              onChange={(e) => setVaultNewCat(e.target.value as AutofillCategory)}
              aria-label="Category"
            >
              <option value="name">👤 Name</option>
              <option value="email">📧 Email</option>
              <option value="password">🔑 Password</option>
              <option value="address">📍 Address</option>
            </select>
            <input
              value={vaultNewLabel}
              onChange={(e) => setVaultNewLabel(e.target.value)}
              placeholder="Label (e.g. Work)"
              style={{ maxWidth: 118 }}
            />
            <input
              type={vaultNewCat === "password" ? "password" : "text"}
              value={vaultNewValue}
              onChange={(e) => setVaultNewValue(e.target.value)}
              placeholder={
                vaultNewCat === "email"
                  ? "name@example.com"
                  : vaultNewCat === "password"
                  ? "Saved password…"
                  : vaultNewCat === "address"
                  ? "Full address…"
                  : "Full name…"
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSaveVaultEntry();
              }}
              style={{ flex: 1, minWidth: 130 }}
            />
            <button type="button" className="nf-dd-btn primary" onClick={() => void handleSaveVaultEntry()}>
              <Plus size={12} /> Save
            </button>
          </div>

          {/* Saved Vault Cards */}
          <div className="nf-kbd-vault-list">
            {vaultItems
              .filter((v) => vaultFilter === "all" || v.category === vaultFilter)
              .map((item) => {
                const isPass = item.category === "password";
                const decrypted = revealedPassValues[item.id];
                const CatIcon =
                  item.category === "email"
                    ? Mail
                    : item.category === "password"
                    ? KeyRound
                    : item.category === "address"
                    ? MapPin
                    : User;
                return (
                  <div key={item.id} className="nf-kbd-vault-card">
                    <button
                      type="button"
                      className="nf-kbd-vault-fill"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => void handleInsertVaultValue(item)}
                      title={
                        isPass
                          ? "Tap to decrypt & autofill password (AES-256-GCM)"
                          : `Tap to insert ${item.label}`
                      }
                    >
                      <CatIcon size={12} />
                      <strong>{item.label}:</strong>
                      <span>
                        {isPass
                          ? decrypted || (vaultUnlocked ? "•••••••• (AES-256)" : "🔒 Locked")
                          : item.value}
                      </span>
                    </button>
                    {isPass && (
                      <button
                        type="button"
                        className="nf-kbd-vault-ico"
                        onClick={() => void handleToggleRevealPassword(item)}
                        title={decrypted ? "Hide password" : "Decrypt & reveal password"}
                      >
                        {decrypted ? <EyeOff size={11} /> : <Eye size={11} />}
                      </button>
                    )}
                    <button
                      type="button"
                      className="nf-kbd-vault-ico"
                      onClick={async () => {
                        await studioDb.autofillVault.delete(item.id);
                        void reloadVault();
                      }}
                      title="Delete saved entry"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                );
              })}
            {vaultItems.filter((v) => vaultFilter === "all" || v.category === vaultFilter).length === 0 && (
              <div className="nf-kbd-dict-empty">
                No saved entries yet — add your Name, Email, Password, or Address above for 1-tap autofill.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inline Universal Myanmar Script, Pāḷi, Conjuncts, Categorized Symbols, Ethnic & Unicode Explorer */}
      {activeTray === "universal" && (
        <div className="nf-kbd-tray-panel nf-kbd-universal-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>☸ Universal Myanmar &amp; Pāḷi Script Studio</strong>
            <div className="nf-kbd-seg">
              {(
                [
                  ["pali", "☸ ပါဠိ & ပါဌ်ဆင့်"],
                  ["symbols", "∑ သင်္ကေတ"],
                  ["ethnic", "🗺️ တိုင်းရင်းသား"],
                  ["unicode", "🔍 Unicode Blocks"],
                ] as Array<[UniversalTab, string]>
              ).map(([tid, lbl]) => (
                <button
                  key={tid}
                  type="button"
                  className={universalTab === tid ? "active" : ""}
                  onClick={() => setUniversalTab(tid)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button type="button" className="nf-kbd-mini-btn" style={{ marginLeft: "auto" }} onClick={() => setActiveTray("none")}>
              <X size={13} />
            </button>
          </div>

          {universalTab === "pali" && (
            <div className="nf-kbd-uni-body">
              {/* Multi-Script Pāḷi Transliteration Converter (Path Nirvana Foundation Engine) */}
              <div className="nf-kbd-uni-cats">
                {PALI_CONVERSION_TARGETS.map((tgt) => (
                  <button
                    key={tgt.code}
                    type="button"
                    className={`nf-kbd-pill-tab ${paliTargetScript === tgt.code ? "active" : ""}`}
                    onClick={() => setPaliTargetScript(tgt.code)}
                  >
                    {tgt.label}
                  </button>
                ))}
              </div>
              <div className="nf-kbd-pali-conv">
                <input
                  value={romanPaliInput}
                  onChange={(e) => setRomanPaliInput(e.target.value)}
                  placeholder="Any Pāḷi Script / Velthuis → Convert (e.g. Buddho, Dhamma, နမော တဿ)…"
                />
                <span className="nf-kbd-pali-preview">
                  {romanPaliInput
                    ? convertPaliAnyScript(romanPaliInput, paliTargetScript)
                    : convertPaliAnyScript("Buddho dhammo saṅgho nibbāna", paliTargetScript)}
                </span>
                <button
                  type="button"
                  className="nf-dd-btn primary"
                  disabled={!romanPaliInput.trim()}
                  onClick={() => {
                    const out = convertPaliAnyScript(romanPaliInput, paliTargetScript);
                    replaceInTarget(0, out);
                    setRomanPaliInput("");
                    emitCuteToast("success", `Inserted Converted Pāḷi: ${out}`);
                  }}
                >
                  Insert
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  disabled={!romanPaliInput.trim()}
                  onClick={() => {
                    const out = applyVelthuisConversion(romanPaliInput);
                    replaceInTarget(0, out);
                    setRomanPaliInput("");
                  }}
                >
                  Velthuis RO
                </button>
              </div>

              <div className="nf-kbd-uni-sec">
                <small>ပါဌ်ဆင့် / ကင်းစီး (1-Tap Virama &amp; Kinzi) + ပါဠိဗျည်း / သရ</small>
                <div className="nf-kbd-uni-chips">
                  <button type="button" className="nf-kbd-u-btn accent" onClick={() => emitComposedChar(VIRAMA_MARK, "char")} title="Virama U+1039 (Stack next consonant)">
                    ◌္ (Stack)
                  </button>
                  <button type="button" className="nf-kbd-u-btn accent" onClick={() => emitComposedChar(KINZI_SEQ, "char")} title="Kinzi င + ် + ္">
                    င်္ (Kinzi)
                  </button>
                  {[...PALI_IMPORTANT_CONSONANTS, ...PALI_VOWELS, "၌", "၍", "၎", "၎င်း", "၏"].map((ch) => (
                    <button key={ch} type="button" className="nf-kbd-u-btn" onClick={() => emitComposedChar(ch, "char")}>
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-uni-sec">
                <small>ပါဌ်ဆင့် နမူနာ ၃၇ မျိုး &amp; ကင်းစီးတွဲများ (Tap to Insert &amp; Copy)</small>
                <div className="nf-kbd-uni-chips">
                  {[...PALI_CONJUNCTS, ...PALI_KINZI_COMBOS].map((cj) => (
                    <button
                      key={cj}
                      type="button"
                      className="nf-kbd-u-btn"
                      onClick={() => {
                        replaceInTarget(0, cj);
                        navigator.clipboard?.writeText(cj).catch(() => undefined);
                      }}
                      title={`Insert & Copy ${cj}`}
                    >
                      {cj}
                    </button>
                  ))}
                </div>
              </div>

              <div className="nf-kbd-uni-sec">
                <small>သက္ကတ / ရှေးဟောင်း Unicode (U+1050–1059) &amp; Roman Pāḷi / IAST</small>
                <div className="nf-kbd-uni-chips">
                  {SANSKRIT_MYANMAR_CHARS.map((sc) => (
                    <button
                      key={sc.unicode}
                      type="button"
                      className="nf-kbd-u-btn"
                      onClick={() => emitComposedChar(sc.char, "char")}
                      title={`${sc.unicode} (${sc.sound})`}
                    >
                      <span>{sc.display}</span>
                      <em>{sc.sound}</em>
                    </button>
                  ))}
                  {[...ROMAN_PALI_LOWER, ...ROMAN_PALI_UPPER, ...SANSKRIT_IAST_LOWER, ...SANSKRIT_IAST_UPPER].map((rc) => (
                    <button key={rc} type="button" className="nf-kbd-u-btn" onClick={() => emitComposedChar(rc, "char")}>
                      {rc}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {universalTab === "symbols" && (
            <div className="nf-kbd-uni-body">
              <div className="nf-kbd-seg" style={{ marginBottom: 6 }}>
                {CATEGORIZED_SYMBOLS.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={symbolCatIdx === idx ? "active" : ""}
                    onClick={() => setSymbolCatIdx(idx)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="nf-kbd-uni-chips">
                {CATEGORIZED_SYMBOLS[symbolCatIdx]?.items.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    className="nf-kbd-u-btn"
                    onClick={() => {
                      emitComposedChar(sym, "char");
                      navigator.clipboard?.writeText(sym).catch(() => undefined);
                    }}
                  >
                    {sym}
                  </button>
                ))}
              </div>
              <div className="nf-kbd-uni-sec" style={{ marginTop: 8 }}>
                <small>Typography &amp; Invisible Format Controls (ZWJ · ZWNJ · NBSP · ZWSP)</small>
                <div className="nf-kbd-uni-chips">
                  {CONTROL_FORMAT_KEYS.map((ctrl) => (
                    <button
                      key={ctrl.label}
                      type="button"
                      className="nf-kbd-u-btn accent"
                      onClick={() => {
                        replaceInTarget(0, ctrl.char);
                        emitCuteToast("info", `Inserted ${ctrl.label} (${ctrl.desc})`);
                      }}
                      title={ctrl.desc}
                    >
                      {ctrl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {universalTab === "ethnic" && (
            <div className="nf-kbd-uni-body">
              {ETHNIC_EXTENSION_GROUPS.map((grp) => (
                <div key={grp.id} className="nf-kbd-uni-sec">
                  <small>{grp.label}</small>
                  <div className="nf-kbd-uni-chips">
                    {grp.items.map((ch) => (
                      <button
                        key={`${grp.id}-${ch}`}
                        type="button"
                        className="nf-kbd-u-btn"
                        onClick={() => emitComposedChar(ch, "char")}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {universalTab === "unicode" && (
            <div className="nf-kbd-uni-body">
              <div className="nf-kbd-uni-controls">
                <div className="nf-kbd-seg">
                  {MYANMAR_UNICODE_BLOCKS.map((blk: UnicodeBlockMeta, idx: number) => (
                    <button
                      key={blk.id}
                      type="button"
                      className={unicodeBlockIdx === idx ? "active" : ""}
                      onClick={() => setUnicodeBlockIdx(idx)}
                    >
                      {blk.title} ({blk.rangeLabel})
                    </button>
                  ))}
                </div>
                <input
                  value={unicodeSearch}
                  onChange={(e) => setUnicodeSearch(e.target.value)}
                  placeholder="Search U+1050 or char…"
                  style={{ maxWidth: 160 }}
                />
              </div>
              <div className="nf-kbd-uni-grid">
                {getUnicodeBlockChars(MYANMAR_UNICODE_BLOCKS[unicodeBlockIdx] || MYANMAR_UNICODE_BLOCKS[0])
                  .filter((entry) => {
                    const q = unicodeSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      entry.hex.toLowerCase().includes(q) ||
                      entry.char.includes(q) ||
                      entry.name.toLowerCase().includes(q)
                    );
                  })
                  .map((entry) => (
                    <button
                      key={entry.hex}
                      type="button"
                      className="nf-kbd-u-cell"
                      onClick={() => {
                        emitComposedChar(entry.char, "char");
                        navigator.clipboard?.writeText(entry.char).catch(() => undefined);
                        emitCuteToast("info", `${entry.hex} · ${entry.name}`);
                      }}
                      title={`${entry.hex} · ${entry.name} (${entry.category})`}
                    >
                      <strong>{entry.display}</strong>
                      <span>{entry.hex.replace("U+", "")}</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* English Grammar Assistant, 481 Sentence Structures (A1-C2), 421 Irregular Verbs, Harper WASM & UD_English-EWT */}
      {activeTray === "english-grammar" && (
        <div className="nf-kbd-tray-panel nf-kbd-grammar-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>
              📘 Grammar Studio · {ENGLISH_GRAMMAR_DATASET.patterns.length} Patterns · {IRREGULAR_VERB_LEXICON.verbs.length} Irregular Verbs
            </strong>
            <div className="nf-kbd-seg">
              {(
                [
                  ["assistant", `✨ Live Check (${grammarFindings.length})`],
                  ["patterns", `📐 ${ENGLISH_GRAMMAR_DATASET.patterns.length} Patterns`],
                  ["irregular", `🔤 ${IRREGULAR_VERB_LEXICON.verbs.length} Verbs`],
                  ["connectors", "🔗 Connectors"],
                ] as Array<["assistant" | "patterns" | "irregular" | "connectors", string]>
              ).map(([tid, lbl]) => (
                <button
                  key={tid}
                  type="button"
                  className={grammarTab === tid ? "active" : ""}
                  onClick={() => setGrammarTab(tid)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="nf-kbd-mini-btn"
              onClick={() => setActiveTray("none")}
              aria-label="Close English Grammar Studio"
            >
              <X size={13} />
            </button>
          </div>

          {grammarTab === "assistant" && (
            <div className="nf-kbd-uni-body">
              <div className="nf-kbd-uni-controls">
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["all", "All Tones"],
                      ["casual", "Casual"],
                      ["formal", "Formal"],
                      ["academic", "Academic C1–C2"],
                    ] as Array<[GrammarRegisterMode, string]>
                  ).map(([reg, lbl]) => (
                    <button
                      key={reg}
                      type="button"
                      className={grammarRegister === reg ? "active" : ""}
                      onClick={() => setGrammarRegister(reg)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="nf-kbd-quick-btn"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleApplyRegister("casual")}
                    title="Rewrite current clause in everyday Casual style"
                  >
                    → Casual
                  </button>
                  <button
                    type="button"
                    className="nf-kbd-quick-btn"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleApplyRegister("formal")}
                    title="Rewrite current clause in polite Formal style"
                  >
                    → Formal
                  </button>
                  <button
                    type="button"
                    className="nf-kbd-quick-btn"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleApplyRegister("academic")}
                    title="Rewrite current clause in Academic C1–C2 style"
                  >
                    → Academic
                  </button>
                  {grammarFindings.length > 1 && (
                    <button
                      type="button"
                      className="nf-kbd-quick-btn active"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={handleFixAllGrammarInSentence}
                    >
                      ✨ Fix All ({grammarFindings.length})
                    </button>
                  )}
                </div>
              </div>

              {sentenceContextText.trim() && (
                <div className="nf-kbd-gram-ctx-preview">
                  <small>Active Clause:</small> <span>“{sentenceContextText.slice(-110)}”</span>
                </div>
              )}

              {udClauseTokens.length > 0 && (
                <div
                  className="nf-kbd-gram-ud-strip"
                  title={`${UD_EWT_METADATA.corpus} (${UD_EWT_METADATA.sentences.toLocaleString()} sentences, ${UD_EWT_METADATA.tokens.toLocaleString()} tokens, ${UD_EWT_METADATA.uposCount} UPOS)`}
                >
                  <span className="nf-kbd-ud-badge">UD_English-EWT</span>
                  {udClauseTokens.map((tok, i) => (
                    <span key={`${tok.word}-${i}`} className={`nf-kbd-ud-tok upos-${tok.upos.toLowerCase()}`}>
                      <span className="nf-kbd-ud-w">{tok.word}</span>
                      <small>{tok.upos}·{tok.deprel}</small>
                    </span>
                  ))}
                </div>
              )}

              {grammarFindings.length > 0 ? (
                <div className="nf-kbd-gram-findings">
                  {grammarFindings.map((issue) => {
                    const sugChoices =
                      issue.allSuggestions && issue.allSuggestions.length > 0
                        ? issue.allSuggestions
                        : [issue.replacementText];
                    return (
                      <div key={issue.id} className="nf-kbd-gram-card">
                        <div className="nf-kbd-gram-card-info">
                          <span className={`nf-kbd-gram-cat sev-${issue.category}`}>{issue.categoryLabel}</span>
                          <strong>{issue.title}</strong>
                          <small>{issue.message}</small>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                          {sugChoices.map((altRep, sIdx) => (
                            <button
                              key={`${issue.id}-${sIdx}`}
                              type="button"
                              className={`nf-dd-btn ${sIdx === 0 ? "primary" : ""}`}
                              onPointerDown={(e) => e.preventDefault()}
                              onClick={() =>
                                handleApplyGrammarFix({
                                  ...issue,
                                  replacementText: altRep,
                                  replaceFromEndInsert:
                                    altRep + sentenceContextText.slice(issue.endOffset),
                                })
                              }
                            >
                              “{altRep}”
                            </button>
                          ))}
                          <button
                            type="button"
                            className="nf-dd-btn"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setIgnoredGrammarRules((prev) => [...prev, issue.ruleKey || issue.id])
                            }
                            title="Ignore this rule for this session"
                          >
                            Ignore
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="nf-kbd-dict-empty">
                  {sentenceContextText.trim()
                    ? "✅ No grammar issues detected in active English clause. Try writing or switch to 481 Patterns / Connectors!"
                    : "Start typing in English — Neko Language Engine checks Agreement, Tenses, Modals, Verb Complements (to V1 / V-ing), Articles, Prepositions & Punctuation offline."}
                </div>
              )}
            </div>
          )}

          {grammarTab === "patterns" && (
            <div className="nf-kbd-uni-body">
              <div className="nf-kbd-uni-controls">
                <select
                  value={grammarCategory}
                  onChange={(e) => setGrammarCategory(e.target.value)}
                  className="nf-kbd-gram-select"
                  aria-label="Filter grammar category"
                >
                  <option value="all">
                    All 29 Categories ({ENGLISH_GRAMMAR_DATASET.patterns.length} patterns)
                  </option>
                  {Object.values(GRAMMAR_CATEGORY_META).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label} — {cat.nativeHint}
                    </option>
                  ))}
                </select>
                <input
                  value={grammarSearch}
                  onChange={(e) => setGrammarSearch(e.target.value)}
                  placeholder="Search S + V, V-ing, passive, would rather…"
                  style={{ flex: 1, minWidth: 150 }}
                />
                <button
                  type="button"
                  className={`nf-kbd-quick-btn ${showNotationGuide ? "active" : ""}`}
                  onClick={() => setShowNotationGuide((v) => !v)}
                >
                  Notation Key
                </button>
              </div>

              {showNotationGuide && (
                <div className="nf-kbd-gram-notation">
                  {GRAMMAR_NOTATION_GLOSSARY.map((n) => (
                    <span key={n.symbol} className="nf-kbd-gram-not-chip">
                      <strong>{n.symbol}</strong> = {n.meaning}
                    </span>
                  ))}
                </div>
              )}

              <div className="nf-kbd-gram-pattern-grid">
                {filteredGrammarPatterns.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    className="nf-kbd-gram-pat-card"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                      replaceInTarget(0, `${pat.example} `);
                      emitCuteToast("info", `Inserted pattern (${pat.pattern}) ✓`);
                    }}
                    title={`Click to insert example: "${pat.example}" (${GRAMMAR_CATEGORY_META[pat.category]?.label || pat.category})`}
                  >
                    <span className="nf-kbd-gram-pat-meta">
                      {GRAMMAR_CATEGORY_META[pat.category]?.label || pat.category}
                    </span>
                    <strong>{pat.pattern}</strong>
                    <small>{pat.example}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          {grammarTab === "irregular" && (
            <div className="nf-kbd-uni-body">
              <div className="nf-kbd-uni-controls">
                <div className="nf-kbd-seg">
                  {(
                    [
                      ["all", `All (${IRREGULAR_VERB_LEXICON.verbs.length})`],
                      ["base_or_established", "Core"],
                      ["less_common", "Rare & Literary"],
                      ["modals", `Modals (${IRREGULAR_VERB_LEXICON.modal_auxiliaries.length})`],
                    ] as Array<["all" | "base_or_established" | "less_common" | "modals", string]>
                  ).map(([cid, lbl]) => (
                    <button
                      key={cid}
                      type="button"
                      className={verbCat === cid ? "active" : ""}
                      onClick={() => setVerbCat(cid)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {verbCat !== "modals" && (
                  <input
                    value={verbSearch}
                    onChange={(e) => setVerbSearch(e.target.value)}
                    placeholder="Search V1 / V2 / V3 (e.g. write, wrote, written)…"
                    style={{ flex: 1, minWidth: 160 }}
                  />
                )}
              </div>

              {verbCat === "modals" ? (
                <div className="nf-kbd-gram-findings">
                  {IRREGULAR_VERB_LEXICON.modal_auxiliaries.map((m) => (
                    <div key={m.base} className="nf-kbd-gram-card">
                      <div className="nf-kbd-gram-card-info">
                        <strong>
                          {m.base}
                          {m.related_form ? ` / ${m.related_form}` : ""}
                        </strong>
                        <small>{m.notes}</small>
                      </div>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button
                          type="button"
                          className="nf-kbd-u-btn"
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => replaceInTarget(0, `${m.base} `)}
                        >
                          {m.base}
                        </button>
                        {m.related_form && (
                          <button
                            type="button"
                            className="nf-kbd-u-btn accent"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={() => replaceInTarget(0, `${m.related_form} `)}
                          >
                            {m.related_form}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="nf-kbd-verb-table">
                  {filteredIrregularVerbs.map((v) => (
                    <div key={v.v1} className="nf-kbd-verb-row">
                      <button
                        type="button"
                        className="nf-kbd-verb-cell is-v1"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => replaceInTarget(0, `${v.v1} `)}
                        title={v.notes || `Insert V1 base: ${v.v1}`}
                      >
                        <small>V1</small>
                        <strong>{v.v1}</strong>
                      </button>
                      <button
                        type="button"
                        className="nf-kbd-verb-cell"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => replaceInTarget(0, `${v.v2[0]} `)}
                        title={`Insert V2 past: ${v.v2.join(" / ")}`}
                      >
                        <small>V2</small>
                        <span>{v.v2.join(" / ")}</span>
                      </button>
                      <button
                        type="button"
                        className="nf-kbd-verb-cell"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => replaceInTarget(0, `${v.v3[0]} `)}
                        title={`Insert V3 participle: ${v.v3.join(" / ")}`}
                      >
                        <small>V3</small>
                        <span>{v.v3.join(" / ")}</span>
                      </button>
                      <button
                        type="button"
                        className="nf-kbd-verb-cell is-minor"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => replaceInTarget(0, `${v.v4} `)}
                        title={`Insert V-ing: ${v.v4}`}
                      >
                        <small>V4</small>
                        <span>{v.v4}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {grammarTab === "connectors" && (
            <div className="nf-kbd-uni-body">
              {CONNECTOR_GROUPS.map((grp) => (
                <div key={grp.fn} className="nf-kbd-uni-sec">
                  <small>{grp.fn}</small>
                  <div className="nf-kbd-uni-chips">
                    {grp.words.map((w) => (
                      <button
                        key={`${grp.fn}-${w}`}
                        type="button"
                        className="nf-kbd-u-btn"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => {
                          playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                          replaceInTarget(0, `${w} `);
                        }}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="nf-kbd-uni-sec">
                <small>Academic &amp; Business Collocations</small>
                <div className="nf-kbd-uni-chips">
                  {ENGLISH_GRAMMAR_DATASET.patterns
                    .filter((p) => p.category === "lexical_collocations" || p.category === "academic_and_discourse")
                    .slice(0, 18)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="nf-kbd-u-btn accent"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => {
                          playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                          replaceInTarget(0, `${p.example} `);
                        }}
                        title={p.pattern}
                      >
                        {p.pattern.replace(/ \+ /g, " ")}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Gboard-Style All Features Screen + 4 Tier Presets + Customize Toolbar */}
      {activeTray === "all-tools" && !minimized && (
        <div className="nf-kbd-tray-panel nf-kbd-tools-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>
              <LayoutGrid size={13} /> All Keyboard Tools &amp; Modes
            </strong>
            <div className="nf-kbd-tray-acts">
              <button
                type="button"
                className={`nf-dd-btn ${toolbarCustomizeOpen ? "active" : ""}`}
                onClick={() => setToolbarCustomizeOpen((v) => !v)}
              >
                <Sliders size={11} /> {toolbarCustomizeOpen ? "Done Customizing" : "Customize Toolbar"}
              </button>
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                <X size={13} />
              </button>
            </div>
          </div>

          {/* 4 User-Tier Toolbar Presets */}
          <div className="nf-kbd-tier-strip">
            <span className="nf-kbd-tier-lbl">Toolbar Preset:</span>
            {(["simple", "student", "seller", "advanced"] as KeyboardToolbarTier[]).map((tier) => {
              const info = TOOLBAR_TIER_PRESETS[tier];
              const isAct = prefs.toolbarTier === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  className={`nf-kbd-pill-tab ${isAct ? "active" : ""}`}
                  onClick={() => applyToolbarTier(tier)}
                  title={info.desc}
                >
                  {info.labelEn} ({info.labelMy})
                </button>
              );
            })}
          </div>

          <div className="nf-kbd-alltools-grid">
            {ALL_KEYBOARD_TOOLS_CATALOG.map((tool) => {
              const pinned = (prefs.customToolbarTools || []).includes(tool.id);
              return (
                <div key={tool.id} className={`nf-kbd-tool-tile ${pinned ? "is-pinned" : ""}`}>
                  <button
                    type="button"
                    className="nf-kbd-tool-tile-main"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => runKeyboardToolAction(tool.id)}
                    title={tool.descMy}
                  >
                    <span className="nf-kbd-tool-ico">{tool.icon}</span>
                    <strong>{tool.labelEn}</strong>
                    <small>{tool.labelMy}</small>
                  </button>
                  {toolbarCustomizeOpen && (
                    <button
                      type="button"
                      className={`nf-kbd-tool-pin ${pinned ? "active" : ""}`}
                      onClick={() => toggleCustomToolbarTool(tool.id)}
                      title={pinned ? "Remove from toolbar" : "Pin to toolbar"}
                    >
                      {pinned ? "✓ Pinned" : "+ Pin"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Built-in Keyboard Translator Tray */}
      {activeTray === "translate" && !minimized && (
        <div className="nf-kbd-tray-panel nf-kbd-translate-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>
              <Languages size={13} /> Keyboard Translate · instant EN ↔ MY
            </strong>
            <div className="nf-kbd-tray-acts">
              <button
                type="button"
                className="nf-dd-btn"
                onClick={() => {
                  const prevSrc = transSourceLang;
                  if (prevSrc !== "auto") {
                    setTransSourceLang(transTargetLang);
                    setTransTargetLang(prevSrc);
                  } else {
                    setTransTargetLang((t) => (t === "my" ? "en" : "my"));
                  }
                }}
              >
                <ArrowLeftRight size={11} /> Swap
              </button>
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="nf-kbd-uni-controls">
            <select
              value={transSourceLang}
              onChange={(e) => setTransSourceLang(e.target.value as "auto" | TranslateLangCode)}
              aria-label="Source Language"
            >
              <option value="auto">Auto Detect</option>
              {TRANSLATE_LANG_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  From: {l.label}
                </option>
              ))}
            </select>
            <span>→</span>
            <select
              value={transTargetLang}
              onChange={(e) => setTransTargetLang(e.target.value as TranslateLangCode)}
              aria-label="Target Language"
            >
              {TRANSLATE_LANG_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  To: {l.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="nf-dd-btn primary"
              onClick={() => void handleRunTranslation()}
              disabled={transBusy}
            >
              {transBusy ? "Translating…" : "Translate"}
            </button>
          </div>
          <textarea
            className="nf-kbd-cw-textarea"
            rows={2}
            value={transInputText}
            onChange={(e) => setTransInputText(e.target.value)}
            placeholder="Type or paste Burmese / English phrase to translate…"
          />
          {transOutputText && (
            <div className="nf-kbd-translate-result">
              <div className="nf-kbd-translate-out-meta">
                <span>{transStatus}</span>
              </div>
              <div className="nf-kbd-translate-out-text">{transOutputText}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                <button
                  type="button"
                  className="nf-dd-btn primary"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    replaceInTarget(0, transOutputText + " ");
                    emitCuteToast("success", "Inserted translation ✓");
                  }}
                >
                  Insert at Cursor →
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(transOutputText).catch(() => undefined);
                    void recordClip(transOutputText, "local");
                    emitCuteToast("success", "Copied translation ✓");
                  }}
                >
                  <Copy size={11} /> Copy
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Offline Scan Text (OCR) Tray */}
      {activeTray === "ocr" && !minimized && (
        <div className="nf-kbd-tray-panel nf-kbd-ocr-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>
              <Camera size={13} /> Scan Text (OCR · Offline Myanmar + English)
            </strong>
            <div className="nf-kbd-tray-acts">
              <select
                value={ocrLang}
                onChange={(e) => setOcrLang(e.target.value as "mya+eng" | "mya" | "eng")}
                aria-label="OCR Language"
              >
                <option value="mya+eng">Myanmar + English</option>
                <option value="mya">Myanmar Only</option>
                <option value="eng">English Only</option>
              </select>
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="nf-kbd-ocr-actions">
            <input
              ref={ocrFileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleRunWebOcrFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="nf-dd-btn primary"
              disabled={ocrBusy}
              onClick={() => ocrFileInputRef.current?.click()}
            >
              <Camera size={12} /> {ocrBusy ? `Scanning (${ocrProgress}%)…` : "Choose Image / Camera Scan"}
            </button>
            {ocrStatus && <span className="nf-kbd-ocr-status">{ocrStatus}</span>}
          </div>
          {ocrResultText && (
            <div className="nf-kbd-translate-result">
              <textarea
                className="nf-kbd-cw-textarea"
                rows={3}
                value={ocrResultText}
                onChange={(e) => setOcrResultText(e.target.value)}
              />
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                <button
                  type="button"
                  className="nf-dd-btn primary"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    replaceInTarget(0, ocrResultText);
                    emitCuteToast("success", "Inserted OCR text ✓");
                  }}
                >
                  Insert at Cursor →
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(ocrResultText).catch(() => undefined);
                    void recordClip(ocrResultText, "local");
                    emitCuteToast("success", "Copied OCR text ✓");
                  }}
                >
                  <Copy size={11} /> Copy
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upgraded Calculator Tray with Dedicated Backspace Delete (⌫) */}
      {activeTray === "calculator" && !minimized && (() => {
        const evalRes = evaluateCalculatorExpression(calcExpr);
        const appendCalc = (tok: string) => setCalcExpr((prev) => (prev + tok).slice(0, 64));
        return (
          <div className="nf-kbd-tray-panel nf-kbd-calc-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="nf-kbd-tray-head">
              <strong>
                <Calculator size={13} /> Calculator
              </strong>
              <div className="nf-kbd-tray-acts">
                <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                  <X size={13} />
                </button>
              </div>
            </div>
            <div className="nf-kbd-calc-display">
              <div className="nf-kbd-calc-expr">{calcExpr || "0"}</div>
              <div className="nf-kbd-calc-res">{evalRes.ok ? `= ${evalRes.formatted}` : " "}</div>
            </div>
            <div className="nf-kbd-calc-grid">
              {[
                "C", "CE", "⌫", "÷",
                "7", "8", "9", "×",
                "4", "5", "6", "-",
                "1", "2", "3", "+",
                "(", "0", ".", "%",
              ].map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`nf-kbd-calc-key ${k === "⌫" ? "is-del" : /[÷×\-+%]/.test(k) ? "is-op" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    playKeyboardSound("char", prefs.soundProfile, prefs.soundVolume);
                    if (k === "C") setCalcExpr("");
                    else if (k === "CE") setCalcExpr((prev) => prev.replace(/[0-9.]+$/, ""));
                    else if (k === "⌫") setCalcExpr((prev) => (prev.length > 0 ? prev.slice(0, -1) : ""));
                    else appendCalc(k);
                  }}
                >
                  {k === "⌫" ? "⌫ Del" : k}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className="nf-dd-btn"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (evalRes.ok) setCalcExpr(String(evalRes.value));
                }}
              >
                = Evaluate
              </button>
              <button
                type="button"
                className="nf-dd-btn primary"
                disabled={!evalRes.ok}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (!evalRes.ok) return;
                  replaceInTarget(0, evalRes.formatted);
                  emitCuteToast("success", `Pasted ${evalRes.formatted} ✓`);
                }}
              >
                Paste Result ({evalRes.ok ? evalRes.formatted : "—"}) →
              </button>
              <button
                type="button"
                className="nf-dd-btn"
                disabled={!evalRes.ok}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (!evalRes.ok) return;
                  replaceInTarget(0, `${calcExpr} = ${evalRes.formatted}`);
                  emitCuteToast("success", "Pasted equation + result ✓");
                }}
              >
                Paste Eq + Result
              </button>
            </div>
          </div>
        );
      })()}

      {/* Saved Fancy Text Vault inside Keyboard */}
      {activeTray === "fancy-vault" && !minimized && (
        <div className="nf-kbd-tray-panel nf-kbd-fancy-vault-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>
              <Sparkles size={13} /> Saved Fancy Text Vault · အလှစာသားများ
            </strong>
            <div className="nf-kbd-tray-acts">
              {fancyFont !== "normal" && (
                <button
                  type="button"
                  className="nf-dd-btn primary"
                  onClick={() => {
                    setFancyFont("normal");
                    emitCuteToast("info", "Fancy Text OFF → Normal Abc ✓");
                  }}
                >
                  ✕ Off Fancy
                </button>
              )}
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="nf-kbd-fancy-strip" role="listbox" aria-label="Fancy Styles">
            {FANCY_FONT_OPTIONS.map((font) => (
              <button
                key={font.id}
                type="button"
                className={`nf-kbd-fancy-pill ${fancyFont === font.id ? "active" : ""}`}
                onClick={() => setFancyFont(font.id)}
              >
                <span className="nf-kbd-fancy-prev">{font.preview}</span>
                <span>{font.label}</span>
              </button>
            ))}
          </div>
          <div className="nf-kbd-dict-add" style={{ marginTop: 6 }}>
            <input
              value={fancyDraftText}
              onChange={(e) => setFancyDraftText(e.target.value)}
              placeholder="Type text to stylize & save (e.g. Neko Shop)…"
            />
            <button
              type="button"
              className="nf-dd-btn primary"
              onClick={() => {
                const styled = stylizeFancyText(fancyDraftText.trim() || "Neko Keyboard", fancyFont);
                setSavedFancyClips(saveFancyClipItem(styled, fancyFont));
                setFancyDraftText("");
                emitCuteToast("success", "Saved stylized clip to Vault ✓");
              }}
            >
              <Plus size={11} /> Save Fancy
            </button>
          </div>
          <div className="nf-kbd-clip-list" style={{ marginTop: 6 }}>
            {savedFancyClips.map((fc) => (
              <div key={fc.id} className="nf-kbd-clip-card">
                <button
                  type="button"
                  className="nf-kbd-clip-text"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    replaceInTarget(0, fc.text);
                    emitCuteToast("success", "Inserted Fancy Text ✓");
                  }}
                >
                  <span>{fc.text}</span>
                </button>
                <div className="nf-kbd-clip-btns">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(fc.text).catch(() => undefined);
                      emitCuteToast("success", "Copied ✓");
                    }}
                    title="Copy"
                  >
                    <Copy size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavedFancyClips(deleteSavedFancyClipItem(fc.id))}
                    title="Delete"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Searchable 650+ Emojis, Kaomoji, Skin Tone, Gender & Main-Keyboard Search Mode */}
      {activeTray === "emoji" && !minimized && (() => {
        const rawItems = emojiSearchQuery.trim()
          ? searchNekoEmojis(emojiSearchQuery).map((x) => x.char)
          : emojiCategoryId === "recent"
          ? recentEmojis
          : (NEKO_EMOJI_CATEGORIES.find((c) => c.id === emojiCategoryId)?.items.map((x) => x.char) ?? []);
        const displayItems = rawItems.map((ch) => applyEmojiVariations(ch, prefs.emojiSkinTone, prefs.emojiGender));

        return (
          <div
            className={`nf-kbd-tray-panel nf-kbd-universal-panel nf-kbd-emoji-panel ${
              emojiSearchActive ? "is-keyboard-search-mode" : ""
            }`}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="nf-kbd-tray-head">
              <strong>
                <Smile size={13} /> Emojis &amp; Kaomoji {emojiSearchActive ? "· Type on Neko Keys Below" : "(Skin · Gender · Search)"}
              </strong>
              <div className="nf-kbd-tray-acts">
                <button
                  type="button"
                  className={`nf-dd-btn ${emojiSearchActive ? "primary" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setEmojiSearchActive((v) => !v)}
                  title="Search emojis directly using the main Neko keyboard keys!"
                >
                  <Search size={11} /> {emojiSearchActive ? "Done Searching" : "Type on Keyboard"}
                </button>
                {emojiSearchQuery && (
                  <button type="button" className="nf-dd-btn" onClick={() => setEmojiSearchQuery("")}>
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className="nf-kbd-mini-btn"
                  onClick={() => {
                    setEmojiSearchActive(false);
                    setActiveTray("none");
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            <div className="nf-kbd-emoji-search-row">
              <input
                type="text"
                className="nf-kbd-emoji-search-input"
                value={emojiSearchQuery}
                onChange={(e) => setEmojiSearchQuery(e.target.value)}
                onFocus={() => setEmojiSearchActive(true)}
                placeholder="Type heart, cat, doctor, ချစ်, ပန်း (uses main keyboard when Type on Keyboard is active)…"
                aria-label="Search Emojis"
              />
              <div className="nf-kbd-seg" style={{ flexShrink: 0 }}>
                {EMOJI_GENDER_OPTIONS.map((gp) => (
                  <button
                    key={gp.id}
                    type="button"
                    className={prefs.emojiGender === gp.id ? "active" : ""}
                    onClick={() => updatePref("emojiGender", gp.id)}
                    title={`Gender: ${gp.label}`}
                  >
                    {gp.icon}
                  </button>
                ))}
              </div>
            </div>

            {!emojiSearchActive && !emojiSearchQuery.trim() && (
              <div className="nf-kbd-uni-cats">
                <button
                  type="button"
                  className={`nf-kbd-pill-tab ${emojiCategoryId === "recent" ? "active" : ""}`}
                  onClick={() => setEmojiCategoryId("recent")}
                >
                  🕒 Recent
                </button>
                {NEKO_EMOJI_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`nf-kbd-pill-tab ${emojiCategoryId === cat.id ? "active" : ""}`}
                    onClick={() => setEmojiCategoryId(cat.id)}
                    title={`${cat.titleEn} · ${cat.titleMy}`}
                  >
                    {cat.icon} {cat.titleEn}
                  </button>
                ))}
              </div>
            )}

            <div className={`nf-kbd-emoji-grid ${emojiSearchActive ? "is-single-row-strip" : ""}`}>
              {displayItems.length === 0 ? (
                <div className="nf-kbd-dict-empty">
                  No emojis found for “{emojiSearchQuery}”. Try <code>heart</code>, <code>cat</code>, <code>doctor</code>, <code>ချစ်</code>.
                </div>
              ) : (
                displayItems.map((glyph, idx) => {
                  const isWideTile = glyph.length > 3 && /[A-Za-z0-9\u1000-\u109F()_\-•┈︵꒰]/.test(glyph);
                  return (
                    <button
                      key={`${glyph}-${idx}`}
                      type="button"
                      className={`nf-kbd-emoji-btn ${isWideTile ? "is-wide" : ""}`}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => handleInsertEmojiGlyph(glyph)}
                      title={`Insert ${glyph}`}
                    >
                      {glyph}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* Complete Bilingual Keyboard & Phonetic Myanglish Guide Drawer */}
      {activeTray === "guide" && !minimized && (
        <div className="nf-kbd-tray-panel nf-kbd-universal-panel nf-kbd-guide-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong>
              <HelpCircle size={13} /> Neko Keyboard &amp; Phonetic Guide · စာရိုက်နည်း ဇယားများ
            </strong>
            <div className="nf-kbd-tray-acts">
              <button
                type="button"
                className="nf-dd-btn"
                onClick={() => {
                  unlockKeyboardAudio();
                  playKeyboardSound("char", prefs.soundProfile === "off" ? "soft" : prefs.soundProfile, prefs.soundVolume);
                  emitCuteToast("success", "Audio Engine Active 🔊");
                }}
              >
                <Volume2 size={11} /> Test Sound
              </button>
              <button
                type="button"
                className="nf-dd-btn"
                onClick={() => speakKeyboardTextWeb("Neko Myanmar Keyboard audio and voice guide ready.", 1.0)}
              >
                🗣️ Voice Test
              </button>
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="nf-kbd-uni-cats">
            <button
              type="button"
              className={`nf-kbd-pill-tab ${guideTab === "phonetic" ? "active" : ""}`}
              onClick={() => setGuideTab("phonetic")}
            >
              💬 Phonetic (Myanglish) Tables · စာရိုက်နည်းဇယား
            </button>
            <button
              type="button"
              className={`nf-kbd-pill-tab ${guideTab === "overview" ? "active" : ""}`}
              onClick={() => setGuideTab("overview")}
            >
              📘 Full Keyboard &amp; Hardware Guide
            </button>
            {layoutId !== "myanglish" && (
              <button
                type="button"
                className="nf-kbd-pill-tab"
                onClick={() => {
                  setLayoutId("myanglish");
                  emitCuteToast("success", "Switched to MY · Phonetic 💬");
                }}
              >
                ⚡ Try MY · Phonetic Now
              </button>
            )}
          </div>
          {guideTab === "phonetic" ? (
            <div className="nf-kbd-guide-grid">
              <div className="nf-kbd-guide-card">
                <h4>၁။ ဗျည်းအစ ဇယား (Consonant Onsets)</h4>
                <table className="nf-kbd-table">
                  <thead>
                    <tr>
                      <th>Myanglish</th>
                      <th>မြန်မာ</th>
                      <th>Myanglish</th>
                      <th>မြန်မာ</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td><code>k / kh / g</code></td><td>က / ခ / ဂ</td><td><code>t / ht / d</code></td><td>တ / ထ / ဒ</td></tr>
                    <tr><td><code>ng / ny / n</code></td><td>င / ည / န</td><td><code>p / ph / b</code></td><td>ပ / ဖ / ဗ-ဘ</td></tr>
                    <tr><td><code>s, c / hs / z</code></td><td>စ / ဆ / ဇ</td><td><code>y, r / l / w</code></td><td>ယ-ရ / လ / ဝ</td></tr>
                    <tr><td><code>th / h / a</code></td><td>သ / ဟ / အ</td><td><code>ky, ch / sh</code></td><td>ကျ-ချ / ရှ</td></tr>
                    <tr><td><code>py / my / hw</code></td><td>ပြ-ဖျ / မြ-မျ / ဟွ-ဝှ</td><td><code>htw / khw / sw</code></td><td>ထွ / ခွ / စွ</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>၂။ သရနှင့် အသတ် ဇယား (Vowels, Rhymes &amp; Tones)</h4>
                <table className="nf-kbd-table">
                  <thead>
                    <tr>
                      <th>Ending</th>
                      <th>Unicode</th>
                      <th>Example</th>
                      <th>Output</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td><code>-a / -ar, -aa</code></td><td>အ / ာ-ါ</td><td><code>ka / lar</code></td><td>က / လာ</td></tr>
                    <tr><td><code>-i, -ee / -u, -oo</code></td><td>ိ-ီ / ု-ူ</td><td><code>ma thi bu</code></td><td>မသိဘူး</td></tr>
                    <tr><td><code>-ay, -e / -ae, -el</code></td><td>ေ / ဲ-ယ်</td><td><code>nay / chit tae</code></td><td>နေ / ချစ်တယ်</td></tr>
                    <tr><td><code>-aw / -o, -oe</code></td><td>ော / ို-ိုး</td><td><code>pyaw / min ko</code></td><td>ပြော / မင်းကို</td></tr>
                    <tr><td><code>-in / -an, -am</code></td><td>င် / န်-မ်</td><td><code>min / lan</code></td><td>မင် / လန်</td></tr>
                    <tr><td><code>-at, -ut / -auk</code></td><td>တ်-ပ် / ောက်</td><td><code>chit / thout</code></td><td>ချစ် / သောက်</td></tr>
                    <tr><td><code>-aung / -aing</code></td><td>ောင် / ိုင်</td><td><code>kaung / naing</code></td><td>ကောင်း / နိုင်</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="nf-kbd-guide-card" style={{ gridColumn: "1 / -1" }}>
                <h4>၃။ နေ့စဉ်သုံး ဝါကျ ဥပမာများ (1-Click Try or Type in MY·Phonetic)</h4>
                <table className="nf-kbd-table">
                  <thead>
                    <tr>
                      <th>Myanglish Input</th>
                      <th>Myanmar Output</th>
                      <th>Variants Supported</th>
                      <th>Try</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { raw: "mingalarpar", my: "မင်္ဂလာပါ", alts: "mingalaba, min ga lar par" },
                      { raw: "naykaunglar", my: "နေကောင်းလား", alts: "nay kaung lar, naykaungla" },
                      { raw: "kyayzutinpar", my: "ကျေးဇူးတင်ပါတယ်", alts: "kyay zu tin par tal, kyayzu" },
                      { raw: "chit tal", my: "ချစ်တယ်", alts: "chit tel, chit tae, chittal" },
                      { raw: "nga ma thi bu", my: "ငါမသိဘူး", alts: "ngamathibu, ma thi bu" },
                      { raw: "sa yay nay tal", my: "စာရေးနေတယ်", alts: "sayaynaytal, sa yay nay tae" },
                      { raw: "myanmar naing ngan", my: "မြန်မာနိုင်ငံ", alts: "myanmarnaingngan" },
                      { raw: "a myo tha mee", my: "အမျိုးသမီး", alts: "amyothamee, a khwin a yay (အခွင့်အရေး)" },
                    ].map((row) => (
                      <tr key={row.raw}>
                        <td><code>{row.raw}</code></td>
                        <td><strong>{row.my}</strong></td>
                        <td><small>{row.alts}</small></td>
                        <td>
                          <button
                            type="button"
                            className="nf-dd-btn"
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={() => {
                              playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                              replaceInTarget(0, `${row.my} `);
                            }}
                          >
                            Insert →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="nf-kbd-guide-grid">
              <div className="nf-kbd-guide-card">
                <h4>1. ဘာသာစကားနှင့် Layout များ (11 Languages)</h4>
                <ul>
                  <li><strong>MY · Phonetic (Myanglish):</strong> <code>mingalarpar</code>, <code>naykaunglar</code>, <code>chit tal</code> ရိုက်ပြီး <code>Space</code> နှိပ်ရုံဖြင့် မြန်မာစာ ပြောင်းပေးသည်။</li>
                  <li><strong>မြန်မာ Unicode (UTN #11):</strong> <strong>လက်ရေး (Visual ေ/ြ အရင်)</strong> နှင့် <strong>Myanmar3 (Logical)</strong> ၂ မျိုးလုံးပါဝင်ပြီး <em>မနြ်မာ</em> လို စာလုံးစီအမှားကို အလိုအလျောက် ပြင်ပေးသည်။</li>
                  <li><strong>တိုင်းရင်းသားနှင့် Pāḷi:</strong> မွန်၊ ရှမ်း၊ စကောကရင်၊ ဂေဘားကရင်၊ ရခိုင်၊ ကယား၊ ပါဠိ၊ Roman Pāḷi (Velthuis)။</li>
                </ul>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>2. Arrow Key ဖြင့် စာလုံးရွေးနည်း (Candidate Picker)</h4>
                <ul>
                  <li><strong>MY · Phonetic / Predictions:</strong> <code>↓</code> သို့မဟုတ် <code>→</code> / <code>←</code> ဖြင့် Suggestion bar ထဲက စာလုံးရွေးပြီး <code>Enter</code> (သို့) <code>Space</code> ဖြင့် ရိုက်ထည့်ပါ။</li>
                  <li><strong>Long-Press (ဖိနှိပ်) / Right-Click:</strong> ကီးကို ဖိထားလျှင် ပေါ်လာသော ပါဌ်ဆင့်/သင်္ကေတများကို <code>1–9</code> (သို့) <code>← → ↑ ↓</code> + <code>Enter</code> ဖြင့် ရွေးနိုင်သည်။</li>
                  <li><strong>Space / 🌐 ဖိထားခြင်း:</strong> ဘာသာစကားစာရင်း အမြန်ပြောင်း Menu ပွင့်လာမည်။</li>
                </ul>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>3. မြန်မာ ပါဌ်ဆင့် နှင့် အထူးစာလုံးများ (UTN #11)</h4>
                <ul>
                  <li><strong>ပါဌ်ဆင့် ◌္:</strong> <code>်</code> (<code>f</code>) ကို ၂ ချက် ဆက်တိုက်နှိပ်ပါ (<code>် + ် → ◌္</code>)။ ဥပမာ <code>မ + f + f + မ → မ္မ</code>။</li>
                  <li><strong>ကင်းစီး င်္:</strong> <code>င + ် + ်</code> နှိပ်ပါ (ဥပမာ <code>အ + င + f + f + လ + ိ + ပ + f → အင်္ဂလိပ်</code>)။</li>
                  <li><strong>Visual Coda-Medial Auto-Fix:</strong> <em>မနြ်မာ → မြန်မာ</em> လို ြ/ျ/ွ/ှ နောက်ကျသွားလျှင်လည်း Neko Myanmar Standard Engine က အလိုအလျောက် စီပေးသည်။</li>
                </ul>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>4. Laptop &amp; Desktop Physical Keyboard Standard</h4>
                <ul>
                  <li><strong>Shortcuts:</strong> <code>Ctrl+Space</code> / <code>Alt+Space</code> (ဘာသာစကားပြောင်း), <code>Ctrl+Shift+M</code> (HW KeyMap On/Off)။</li>
                  <li><strong>ANSI / ISO / JIS / Numpad Full Support:</strong> US Laptop (ANSI), UK/EU ISO (<code>IntlBackslash</code>), Japan JIS (<code>¥</code>, <code>ろ</code>), Full-Size Desktop <strong>Numpad</strong> (<code>0-9 . + - * / Enter</code>) အားလုံး Auto Support ဖြစ်သည်။</li>
                  <li><strong>Searchable 650+ Emojis (😊):</strong> Toolbar ထဲက 😊 ကို နှိပ်၍ English / မြန်မာ ဖြင့် Emoji များကို အမြန်ရှာနိုင်သည်။</li>
                </ul>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>5. English Grammar (481 Patterns) + Audio + Open Standard</h4>
                <ul>
                  <li><strong>English Writing Assistant:</strong> A1–C2 Grammar Checking, General/Formal/Academic tone, 421 Irregular Verbs။</li>
                  <li><strong>Neko Myanmar Standard (Open Source):</strong> Developer များနှင့် App များတွင် အခမဲ့သုံးရန် GitHub (<code>neko-myanmar-standard/</code>) တွင် JS/TS &amp; Kotlin SDK + <code>MYANGLISH-GUIDE.md</code> ထုတ်ပေးထားသည်။</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Online Shop Assistant / Seller Mode Drawer (Tone + Replies + Calculator + ;Shortcuts + Form + Vocab + Shop Profile) */}
      {activeTray === "seller" && !minimized && (
        <div
          className="nf-kbd-tray-panel nf-kbd-universal-panel nf-kbd-seller-panel"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="nf-kbd-tray-head">
            <strong>
              <ShoppingBag size={13} /> Seller Mode · Online Shop Assistant
            </strong>
            <div className="nf-kbd-tray-acts" style={{ flexWrap: "wrap", gap: 4 }}>
              {(
                [
                  { id: "female", label: "👩 ရှင့်" },
                  { id: "male", label: "👨 ခင်ဗျာ" },
                  { id: "neutral", label: "⚪ Neutral" },
                ] as const
              ).map((tOpt) => (
                <button
                  key={tOpt.id}
                  type="button"
                  className={`nf-dd-btn ${sellerProfile.tone === tOpt.id ? "active" : ""}`}
                  onClick={() => updateSellerProfile((prev) => ({ ...prev, tone: tOpt.id }))}
                  title={`Tone: ${tOpt.label}`}
                >
                  {tOpt.label}
                </button>
              ))}
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")} aria-label="Close Seller Mode">
                <X size={13} />
              </button>
            </div>
          </div>

          <div className="nf-kbd-uni-cats">
            {(
              [
                { id: "replies", label: "💬 Replies (311)" },
                { id: "calc", label: "🧮 Calc" },
                { id: "shortcuts", label: `⚡ ;Shortcuts (${SELLER_SHORTCUTS.length + sellerProfile.customShortcuts.length})` },
                { id: "form", label: "📋 Form & Promo" },
                { id: "vocab", label: "📖 Vocab & Pay" },
                { id: "shop", label: "🏪 Shop Profile" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`nf-kbd-pill-tab ${sellerTab === tab.id ? "active" : ""}`}
                onClick={() => setSellerTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {sellerTab === "replies" && (
            <>
              <div className="nf-kbd-seller-search-row">
                <input
                  type="search"
                  className="nf-kbd-emoji-search-input"
                  value={sellerSearch}
                  onChange={(e) => setSellerSearch(e.target.value)}
                  placeholder="Search 311 seller replies, prices, delivery, COD, Live sale..."
                />
                <button
                  type="button"
                  className={`nf-kbd-pill-tab ${sellerFavOnly ? "active" : ""}`}
                  onClick={() => setSellerFavOnly((v) => !v)}
                  title="Show starred favorite replies only"
                >
                  ⭐ ({sellerProfile.favorites.length})
                </button>
              </div>
              <div className="nf-kbd-uni-cats">
                <button
                  type="button"
                  className={`nf-kbd-pill-tab ${sellerCategory === "all" ? "active" : ""}`}
                  onClick={() => setSellerCategory("all")}
                >
                  All (16)
                </button>
                {SELLER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`nf-kbd-pill-tab ${sellerCategory === cat.id ? "active" : ""}`}
                    onClick={() => setSellerCategory(cat.id)}
                  >
                    {cat.icon} {cat.labelEn}
                  </button>
                ))}
              </div>
              <div className="nf-kbd-seller-list">
                {filteredSellerTemplates.length === 0 ? (
                  <div className="nf-kbd-pred-hint" style={{ padding: 10 }}>
                    No replies matched. Clear filter or star ⭐ templates to save Favorites.
                  </div>
                ) : (
                  filteredSellerTemplates.map((tpl) => {
                    const isFav = sellerProfile.favorites.includes(tpl.id);
                    const finalTxt = renderSellerText(tpl.text, sellerProfile.tone, sellerProfile);
                    const catLabel = SELLER_CATEGORIES.find((c) => c.id === tpl.category)?.labelEn || tpl.category;
                    return (
                      <div key={tpl.id} className="nf-kbd-seller-item">
                        <div className="nf-kbd-seller-item-main" onClick={() => insertSellerSnippet(finalTxt)}>
                          <div className="nf-kbd-seller-item-meta">
                            <span className="nf-kbd-seller-tag">{catLabel}</span>
                            {tpl.shortcut && <code>{tpl.shortcut}</code>}
                          </div>
                          <div className="nf-kbd-seller-item-text">{finalTxt}</div>
                        </div>
                        <div className="nf-kbd-seller-item-acts">
                          <button
                            type="button"
                            className={`nf-kbd-mini-btn ${isFav ? "active" : ""}`}
                            onClick={() => toggleSellerFavorite(tpl.id)}
                            title={isFav ? "Remove favorite" : "Save to Favorites"}
                          >
                            <Star size={11} />
                          </button>
                          <button
                            type="button"
                            className="nf-dd-btn"
                            onClick={() => insertSellerSnippet(finalTxt)}
                          >
                            Insert →
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {sellerTab === "calc" && (
            <div className="nf-kbd-seller-list nf-kbd-seller-calc">
              <div className="nf-kbd-seller-calc-grid">
                <label>
                  <span>Product Name (Optional)</span>
                  <input
                    type="text"
                    value={calcItemName}
                    onChange={(e) => setCalcItemName(e.target.value)}
                    placeholder="e.g. Oversized Tee"
                  />
                </label>
                <label>
                  <span>Unit Price (Ks)</span>
                  <input
                    type="number"
                    value={calcUnitPrice}
                    onChange={(e) => setCalcUnitPrice(e.target.value)}
                  />
                </label>
                <label>
                  <span>Qty (ခု/ထည်)</span>
                  <input
                    type="number"
                    min={1}
                    value={calcQty}
                    onChange={(e) => setCalcQty(e.target.value)}
                  />
                </label>
                <label>
                  <span>Discount (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={calcDiscountPct}
                    onChange={(e) => setCalcDiscountPct(e.target.value)}
                  />
                </label>
                <label>
                  <span>Delivery Fee (Ks)</span>
                  <input
                    type="number"
                    min={0}
                    value={calcDeliveryFee}
                    onChange={(e) => setCalcDeliveryFee(e.target.value)}
                  />
                </label>
                <label>
                  <span>Paid / Deposit (Ks)</span>
                  <input
                    type="number"
                    min={0}
                    value={calcPaidAmount}
                    onChange={(e) => setCalcPaidAmount(e.target.value)}
                  />
                </label>
              </div>
              <div className="nf-kbd-seller-calc-summary">
                <div className="nf-kbd-seller-calc-totals">
                  <span>Subtotal: <strong>{sellerInvoice.subtotal.toLocaleString()} Ks</strong></span>
                  {sellerInvoice.discountAmount > 0 && (
                    <span>Discount: <strong>-{sellerInvoice.discountAmount.toLocaleString()} Ks</strong></span>
                  )}
                  <span>Delivery: <strong>+{(Number(calcDeliveryFee) || 0).toLocaleString()} Ks</strong></span>
                  <span className="nf-kbd-seller-total-badge">
                    <Calculator size={12} /> Total: {sellerInvoice.total.toLocaleString()} ကျပ်
                  </span>
                  {(Number(calcPaidAmount) || 0) > 0 && (
                    <span>Balance: <strong>{sellerInvoice.balanceDue.toLocaleString()} ကျပ်</strong></span>
                  )}
                </div>
                <pre className="nf-kbd-seller-invoice-preview">{sellerInvoice.formattedText}</pre>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="nf-dd-btn active"
                    onClick={() => insertSellerSnippet(sellerInvoice.formattedText)}
                  >
                    Insert Invoice →
                  </button>
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(sellerInvoice.formattedText).catch(() => undefined);
                      emitCuteToast("success", "Invoice copied ✓");
                    }}
                  >
                    <Copy size={11} /> Copy
                  </button>
                </div>
              </div>
            </div>
          )}

          {sellerTab === "shortcuts" && (
            <div className="nf-kbd-seller-list">
              <div className="nf-kbd-seller-custom-sc">
                <input
                  type="text"
                  value={customScKey}
                  onChange={(e) => setCustomScKey(e.target.value)}
                  placeholder=";code (e.g. ;kpay)"
                  style={{ width: 120 }}
                />
                <input
                  type="text"
                  value={customScText}
                  onChange={(e) => setCustomScText(e.target.value)}
                  placeholder="Expanded Myanmar/English text..."
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="nf-dd-btn active"
                  onClick={() => {
                    const cleanCode = customScKey.trim().toLowerCase();
                    const sc = cleanCode.startsWith(";") ? cleanCode : `;${cleanCode}`;
                    if (sc.length < 2 || !customScText.trim()) return;
                    updateSellerProfile((prev) => ({
                      ...prev,
                      customShortcuts: [
                        { shortcut: sc, text: customScText.trim() },
                        ...prev.customShortcuts.filter((c) => c.shortcut.toLowerCase() !== sc),
                      ],
                    }));
                    setCustomScKey("");
                    setCustomScText("");
                    emitCuteToast("success", `Saved ${sc} ✓`);
                  }}
                >
                  <Plus size={11} /> Save
                </button>
              </div>
              <div className="nf-kbd-pred-hint" style={{ padding: "2px 4px" }}>
                Type any shortcut (e.g. <code>;mg</code> + Space) in ANY language mode to expand automatically!
              </div>
              {sellerProfile.customShortcuts.map((cs) => (
                <div key={cs.shortcut} className="nf-kbd-seller-item">
                  <div className="nf-kbd-seller-item-main" onClick={() => insertSellerSnippet(cs.text)}>
                    <div className="nf-kbd-seller-item-meta">
                      <code>{cs.shortcut}</code>
                      <span className="nf-kbd-seller-tag">Custom</span>
                    </div>
                    <div className="nf-kbd-seller-item-text">{adaptToneString(cs.text, sellerProfile.tone)}</div>
                  </div>
                  <button
                    type="button"
                    className="nf-kbd-mini-btn"
                    onClick={() =>
                      updateSellerProfile((prev) => ({
                        ...prev,
                        customShortcuts: prev.customShortcuts.filter((x) => x.shortcut !== cs.shortcut),
                      }))
                    }
                    title="Delete custom shortcut"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
              {SELLER_SHORTCUTS.map((entry) => {
                const expanded = renderSellerText(entry.text, sellerProfile.tone, sellerProfile);
                return (
                  <div key={entry.shortcut} className="nf-kbd-seller-item">
                    <div className="nf-kbd-seller-item-main" onClick={() => insertSellerSnippet(expanded)}>
                      <div className="nf-kbd-seller-item-meta">
                        <code>{entry.shortcut}</code>
                        <span className="nf-kbd-seller-tag">Quick Reply</span>
                      </div>
                      <div className="nf-kbd-seller-item-text">{expanded}</div>
                    </div>
                    <button
                      type="button"
                      className="nf-dd-btn"
                      onClick={() => insertSellerSnippet(expanded)}
                    >
                      Insert →
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {sellerTab === "form" && (
            <div className="nf-kbd-seller-list">
              <div className="nf-kbd-guide-card">
                <h4>📋 Complete Order Form (အော်ဒါတင်ရန် ဖောင်)</h4>
                <pre className="nf-kbd-seller-invoice-preview">{renderSellerText(SELLER_ORDER_FORM, sellerProfile.tone, sellerProfile)}</pre>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  <button
                    type="button"
                    className="nf-dd-btn active"
                    onClick={() => insertSellerSnippet(renderSellerText(SELLER_ORDER_FORM, sellerProfile.tone, sellerProfile))}
                  >
                    Insert Full Form →
                  </button>
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={() =>
                      insertSellerSnippet(
                        "#OnlineShopMM #MyanmarShop #ReadyStock #CashOnDelivery #LiveSaleMM",
                        true
                      )
                    }
                  >
                    # Hashtags
                  </button>
                </div>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>📣 Promo Caption Generator (FB / TikTok / Live)</h4>
                <div className="nf-kbd-seller-custom-sc">
                  <input
                    type="text"
                    value={promoProduct}
                    onChange={(e) => setPromoProduct(e.target.value)}
                    placeholder="Product Name"
                    style={{ flex: 1 }}
                  />
                  <input
                    type="text"
                    value={promoPrice}
                    onChange={(e) => setPromoPrice(e.target.value)}
                    placeholder="Price"
                    style={{ width: 90 }}
                  />
                  <select
                    value={promoFestival}
                    onChange={(e) => setPromoFestival(e.target.value)}
                    className="nf-kbd-emoji-search-input"
                    style={{ width: 145, height: 30 }}
                  >
                    {SELLER_PROMO_FESTIVALS.map((f) => (
                      <option key={f.label} value={f.label}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <pre className="nf-kbd-seller-invoice-preview">
                  {generateSellerPromoCaption(
                    promoProduct,
                    promoPrice,
                    promoFestival,
                    sellerProfile.tone,
                    sellerProfile.shopName
                  )}
                </pre>
                <button
                  type="button"
                  className="nf-dd-btn active"
                  style={{ marginTop: 6 }}
                  onClick={() =>
                    insertSellerSnippet(
                      generateSellerPromoCaption(
                        promoProduct,
                        promoPrice,
                        promoFestival,
                        sellerProfile.tone,
                        sellerProfile.shopName
                      )
                    )
                  }
                >
                  Insert Promo Caption →
                </button>
              </div>
            </div>
          )}

          {sellerTab === "vocab" && (
            <div className="nf-kbd-seller-list">
              <div className="nf-kbd-guide-card">
                <h4>💳 Payment &amp; Delivery Abbreviations</h4>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {SELLER_PAYMENT_ABBREVS.map((p) => (
                    <button
                      key={p.abbr}
                      type="button"
                      className="nf-kbd-pill-tab"
                      onClick={() => insertSellerSnippet(`${p.abbr} (${p.meaning})`, true)}
                      title={`${p.abbr} — ${p.meaning}`}
                    >
                      <strong>{p.abbr}</strong> · {p.meaning}
                    </button>
                  ))}
                </div>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>🛍️ Shop · Fashion · Cosmetics Vocabulary (1-Tap Insert)</h4>
                <table className="nf-kbd-table">
                  <thead>
                    <tr>
                      <th>English</th>
                      <th>မြန်မာ</th>
                      <th>Insert</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...SELLER_SHOP_VOCAB.slice(0, 20), ...SELLER_FASHION_VOCAB.slice(0, 10), ...SELLER_COSMETICS_VOCAB.slice(0, 10)].map(
                      (pair) => (
                        <tr key={`${pair.en}-${pair.my}`}>
                          <td>{pair.en}</td>
                          <td><strong>{pair.my}</strong></td>
                          <td>
                            <button
                              type="button"
                              className="nf-dd-btn"
                              onClick={() => insertSellerSnippet(pair.my, true)}
                            >
                              +
                            </button>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
              <div className="nf-kbd-guide-card">
                <h4>💬 Seller Quick Word Banks ({SELLER_WORD_BANKS.length} categories)</h4>
                {SELLER_WORD_BANKS.map((bank) => (
                  <div key={bank.category} style={{ marginBottom: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.8, marginBottom: 3 }}>{bank.category}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {bank.words.map((w) => (
                        <button
                          key={w}
                          type="button"
                          className="nf-kbd-pill-tab"
                          onClick={() => insertSellerSnippet(w, true)}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sellerTab === "shop" && (
            <div className="nf-kbd-seller-list nf-kbd-seller-calc">
              <div className="nf-kbd-seller-calc-grid">
                <label style={{ gridColumn: "1 / -1" }}>
                  <span>Shop Name (ဆိုင်နာမည်)</span>
                  <input
                    type="text"
                    value={sellerProfile.shopName}
                    onChange={(e) => updateSellerProfile((prev) => ({ ...prev, shopName: e.target.value }))}
                    placeholder="e.g. Neko Fashion Shop"
                  />
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span>Payment Accounts (KPay / WavePay / AYA / CB)</span>
                  <input
                    type="text"
                    value={sellerProfile.paymentAccounts}
                    onChange={(e) => updateSellerProfile((prev) => ({ ...prev, paymentAccounts: e.target.value }))}
                    placeholder="KBZPay 09-xxxxxxxxx (Name)"
                  />
                </label>
                <label>
                  <span>Default Price ({`{price}`})</span>
                  <input
                    type="text"
                    value={sellerProfile.defaultPrice}
                    onChange={(e) => updateSellerProfile((prev) => ({ ...prev, defaultPrice: e.target.value }))}
                  />
                </label>
                <label>
                  <span>Default Deli Fee ({`{fee}`})</span>
                  <input
                    type="number"
                    min={0}
                    value={sellerProfile.defaultDeliveryFee}
                    onChange={(e) =>
                      updateSellerProfile((prev) => ({
                        ...prev,
                        defaultDeliveryFee: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                  />
                </label>
                <label>
                  <span>Default Deli Days ({`{days}`})</span>
                  <input
                    type="text"
                    value={sellerProfile.defaultDays}
                    onChange={(e) => updateSellerProfile((prev) => ({ ...prev, defaultDays: e.target.value }))}
                  />
                </label>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", paddingTop: 4 }}>
                <button
                  type="button"
                  className="nf-dd-btn active"
                  onClick={() => insertSellerSnippet(`${sellerProfile.shopName || "Neko Shop"}\n${sellerProfile.paymentAccounts}`)}
                >
                  Insert Shop + Payment Info →
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    updateSellerProfile(() => DEFAULT_SELLER_PROFILE);
                    emitCuteToast("info", "Seller profile reset ✓");
                  }}
                >
                  <RotateCcw size={11} /> Reset Defaults
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modular Keyboard Modes Picker + Quick Utility Hub (Keeps Initial View Uncluttered!) */}
      {activeTray === "modes" && !minimized && (
        <div className="nf-kbd-tray-panel nf-kbd-modes-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="nf-kbd-tray-head">
            <strong><Blocks size={13} /> Modular Keyboard Modes · လုပ်ငန်းနယ်ပယ်အလိုက် Mode များ</strong>
            <div className="nf-kbd-tray-acts">
              <button type="button" className="nf-dd-btn" onClick={() => setActiveTray("universal")} title="Universal Pāḷi / Ethnic / Unicode">
                <Sparkles size={11} /> Pāḷi &amp; Unicode
              </button>
              <button type="button" className="nf-dd-btn" onClick={() => { refreshEnglishSentenceContext(); setActiveTray("english-grammar"); }} title="English 481 Patterns & Grammar">
                <BookOpen size={11} /> EN 481 Grammar
              </button>
              <button type="button" className="nf-dd-btn" onClick={() => setActiveTray("vault")} title="Autofill Vault">
                <KeyRound size={11} /> Vault
              </button>
              <button type="button" className="nf-dd-btn" onClick={() => setActiveTray("guide")} title="Complete Typing Guide">
                <HelpCircle size={11} /> Guide
              </button>
              <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")} aria-label="Close Modes">
                <X size={13} />
              </button>
            </div>
          </div>

          <div className="nf-kbd-modes-quickrow">
            <span className="nf-kbd-modes-hint">
              လိုအပ်သော Mode ကို ဖွင့်/ပိတ် (Pin) နိုင်ပြီး နှိပ်ရုံဖြင့် တိုက်ရိုက်သုံးနိုင်ပါသည်:
            </span>
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => {
                const order: KeyboardFormFactor[] = ["docked", "floating", "split", "onehand-right", "onehand-left"];
                const next = order[(order.indexOf(prefs.formFactor) + 1) % order.length];
                updatePref("formFactor", next);
                emitCuteToast("info", `Layout Form: ${next}`);
              }}
            >
              {isFloating ? <Move size={11} /> : isSplit ? <Columns2 size={11} /> : <PanelBottom size={11} />}
              <span> Form: {prefs.formFactor}</span>
            </button>
            {isOneHand && (
              <button
                type="button"
                className="nf-dd-btn"
                onClick={() => updatePref("formFactor", prefs.formFactor === "onehand-left" ? "onehand-right" : "onehand-left")}
              >
                <ArrowLeftRight size={11} /> Flip Hand
              </button>
            )}
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => {
                const next: KeyboardSoundProfile =
                  prefs.soundProfile === "soft" ? "mechanical" : prefs.soundProfile === "mechanical" ? "off" : "soft";
                updatePref("soundProfile", next);
                if (next !== "off") playKeyboardSound("char", next, prefs.soundVolume);
              }}
            >
              {prefs.soundProfile === "off" ? <VolumeX size={11} /> : <Volume2 size={11} />}
              <span> Sound: {prefs.soundProfile}</span>
            </button>
          </div>

          <div className="nf-kbd-modes-grid">
            {KEYBOARD_MODE_CATALOG.map((m) => {
              const pinned = prefs.enabledModes.includes(m.id);
              return (
                <div key={m.id} className={`nf-kbd-mode-card ${pinned ? "is-pinned" : ""}`}>
                  <div className="nf-kbd-mode-card-top">
                    <span className="nf-kbd-mode-ico">{m.icon}</span>
                    <div className="nf-kbd-mode-titles">
                      <strong>{m.nameEn}</strong>
                      <span>{m.nameMy}</span>
                    </div>
                    <button
                      type="button"
                      className={`nf-kbd-pin-btn ${pinned ? "active" : ""}`}
                      onClick={() => toggleModeEnabled(m.id)}
                      title={pinned ? "Unpin from top bar" : "Pin to top bar"}
                    >
                      <Pin size={11} /> {pinned ? "Pinned" : "Pin"}
                    </button>
                  </div>
                  <p className="nf-kbd-mode-desc">{m.taglineMy}</p>
                  <div className="nf-kbd-mode-tags">
                    {m.highlights.map((h) => (
                      <span key={h}>{h}</span>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="nf-dd-btn primary nf-kbd-mode-open-btn"
                    onClick={() => openKeyboardMode(m.id)}
                  >
                    Open {m.nameEn} →
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Specialty Modular Domain Mode Workspace (Student, Writer, Researcher, Dev, Language Learner, Social, Monastic, Office) */}
      {activeTray === "domain" && !minimized && (() => {
        const meta = KEYBOARD_MODE_CATALOG.find((x) => x.id === activeDomainMode);
        const snippets = DOMAIN_MODE_SNIPPETS[activeDomainMode] || [];
        const categories = ["all", ...Array.from(new Set(snippets.map((s) => s.category)))];
        const filtered = domainCatFilter === "all" ? snippets : snippets.filter((s) => s.category === domainCatFilter);
        const card = LANGUAGE_LEARNER_FLASHCARDS[flashcardIdx % LANGUAGE_LEARNER_FLASHCARDS.length];

        return (
          <div className="nf-kbd-tray-panel nf-kbd-domain-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="nf-kbd-tray-head">
              <strong>
                <span>{meta?.icon}</span> {meta?.nameEn} · {meta?.nameMy}
              </strong>
              <div className="nf-kbd-tray-acts">
                <button type="button" className="nf-dd-btn" onClick={() => setActiveTray("modes")}>
                  <Blocks size={11} /> Switch Mode
                </button>
                <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                  <X size={13} />
                </button>
              </div>
            </div>

            {activeDomainMode === "language_learner" && (
              <div className="nf-kbd-flashcard-box">
                <button
                  type="button"
                  className={`nf-kbd-flashcard ${flashcardFlipped ? "is-flipped" : ""}`}
                  onClick={() => setFlashcardFlipped((f) => !f)}
                  title="Tap to flip English <-> Myanmar meaning"
                >
                  <span className="nf-kbd-fc-lvl">{card.level} · Tap to Flip</span>
                  {!flashcardFlipped ? (
                    <>
                      <strong className="nf-kbd-fc-word">{card.front}</strong>
                      <span className="nf-kbd-fc-ipa">{card.ipa}</span>
                    </>
                  ) : (
                    <>
                      <strong className="nf-kbd-fc-word">{card.backMy}</strong>
                      <span className="nf-kbd-fc-ex">{card.exampleEn}</span>
                      <span className="nf-kbd-fc-ex">{card.exampleMy}</span>
                    </>
                  )}
                </button>
                <div className="nf-kbd-fc-acts">
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={() => speakKeyboardTextWeb(card.front, 0.95)}
                  >
                    <Volume2 size={11} /> Pronounce
                  </button>
                  <button
                    type="button"
                    className="nf-dd-btn primary"
                    onClick={() => {
                      replaceInTarget(0, `${card.front} (${card.backMy}) `);
                      emitCuteToast("success", `Inserted "${card.front}" ✓`);
                    }}
                  >
                    Insert Word →
                  </button>
                  <button
                    type="button"
                    className="nf-dd-btn"
                    onClick={() => {
                      setFlashcardFlipped(false);
                      setFlashcardIdx((i) => (i + 1) % LANGUAGE_LEARNER_FLASHCARDS.length);
                    }}
                  >
                    Next Card ({(flashcardIdx % LANGUAGE_LEARNER_FLASHCARDS.length) + 1}/{LANGUAGE_LEARNER_FLASHCARDS.length}) →
                  </button>
                </div>
              </div>
            )}

            <div className="nf-kbd-seller-cats">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={domainCatFilter === cat ? "active" : ""}
                  onClick={() => setDomainCatFilter(cat)}
                >
                  {cat === "all" ? "All" : cat}
                </button>
              ))}
            </div>

            <div className="nf-kbd-domain-grid">
              {filtered.map((snip, idx) => (
                <button
                  key={`${snip.label}-${idx}`}
                  type="button"
                  className="nf-kbd-domain-item"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                    replaceInTarget(0, snip.text);
                    emitCuteToast("success", `Inserted ${snip.label} ✓`);
                  }}
                >
                  <span className="nf-kbd-domain-cat">{snip.category}</span>
                  <strong>{snip.label}</strong>
                  {snip.subLabel && <small>{snip.subLabel}</small>}
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Myanmar Advanced Writing Assistant (Spelling Strictly Separated from Grammar / Style / Register / Honorifics) */}
      {activeTray === "myanmar-assistant" && !minimized && (() => {
        const activeSample = contentWriterDraft.trim() || getActualTextBeforeCaret(280) || sentenceContextText;
        const mySuggestions = analyzeMyanmarWriting(activeSample, {
          registerTarget: myAssistantRegister,
          honorificTarget: myAssistantHonorific,
          customWords: personalEntries.map((p) => p.word),
        });
        const spellingItems = mySuggestions.filter((s) => s.category === "spelling");
        const styleItems = mySuggestions.filter((s) => s.category === "style");

        return (
          <div className="nf-kbd-tray-panel nf-kbd-myasst-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="nf-kbd-tray-head">
              <strong><Wand2 size={13} /> မြန်မာစာ သတ်ပုံနှင့် စာဟန် အကြံပြုစနစ် (Non-Destructive Assistant)</strong>
              <div className="nf-kbd-tray-acts">
                <select
                  value={myAssistantRegister}
                  onChange={(e) => setMyAssistantRegister(e.target.value as RegisterTarget)}
                  aria-label="Register Style"
                >
                  <option value="literary">📜 စာစကား (Literary)</option>
                  <option value="spoken">💬 စကားပြော (Spoken)</option>
                  <option value="keep">🔒 Keep Original</option>
                </select>
                <select
                  value={myAssistantHonorific}
                  onChange={(e) => setMyAssistantHonorific(e.target.value as HonorificTarget)}
                  aria-label="Honorific Register"
                >
                  <option value="neutral">ဂါရဝသုံး: Neutral</option>
                  <option value="female">👩 ရှင့် (Female)</option>
                  <option value="male">👨 ခင်ဗျာ (Male)</option>
                  <option value="monastic">☸️ ဘုရား (Monastic)</option>
                </select>
                <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                  <X size={13} />
                </button>
              </div>
            </div>

            <div className="nf-kbd-myasst-note">
              သတ်ပုံအမှားပြင်ဆင်ချက် (Spelling) နှင့် စာဟန်/သဒ္ဒါ အကြံပြုချက် (Grammar &amp; Style) ကို ခွဲခြားပြသထားပြီး စာရေးသူကိုယ်တိုင် ရွေးချယ်မှသာ ပြင်ဆင်ပေးပါသည်။
            </div>

            <div className="nf-kbd-myasst-cols">
              <div className="nf-kbd-myasst-col is-spelling">
                <strong>🔴 သတ်ပုံစစ်ဆေးချက် · Spelling ({spellingItems.length})</strong>
                {spellingItems.length === 0 ? (
                  <p className="nf-kbd-myasst-empty">✅ သတ်ပုံအမှား မတွေ့ရှိပါ (စာရိုက်နေသည့် ဝါကျကို စစ်ဆေးပေးနေသည်)</p>
                ) : (
                  spellingItems.map((item) => (
                    <div key={item.id} className="nf-kbd-myasst-card">
                      <div className="nf-kbd-myasst-diff">
                        <del>{item.original}</del> → <ins>{item.replacement}</ins>
                      </div>
                      <small>{item.reasonMy}</small>
                      <button
                        type="button"
                        className="nf-dd-btn primary"
                        onClick={() => {
                          if (contentWriterDraft && contentWriterDraft.includes(item.original)) {
                            setContentWriterDraft((d) => d.replace(item.original, item.replacement));
                          } else {
                            replaceInTarget(0, ` ${item.replacement}`);
                          }
                          emitCuteToast("success", `Fixed spelling: ${item.replacement} ✓`);
                        }}
                      >
                        Fix Spelling →
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="nf-kbd-myasst-col is-style">
                <strong>✨ စာဟန်နှင့် ဝေါဟာရ အကြံပြုချက် · Optional Style ({styleItems.length})</strong>
                {styleItems.length === 0 ? (
                  <p className="nf-kbd-myasst-empty">
                    Formal, စာစကား/စကားပြော, Honorific, Punctuation (၊/။), Redundancy, Inclusive နှင့် Academic စာကြောင်းများ ရေးသားလိုက်ပါက ဤနေရာတွင် အကြံပြုပေးပါမည်။
                  </p>
                ) : (
                  styleItems.map((item) => (
                    <div key={item.id} className="nf-kbd-myasst-card">
                      <span className="nf-kbd-domain-cat">{item.pillarLabelMy}</span>
                      <div className="nf-kbd-myasst-diff">
                        <del>{item.original}</del> → <ins>{item.replacement}</ins>
                      </div>
                      <small>{item.reasonMy}</small>
                      <button
                        type="button"
                        className="nf-dd-btn"
                        onClick={() => {
                          if (contentWriterDraft && contentWriterDraft.includes(item.original)) {
                            setContentWriterDraft((d) => d.replace(item.original, item.replacement));
                          } else {
                            replaceInTarget(0, ` ${item.replacement}`);
                          }
                          emitCuteToast("info", `Applied optional suggestion ✓`);
                        }}
                      >
                        Apply Style Option →
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Content Writer Mode — Integrated Full-Keyboard Composer + Fancy Fonts + Myanmar Assistant */}
      {activeTray === "content-writer" && (() => {
        const styledOutput = stylizeFancyText(contentWriterDraft, fancyFont);
        const writerSuggestions = analyzeMyanmarWriting(contentWriterDraft, {
          registerTarget: myAssistantRegister,
          honorificTarget: myAssistantHonorific,
        });
        const hooks = DOMAIN_MODE_SNIPPETS.content_writer || [];

        return (
          <div className="nf-kbd-tray-panel nf-kbd-cw-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="nf-kbd-tray-head">
              <strong><Type size={13} /> Content Writer Studio · Fancy Fonts &amp; Full Keyboard</strong>
              <div className="nf-kbd-tray-acts">
                <button
                  type="button"
                  className={`nf-dd-btn ${fancyFont !== "normal" ? "primary" : ""}`}
                  onClick={() => {
                    if (fancyFont !== "normal") {
                      setFancyFont("normal");
                      emitCuteToast("info", "Fancy Font OFF → Normal ✓");
                    } else {
                      setFancyFont("bold_serif");
                      emitCuteToast("success", "✨ 𝐁𝐨𝐥𝐝 Fancy Live ON ✓");
                    }
                  }}
                >
                  {fancyFont !== "normal" ? "✨ Fancy ON (Tap→Off)" : "✨ Quick Bold ON"}
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    if (!contentWriterDraft) return;
                    setContentWriterDraft(quickFixZawgyiToUnicode(contentWriterDraft));
                    emitCuteToast("success", "Converted Zawgyi → Standard Unicode ✓");
                  }}
                >
                  Zg → Uni
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={async () => {
                    const out = styledOutput || contentWriterDraft;
                    if (!out) return;
                    await navigator.clipboard?.writeText(out).catch(() => undefined);
                    void recordClip(out, "local");
                    emitCuteToast("success", "Copied styled content ✓");
                  }}
                >
                  <Copy size={11} /> Copy
                </button>
                <button
                  type="button"
                  className="nf-dd-btn primary"
                  onClick={() => {
                    const out = styledOutput || contentWriterDraft;
                    if (!out) return;
                    const ext = externalDocInputRef.current;
                    if (ext && document.contains(ext)) {
                      ext.focus();
                      lastFocusedInputRef.current = ext;
                    } else {
                      lastFocusedInputRef.current = null;
                    }
                    window.setTimeout(() => {
                      replaceInTarget(0, out);
                      emitCuteToast("success", "Inserted into Document ✓");
                    }, 10);
                  }}
                >
                  Insert Post →
                </button>
                <button type="button" className="nf-kbd-mini-btn" onClick={() => setActiveTray("none")}>
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Fancy Font Selector Strip */}
            <div className="nf-kbd-fancy-strip" role="listbox" aria-label="Fancy Unicode Fonts">
              {FANCY_FONT_OPTIONS.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  className={`nf-kbd-fancy-pill ${fancyFont === font.id ? "active" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setFancyFont(font.id)}
                  title={`${font.label} · ${font.descMy}`}
                >
                  <span className="nf-kbd-fancy-prev">{font.preview}</span>
                  <span>{font.label}</span>
                </button>
              ))}
            </div>

            <div className="nf-kbd-cw-body">
              <textarea
                ref={contentWriterInputRef}
                data-writer-input="1"
                className="nf-kbd-cw-textarea"
                rows={3}
                value={contentWriterDraft}
                onChange={(e) => setContentWriterDraft(e.target.value)}
                onFocus={() => {
                  if (contentWriterInputRef.current) lastFocusedInputRef.current = contentWriterInputRef.current;
                }}
                placeholder="အောက်ပါ Full Keyboard (မြန်မာ / Myanglish / English) ဖြင့် Content များကို ရေးသားနိုင်ပါသည်… Fancy Font အလှနှင့် Myanmar Assistant ပါဝင်ပါသည်။"
              />
              {fancyFont !== "normal" && contentWriterDraft && (
                <div className="nf-kbd-cw-styled-preview">
                  <small>✨ {FANCY_FONT_OPTIONS.find((f) => f.id === fancyFont)?.label} Preview:</small>
                  <div>{styledOutput}</div>
                </div>
              )}
            </div>

            {/* Quick Social Hooks & Myanmar Assistant Badges inside Content Writer */}
            <div className="nf-kbd-cw-footer">
              <div className="nf-kbd-quick-pali-strip">
                {hooks.map((h) => (
                  <button
                    key={h.label}
                    type="button"
                    className="nf-kbd-quick-btn"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setContentWriterDraft((d) => `${d}${h.text}`)}
                  >
                    {h.label}
                  </button>
                ))}
                {writerSuggestions.slice(0, 2).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`nf-kbd-pred-chip ${s.category === "spelling" ? "kind-spell" : "kind-grammar-fix"}`}
                    onClick={() => {
                      setContentWriterDraft((d) => d.replace(s.original, s.replacement));
                      emitCuteToast("success", `${s.pillarLabelMy}: ${s.replacement} ✓`);
                    }}
                    title={s.reasonMy}
                  >
                    <Sparkles size={11} />
                    <span>{s.original} → {s.replacement}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

          {/* English Smart Writing, Register & Grammar Utility Strip (Active in Full & Companion modes!) */}
          {layoutId === "english" && (
            <div className="nf-kbd-quick-pali-strip">
              {(["all", "formal", "academic"] as GrammarRegisterMode[]).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  className={`nf-kbd-quick-btn ${grammarRegister === reg ? "active" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setGrammarRegister(reg)}
                  title={`Switch contextual English completions to ${reg} writing style`}
                >
                  {reg === "all" ? "General" : reg === "formal" ? "Formal" : "Academic"}
                </button>
              ))}
              {contextualHint && (
                <>
                  <span className="nf-kbd-gram-hint-badge" title={contextualHint.hint}>
                    {contextualHint.badge}
                  </span>
                  {contextualHint.completions.slice(0, 5).map((comp) => (
                    <button
                      key={comp}
                      type="button"
                      className="nf-kbd-quick-btn"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                        const addCommaTrim = comp.startsWith(",") && /\s$/.test(sentenceContextText);
                        replaceInTarget(addCommaTrim ? 1 : 0, `${comp} `);
                      }}
                    >
                      {comp}
                    </button>
                  ))}
                </>
              )}
              <button
                type="button"
                className={`nf-kbd-quick-btn ${grammarFindings.length > 0 ? "active" : ""}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  refreshEnglishSentenceContext();
                  setActiveTray("english-grammar");
                  setShowSettings(false);
                }}
              >
                📘 {grammarFindings.length > 0 ? `Fix (${grammarFindings.length})` : "481 Patterns"}
              </button>
            </div>
          )}

          {/* Neko Phonetic (Myanglish -> Myanmar Unicode) Utility Strip */}
          {layoutId === "myanglish" && (
            <div className="nf-kbd-quick-pali-strip">
              {(
                [
                  ["myanglish", "Phonetic", "Standard Myanglish → Myanmar (Space commits top choice)"],
                  ["live", "Live (တိုက်ရိုက်)", "Japanese-style Live Conversion right inside the editor"],
                  ["mixed", "Mixed (EN+မြန်)", "Keep English words & acronyms alongside Burmese (e.g. meeting)"],
                ] as Array<[MyanglishTypingMode, string, string]>
              ).map(([mId, lbl, tip]) => (
                <button
                  key={mId}
                  type="button"
                  className={`nf-kbd-quick-btn ${prefs.myanglishMode === mId ? "active" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => updatePref("myanglishMode", mId)}
                  title={tip}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                className={`nf-kbd-quick-btn ${prefs.myanglishClauseBuffer ? "active" : ""}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => updatePref("myanglishClauseBuffer", !prefs.myanglishClauseBuffer)}
                title="Compose multi-word Myanglish clauses with spaces (e.g. min ko chit tal) — Double-Space or Enter commits"
              >
                📝 Phrase: {prefs.myanglishClauseBuffer ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                className="nf-kbd-quick-btn"
                onPointerDown={(e) => e.preventDefault()}
                onClick={handlePhoneticBulkConvert}
                title="Bulk convert Myanglish paragraph/words before cursor into Myanmar Unicode"
              >
                ✨ Bulk Convert
              </button>
              <button
                type="button"
                className="nf-kbd-quick-btn"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  setShowSettings(true);
                  setSettingsTab("dictionary");
                  setActiveTray("none");
                }}
                title="Add custom Myanglish aliases or reset learned preferences"
              >
                + Alias
              </button>
              <button
                type="button"
                className={`nf-kbd-quick-btn ${activeTray === "guide" ? "active" : ""}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  setGuideTab("phonetic");
                  setActiveTray("guide");
                  setShowSettings(false);
                }}
                title="Open complete Phonetic (Myanglish) typing guide & tables"
              >
                📖 Tables
              </button>
            </div>
          )}

          {/* Quick Monastic Pāḷi, Kinzi, Stacking & Symbols Utility Strip (Always available in Compact Companion Mode too!) */}
          {(layoutId === "myanmar3" || layoutId === "pali" || layoutId === "roman-pali") && (
            <div className="nf-kbd-quick-pali-strip">
              {[
                { label: "◌္ Stack", out: VIRAMA_MARK, title: "Virama Stacking (U+1039) · Tip: Press ် (f) twice quickly!" },
                { label: "င်္ Kinzi", out: KINZI_SEQ, title: "Kinzi (င + ် + ္) · Tip: Press င + f + f!" },
                { label: "@", out: "@", title: "At sign @" },
                { label: "ဏ", out: "ဏ" },
                { label: "ဋ", out: "ဋ" },
                { label: "ဌ", out: "ဌ" },
                { label: "ဍ", out: "ဍ" },
                { label: "ဎ", out: "ဎ" },
                { label: "ဿ", out: "ဿ" },
                { label: "ဉ", out: "ဉ" },
                { label: "ဪ", out: "ဪ" },
                { label: "၏", out: "၏" },
                { label: "၌", out: "၌" },
                { label: "၍", out: "၍" },
                { label: "၎င်း", out: "၎င်း" },
                { label: "☸", out: "☸" },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="nf-kbd-quick-btn"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => emitComposedChar(item.out, "char")}
                  title={item.title || item.label}
                >
                  {item.label}
                </button>
              ))}
              {layoutId === "roman-pali" && currentWord.trim().length >= 2 && (
                <button
                  type="button"
                  className="nf-kbd-quick-btn active"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const converted = convertRomanPaliToMyanmar(currentWord.trim());
                    replaceInTarget(currentWord.length, converted);
                    updateCurrentWord(converted);
                  }}
                >
                  → {convertRomanPaliToMyanmar(currentWord.trim())}
                </button>
              )}
              <button
                type="button"
                className="nf-kbd-quick-btn"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  setActiveTray("universal");
                  setShowSettings(false);
                }}
              >
                + ပါဌ်ဆင့် / Explorer
              </button>
            </div>
          )}

          {/* Predictive Text, Live Grammar Fix Chip, Sensitive Input Shield & Smart Autofill */}
          <div className="nf-kbd-predict-bar" role="region" aria-label="Word Suggestions">
            {fancyFont !== "normal" && !isSensitiveInput && (
              <button
                type="button"
                className="nf-kbd-pred-chip kind-seller-sc"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  setFancyFont("normal");
                  emitCuteToast("info", "Fancy Text Turned OFF → Normal Abc ✓");
                }}
                title="Fancy Font ပိတ်ရန် နှိပ်ပါ (Switch back to Normal typing)"
              >
                <span>✨ {FANCY_FONT_OPTIONS.find((f) => f.id === fancyFont)?.preview || "𝐁"} ON · Tap→Normal</span>
              </button>
            )}
            {matchingSellerShortcuts.map((sc) => (
              <button
                key={sc.shortcut}
                type="button"
                className="nf-kbd-pred-chip kind-seller-sc"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  playKeyboardSound("space", prefs.soundProfile, prefs.soundVolume);
                  replaceInTarget(sc.replaceLen, sc.expanded + " ");
                  updateRecentTrail("");
                  updateCurrentWord("");
                  emitCuteToast("success", `⚡ ${sc.shortcut} → Expanded ✓`);
                }}
                title={`Tap to expand ${sc.shortcut} → ${sc.expanded}`}
              >
                <span>⚡ {sc.shortcut} → {sc.expanded.slice(0, 18)}{sc.expanded.length > 18 ? "…" : ""}</span>
              </button>
            ))}
            {topGrammarIssue && (
              <button
                type="button"
                className="nf-kbd-pred-chip kind-grammar-fix"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => handleApplyGrammarFix(topGrammarIssue)}
                title={`${topGrammarIssue.categoryLabel}: ${topGrammarIssue.message}`}
              >
                <Sparkles size={11} />
                <span>
                  {topGrammarIssue.title}: “{topGrammarIssue.replacementText}”
                </span>
              </button>
            )}
            {prefs.incognito && (
              <span
                className="nf-kbd-vault-priv is-incognito-pill"
                title="Incognito Mode active: personal learning, bigrams, adaptive touch learning & clipboard capture are paused"
              >
                <EyeOff size={11} /> 🕶️ Incognito · Learning Paused
              </span>
            )}
            {isSensitiveInput && (
              <span
                className="nf-kbd-vault-priv"
                title="Sensitive password/payment field detected: personal dictionary learning & prediction history paused automatically"
              >
                <ShieldCheck size={11} /> 🔒 Private Input · Learning Paused
              </span>
            )}
            {compState.preBase && (
              <span
                className="nf-kbd-comp-pill"
                title="Pending visual pre-base mark — tap a consonant next!"
              >
                {compState.preBase}◌
              </span>
            )}
            {hwLastHint && (
              <span
                className="nf-kbd-hw-pulse"
                title="Active Physical Keyboard Keystroke (Ctrl+Space to switch language)"
              >
                ⌨️ {hwLastHint}
              </span>
            )}
            {externalClipBanner && (
              <span className="nf-kbd-ext-clip-pill">
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => void handleKeyboardPaste(externalClipBanner)}
                  title={`Paste detected clipboard text: ${externalClipBanner}`}
                >
                  <ClipboardPaste size={11} />
                  <span>
                    Paste: “{externalClipBanner.replace(/\s+/g, " ").slice(0, 22)}
                    {externalClipBanner.length > 22 ? "…" : ""}”
                  </span>
                </button>
                <button
                  type="button"
                  className="nf-kbd-ext-clip-x"
                  onClick={() => setExternalClipBanner(null)}
                  aria-label="Dismiss clipboard pill"
                >
                  <X size={10} />
                </button>
              </span>
            )}
            {focusedFieldHint &&
              vaultItems
                .filter((v) => v.category === focusedFieldHint)
                .slice(0, 2)
                .map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className="nf-kbd-pred-chip kind-vault"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => void handleInsertVaultValue(v)}
                    title={`Autofill saved ${v.label}`}
                  >
                    <KeyRound size={11} />
                    <span>
                      {v.label}: {v.category === "password" ? "••••••" : v.value.slice(0, 22)}
                    </span>
                  </button>
                ))}
            {layoutId === "myanglish" && (phoneticCompose || phoneticLastCommit) ? (
              <>
                {phoneticRaw && (
                  <span className="nf-kbd-comp-pill" title="Active Myanglish composing buffer">
                    {phoneticRaw} →
                  </span>
                )}
                {(phoneticCompose?.candidates ?? phoneticLastCommit?.candidates ?? []).map((cand, idx) => (
                  <button
                    key={`${cand.text}-${cand.source}-${idx}`}
                    type="button"
                    className={`nf-kbd-pred-chip ${
                      idx === 0 || (phoneticLastCommit && cand.text === phoneticLastCommit.committed)
                        ? "kind-spell"
                        : "kind-dict"
                    } ${candNavIdx === idx ? "is-kbd-selected" : ""}`}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectPhoneticCandidate(cand.text)}
                    title={`${cand.source} · Tap or Arrow (←/→/↓) + Enter to ${phoneticRaw ? "commit" : "swap"} “${cand.text}”`}
                  >
                    {idx === 0 && <Sparkles size={11} />}
                    <span>{cand.text}</span>
                  </button>
                ))}
                {(phoneticRaw || phoneticLastCommit?.raw) && (
                  <button
                    type="button"
                    className={`nf-kbd-pred-chip kind-dict ${
                      candNavIdx === (phoneticCompose?.candidates ?? phoneticLastCommit?.candidates ?? []).length
                        ? "is-kbd-selected"
                        : ""
                    }`}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() =>
                      handleSelectPhoneticCandidate((phoneticRaw || phoneticLastCommit?.raw || "").trimEnd(), true)
                    }
                    title="Keep original English/Myanglish text"
                  >
                    <span>{(phoneticRaw || phoneticLastCommit?.raw || "").trimEnd()}</span>
                  </button>
                )}
                {phoneticRaw && (
                  <span className="nf-kbd-kbdnav-hint" title="Use Arrow keys (↓ / → / ←) + Enter or Space to pick candidate">
                    ← → ↵
                  </span>
                )}
                <span className="nf-kbd-model-badge" title={`${MYANGLISH_STATS.lexiconEntries} entries · ${MYANGLISH_STATS.totalAliases} Myanglish aliases`}>
                  {MYANGLISH_STATS.lexiconEntries.toLocaleString()}
                </span>
              </>
            ) : layoutId === "myanglish" ? (
              <>
                <span className="nf-kbd-pred-hint">
                  Type Myanglish (e.g. <code>mingalarpar</code>, <code>chit tal</code>, <code>naykaunglar</code>) · Space commits · ↓/→ selects
                </span>
                <span className="nf-kbd-model-badge" title={`Hybrid Rules (${MYANGLISH_STATS.onsets} onsets × ${MYANGLISH_STATS.rimes} rimes) + ${MYANGLISH_STATS.lexiconEntries} entries`}>
                  {MYANGLISH_STATS.lexiconEntries.toLocaleString()}
                </span>
              </>
            ) : mergedPredictions.length > 0 ? (
              <>
                {mergedPredictions.map((cand, idx) => (
                  <button
                    key={`${cand.text}-${idx}`}
                    type="button"
                    className={`nf-kbd-pred-chip kind-${cand.kind} ${candNavIdx === idx ? "is-kbd-selected" : ""}`}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectPrediction(cand)}
                    title={
                      cand.kind === "spell"
                        ? "Myanmar Spelling / Boundary Correction"
                        : cand.kind === "context102k"
                        ? `Neko 102k Context (${cand.domainTag || "general"} · ${cand.joinMode || "space"})`
                        : cand.kind === "personal"
                        ? "From Your Local Personal Dictionary"
                        : cand.kind === "next"
                        ? "Next-Word Suggestion (N-gram)"
                        : "Predictive Completion (Trie)"
                    }
                  >
                    {cand.kind === "spell" && <Sparkles size={11} />}
                    {cand.kind === "personal" && <span>★</span>}
                    {cand.kind === "context102k" && <span className="nf-kbd-pred-102k-dot">⚡</span>}
                    <span>{cand.text}</span>
                  </button>
                ))}
                <span className="nf-kbd-kbdnav-hint" title="Use ↓ / ← / → + Enter to pick prediction">
                  ↓ ← → ↵
                </span>
              </>
            ) : (
              <span className="nf-kbd-pred-hint">
                {loadedModels[activeLayout.id]
                  ? `${loadedModels[activeLayout.id]!.wordCount.toLocaleString()} words · ${loadedModels[activeLayout.id]!.source}`
                  : "Loading official lexical model…"}
              </span>
            )}
            {layoutId !== "myanglish" && loadedModels[activeLayout.id] && (
              <span
                className="nf-kbd-model-badge"
                title={`${loadedModels[activeLayout.id]!.source} (${loadedModels[activeLayout.id]!.license}) — ${loadedModels[activeLayout.id]!.wordCount.toLocaleString()} words${loadedModels[activeLayout.id]!.bigramCount ? ` + ${loadedModels[activeLayout.id]!.bigramCount.toLocaleString()} bigrams` : ""}`}
              >
                {Math.round(loadedModels[activeLayout.id]!.wordCount / 1000)}k
              </span>
            )}
          </div>

          {/* Main Keyboard Body: Only shown when Full Virtual Keyboard is Expanded */}
          {showFullGrid && (
            <div className={`nf-kbd-body ${isSplit ? "is-split" : ""}`}>
            {symbolLayer !== "letters" ? (
              (symbolLayer === "symbols1" ? SYMBOL_ROWS_PAGE_1 : SYMBOL_ROWS_PAGE_2).map((row, rIdx) => (
                <div key={`sym-${rIdx}`} className="nf-kbd-row">
                  {row.map((sym) => (
                    <button
                      key={`${rIdx}-${sym}`}
                      type="button"
                      className="nf-kbd-key sym-key"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => emitComposedChar(sym, "char")}
                    >
                      <span className="nf-kbd-key-main">{sym}</span>
                    </button>
                  ))}
                  {rIdx === 3 && (
                    <button
                      type="button"
                      className={`nf-kbd-key fn-key bksp-key ${pressedCode === "backspace" ? "pressed" : ""}`}
                      onPointerDown={startFastDelete}
                      onPointerUp={stopFastDelete}
                      onPointerLeave={stopFastDelete}
                      onPointerCancel={stopFastDelete}
                      title="Fast Delete (Hold to erase rapidly)"
                    >
                      <Delete size={16} />
                    </button>
                  )}
                </div>
              ))
            ) : (
              activeLayout.rows.map((row, rIdx) => {
                const splitIdx = Math.ceil(row.length / 2);
                const leftHalf = isSplit ? row.slice(0, splitIdx) : row;
                const rightHalf = isSplit ? row.slice(splitIdx) : [];

                return (
                  <div key={rIdx} className={`nf-kbd-row ${isSplit ? "split-row" : ""}`}>
                    <div className="nf-kbd-half">
                      {rIdx === 3 && (
                        <button
                          type="button"
                          className={`nf-kbd-key fn-key shift-key ${shifted || capsLock ? "active" : ""}`}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            unlockKeyboardAudio();
                          }}
                          onClick={() => {
                            playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
                            if (capsLock) {
                              setCapsLock(false);
                              setShifted(false);
                            } else {
                              setShifted((s) => !s);
                            }
                          }}
                          onDoubleClick={() => {
                            playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
                            setCapsLock((c) => !c);
                            setShifted(false);
                          }}
                          title="Shift (Double-tap for Caps Lock)"
                        >
                          <ArrowUp size={15} />
                          <span className="nf-kbd-fn-lbl">{capsLock ? "CAPS" : "Shift"}</span>
                        </button>
                      )}
                      {leftHalf.map(renderLetterKey)}
                      {!isSplit && rIdx === 3 && (
                        <button
                          type="button"
                          className={`nf-kbd-key fn-key bksp-key ${pressedCode === "backspace" ? "pressed" : ""}`}
                          onPointerDown={startFastDelete}
                          onPointerUp={stopFastDelete}
                          onPointerLeave={stopFastDelete}
                          onPointerCancel={stopFastDelete}
                          title="Fast Delete (Hold to erase rapidly)"
                        >
                          <Delete size={16} />
                        </button>
                      )}
                    </div>

                    {isSplit && (
                      <div className="nf-kbd-half">
                        {rightHalf.map(renderLetterKey)}
                        {rIdx === 3 && (
                          <button
                            type="button"
                            className={`nf-kbd-key fn-key bksp-key ${pressedCode === "backspace" ? "pressed" : ""}`}
                            onPointerDown={startFastDelete}
                            onPointerUp={stopFastDelete}
                            onPointerLeave={stopFastDelete}
                            onPointerCancel={stopFastDelete}
                            title="Fast Delete (Hold to erase rapidly)"
                          >
                            <Delete size={16} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Bottom Action Row: Compact 123 + Compact Globe + WIDE Laptop/Android Spacebar + Crisp Enter */}
            <div className={`nf-kbd-row bottom-row ${isSplit ? "split-row" : ""}`}>
              <div className="nf-kbd-half">
                <button
                  type="button"
                  className={`nf-kbd-key fn-key num-key ${symbolLayer !== "letters" ? "active" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    playKeyboardSound("modifier", prefs.soundProfile, prefs.soundVolume);
                    setSymbolLayer((cur) =>
                      cur === "letters" ? "symbols1" : cur === "symbols1" ? "symbols2" : "letters"
                    );
                  }}
                  title="Switch between Letters, Myanmar/English Digits & Math/Literary Symbols"
                >
                  <span>{symbolLayer === "letters" ? "၁၂၃" : symbolLayer === "symbols1" ? "#+=" : "ABC"}</span>
                </button>

                <button
                  type="button"
                  className="nf-kbd-key fn-key globe-key"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={cycleLanguage}
                  title={`Switch language → ${nextLang.nativeLabel} (Ctrl+Space)`}
                >
                  <Globe size={15} />
                  <span className="nf-kbd-globe-tag">{activeLayout.shortTag}</span>
                </button>

                {isSplit && (
                  <button
                    type="button"
                    className={`nf-kbd-key space-key ${pressedCode === "space" ? "pressed" : ""}`}
                    onPointerDown={handleSpacePointerDown}
                    onPointerUp={handleSpacePointerUp}
                    onPointerLeave={cancelSpaceHold}
                    onPointerCancel={cancelSpaceHold}
                    onContextMenu={(e) => e.preventDefault()}
                    title="Space (Hold to switch language)"
                  >
                    <Space size={14} /> <span>Space</span>
                  </button>
                )}
              </div>

              {!isSplit ? (
                <>
                  <button
                    type="button"
                    className={`nf-kbd-key space-key ${pressedCode === "space" ? "pressed" : ""}`}
                    onPointerDown={handleSpacePointerDown}
                    onPointerUp={handleSpacePointerUp}
                    onPointerLeave={cancelSpaceHold}
                    onPointerCancel={cancelSpaceHold}
                    onContextMenu={(e) => e.preventDefault()}
                    title="Spacebar (Hold to switch language)"
                  >
                    <Space size={15} />
                    <span className="nf-kbd-space-lbl">
                      {activeLayout.id === "myanmar3"
                        ? `${activeLayout.nativeLabel} · ${prefs.myanmarMethod === "visual" ? "လက်ရေး" : "စံ Unicode"}`
                        : activeLayout.nativeLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nf-kbd-key fn-key cursor-arrow-key"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => moveCursorBy(-1)}
                    title="Move Cursor Left"
                    aria-label="Move Cursor Left"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className="nf-kbd-key fn-key cursor-arrow-key"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => moveCursorBy(1)}
                    title="Move Cursor Right"
                    aria-label="Move Cursor Right"
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    className="nf-kbd-key fn-key enter-key"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => emitComposedChar("\n", "enter")}
                    title="Enter / New Line"
                  >
                    <CornerDownLeft size={15} />
                    <span className="nf-kbd-fn-lbl">Enter</span>
                  </button>
                </>
              ) : (
                <div className="nf-kbd-half">
                  <button
                    type="button"
                    className={`nf-kbd-key space-key ${pressedCode === "space" ? "pressed" : ""}`}
                    onPointerDown={handleSpacePointerDown}
                    onPointerUp={handleSpacePointerUp}
                    onPointerLeave={cancelSpaceHold}
                    onPointerCancel={cancelSpaceHold}
                    onContextMenu={(e) => e.preventDefault()}
                    title="Space (Hold to switch language)"
                  >
                    <Space size={14} /> <span>Space</span>
                  </button>
                  <button
                    type="button"
                    className="nf-kbd-key fn-key enter-key"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => emitComposedChar("\n", "enter")}
                    title="Enter / New Line"
                  >
                    <CornerDownLeft size={15} />
                  </button>
                </div>
              )}
            </div>
            </div>
          )}
    </section>
  );
}
