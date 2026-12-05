/**
 * Neko Shared English Grammar, Sentence Structure & Writing Assistant Engine
 *
 * Unifies:
 *  1. Complete pedagogical dataset (`neko-english-grammar.json`: 481 patterns, 29 categories, 80 correction test cases)
 *  2. Zero-lookbehind, Safari/WebKit-safe offline grammar, punctuation, verb-complement & agreement analyzer
 *  3. Contextual smart completions, connectors, lexical collocations & Casual / Formal / Academic register helpers
 */
import rawGrammarDataset from "../assets/neko-english-grammar.json" with { type: "json" };
import rawIrregularVerbLexicon from "../assets/neko-irregular-verbs.json" with { type: "json" };

export interface IrregularVerbEntry {
  v1: string;
  v2: string[];
  v3: string[];
  v4: string;
  v5: string;
  category: string;
  root: string | null;
  notes: string;
  present_forms?: string[];
}

export interface IrregularVerbLexicon {
  metadata: {
    name: string;
    version: string;
    count: number;
    language: string;
    scope: string;
    reference_urls: string[];
    notes: string;
  };
  verbs: IrregularVerbEntry[];
  modal_auxiliaries: Array<{
    base: string;
    related_form: string | null;
    past_participle: string | null;
    ing: string | null;
    third_person_singular: string;
    notes: string;
  }>;
}

export const IRREGULAR_VERB_LEXICON = rawIrregularVerbLexicon as IrregularVerbLexicon;

export type GrammarRegisterMode = "all" | "casual" | "formal" | "academic";

export interface GrammarPatternEntry {
  id: string;
  category: string;
  pattern: string;
  example: string;
}

export interface GrammarCorrectionExample {
  id: string;
  category: string;
  incorrect: string;
  suggestion: string;
  mode: string;
}

export interface EnglishGrammarDataset {
  schema_version: string;
  language: string;
  purpose: string;
  notes: string[];
  references: string[];
  patterns: GrammarPatternEntry[];
  correction_examples: GrammarCorrectionExample[];
}

export const ENGLISH_GRAMMAR_DATASET = rawGrammarDataset as EnglishGrammarDataset;

export interface GrammarCategoryMeta {
  id: string;
  label: string;
  nativeHint: string;
  register: GrammarRegisterMode;
}

export const GRAMMAR_CATEGORY_META: Record<string, GrammarCategoryMeta> = {
  clause_core: { id: "clause_core", label: "Core Sentence Structures", nativeHint: "အခြေခံ ဝါကျတည်ဆောက်ပုံ", register: "all" },
  tense_aspect: { id: "tense_aspect", label: "Tenses & Aspects (16)", nativeHint: "ကာလ ၁၂ မျိုးနှင့် အနာဂတ်", register: "all" },
  negation: { id: "negation", label: "Negative Sentences", nativeHint: "အငြင်းဝါကျများ", register: "all" },
  questions: { id: "questions", label: "Question Structures", nativeHint: "မေးခွန်းပုံစံများ", register: "all" },
  modals: { id: "modals", label: "Modal Verbs", nativeHint: "Modal ကြိယာများ", register: "all" },
  passive: { id: "passive", label: "Passive Voice", nativeHint: "ခံရသူဦးစားပေး ဝါကျ", register: "formal" },
  conditionals: { id: "conditionals", label: "Conditional Sentences", nativeHint: "If ဝါကျများ (Zero–Mixed)", register: "all" },
  verb_complements: { id: "verb_complements", label: "Verb Complements (to V1 / V-ing)", nativeHint: "Infinitive & Gerund တွဲဖက်ပုံ", register: "all" },
  reported_speech: { id: "reported_speech", label: "Reported Speech", nativeHint: "တစ်ဆင့်စကား ပြန်ပြောခြင်း", register: "all" },
  relative_clauses: { id: "relative_clauses", label: "Relative Clauses", nativeHint: "who / which / that / where", register: "all" },
  adverbial_and_noun_clauses: { id: "adverbial_and_noun_clauses", label: "Adverbial & Noun Clauses", nativeHint: "Although / Because / What-clause", register: "all" },
  noun_determiner_pronoun: { id: "noun_determiner_pronoun", label: "Nouns, Determiners & Pronouns", nativeHint: "a/an/the နှင့် နာမ်စားများ", register: "all" },
  adjectives_adverbs_comparison: { id: "adjectives_adverbs_comparison", label: "Adjectives, Adverbs & Comparison", nativeHint: "နှိုင်းယှဉ်ချက်များ", register: "all" },
  prepositions_collocations: { id: "prepositions_collocations", label: "Prepositions & Phrases", nativeHint: "in / on / at / interested in", register: "all" },
  causative_and_special_verbs: { id: "causative_and_special_verbs", label: "Causative & Special Verbs", nativeHint: "have / get / make / let", register: "all" },
  existential_dummy_subjects: { id: "existential_dummy_subjects", label: "There is / It is Patterns", nativeHint: "Dummy Subject ပုံစံများ", register: "all" },
  imperatives_exclamations: { id: "imperatives_exclamations", label: "Imperatives & Exclamations", nativeHint: "အမိန့်/တိုက်တွန်း/အာမေဍိတ်", register: "casual" },
  emphasis_inversion: { id: "emphasis_inversion", label: "Emphasis & Inversion (C1–C2)", nativeHint: "Never have I... / What I need is...", register: "formal" },
  hypothetical_subjunctive: { id: "hypothetical_subjunctive", label: "Hypothetical & Subjunctive", nativeHint: "wish / If only / recommend that", register: "formal" },
  nonfinite_clauses: { id: "nonfinite_clauses", label: "Non-Finite Participle Clauses", nativeHint: "Having finished... / Walking home...", register: "formal" },
  coordination_parallelism: { id: "coordination_parallelism", label: "Coordination & Parallelism", nativeHint: "both...and / not only...but also", register: "all" },
  functional_starters: { id: "functional_starters", label: "Functional & Email Starters", nativeHint: "အီးမေးလ်/စကားပြော စတင်ပုံ", register: "formal" },
  academic_and_discourse: { id: "academic_and_discourse", label: "Academic Writing & Discourse", nativeHint: "သုတေသန/ပညာရပ်ဆိုင်ရာ စာရေးပုံ", register: "academic" },
  phrasal_verbs: { id: "phrasal_verbs", label: "Phrasal Verbs", nativeHint: "turn off / give up / come up with", register: "casual" },
  morphology: { id: "morphology", label: "Word Formation & Spelling", nativeHint: "စကားလုံးပုံစံပြောင်းခြင်း", register: "all" },
  contractions_and_ellipsis: { id: "contractions_and_ellipsis", label: "Contractions & Ellipsis", nativeHint: "I'm / doesn't / short answers", register: "casual" },
  punctuation_and_mechanics: { id: "punctuation_and_mechanics", label: "Punctuation & Mechanics", nativeHint: "ကော်မာ / စာလုံးကြီး / ကိုးကားချက်", register: "formal" },
  lexical_collocations: { id: "lexical_collocations", label: "Lexical Collocations", nativeHint: "တွဲဖက်သုံးစွဲလေ့ရှိသော စကားလုံးများ", register: "formal" },
  advanced_discourse: { id: "advanced_discourse", label: "Advanced Discourse (C1–C2)", nativeHint: "Given that / Regardless of", register: "academic" },
};

export const GRAMMAR_NOTATION_GLOSSARY: Array<{ symbol: string; meaning: string }> = [
  { symbol: "S", meaning: "Subject" },
  { symbol: "V / V1 / V2 / V3", meaning: "Verb / Base / Past / Past participle" },
  { symbol: "V-ing", meaning: "Present participle / gerund" },
  { symbol: "O / IO / DO", meaning: "Object / Indirect / Direct" },
  { symbol: "C / A", meaning: "Complement / Adverbial" },
  { symbol: "N / NP / VP / PP", meaning: "Noun / Noun / Verb / Prepositional phrase" },
  { symbol: "Adj / Adv / Aux", meaning: "Adjective / Adverb / Auxiliary" },
  { symbol: "IC / DC", meaning: "Independent / Dependent clause" },
];

