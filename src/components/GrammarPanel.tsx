import { useEffect, useMemo, useRef, useState } from "react";
import type { LocalLinter, Lint } from "harper.js";
import {
  ShieldCheck,
  RefreshCw,
  Wand2,
  Languages,
  BookA,
  Sparkles,
  CheckCheck,
} from "lucide-react";
import {
  analyzeMyanmarText,
  convertDigitsToBurmese,
  convertZawgyiToUnicode,
  getMyanmarPosTag,
  normalizeMyanmarUnicode,
} from "../services/myanmarNlp";
import {
  applyAllSafeMyanmarFixes,
  getMyanmarSpellEngineStats,
} from "../services/myanmarSpellEngine";
import { checkEnglishProse, loadWriteGoodSafe } from "../services/englishProse";
import { lookupDictionary, lookupSynonyms } from "../services/bridge";
import type { DictEntryResult } from "../types/studio";
import { DictionaryCardItem } from "./DictionaryCardView";
import { CuteEmptyState, CuteLoader, emitCuteToast } from "./CuteFeedback";

interface GrammarPanelProps {
  currentMarkdown: string;
  onApplyMarkdown: (newMarkdown: string) => void;
}

interface LintIssue {
  id: number;
  kind: string;
  problem: string;
  message: string;
  lint: Lint;
  suggestions: { label: string; raw: ReturnType<Lint["suggestions"]>[number] }[];
}

