/**
 * Myanmar Advanced Writing Assistant (Spell Checker + Non-Destructive Grammar/Style Guide)
 *
 * Strictly separates SPELLING ERRORS (`category: "spelling"`) from WRITING STYLE & GRAMMAR
 * SUGGESTIONS (`category: "style"`), ensuring user prose & tone are NEVER auto-rewritten
 * without explicit user selection.
 *
 * 8 Assistant Pillars:
 *  1. spelling     — မြန်မာစာသတ်ပုံ (e.g. အကျိုးသက်ရောက်မှူ -> အကျိုးသက်ရောက်မှု, visual-order, confusables)
 *  2. formal       — Formal Writing (ပြောပြပေးပါ -> ရှင်းလင်းဖော်ပြပေးပါ)
 *  3. register     — စာစကား / စကားပြော (သွားမှာပါ <-> သွားမည် / သွားမယ်)
 *  4. honorific    — Honorific Assistant (ရှင် / ရှင့် / ခင်ဗျာ / ဘုရား)
 *  5. punctuation  — Punctuation Checker (ပုဒ်ဖြတ် ၊ · ပုဒ်ရပ် ။)
 *  6. redundancy   — Redundancy Checker (ထပ်နေသော မလိုအပ်သည့် စကားလုံးများ)
 *  7. inclusive    — Inclusive Language (ခွဲခြားဆက်ဆံမှုကင်းသော ယဉ်ကျေးသည့် အသုံးအနှုန်းများ)
 *  8. academic     — Academic Writing (ပညာရပ်ဆိုင်ရာ ဝေါဟာရ အကြံပြုချက်များ)
 */

import { checkMyanmarTextOffline } from "./myanmarSpellEngine";

export type MyanmarAssistantCategory = "spelling" | "style";

export type MyanmarAssistantPillar =
  | "spelling"
  | "formal"
  | "register"
  | "honorific"
  | "punctuation"
  | "redundancy"
  | "inclusive"
  | "academic";

export type HonorificTarget = "female" | "male" | "neutral" | "monastic";
export type RegisterTarget = "literary" | "spoken" | "keep";

export interface MyanmarWritingSuggestion {
  id: string;
  category: MyanmarAssistantCategory;
  pillar: MyanmarAssistantPillar;
  pillarLabelMy: string;
  pillarLabelEn: string;
  original: string;
  replacement: string;
  reasonMy: string;
  reasonEn: string;
  /** Only true for clear spelling/encoding mistakes; style suggestions stay optional */
  safeAutoFix: boolean;
}

interface RulePattern {
  pillar: Exclude<MyanmarAssistantPillar, "spelling">;
  pillarLabelMy: string;
  pillarLabelEn: string;
  regex: RegExp;
  replacement: string | ((match: string) => string);
  reasonMy: string;
  reasonEn: string;
}