export const CONNECTOR_GROUPS: Array<{ fn: string; words: string[] }> = [
  { fn: "Addition", words: ["and", "also", "moreover", "furthermore", "in addition", "besides", "additionally"] },
  { fn: "Contrast", words: ["but", "yet", "however", "nevertheless", "nonetheless", "whereas", "while"] },
  { fn: "Cause", words: ["because", "since", "as", "because of", "due to", "owing to"] },
  { fn: "Effect", words: ["therefore", "thus", "hence", "consequently", "accordingly", "as a result"] },
  { fn: "Concession", words: ["although", "though", "even though", "despite", "in spite of"] },
  { fn: "Purpose & Condition", words: ["in order to", "so that", "unless", "provided that", "as long as", "even if"] },
  { fn: "Sequence & Example", words: ["first", "next", "subsequently", "finally", "for example", "for instance", "such as"] },
  { fn: "Conclusion", words: ["in conclusion", "to conclude", "overall", "in summary", "ultimately"] },
];

export interface GrammarCheckFinding {
  id: string;
  category: string;
  categoryLabel: string;
  title: string;
  message: string;
  startOffset: number;
  endOffset: number;
  incorrectText: string;
  replacementText: string;
  /** Number of chars to delete from end of `text` if the issue is at/near the caret */
  replaceFromEndLen?: number;
  /** Text to insert if replacing from end of `text` */
  replaceFromEndInsert?: string;
}

export interface ContextualGrammarHint {
  badge: string;
  hint: string;
  completions: string[];
}

// Hydrate full 421-verb Irregular Verb Lexicon lookup maps (V1 <-> V2 <-> V3 <-> V4/V5)
const IRREGULAR_V2_TO_V1: Record<string, string> = {};
const IRREGULAR_V2_TO_V3: Record<string, string> = {};
const BASE_TO_V3: Record<string, string> = {
  finish: "finished", call: "called", work: "worked", play: "played", study: "studied",
  repair: "repaired", lock: "locked", clean: "cleaned", sign: "signed", paint: "painted",
};
const BASE_TO_V4: Record<string, string> = {};
const BASE_TO_V5: Record<string, string> = {};

for (const entry of IRREGULAR_VERB_LEXICON.verbs) {
  const v1Low = entry.v1.toLowerCase();
  const primaryV3 = (entry.v3[0] || "").toLowerCase();
  if (primaryV3) BASE_TO_V3[v1Low] = primaryV3;
  if (entry.v4) BASE_TO_V4[v1Low] = entry.v4.toLowerCase();
  if (entry.v5) BASE_TO_V5[v1Low] = entry.v5.toLowerCase();
  for (const v2Form of entry.v2) {
    const v2Low = v2Form.toLowerCase();
    // Skip invariant forms (cut/put/read/hit/set/...) where V2 === V1
    if (v2Low !== v1Low && !IRREGULAR_V2_TO_V1[v2Low]) {
      IRREGULAR_V2_TO_V1[v2Low] = v1Low;
    }
    // Map wrong V2 -> distinct V3 participle (e.g. wrote->written, went->gone, beat->beaten)
    if (primaryV3 && v2Low !== primaryV3 && !entry.v3.map((x) => x.toLowerCase()).includes(v2Low)) {
      if (!IRREGULAR_V2_TO_V3[v2Low]) {
        IRREGULAR_V2_TO_V3[v2Low] = primaryV3;
      }
    }
  }
}

const OVERREGULARIZED_VERBS: Record<string, string> = {
  goed: "went", eated: "ate", writed: "wrote", buyed: "bought", thinked: "thought",
  catched: "caught", teached: "taught", bringed: "brought", taked: "took", maked: "made",
  speaked: "spoke", breaked: "broke", sleeped: "slept", keeped: "kept", runned: "ran",
  swimmed: "swam", knowed: "knew", growed: "grew", falled: "fell", drawed: "drew",
  drived: "drove", flyed: "flew", gived: "gave", sended: "sent", spended: "spent",
  finded: "found", holded: "held", standed: "stood", understanded: "understood",
  weared: "wore", choosed: "chose", frozed: "froze", hided: "hid", rided: "rode",
};

const IRREGULAR_PLURALS: Record<string, string> = {
  child: "children", person: "people", man: "men", woman: "women",
  foot: "feet", tooth: "teeth", mouse: "mice", goose: "geese",
};

const UNCOUNTABLE_PLURAL_TYPOS: Record<string, string> = {
  informations: "information",
  furnitures: "furniture",
  advices: "advice",
  equipments: "equipment",
  luggages: "luggage",
  baggages: "baggage",
  researches: "research",
  knowledges: "knowledge",
  traffics: "traffic",
  homeworks: "homework",
};

const UNCOUNTABLE_SINGULARS = new Set([
  "information", "advice", "furniture", "equipment", "luggage", "baggage",
  "water", "milk", "sugar", "rice", "bread", "money", "music", "news",
  "traffic", "homework", "research", "knowledge", "time", "tea", "coffee",
]);

const SINGULAR_TO_PLURAL_QUANTIFIERS = new Set([
  "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "many", "several", "both", "these", "those", "few",
]);

const DAYS_AND_LANGUAGES: Record<string, string> = {
  monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday",
  friday: "Friday", saturday: "Saturday", sunday: "Sunday",
  january: "January", february: "February", march: "March", april: "April",
  june: "June", july: "July", august: "August", september: "September",
  october: "October", november: "November", december: "December",
  english: "English", burmese: "Burmese", myanmar: "Myanmar", pali: "Pali",
};

const A_BEFORE_YU_WORDS = new Set([
  "university", "uniform", "unique", "unit", "united", "universal", "user",
  "useful", "usual", "euro", "european", "one", "once", "union", "utility",
]);

