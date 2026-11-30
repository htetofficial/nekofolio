/**
 * Offline Myanmar Spell, Syllable & Grammar Engine
 * Combines techniques & open MIT-licensed data/rules from:
 *  - mySpellChecker (myspellchecker.com, MIT): Syllable phonotactics, Myanmar confusables
 *    (medial swaps, aspiration, nasal, stop-coda, vowel length, digit-wa), compound/loanword
 *    error tables, missing asat/visarga, register mixing, and tense consistency.
 *  - mySpellCorrect (github.com/thuraaungjune/mySpellCorrect, MIT): 21,806-word Myanmar
 *    frequency dictionary (myPOS 3.0) + SymSpell symmetric-delete edit-distance correction
 *    with Damerau-Levenshtein OSA ranking.
 *  - Local 57,483-word Myanmar Lexicon + Rabbit Zawgyi-to-Unicode converter.
 */

import myanmarFreqRaw from "../assets/myanmar-freq-dict.json";
import myanmarLexiconRaw from "../assets/myanmar-lexicon.json";
import { zg2uni } from "../assets/rabbit.js";

export type MyanmarLintSeverity = "spell" | "grammar" | "style";

export interface MyanmarSpellMatch {
  id: string;
  /** Character offset (UTF-16 index) inside the input text */
  start: number;
  end: number;
  severity: MyanmarLintSeverity;
  kindLabel: string;
  problem: string;
  message: string;
  suggestions: string[];
  source: "mySpellChecker" | "mySpellCorrect";
}

export interface MyanmarSpellOptions {
  enableSpell?: boolean;
  enableGrammar?: boolean;
  enableStyle?: boolean;
  customDictionary?: string[];
  maxIssues?: number;
}

const MYANMAR_CHAR_RE = /[\u1000-\u109F]/;
const MYANMAR_CONSONANT_RE = /[\u1000-\u1021]/;

// ---------------------------------------------------------------------------
// 1. Unified 65K+ Frequency-Weighted Offline Myanmar Lexicon (lazy indexed)
// ---------------------------------------------------------------------------

let freqMapCache: Map<string, number> | null = null;
let symDeleteIndexCache: Map<string, string[]> | null = null;

export function getMyanmarFreqLexicon(): Map<string, number> {
  if (freqMapCache) return freqMapCache;
  const map = new Map<string, number>();

  // Base 57K lexicon entries (default base frequency = 4)
  for (const rawWord of myanmarLexiconRaw as string[]) {
    const w = rawWord.normalize("NFC").trim();
    if (w.length > 0) map.set(w, 4);
  }

  // Merge mySpellCorrect 21.8K real corpus frequencies (takes precedence)
  const freqObj = myanmarFreqRaw as Record<string, number>;
  for (const [rawWord, count] of Object.entries(freqObj)) {
    const w = rawWord.normalize("NFC").trim();
    if (!w) continue;
    const prev = map.get(w) ?? 0;
    map.set(w, Math.max(prev, count));
  }

  freqMapCache = map;
  return map;
}

/**
 * Build a fast SymSpell 1-delete symmetric index over the top frequency words
 * (from mySpellCorrect + high-value lexicon entries).
 * Checking deletes(query) against deletes(dict) finds all edit-distance <= 2 candidates in O(L)!
 */
function getSymSpellDeleteIndex(): Map<string, string[]> {
  if (symDeleteIndexCache) return symDeleteIndexCache;
  const freqMap = getMyanmarFreqLexicon();
  const idx = new Map<string, string[]>();

  const freqEntries = Object.entries(myanmarFreqRaw as Record<string, number>);
  const indexedWords = new Set<string>();

  const indexWord = (word: string) => {
    const chars = Array.from(word);
    if (chars.length < 2 || chars.length > 14) return;
    if (indexedWords.has(word)) return;
    indexedWords.add(word);

    for (let i = 0; i < chars.length; i++) {
      const del = chars.slice(0, i).concat(chars.slice(i + 1)).join("");
      let bucket = idx.get(del);
      if (!bucket) {
        bucket = [];
        idx.set(del, bucket);
      }
      if (bucket.length < 18) {
        bucket.push(word);
      }
    }
  };

  // Index all 21.8K mySpellCorrect words first (ordered by frequency)
  for (const [w] of freqEntries) {
    indexWord(w.normalize("NFC"));
  }
  // Also index common short-to-medium words from 57K lexicon (cap to keep memory < 15MB)
  let extra = 0;
  for (const w of freqMap.keys()) {
    if (extra >= 14000) break;
    if (!indexedWords.has(w) && w.length >= 2 && w.length <= 10) {
      indexWord(w);
      extra++;
    }
  }

  symDeleteIndexCache = idx;
  return idx;
}

// ---------------------------------------------------------------------------
// 2. Damerau-Levenshtein OSA Edit Distance (used by mySpellCorrect SymSpell)
// ---------------------------------------------------------------------------

