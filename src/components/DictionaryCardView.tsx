import { memo, useState } from "react";
import { Check, Copy, PlusCircle, Sparkles, Volume2 } from "lucide-react";
import { speakTextNative } from "../services/bridge";
import type { DictEntryResult, DictSenseSynonymGroup } from "../types/studio";

export interface ParsedDictEntry {
  headword: string;
  ipa: string;
  myanmarReading: string;
  otherReading: string;
  pos: string;
  posCategory: "noun" | "verb" | "adj" | "adv" | "proper" | "other";
  packLabel: string;
  packId: string;
  myanmarDefs: string[];
  englishDefs: string[];
  examples: string[];
  synonyms: string[];
  senseRegister?: "archaic" | "general";
  senseGroups: DictSenseSynonymGroup[];
}

const CONTEXTUAL_EXAMPLE_FIXES: Array<[RegExp, string]> = [
  [
    /Ethnic cleansing is considered a crime against humanity\.?/gi,
    "Acts of ethnic cleansing may constitute crimes against humanity under international law.",
  ],
];

function refineAcademicExample(example: string): string {
  let out = example;
  for (const [pattern, replacement] of CONTEXTUAL_EXAMPLE_FIXES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const MYANMAR_RE = /[\u1000-\u109F]/;

function classifyPos(rawPos: string): ParsedDictEntry["posCategory"] {
  const p = rawPos.toLowerCase();
  if (p.includes("proper")) return "proper";
  if (p.includes("noun") || p === "n" || p === "n.") return "noun";
  if (p.includes("verb") || p === "v" || p === "v.") return "verb";
  if (p.includes("adj")) return "adj";
  if (p.includes("adv")) return "adv";
  return "other";
}

function formatPackLabel(packId: string): string {
  const id = (packId || "").toLowerCase();
  if (id === "ornagai") return "ORNAGAI · EN↔MY";
  if (id === "oewn") return "WORDNET · EN";
  if (id === "volubilis") return "VOLUBILIS · TH↔EN";
  if (id === "cedict") return "CEDICT · ZH↔EN";
  if (id === "edict2") return "EDICT2 · JA↔EN";
  return id.toUpperCase() || "DICT";
}

/**
 * Cleanly parses raw SQLite dictionary entries (especially Ornagai EN↔MY where
 * `definition` duplicates leading `pos /ipa/ [burmese_reading]`) into structured,
 * deduplicated, color-codable sections!
 */
export function parseDictionaryEntry(entry: DictEntryResult): ParsedDictEntry {
  let ipa = "";
  let myanmarReading = "";
  let otherReading = "";

  const rawReading = (entry.reading || "").trim();
  const ipaMatch = /\/([^/]+)\//.exec(rawReading);
  if (ipaMatch) {
    ipa = `/${ipaMatch[1].trim()}/`;
  }
  const bracketMatches = Array.from(rawReading.matchAll(/\[([^\]]+)\]/g));
  for (const bm of bracketMatches) {
    const inner = bm[1].trim();
    if (MYANMAR_RE.test(inner) && !myanmarReading) {
      myanmarReading = inner;
    } else if (!otherReading) {
      otherReading = inner;
    }
  }
  if (!ipa && !myanmarReading && rawReading) {
    otherReading = rawReading;
  }

  // Split definition lines & strip duplicated leading `pos /ipa/ [burmese]` header lines
  const rawLines = (entry.definition || "")
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const cleanedLines: string[] = [];
  const extractedExamples: string[] = [];

  for (const line of rawLines) {
    // Extract embedded `Ex:` lines cleanly
    if (/^(Ex|Example)\s*:/i.test(line)) {
      extractedExamples.push(line.replace(/^(Ex|Example)\s*:\s*/i, "").trim());
      continue;
    }

    let cleaned = line;
    // Strip leading POS + IPA + [Myanmar reading] if duplicated from `reading` / `pos`
    const leadMetaRe =
      /^(?:proper noun|noun|verb|adjective|adverb|pronoun|preposition|conjunction|interjection|idiom|phrase|n\.|v\.|adj\.|adv\.)\s*(?:\/[^/]+\/\s*)?(?:\[[^\]]+\]\s*)?/i;
    if (leadMetaRe.test(cleaned)) {
      // Grab IPA or Burmese reading if missing from entry.reading
      if (!ipa) {
        const m = /\/([^/]+)\//.exec(cleaned);
        if (m) ipa = `/${m[1].trim()}/`;
      }
      if (!myanmarReading) {
        const m = /\[([^\]]+)\]/.exec(cleaned);
        if (m && MYANMAR_RE.test(m[1])) myanmarReading = m[1].trim();
      }
      cleaned = cleaned.replace(leadMetaRe, "").trim();
    } else if (ipa && cleaned.startsWith(ipa)) {
      cleaned = cleaned.slice(ipa.length).trim();
      if (myanmarReading && cleaned.startsWith(`[${myanmarReading}]`)) {
        cleaned = cleaned.slice(myanmarReading.length + 2).trim();
      }
    }

    // Skip if nothing remained after stripping duplicated metadata
    if (!cleaned || cleaned === entry.pos || cleaned === rawReading) continue;
    cleanedLines.push(cleaned);
  }

  const myanmarDefs: string[] = [];
  const englishDefs: string[] = [];
  for (const l of cleanedLines) {
    // Split semicolon-separated multi-glosses gently while keeping natural sentences intact
    if (MYANMAR_RE.test(l)) {
      myanmarDefs.push(l);
    } else {
      englishDefs.push(l);
    }
  }

  // Parse examples column & enforce academic/legal contextual accuracy
  const colExamples = (entry.examples || "")
    .split(/\r?\n+/)
    .map((s) => refineAcademicExample(s.replace(/^(Ex|Example)\s*:\s*/i, "").trim()))
    .filter(Boolean);

  const allExamples = Array.from(
    new Set([...extractedExamples.map(refineAcademicExample), ...colExamples])
  ).slice(0, 4);

  const posClean = (entry.pos || "").trim();
  const senseGroups = (entry.senseGroups ?? []).filter((g) => g.synonyms && g.synonyms.length > 0);
  return {
    headword: entry.headword,
    ipa,
    myanmarReading,
    otherReading,
    pos: posClean,
    posCategory: classifyPos(posClean),
    packLabel: formatPackLabel(entry.packId),
    packId: entry.packId,
    myanmarDefs,
    englishDefs,
    examples: allExamples,
    synonyms: (entry.synonyms ?? []).filter(Boolean).slice(0, 12),
    senseRegister: entry.senseRegister,
    senseGroups,
  };
}