function preserveInitialCase(source: string, replacement: string): string {
  if (!source || !replacement) return replacement;
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function toThirdPersonSingular(v1: string): string {
  const low = v1.toLowerCase();
  if (BASE_TO_V5[low]) return BASE_TO_V5[low];
  if (low === "have") return "has";
  if (low === "be") return "is";
  if (low === "do") return "does";
  if (low === "go") return "goes";
  if (/(?:sh|ch|ss|x|z|o)$/.test(low)) return `${low}es`;
  if (/[^aeiou]y$/.test(low)) return `${low.slice(0, -1)}ies`;
  return `${low}s`;
}

function toPluralNoun(noun: string): string {
  const low = noun.toLowerCase();
  if (IRREGULAR_PLURALS[low]) return IRREGULAR_PLURALS[low];
  if (/(?:sh|ch|s|x|z)$/.test(low)) return `${low}es`;
  if (/[^aeiou]y$/.test(low)) return `${low.slice(0, -1)}ies`;
  return `${low}s`;
}

function toGerund(v1: string): string {
  const low = v1.toLowerCase();
  if (BASE_TO_V4[low]) return BASE_TO_V4[low];
  if (low === "lie") return "lying";
  if (low === "die") return "dying";
  if (low === "tie") return "tying";
  if (low.endsWith("e") && !low.endsWith("ee") && low.length > 2) {
    return `${low.slice(0, -1)}ing`;
  }
  if (/^(?:run|swim|sit|get|stop|plan|chat|put|cut|hit|set|let|drop|shop)$/.test(low)) {
    return `${low}${low[low.length - 1]}ing`;
  }
  return `${low}ing`;
}

function toSimpleBaseFrom3rd(v: string): string | null {
  const low = v.toLowerCase();
  if (low === "has") return "have";
  if (low === "does") return "do";
  if (low === "goes") return "go";
  if (low === "is") return "are";
  if (low.endsWith("ies") && low.length > 4) return `${low.slice(0, -3)}y`;
  if (/(?:sh|ch|ss|x|z)es$/.test(low)) return low.slice(0, -2);
  if (low.endsWith("s") && !low.endsWith("ss") && !low.endsWith("is") && !low.endsWith("us") && low.length > 3) {
    return low.slice(0, -1);
  }
  return null;
}

function toPastParticiple(word: string): string | null {
  const low = word.toLowerCase();
  if (IRREGULAR_V2_TO_V3[low]) return IRREGULAR_V2_TO_V3[low];
  if (BASE_TO_V3[low]) return BASE_TO_V3[low];
  if (low.endsWith("e")) return `${low}d`;
  if (/[^aeiou]y$/.test(low)) return `${low.slice(0, -1)}ied`;
  if (low.length >= 3 && !low.endsWith("ed") && !low.endsWith("ing") && !low.endsWith("en")) {
    return `${low}ed`;
  }
  return null;
}

/**
 * Checks an English sentence/snippet for grammar, agreement, verb-complement,
 * article, countability, punctuation, and style errors across 16 rule families.
 * Safe in Safari/WebKit (zero RegExp lookbehinds) and 100% offline.
 */
export function checkEnglishTextGrammar(text: string): GrammarCheckFinding[] {
  if (!text || !/[A-Za-z]/.test(text)) return [];
  const findings: GrammarCheckFinding[] = [];
  const occupied: Array<[number, number]> = [];

  const add = (
    category: string,
    categoryLabel: string,
    title: string,
    message: string,
    startOffset: number,
    endOffset: number,
    replacementText: string
  ) => {
    if (endOffset <= startOffset) return;
    if (occupied.some(([a, b]) => startOffset < b && endOffset > a)) return;
    const incorrectText = text.slice(startOffset, endOffset);
    if (incorrectText === replacementText) return;
    occupied.push([startOffset, endOffset]);
    findings.push({
      id: `grammar-${category}-${startOffset}-${endOffset}`,
      category,
      categoryLabel,
      title,
      message,
      startOffset,
      endOffset,
      incorrectText,
      replacementText,
      replaceFromEndLen: text.length - startOffset,
      replaceFromEndInsert: replacementText + text.slice(endOffset),
    });
  };

  // 1. Auxiliary + base verb / Negative forms ("She doesn't likes", "Did you went", "She don't", "He no likes")
  {
    const re = /\b(doesn't|does not|didn't|did not|don't|do not)\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vRaw = m[2];
      const vLow = vRaw.toLowerCase();
      let fixedVerb: string | null = null;
      if (IRREGULAR_V2_TO_V1[vLow]) {
        fixedVerb = IRREGULAR_V2_TO_V1[vLow];
      } else if (vLow.endsWith("s") && !["has", "is", "was"].includes(vLow) && vLow.length > 3) {
        fixedVerb = toSimpleBaseFrom3rd(vLow);
      } else if (vLow.endsWith("ed") && vLow.length > 4) {
        fixedVerb = vLow.endsWith("ied") ? `${vLow.slice(0, -3)}y` : vLow.slice(0, -2);
      }
      if (fixedVerb && fixedVerb !== vLow) {
        add(
          "auxiliary_base_verb",
          "Auxiliary + Base Verb",
          "Use base verb (V1) after auxiliary",
          `After "${m[1]}", use the base form "${fixedVerb}" instead of "${vRaw}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${fixedVerb}`
        );
      }
    }
  }
  {
    const re = /\b(Do|Does|Did)\s+(I|you|we|they|he|she|it|[a-z]+)\s+([a-z]+)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vLow = m[3].toLowerCase();
      const base = IRREGULAR_V2_TO_V1[vLow];
      if (base && base !== vLow) {
        add(
          "auxiliary_base_verb",
          "Auxiliary + Base Verb",
          "Use base verb (V1) in question",
          `After "${m[1]} ${m[2]}", use the base verb "${base}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${m[2]} ${base}`
        );
      }
    }
  }
  {
    const re = /\b(He|She|It)\s+don't\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "negation",
        "Negation Agreement",
        "Use doesn't with singular subject",
        `With "${m[1]}", use "doesn't" instead of "don't".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} doesn't`
      );
    }
  }
  {
    const re = /\b(He|She|It|I|You|We|They)\s+no\s+(like|likes|want|wants|know|knows|need|needs|go|goes)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const subj = m[1];
      const aux = /^(he|she|it)$/i.test(subj) ? "doesn't" : "don't";
      const base = toSimpleBaseFrom3rd(m[2]) || m[2].toLowerCase();
      add(
        "negation",
        "Negation Form",
        "Use do/does not instead of bare no",
        `Use "${subj} ${aux} ${base}" in standard English negation.`,
        m.index,
        m.index + m[0].length,
        `${subj} ${aux} ${base}`
      );
    }
  }

  // 2. Modal + base verb / Modal + to + V1 / Third conditional "would have + V1"
  {
    const re = /\b(can|could|may|might|must|should|would|will)\s+to\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "modal_base_verb",
        "Modal + Base Verb",
        "Omit 'to' after modal verb",
        `Modal verbs like "${m[1]}" take a bare base verb without "to".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]}`
      );
    }
  }
  {
    const re = /\b(can|could|may|might|must|should|would|will)\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vRaw = m[2];
      const vLow = vRaw.toLowerCase();
      if (["be", "have", "not", "never", "still", "also", "soon", "always", "this", "that"].includes(vLow)) continue;
      let fixed: string | null = null;
      if (IRREGULAR_V2_TO_V1[vLow] && vLow !== "had") {
        fixed = IRREGULAR_V2_TO_V1[vLow];
      } else if (/^[a-z]{3,}s$/.test(vLow) && !["always", "perhaps", "less", "thus", "plus", "this", "yes"].includes(vLow)) {
        fixed = toSimpleBaseFrom3rd(vLow);
      }
      if (fixed && fixed !== vLow) {
        add(
          "modal_base_verb",
          "Modal + Base Verb",
          "Use base verb (V1) after modal",
          `After modal "${m[1]}", use "${fixed}" instead of "${vRaw}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${fixed}`
        );
      }
    }
  }
  {
    const re = /\b(would|could|should|might|must)\s+have\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vLow = m[2].toLowerCase();
      if (["been", "had", "done", "gone", "seen", "eaten", "written", "taken", "called", "waited", "helped", "left", "forgotten"].includes(vLow)) continue;
      if (IRREGULAR_V2_TO_V3[vLow] || BASE_TO_V3[vLow]) {
        const v3 = IRREGULAR_V2_TO_V3[vLow] || BASE_TO_V3[vLow];
        if (v3 && v3 !== vLow) {
          add(
            "conditional",
            "Perfect Modal (V3)",
            "Use past participle (V3) after modal + have",
            `Use "${v3}" instead of "${m[2]}" after "${m[1]} have".`,
            m.index,
            m.index + m[0].length,
            `${m[1]} have ${v3}`
          );
        }
      }
    }
  }

  // 3. Conditional tense consistency ("If I were you, I will wait")
  {
    const re = /\bIf\s+(?:I|he|she|we|they|you)\s+were\b([^,.!?]{0,40}),\s*(I|he|she|we|they|you)\s+will\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const whole = m[0];
      const repl = whole.replace(/\bwill$/i, "would");
      add(
        "conditional",
        "Second Conditional",
        "Use 'would' in second conditional result clause",
        "In an imaginary 'If ... were' sentence, use 'would' instead of 'will'.",
        m.index,
        m.index + whole.length,
        repl
      );
    }
  }

  // 4. Redundant double conjunctions ("Although ..., but ...", "Because ..., so ...")
  {
    const re = /\b(Although|Though|Even though)\s+([^,.!?]{2,50}),\s*but\s+/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "redundancy",
        "Conjunction Redundancy",
        "Do not pair 'although' with 'but'",
        `Remove "but" after "${m[1]} ...," because one subordinator is enough.`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]}, `
      );
    }
  }
  {
    const re = /\b(Because|Since)\s+([^,.!?]{2,50}),\s*so\s+/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "redundancy",
        "Conjunction Redundancy",
        "Do not pair 'because' with 'so'",
        `Remove "so" after "${m[1]} ...," because cause is already marked.`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]}, `
      );
    }
  }

  // 5. Indirect question & word order ("don't know where is she", "tell me what does it mean", "Where you are going", "very like")
  {
    const re = /\b(don't know|do not know|wonder|tell me|ask me)\s+(where|what|who|when|why|how)\s+(is|are|was|were)\s+(I|you|he|she|it|we|they|the [a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "word_order",
        "Indirect Question Order",
        "Use S + V order inside indirect question",
        `In an indirect question, place the subject before the verb: "${m[2]} ${m[4]} ${m[3]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]} ${m[4]} ${m[3]}`
      );
    }
  }
  {
    const re = /\b(don't know|do not know|wonder|tell me|ask me)\s+(what|where|when|why|how)\s+(does|do|did)\s+(it|he|she|you|we|they|I)\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const aux = m[3].toLowerCase();
      const subj = m[4];
      let v = m[5].toLowerCase();
      if (aux === "does") v = toThirdPersonSingular(v);
      else if (aux === "did") v = v.endsWith("e") ? `${v}d` : `${v}ed`;
      add(
        "word_order",
        "Indirect Question Order",
        "Remove do/does/did in indirect question",
        `Use statement word order: "${m[2]} ${subj} ${v}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]} ${subj} ${v}`
      );
    }
  }
  {
    const re = /\b(Where|What|When|Why|How)\s+(you|we|they|she|he|it)\s+(are|is|were|was|can|will|do)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "word_order",
        "Question Word Order",
        "Invert auxiliary before subject in WH-question",
        `Invert to form a direct question: "${m[1]} ${m[3]} ${m[2]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[3]} ${m[2]}`
      );
    }
  }
  {
    const re = /\bvery\s+(like|love|enjoy|hate|prefer|want)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "word_order",
        "Adverb Collocation",
        "Use 'really' instead of 'very' before verbs",
        `Use "really ${m[1]}" instead of "very ${m[1]}".`,
        m.index,
        m.index + m[0].length,
        `really ${m[1]}`
      );
    }
  }

  // 6. Passive Participle (inanimate subject or 'has been / will be'), Perfect Participle & Progressive V-ing
  {
    const re = /\b(?:(?:The|This|That|A|An)\s+(?:book|letter|report|work|bridge|road|door|window|hall|form|house|car|cake|dinner|email|message|document|file)|It|They)\s+(was|were|is|are|has been|have been|had been|will be)\s+(write|finish|build|clean|repair|lock|paint|sign|break|take|give|eat|see|steal|choose)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const v3 = BASE_TO_V3[m[2].toLowerCase()] || toPastParticiple(m[2]);
      if (v3 && v3 !== m[2].toLowerCase()) {
        const subPrefix = m[0].slice(0, m[0].length - (`${m[1]} ${m[2]}`).length);
        const start = m.index + subPrefix.length;
        add(
          "passive",
          "Passive Participle (V3)",
          "Use past participle (V3) in passive voice",
          `In passive voice after "${m[1]}", use "${v3}" instead of "${m[2]}".`,
          start,
          start + m[1].length + 1 + m[2].length,
          `${m[1]} ${v3}`
        );
      }
    }
  }
  {
    const re = /\b(has been|have been|had been|will be)\s+(write|finish|build|clean|repair|lock|paint|sign|break|take|give|eat|see|steal|choose)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const v3 = BASE_TO_V3[m[2].toLowerCase()] || toPastParticiple(m[2]);
      if (v3 && v3 !== m[2].toLowerCase()) {
        add(
          "passive",
          "Passive Participle (V3)",
          "Use past participle (V3) in passive voice",
          `In passive voice after "${m[1]}", use "${v3}" instead of "${m[2]}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${v3}`
        );
      }
    }
  }
  {
    const re = /\b(have|has|had)\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const v3 = IRREGULAR_V2_TO_V3[m[2].toLowerCase()];
      if (v3) {
        add(
          "participle",
          "Past Participle (V3)",
          "Use V3 after have/has/had",
          `After "${m[1]}", use past participle "${v3}" instead of past simple "${m[2]}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${v3}`
        );
      }
    }
  }
  {
    const re = /\b(am|is|are|was|were)\s+(write|play|read|work|walk|eat|sleep|study|make|talk|run|swim)\b(?=\s+(?:a|an|the|outside|inside|home|now|loudly|quietly|well|hard|daily|books|letters|[a-z]+)\b)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const ger = toGerund(m[2]);
      add(
        "progressive",
        "Continuous Aspect",
        "Use V-ing for progressive tense",
        `Use "${m[1]} ${ger}" for continuous action.`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${ger}`
      );
    }
  }

  // 7. Existential & Subject–Verb Agreement
  {
    const re = /\bThere\s+(is|was)\s+(two|three|four|five|many|several|both|some\s+[a-z]+s|[a-z]{2,}s)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fixedBe = m[1].toLowerCase() === "is" ? "are" : "were";
      add(
        "existential",
        "Existential Agreement",
        "Use plural verb with plural noun after 'There'",
        `Use "There ${fixedBe} ${m[2]}" for plural subjects.`,
        m.index,
        m.index + m[0].length,
        `There ${fixedBe} ${m[2]}`
      );
    }
  }
  {
    const re = /\b(One of\s+(?:my|the|his|her|our|their)\s+[a-z]+s)\s+(are|were)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fixed = m[2].toLowerCase() === "are" ? "is" : "was";
      add(
        "subject_verb_agreement",
        "Subject–Verb Agreement",
        "'One of + plural N' takes singular verb",
        `"One of ..." takes singular "${fixed}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${fixed}`
      );
    }
  }
  {
    const re = /\b(Everyone|Everybody|Someone|Somebody|Anyone|Anybody|Nobody|No one|Each|Neither)\s+(are|were|have)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vLow = m[2].toLowerCase();
      const fixed = vLow === "are" ? "is" : vLow === "were" ? "was" : "has";
      add(
        "subject_verb_agreement",
        "Indefinite Pronoun Agreement",
        "Use singular verb with indefinite pronoun",
        `"${m[1]}" takes singular verb "${fixed}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${fixed}`
      );
    }
  }
  {
    const re = /\b(The news|The information|The advice|The furniture|News)\s+(are|were)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fixed = m[2].toLowerCase() === "are" ? "is" : "was";
      add(
        "subject_verb_agreement",
        "Uncountable Agreement",
        "Uncountable noun takes singular verb",
        `"${m[1]}" is uncountable and takes "${fixed}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${fixed}`
      );
    }
  }
  {
    const re = /\b(They|We|You)\s+(is|was|has)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vLow = m[2].toLowerCase();
      const fixed = vLow === "is" ? "are" : vLow === "was" ? "were" : "have";
      add(
        "subject_verb_agreement",
        "Subject–Verb Agreement",
        "Use plural verb with plural subject",
        `"${m[1]}" agrees with "${fixed}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${fixed}`
      );
    }
  }
  {
    const re = /\b(The children|Children|The people|People|Men|Women)\s+([a-z]+s)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vBase = toSimpleBaseFrom3rd(m[2]);
      if (vBase && !["is", "was", "has"].includes(m[2].toLowerCase())) {
        add(
          "subject_verb_agreement",
          "Plural Subject Agreement",
          "Use plural verb (no -s) with irregular plural noun",
          `Plural subject "${m[1]}" takes "${vBase}" instead of "${m[2]}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${vBase}`
        );
      }
    }
  }
  {
    const re = /\b(He|She|It)\s+(go|do|have|say|make|take|know|think|see|come|want|use|work|live|read|write|eat|play|study|like|need|walk)\b(?!\s+(?:and|or)\b)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fixed = toThirdPersonSingular(m[2]);
      add(
        "subject_verb_agreement",
        "Subject–Verb Agreement",
        "Use 3rd-person singular verb form",
        `In the present simple, "${m[1]}" normally requires "${fixed}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${fixed}`
      );
    }
  }

  // 8. Verb complements (enjoy + V-ing, look forward to + V-ing, want + to V1, make/let + O + V1, ask + O + to V1)
  {
    const re = /\b(enjoy|enjoys|enjoyed|avoid|avoids|avoided|finish|finishes|finished|suggest|suggests|suggested|consider|considers|considered|keep|keeps|mind|practise|practice)\s+to\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const ger = toGerund(m[2]);
      add(
        "verb_complement",
        "Verb + Gerund (V-ing)",
        `Use V-ing after '${m[1]}'`,
        `"${m[1]}" is followed by a gerund ("${ger}"), not "to ${m[2]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${ger}`
      );
    }
  }
  {
    const re = /\b(look forward to|am used to|is used to|are used to|get used to|getting used to)\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const vLow = m[2].toLowerCase();
      if (["you", "it", "the", "a", "this", "that", "your", "her", "his", "our", "their", "my"].includes(vLow) || vLow.endsWith("ing")) continue;
      const ger = toGerund(vLow);
      add(
        "verb_complement",
        "Preposition 'to' + Gerund",
        "Use V-ing after 'to' preposition",
        `Here "to" is a preposition; use "${ger}" instead of "${m[2]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${ger}`
      );
    }
  }
  {
    const re = /\b(want|wants|wanted|hope|hopes|hoped|decide|decides|decided|agree|agrees|agreed|refuse|refuses|refused|promise|promises|promised)\s+([a-z]+ing)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const ing = m[2].toLowerCase();
      const base = ing === "going" ? "go" : ing.slice(0, -3);
      add(
        "verb_complement",
        "Verb + to-Infinitive",
        `Use 'to + V1' after '${m[1]}'`,
        `"${m[1]}" takes "to + infinitive": "${m[1]} to ${base}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} to ${base}`
      );
    }
  }
  {
    const re = /\b(asked|told|allowed|encouraged|advised)\s+(me|him|her|us|them|you)\s+(wait|stay|come|go|help|leave|stop|sit|study|read)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "verb_complement",
        "Verb + O + to-Infinitive",
        "Add 'to' before object complement verb",
        `"${m[1]} ${m[2]}" takes "to ${m[3]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]} to ${m[3]}`
      );
    }
  }
  {
    const re = /\b(made|make|let)\s+(me|him|her|us|them|you)\s+to\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "verb_complement",
        "Causative Bare Infinitive",
        `Omit 'to' after '${m[1]} + object'`,
        `Use bare infinitive after "${m[1]} ${m[2]}": "${m[1]} ${m[2]} ${m[3]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2]} ${m[3]}`
      );
    }
  }

  // 9. Articles, Countability, Quantifiers & Plurals
  {
    const re = /\b(a|an)\s+([A-Za-z]{3,})\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const art = m[1];
      const next = m[2];
      const lowNext = next.toLowerCase();
      if (art.toLowerCase() === "a") {
        if (UNCOUNTABLE_SINGULARS.has(lowNext) && ["advice", "information", "furniture"].includes(lowNext)) {
          add(
            "countability",
            "Uncountable Noun",
            "Use 'some' with uncountable noun",
            `"${next}" is uncountable; use "some ${next}".`,
            m.index,
            m.index + m[0].length,
            `some ${next}`
          );
          continue;
        }
        if (/^[aeiou]/i.test(lowNext) && !A_BEFORE_YU_WORDS.has(lowNext)) {
          const fixedArt = art === "A" ? "An" : "an";
          add(
            "article",
            "Article Usage (a / an)",
            `Use "${fixedArt}" before vowel sound`,
            `Use "${fixedArt} ${next}" before a vowel sound.`,
            m.index,
            m.index + m[0].length,
            `${fixedArt} ${next}`
          );
        }
      } else if (art.toLowerCase() === "an") {
        if (UNCOUNTABLE_SINGULARS.has(lowNext) && ["advice", "information", "furniture"].includes(lowNext)) {
          add(
            "countability",
            "Uncountable Noun",
            "Do not use 'an' with uncountable noun",
            `"${next}" is uncountable; use "some ${next}".`,
            m.index,
            m.index + m[0].length,
            `some ${next}`
          );
          continue;
        }
        if (A_BEFORE_YU_WORDS.has(lowNext) || /^[^aeiou]/i.test(lowNext)) {
          const fixedArt = art === "An" ? "A" : "a";
          add(
            "article",
            "Article Usage (a / an)",
            `Use "${fixedArt}" before consonant / 'yu' sound`,
            `Use "${fixedArt} ${next}" because "${next}" starts with a consonant sound.`,
            m.index,
            m.index + m[0].length,
            `${fixedArt} ${next}`
          );
        }
      }
    }
  }
  {
    const re = /\b(informations|furnitures|advices|equipments|luggages|researches|homeworks)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const repl = preserveInitialCase(m[1], UNCOUNTABLE_PLURAL_TYPOS[m[1].toLowerCase()]);
      add(
        "countability",
        "Uncountable Noun",
        "Remove plural -s on uncountable noun",
        `"${repl}" is uncountable and does not take "-s".`,
        m.index,
        m.index + m[0].length,
        repl
      );
    }
  }
  {
    const re = /\b(much|many)\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const qLow = m[1].toLowerCase();
      const nLow = m[2].toLowerCase();
      if (qLow === "much" && nLow.endsWith("s") && !UNCOUNTABLE_SINGULARS.has(nLow)) {
        add(
          "quantifier",
          "Countable Quantifier",
          "Use 'many' with plural countable nouns",
          `Use "${preserveInitialCase(m[1], "many")} ${m[2]}" with plural countable nouns.`,
          m.index,
          m.index + m[0].length,
          `${preserveInitialCase(m[1], "many")} ${m[2]}`
        );
      } else if (qLow === "many" && UNCOUNTABLE_SINGULARS.has(nLow)) {
        add(
          "quantifier",
          "Uncountable Quantifier",
          "Use 'much' with uncountable nouns",
          `Use "${preserveInitialCase(m[1], "much")} ${m[2]}" with uncountable nouns.`,
          m.index,
          m.index + m[0].length,
          `${preserveInitialCase(m[1], "much")} ${m[2]}`
        );
      }
    }
  }
  {
    const re = /\b(every|each)\s+([a-z]{3,}s)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const sing = toSimpleBaseFrom3rd(m[2]);
      if (sing && !UNCOUNTABLE_SINGULARS.has(m[2].toLowerCase())) {
        add(
          "quantifier",
          "Singular Quantifier",
          `Use singular noun after '${m[1]}'`,
          `"${m[1]}" takes a singular countable noun: "${m[1]} ${sing}".`,
          m.index,
          m.index + m[0].length,
          `${m[1]} ${sing}`
        );
      }
    }
  }
  {
    const re = /\b(Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|These|Those|Several|Many|Both)\s+(child|person|man|woman|foot|tooth|mouse|book|student|friend|apple|pen|letter|report|day)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!SINGULAR_TO_PLURAL_QUANTIFIERS.has(m[1].toLowerCase())) continue;
      const plur = toPluralNoun(m[2]);
      add(
        "plural",
        "Plural Noun Form",
        `Use plural noun after '${m[1]}'`,
        `After "${m[1]}", use plural "${plur}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${plur}`
      );
    }
  }

  // 10. Pronoun case, Possessives, Contractions & Homophones
  {
    const re = /\b(to|for|with|from)\s+I\b(?=[.!?,;\s]|$)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "pronoun_case",
        "Object Pronoun Case",
        "Use 'me' after preposition",
        `After "${m[1]}", use object pronoun "me" instead of "I".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} me`
      );
    }
  }
  {
    const re = /\bMe and (her|him)\b(?=\s+[a-z]+)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const subjOther = m[1].toLowerCase() === "her" ? "She" : "He";
      add(
        "pronoun_case",
        "Subject Pronoun Case",
        "Use subject pronouns before verb",
        `Use "${subjOther} and I" when acting as subject.`,
        m.index,
        m.index + m[0].length,
        `${subjOther} and I`
      );
    }
  }
  {
    const re = /\b(it's)\s+(tail|name|color|colour|size|owner|roof|door|purpose|own)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "possessive",
        "Possessive vs Contraction",
        "Use 'its' (without apostrophe) for possession",
        `"it's" means "it is"; use "its ${m[2]}" for possession.`,
        m.index,
        m.index + m[0].length,
        `its ${m[2]}`
      );
    }
  }
  {
    const re = /\bIts\s+(raining|snowing|sunny|cold|hot|warm|getting|time|clear|good|true|ok|okay)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "contraction",
        "Contraction (It's)",
        "Use \"It's\" (= It is)",
        `Use "It's ${m[1]}" for "It is".`,
        m.index,
        m.index + m[0].length,
        `It's ${m[1]}`
      );
    }
  }
  {
    const re = /\bYour\s+(welcome|right|wrong|late|early|here|ready)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fix = m[1].toLowerCase() === "welcome" ? preserveInitialCase(m[0], "you're") : preserveInitialCase(m[0], "you're");
      add(
        "contraction",
        "Contraction (You're)",
        "Use \"You're\" (= You are)",
        `Use "${fix} ${m[1]}" instead of possessive "${m[0].split(" ")[0]}".`,
        m.index,
        m.index + m[0].length,
        `${fix} ${m[1]}`
      );
    }
  }
  {
    const re = /\b(Theyre|Dont|Cant|Wont|Didnt|Doesnt|Lets)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const map: Record<string, string> = {
        theyre: "they're", dont: "don't", cant: "can't", wont: "won't",
        didnt: "didn't", doesnt: "doesn't", lets: "let's",
      };
      const fixed = preserveInitialCase(m[1], map[m[1].toLowerCase()]);
      add(
        "contraction",
        "Apostrophe in Contraction",
        `Add apostrophe in "${fixed}"`,
        `Use "${fixed}" instead of "${m[1]}".`,
        m.index,
        m.index + m[0].length,
        fixed
      );
    }
  }
  {
    const re = /\bwent\s+their\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "homophone",
        "Homophone (there / their)",
        "Use 'there' for location",
        `Use "there" (place) instead of "their" (possessive).`,
        m.index,
        m.index + m[0].length,
        `went there`
      );
    }
  }
  {
    const re = /\bTheir\s+(coming|going|leaving|arriving|here|ready)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fix = preserveInitialCase(m[0], "they're");
      add(
        "homophone",
        "Homophone (They're / Their)",
        "Use \"They're\" (= They are)",
        `Use "${fix} ${m[1]}" (= They are ${m[1]}).`,
        m.index,
        m.index + m[0].length,
        `${fix} ${m[1]}`
      );
    }
  }
  {
    const re = /\b(have|need|bought|saw|read)\s+to\s+(books|pens|apples|cars|houses|chairs|students|friends)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "homophone",
        "Homophone (two / to)",
        "Use number 'two' before plural noun",
        `Use number "two ${m[2]}" instead of "to ${m[2]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} two ${m[2]}`
      );
    }
  }

  // 11. Prepositions & Collocations
  {
    const re = /\binterested\s+on\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("preposition", "Preposition", "Use 'interested in'", `"interested" collocates with "in".`, m.index, m.index + m[0].length, "interested in");
    }
  }
  {
    const re = /\bgood\s+in\s+([a-z]+ing|math|maths|english|art|drawing|music|sports)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("preposition", "Preposition", "Use 'good at' for skills", `Use "good at ${m[1]}" for abilities/skills.`, m.index, m.index + m[0].length, `good at ${m[1]}`);
    }
  }
  {
    const re = /\b(discussed|discuss|discusses|discussing)\s+about\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("preposition", "Transitive Verb", "Omit 'about' after 'discuss'", `"${m[1]}" directly takes its object without "about".`, m.index, m.index + m[0].length, m[1]);
    }
  }
  {
    const re = /\b(Listen|listen|listens|listened)\s+(the|this|that|my|your|his|her|some)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("preposition", "Preposition (listen to)", "Add 'to' after 'listen'", `Use "${m[1]} to ${m[2]}".`, m.index, m.index + m[0].length, `${m[1]} to ${m[2]}`);
    }
  }
  {
    const re = /\b(depend|depends|depended|depending)\s+of\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("preposition", "Preposition (depend on)", "Use 'depend on'", `"${m[1]}" takes "on", not "of".`, m.index, m.index + m[0].length, `${m[1]} on`);
    }
  }

  // 12. Comparatives, Superlatives & 'enough'
  {
    const re = /\bmore\s+([a-z]{3,}er)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("comparison", "Double Comparative", `Omit 'more' before "${m[1]}"`, `Do not combine "more" with an "-er" comparative.`, m.index, m.index + m[0].length, m[1]);
    }
  }
  {
    const re = /\bmost\s+([a-z]{3,}est)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("comparison", "Double Superlative", `Omit 'most' before "${m[1]}"`, `Do not combine "most" with an "-est" superlative.`, m.index, m.index + m[0].length, m[1]);
    }
  }
  {
    const re = /\b([a-z]{3,}er|more [a-z]+)\s+that\s+(me|you|him|her|us|them|[a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (["order", "other", "rather", "mother", "father", "brother", "sister", "water", "letter"].includes(m[1].toLowerCase())) continue;
      add("comparison", "Comparative 'than'", "Use 'than' after comparative", `Use "${m[1]} than ${m[2]}" instead of "that".`, m.index, m.index + m[0].length, `${m[1]} than ${m[2]}`);
    }
  }
  {
    const re = /\benough\s+(warm|cold|hot|tall|short|old|young|fast|slow|good|big|small|strong|hard|easy)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("comparison", "Word Order ('enough')", `Place 'enough' after "${m[1]}"`, `Put "enough" after adjectives: "${m[1]} enough".`, m.index, m.index + m[0].length, `${m[1]} enough`);
    }
  }

  // 13. Relative clauses, Parallelism & Word choice
  {
    const re = /\b(woman|man|person|girl|boy|student|teacher|friend|doctor)\s+which\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("relative_clause", "Relative Pronoun (who)", `Use 'who' for people`, `Use "${m[1]} who" instead of "which" for people.`, m.index, m.index + m[0].length, `${m[1]} who`);
    }
  }
  {
    const re = /\b(book|bag|phone|car|pen|house|thing|gift)\s+what\s+(I|you|he|she|we|they)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("relative_clause", "Relative Pronoun (that)", "Use 'that' (or 'which') instead of 'what'", `After noun "${m[1]}", use "that ${m[2]}" instead of "what".`, m.index, m.index + m[0].length, `${m[1]} that ${m[2]}`);
    }
  }
  {
    const re = /\b([a-z]+ing),\s*([a-z]+ing),?\s+and\s+to\s+([a-z]+)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const ger = toGerund(m[3]);
      add("parallelism", "Parallel Structure", `Match parallel '-ing' form`, `Keep all items parallel: "${m[1]}, ${m[2]}, and ${ger}".`, m.index, m.index + m[0].length, `${m[1]}, ${m[2]}, and ${ger}`);
    }
  }
  {
    const re = /\bsaid\s+(me|us|him|her|them|you)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("word_choice", "say vs tell", `Use 'told ${m[1]}'`, `Use "told ${m[1]}" when an indirect object follows.`, m.index, m.index + m[0].length, `told ${m[1]}`);
    }
  }
  {
    const re = /\btold\s+that\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("word_choice", "say vs tell", "Use 'said that' without an object", `Use "said that" or insert a person after "told".`, m.index, m.index + m[0].length, "said that");
    }
  }
  {
    const re = /\bborrowed\s+(her|him|me|us|them)\s+(my|your|his|her|our|their)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("word_choice", "borrow vs lend", "Use 'lent' when giving to someone", `Use "lent ${m[1]} ${m[2]}" when giving something temporarily.`, m.index, m.index + m[0].length, `lent ${m[1]} ${m[2]}`);
    }
  }
  {
    const re = /\b(am|is|are|was|were)\s+agree\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("word_choice", "Verb 'agree'", "Do not use 'be' before 'agree'", `"agree" is a verb; write "agree" without "${m[1]}".`, m.index, m.index + m[0].length, "agree");
    }
  }

  // 14. Punctuation, Capitalization & Fragment checks
  {
    const re = /\b(I|He|She|We|They)\s+(was|am|is|were|are)\s+([a-z]+),\s+(I|he|she|we|they)\s+([a-z]+)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("punctuation", "Comma Splice", "Join two independent clauses with ', so' or ';'", `Two independent clauses need a conjunction ("..., so ${m[4]} ...") or semicolon.`, m.index, m.index + m[0].length, `${m[1]} ${m[2]} ${m[3]}, so ${m[4]} ${m[5]}`);
    }
  }
  {
    const re = /\b(Hello|Hi|Excuse me|Well|Please)\s+(how|what|where|when|who)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("punctuation", "Introductory Comma", `Add comma after "${m[1]}"`, `Put a comma after greeting "${m[1]}, ${m[2]}".`, m.index, m.index + m[0].length, `${m[1]}, ${m[2]}`);
    }
  }
  {
    const re = /\b([a-z]{3,}s)\s+([a-z]{3,}s)\s+and\s+([a-z]{3,}s)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add("punctuation", "Series Commas", "Separate list items with commas", `Use commas in a series: "${m[1]}, ${m[2]}, and ${m[3]}".`, m.index, m.index + m[0].length, `${m[1]}, ${m[2]}, and ${m[3]}`);
    }
  }
  {
    const re = /(?:^|[\s(])i(?=['’](?:m|ve|ll|d)\b|[\s,.;!?)]|$)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const idx = m.index + m[0].indexOf("i");
      add("capitalization", "Capitalization ('I')", "Capitalize pronoun 'I'", "The pronoun 'I' is always capitalized.", idx, idx + 1, "I");
    }
  }
  {
    const re = new RegExp(`\\b(${Object.keys(DAYS_AND_LANGUAGES).join("|")})\\b`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const cap = DAYS_AND_LANGUAGES[m[1]];
      if (cap && cap !== m[1]) {
        add("capitalization", "Proper Noun Capitalization", `Capitalize "${cap}"`, `"${cap}" should start with a capital letter.`, m.index, m.index + m[0].length, cap);
      }
    }
  }
  {
    const trimmed = text.trim();
    const fragMatch = trimmed.match(/^(Because|Although|Even though|Since|While|Unless|If)\s+([^,.!?]{3,40})[.!?]$/i);
    if (fragMatch && trimmed === text) {
      add(
        "fragment",
        "Dependent Clause Fragment",
        "Complete dependent clause with an independent clause",
        `"${trimmed}" is a dependent clause; attach a main clause (e.g., "I stayed home ${trimmed[0].toLowerCase() + trimmed.slice(1)}").`,
        0,
        text.length,
        `I stayed home ${trimmed[0].toLowerCase() + trimmed.slice(1)}`
      );
    }
  }

  // 15. LanguageTool Rules + Irregular Verb Over-regularization
  {
    const re = /\b(could|would|should|must|might)\s+of\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "modal_base_verb",
        "Modal Auxiliary (LanguageTool)",
        `Use "${m[1]} have" instead of "${m[1]} of"`,
        `Standard written English uses "${m[1]} have" (often contracted as "${m[1]}'ve"), never "${m[1]} of".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} have`
      );
    }
  }
  {
    const re = /\b(have|has|had)\s+being\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "participle",
        "Participle Confusion (LanguageTool)",
        `Use "${m[1]} been" instead of "${m[1]} being"`,
        `After "${m[1]}", use past participle "been" rather than "being".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} been`
      );
    }
  }
  {
    const re = /\b(more|less|better|worse|bigger|smaller|taller|shorter|older|younger|faster|slower|easier|harder|rather)\s+then\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      add(
        "comparison",
        "Comparison Confusion (LanguageTool)",
        `Use "${m[1]} than" for comparison`,
        `Use "than" (not "then") after comparative "${m[1]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} than`
      );
    }
  }
  {
    const re = /\b(didn't|doesn't|don't|can't|couldn't|won't|never)\s+([a-z]+\s+)?(nothing|nobody|nowhere)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const repMap: Record<string, string> = { nothing: "anything", nobody: "anybody", nowhere: "anywhere" };
      const fixedNeg = repMap[m[3].toLowerCase()] || m[3];
      add(
        "negation",
        "Double Negative (LanguageTool)",
        `Avoid double negative with "${m[3]}"`,
        `Use "${fixedNeg}" after negative "${m[1]}".`,
        m.index,
        m.index + m[0].length,
        `${m[1]} ${m[2] || ""}${fixedNeg}`
      );
    }
  }
  {
    const re = new RegExp(`\\b(${Object.keys(OVERREGULARIZED_VERBS).join("|")})\\b`, "gi");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fixed = preserveInitialCase(m[1], OVERREGULARIZED_VERBS[m[1].toLowerCase()]);
      add(
        "morphology",
        "Irregular Verb Inflection",
        `Use irregular form "${fixed}"`,
        `"${m[1]}" is over-regularized; standard past form is "${fixed}".`,
        m.index,
        m.index + m[0].length,
        fixed
      );
    }
  }

  return findings;
}

