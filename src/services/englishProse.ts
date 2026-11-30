import nspell from "nspell";
import enAff from "../assets/hunspell/en_US.aff?raw";
import enDic from "../assets/hunspell/en_US.dic?raw";

export type WriteGoodFn = (
  text: string
) => Array<{ index: number; offset: number; reason: string }>;

let spellChecker: ReturnType<typeof nspell> | null = null;
let cachedWriteGood: WriteGoodFn | null | undefined;
let writeGoodPromise: Promise<WriteGoodFn | null> | null = null;

function supportsRegexLookbehind(): boolean {
  try {
    return new RegExp("(?<=a)b").test("ab");
  } catch {
    return false;
  }
}

/**
 * Capability-gated lazy loader for `write-good`.
 * Its transitive dependency `too-wordy` compiles a RegExp lookbehind (`(?<!-)`)
 * at module evaluation time, which throws a SyntaxError on Safari 15.0–16.3.
 * Loading it dynamically behind a lookbehind capability check prevents crashes
 * on iPadOS 15–16.3 while preserving full write-good clarity checks everywhere else.
 */
export async function loadWriteGoodSafe(): Promise<WriteGoodFn | null> {
  if (cachedWriteGood !== undefined) return cachedWriteGood;
  if (!supportsRegexLookbehind()) {
    cachedWriteGood = null;
    return null;
  }
  if (!writeGoodPromise) {
    writeGoodPromise = import("write-good")
      .then((mod) => {
        const fn = (mod.default ?? mod) as WriteGoodFn;
        cachedWriteGood = typeof fn === "function" ? fn : null;
        return cachedWriteGood;
      })
      .catch(() => {
        cachedWriteGood = null;
        return null;
      });
  }
  return writeGoodPromise;
}

export function getLoadedWriteGood(): WriteGoodFn | null {
  if (cachedWriteGood === undefined && supportsRegexLookbehind()) {
    void loadWriteGoodSafe();
  }
  return cachedWriteGood ?? null;
}

function getSpeller() {
  if (!spellChecker) {
    spellChecker = nspell(enAff, enDic);
  }
  return spellChecker;
}

export interface ProseLintItem {
  id: string;
  source: "write-good" | "Hunspell (nspell)";
  target: string;
  reason: string;
  suggestions: string[];
}

export function checkEnglishProse(text: string): ProseLintItem[] {
  const results: ProseLintItem[] = [];
  const plain = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~\[\]()]/g, " ");

  // 1. write-good style suggestions (limit to top 10, only when lookbehind is supported)
  try {
    const writeGood = getLoadedWriteGood();
    const wg = writeGood ? writeGood(plain).slice(0, 10) : [];
    wg.forEach((item, idx) => {
      const snippet = plain.slice(item.index, item.index + item.offset).trim();
      if (snippet) {
        results.push({
          id: `wg-${idx}-${item.index}`,
          source: "write-good",
          target: snippet,
          reason: item.reason,
          suggestions: [],
        });
      }
    });
  } catch {
    // ignore
  }

  // 2. nspell Hunspell en-US spelling check (limit to top 10 unique unknown words)
  try {
    const speller = getSpeller();
    const words = plain.match(/\b[a-z]{3,}\b/g) ?? [];
    const seen = new Set<string>();
    for (const w of words) {
      if (seen.has(w) || results.length >= 20) continue;
      seen.add(w);
      if (!speller.correct(w)) {
        const sugs = speller.suggest(w).slice(0, 3);
        results.push({
          id: `ns-${w}`,
          source: "Hunspell (nspell)",
          target: w,
          reason: `Possible misspelling (${sugs.length ? `try: ${sugs.join(", ")}` : "not in en-US dictionary"})`,
          suggestions: sugs,
        });
      }
    }
  } catch {
    // ignore
  }

  return results;
}
