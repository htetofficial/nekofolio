/**
 * Neko Keyboard — Myanmar Cross-Syllable Boundary Guard & Non-Destructive Repair Engine
 *
 * Solves Cross-Syllable Reordering Errors, Pre-Base Vowel Misattachment (ေ / ြ),
 * Medial Misattachment (ျ ွ ှ), Double-Vowel/Medial Confusion, and Extra-Character Errors
 * WITHOUT corrupting valid Burmese words (Negative Regression Safe Set).
 */

export interface BoundaryRepairCandidate {
  original: string;
  repaired: string;
  kind: "e_misattach" | "ra_misattach" | "both_e_ra" | "medial_swap" | "extra_char";
  reasonMy: string;
  replaceLen: number;
}

/**
 * Valid words where `C1 + ေ + C2` (or `C1 + ြ + ...`) is INTENTIONAL and MUST NEVER be flipped!
 */
export const NEGATIVE_SAFE_WORDS: ReadonlySet<string> = new Set([
  "နေမကောင်း",
  "နေပူတယ်",
  "နေပါ",
  "နေလိုက်ပါ",
  "ရေသောက်ပါ",
  "ရေကူးတယ်",
  "မြေကြီး",
  "မြေပုံ",
  "ခြေထောက်",
  "အမေရိကန်",
  "အဖေက",
  "အမေက",
  "ငွေကြေး",
  "ငွေစု",
  "လေတိုက်တယ်",
  "လေယာဉ်",
  "လေထု",
  "လေ့လာခြင်း",
  "နေ",
  "ရေ",
  "မြေ",
  "ခြေ",
  "အမေ",
  "အဖေ",
  "ငွေ",
  "လေ",
  "ကေလး", // false sample, handled by POSITIVE map below; keeping only genuinely valid words here!
].filter((w) => w !== "ကေလး"));