export function GrammarPanel({
  currentMarkdown,
  onApplyMarkdown,
}: GrammarPanelProps) {
  const linterRef = useRef<LocalLinter | null>(null);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [issues, setIssues] = useState<LintIssue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dictQuery, setDictQuery] = useState("");
  const [dictEntries, setDictEntries] = useState<DictEntryResult[]>([]);
  const [dictFallbackMsg, setDictFallbackMsg] = useState<string | null>(null);
  const [dictBusy, setDictBusy] = useState(false);
  const [writeGoodReady, setWriteGoodReady] = useState(false);

  const myStats = useMemo(() => getMyanmarSpellEngineStats(), []);

  useEffect(() => {
    let alive = true;
    void loadWriteGoodSafe().then((fn) => {
      if (alive && fn) setWriteGoodReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (typeof WebAssembly !== "object" || typeof WebAssembly.instantiate !== "function") {
          if (!cancelled) {
            setError(
              "WebAssembly is disabled in this browser context (e.g. Lockdown Mode). Lightweight offline Hunspell & Myanmar spellchecking remain active."
            );
          }
          return;
        }
        const [{ LocalLinter: HarperLocalLinter }, { slimBinary }] = await Promise.all([
          import("harper.js"),
          import("harper.js/slimBinary"),
        ]);
        if (cancelled) return;
        const linter = new HarperLocalLinter({ binary: slimBinary });
        linterRef.current = linter;
        await linter.setup();
        if (!cancelled) setReady(true);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Harper WASM unavailable — lightweight Hunspell & Myanmar proofing still active."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const runCheck = async () => {
    const linter = linterRef.current;
    if (!linter || !ready) return;
    setChecking(true);
    setError(null);
    try {
      const lints = await linter.lint(currentMarkdown, { language: "markdown" });
      const mapped: LintIssue[] = lints.map((l, idx) => {
        const sugs = l.suggestions().map((s) => ({
          label:
            s.kind() === 1
              ? "(Remove)"
              : s.get_replacement_text() || "(Replace)",
          raw: s,
        }));
        return {
          id: idx,
          kind: l.lint_kind_pretty(),
          problem: l.get_problem_text(),
          message: l.message(),
          lint: l,
          suggestions: sugs,
        };
      });
      setIssues(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grammar check failed");
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      void runCheck();
    }, 500);
    return () => clearTimeout(timer);
  }, [ready, currentMarkdown]);

  const myanmarAnalysis = useMemo(
    () => analyzeMyanmarText(currentMarkdown),
    [currentMarkdown]
  );

  const proseHints = useMemo(
    () => checkEnglishProse(currentMarkdown),
    [currentMarkdown, writeGoodReady]
  );

  const handleFix = async (issue: LintIssue, sugIndex: number) => {
    const linter = linterRef.current;
    if (!linter) return;
    const sug = issue.suggestions[sugIndex]?.raw;
    if (!sug) return;
    const updated = await linter.applySuggestion(currentMarkdown, issue.lint, sug);
    onApplyMarkdown(updated);
  };

  const handleFixAllMyanmar = () => {
    const { fixedText, appliedCount } = applyAllSafeMyanmarFixes(currentMarkdown);
    if (appliedCount > 0) {
      onApplyMarkdown(fixedText);
      emitCuteToast(
        "success",
        `Fixed ${appliedCount} Myanmar spelling issue${appliedCount > 1 ? "s" : ""} ✨`,
        "Powered offline by mySpellChecker + mySpellCorrect"
      );
    } else {
      emitCuteToast("info", "Myanmar spelling looks clean! 🌸");
    }
  };

  const handleLookup = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? dictQuery).trim();
    if (!q) return;
    setDictBusy(true);
    setDictEntries([]);
    setDictFallbackMsg(null);
    try {
      const [entries, syns] = await Promise.all([
        lookupDictionary(q, "all", 4),
        lookupSynonyms(q),
      ]);
      const pos = getMyanmarPosTag(q);
      if (entries.length > 0) {
        setDictEntries(
          entries.map((e, idx) =>
            idx === 0 && syns.length > 0 && e.synonyms.length === 0
              ? { ...e, synonyms: syns }
              : e
          )
        );
        return;
      }
      if (pos) {
        setDictFallbackMsg(`Myanmar 65K Lexicon: “${q}” · Part of Speech: ${pos}`);
        return;
      }
      if (syns.length > 0) {
        setDictFallbackMsg(`Offline WordNet Synonyms: ${syns.slice(0, 12).join(", ")}`);
        return;
      }
      setDictFallbackMsg(`No offline results found for “${q}”.`);
    } catch {
      setDictFallbackMsg(`No offline results found for “${q}”.`);
    } finally {
      setDictBusy(false);
    }
  };

  const totalAllIssues =
    myanmarAnalysis.issues.length + issues.length + proseHints.length;

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <ShieldCheck size={16} />
          <span>Grammar, Spell &amp; NLP</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={runCheck}
          disabled={!ready || checking}
          title="Re-check grammar & spelling"
        >
          <RefreshCw size={14} className={checking ? "spin-icon" : ""} />
        </button>
      </div>

      <div className="panel-note">
        <strong>mySpellChecker + mySpellCorrect</strong> ({myStats.totalLexiconWords.toLocaleString()} MY) ·{" "}
        <strong>Harper</strong> · <strong>Hunspell</strong> · <strong>write-good</strong>
      </div>

      <div className="mm-nlp-box">
        <div className="mm-nlp-header">
          <span className="cat-title">
            <Languages size={13} /> Offline Myanmar Spell &amp; NLP
          </span>
          {myanmarAnalysis.isMixedText && (
            <span className="lint-badge">Mixed MY+EN</span>
          )}
        </div>
        <div className="mm-nlp-stats">
          <span>{myanmarAnalysis.myanmarWords.toLocaleString()} MY words</span>
          <span>·</span>
          <span>{myanmarAnalysis.myanmarSyllables.toLocaleString()} syllables</span>
          <span>·</span>
          <span>{myStats.mySpellCorrectFreqWords.toLocaleString()} SymSpell freq</span>
        </div>
        <div className="lint-actions">
          <button
            type="button"
            className="fix-btn primary-fix"
            onClick={handleFixAllMyanmar}
            title="Auto-fix all safe Myanmar spelling & orthography typos offline"
          >
            <CheckCheck size={11} /> Fix All MY Typos
          </button>
          <button
            type="button"
            className="fix-btn"
            onClick={() => onApplyMarkdown(normalizeMyanmarUnicode(currentMarkdown))}
          >
            Normalize NFC
          </button>
          <button
            type="button"
            className="fix-btn"
            onClick={() => onApplyMarkdown(convertZawgyiToUnicode(currentMarkdown))}
          >
            ZG → Uni
          </button>
          <button
            type="button"
            className="fix-btn"
            onClick={() => onApplyMarkdown(convertDigitsToBurmese(currentMarkdown))}
          >
            0-9 → ၀-၉
          </button>
        </div>
      </div>

      <div className="mm-nlp-box">
        <div className="mm-nlp-header">
          <span className="cat-title">
            <BookA size={13} /> Quick Offline Lookup
          </span>
        </div>
        <div className="mm-input-row">
          <input
            className="text-input"
            type="text"
            value={dictQuery}
            onChange={(e) => setDictQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void handleLookup()}
            placeholder="Word (EN↔MY or WordNet)…"
          />
          <button
            type="button"
            className="fix-btn"
            onClick={() => void handleLookup()}
            disabled={dictBusy}
          >
            {dictBusy ? "…" : "Lookup"}
          </button>
        </div>
        {dictEntries.length > 0 && (
          <div className="grammar-mini-dict">
            {dictEntries.slice(0, 2).map((e, i) => (
              <DictionaryCardItem
                key={`${e.packId}-${i}`}
                entry={e}
                compact
                onSelectWord={(w) => {
                  setDictQuery(w);
                  void handleLookup(w);
                }}
              />
            ))}
          </div>
        )}
        {dictFallbackMsg && <div className="dict-fallback-note">{dictFallbackMsg}</div>}
      </div>

      {myanmarAnalysis.issues.length > 0 && (
        <div className="grammar-list my-issues-section">
          <div className="grammar-sec-label">
            <Sparkles size={12} /> Myanmar Spell &amp; Grammar ({myanmarAnalysis.issues.length})
          </div>
          {myanmarAnalysis.issues.map((m) => (
            <div
              key={m.id}
              className={`lint-card sev-${
                m.kind === "Spelling"
                  ? "spell"
                  : m.kind === "Style"
                  ? "style"
                  : "grammar"
              }`}
            >
              <div className="lint-top">
                <span className="lint-badge">
                  {m.kind}
                  {m.source ? ` · ${m.source}` : ""}
                </span>
                <code className="lint-problem">{m.snippet}</code>
              </div>
              <p className="lint-msg">{m.message}</p>
              {m.suggestions && m.suggestions.length > 0 ? (
                <div className="lint-actions">
                  {m.suggestions.slice(0, 4).map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      className="fix-btn"
                      onClick={() =>
                        onApplyMarkdown(currentMarkdown.replace(m.snippet, sug))
                      }
                    >
                      <Wand2 size={11} /> {sug}
                    </button>
                  ))}
                </div>
              ) : (
                m.applyFix && (
                  <button
                    type="button"
                    className="fix-btn"
                    onClick={() => onApplyMarkdown(m.applyFix!(currentMarkdown))}
                  >
                    <Wand2 size={11} /> Fix
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      )}

      {error && <div className="ai-error">{error}</div>}

      <div className="grammar-list">
        {!ready ? (
          <CuteLoader compact message="Waking up offline Harper grammar kitty… ✨" />
        ) : totalAllIssues === 0 ? (
          <CuteEmptyState
            mascot="blossom"
            title="All Sparkling Clean! 🌸"
            subtitle="No Myanmar or English spelling, grammar, or style issues detected in your manuscript."
          />
        ) : issues.length === 0 && proseHints.length === 0 ? null : (
          <>
            <div className="grammar-sec-label">
              English Proofing ({issues.length + proseHints.length})
            </div>
            {issues.map((issue) => (
              <div key={issue.id} className="lint-card">
                <div className="lint-top">
                  <span className="lint-badge">{issue.kind}</span>
                  <code className="lint-problem">{issue.problem}</code>
                </div>
                <p className="lint-msg">{issue.message}</p>
                {issue.suggestions.length > 0 && (
                  <div className="lint-actions">
                    {issue.suggestions.slice(0, 3).map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        className="fix-btn"
                        onClick={() => void handleFix(issue, i)}
                      >
                        <Wand2 size={11} /> {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {proseHints.map((p) => (
              <div key={p.id} className="lint-card">
                <div className="lint-top">
                  <span className="lint-badge">{p.source}</span>
                  <code className="lint-problem">{p.target}</code>
                </div>
                <p className="lint-msg">{p.reason}</p>
                {p.suggestions.length > 0 && (
                  <div className="lint-actions">
                    {p.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        className="fix-btn"
                        onClick={() =>
                          onApplyMarkdown(
                            currentMarkdown.replace(
                              new RegExp(`\\b${p.target}\\b`),
                              sug
                            )
                          )
                        }
                      >
                        <Wand2 size={11} /> {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}