const STYLE_RULES: RulePattern[] = [
  // Formal Writing (ရုံးသုံး / တရားဝင်)
  {
    pillar: "formal",
    pillarLabelMy: "Formal Writing",
    pillarLabelEn: "Formal Writing",
    regex: /ပြောပြပေးပါ/g,
    replacement: "ရှင်းလင်းဖော်ပြပေးပါ",
    reasonMy: "တရားဝင် ရုံးသုံး/စာသုံးအရေးအသားအတွက် ပိုမိုသင့်လျော်သော အသုံးအနှုန်း",
    reasonEn: "More formal administrative phrasing",
  },
  {
    pillar: "formal",
    pillarLabelMy: "Formal Writing",
    pillarLabelEn: "Formal Writing",
    regex: /သိချင်ပါတယ်/g,
    replacement: "သိရှိလိုပါသည်",
    reasonMy: "Formal Email/အစီရင်ခံစာများအတွက် ယဉ်ကျေးသော တရားဝင်အသုံး",
    reasonEn: "Polite formal request form",
  },
  {
    pillar: "formal",
    pillarLabelMy: "Formal Writing",
    pillarLabelEn: "Formal Writing",
    regex: /ပို့လိုက်ပါတယ်/g,
    replacement: "ပေးပို့အပ်ပါသည်",
    reasonMy: "တရားဝင် စာပို့ဆက်သွယ်ရေးအသုံးအနှုန်း",
    reasonEn: "Formal dispatch closing",
  },
  {
    pillar: "formal",
    pillarLabelMy: "Formal Writing",
    pillarLabelEn: "Formal Writing",
    regex: /ကူညီပေးပါဦး/g,
    replacement: "ကူညီဆောင်ရွက်ပေးပါရန် မေတ္တာရပ်ခံအပ်ပါသည်",
    reasonMy: "ရုံးသုံး မေတ္တာရပ်ခံစာ ပုံစံ",
    reasonEn: "Formal request phrasing",
  },

  // Punctuation Checker (ပုဒ်ဖြတ် ၊ · ပုဒ်ရပ် ။)
  {
    pillar: "punctuation",
    pillarLabelMy: "ပုဒ်ဖြတ်/ပုဒ်ရပ်",
    pillarLabelEn: "Punctuation",
    regex: /([\u1000-\u104F])\s*\.(?!\d)/g,
    replacement: "$1။",
    reasonMy: "မြန်မာစာကြောင်းအဆုံးတွင် အင်္ဂလိပ်အစက် (.) အစား ပုဒ်မကြီး (။) သုံးသင့်သည်",
    reasonEn: "Use Myanmar full stop (။) instead of ASCII period",
  },
  {
    pillar: "punctuation",
    pillarLabelMy: "ပုဒ်ဖြတ်/ပုဒ်ရပ်",
    pillarLabelEn: "Punctuation",
    regex: /([\u1000-\u104F])\s*,(?=\s|$)/g,
    replacement: "$1၊",
    reasonMy: "မြန်မာစာကြားဖြတ်ရာတွင် ကော်မာ (,) အစား ပုဒ်ထီး (၊) သုံးသင့်သည်",
    reasonEn: "Use Myanmar comma (၊) inside Burmese clauses",
  },
  {
    pillar: "punctuation",
    pillarLabelMy: "ပုဒ်ဖြတ်/ပုဒ်ရပ်",
    pillarLabelEn: "Punctuation",
    regex: /([။၊]){2,}/g,
    replacement: (_m) => _m[0],
    reasonMy: "ပုဒ်ဖြတ်/ပုဒ်ရပ် နှစ်ထပ်မဖြစ်စေရန် ညှိပါ",
    reasonEn: "Avoid duplicate Myanmar punctuation",
  },

  // Redundancy Checker (မလိုအပ်သော ထပ်နေသည့်စကားလုံးများ)
  {
    pillar: "redundancy",
    pillarLabelMy: "စကားထပ်စစ်ဆေး",
    pillarLabelEn: "Redundancy",
    regex: /ပြန်လည်ပြီးတော့\s*ထပ်မံ|ထပ်မံပြီး\s*ပြန်လည်/g,
    replacement: "ထပ်မံ",
    reasonMy: "‘ပြန်လည်’ နှင့် ‘ထပ်မံ’ အဓိပ္ပာယ်တူ ထပ်နေပါသည်",
    reasonEn: "Redundant repetition of 'again'",
  },
  {
    pillar: "redundancy",
    pillarLabelMy: "စကားထပ်စစ်ဆေး",
    pillarLabelEn: "Redundancy",
    regex: /အရမ်းကို\s*အလွန်|အလွန်\s*အရမ်း/g,
    replacement: "အလွန်",
    reasonMy: "‘အရမ်း’ နှင့် ‘အလွန်’ နှစ်ခါထပ်မသုံးဘဲ တစ်ခုတည်းဖြင့် ရှင်းလင်းစေသည်",
    reasonEn: "Redundant intensifiers",
  },
  {
    pillar: "redundancy",
    pillarLabelMy: "စကားထပ်စစ်ဆေး",
    pillarLabelEn: "Redundancy",
    regex: /မိမိကိုယ်တိုင်\s*ကိုယ့်ဟာကိုယ်/g,
    replacement: "မိမိကိုယ်တိုင်",
    reasonMy: "စကားလုံး ထပ်နေမှုကို ကျစ်လျစ်အောင် ပြင်ဆင်နိုင်သည်",
    reasonEn: "Simplify repeated reflexive pronoun",
  },

  // Inclusive Language (ခွဲခြားဆက်ဆံမှုကင်းသော အသုံးအနှုန်းများ)
  {
    pillar: "inclusive",
    pillarLabelMy: "Inclusive Language",
    pillarLabelEn: "Inclusive Language",
    regex: /ဒုက္ခိတ/g,
    replacement: "မသန်စွမ်းသူ",
    reasonMy: "လူ့ဂုဏ်သိက္ခာကို လေးစားသော Inclusive အသုံးအနှုန်း",
    reasonEn: "Respectful people-first terminology",
  },
  {
    pillar: "inclusive",
    pillarLabelMy: "Inclusive Language",
    pillarLabelEn: "Inclusive Language",
    regex: /အရူး(?!မ)/g,
    replacement: "စိတ်ကျန်းမာရေး စောင့်ရှောက်မှုလိုအပ်သူ",
    reasonMy: "စိတ်ကျန်းမာရေးဆိုင်ရာ ခွဲခြားနှိမ်ချမှုကင်းသော အသုံးအနှုန်း",
    reasonEn: "Avoid stigmatizing mental health labels",
  },
  {
    pillar: "inclusive",
    pillarLabelMy: "Inclusive Language",
    pillarLabelEn: "Inclusive Language",
    regex: /ယောကျ်ားတိုင်း|မိန်းမတိုင်း/g,
    replacement: "လူတိုင်း",
    reasonMy: "ကျား/မ ခွဲခြားကန့်သတ်မှုမရှိသော ယေဘုယျအသုံး",
    reasonEn: "Gender-neutral phrasing",
  },

  // Academic Writing (ပညာရပ်ဆိုင်ရာ ဝေါဟာရ)
  {
    pillar: "academic",
    pillarLabelMy: "Academic Writing",
    pillarLabelEn: "Academic Writing",
    regex: /လေ့လာကြည့်တော့/g,
    replacement: "လေ့လာသုံးသပ်ချက်အရ",
    reasonMy: "သုတေသန/ပညာရပ်စာတမ်းဆန်သော စကားဆက်",
    reasonEn: "Scholarly analytical transition",
  },
  {
    pillar: "academic",
    pillarLabelMy: "Academic Writing",
    pillarLabelEn: "Academic Writing",
    regex: /ပြောထားတယ်/g,
    replacement: "ဖော်ပြတင်ပြထားသည်",
    reasonMy: "Academic literature ကိုးကားရာတွင် အသုံးများသော ပညာရပ်ဝေါဟာရ",
    reasonEn: "Academic citation verb",
  },
  {
    pillar: "academic",
    pillarLabelMy: "Academic Writing",
    pillarLabelEn: "Academic Writing",
    regex: /အဲဒါကြောင့်/g,
    replacement: "ထို့ကြောင့် / ယင်းအကြောင်းရင်းကြောင့်",
    reasonMy: "ပညာရပ်စာတမ်းသုံး ကျိုးကြောင်းဆက်စကား",
    reasonEn: "Academic causal connector",
  },
];

