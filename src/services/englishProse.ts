import writeGood from "write-good";
import nspell from "nspell";
import enAff from "../assets/hunspell/en_US.aff?raw";
import enDic from "../assets/hunspell/en_US.dic?raw";

let spellChecker: ReturnType<typeof nspell> | null = null;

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

  // 1. write-good style suggestions (limit to top 10)
  try {
    const wg = writeGood(plain).slice(0, 10);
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