/**
 * Generates real-time grammatical hints, pattern completions, and collocations
 * right from the trailing text before the caret.
 */
export function getContextualGrammarSuggestions(
  textBeforeCaret: string,
  registerMode: GrammarRegisterMode = "all"
): ContextualGrammarHint | null {
  const before = textBeforeCaret || "";
  const lowerTrim = before.trimEnd().toLowerCase();

  if (!before.trim() || /[.!?]\s*$/.test(before)) {
    const starterPool =
      registerMode === "academic"
        ? ["According to", "It is important to note that", "Evidence suggests that", "Further research is needed to", "In conclusion,"]
        : registerMode === "formal"
        ? ["I would like to", "I am writing to", "Could you please", "Thank you for", "In my opinion,"]
        : ["I think", "In my opinion,", "Actually,", "Could you please", "How about"];
    return {
      badge: "Starter",
      hint: "Sentence Starters",
      completions: starterPool,
    };
  }

  if (/\b(?:enjoy|avoid|finish|suggest|consider|mind|keep|practise|look forward to|am used to|is used to|be worth|cannot help)\s+[a-z]*$/i.test(before)) {
    return {
      badge: "+ V-ing",
      hint: "Follows with Gerund (-ing)",
      completions: ["reading", "working", "writing", "learning", "meeting you", "trying again"],
    };
  }

  if (/\b(?:want|hope|plan|decide|agree|refuse|promise|would like|need|seem|appear|in order)\s+(?:to\s*)?[a-z]*$/i.test(before)) {
    return {
      badge: "+ to V1",
      hint: "Follows with to-Infinitive",
      completions: ["to study", "to help", "to finish", "to explain", "to discuss", "to apply"],
    };
  }

  if (/\b(?:make|made)\s+[a-z]*$/i.test(lowerTrim)) {
    return {
      badge: "Collocation",
      hint: "make + Noun",
      completions: ["a decision", "progress", "sure", "a mistake", "a suggestion"],
    };
  }

  if (/\b(?:take|took)\s+[a-z]*$/i.test(lowerTrim)) {
    return {
      badge: "Collocation",
      hint: "take + Noun",
      completions: ["a break", "notes", "time", "care", "part in"],
    };
  }

  if (/\b(?:conduct|conducted|carry out)\s+[a-z]*$/i.test(lowerTrim)) {
    return {
      badge: "Academic",
      hint: "Research Collocation",
      completions: ["a study", "research", "an analysis", "a survey", "experiments"],
    };
  }

  if (/,\s*$/.test(before)) {
    return {
      badge: "Connector",
      hint: "Join clause cleanly",
      completions:
        registerMode === "academic"
          ? ["however,", "therefore,", "moreover,", "consequently,", "in contrast,"]
          : ["but", "so", "and", "however,", "for example,"],
    };
  }

  if (/\b(?:if|unless|provided that|as long as)\s+[^,.!?]{4,}$/i.test(before)) {
    return {
      badge: "Conditional",
      hint: "Finish clause with comma + result",
      completions: [", I will", ", we can", ", we would", ", please let me know"],
    };
  }

  return null;
}