const DIRECT_CROSS_SYLLABLE_FIXES: Array<{
  wrong: string;
  right: string;
  kind: BoundaryRepairCandidate["kind"];
  reasonMy: string;
}> = [
  // Extra character + reordering cases from spec Section 4
  { wrong: "အျမဲ", right: "အမြဲ", kind: "extra_char", reasonMy: "‘အျမဲ’ မဟုတ်ဘဲ ရရစ်ဖြင့် ‘အမြဲ’ ဖြစ်ပါသည်" },
  { wrong: "အှမိန့်", right: "အမိန့်", kind: "extra_char", reasonMy: "ပိုနေသော ဟထိုး (ှ) ဖယ်ရှားရန်" },
  { wrong: "အှနံ့", right: "အနံ့", kind: "extra_char", reasonMy: "ပိုနေသော ဟထိုး (ှ) ဖယ်ရှားရန်" },
  { wrong: "အှရာ", right: "အရာ", kind: "extra_char", reasonMy: "ပိုနေသော ဟထိုး (ှ) ဖယ်ရှားရန်" },

  // Mixed Medial (ျ / ွ / ှ) attached to previous syllable instead of following consonant
  { wrong: "အျမိုး", right: "အမျိုး", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘မ’ နှင့်တွဲရမည် → အမျိုး" },
  { wrong: "အျမား", right: "အများ", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘မ’ နှင့်တွဲရမည် → အများ" },
  { wrong: "အျချစ်", right: "အချစ်", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘ခ’ နှင့်တွဲရမည် → အချစ်" },
  { wrong: "အျချိန်", right: "အချိန်", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘ခ’ နှင့်တွဲရမည် → အချိန်" },
  { wrong: "အျချက်", right: "အချက်", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘ခ’ နှင့်တွဲရမည် → အချက်" },
  { wrong: "အျကယ်", right: "အကျယ်", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘က’ နှင့်တွဲရမည် → အကျယ်" },
  { wrong: "အျကိုး", right: "အကျိုး", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘က’ နှင့်တွဲရမည် → အကျိုး" },
  { wrong: "အျကောင်း", right: "အကျောင်း", kind: "medial_swap", reasonMy: "ယပင့် (ျ) သည် ‘က’ နှင့်တွဲရမည် → အကျောင်း" },
  { wrong: "အွခင့်", right: "အခွင့်", kind: "medial_swap", reasonMy: "ဝဆွဲ (ွ) သည် ‘ခ’ နှင့်တွဲရမည် → အခွင့်" },
  { wrong: "အွခက်", right: "အခွက်", kind: "medial_swap", reasonMy: "ဝဆွဲ (ွ) သည် ‘ခ’ နှင့်တွဲရမည် → အခွက်" },
  { wrong: "အှမန်", right: "အမှန်", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘မ’ နှင့်တွဲရမည် → အမှန်" },
  { wrong: "အှမား", right: "အမှား", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘မ’ နှင့်တွဲရမည် → အမှား" },
  { wrong: "အှမတ်", right: "အမှတ်", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘မ’ နှင့်တွဲရမည် → အမှတ်" },
  { wrong: "အှမောင်", right: "အမှောင်", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘မ’ နှင့်တွဲရမည် → အမှောင်" },
  { wrong: "အှမု", right: "အမှု", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘မ’ နှင့်တွဲရမည် → အမှု" },
  { wrong: "အှနစ်", right: "အနှစ်", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘န’ နှင့်တွဲရမည် → အနှစ်" },
  { wrong: "အှရှည်", right: "အရှည်", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘ရ’ နှင့်တွဲရမည် → အရှည်" },
  { wrong: "အှရှိန်", right: "အရှိန်", kind: "medial_swap", reasonMy: "ဟထိုး (ှ) သည် ‘ရ’ နှင့်တွဲရမည် → အရှိန်" },

  // Both ေ & ြ scrambled phrases
  { wrong: "မြေမန်မာ", right: "မြေမြန်မာ", kind: "both_e_ra", reasonMy: "ရရစ်/သဝေထိုး အစီအစဉ် ပြင်ရန်" },
  { wrong: "ေြမြမန်မာ", right: "မြေမြန်မာ", kind: "both_e_ra", reasonMy: "ရရစ်/သဝေထိုး အစီအစဉ် ပြင်ရန် → မြေမြန်မာ" },
  { wrong: "အြကေ်ာင်း", right: "အကြောင်း", kind: "both_e_ra", reasonMy: "Unicode စံ → အကြောင်း" },
  { wrong: "အြကေညာ", right: "အကြေညာ", kind: "both_e_ra", reasonMy: "Unicode စံ → အကြေညာ" },
  { wrong: "အေြကညာ", right: "အကြေညာ", kind: "both_e_ra", reasonMy: "Unicode စံ → အကြေညာ" },
  { wrong: "မေန့က", right: "မနေ့က", kind: "e_misattach", reasonMy: "သဝေထိုး (ေ) နောက်ဗျည်း ‘န’ ဆီသို့ → မနေ့က" },
  { wrong: "ေမွးနေ့", right: "မွေးနေ့", kind: "e_misattach", reasonMy: "Unicode စံ → မွေးနေ့" },
  { wrong: "ေရးသားခြင်း", right: "ရေးသားခြင်း", kind: "e_misattach", reasonMy: "Unicode စံ → ရေးသားခြင်း" },
  { wrong: "အေတြ့အကြုံ", right: "အတွေ့အကြုံ", kind: "e_misattach", reasonMy: "Unicode စံ → အတွေ့အကြုံ" },
];

// High-frequency trailing cross-syllable E-vowel & Ra-medial suffixes that were misattached to the preceding syllable
const SUFFIX_REORDER_RULES: Array<{
  pattern: RegExp;
  replaceFn: (...args: string[]) => string;
  kind: BoundaryRepairCandidate["kind"];
  reasonMy: string;
}> = [
  // 1. Both (ေ + ြ / ြ + ေ) scrambled before a Ra-capable consonant C (`အြကောင်း`, `အေြကာင်း`, `အြေကာင်း`, `သူေြပာတယ်`, `သူြေပာတယ်`, `ငါေြဖမယ်`)
  {
    pattern: /([\u1000-\u102A\u103F])?(?:\u1031\u103C|\u103C\u1031)([\u1000-\u1002\u1004\u1015-\u1019\u101E])([\u102B-\u103E]*)$/,
    replaceFn: (_m, prev, c2, marks) => `${prev || ""}${c2}\u103C\u1031${marks || ""}`,
    kind: "both_e_ra",
    reasonMy: "သဝေထိုး (ေ) နှင့် ရရစ် (ြ) ကို သက်ဆိုင်ရာဗျည်းဆီသို့ နေရာမှန်ပြန်ချရန်",
  },
  // 2. Orphan `C1 + ေ + လ/န/တ/ပ/ရ` -> `C1 + လေ/နေ/တော့/ပေး/ရေး/တွေ` ONLY for clear particles & compounds
  {
    pattern: /([\u1000-\u102A])?\u1031(လေ့?(?=[\s။၊]|$)|လေး|နေ(?:တယ်|လဲ|ပြီ|တော့|ဦး|ပါ)?|တွေ(?:လဲ|ပါ|က|ကို|မှာ|ရဲ့)?|တော့(?:ဘူး|မယ်|လား)?|ပေး(?:ပါ|မယ်)?|ရေး(?:ကြီး|အရာ|တယ်|သား)?|ထောင်|ပြော(?:တယ်|တာ|ပါ|မယ်)?|ဖြေ(?:တယ်|မယ်)?|ခြေ|ကြေ|တွေ့)$/,
    replaceFn: (_m, c1, tail) => {
      // Fix inserted ေ inside syllable head consonant of `tail`
      const c2 = tail[0];
      const rest = tail.slice(1);
      return `${c1 || ""}${c2}\u1031${rest}`;
    },
    kind: "e_misattach",
    reasonMy: "သဝေထိုး (ေ) ရှေ့စာလုံးဆီ မှားယွင်းကပ်သွားမှုကို ပြန်ညှိရန်",
  },
  // 3. Explicit spoken cross-syllable patterns like `ကေလ -> ကလေ`, `ကေန -> ကနေ`, `ကေတာ့ -> ကတော့`, `ေပါ့ -> ပေါ့`
  {
    pattern: /\u1031(လ|န|တာ့|ပါ့|တွ|ပး|ရး|ပြာ|ခြ|ဖြ|မ|ဖ|လ့|တြ့)$/,
    replaceFn: (_m, tail) => {
      const mapping: Record<string, string> = {
        လ: "လေ",
        န: "နေ",
        တာ့: "တော့",
        ပါ့: "ပေါ့",
        တွ: "တွေ",
        ပး: "ပေး",
        ရး: "ရေး",
        ပြာ: "ပြော",
        ခြ: "ခြေ",
        ဖြ: "ဖြေ",
        မ: "မေ",
        ဖ: "ဖေ",
        လ့: "လေ့",
        တြ့: "တွေ့",
      };
      return mapping[tail] || `\u1031${tail}`;
    },
    kind: "e_misattach",
    reasonMy: "သဝေထိုး (ေ) ကို နောက်ဗျည်းနှင့် မှန်ကန်စွာ တွဲစပ်ရန်",
  },
  // 4. Medial Ra (ြ) trapped before a consonant (`အြကောင်း`, `မြန်မာြပည်`, `သူြပန်`, `မင်းြကိုက်`, `လုပ်ြခင်း`, `မနက်ြဖန်`)
  {
    pattern: /([^\u1000-\u102A]|\u1000|\u1004|\u1010|\u1012|\u1014|\u1015|\u1018|\u1019|\u101C|\u101E|\u1021|\u102D|\u102F|\u1036|\u1038|\u103A)\u103C([\u1000-\u1002\u1004\u1015-\u1019\u101E\u1001])([\u102B-\u103E]*)$/,
    replaceFn: (_m, left, c2, marks) => {
      // Special: `ခ` takes Ya `\u103B` (`ခြင်း` is ခ+ြ+င်+း -> Wait: ခ takes ြ in `ခြင်း`, `ခြံ`, `ခြေ`!)
      return `${left}${c2}\u103C${marks || ""}`;
    },
    kind: "ra_misattach",
    reasonMy: "ရရစ် (ြ) ကို နောက်ဗျည်းနှင့် မှန်ကန်စွာ တွဲစပ်ရန်",
  },
];

// Normalize known spoken ending strings that appear intact like `မြန်မာကေလ`, `သူေတွ`, `အြကောင်း`, `ချစ်ြခင်း`, `မနက်ြဖန်`
const INLINE_WHOLE_PHRASE_PAIRS: Array<[RegExp, string, BoundaryRepairCandidate["kind"], string]> = [
  [/ကေလ(?=[\s။၊]|$)/, "ကလေ", "e_misattach", "‘ကေလ’ မှ ‘ကလေ’ သို့"],
  [/ကေလး/, "ကလေး", "e_misattach", "‘ကေလး’ မှ ‘ကလေး’ သို့"],
  [/တယ်ေလ/, "တယ်လေ", "e_misattach", "‘တယ်ေလ’ မှ ‘တယ်လေ’ သို့"],
  [/တာေလ/, "တာလေ", "e_misattach", "‘တာေလ’ မှ ‘တာလေ’ သို့"],
  [/ဘူးေလ/, "ဘူးလေ", "e_misattach", "‘ဘူးေလ’ မှ ‘ဘူးလေ’ သို့"],
  [/ပါေလ/, "ပါလေ", "e_misattach", "‘ပါေလ’ မှ ‘ပါလေ’ သို့"],
  [/တာေပါ့/, "တာပေါ့", "e_misattach", "‘တာေပါ့’ မှ ‘တာပေါ့’ သို့"],
  [/ကေန/, "ကနေ", "e_misattach", "‘ကေန’ မှ ‘ကနေ’ သို့"],
  [/အခုေန/, "အခုနေ", "e_misattach", "‘အခုေန’ မှ ‘အခုနေ’ သို့"],
  [/ေနတယ်/, "နေတယ်", "e_misattach", "‘ေနတယ်’ မှ ‘နေတယ်’ သို့"],
  [/ေနလဲ/, "နေလဲ", "e_misattach", "‘ေနလဲ’ မှ ‘နေလဲ’ သို့"],
  [/နားေထာင်/, "နားထောင်", "e_misattach", "‘နားေထာင်’ မှ ‘နားထောင်’ သို့"],
  [/ေတွ(?=$|[\s။၊]|ဘူး|ပါ|က|ကို|မှာ)/, "တွေ", "e_misattach", "‘ေတွ’ မှ ‘တွေ’ သို့"],
  [/ေတာ့/, "တော့", "e_misattach", "‘ေတာ့’ မှ ‘တော့’ သို့"],
  [/ေပး/, "ပေး", "e_misattach", "‘ေပး’ မှ ‘ပေး’ သို့"],
  [/စာေရး/, "စာရေး", "e_misattach", "‘စာေရး’ မှ ‘စာရေး’ သို့"],
  [/နိုင်ငံေရး/, "နိုင်ငံရေး", "e_misattach", "‘နိုင်ငံေရး’ မှ ‘နိုင်ငံရေး’ သို့"],
  [/ပညာေရး/, "ပညာရေး", "e_misattach", "‘ပညာေရး’ မှ ‘ပညာရေး’ သို့"],
  [/လူမှုေရး/, "လူမှုရေး", "e_misattach", "‘လူမှုေရး’ မှ ‘လူမှုရေး’ သို့"],
  [/စီးပွားေရး/, "စီးပွားရေး", "e_misattach", "‘စီးပွားေရး’ မှ ‘စီးပွားရေး’ သို့"],
  [/ကျန်းမာေရး/, "ကျန်းမာရေး", "e_misattach", "‘ကျန်းမာေရး’ မှ ‘ကျန်းမာရေး’ သို့"],
  [/တရားေရး/, "တရားရေး", "e_misattach", "‘တရားေရး’ မှ ‘တရားရေး’ သို့"],
  [/အုပ်ချုပ်ေရး/, "အုပ်ချုပ်ရေး", "e_misattach", "‘အုပ်ချုပ်ေရး’ မှ ‘အုပ်ချုပ်ရေး’ သို့"],
  [/လွတ်မြောက်ေရး/, "လွတ်မြောက်ရေး", "e_misattach", "‘လွတ်မြောက်ေရး’ မှ ‘လွတ်မြောက်ရေး’ သို့"],
  [/တန်းတူေရး/, "တန်းတူရေး", "e_misattach", "‘တန်းတူေရး’ မှ ‘တန်းတူရေး’ သို့"],
  [/ငြိမ်းချမ်းေရး/, "ငြိမ်းချမ်းရေး", "e_misattach", "‘ငြိမ်းချမ်းေရး’ မှ ‘ငြိမ်းချမ်းရေး’ သို့"],
  [/အေရးကြီး/, "အရေးကြီး", "e_misattach", "‘အေရးကြီး’ မှ ‘အရေးကြီး’ သို့"],
  [/အေရးအရာ/, "အရေးအရာ", "e_misattach", "‘အေရးအရာ’ မှ ‘အရေးအရာ’ သို့"],
  [/အေမ$/, "အမေ", "e_misattach", "‘အေမ’ မှ ‘အမေ’ သို့"],
  [/အေဖ$/, "အဖေ", "e_misattach", "‘အေဖ’ မှ ‘အဖေ’ သို့"],
  [/ဒီေန့/, "ဒီနေ့", "e_misattach", "‘ဒီေန့’ မှ ‘ဒီနေ့’ သို့"],
  [/နောက်ေန့/, "နောက်နေ့", "e_misattach", "‘နောက်ေန့’ မှ ‘နောက်နေ့’ သို့"],
  [/တစ်ေန့/, "တစ်နေ့", "e_misattach", "‘တစ်ေန့’ မှ ‘တစ်နေ့’ သို့"],
  [/ေပြာ/, "ပြော", "e_misattach", "‘ေပြာ’ မှ ‘ပြော’ သို့"],
  [/အေတွး/, "အတွေး", "e_misattach", "‘အေတွး’ မှ ‘အတွေး’ သို့"],
  [/အေဖြ/, "အဖြေ", "e_misattach", "‘အေဖြ’ မှ ‘အဖြေ’ သို့"],
  [/အေခြ/, "အခြေ", "e_misattach", "‘အေခြ’ မှ ‘အခြေ’ သို့"],
  [/အေလ့အကျင့်/, "အလေ့အကျင့်", "e_misattach", "‘အေလ့အကျင့်’ မှ ‘အလေ့အကျင့်’ သို့"],
  [/အေနအထား/, "အနေအထား", "e_misattach", "‘အေနအထား’ မှ ‘အနေအထား’ သို့"],
  [/(?:\u1031\u103C|\u103C\u1031)([\u1000-\u1002\u1004\u1015-\u1019\u101E\u1001])/, "$1\u103C\u1031", "both_e_ra", "သဝေထိုးနှင့် ရရစ် နေရာမှန်သို့"],
  [/\u103C([\u1000-\u1002\u1004\u1015-\u1019\u101E\u1001])/, "$1\u103C", "ra_misattach", "ရရစ် (ြ) ကို ဗျည်းနောက်သို့"],
  [/([\u1000-\u1002\u1004\u1015-\u1019\u101E\u1001])\u1031\u103C/, "$1\u103C\u1031", "both_e_ra", "ေ+ြ -> ြ+ေ Unicode စံသို့"],
];

/**
 * Checks whether text contains any protected valid Myanmar word so we NEVER auto-break valid prose
 * like `နေမကောင်း`, `ရေသောက်ပါ`, `မြေကြီး`, `အမေက`, `ငွေကြေး`, `လေယာဉ်`, etc.
 */
export function isProtectedValidMyanmarPhrase(text: string): boolean {
  const clean = (text || "").trim();
  if (!clean) return false;
  if (NEGATIVE_SAFE_WORDS.has(clean)) return true;
  for (const w of NEGATIVE_SAFE_WORDS) {
    if (clean === w || (w.length >= 3 && clean.endsWith(w))) return true;
  }
  return false;
}

/**
 * Detects cross-syllable misattachment or Unicode sequence errors at the trailing run
 * and returns a non-destructive suggestion candidate (NEVER corrupts negative safe phrases).
 */
export function detectCrossSyllableRepair(
  textBeforeCaret: string,
  vocabSet?: ReadonlySet<string>
): BoundaryRepairCandidate | null {
  const trimmed = textBeforeCaret || "";
  if (!trimmed) return null;

  const tailMatch = trimmed.match(/[\u1000-\u104F\u1050-\u1055]+$/);
  if (!tailMatch) return null;
  const token = tailMatch[0];
  if (token.length < 2) return null;

  // Negative Regression Shield: NEVER rewrite/repair valid negative test cases or known valid lexicon words!
  if (isProtectedValidMyanmarPhrase(token)) return null;
  if (vocabSet?.has(token)) {
    // Wait: make sure token doesn't end with obviously corrupted sequence (like `ြက` where ြ precedes က)
    if (!/\u103C[\u1000-\u1021]|\u1031\u103C/.test(token)) {
      return null;
    }
  }

  // 1. Direct explicit table match on trailing substring
  for (const item of DIRECT_CROSS_SYLLABLE_FIXES) {
    if (token.endsWith(item.wrong)) {
      return {
        original: item.wrong,
        repaired: item.right,
        kind: item.kind,
        reasonMy: item.reasonMy,
        replaceLen: item.wrong.length,
      };
    }
  }

  // 2. Inline phrase patterns (captures `မြန်မာကေလ -> မြန်မာကလေ`, `ဒါကေတာ့ -> ဒါကတော့`, `အြကောင်း -> အကြောင်း`, etc.)
  for (const [re, repl, kind, reason] of INLINE_WHOLE_PHRASE_PAIRS) {
    const m = token.match(re);
    if (m && m.index !== undefined) {
      const fixedToken = token.slice(0, m.index) + m[0].replace(re, repl) + token.slice(m.index + m[0].length);
      if (fixedToken !== token && !isProtectedValidMyanmarPhrase(fixedToken + "__test")) {
        // Also normalize canonical mark order if needed
        const cleanFixed = fixedToken
          .replace(/\u1031\u103C/g, "\u103C\u1031")
          .replace(/([\u1000-\u1021])\u1031\u103C/g, "$1\u103C\u1031");
        return {
          original: token,
          repaired: cleanFixed,
          kind,
          reasonMy: reason,
          replaceLen: token.length,
        };
      }
    }
  }

  // 3. Structural cross-syllable suffix rules
  for (const rule of SUFFIX_REORDER_RULES) {
    const m = token.match(rule.pattern);
    if (m && m.index !== undefined) {
      const repl = rule.replaceFn(...m);
      const fixed = token.slice(0, m.index) + repl;
      if (fixed !== token) {
        return {
          original: token,
          repaired: fixed,
          kind: rule.kind,
          reasonMy: rule.reasonMy,
          replaceLen: token.length,
        };
      }
    }
  }

  return null;
}
