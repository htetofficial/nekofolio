import myanmarLexicon from "../assets/myanmar-lexicon.json";
import myanmarPosMap from "../assets/myanmar-pos.json";
import { zg2uni, uni2zg } from "../assets/rabbit.js";
import {
  checkMyanmarTextOffline,
  getMyanmarSpellEngineStats,
  type MyanmarSpellMatch,
} from "./myanmarSpellEngine";
import {
  canonicalizeMyanmarUnicode,
  convertDigitsToAscii,
  convertDigitsToBurmese,
  getMyanmarSegmenterEngineLabel,
  hasNativeMyanmarSegmenter,
  segmentBilingualSentences,
  segmentBilingualWords,
} from "./myanmarSegmenter";

export {
  convertDigitsToAscii,
  convertDigitsToBurmese,
  getMyanmarSegmenterEngineLabel,
  hasNativeMyanmarSegmenter,
  segmentBilingualSentences as segmentMyanmarSentences,
};

const LEXICON_SET = new Set<string>(myanmarLexicon as string[]);
const POS_MAP = myanmarPosMap as Record<string, string>;
const MAX_WORD_LEN = 16;

export interface MyanmarIssue {
  id: string;
  kind: "Encoding" | "Punctuation" | "Spacing" | "Repetition" | "Spelling" | "Grammar" | "Style";
  message: string;
  snippet: string;
  suggestions?: string[];
  source?: "mySpellChecker" | "mySpellCorrect";
  applyFix?: (text: string) => string;
}

export interface MyanmarAnalysis {
  myanmarWords: number;
  myanmarSyllables: number;
  englishWords: number;
  lexiconSize: number;
  freqDictSize: number;
  posTaggedCount: number;
  isMixedText: boolean;
  likelyZawgyi: boolean;
  issues: MyanmarIssue[];
  spellMatches: MyanmarSpellMatch[];
}

const MYANMAR_CHAR_RE = /[\u1000-\u109F]/;

/**
 * Rule-based Myanmar Unicode syllable breaker (sylbreak style).
 */
export function segmentMyanmarSyllables(text: string): string[] {
  const normalized = text.normalize("NFC");
  const broken = normalized.replace(
    /([\u1000-\u1021\u1023-\u1027\u1029-\u102A\u104E](?![\u103A\u1039]))/g,
    (match, _g1, offset: number, str: string) =>
      offset > 0 && str.charCodeAt(offset - 1) === 0x1039 ? match : `|${match}`
  );
  return broken
    .split("|")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && MYANMAR_CHAR_RE.test(s));
}

/**
 * Lexicon-based Myanmar word segmentation (Maximum Matching over 57,483 words).
 */
export function segmentMyanmarWordsLexicon(text: string): string[] {
  const syllables = segmentMyanmarSyllables(text);
  const words: string[] = [];
  let i = 0;

  while (i < syllables.length) {
    let matched = "";
    let matchedCount = 1;

    const maxLookahead = Math.min(MAX_WORD_LEN, syllables.length - i);
    for (let len = maxLookahead; len >= 2; len--) {
      const candidate = syllables.slice(i, i + len).join("");
      if (LEXICON_SET.has(candidate)) {
        matched = candidate;
        matchedCount = len;
        break;
      }
    }

    words.push(matched || syllables[i]);
    i += matchedCount;
  }

  return words;
}

/**
 * Hybrid Myanmar Word Segmentation:
 * Prefers Browser-native ICU Intl.Segmenter("my") for accurate Burmese word boundaries,
 * seamlessly backed by 57,483-word Lexicon Maximum Matching on older runtimes!
 */
export function segmentMyanmarWords(text: string): string[] {
  if (hasNativeMyanmarSegmenter()) {
    const icuWords = segmentBilingualWords(text).filter((w) => MYANMAR_CHAR_RE.test(w));
    if (icuWords.length > 0) return icuWords;
  }
  return segmentMyanmarWordsLexicon(text);
}

export function getMyanmarPosTag(word: string): string | undefined {
  return POS_MAP[canonicalizeMyanmarUnicode(word)];
}

export function detectZawgyi(text: string): boolean {
  if (!MYANMAR_CHAR_RE.test(text)) return false;
  if (/[\u1060-\u1097\u1033\u1034]/.test(text)) return true;
  // Lookbehind-free check for leading U+1031 or U+103B/U+103C before a consonant (Safari 15+ safe)
  const re = /(?:\u1031|[\u103B\u103C])[\u1000-\u1021]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index === 0) return true;
    const prev = text.charCodeAt(m.index - 1);
    const isConsOrMedial =
      (prev >= 0x1000 && prev <= 0x1021) || (prev >= 0x103b && prev <= 0x103e);
    if (!isConsOrMedial) return true;
  }
  return false;
}

