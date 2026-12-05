import type { LocalLinter } from "harper.js";
import nspell from "nspell";
import enAff from "../assets/hunspell/en_US.aff?raw";
import enDic from "../assets/hunspell/en_US.dic?raw";
import { getLoadedWriteGood, loadWriteGoodSafe } from "./englishProse";
import { checkMyanmarTextOffline } from "./myanmarSpellEngine";
import { checkEnglishTextGrammar } from "./nekoEnglishGrammarEngine";

export type InlineLintSeverity = "spell" | "grammar" | "style";

export interface InlineLintMatch {
  id: string;
  from: number;
  to: number;
  severity: InlineLintSeverity;
  kindLabel: string;
  problem: string;
  message: string;
  suggestions: string[];
  source: "Harper" | "Hunspell" | "Style" | "mySpellChecker" | "mySpellCorrect";
}

export interface TextBlockSlice {
  /** ProseMirror position right inside the block (before its first character) */
  contentStartPos: number;
  text: string;
}

export interface InlineLintOptions {
  enableSpell: boolean;
  enableGrammar: boolean;
  enableStyle: boolean;
  customDictionary?: string[];
  ignoredKeys?: Set<string>;
}

let sharedLinter: LocalLinter | null = null;
let sharedLinterReady: Promise<LocalLinter | null> | null = null;
let sharedSpeller: ReturnType<typeof nspell> | null = null;

function getSpeller(): ReturnType<typeof nspell> | null {
  try {
    if (!sharedSpeller) {
      sharedSpeller = nspell(enAff, enDic);
    }
    return sharedSpeller;
  } catch {
    return null;
  }
}

export function getSharedHarperLinter(): Promise<LocalLinter | null> {
  if (sharedLinterReady) return sharedLinterReady;
  sharedLinterReady = (async () => {
    try {
      // Capability guard: skip Harper WASM cleanly if WebAssembly is disabled (e.g. Safari Lockdown Mode)
      if (typeof WebAssembly !== "object" || typeof WebAssembly.instantiate !== "function") {
        sharedLinter = null;
        return null;
      }
      const [{ LocalLinter: HarperLocalLinter }, { slimBinary }] = await Promise.all([
        import("harper.js"),
        import("harper.js/slimBinary"),
      ]);
      const linter = new HarperLocalLinter({ binary: slimBinary });
      await linter.setup();
      sharedLinter = linter;
      return linter;
    } catch {
      sharedLinter = null;
      return null;
    }
  })();
  return sharedLinterReady;
}

export function classifyHarperKind(prettyKind: string): InlineLintSeverity {
  const k = prettyKind.toLowerCase();
  if (k.includes("spell") || k.includes("typo")) return "spell";
  if (
    k.includes("style") ||
    k.includes("readability") ||
    k.includes("redundancy") ||
    k.includes("enhancement") ||
    k.includes("wordiness") ||
    k.includes("passive")
  ) {
    return "style";
  }
  return "grammar";
}

function hasEnglishLetters(text: string): boolean {
  return /[A-Za-z]{2,}/.test(text);
}

function hasMyanmarChars(text: string): boolean {
  return /[\u1000-\u109F]/.test(text);
}

function isUrlOrEmailToken(text: string, start: number, end: number): boolean {
  const ctxStart = Math.max(0, start - 10);
  const ctxEnd = Math.min(text.length, end + 10);
  const around = text.slice(ctxStart, ctxEnd);
  return /https?:\/\/|www\.|@/.test(around);
}

/**
 * Pure synchronous fast pass using Hunspell (nspell) + English grammar heuristics + write-good.
 * Works instantaneously even in Node tests or before Harper WASM finishes initializing.
 */