function highlightHeadwordInExample(example: string, headword: string) {
  const clean = headword.trim();
  if (!clean || clean.length < 2) return example;
  try {
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = example.split(new RegExp(`(${escaped}\\w*)`, "gi"));
    return parts.map((part, idx) =>
      idx % 2 === 1 ? (
        <mark key={idx} className="dict-ex-mark">
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  } catch {
    return example;
  }
}

interface DictionaryCardItemProps {
  entry: DictEntryResult;
  compact?: boolean;
  onSelectWord?: (word: string) => void;
  onInsertText?: (snippet: string) => void;
}

export const DictionaryCardItem = memo(function DictionaryCardItem({
  entry,
  compact = false,
  onSelectWord,
  onInsertText,
}: DictionaryCardItemProps) {
  const [copied, setCopied] = useState(false);
  const parsed = parseDictionaryEntry(entry);

  const primaryMeaning =
    parsed.myanmarDefs[0] || parsed.englishDefs[0] || entry.definition.split("\n")[0];

  const handleCopy = async () => {
    const txt = `${parsed.headword}${parsed.ipa ? ` ${parsed.ipa}` : ""}${
      parsed.myanmarReading ? ` [${parsed.myanmarReading}]` : ""
    } — ${primaryMeaning}`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  const dragHtml = `<p><strong>${parsed.headword}</strong>${
    parsed.pos ? ` <em>(${parsed.pos})</em>` : ""
  }: ${primaryMeaning}</p>`;

  return (
    <article
      className={`dict-v2-card pos-${parsed.posCategory} ${compact ? "compact" : ""}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-inkwell-snippet", dragHtml);
        e.dataTransfer.setData("text/plain", `${parsed.headword}: ${primaryMeaning}`);
      }}
    >
      <header className="dict-v2-head">
        <div className="dict-v2-word-group">
          <h4 className="dict-v2-headword">{parsed.headword}</h4>
          <div className="dict-v2-badges">
            {parsed.pos && (
              <span className={`dict-pos-pill pos-${parsed.posCategory}`}>
                {parsed.pos}
              </span>
            )}
            {parsed.senseRegister === "archaic" && (
              <span
                className="dict-archaic-pill"
                title="Archaic, historical, or restricted domain WordNet sense"
              >
                Archaic / Historical Sense
              </span>
            )}
            <span className={`dict-pack-pill pack-${parsed.packId}`}>
              {parsed.packLabel}
            </span>
          </div>
        </div>
        <div className="dict-v2-quick-btns">
          <button
            type="button"
            className="dict-mini-btn"
            onClick={() => void speakTextNative(parsed.headword, 175)}
            title="Pronounce word"
          >
            <Volume2 size={13} />
          </button>
          <button
            type="button"
            className="dict-mini-btn"
            onClick={() => void handleCopy()}
            title="Copy definition"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
        </div>
      </header>

      {(parsed.ipa || parsed.myanmarReading || parsed.otherReading) && (
        <div className="dict-v2-phonetics">
          {parsed.ipa && <span className="dict-ipa-pill">{parsed.ipa}</span>}
          {parsed.myanmarReading && (
            <span className="dict-my-read-pill">[{parsed.myanmarReading}]</span>
          )}
          {parsed.otherReading && (
            <span className="dict-other-read-pill">{parsed.otherReading}</span>
          )}
        </div>
      )}

      {parsed.myanmarDefs.length > 0 && (
        <div className="dict-v2-defs myanmar">
          {parsed.myanmarDefs.map((d, i) => (
            <div key={i} className="dict-v2-def-row">
              {parsed.myanmarDefs.length > 1 && (
                <span className="dict-def-num">{i + 1}</span>
              )}
              <p className="dict-def-my">{d}</p>
            </div>
          ))}
        </div>
      )}

      {parsed.englishDefs.length > 0 && (
        <div className="dict-v2-defs english">
          {parsed.englishDefs.map((d, i) => (
            <div key={i} className="dict-v2-def-row">
              {parsed.englishDefs.length > 1 && (
                <span className="dict-def-num en">{i + 1}</span>
              )}
              <p className="dict-def-en">{d}</p>
            </div>
          ))}
        </div>
      )}

      {parsed.examples.length > 0 && (
        <div className="dict-v2-examples">
          {parsed.examples.map((ex, i) => (
            <div key={i} className="dict-v2-example-item">
              <span className="dict-ex-tag">Ex</span>
              <span>{highlightHeadwordInExample(ex, parsed.headword)}</span>
            </div>
          ))}
        </div>
      )}

      {parsed.senseGroups.length > 0 ? (
        <div className="dict-v2-syn-row sense-disambiguated">
          <span className="dict-syn-lbl">
            <Sparkles size={11} /> Synonyms (By Word Sense)
          </span>
          <div className="dict-sense-list">
            {parsed.senseGroups
              .filter((g) => g.register !== "archaic")
              .map((group) => (
                <div key={group.synsetId} className="dict-sense-group">
                  <div className="dict-sense-gloss" title={group.gloss}>
                    {group.pos ? <em>{group.pos}</em> : null}
                    <span>
                      {group.gloss.length > 74
                        ? `${group.gloss.slice(0, 74)}…`
                        : group.gloss}
                    </span>
                  </div>
                  <div className="dict-syn-chips">
                    {group.synonyms.map((syn) => (
                      <button
                        key={`${group.synsetId}-${syn}`}
                        type="button"
                        className="dict-v2-syn-chip"
                        onClick={() => onSelectWord?.(syn)}
                      >
                        {syn}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            {parsed.senseGroups.some((g) => g.register === "archaic") && (
              <details className="dict-archaic-details">
                <summary>
                  Other / Archaic WordNet sense (
                  {parsed.senseGroups.filter((g) => g.register === "archaic").length})
                </summary>
                <div className="dict-sense-list">
                  {parsed.senseGroups
                    .filter((g) => g.register === "archaic")
                    .map((group) => (
                      <div key={group.synsetId} className="dict-sense-group archaic">
                        <div className="dict-sense-gloss" title={group.gloss}>
                          {group.pos ? <em>{group.pos}</em> : null}
                          <span>
                            {group.gloss.length > 74
                              ? `${group.gloss.slice(0, 74)}…`
                              : group.gloss}
                          </span>
                        </div>
                        <div className="dict-syn-chips">
                          {group.synonyms.map((syn) => (
                            <button
                              key={`${group.synsetId}-${syn}`}
                              type="button"
                              className="dict-v2-syn-chip"
                              onClick={() => onSelectWord?.(syn)}
                            >
                              {syn}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </details>
            )}
          </div>
        </div>
      ) : parsed.synonyms.length > 0 ? (
        <div className="dict-v2-syn-row">
          <span className="dict-syn-lbl">
            <Sparkles size={11} />{" "}
            {parsed.senseRegister === "archaic"
              ? "Synonyms (This Archaic Sense Only)"
              : "Synonyms (This Sense)"}
          </span>
          <div className="dict-syn-chips">
            {parsed.synonyms.map((syn) => (
              <button
                key={syn}
                type="button"
                className="dict-v2-syn-chip"
                onClick={() => onSelectWord?.(syn)}
              >
                {syn}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {onInsertText && (
        <footer className="dict-v2-foot">
          <button
            type="button"
            className="dict-insert-btn"
            onClick={() =>
              onInsertText(
                `${parsed.headword}${parsed.ipa ? ` ${parsed.ipa}` : ""}: ${primaryMeaning}`
              )
            }
          >
            <PlusCircle size={12} /> Insert Meaning
          </button>
        </footer>
      )}
    </article>
  );
});