export function normalizeMyanmarUnicode(text: string): string {
  return canonicalizeMyanmarUnicode(text)
    .replace(/\s+([၊။])/g, "$1")
    .replace(/ {2,}/g, " ");
}

/**
 * Official Rabbit Converter (Zawgyi -> Myanmar Unicode)
 */
export function convertZawgyiToUnicode(input: string): string {
  return normalizeMyanmarUnicode(zg2uni(input));
}

/**
 * Official Rabbit Converter (Myanmar Unicode -> Zawgyi)
 */
export function convertUnicodeToZawgyi(input: string): string {
  return uni2zg(input);
}

export function formatMyanmarDateCLDR(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("my-MM", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function analyzeMyanmarText(text: string): MyanmarAnalysis {
  const syllables = segmentMyanmarSyllables(text);
  const words = segmentMyanmarWords(text);
  const englishMatches = text.match(/\b[A-Za-z]{2,}\b/g) ?? [];
  const likelyZawgyi = detectZawgyi(text);
  const issues: MyanmarIssue[] = [];

  if (likelyZawgyi) {
    issues.push({
      id: "zawgyi-detected",
      kind: "Encoding",
      message:
        "Zawgyi encoding တွေ့ရှိရပါသည်။ Rabbit Converter ဖြင့် Myanmar Unicode သို့ ပြောင်းလဲသင့်ပါသည်။",
      snippet: "Zawgyi pattern",
      applyFix: (t) => convertZawgyiToUnicode(t),
    });
  }

  if (/\s+[၊။]/.test(text)) {
    issues.push({
      id: "space-before-punc",
      kind: "Punctuation",
      message: "ပုဒ်မ (။) သို့မဟုတ် ပုဒ်ထီး (၊) ရှေ့တွင် Space မလိုအပ်ပါ။",
      snippet: " ။ /  ၊",
      applyFix: (t) => t.replace(/\s+([၊။])/g, "$1"),
    });
  }

  if (/ {2,}/.test(text)) {
    issues.push({
      id: "double-spaces",
      kind: "Spacing",
      message: "Space နှစ်ခုဆက်တိုက် ဖြစ်နေသော နေရာများ တွေ့ရှိရပါသည်။",
      snippet: "  ",
      applyFix: (t) => t.replace(/ {2,}/g, " "),
    });
  }

  const repeatMatch = /([\u1000-\u109F]{2,})\s+\1/.exec(text);
  if (repeatMatch) {
    issues.push({
      id: "repeated-word",
      kind: "Repetition",
      message: `စကားလုံး ထပ်နေနိုင်ပါသည်: "${repeatMatch[1]}"`,
      snippet: repeatMatch[0],
      applyFix: (t) => t.replace(/([\u1000-\u109F]{2,})\s+\1/g, "$1"),
    });
  }

  // Run offline mySpellChecker + mySpellCorrect (SymSpell + Confusables + Syllable + Tense/Register)
  const spellMatches = checkMyanmarTextOffline(text, {
    enableSpell: true,
    enableGrammar: true,
    enableStyle: true,
    maxIssues: 40,
  });

  const seenIssueKeys = new Set<string>(issues.map((i) => `${i.kind}:${i.snippet}`));
  for (const m of spellMatches) {
    const mappedKind: MyanmarIssue["kind"] =
      m.kindLabel === "Zawgyi Encoding"
        ? "Encoding"
        : m.kindLabel === "Myanmar Punctuation"
        ? "Punctuation"
        : m.kindLabel === "Repeated Word"
        ? "Repetition"
        : m.severity === "spell"
        ? "Spelling"
        : m.severity === "style"
        ? "Style"
        : "Grammar";
    const key = `${mappedKind}:${m.problem}`;
    if (seenIssueKeys.has(key)) continue;
    seenIssueKeys.add(key);

    const bestSug = m.suggestions[0];
    issues.push({
      id: m.id,
      kind: mappedKind,
      message: m.message,
      snippet: m.problem,
      suggestions: m.suggestions,
      source: m.source,
      applyFix: bestSug
        ? (t: string) => t.replace(m.problem, bestSug)
        : undefined,
    });
  }

  const engineStats = getMyanmarSpellEngineStats();

  return {
    myanmarWords: words.length,
    myanmarSyllables: syllables.length,
    englishWords: englishMatches.length,
    lexiconSize: engineStats.totalLexiconWords,
    freqDictSize: engineStats.mySpellCorrectFreqWords,
    posTaggedCount: Object.keys(POS_MAP).length,
    isMixedText: syllables.length > 0 && englishMatches.length > 0,
    likelyZawgyi,
    issues,
    spellMatches,
  };
}