export function damerauOsaDistance(a: string, b: string, maxDist = 3): number {
  if (a === b) return 0;
  const s1 = Array.from(a);
  const s2 = Array.from(b);
  const len1 = s1.length;
  const len2 = s2.length;
  if (Math.abs(len1 - len2) > maxDist) return maxDist + 1;
  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  const d: number[][] = Array.from({ length: len1 + 1 }, () =>
    new Array<number>(len2 + 1).fill(0)
  );
  for (let i = 0; i <= len1; i++) d[i][0] = i;
  for (let j = 0; j <= len2; j++) d[0][j] = j;

  for (let i = 1; i <= len1; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= len2; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      let val = Math.min(
        d[i - 1][j] + 1, // deletion
        d[i][j - 1] + 1, // insertion
        d[i - 1][j - 1] + cost // substitution
      );
      if (
        i > 1 &&
        j > 1 &&
        s1[i - 1] === s2[j - 2] &&
        s1[i - 2] === s2[j - 1]
      ) {
        val = Math.min(val, d[i - 2][j - 2] + 1); // transposition
      }
      d[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return d[len1][len2];
}

// ---------------------------------------------------------------------------
// 3. Myanmar Confusable Variant Generator (ported from mySpellChecker)
// ---------------------------------------------------------------------------

const MEDIAL_SWAP_PAIRS: ReadonlyArray<[string, string]> = [
  ["\u103C", "\u103B"], // ြ ↔ ျ
  ["\u103D", "\u103E"], // ွ ↔ ှ
];

const ASPIRATION_PAIRS: ReadonlyArray<[string, string]> = [
  ["\u1000", "\u1001"], // က ↔ ခ
  ["\u1002", "\u1003"], // ဂ ↔ ဃ
  ["\u1005", "\u1006"], // စ ↔ ဆ
  ["\u1010", "\u1011"], // တ ↔ ထ
  ["\u1012", "\u1013"], // ဒ ↔ ဓ
  ["\u1015", "\u1016"], // ပ ↔ ဖ
  ["\u1015", "\u1017"], // ပ ↔ ဗ
  ["\u1016", "\u1018"], // ဖ ↔ ဘ
  ["\u1017", "\u1018"], // ဗ ↔ ဘ
];

const NASAL_PAIRS: ReadonlyArray<[string, string]> = [
  ["\u1014\u103A", "\u1019\u103A"], // န် ↔ မ်
  ["\u1014\u103A", "\u1036"], // န် ↔ ံ
  ["\u1019\u103A", "\u1036"], // မ် ↔ ံ
];

const STOP_CODA_PAIRS: ReadonlyArray<[string, string]> = [
  ["\u1000\u103A", "\u1010\u103A"], // က် ↔ တ်
  ["\u1000\u103A", "\u1015\u103A"], // က် ↔ ပ်
  ["\u1010\u103A", "\u1015\u103A"], // တ် ↔ ပ်
];

const VOWEL_AND_VISUAL_PAIRS: ReadonlyArray<[string, string]> = [
  ["\u102D", "\u102E"], // ိ ↔ ီ
  ["\u102F", "\u1030"], // ု ↔ ူ
  ["\u102C", "\u102B"], // ာ ↔ ါ
  ["\u1009", "\u1025"], // ဉ ↔ ဥ (classic mySpellCorrect demo!)
  ["\u1040", "\u101D"], // ၀ (digit zero) ↔ ဝ (letter wa)
  ["\u1014", "\u100F"], // န ↔ ဏ
  ["\u101C", "\u1020"], // လ ↔ ဠ
  ["\u1005", "\u1007"], // စ ↔ ဇ
  ["\u1037", "\u1038"], // ့ ↔ း
];

function addPairSwaps(
  word: string,
  pairs: ReadonlyArray<[string, string]>,
  out: Set<string>
) {
  for (const [a, b] of pairs) {
    for (const [src, dst] of [
      [a, b],
      [b, a],
    ]) {
      let start = 0;
      while (true) {
        const idx = word.indexOf(src, start);
        if (idx < 0) break;
        out.add(word.slice(0, idx) + dst + word.slice(idx + src.length));
        start = idx + 1;
      }
    }
  }
}

export function generateMyanmarConfusableVariants(word: string): Set<string> {
  const norm = word.normalize("NFC");
  const out = new Set<string>();
  addPairSwaps(norm, MEDIAL_SWAP_PAIRS, out);
  addPairSwaps(norm, ASPIRATION_PAIRS, out);
  addPairSwaps(norm, NASAL_PAIRS, out);
  addPairSwaps(norm, STOP_CODA_PAIRS, out);
  addPairSwaps(norm, VOWEL_AND_VISUAL_PAIRS, out);

  // Tone/diacritic insert & delete (dot below ့, visarga း, ha-htoe ှ, wa-hswe ွ, asat ်)
  const tones = ["\u1037", "\u1038", "\u103A", "\u103E", "\u103D"];
  for (const ch of tones) {
    let start = 0;
    while (true) {
      const idx = norm.indexOf(ch, start);
      if (idx < 0) break;
      const del = norm.slice(0, idx) + norm.slice(idx + 1);
      if (del.length > 1) out.add(del);
      start = idx + 1;
    }
  }

  // Insert medial or tone after consonants
  const chars = Array.from(norm);
  for (let i = 0; i < chars.length; i++) {
    if (MYANMAR_CONSONANT_RE.test(chars[i])) {
      for (const m of ["\u103B", "\u103C", "\u103D", "\u103E"]) {
        out.add(chars.slice(0, i + 1).join("") + m + chars.slice(i + 1).join(""));
      }
    }
  }
  // Append missing final tone or asat at end of word
  for (const suffix of ["\u1037", "\u1038", "\u103A", "\u102C", "\u102D", "\u102E", "\u102F", "\u1030"]) {
    out.add(norm + suffix);
  }
  out.delete(norm);
  return out;
}

/**
 * Combined SymSpell (mySpellCorrect) + Myanmar Confusables (mySpellChecker) suggestion lookup.
 * Returns up to `limit` frequency-ranked offline suggestions.
 */
export function suggestMyanmarCorrections(
  word: string,
  limit = 5,
  customDict?: Set<string>
): Array<{ term: string; distance: number; frequency: number; via: "confusable" | "symspell" }> {
  const norm = word.normalize("NFC").trim();
  if (!norm || !MYANMAR_CHAR_RE.test(norm)) return [];

  const freqMap = getMyanmarFreqLexicon();
  const symIdx = getSymSpellDeleteIndex();
  const candidates = new Map<
    string,
    { distance: number; frequency: number; via: "confusable" | "symspell" }
  >();

  const consider = (
    term: string,
    via: "confusable" | "symspell",
    bonusDist = 0
  ) => {
    if (term === norm) return;
    const freq = customDict?.has(term) ? 500 : freqMap.get(term) ?? 0;
    if (freq <= 0) return;
    const dist = damerauOsaDistance(norm, term, 2) + bonusDist;
    if (dist > 2.2) return;
    const prev = candidates.get(term);
    if (!prev || dist < prev.distance || (dist === prev.distance && freq > prev.frequency)) {
      candidates.set(term, { distance: dist, frequency: freq, via });
    }
  };

  // A. Direct Myanmar confusable variants (highest precision for Burmese typos)
  for (const v of generateMyanmarConfusableVariants(norm)) {
    if (freqMap.has(v) || customDict?.has(v)) {
      consider(v, "confusable", -0.25);
    }
  }

  // B. SymSpell Symmetric Delete lookup (handles arbitrary 1-2 edit distance typos)
  const chars = Array.from(norm);
  // 1) If query itself is a 1-delete of a dictionary word (missing 1 char)
  const directBucket = symIdx.get(norm);
  if (directBucket) {
    for (const term of directBucket) consider(term, "symspell");
  }
  // 2) Delete 1 char from query -> check exact lexicon & delete index (substitution/deletion/transposition)
  for (let i = 0; i < chars.length; i++) {
    const del = chars.slice(0, i).concat(chars.slice(i + 1)).join("");
    if (freqMap.has(del)) consider(del, "symspell");
    const bucket = symIdx.get(del);
    if (bucket) {
      for (const term of bucket) consider(term, "symspell");
    }
  }

  return Array.from(candidates.entries())
    .map(([term, meta]) => ({ term, ...meta }))
    .sort((a, b) => {
      if (Math.abs(a.distance - b.distance) > 0.15) return a.distance - b.distance;
      return b.frequency - a.frequency;
    })
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// 4. Curated High-Precision Myanmar Error Tables (from mySpellChecker MIT)
// ---------------------------------------------------------------------------

interface CuratedRule {
  wrong: string;
  suggestions: string[];
  reason: string;
  severity: MyanmarLintSeverity;
}

const UNCONDITIONAL_MYANMAR_ERRORS: CuratedRule[] = [
  // Medial confusion (ျ ↔ ြ, ွ ↔ ှ, missing medial)
  { wrong: "ကြေးဇူး", suggestions: ["ကျေးဇူး"], reason: "ယပင့် (ျ) နှင့် ရရစ် (ြ) မှားယွင်းနေနိုင်ပါသည် — ကျေးဇူး", severity: "spell" },
  { wrong: "ကျိုးစား", suggestions: ["ကြိုးစား"], reason: "ယပင့် (ျ) နှင့် ရရစ် (ြ) မှားယွင်းနေနိုင်ပါသည် — ကြိုးစား", severity: "spell" },
  { wrong: "ပျည်ထောင်စု", suggestions: ["ပြည်ထောင်စု"], reason: "ပျည် → ပြည် (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "ပျည်နယ်", suggestions: ["ပြည်နယ်"], reason: "ပျည် → ပြည် (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "ပျည်တွင်း", suggestions: ["ပြည်တွင်း"], reason: "ပျည် → ပြည် (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "ပျည်ပ", suggestions: ["ပြည်ပ"], reason: "ပျည် → ပြည် (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "ကျေညာ", suggestions: ["ကြေညာ"], reason: "ကျေညာ → ကြေညာ (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "ပျောင်း", suggestions: ["ပြောင်း"], reason: "ပျောင်း → ပြောင်း (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "မျို့တော်", suggestions: ["မြို့တော်"], reason: "မျို့တော် → မြို့တော် (ရရစ် ြ ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "ကျြန်တော်", suggestions: ["ကျွန်တော်"], reason: "မလိုအပ်သော ရရစ် (ြ) ပါဝင်နေပါသည် — ကျွန်တော်", severity: "spell" },
  { wrong: "မျြန်မာ့", suggestions: ["မြန်မာ့"], reason: "ယပင့်နှင့် ရရစ် ထပ်နေပါသည် — မြန်မာ့", severity: "spell" },
  { wrong: "မျြန်မာ", suggestions: ["မြန်မာ"], reason: "ယပင့်နှင့် ရရစ် ထပ်နေပါသည် — မြန်မာ", severity: "spell" },
  { wrong: "မျြန်မြန်", suggestions: ["မြန်မြန်"], reason: "ယပင့်နှင့် ရရစ် ထပ်နေပါသည် — မြန်မြန်", severity: "spell" },
  { wrong: "မျြတ်စွာ", suggestions: ["မြတ်စွာ"], reason: "ယပင့်နှင့် ရရစ် ထပ်နေပါသည် — မြတ်စွာ", severity: "spell" },
  { wrong: "ဖေဆို", suggestions: ["ဖြေဆို"], reason: "ရရစ် (ြ) လိုနေပါသည် — ဖြေဆို", severity: "spell" },
  { wrong: "ကြောင်းသား", suggestions: ["ကျောင်းသား"], reason: "ကြောင်းသား → ကျောင်းသား (ယပင့် ျ)", severity: "spell" },
  { wrong: "ကြောင်းပို့", suggestions: ["ကျောင်းပို့"], reason: "ကြောင်းပို့ → ကျောင်းပို့ (ယပင့် ျ)", severity: "spell" },
  { wrong: "ထွက်ခြာ", suggestions: ["ထွက်ခွာ"], reason: "ထွက်ခြာ → ထွက်ခွာ (ဝဆွဲ ွ)", severity: "spell" },
  { wrong: "ကွောင်း", suggestions: ["ကောင်း"], reason: "မလိုအပ်သော ဝဆွဲ (ွ) ပါဝင်နေပါသည် — ကောင်း", severity: "spell" },
  { wrong: "ပြော့ပြ", suggestions: ["ပြောပြ"], reason: "ပြော့ပြ → ပြောပြ", severity: "spell" },

  // Compound, Consonant, Coda & Vowel Confusions (mySpellChecker curated)
  { wrong: "ကျန်မာ", suggestions: ["ကျန်းမာ"], reason: "ဝစ္စနှစ်လုံးပေါက် (း) လိုနေပါသည် — ကျန်းမာ", severity: "spell" },
  { wrong: "ကျမ်းမာ", suggestions: ["ကျန်းမာ"], reason: "ကျမ်းမာ → ကျန်းမာ (နသတ် န် ဖြင့် ရေးရပါမည်)", severity: "spell" },
  { wrong: "စာဖက်", suggestions: ["စာဖတ်"], reason: "စာဖက် → စာဖတ် (တသတ် တ်)", severity: "spell" },
  { wrong: "ဖက်နေ", suggestions: ["ဖတ်နေ"], reason: "ဖက်နေ → ဖတ်နေ (တသတ် တ်)", severity: "spell" },
  { wrong: "ပတ်ဝန်ကျင်", suggestions: ["ပတ်ဝန်းကျင်"], reason: "ပတ်ဝန်ကျင် → ပတ်ဝန်းကျင် (ဝစ္စပေါက် း လိုနေပါသည်)", severity: "spell" },
  { wrong: "သိချင်း", suggestions: ["သီချင်း"], reason: "သိချင်း → သီချင်း (လုံးကြီးတင်ဆန်ခတ် ီ)", severity: "spell" },
  { wrong: "ကုညီ", suggestions: ["ကူညီ"], reason: "ကုညီ → ကူညီ (နှစ်ချောင်းငင် ူ)", severity: "spell" },
  { wrong: "ဟင်သီးဟင်ရွက်", suggestions: ["ဟင်းသီးဟင်းရွက်"], reason: "ဝစ္စပေါက် (း) လိုနေပါသည် — ဟင်းသီးဟင်းရွက်", severity: "spell" },
  { wrong: "ပုဂံခတ်", suggestions: ["ပုဂံခေတ်"], reason: "ပုဂံခတ် → ပုဂံခေတ်", severity: "spell" },
  { wrong: "နေ့ လည်", suggestions: ["နေ့လည်"], reason: "စကားလုံးတွဲကြား Space မလိုအပ်ပါ — နေ့လည်", severity: "grammar" },
  { wrong: "စိးပွားရေး", suggestions: ["စီးပွားရေး"], reason: "စိးပွားရေး → စီးပွားရေး (လုံးကြီးတင်ဆန်ခတ် ီ)", severity: "spell" },
  { wrong: "ကျာင်း", suggestions: ["ကျောင်း"], reason: "ကျာင်း → ကျောင်း (သဝေထိုး ေ လိုနေပါသည်)", severity: "spell" },
  { wrong: "ကြိးကြပ်", suggestions: ["ကြီးကြပ်"], reason: "ကြိးကြပ် → ကြီးကြပ် (လုံးကြီးတင်ဆန်ခတ် ီ)", severity: "spell" },
  { wrong: "ခွင့်ပြူချက်", suggestions: ["ခွင့်ပြုချက်"], reason: "ခွင့်ပြူချက် → ခွင့်ပြုချက် (တစ်ချောင်းငင် ု)", severity: "spell" },
  { wrong: "ပြောင်းလည်း", suggestions: ["ပြောင်းလဲ"], reason: "ပြောင်းလည်း → ပြောင်းလဲ (နောက်ပစ် ဲ)", severity: "spell" },
  { wrong: "ဂုန်သိက္ခာ", suggestions: ["ဂုဏ်သိက္ခာ"], reason: "ဂုန် → ဂုဏ် (ဏကြီးသတ်)", severity: "spell" },
  { wrong: "သတ်မတ်", suggestions: ["သတ်မှတ်"], reason: "ဟထိုး (ှ) လိုနေပါသည် — သတ်မှတ်", severity: "spell" },
  { wrong: "သပ်မှတ်", suggestions: ["သတ်မှတ်"], reason: "သပ်မှတ် → သတ်မှတ် (တသတ် တ်)", severity: "spell" },
  { wrong: "ဖမ်တီး", suggestions: ["ဖန်တီး"], reason: "ဖမ်တီး → ဖန်တီး (နသတ် န်)", severity: "spell" },
  { wrong: "ဆမ်းစစ်", suggestions: ["ဆန်းစစ်"], reason: "ဆမ်းစစ် → ဆန်းစစ် (နသတ် န်)", severity: "spell" },
  { wrong: "ဖွံဖြိုး", suggestions: ["ဖွံ့ဖြိုး"], reason: "အောက်ကမြစ် (့) လိုနေပါသည် — ဖွံ့ဖြိုး", severity: "spell" },
  { wrong: "ဖွဖြိုး", suggestions: ["ဖွံ့ဖြိုး"], reason: "သေးသေးတင်နှင့် အောက်ကမြစ် လိုနေပါသည် — ဖွံ့ဖြိုး", severity: "spell" },
  { wrong: "ယဉ်ကျေးမူ", suggestions: ["ယဉ်ကျေးမှု"], reason: "ယဉ်ကျေးမူ → ယဉ်ကျေးမှု (ဟထိုး ှ နှင့် တစ်ချောင်းငင် ု)", severity: "spell" },
  { wrong: "နာခောင်း", suggestions: ["နှာခေါင်း"], reason: "နာခောင်း → နှာခေါင်း", severity: "spell" },
  { wrong: "လျာက်", suggestions: ["လျှောက်"], reason: "လျာက် → လျှောက်", severity: "spell" },
  { wrong: "ပိုးမွား", suggestions: ["ပိုးမွှား"], reason: "ပိုးမွား → ပိုးမွှား (ဟထိုး ှ)", severity: "spell" },
  { wrong: "ဂစားကွင်း", suggestions: ["ကစားကွင်း"], reason: "ဂစားကွင်း → ကစားကွင်း", severity: "spell" },
  { wrong: "ချွဲခြမ်း", suggestions: ["ခွဲခြမ်း"], reason: "ချွဲခြမ်း → ခွဲခြမ်း", severity: "spell" },
  { wrong: "ထင်သွင်း", suggestions: ["တင်သွင်း"], reason: "ထင်သွင်း → တင်သွင်း", severity: "spell" },
  { wrong: "ဂိုးသင်း", suggestions: ["ဂိုးသွင်း"], reason: "ဂိုးသင်း → ဂိုးသွင်း", severity: "spell" },
  { wrong: "ကြက်ဉ", suggestions: ["ကြက်ဥ"], reason: "ဉကလေး (ဉ) နှင့် ဥ (ဥ) မှားယွင်းနေပါသည် — ကြက်ဥ", severity: "spell" },
  { wrong: "ကွကျဉ", suggestions: ["ကြက်ဥ"], reason: "စာလုံးပေါင်း မှားယွင်းနေပါသည် — ကြက်ဥ", severity: "spell" },

  // Loanword misspellings (mySpellChecker)
  { wrong: "ကွန်ပြူတာ", suggestions: ["ကွန်ပျူတာ"], reason: "ကွန်ပြူတာ → ကွန်ပျူတာ (ယပင့် ျ)", severity: "spell" },
  { wrong: "ကွန်ပျုတာ", suggestions: ["ကွန်ပျူတာ"], reason: "ကွန်ပျုတာ → ကွန်ပျူတာ (နှစ်ချောင်းငင် ူ)", severity: "spell" },
  { wrong: "ပရောဂျတ်", suggestions: ["ပရောဂျက်"], reason: "ပရောဂျတ် → ပရောဂျက် (ကသတ် က်)", severity: "spell" },
  { wrong: "အင်တာနတ်", suggestions: ["အင်တာနက်"], reason: "အင်တာနတ် → အင်တာနက် (ကသတ် က်)", severity: "spell" },
  { wrong: "ဘက်ဂျက်", suggestions: ["ဘတ်ဂျက်"], reason: "ဘက်ဂျက် → ဘတ်ဂျက် (တသတ် တ်)", severity: "spell" },
  { wrong: "ဒီမိုကရီစီ", suggestions: ["ဒီမိုကရေစီ"], reason: "ဒီမိုကရီစီ → ဒီမိုကရေစီ", severity: "spell" },
  { wrong: "ဒီမိုကရေဆီ", suggestions: ["ဒီမိုကရေစီ"], reason: "ဒီမိုကရေဆီ → ဒီမိုကရေစီ", severity: "spell" },
  { wrong: "ဆော့ဝ်ဖဲ", suggestions: ["ဆော့ဖ်ဝဲ"], reason: "ဆော့ဝ်ဖဲ → ဆော့ဖ်ဝဲ", severity: "spell" },
  { wrong: "ဗီတမင်", suggestions: ["ဗီတာမင်"], reason: "ဗီတမင် → ဗီတာမင်", severity: "spell" },
  { wrong: "ဟိုတေလ်", suggestions: ["ဟိုတယ်"], reason: "ဟိုတေလ် → ဟိုတယ်", severity: "spell" },
  { wrong: "ဒီဇိင်း", suggestions: ["ဒီဇိုင်း"], reason: "ဒီဇိင်း → ဒီဇိုင်း (တစ်ချောင်းငင် ု လိုနေပါသည်)", severity: "spell" },
  { wrong: "ဆာဘာ", suggestions: ["ဆာဗာ"], reason: "ဆာဘာ → ဆာဗာ", severity: "spell" },

  // Colloquial contractions & formal style suggestions (purple style underline)
  { wrong: "ကျနော်", suggestions: ["ကျွန်တော်"], reason: "စံသတ်ပုံ (Formal Spelling): ကျနော် → ကျွန်တော်", severity: "style" },
  { wrong: "ကျမ", suggestions: ["ကျွန်မ"], reason: "စံသတ်ပုံ (Formal Spelling): ကျမ → ကျွန်မ", severity: "style" },
  { wrong: "သယ်ရင်း", suggestions: ["သူငယ်ချင်း"], reason: "စကားပြောအတိုကောက် — စံသတ်ပုံ: သူငယ်ချင်း", severity: "style" },
];

// Contextual confusion rules (mySpellChecker)
const CONTEXTUAL_RULES: Array<{
  wrong: string;
  suggestion: string;
  nextTriggers: string[];
  reason: string;
}> = [
  {
    wrong: "ကြောင်း",
    suggestion: "ကျောင်း",
    nextTriggers: ["ကို", "သား", "သူ", "ပို့", "အုပ်", "တိုက်", "တက်", "ဆင်း", "ဆရာ"],
    reason: "စာသင်ကျောင်းကို ရည်ညွှန်းလိုပါက ‘ကျောင်း’ (ယပင့် ျ) ဟု ရေးရပါမည်။",
  },
  {
    wrong: "ကြး",
    suggestion: "ကျေး",
    nextTriggers: ["ဇူး"],
    reason: "‘ကျေးဇူး’ ဟု ရေးသားရပါမည်။",
  },
];

// Register & Tense consistency lists (mySpellChecker)
const LITERARY_MARKERS = ["၏", "တွင်", "သော", "ဖြင့်", "၌", "သော်လည်း", "ယင်း", "ဤ"];
const COLLOQUIAL_ENDINGS = ["ပါတယ်", "တယ်", "မယ်", "နော်", "ဒါပေမဲ့", "ပေမဲ့"];
const PAST_ADVERBS = ["မနေ့က", "မနေ့", "အရင်က", "အရင်တုန်းက", "ယခင်က", "ပြီးခဲ့သော", "ပြီးခဲ့သည့်", "ပြီးခဲ့တဲ့", "လွန်ခဲ့သော", "လွန်ခဲ့သည့်"];
const FUTURE_ADVERBS = ["မနက်ဖြန်", "နက်ဖြန်", "နောက်နှစ်", "နောက်လ", "လာမည့်နှစ်", "လာမည့်လ", "လာမည့်အပတ်", "လာမယ့်အပတ်"];

// ---------------------------------------------------------------------------
// 5. Syllable Phonotactic & Orthography Checks (mySpellChecker)
// ---------------------------------------------------------------------------

function hasStrictZawgyiPattern(text: string): boolean {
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

function fixZeroDigitToWa(token: string): string {
  // Replace Myanmar digit zero (U+1040 ၀) with letter Wa (U+101D ဝ) when surrounded by Myanmar letters
  return token.replace(/\u1040/g, "\u101D");
}

function fixDiacriticOrder(token: string): string {
  return token
    // Collapse duplicate identical diacritics (e.g. ိိ, ုု, ာာ, ့့, းး, ််)
    .replace(/([\u102B-\u103E])\1+/g, "$1")
    // Reorder reversed medials: canonical Unicode order is ျ(103B) / ြ(103C) -> ွ(103D) -> ှ(103E)
    .replace(/\u103E([\u103B\u103C\u103D])/g, "$1\u103E")
    .replace(/\u103D([\u103B\u103C])/g, "$1\u103D")
    // Leading vowel E (U+1031) placed at start before consonant (not preceded by a consonant/medial)
    .replace(
      /\u1031([\u1000-\u1021][\u103B-\u103E]*)/g,
      (match, group: string, offset: number, str: string) => {
        if (offset > 0) {
          const prev = str.charCodeAt(offset - 1);
          if ((prev >= 0x1000 && prev <= 0x1021) || (prev >= 0x103b && prev <= 0x103e)) {
            return match;
          }
        }
        return `${group}\u1031`;
      }
    )
    // Remove invisible zero-width characters inside word
    .replace(/[\u200B-\u200D\uFEFF]/g, "");
}

// ---------------------------------------------------------------------------
// 6. Main Myanmar Spell & Grammar Analysis (Returns Exact Offsets for Inline & Panel)
// ---------------------------------------------------------------------------

export function checkMyanmarTextOffline(
  rawText: string,
  options: MyanmarSpellOptions = {}
): MyanmarSpellMatch[] {
  const enableSpell = options.enableSpell !== false;
  const enableGrammar = options.enableGrammar !== false;
  const enableStyle = options.enableStyle !== false;
  const maxIssues = options.maxIssues ?? 60;

  if (!rawText || !MYANMAR_CHAR_RE.test(rawText)) return [];

  const text = rawText;
  const matches: MyanmarSpellMatch[] = [];
  const occupied: Array<[number, number]> = [];
  const customSet = new Set(
    (options.customDictionary ?? []).map((w) => w.normalize("NFC").trim()).filter(Boolean)
  );
  const freqMap = getMyanmarFreqLexicon();

  const overlaps = (a: number, b: number) =>
    occupied.some(([x, y]) => a < y && b > x);

  const push = (m: Omit<MyanmarSpellMatch, "id">) => {
    if (matches.length >= maxIssues) return;
    if (m.end <= m.start) return;
    if (overlaps(m.start, m.end)) return;
    if (customSet.has(m.problem.normalize("NFC"))) return;
    occupied.push([m.start, m.end]);
    matches.push({
      ...m,
      id: `my-${m.severity}-${m.start}-${m.end}`,
    });
  };

  // --- Pass 1: Zawgyi Encoding Detection (per offending run) ---
  if (enableGrammar && hasStrictZawgyiPattern(text)) {
    const zgRunRe = /[\u1000-\u109F\u200B]+/g;
    let zm: RegExpExecArray | null;
    while ((zm = zgRunRe.exec(text)) !== null) {
      if (!hasStrictZawgyiPattern(zm[0])) continue;
      const converted = zg2uni(zm[0]).normalize("NFC");
      if (converted && converted !== zm[0]) {
        push({
          start: zm.index,
          end: zm.index + zm[0].length,
          severity: "grammar",
          kindLabel: "Zawgyi Encoding",
          problem: zm[0],
          message: "Zawgyi encoding တွေ့ရှိရပါသည်။ Myanmar Unicode သို့ ပြောင်းလဲပါ။",
          suggestions: [converted],
          source: "mySpellChecker",
        });
      }
    }
    // If Zawgyi detected, stop before running Unicode dictionary passes to avoid noise
    if (matches.length > 0) return matches;
  }

  // --- Pass 2: Punctuation Spacing & Repeated Myanmar Words ---
  if (enableGrammar) {
    const puncSpaceRe = /\s+([၊။])/g;
    let pm: RegExpExecArray | null;
    while ((pm = puncSpaceRe.exec(text)) !== null) {
      push({
        start: pm.index,
        end: pm.index + pm[0].length,
        severity: "grammar",
        kindLabel: "Myanmar Punctuation",
        problem: pm[0],
        message: "ပုဒ်မ (။) သို့မဟုတ် ပုဒ်ထီး (၊) ရှေ့တွင် Space မလိုအပ်ပါ။",
        suggestions: [pm[1]],
        source: "mySpellChecker",
      });
    }

    const repeatRe = /([\u1000-\u109F]{2,})\s+\1(?![\u1000-\u109F])/g;
    let rm: RegExpExecArray | null;
    while ((rm = repeatRe.exec(text)) !== null) {
      push({
        start: rm.index,
        end: rm.index + rm[0].length,
        severity: "grammar",
        kindLabel: "Repeated Word",
        problem: rm[0],
        message: `မြန်မာစကားလုံး ထပ်နေပါသည် — “${rm[1]}”`,
        suggestions: [rm[1]],
        source: "mySpellChecker",
      });
    }
  }

  // --- Pass 3: Curated Unconditional Myanmar Spelling, Loanword & Style Rules ---
  for (const rule of UNCONDITIONAL_MYANMAR_ERRORS) {
    if (rule.severity === "spell" && !enableSpell) continue;
    if (rule.severity === "grammar" && !enableGrammar) continue;
    if (rule.severity === "style" && !enableStyle) continue;

    let idx = 0;
    while (true) {
      const found = text.indexOf(rule.wrong, idx);
      if (found < 0) break;
      const end = found + rule.wrong.length;
      // Avoid matching inside a longer valid word where the rule's target is only a partial fragment
      // (e.g., avoid flagging "ကျမ" inside "ကျမယ်" or "ကျမည့်")
      const nextChar = text[end] ?? "";
      const isShortColloq = rule.wrong === "ကျမ" && /[\u1000-\u103E]/.test(nextChar);
      if (!isShortColloq) {
        push({
          start: found,
          end,
          severity: rule.severity,
          kindLabel:
            rule.severity === "style"
              ? "Myanmar Formal Style"
              : rule.severity === "grammar"
              ? "Myanmar Spacing"
              : "Myanmar Spelling",
          problem: rule.wrong,
          message: rule.reason,
          suggestions: rule.suggestions,
          source: "mySpellChecker",
        });
      }
      idx = found + 1;
    }
  }

  // --- Pass 4: Contextual Confusions (e.g. ကြောင်း + သား -> ကျောင်း) ---
  if (enableSpell) {
    for (const rule of CONTEXTUAL_RULES) {
      let idx = 0;
      while (true) {
        const found = text.indexOf(rule.wrong, idx);
        if (found < 0) break;
        const end = found + rule.wrong.length;
        const after = text.slice(end, end + 10).trimStart();
        if (rule.nextTriggers.some((trig) => after.startsWith(trig))) {
          push({
            start: found,
            end,
            severity: "spell",
            kindLabel: "Myanmar Context Spell",
            problem: rule.wrong,
            message: rule.reason,
            suggestions: [rule.suggestion],
            source: "mySpellChecker",
          });
        }
        idx = found + 1;
      }
    }
  }

  // --- Pass 5: Missing Asat on Final Particles (တယ / မယ / သည at boundary) ---
  if (enableSpell) {
    const missingAsatRe = /(တယ|မယ|သည)(?=[\s၊။,.;:!?)]|$)/g;
    const asatMap: Record<string, string> = {
      တယ: "တယ်",
      မယ: "မယ်",
      သည: "သည်",
    };
    let am: RegExpExecArray | null;
    while ((am = missingAsatRe.exec(text)) !== null) {
      const fix = asatMap[am[1]];
      if (fix) {
        push({
          start: am.index,
          end: am.index + am[1].length,
          severity: "spell",
          kindLabel: "Missing Asat (်)",
          problem: am[1],
          message: `အသတ် (်) လိုနေပါသည် — “${am[1]}” → “${fix}”`,
          suggestions: [fix],
          source: "mySpellChecker",
        });
      }
    }
  }

  // --- Pass 6: Per-Token Orthography (Digit ၀ vs ဝ, Diacritic Order, Zero-Width) & SymSpell ---
  const tokenRe = /[\u1000-\u109F\u200B-\u200D\uFEFF]+/g;
  let tm: RegExpExecArray | null;
  while ((tm = tokenRe.exec(text)) !== null) {
    if (matches.length >= maxIssues) break;
    const rawTok = tm[0];
    const start = tm.index;
    const end = start + rawTok.length;
    if (overlaps(start, end)) continue;

    // 6a. Digit Zero (၀ U+1040) mixed with Myanmar letters -> Letter Wa (ဝ U+101D)
    if (
      enableSpell &&
      rawTok.includes("\u1040") &&
      /[\u1000-\u103F]/.test(rawTok) &&
      !/^[\u1040-\u1049]+$/.test(rawTok)
    ) {
      const fixed = fixZeroDigitToWa(rawTok);
      push({
        start,
        end,
        severity: "spell",
        kindLabel: "Digit ၀ vs Letter ဝ",
        problem: rawTok,
        message: `သုညဂဏန်း (၀) အစား ဝလုံး (ဝ) ကို သုံးရပါမည် — “${fixed}”`,
        suggestions: [fixed],
        source: "mySpellChecker",
      });
      continue;
    }

    // 6b. Malformed diacritic order / duplicate diacritics / invisible zero-width chars
    if (enableGrammar) {
      const repaired = fixDiacriticOrder(rawTok);
      if (repaired !== rawTok) {
        push({
          start,
          end,
          severity: "grammar",
          kindLabel: "Myanmar Syllable Order",
          problem: rawTok,
          message: "မြန်မာ Unicode စာလုံးအစီအစဉ် သို့မဟုတ် ထပ်နေသော သရ/ဗျည်းတွဲ ပြင်ဆင်ရန်။",
          suggestions: [repaired],
          source: "mySpellChecker",
        });
        continue;
      }
    }

    // 6c. Offline SymSpell + Confusable Checking (mySpellCorrect + mySpellChecker)
    if (enableSpell) {
      const norm = rawTok.normalize("NFC");
      // Skip pure Myanmar numerals or punctuation
      if (/^[\u1040-\u104B]+$/.test(norm)) continue;
      if (norm.length < 3 || norm.length > 14) continue;
      if (freqMap.has(norm) || customSet.has(norm)) continue;

      // Check if token cleanly decomposes into known dictionary words via greedy max-match
      const syllables = segmentSyllablesLocal(norm);
      if (canSegmentCleanly(syllables, freqMap, customSet)) continue;

      // Run SymSpell + Confusable search for high-confidence correction
      const sugs = suggestMyanmarCorrections(norm, 4, customSet);
      // Require strong corpus frequency (from mySpellCorrect) or confusable hit to avoid false positives on names
      const strongSugs = sugs.filter(
        (s) =>
          (s.via === "confusable" && s.frequency >= 4) ||
          (s.distance <= 1 && s.frequency >= 12) ||
          (s.distance <= 2 && s.frequency >= 80)
      );

      if (strongSugs.length > 0) {
        const best = strongSugs[0];
        push({
          start,
          end,
          severity: "spell",
          kindLabel:
            best.via === "confusable"
              ? "Myanmar Confusable"
              : "Myanmar Spelling (SymSpell)",
          problem: rawTok,
          message: `စာလုံးပေါင်း မှားယွင်းနေနိုင်ပါသည် — “${best.term}” ဟု ဆိုလိုပါသလား။`,
          suggestions: strongSugs.map((s) => s.term),
          source: best.via === "confusable" ? "mySpellChecker" : "mySpellCorrect",
        });
      }
    }
  }

  // --- Pass 7: Sentence-Level Myanmar Tense & Register Checks (mySpellChecker) ---
  if (enableGrammar || enableStyle) {
    const sentences = text.match(/[^။\n]+[။\n]?|[။\n]/g) ?? [];
    let offset = 0;
    for (const sent of sentences) {
      const sLen = sent.length;
      if (sLen > 6 && MYANMAR_CHAR_RE.test(sent)) {
        // 7a. Past adverb + Future ending mismatch
        if (enableGrammar) {
          const pastAdv = PAST_ADVERBS.find((a) => sent.includes(a));
          const futEndMatch = /(ပါမယ်|ပါမည်|လိမ့်မည်|လိမ့်မယ်|မယ်|မည်)(?=[။\s]*$)/.exec(sent.trimEnd());
          if (pastAdv && futEndMatch) {
            const relIdx = sent.lastIndexOf(futEndMatch[1]);
            const fixMap: Record<string, string> = {
              မယ်: "တယ်",
              ပါမယ်: "ပါတယ်",
              မည်: "သည်",
              ပါမည်: "ပါသည်",
              လိမ့်မည်: "ခဲ့သည်",
              လိမ့်မယ်: "ခဲ့တယ်",
            };
            const fix = fixMap[futEndMatch[1]] || "ခဲ့သည်";
            push({
              start: offset + relIdx,
              end: offset + relIdx + futEndMatch[1].length,
              severity: "grammar",
              kindLabel: "Myanmar Tense Mismatch",
              problem: futEndMatch[1],
              message: `အတိတ်ကာလပြ “${pastAdv}” နှင့် အနာဂတ်ကာလ “${futEndMatch[1]}” မကိုက်ညီပါ — “${fix}” ဖြစ်သင့်ပါသည်။`,
              suggestions: [fix],
              source: "mySpellChecker",
            });
          }

          // 7b. Future adverb + Past ending mismatch
          const futAdv = FUTURE_ADVERBS.find((a) => sent.includes(a));
          const pastEndMatch = /(ခဲ့ပါတယ်|ခဲ့တယ်|ခဲ့ပါသည်|ခဲ့သည်)(?=[။\s]*$)/.exec(sent.trimEnd());
          if (futAdv && pastEndMatch) {
            const relIdx = sent.lastIndexOf(pastEndMatch[1]);
            const fix = pastEndMatch[1].includes("သည်") ? "မည်" : "မယ်";
            push({
              start: offset + relIdx,
              end: offset + relIdx + pastEndMatch[1].length,
              severity: "grammar",
              kindLabel: "Myanmar Tense Mismatch",
              problem: pastEndMatch[1],
              message: `အနာဂတ်ကာလပြ “${futAdv}” နှင့် အတိတ်ကာလ “${pastEndMatch[1]}” မကိုက်ညီပါ — “${fix}” ဖြစ်သင့်ပါသည်။`,
              suggestions: [fix],
              source: "mySpellChecker",
            });
          }
        }

        // 7c. Register Mixing (Literary formal particles mixed with colloquial ending)
        if (enableStyle) {
          const litCount = LITERARY_MARKERS.filter((m) => sent.includes(m)).length;
          if (litCount >= 2) {
            const colEnd = COLLOQUIAL_ENDINGS.find((c) =>
              sent.trimEnd().replace(/။$/, "").endsWith(c)
            );
            if (colEnd) {
              const relIdx = sent.lastIndexOf(colEnd);
              const litSug =
                colEnd === "ပါတယ်"
                  ? "ပါသည်"
                  : colEnd === "တယ်"
                  ? "သည်"
                  : colEnd === "မယ်"
                  ? "မည်"
                  : "သော်လည်း";
              push({
                start: offset + relIdx,
                end: offset + relIdx + colEnd.length,
                severity: "style",
                kindLabel: "Myanmar Register Mixing",
                problem: colEnd,
                message: `စာရေးဟန် (Formal) နှင့် စကားပြောဟန် “${colEnd}” ရောနှောနေပါသည် — “${litSug}” ဟု တစ်သမတ်တည်း သုံးနိုင်ပါသည်။`,
                suggestions: [litSug],
                source: "mySpellChecker",
              });
            }
          }
        }
      }
      offset += sLen;
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

function segmentSyllablesLocal(text: string): string[] {
  const broken = text
    .normalize("NFC")
    .replace(
      /([\u1000-\u1021\u1023-\u1027\u1029-\u102A\u104E](?![\u103A\u1039]))/g,
      (match, _g1, offset: number, str: string) =>
        offset > 0 && str.charCodeAt(offset - 1) === 0x1039 ? match : `|${match}`
    );
  return broken
    .split("|")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function canSegmentCleanly(
  syllables: string[],
  freqMap: Map<string, number>,
  customSet: Set<string>
): boolean {
  if (syllables.length === 0) return true;
  let i = 0;
  let matchedSyllables = 0;
  while (i < syllables.length) {
    let bestLen = 0;
    const maxLen = Math.min(8, syllables.length - i);
    for (let len = maxLen; len >= 1; len--) {
      const cand = syllables.slice(i, i + len).join("");
      if (freqMap.has(cand) || customSet.has(cand)) {
        bestLen = len;
        break;
      }
    }
    if (bestLen > 0) {
      matchedSyllables += bestLen;
      i += bestLen;
    } else {
      i += 1;
    }
  }
  return matchedSyllables === syllables.length;
}

/**
 * Apply all safe high-confidence Myanmar spelling & orthography fixes in one pass.
 */
export function applyAllSafeMyanmarFixes(
  text: string,
  customDictionary?: string[]
): { fixedText: string; appliedCount: number } {
  const issues = checkMyanmarTextOffline(text, {
    enableSpell: true,
    enableGrammar: true,
    enableStyle: false, // don't auto-rewrite stylistic register preferences
    customDictionary,
    maxIssues: 200,
  }).filter((m) => m.suggestions.length > 0);

  if (issues.length === 0) return { fixedText: text, appliedCount: 0 };

  let result = text;
  // Apply from back to front so offsets stay exact
  const sortedDesc = [...issues].sort((a, b) => b.start - a.start);
  let count = 0;
  for (const m of sortedDesc) {
    const sug = m.suggestions[0];
    if (!sug) continue;
    if (result.slice(m.start, m.end) === m.problem) {
      result = result.slice(0, m.start) + sug + result.slice(m.end);
      count++;
    }
  }
  return { fixedText: result, appliedCount: count };
}

export function getMyanmarSpellEngineStats(): {
  totalLexiconWords: number;
  mySpellCorrectFreqWords: number;
  curatedRulesCount: number;
} {
  return {
    totalLexiconWords: getMyanmarFreqLexicon().size,
    mySpellCorrectFreqWords: Object.keys(myanmarFreqRaw as Record<string, number>).length,
    curatedRulesCount: UNCONDITIONAL_MYANMAR_ERRORS.length + CONTEXTUAL_RULES.length,
  };
}