export function runFastEnglishBlockLint(
  block: TextBlockSlice,
  opts: InlineLintOptions,
  dictLower: Set<string>
): InlineLintMatch[] {
  const { text, contentStartPos } = block;
  if (!text.trim() || !hasEnglishLetters(text)) return [];
  const out: InlineLintMatch[] = [];
  const occupied: Array<[number, number]> = [];

  const overlaps = (a: number, b: number) =>
    occupied.some(([x, y]) => a < y && b > x);

  const pushMatch = (m: Omit<InlineLintMatch, "id">) => {
    if (m.to <= m.from) return;
    if (overlaps(m.from, m.to)) return;
    const key = `${m.from}:${m.problem.toLowerCase()}`;
    if (opts.ignoredKeys?.has(key)) return;
    occupied.push([m.from, m.to]);
    out.push({ ...m, id: `lint-${m.severity}-${m.from}-${m.to}` });
  };

  // 1. Instant English Grammar Heuristics (double words, lowercase standalone 'i', article a/an)
  if (opts.enableGrammar) {
    const dupRe = /\b([A-Za-z]{2,})\s+\1\b/gi;
    let dm: RegExpExecArray | null;
    while ((dm = dupRe.exec(text)) !== null) {
      const from = contentStartPos + dm.index;
      const to = from + dm[0].length;
      pushMatch({
        from,
        to,
        severity: "grammar",
        kindLabel: "Repeated Word",
        problem: dm[0],
        message: `Repeated word “${dm[1]}”. Did you mean to write it once?`,
        suggestions: [dm[1]],
        source: "Harper",
      });
    }

    const loneIRe = /(?:^|[\s(])i(?=['’](?:m|ve|ll|d)\b|[\s,.;!?)]|$)/g;
    let im: RegExpExecArray | null;
    while ((im = loneIRe.exec(text)) !== null) {
      const offsetInMatch = im[0].indexOf("i");
      const idx = im.index + offsetInMatch;
      const from = contentStartPos + idx;
      pushMatch({
        from,
        to: from + 1,
        severity: "grammar",
        kindLabel: "Capitalization",
        problem: "i",
        message: "The pronoun “I” should always be capitalized in English.",
        suggestions: ["I"],
        source: "Harper",
      });
    }

    const articleRe = /\b(a)\s+([aeiou][a-z]{2,})\b/gi;
    const aExceptions = new Set([
      "university", "uniform", "unique", "unit", "united", "universal", "user",
      "useful", "usual", "euro", "european", "one", "once", "union", "utility",
    ]);
    let am: RegExpExecArray | null;
    while ((am = articleRe.exec(text)) !== null) {
      const nextWord = am[2].toLowerCase();
      if (aExceptions.has(nextWord)) continue;
      const from = contentStartPos + am.index;
      const to = from + am[0].length;
      const fixedArt = am[1] === "A" ? "An" : "an";
      pushMatch({
        from,
        to,
        severity: "grammar",
        kindLabel: "Article Usage",
        problem: am[0],
        message: `Use “${fixedArt}” before vowel sound “${am[2]}”.`,
        suggestions: [`${fixedArt} ${am[2]}`],
        source: "Harper",
      });
    }

    const nekoGrammarFindings = checkEnglishTextGrammar(text);
    for (const gf of nekoGrammarFindings.slice(0, 12)) {
      pushMatch({
        from: contentStartPos + gf.startOffset,
        to: contentStartPos + gf.endOffset,
        severity: gf.category === "punctuation" ? "style" : "grammar",
        kindLabel: gf.categoryLabel,
        problem: gf.incorrectText,
        message: gf.message,
        suggestions: [gf.replacementText],
        source: "Harper",
      });
    }
  }

  // 2. Offline Hunspell (nspell) en-US Spelling Check
  if (opts.enableSpell) {
    const speller = getSpeller();
    if (speller) {
      const wordRe = /\b[A-Za-z][A-Za-z'’-]{2,}\b/g;
      let wm: RegExpExecArray | null;
      while ((wm = wordRe.exec(text)) !== null) {
        if (out.length >= 45) break;
        const raw = wm[0];
        const clean = raw.replace(/^['’-]+|['’-]+$/g, "");
        if (clean.length < 3) continue;
        // Skip ALL-CAPS acronyms (e.g. DOCX, UNESCO, PDF)
        if (/^[A-Z]{2,}$/.test(clean)) continue;
        // Skip CamelCase identifiers
        if (/[a-z][A-Z]/.test(clean)) continue;
        if (isUrlOrEmailToken(text, wm.index, wm.index + raw.length)) continue;
        const lower = clean.toLowerCase();
        if (dictLower.has(lower)) continue;
        if (!speller.correct(clean) && !speller.correct(lower)) {
          const sugs = speller.suggest(clean).slice(0, 4);
          const from = contentStartPos + wm.index;
          const to = from + raw.length;
          pushMatch({
            from,
            to,
            severity: "spell",
            kindLabel: "Spelling",
            problem: raw,
            message: sugs.length
              ? `Possible spelling error for “${raw}”.`
              : `“${raw}” was not found in the English dictionary.`,
            suggestions: sugs,
            source: "Hunspell",
          });
        }
      }
    }
  }

  // 3. write-good English Style & Clarity hints (capability-gated for Safari < 16.4)
  if (opts.enableStyle) {
    try {
      const writeGood = getLoadedWriteGood();
      const wg = writeGood ? writeGood(text).slice(0, 8) : [];
      for (const item of wg) {
        const snippet = text.slice(item.index, item.index + item.offset);
        if (!snippet.trim() || !hasEnglishLetters(snippet)) continue;
        const from = contentStartPos + item.index;
        const to = from + item.offset;
        pushMatch({
          from,
          to,
          severity: "style",
          kindLabel: "Style & Clarity",
          problem: snippet,
          message: item.reason,
          suggestions: [],
          source: "Style",
        });
      }
    } catch {
      // ignore
    }
  }

  return out;
}

/**
 * Full async inline English lint combining Harper WASM (deep grammar + spelling + punctuation)
 * with Hunspell & write-good style checks, mapped cleanly to ProseMirror document ranges.
 */
export async function lintEnglishBlocksForEditor(
  blocks: TextBlockSlice[],
  opts: InlineLintOptions
): Promise<InlineLintMatch[]> {
  if (!opts.enableSpell && !opts.enableGrammar && !opts.enableStyle) {
    return [];
  }
  const dictLower = new Set(
    (opts.customDictionary ?? []).map((w) => w.trim().toLowerCase()).filter(Boolean)
  );
  // Add built-in domain/Myanmar scholarly vocabulary so we never falsely underline common terms
  for (const builtin of [
    "myanmar", "burmese", "pyidaungsu", "padauk", "yangon", "mandalay",
    "bagan", "ayeyarwady", "irrawaddy", "nekofolio", "inkwell", "docx", "odt", "epub",
    "typst", "pandoc", "katex", "unicode", "zawgyi", "pali", "rakhine",
    "shan", "kachin", "karen", "kayin", "mon", "chin", "bamar", "htet",
    "lgbtqia", "wordcraft", "iconify", "harper", "hunspell",
  ]) {
    dictLower.add(builtin);
  }

  if (opts.enableStyle) {
    await loadWriteGoodSafe();
  }
  const linter = sharedLinter ?? (await getSharedHarperLinter());
  const allMatches: InlineLintMatch[] = [];
  const MAX_TOTAL = 140;

  for (const block of blocks) {
    if (allMatches.length >= MAX_TOTAL) break;
    const hasEn = hasEnglishLetters(block.text);
    const hasMy = hasMyanmarChars(block.text);
    if (!block.text.trim() || (!hasEn && !hasMy)) continue;

    const blockMatches: InlineLintMatch[] = [];
    const occupied: Array<[number, number]> = [];
    const overlaps = (a: number, b: number) =>
      occupied.some(([x, y]) => a < y && b > x);

    // Primary Pass (English): Harper WASM Linter (deep grammar, agreement, punctuation, spelling)
    if (hasEn && linter) {
      try {
        const lints = await linter.lint(block.text, { language: "plaintext" });
        for (const l of lints) {
          if (blockMatches.length >= 30) break;
          const pretty = l.lint_kind_pretty();
          const severity = classifyHarperKind(pretty);
          if (severity === "spell" && !opts.enableSpell) continue;
          if (severity === "grammar" && !opts.enableGrammar) continue;
          if (severity === "style" && !opts.enableStyle) continue;

          const span = l.span();
          const problem = l.get_problem_text();
          if (!problem || !hasEnglishLetters(problem)) continue;
          if (severity === "spell" && dictLower.has(problem.trim().toLowerCase())) continue;
          if (isUrlOrEmailToken(block.text, span.start, span.end)) continue;

          const from = block.contentStartPos + span.start;
          const to = block.contentStartPos + span.end;
          if (to <= from || overlaps(from, to)) continue;
          const ignoreKey = `${from}:${problem.toLowerCase()}`;
          if (opts.ignoredKeys?.has(ignoreKey)) continue;

          const sugs = l
            .suggestions()
            .slice(0, 4)
            .map((s) => (s.kind() === 1 ? "" : s.get_replacement_text()))
            .filter((s, idx, arr) => arr.indexOf(s) === idx);

          occupied.push([from, to]);
          blockMatches.push({
            id: `hp-${severity}-${from}-${to}`,
            from,
            to,
            severity,
            kindLabel: pretty || (severity === "spell" ? "Spelling" : "Grammar"),
            problem,
            message: l.message(),
            suggestions: sugs,
            source: "Harper",
          });
        }
      } catch {
        // Fallback smoothly to fast local engine below
      }
    }

    // Secondary Pass (English): Fast local Hunspell + Grammar heuristics + write-good
    if (hasEn) {
      const fast = runFastEnglishBlockLint(block, opts, dictLower);
      for (const fm of fast) {
        if (blockMatches.length >= 40) break;
        if (!overlaps(fm.from, fm.to)) {
          occupied.push([fm.from, fm.to]);
          blockMatches.push(fm);
        }
      }
    }

    // Myanmar Pass (Offline mySpellChecker + mySpellCorrect SymSpell & Confusables)
    if (hasMy) {
      const myMatches = checkMyanmarTextOffline(block.text, {
        enableSpell: opts.enableSpell,
        enableGrammar: opts.enableGrammar,
        enableStyle: opts.enableStyle,
        customDictionary: opts.customDictionary,
        maxIssues: 25,
      });
      for (const mm of myMatches) {
        if (blockMatches.length >= 50) break;
        const from = block.contentStartPos + mm.start;
        const to = block.contentStartPos + mm.end;
        if (to <= from || overlaps(from, to)) continue;
        const ignoreKey = `${from}:${mm.problem.toLowerCase()}`;
        if (opts.ignoredKeys?.has(ignoreKey)) continue;
        occupied.push([from, to]);
        blockMatches.push({
          id: `my-${mm.severity}-${from}-${to}`,
          from,
          to,
          severity: mm.severity,
          kindLabel: mm.kindLabel,
          problem: mm.problem,
          message: mm.message,
          suggestions: mm.suggestions,
          source: mm.source,
        });
      }
    }

    allMatches.push(...blockMatches);
  }

  return allMatches.slice(0, MAX_TOTAL);
}
