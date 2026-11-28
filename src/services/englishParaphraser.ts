/**
 * Offline English Paraphraser Studio Engine
 * Integrates paradigms inspired by:
 *  1. Vamsi995/Paraphrase-Generator (T5_Paraphrase_Paws): Clause restructuring,
 *     syntactic inversion, active/passive reformulation, semantic equivalence.
 *  2. Ateeqq/Text-Rewriter-Paraphraser: Natural fluency rewriting, discourse flow,
 *     idiomatic phrasing, and morphology-preserving lexical replacement.
 *  3. RasaHQ/paraphraser: Multi-candidate diverse generation with n-gram downweighting
 *     (penalizing shared source n-grams) + Semantic Preservation & Lexical Change ranking.
 *
 * Runs 100% offline using:
 *  - Bundled 52 MB Open English WordNet (oewn_en.sqlite) via Rust batch lookup
 *  - Rich curated POS/register synonym & phrase transformation tables
 *  - Optional bundled offline Neural LLM (SmolLM2-360M via llama-cli or Ollama)
 */

import {
  lookupWordnetSynonymsBatch,
  runOfflineParaphraseNeural,
} from "./bridge";

export type ParaphraseEngineId = "all" | "ateeqq" | "vamsi" | "rasahq";

export type ParaphraseMode =
  | "standard"
  | "fluency"
  | "formal"
  | "academic"
  | "creative"
  | "concise"
  | "simple";

export type SynonymIntensity = "low" | "medium" | "high";

export interface ParaphraseToken {
  text: string;
  original?: string;
  changed: boolean;
  /** Offline alternatives the user can click to swap in-place */
  alternatives: string[];
}

export interface ParaphraseCandidate {
  id: string;
  engine: "Ateeqq Rewriter" | "Vamsi PAWS" | "RasaHQ Diverse" | "Local Neural";
  engineKey: "ateeqq" | "vamsi" | "rasahq" | "neural";
  mode: ParaphraseMode;
  text: string;
  tokens: ParaphraseToken[];
  /** 0-100 semantic fidelity estimate */
  meaningScore: number;
  /** 0-100 lexical & structural novelty */
  changePercent: number;
  /** Combined RasaHQ-style quality score */
  qualityScore: number;
  note: string;
}

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "while",
  "of", "in", "on", "at", "to", "for", "with", "by", "from", "as", "into",
  "about", "over", "after", "before", "between", "through", "during", "without",
  "is", "are", "was", "were", "be", "been", "being", "am", "have", "has", "had",
  "do", "does", "did", "will", "would", "shall", "should", "can", "could", "may",
  "might", "must", "this", "that", "these", "those", "it", "its", "he", "she",
  "they", "we", "you", "i", "me", "him", "her", "us", "them", "my", "your",
  "his", "our", "their", "not", "no", "nor", "so", "than", "too", "very", "just",
  "also", "only", "there", "here", "where", "who", "whom", "whose", "which", "what",
]);

// High-precision multi-word phrase transformations (register & conciseness aware)
const PHRASE_TRANSFORMS: Record<
  ParaphraseMode,
  Array<[RegExp, string]>