// Spoken <-> Literary pairs (only suggested when author asks for Register check)
const REGISTER_PAIRS: Array<{ spoken: RegExp; spokenLabel: string; literary: string }> = [
  { spoken: /သွားမှာပါ/g, spokenLabel: "သွားမှာပါ", literary: "သွားရောက်မည် ဖြစ်ပါသည်" },
  { spoken: /သွားမယ်/g, spokenLabel: "သွားမယ်", literary: "သွားမည်" },
  { spoken: /ဖြစ်တယ်/g, spokenLabel: "ဖြစ်တယ်", literary: "ဖြစ်သည်" },
  { spoken: /ရှိတယ်/g, spokenLabel: "ရှိတယ်", literary: "ရှိသည်" },
  { spoken: /လုပ်နေတယ်/g, spokenLabel: "လုပ်နေတယ်", literary: "ဆောင်ရွက်လျက်ရှိသည်" },
  { spoken: /မဟုတ်ဘူး/g, spokenLabel: "မဟုတ်ဘူး", literary: "မဟုတ်ပါ" },
];

// Quick Burmese common visual/phonetic spelling safeguards layered alongside mySpellChecker + SymSpell
const EXTRA_SPELLING_RULES: Array<{ wrong: RegExp; fix: string; noteMy: string }> = [
  { wrong: /အကျိုးသက်ရောက်မှူ/g, fix: "အကျိုးသက်ရောက်မှု", noteMy: "‘မှူ’ (ူ) မဟုတ်ဘဲ ‘မှု’ (ု) ဖြစ်ပါသည်" },
  { wrong: /မင်္ဂလာပါ/g, fix: "မင်္ဂလာပါ", noteMy: "" },
  { wrong: /ဝန်ဆောင်မှူ/g, fix: "ဝန်ဆောင်မှု", noteMy: "‘မှူ’ အစား ‘မှု’ (ဝန်ဆောင်မှု) ဖြစ်ပါသည်" },
  { wrong: /ပူးပေါင်းပါဝင်မှူ/g, fix: "ပူးပေါင်းပါဝင်မှု", noteMy: "‘မှူ’ အစား ‘မှု’ ဖြစ်ပါသည်" },
  { wrong: /([\u1000-\u102A])မှူ(?=\s|။|၊|$)/g, fix: "$1မှု", noteMy: "ကြိယာနာမ် ‘-မှု’ တွင် တစ်ချောင်းငင် (ု) သာ သုံးပါသည်" },
  { wrong: /(^|[\s။၊«“(\u200B])ေ([\u1000-\u1021])/g, fix: "$1$2\u1031", noteMy: "Unicode စံအတိုင်း ဗျည်းနောက်မှ သဝေထိုး (ေ) ထားရမည်" },
  { wrong: /(^|[\s။၊«“(\u200B])ြ([\u1000-\u1021])/g, fix: "$1$2\u103C", noteMy: "Unicode စံအတိုင်း ဗျည်းနောက်မှ ရရစ် (ြ) ထားရမည်" },
];

export function analyzeMyanmarWriting(
  text: string,
  options: {
    registerTarget?: RegisterTarget;
    honorificTarget?: HonorificTarget;
    customWords?: string[];
  } = {}
): MyanmarWritingSuggestion[] {
  const input = (text || "").normalize("NFC");
  if (!input.trim()) return [];

  const results: MyanmarWritingSuggestion[] = [];
  const seen = new Set<string>();
  const push = (item: MyanmarWritingSuggestion) => {
    const key = `${item.category}:${item.pillar}:${item.original}->${item.replacement}`;
    if (seen.has(key) || item.original === item.replacement) return;
    seen.add(key);
    results.push(item);
  };

  // 1. PILLAR 1: Spelling Errors (Strictly separated category === "spelling")
  for (const rule of EXTRA_SPELLING_RULES) {
    if (!rule.noteMy) continue;
    rule.wrong.lastIndex = 0;
    const m = rule.wrong.exec(input);
    if (m) {
      const replacement = m[0].replace(rule.wrong, rule.fix);
      push({
        id: `sp-${results.length}`,
        category: "spelling",
        pillar: "spelling",
        pillarLabelMy: "မြန်မာစာသတ်ပုံ",
        pillarLabelEn: "Spelling",
        original: m[0],
        replacement,
        reasonMy: rule.noteMy,
        reasonEn: "Myanmar spelling correction",
        safeAutoFix: true,
      });
    }
  }

  // Merge offline Kanaung + mySpellChecker + mySpellCorrect 65k findings
  try {
    const spellFindings = checkMyanmarTextOffline(input, {
      enableSpell: true,
      enableGrammar: false,
      enableStyle: false,
      customDictionary: options.customWords,
      maxIssues: 8,
    });
    for (const f of spellFindings) {
      if (f.severity === "spell" && f.suggestions.length > 0) {
        push({
          id: f.id,
          category: "spelling",
          pillar: "spelling",
          pillarLabelMy: "မြန်မာစာသတ်ပုံ",
          pillarLabelEn: "Spelling",
          original: f.problem,
          replacement: f.suggestions[0],
          reasonMy: f.message,
          reasonEn: `${f.kindLabel} (${f.source})`,
          safeAutoFix: true,
        });
      }
    }
  } catch {
    // Graceful fallback if offline lexicon bundle not triggered yet
  }

  // 2. PILLARS 2, 5, 6, 7, 8: Style, Formal, Punctuation, Redundancy, Inclusive, Academic
  for (const r of STYLE_RULES) {
    r.regex.lastIndex = 0;
    const m = r.regex.exec(input);
    if (m) {
      const repl =
        typeof r.replacement === "function"
          ? r.replacement(m[0])
          : m[0].replace(r.regex, r.replacement);
      push({
        id: `st-${r.pillar}-${results.length}`,
        category: "style",
        pillar: r.pillar,
        pillarLabelMy: r.pillarLabelMy,
        pillarLabelEn: r.pillarLabelEn,
        original: m[0],
        replacement: repl,
        reasonMy: r.reasonMy,
        reasonEn: r.reasonEn,
        safeAutoFix: false,
      });
    }
  }

  // 3. PILLAR 3: စာစကား / စကားပြော Register Switcher (Never overwrites automatically)
  const regTarget = options.registerTarget || "literary";
  if (regTarget !== "keep") {
    for (const pair of REGISTER_PAIRS) {
      if (regTarget === "literary") {
        pair.spoken.lastIndex = 0;
        const m = pair.spoken.exec(input);
        if (m) {
          push({
            id: `reg-${results.length}`,
            category: "style",
            pillar: "register",
            pillarLabelMy: "စာစကား / စကားပြော",
            pillarLabelEn: "Register Style",
            original: m[0],
            replacement: pair.literary,
            reasonMy: "စကားပြောဟန်မှ စာစကား/တရားဝင်ဟန်သို့ ရွေးချယ်ပြောင်းနိုင်သည်",
            reasonEn: "Optional switch from spoken to literary register",
            safeAutoFix: false,
          });
        }
      } else if (regTarget === "spoken" && input.includes(pair.literary)) {
        push({
          id: `reg-${results.length}`,
          category: "style",
          pillar: "register",
          pillarLabelMy: "စာစကား / စကားပြော",
          pillarLabelEn: "Register Style",
          original: pair.literary,
          replacement: pair.spokenLabel,
          reasonMy: "စာစကားမှ ရင်းနှီးနွေးထွေးသော စကားပြောဟန်သို့ ပြောင်းနိုင်သည်",
          reasonEn: "Optional switch from literary to friendly spoken register",
          safeAutoFix: false,
        });
      }
    }
  }

  // 4. PILLAR 4: Honorific Assistant (ရှင် / ရှင့် / ခင်ဗျာ / ဘုရား)
  const hTarget = options.honorificTarget;
  if (hTarget === "male" && /ရှင့်|ရှင်(?=\s|။|$)/.test(input)) {
    const match = input.match(/ရှင့်|ရှင်(?=\s|။|$)/)?.[0] || "ရှင့်";
    push({
      id: `hon-${results.length}`,
      category: "style",
      pillar: "honorific",
      pillarLabelMy: "Honorific (ဂါရဝသုံး)",
      pillarLabelEn: "Honorific Assistant",
      original: match,
      replacement: "ခင်ဗျာ",
      reasonMy: "အမျိုးသား / ယေဘုယျ ယဉ်ကျေးသော ဂါရဝသုံး ‘ခင်ဗျာ’ သို့ ပြောင်းလဲရန်",
      reasonEn: "Switch honorific particle to ‘ခင်ဗျာ’",
      safeAutoFix: false,
    });
  } else if (hTarget === "female" && /ခင်ဗျာ/.test(input)) {
    push({
      id: `hon-${results.length}`,
      category: "style",
      pillar: "honorific",
      pillarLabelMy: "Honorific (ဂါရဝသုံး)",
      pillarLabelEn: "Honorific Assistant",
      original: "ခင်ဗျာ",
      replacement: "ရှင့်",
      reasonMy: "အမျိုးသမီးသုံး ယဉ်ကျေးသော ဂါရဝသုံး ‘ရှင့်’ သို့ ပြောင်းလဲရန်",
      reasonEn: "Switch honorific particle to ‘ရှင့်’",
      safeAutoFix: false,
    });
  } else if (hTarget === "monastic" && /(ခင်ဗျာ|ရှင့်)/.test(input)) {
    const m = input.match(/ခင်ဗျာ|ရှင့်/)?.[0] || "ခင်ဗျာ";
    push({
      id: `hon-${results.length}`,
      category: "style",
      pillar: "honorific",
      pillarLabelMy: "Honorific (ဂါရဝသုံး)",
      pillarLabelEn: "Honorific Assistant",
      original: m,
      replacement: "ဘုရား",
      reasonMy: "ရဟန်းသံဃာတော်များနှင့် ဆက်သွယ်ရာတွင် သုံးသင့်သော ‘ဘုရား’ ဂါရဝသုံး",
      reasonEn: "Switch to Monastic honorific ‘ဘုရား’",
      safeAutoFix: false,
    });
  }

  return results;
}