/**
 * Lightweight deterministic Casual <-> Formal <-> Academic register helper.
 */
export function transformWritingRegister(
  text: string,
  target: "casual" | "formal" | "academic"
): string {
  let out = text;
  if (target === "casual") {
    out = out
      .replace(/\bdo not\b/gi, "don't")
      .replace(/\bdoes not\b/gi, "doesn't")
      .replace(/\bdid not\b/gi, "didn't")
      .replace(/\bcannot\b/gi, "can't")
      .replace(/\bwill not\b/gi, "won't")
      .replace(/\bI am\b/g, "I'm")
      .replace(/\bTherefore,\s*/gi, "So ")
      .replace(/\bHowever,\s*/gi, "But ")
      .replace(/\bFurthermore,\s*/gi, "Also, ")
      .replace(/\bIn conclusion,\s*/gi, "Overall, ");
  } else if (target === "formal") {
    out = out
      .replace(/\bdon't\b/gi, "do not")
      .replace(/\bdoesn't\b/gi, "does not")
      .replace(/\bdidn't\b/gi, "did not")
      .replace(/\bcan't\b/gi, "cannot")
      .replace(/\bwon't\b/gi, "will not")
      .replace(/\bI'm\b/g, "I am")
      .replace(/\ba lot of\b/gi, "many")
      .replace(/^So,\s*/i, "Therefore, ")
      .replace(/^But\s+/i, "However, ")
      .replace(/\bwant to\b/gi, "would like to");
  } else {
    out = out
      .replace(/\bdon't\b/gi, "do not")
      .replace(/\bdoesn't\b/gi, "does not")
      .replace(/\bdidn't\b/gi, "did not")
      .replace(/\bcan't\b/gi, "cannot")
      .replace(/\bwon't\b/gi, "will not")
      .replace(/\bI think (?:that )?/gi, "Evidence suggests that ")
      .replace(/\ba lot of\b/gi, "a substantial number of")
      .replace(/^So,\s*/i, "Consequently, ")
      .replace(/^But\s+/i, "Nevertheless, ")
      .replace(/\bfind out\b/gi, "investigate")
      .replace(/\bshow that\b/gi, "demonstrate that");
  }
  return out;
}

export interface UDTokenTag {
  word: string;
  upos: "PRON" | "VERB" | "AUX" | "DET" | "NOUN" | "ADJ" | "ADP" | "ADV" | "CCONJ" | "SCONJ" | "PART" | "NUM";
  deprel: "nsubj" | "root" | "aux" | "cop" | "obj" | "det" | "amod" | "advmod" | "case" | "mark" | "cc" | "obl" | "nummod" | "compound:prt";
}

export const UD_EWT_METADATA = {
  corpus: "Universal Dependencies — English Web Treebank (UD_English-EWT)",
  license: "CC BY-SA 4.0",
  sentences: 16622,
  tokens: 251491,
  uposCount: 17,
  url: "https://universaldependencies.org/treebanks/en_ewt/",
};

const UD_PRON_SUBJ = new Set(["i", "you", "he", "she", "it", "we", "they", "who", "everyone", "everybody", "someone", "anyone"]);
const UD_PRON_OBJ = new Set(["me", "him", "her", "us", "them", "whom", "myself", "herself", "himself", "themselves"]);
const UD_AUX = new Set(["am", "is", "are", "was", "were", "be", "been", "being", "do", "does", "did", "have", "has", "had", "can", "could", "will", "would", "shall", "should", "may", "might", "must"]);
const UD_DET = new Set(["a", "an", "the", "this", "that", "these", "those", "my", "your", "his", "her", "its", "our", "their", "some", "any", "every", "each", "many", "much", "no"]);
const UD_ADP = new Set(["in", "on", "at", "to", "for", "from", "with", "by", "of", "about", "after", "before", "during", "under", "over", "into", "between"]);
const UD_CCONJ = new Set(["and", "but", "or", "yet", "so", "nor"]);
const UD_SCONJ = new Set(["because", "although", "though", "if", "unless", "since", "while", "when", "where", "whether", "that"]);

/**
 * Lightweight UD_English-EWT compatible POS & dependency role tagger for Neko Keyboard's
 * Clause Inspector (`nsubj`, `aux`, `cop`, `root`, `obj`, `obl`, `det`, `case`, `mark`, `cc`).
 */
export function analyzeEnglishClauseUD(clause: string): UDTokenTag[] {
  const words = clause.trim().match(/[A-Za-z0-9'’-]+/g) || [];
  let seenRootVerb = false;
  let seenPrep = false;

  return words.slice(0, 18).map((word, idx) => {
    const low = word.toLowerCase();
    if (UD_PRON_SUBJ.has(low)) {
      return { word, upos: "PRON", deprel: seenRootVerb ? "obj" : "nsubj" };
    }
    if (UD_PRON_OBJ.has(low)) {
      return { word, upos: "PRON", deprel: seenPrep ? "obl" : "obj" };
    }
    if (UD_DET.has(low)) {
      return { word, upos: "DET", deprel: "det" };
    }
    if (UD_AUX.has(low)) {
      const nextLow = (words[idx + 1] || "").toLowerCase();
      const isCop = ["am", "is", "are", "was", "were"].includes(low) && (!nextLow || !nextLow.endsWith("ing"));
      if (isCop) seenRootVerb = true;
      return { word, upos: "AUX", deprel: isCop ? "cop" : "aux" };
    }
    if (UD_ADP.has(low)) {
      seenPrep = true;
      return { word, upos: "ADP", deprel: "case" };
    }
    if (UD_CCONJ.has(low)) {
      seenPrep = false;
      return { word, upos: "CCONJ", deprel: "cc" };
    }
    if (UD_SCONJ.has(low)) {
      seenPrep = false;
      return { word, upos: "SCONJ", deprel: "mark" };
    }
    if (/^(?:not|n't|to)$/.test(low)) {
      return { word, upos: "PART", deprel: "advmod" };
    }
    if (/^\d+$|^(?:one|two|three|four|five|six|seven|eight|nine|ten)$/.test(low)) {
      return { word, upos: "NUM", deprel: "nummod" };
    }
    if (low.endsWith("ly") || /^(?:very|really|often|always|never|daily|yesterday|tomorrow|now|here|there)$/.test(low)) {
      return { word, upos: "ADV", deprel: "advmod" };
    }
    if (
      !seenRootVerb &&
      (Boolean(IRREGULAR_V2_TO_V1[low] || BASE_TO_V3[low] || BASE_TO_V4[low] || BASE_TO_V5[low]) ||
        /^(?:read|reads|write|writes|wrote|enjoy|enjoys|want|wants|like|likes|go|goes|play|plays|work|works|study|studies|help|helps|make|makes|take|takes|give|gives|call|calls|live|lives|stay|stayed|need|needs)$/.test(low) ||
        (idx >= 1 && low.endsWith("ing")))
    ) {
      seenRootVerb = true;
      return { word, upos: "VERB", deprel: "root" };
    }
    if (/^(?:happy|good|great|small|tall|cold|warm|ready|tired|easier|tallest|beautiful|red|blue|new)$/.test(low)) {
      return { word, upos: "ADJ", deprel: "amod" };
    }
    return {
      word,
      upos: "NOUN",
      deprel: !seenRootVerb ? "nsubj" : seenPrep ? "obl" : "obj",
    };
  });
}