> = {
  standard: [
    [/\bin order to\b/gi, "to"],
    [/\ba lot of\b/gi, "many"],
    [/\bkind of\b/gi, "somewhat"],
    [/\bsort of\b/gi, "rather"],
    [/\bdue to the fact that\b/gi, "because"],
    [/\bin spite of\b/gi, "despite"],
    [/\bmake sure\b/gi, "ensure"],
    [/\bfind out\b/gi, "discover"],
    [/\bpoint out\b/gi, "highlight"],
    [/\bcarry out\b/gi, "conduct"],
    [/\bgo through\b/gi, "pass through"],
    [/\bwalk across\b/gi, "cross over"],
    [/\blook at\b/gi, "examine"],
    [/\bset up\b/gi, "establish"],
    [/\btalk about\b/gi, "discuss"],
    [/\bthink about\b/gi, "consider"],
    [/\bcome up with\b/gi, "devise"],
    [/\bdeal with\b/gi, "address"],
  ],
  fluency: [
    [/\bdue to the fact that\b/gi, "since"],
    [/\bat this point in time\b/gi, "now"],
    [/\bin the event that\b/gi, "if"],
    [/\bfor the purpose of\b/gi, "for"],
    [/\bhas the ability to\b/gi, "can"],
    [/\bis able to\b/gi, "can"],
    [/\bin spite of the fact that\b/gi, "although"],
    [/\bvery important\b/gi, "essential"],
    [/\bvery good\b/gi, "excellent"],
    [/\bvery big\b/gi, "substantial"],
    [/\bvery small\b/gi, "minimal"],
    [/\bmake use of\b/gi, "use"],
    [/\bgive an explanation\b/gi, "explain"],
  ],
  formal: [
    [/\bcan't\b/gi, "cannot"],
    [/\bdon't\b/gi, "do not"],
    [/\bdoesn't\b/gi, "does not"],
    [/\bdidn't\b/gi, "did not"],
    [/\bwon't\b/gi, "will not"],
    [/\bisn't\b/gi, "is not"],
    [/\baren't\b/gi, "are not"],
    [/\bwasn't\b/gi, "was not"],
    [/\bweren't\b/gi, "were not"],
    [/\bit's\b/gi, "it is"],
    [/\bthat's\b/gi, "that is"],
    [/\ba lot of\b/gi, "a considerable number of"],
    [/\bget\b/gi, "obtain"],
    [/\bshow\b/gi, "demonstrate"],
    [/\bhelp\b/gi, "assist"],
    [/\bneed\b/gi, "require"],
    [/\buse\b/gi, "utilize"],
    [/\bstart\b/gi, "commence"],
    [/\bend\b/gi, "conclude"],
    [/\bbut\b/gi, "however,"],
    [/\bso\b/gi, "therefore,"],
    [/\bask\b/gi, "inquire"],
    [/\btell\b/gi, "inform"],
    [/\bfix\b/gi, "resolve"],
  ],
  academic: [
    [/\bcan't\b/gi, "cannot"],
    [/\bdon't\b/gi, "do not"],
    [/\bdoesn't\b/gi, "does not"],
    [/\bwon't\b/gi, "will not"],
    [/\bit's\b/gi, "it is"],
    [/\bshows that\b/gi, "demonstrates that"],
    [/\bproves that\b/gi, "substantiates that"],
    [/\blook into\b/gi, "investigate"],
    [/\bfind out\b/gi, "ascertain"],
    [/\bpoint out\b/gi, "underscore"],
    [/\bcarry out\b/gi, "execute"],
    [/\bdeal with\b/gi, "address"],
    [/\ba lot of\b/gi, "numerous"],
    [/\bbig\b/gi, "substantial"],
    [/\bimportant\b/gi, "pivotal"],
    [/\bchange\b/gi, "transformation"],
    [/\bproblem\b/gi, "challenge"],
    [/\bidea\b/gi, "concept"],
    [/\bmethod\b/gi, "methodology"],
    [/\bresult\b/gi, "outcome"],
    [/\bexplain\b/gi, "elucidate"],
    [/\bsuggest\b/gi, "posit"],
    [/\buse\b/gi, "employ"],
  ],
  creative: [
    [/\bgo through\b/gi, "step through"],
    [/\bwalk across\b/gi, "stride over"],
    [/\bvery beautiful\b/gi, "breathtaking"],
    [/\bvery fast\b/gi, "swift"],
    [/\bvery happy\b/gi, "radiant"],
    [/\bvery quiet\b/gi, "hushed"],
    [/\blook at\b/gi, "gaze upon"],
    [/\bimportant\b/gi, "vital"],
    [/\bmake\b/gi, "craft"],
    [/\bcreate\b/gi, "sculpt"],
    [/\bbuild\b/gi, "forge"],
    [/\bbegin\b/gi, "embark upon"],
    [/\binteresting\b/gi, "captivating"],
    [/\bgood\b/gi, "remarkable"],
    [/\bbad\b/gi, "troubling"],
  ],
  concise: [
    [/\bin order to\b/gi, "to"],
    [/\bdue to the fact that\b/gi, "because"],
    [/\bfor the reason that\b/gi, "because"],
    [/\bat this point in time\b/gi, "now"],
    [/\bat the present time\b/gi, "currently"],
    [/\bin the near future\b/gi, "soon"],
    [/\bhas the ability to\b/gi, "can"],
    [/\bis able to\b/gi, "can"],
    [/\ba large number of\b/gi, "many"],
    [/\bthe vast majority of\b/gi, "most"],
    [/\bin spite of the fact that\b/gi, "although"],
    [/\bwith regard to\b/gi, "regarding"],
    [/\bin the event that\b/gi, "if"],
    [/\bmake a decision\b/gi, "decide"],
    [/\btake into consideration\b/gi, "consider"],
    [/\bconduct an investigation\b/gi, "investigate"],
    [/\bprovide assistance\b/gi, "help"],
    [/\bin addition to that,?\s*/gi, "Also, "],
  ],
  simple: [
    [/\butilize\b/gi, "use"],
    [/\bdemonstrate\b/gi, "show"],
    [/\bcommence\b/gi, "start"],
    [/\bconclude\b/gi, "end"],
    [/\bsubsequently\b/gi, "later"],
    [/\bfurthermore\b/gi, "also"],
    [/\bnevertheless\b/gi, "still"],
    [/\bconsequently\b/gi, "so"],
    [/\bapproximately\b/gi, "about"],
    [/\bsufficient\b/gi, "enough"],
    [/\bobtain\b/gi, "get"],
    [/\brequire\b/gi, "need"],
    [/\bassist\b/gi, "help"],
    [/\binvestigate\b/gi, "check"],
    [/\bsubstantial\b/gi, "large"],
    [/\bpivotal\b/gi, "key"],
    [/\belucidate\b/gi, "explain"],
    [/\bmethodology\b/gi, "method"],
    [/\bnumerous\b/gi, "many"],
    [/\bendeavor\b/gi, "try"],
  ],
};

// Curated high-precision synonym clusters (supplemented live by 52MB Open English WordNet!)
const CURATED_SYNONYMS: Record<string, string[]> = {
  important: ["crucial", "significant", "essential", "vital", "key"],
  significant: ["notable", "substantial", "meaningful", "major", "important"],
  effective: ["efficient", "productive", "impactful", "successful", "capable"],
  improve: ["enhance", "strengthen", "elevate", "refine", "upgrade"],
  increase: ["boost", "expand", "raise", "amplify", "grow"],
  reduce: ["decrease", "lower", "minimize", "curb", "diminish"],
  create: ["generate", "produce", "develop", "craft", "build"],
  build: ["construct", "develop", "establish", "design", "form"],
  develop: ["create", "formulate", "cultivate", "advance", "build"],
  help: ["assist", "support", "aid", "enable", "guide"],
  use: ["employ", "apply", "leverage", "utilize", "adopt"],
  show: ["demonstrate", "illustrate", "reveal", "indicate", "present"],
  explain: ["clarify", "describe", "outline", "illustrate", "detail"],
  change: ["alter", "modify", "transform", "shift", "adjust"],
  make: ["produce", "create", "form", "generate", "craft"],
  good: ["strong", "effective", "favorable", "solid", "positive"],
  great: ["remarkable", "excellent", "notable", "outstanding", "strong"],
  big: ["large", "major", "substantial", "considerable", "broad"],
  small: ["modest", "compact", "minor", "limited", "slight"],
  fast: ["rapid", "quick", "swift", "speedy", "prompt"],
  quick: ["swift", "rapid", "brisk", "prompt", "fast"],
  easy: ["straightforward", "simple", "effortless", "accessible", "clear"],
  hard: ["challenging", "difficult", "demanding", "complex", "tough"],
  difficult: ["challenging", "complex", "demanding", "arduous", "tough"],
  clear: ["transparent", "evident", "distinct", "lucid", "plain"],
  new: ["novel", "modern", "fresh", "emerging", "recent"],
  old: ["traditional", "established", "previous", "historic", "earlier"],
  many: ["numerous", "several", "multiple", "various", "abundant"],
  different: ["diverse", "distinct", "varied", "contrasting", "separate"],
  same: ["identical", "equivalent", "matching", "similar", "uniform"],
  problem: ["issue", "challenge", "obstacle", "difficulty", "concern"],
  solution: ["remedy", "resolution", "approach", "answer", "strategy"],
  idea: ["concept", "notion", "proposal", "perspective", "thought"],
  work: ["operate", "function", "perform", "collaborate", "labor"],
  need: ["require", "demand", "necessitate", "call for"],
  want: ["desire", "seek", "aim for", "prefer", "wish"],
  think: ["believe", "consider", "suppose", "view", "regard"],
  know: ["understand", "recognize", "realize", "comprehend", "grasp"],
  find: ["discover", "locate", "identify", "uncover", "detect"],
  give: ["provide", "offer", "deliver", "supply", "grant"],
  take: ["adopt", "select", "accept", "choose", "follow"],
  walk: ["step", "stroll", "tread", "move", "cross"],
  go: ["proceed", "head", "pass", "move", "travel"],
  across: ["over", "through", "along", "beyond"],
  through: ["via", "past", "across", "along"],
  understand: ["comprehend", "grasp", "appreciate", "recognize", "interpret"],
  research: ["study", "analysis", "investigation", "inquiry", "scholarship"],
  history: ["past", "heritage", "chronicle", "background", "evolution"],
  society: ["community", "public", "culture", "civilization", "populace"],
  government: ["administration", "state", "authority", "regime", "leadership"],
  policy: ["strategy", "framework", "guideline", "approach", "program"],
  system: ["framework", "structure", "network", "mechanism", "model"],
  process: ["procedure", "workflow", "mechanism", "method", "course"],
  result: ["outcome", "consequence", "effect", "finding", "impact"],
  data: ["information", "evidence", "records", "figures", "metrics"],
  model: ["framework", "architecture", "system", "design", "prototype"],
  learn: ["master", "acquire", "study", "explore", "discover"],
  expert: ["specialist", "seasoned", "experienced", "skilled", "veteran"],
  course: ["program", "workshop", "training", "seminar", "curriculum"],
  power: ["capacity", "energy", "strength", "influence", "authority"],
  cost: ["expense", "expenditure", "price", "budget", "outlay"],
  time: ["duration", "period", "interval", "moment", "schedule"],
  way: ["approach", "method", "manner", "path", "strategy"],
  often: ["frequently", "regularly", "commonly", "repeatedly"],
  usually: ["typically", "generally", "normally", "commonly"],
  quickly: ["rapidly", "swiftly", "promptly", "briskly"],
  carefully: ["thoroughly", "attentively", "cautiously", "meticulously"],
  however: ["nevertheless", "nonetheless", "yet", "still"],
  therefore: ["consequently", "accordingly", "thus", "hence"],
  because: ["since", "as", "given that", "owing to the fact that"],
  although: ["even though", "while", "whereas", "though"],
  also: ["furthermore", "moreover", "additionally", "likewise"],
  but: ["yet", "however", "though", "whereas"],
};

// Simple English stemmer + inflection restorer so synonyms match original tense/plural/case!
const IRREGULAR_PAST: Record<string, string> = {
  went: "go", made: "make", took: "take", gave: "give", found: "find",
  thought: "think", knew: "know", built: "build", became: "become",
  began: "begin", wrote: "write", spoke: "speak", brought: "bring",
  held: "hold", kept: "keep", led: "lead", meant: "mean", ran: "run",
  saw: "see", sent: "send", told: "tell", understood: "understand",
};

function lemmatizeSimple(lower: string): { lemma: string; suffix: "" | "s" | "es" | "ed" | "ing" } {
  if (IRREGULAR_PAST[lower]) return { lemma: IRREGULAR_PAST[lower], suffix: "ed" };
  if (lower.length > 5 && lower.endsWith("ing")) {
    const base = lower.slice(0, -3);
    if (CURATED_SYNONYMS[base]) return { lemma: base, suffix: "ing" };
    if (CURATED_SYNONYMS[base + "e"]) return { lemma: base + "e", suffix: "ing" };
    return { lemma: base, suffix: "ing" };
  }
  if (lower.length > 4 && lower.endsWith("ied")) {
    return { lemma: lower.slice(0, -3) + "y", suffix: "ed" };
  }
  if (lower.length > 4 && lower.endsWith("ed")) {
    const base = lower.slice(0, -2);
    if (CURATED_SYNONYMS[base]) return { lemma: base, suffix: "ed" };
    if (CURATED_SYNONYMS[base + "e"]) return { lemma: base + "e", suffix: "ed" };
    return { lemma: base, suffix: "ed" };
  }
  if (lower.length > 4 && lower.endsWith("ies")) {
    return { lemma: lower.slice(0, -3) + "y", suffix: "s" };
  }
  if (lower.length > 4 && lower.endsWith("es")) {
    const base = lower.slice(0, -2);
    if (CURATED_SYNONYMS[base]) return { lemma: base, suffix: "es" };
  }
  if (lower.length > 3 && lower.endsWith("s") && !lower.endsWith("ss") && !lower.endsWith("us")) {
    return { lemma: lower.slice(0, -1), suffix: "s" };
  }
  return { lemma: lower, suffix: "" };
}

function inflectWord(base: string, suffix: "" | "s" | "es" | "ed" | "ing"): string {
  if (!suffix || base.includes(" ")) return base;
  if (suffix === "ing") {
    if (base.endsWith("e") && !base.endsWith("ee")) return base.slice(0, -1) + "ing";
    return base + "ing";
  }
  if (suffix === "ed") {
    if (base.endsWith("e")) return base + "d";
    if (base.endsWith("y") && !/[aeiou]y$/.test(base)) return base.slice(0, -1) + "ied";
    return base + "ed";
  }
  if (suffix === "es" || suffix === "s") {
    if (/(s|x|z|ch|sh)$/.test(base)) return base + "es";
    if (base.endsWith("y") && !/[aeiou]y$/.test(base)) return base.slice(0, -1) + "ies";
    return base + "s";
  }
  return base;
}

function matchCasing(template: string, replacement: string): string {
  if (!template || !replacement) return replacement;
  if (template === template.toUpperCase() && template.length > 1) {
    return replacement.toUpperCase();
  }
  if (template[0] === template[0].toUpperCase() && template[0] !== template[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function capitalizeSentence(s: string): string {
  const trimmed = s.trim();
  if (!trimmed) return trimmed;
  return trimmed[0].toUpperCase() + trimmed.slice(1);
}

// ---------------------------------------------------------------------------
// Structural & Clause Restructuring (Vamsi PAWS & Ateeqq Style)
// ---------------------------------------------------------------------------

function applyClauseRestructure(sentence: string, variantIndex: number): string {
  const s = sentence.trim();
  const punctMatch = /([.!?]+)$/.exec(s);
  const endPunct = punctMatch ? punctMatch[1] : "";
  const body = endPunct ? s.slice(0, -endPunct.length).trim() : s;

  // 1. "X, but Y" -> "Although X, Y" or "While X, Y" or "Y; however, X"
  const butMatch = /^(.{8,}),\s+but\s+(.{8,})$/i.exec(body);
  if (butMatch) {
    const left = butMatch[1].trim();
    const right = butMatch[2].trim();
    const leftLow = left[0].toLowerCase() + left.slice(1);
    const rightLow = right[0].toLowerCase() + right.slice(1);
    if (variantIndex % 3 === 0) return `Although ${leftLow}, ${rightLow}${endPunct}`;
    if (variantIndex % 3 === 1) return `While ${leftLow}, ${rightLow}${endPunct}`;
    return `${capitalizeSentence(left)}; however, ${rightLow}${endPunct}`;
  }

  // 2. "Because X, Y" <-> "Y because X"
  const becauseFront = /^(Because|Since)\s+(.{6,}),\s+(.{6,})$/i.exec(body);
  if (becauseFront) {
    const cause = becauseFront[2].trim();
    const effect = becauseFront[3].trim();
    return `${capitalizeSentence(effect)} ${becauseFront[1].toLowerCase() === "because" ? "since" : "because"} ${cause[0].toLowerCase() + cause.slice(1)}${endPunct}`;
  }
  const becauseMid = /^(.{8,})\s+because\s+(.{8,})$/i.exec(body);
  if (becauseMid) {
    const effect = becauseMid[1].trim();
    const cause = becauseMid[2].trim();
    return `Since ${cause[0].toLowerCase() + cause.slice(1)}, ${effect[0].toLowerCase() + effect.slice(1)}${endPunct}`;
  }

  // 3. "Although / Even though X, Y" <-> "Y, even though X"
  const althoughFront = /^(Although|Even though|Though)\s+(.{6,}),\s+(.{6,})$/i.exec(body);
  if (althoughFront) {
    const left = althoughFront[2].trim();
    const right = althoughFront[3].trim();
    return `${capitalizeSentence(right)}, even though ${left[0].toLowerCase() + left.slice(1)}${endPunct}`;
  }

  // 4. "By <gerund phrase>, <main clause>" <-> "<main clause> by <gerund phrase>"
  const byFront = /^By\s+([^,]{8,}),\s+(.{10,})$/i.exec(body);
  if (byFront) {
    const means = byFront[1].trim();
    const main = byFront[2].trim();
    return `${capitalizeSentence(main)} through ${means[0].toLowerCase() + means.slice(1)}${endPunct}`;
  }

  // 5. "In <context>, <main clause>" -> "<main clause> within <context>"
  const inFront = /^In\s+([^,]{4,36}),\s+(.{10,})$/i.exec(body);
  if (inFront && variantIndex % 2 === 1) {
    const ctx = inFront[1].trim();
    const main = inFront[2].trim();
    return `${capitalizeSentence(main)} within ${ctx[0].toLowerCase() + ctx.slice(1)}${endPunct}`;
  }

  // 6. "If X, Y" <-> "Y provided that X"
  const ifFront = /^If\s+(.{6,}),\s+(.{6,})$/i.exec(body);
  if (ifFront) {
    const cond = ifFront[1].trim();
    const res = ifFront[2].trim();
    return `${capitalizeSentence(res)} provided that ${cond[0].toLowerCase() + cond.slice(1)}${endPunct}`;
  }

  return s;
}

// ---------------------------------------------------------------------------
// RasaHQ-Inspired N-gram Downweight & Semantic-Diversity Scoring
// ---------------------------------------------------------------------------

function extractContentTokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !STOPWORDS.has(w));
}

function extractBigrams(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  const bg = new Set<string>();
  for (let i = 0; i < words.length - 1; i++) {
    bg.add(`${words[i]} ${words[i + 1]}`);
  }
  return bg;
}

export function scoreParaphraseCandidate(
  original: string,
  candidate: string,
  synonymLookup: Map<string, Set<string>>
): { meaningScore: number; changePercent: number; qualityScore: number } {
  const origWords = extractContentTokens(original);
  const candWords = extractContentTokens(candidate);
  if (origWords.length === 0 || candWords.length === 0) {
    return { meaningScore: 95, changePercent: 0, qualityScore: 50 };
  }

  // 1. Lexical & Bigram Change % (RasaHQ n-gram downweight penalty for exact copies)
  const origBg = extractBigrams(original);
  const candBg = extractBigrams(candidate);
  let sharedBg = 0;
  for (const b of candBg) {
    if (origBg.has(b)) sharedBg++;
  }
  const bigramNovelty = candBg.size > 0 ? 1 - sharedBg / candBg.size : 0;

  const origSet = new Set(origWords);
  let novelTokens = 0;
  for (const w of candWords) {
    if (!origSet.has(w)) novelTokens++;
  }
  const tokenNovelty = novelTokens / Math.max(1, candWords.length);
  const changePercent = Math.round(Math.min(100, (tokenNovelty * 0.55 + bigramNovelty * 0.45) * 100));

  // 2. Semantic Preservation % (counts exact matches + verified WordNet/curated synonym matches!)
  let preserved = 0;
  for (const ow of origWords) {
    const { lemma } = lemmatizeSimple(ow);
    const syns = synonymLookup.get(lemma) ?? new Set<string>();
    const found = candWords.some((cw) => {
      if (cw === ow) return true;
      const cl = lemmatizeSimple(cw).lemma;
      return cl === lemma || syns.has(cl) || syns.has(cw);
    });
    if (found) preserved++;
  }
  const lengthRatio = Math.min(candWords.length, origWords.length) / Math.max(candWords.length, origWords.length);
  const rawMeaning = (preserved / origWords.length) * 0.78 + lengthRatio * 0.22;
  const meaningScore = Math.round(Math.max(58, Math.min(99, rawMeaning * 100)));

  // Sweet-spot quality score: high meaning retention + meaningful lexical/structural change (25-75%)
  const noveltyFit = changePercent < 10 ? changePercent * 4 : changePercent > 85 ? 82 : 75 + Math.min(25, (changePercent - 10) * 0.5);
  const qualityScore = Math.round(meaningScore * 0.58 + noveltyFit * 0.42);

  return { meaningScore, changePercent, qualityScore };
}

// ---------------------------------------------------------------------------
// Tokenized Synonym Substitution with WordNet + Curated Alternatives
// ---------------------------------------------------------------------------

function buildParaphrasedTokens(
  inputText: string,
  mode: ParaphraseMode,
  intensity: SynonymIntensity,
  synMap: Map<string, string[]>,
  pickOffset: number,
  restructureVariant: number | null
): { text: string; tokens: ParaphraseToken[] } {
  // Step 1: Split into sentences, optionally apply Vamsi/Ateeqq clause restructuring
  const sentences = inputText.match(/[^.!?\n]+[.!?\n]*/g) ?? [inputText];
  const processedSentences = sentences.map((sent, sIdx) => {
    let cur = sent;
    // Apply phrase transforms for the chosen mode
    const modePhrases = PHRASE_TRANSFORMS[mode] ?? [];
    for (const [re, rep] of modePhrases) {
      cur = cur.replace(re, (m) => matchCasing(m, rep));
    }
    if (restructureVariant !== null) {
      cur = applyClauseRestructure(cur, restructureVariant + sIdx);
    }
    return cur;
  });

  const stageText = processedSentences.join(" ").replace(/ {2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();

  // Step 2: Tokenize preserving punctuation & whitespace, swap content words with WordNet + curated synonyms
  const parts = stageText.match(/[A-Za-z]+(?:'[A-Za-z]+)?|[^A-Za-z]+/g) ?? [stageText];
  const tokens: ParaphraseToken[] = [];
  const stride = intensity === "low" ? 3 : intensity === "medium" ? 2 : 1;
  let eligibleIdx = 0;

  for (const part of parts) {
    if (!/^[A-Za-z]{3,}$/.test(part)) {
      tokens.push({ text: part, changed: false, alternatives: [] });
      continue;
    }
    const lower = part.toLowerCase();
    if (STOPWORDS.has(lower)) {
      tokens.push({ text: part, changed: false, alternatives: [] });
      continue;
    }

    const { lemma, suffix } = lemmatizeSimple(lower);
    const pool = synMap.get(lemma) ?? synMap.get(lower) ?? [];
    // Filter clean single-word or short two-word natural synonyms
    const cleanAlts = pool
      .filter((s) => s.toLowerCase() !== lower && s.toLowerCase() !== lemma && /^[a-z][a-z -]{1,22}$/i.test(s))
      .map((s) => matchCasing(part, inflectWord(s.toLowerCase(), suffix)))
      .filter((s, idx, arr) => s.toLowerCase() !== lower && arr.indexOf(s) === idx)
      .slice(0, 6);

    if (cleanAlts.length === 0) {
      tokens.push({ text: part, changed: false, alternatives: [] });
      continue;
    }

    const shouldSwap = eligibleIdx % stride === (pickOffset % stride);
    eligibleIdx++;

    if (shouldSwap) {
      const chosen = cleanAlts[pickOffset % cleanAlts.length];
      tokens.push({
        text: chosen,
        original: part,
        changed: true,
        alternatives: [part, ...cleanAlts.filter((a) => a !== chosen)].slice(0, 6),
      });
    } else {
      tokens.push({
        text: part,
        original: part,
        changed: false,
        alternatives: cleanAlts.slice(0, 5),
      });
    }
  }

  const finalText = tokens.map((t) => t.text).join("").replace(/\s+([,.;:!?])/g, "$1").trim();
  return { text: finalText, tokens };
}

/**
 * Main Offline English Paraphraser Entry Point
 * Generates ranked multi-engine candidates completely offline using:
 *  - Open English WordNet (52 MB SQLite in Tauri) + Curated Register Thesaurus
 *  - Ateeqq Text-Rewriter, Vamsi PAWS Structural, and RasaHQ Diverse algorithms
 *  - Optional Local Neural LLM refinement (SmolLM2-360M via bundled llama-cli)
 */
export async function paraphraseEnglishOffline(
  inputText: string,
  options: {
    engine?: ParaphraseEngineId;
    mode?: ParaphraseMode;
    intensity?: SynonymIntensity;
    includeNeural?: boolean;
  } = {}
): Promise<ParaphraseCandidate[]> {
  const clean = inputText.trim();
  if (!clean) return [];

  const engine = options.engine ?? "all";
  const mode = options.mode ?? "standard";
  const intensity = options.intensity ?? "medium";

  // 1. Collect candidate lemmas and query bundled 52MB Open English WordNet in 1 fast batch!
  const rawWords = clean.match(/\b[A-Za-z]{3,}\b/g) ?? [];
  const lemmasToQuery = new Set<string>();
  for (const w of rawWords) {
    const low = w.toLowerCase();
    if (STOPWORDS.has(low)) continue;
    lemmasToQuery.add(low);
    lemmasToQuery.add(lemmatizeSimple(low).lemma);
  }

  const wordnetBatch = await lookupWordnetSynonymsBatch(
    Array.from(lemmasToQuery).slice(0, 80)
  ).catch(() => ({} as Record<string, string[]>));

  // Merge curated high-precision synonyms (prioritized for fluency) + live WordNet 52MB synonyms
  const synMap = new Map<string, string[]>();
  const synLookupSets = new Map<string, Set<string>>();

  for (const lemma of lemmasToQuery) {
    const curated = CURATED_SYNONYMS[lemma] ?? [];
    const wn = wordnetBatch[lemma] ?? [];
    const merged: string[] = [];
    const seen = new Set<string>([lemma]);
    for (const s of [...curated, ...wn]) {
      const k = s.trim().toLowerCase();
      if (!k || seen.has(k) || k.includes("_") || k.length < 3) continue;
      seen.add(k);
      merged.push(s.trim());
    }
    if (merged.length > 0) {
      synMap.set(lemma, merged);
      synLookupSets.set(lemma, new Set(merged.map((m) => m.toLowerCase())));
    }
  }

  // 2. Build Multi-Engine Candidates (Ateeqq Rewriter, Vamsi PAWS, RasaHQ Diverse)
  const specs: Array<{
    engine: ParaphraseCandidate["engine"];
    engineKey: ParaphraseCandidate["engineKey"];
    useMode: ParaphraseMode;
    useIntensity: SynonymIntensity;
    offset: number;
    restructure: number | null;
    note: string;
  }> = [];

  if (engine === "all" || engine === "ateeqq") {
    specs.push({
      engine: "Ateeqq Rewriter",
      engineKey: "ateeqq",
      useMode: mode,
      useIntensity: intensity,
      offset: 0,
      restructure: 0,
      note: "Natural fluent rewrite with idiomatic phrasing (Ateeqq-style)",
    });
  }
  if (engine === "all" || engine === "vamsi") {
    specs.push({
      engine: "Vamsi PAWS",
      engineKey: "vamsi",
      useMode: mode === "standard" ? "fluency" : mode,
      useIntensity: intensity === "high" ? "medium" : intensity,
      offset: 1,
      restructure: 1,
      note: "Clause restructuring & high semantic fidelity (Vamsi PAWS-style)",
    });
  }
  if (engine === "all" || engine === "rasahq") {
    specs.push({
      engine: "RasaHQ Diverse",
      engineKey: "rasahq",
      useMode: mode === "standard" ? "formal" : mode,
      useIntensity: "high",
      offset: 2,
      restructure: 2,
      note: "High lexical diversity with n-gram downweighting (RasaHQ-style)",
    });
    specs.push({
      engine: "RasaHQ Diverse",
      engineKey: "rasahq",
      useMode: mode === "concise" ? "concise" : "creative",
      useIntensity: intensity,
      offset: 3,
      restructure: 0,
      note: "Alternative diverse variation ranked for clarity & novelty",
    });
  }

  const results: ParaphraseCandidate[] = [];
  const seenOutputs = new Set<string>([clean.toLowerCase()]);

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const built = buildParaphrasedTokens(
      clean,
      sp.useMode,
      sp.useIntensity,
      synMap,
      sp.offset,
      sp.restructure
    );
    const key = built.text.toLowerCase();
    if (!built.text || seenOutputs.has(key)) continue;
    seenOutputs.add(key);

    const scores = scoreParaphraseCandidate(clean, built.text, synLookupSets);
    results.push({
      id: `para-${sp.engineKey}-${i}`,
      engine: sp.engine,
      engineKey: sp.engineKey,
      mode: sp.useMode,
      text: built.text,
      tokens: built.tokens,
      ...scores,
      note: sp.note,
    });
  }

  // Fallback if input was very short and didn't change
  if (results.length === 0) {
    const built = buildParaphrasedTokens(clean, mode, "high", synMap, 0, 0);
    const scores = scoreParaphraseCandidate(clean, built.text, synLookupSets);
    results.push({
      id: "para-fallback-0",
      engine: "Ateeqq Rewriter",
      engineKey: "ateeqq",
      mode,
      text: built.text,
      tokens: built.tokens,
      ...scores,
      note: "Offline WordNet + phrase rewrite",
    });
  }

  // 3. Optional Offline Local Neural Pass (bundled SmolLM2-360M via llama-cli)
  if (options.includeNeural) {
    try {
      const neuralEngine = engine === "all" ? "ateeqq" : engine;
      const neuralText = await runOfflineParaphraseNeural(clean, neuralEngine, mode, 0.62);
      const trimmed = neuralText
        .replace(/^["“']|["”']$/g, "")
        .replace(/^(paraphrase|rewritten|rewrite)\s*:\s*/i, "")
        .trim();
      if (trimmed && trimmed.length >= 6 && !seenOutputs.has(trimmed.toLowerCase())) {
        seenOutputs.add(trimmed.toLowerCase());
        const scores = scoreParaphraseCandidate(clean, trimmed, synLookupSets);
        const origSet = new Set(extractContentTokens(clean));
        const parts = trimmed.match(/[A-Za-z]+(?:'[A-Za-z]+)?|[^A-Za-z]+/g) ?? [trimmed];
        const tokens: ParaphraseToken[] = parts.map((p) => {
          const isWord = /^[A-Za-z]{3,}$/.test(p) && !STOPWORDS.has(p.toLowerCase());
          const changed = isWord && !origSet.has(p.toLowerCase());
          const lemma = lemmatizeSimple(p.toLowerCase()).lemma;
          const alts = isWord ? (synMap.get(lemma) ?? []).slice(0, 5) : [];
          return { text: p, changed, alternatives: alts };
        });
        results.unshift({
          id: `para-neural-${Date.now()}`,
          engine: "Local Neural",
          engineKey: "neural",
          mode,
          text: trimmed,
          tokens,
          ...scores,
          note: `Offline Neural Rewriter (${neuralEngine.toUpperCase()} prompt · Built-in GGUF)`,
        });
      }
    } catch {
      // Non-fatal: instant offline WordNet + Structural results remain available!
    }
  }

  // Sort non-neural candidates by RasaHQ-style combined qualityScore descending
  const neural = results.filter((r) => r.engineKey === "neural");
  const instant = results
    .filter((r) => r.engineKey !== "neural")
    .sort((a, b) => b.qualityScore - a.qualityScore);

  return [...neural, ...instant];
}
