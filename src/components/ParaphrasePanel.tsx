import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  CornerDownLeft,
  Cpu,
  RefreshCw,
  Repeat2,
  Sliders,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  paraphraseEnglishOffline,
  type ParaphraseCandidate,
  type ParaphraseEngineId,
  type ParaphraseMode,
  type SynonymIntensity,
} from "../services/englishParaphraser";
import { CuteEmptyState, CuteLoader, emitCuteToast } from "./CuteFeedback";

interface ParaphrasePanelProps {
  selectedText?: string;
  currentMarkdown: string;
  onReplaceSelection: (newText: string) => void;
  onInsertBelow: (newText: string) => void;
  onClose?: () => void;
}

const MODES: { id: ParaphraseMode; label: string; emoji: string }[] = [
  { id: "standard", label: "Standard", emoji: "✨" },
  { id: "fluency", label: "Fluency", emoji: "🌊" },
  { id: "formal", label: "Formal", emoji: "🎩" },
  { id: "academic", label: "Academic", emoji: "🎓" },
  { id: "creative", label: "Creative", emoji: "🎨" },
  { id: "concise", label: "Concise", emoji: "✂️" },
  { id: "simple", label: "Simple", emoji: "☁️" },
];

const ENGINES: { id: ParaphraseEngineId; label: string; hint: string }[] = [
  { id: "all", label: "All 3 Engines", hint: "Ateeqq + Vamsi PAWS + RasaHQ Diverse" },
  { id: "ateeqq", label: "Ateeqq Rewriter", hint: "Human-like fluent text rewriting" },
  { id: "vamsi", label: "Vamsi PAWS", hint: "Clause restructuring & high semantic fidelity" },
  { id: "rasahq", label: "RasaHQ Diverse", hint: "N-gram downweighted multi-candidate diversity" },
];

export function ParaphrasePanel({
  selectedText,
  currentMarkdown,
  onReplaceSelection,
  onInsertBelow,
  onClose,
}: ParaphrasePanelProps) {
  const [inputText, setInputText] = useState(() => selectedText?.trim() || "");
  const [engine, setEngine] = useState<ParaphraseEngineId>("all");
  const [mode, setMode] = useState<ParaphraseMode>("standard");
  const [intensity, setIntensity] = useState<SynonymIntensity>("medium");
  const [useNeural, setUseNeural] = useState(false);
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState<ParaphraseCandidate[]>([]);
  const [activeSwap, setActiveSwap] = useState<{
    candId: string;
    tokenIdx: number;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const sel = selectedText?.trim() ?? "";
    if (sel.length >= 4 && /[A-Za-z]{2,}/.test(sel)) {
      setInputText(sel);
    }
  }, [selectedText]);

  const runParaphrase = async (
    target = inputText,
    nextEngine = engine,
    nextMode = mode,
    nextIntensity = intensity,
    nextNeural = useNeural
  ) => {
    const clean = target.trim();
    if (!clean) return;
    setLoading(true);
    setActiveSwap(null);
    try {
      const res = await paraphraseEnglishOffline(clean, {
        engine: nextEngine,
        mode: nextMode,
        intensity: nextIntensity,
        includeNeural: nextNeural,
      });
      setCandidates(res);
    } finally {
      setLoading(false);
    }
  };

  // Auto-run fast instant paraphrase when selection arrives or mode changes (without firing slow neural automatically)
  useEffect(() => {
    if (!inputText.trim() || useNeural) return;
    const t = window.setTimeout(() => {
      void runParaphrase(inputText, engine, mode, intensity, false);
    }, 260);
    return () => window.clearTimeout(t);
  }, [inputText, engine, mode, intensity]);

  const handleSwapWord = (candId: string, tokenIdx: number, replacement: string) => {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.id !== candId) return c;
        const nextTokens = c.tokens.map((tok, idx) => {
          if (idx !== tokenIdx) return tok;
          const prevWord = tok.text;
          const nextAlts = [
            prevWord,
            ...tok.alternatives.filter((a) => a !== replacement && a !== prevWord),
          ].slice(0, 6);
          return {
            ...tok,
            text: replacement,
            changed: tok.original ? replacement.toLowerCase() !== tok.original.toLowerCase() : true,
            alternatives: nextAlts,
          };
        });
        return {
          ...c,
          tokens: nextTokens,
          text: nextTokens.map((t) => t.text).join("").replace(/\s+([,.;:!?])/g, "$1"),
        };
      })
    );
    setActiveSwap(null);
  };

  const handleCopy = async (cand: ParaphraseCandidate) => {
    try {
      await navigator.clipboard.writeText(cand.text);
      setCopiedId(cand.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const pullFirstEnglishParagraph = () => {
    const paras = currentMarkdown
      .split(/\n{2,}/)
      .map((p) => p.replace(/[#>*_`]/g, "").trim())
      .filter((p) => /[A-Za-z]{4,}/.test(p));
    if (paras[0]) {
      const snippet = paras[0].slice(0, 500);
      setInputText(snippet);
      void runParaphrase(snippet, engine, mode, intensity, useNeural);
    }
  };

  return (
    <aside className="ai-panel paraphrase-panel">
      <div className="ai-header">
        <div className="ai-title">
          <Repeat2 size={16} />
          <span>Offline Paraphraser</span>
        </div>
        <div className="diff-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => void runParaphrase()}
            disabled={loading || !inputText.trim()}
            title="Regenerate Paraphrases"
          >
            <RefreshCw size={14} className={loading ? "spin-icon" : ""} />
          </button>
          {onClose && (
            <button type="button" className="icon-btn" onClick={onClose} title="Close">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="panel-note para-note">
        <strong>100% Offline</strong> · <strong>Ateeqq</strong> + <strong>Vamsi PAWS</strong> +{" "}
        <strong>RasaHQ</strong> + 52MB WordNet · Click any colored word to swap synonyms!
      </div>

      <div className="para-controls">
        <div className="para-input-wrap">
          <textarea
            className="para-textarea"
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Select English text in your document or paste sentences here to paraphrase offline…"
          />
          <div className="para-input-foot">
            <button
              type="button"
              className="secondary-btn"
              onClick={pullFirstEnglishParagraph}
              title="Load current English paragraph from document"
            >
              Use Doc Paragraph
            </button>
            {inputText && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setInputText("");
                  setCandidates([]);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Engine Pills: Ateeqq / Vamsi / RasaHQ */}
        <div className="para-section-lbl">Paraphraser Engine</div>
        <div className="para-chip-row">
          {ENGINES.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`para-chip ${engine === e.id ? "active" : ""}`}
              onClick={() => setEngine(e.id)}
              title={e.hint}
            >
              {e.label}
            </button>
          ))}
        </div>

        {/* 7 Writing Modes */}
        <div className="para-section-lbl">Tone &amp; Rewrite Mode</div>
        <div className="para-chip-row">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`para-mode-pill ${mode === m.id ? "active" : ""}`}
              onClick={() => setMode(m.id)}
            >
              <span>{m.emoji}</span> {m.label}
            </button>
          ))}
        </div>

        {/* Synonym Intensity & Local Neural Toggle */}
        <div className="para-tuning-row">
          <div className="para-intensity">
            <Sliders size={12} />
            <span>Synonyms:</span>
            {(["low", "medium", "high"] as SynonymIntensity[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`para-lvl-btn ${intensity === lvl ? "active" : ""}`}
                onClick={() => setIntensity(lvl)}
              >
                {lvl[0].toUpperCase() + lvl.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-row para-neural-toggle">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Cpu size={13} /> + Local Neural Rewrite (SmolLM2 GGUF)
          </span>
          <input
            type="checkbox"
            checked={useNeural}
            onChange={(e) => setUseNeural(e.target.checked)}
          />
        </label>

        <button
          type="button"
          className="primary-btn para-run-btn"
          onClick={() => void runParaphrase(inputText, engine, mode, intensity, useNeural)}
          disabled={loading || !inputText.trim()}
        >
          <Sparkles size={14} />
          {loading
            ? useNeural
              ? "Rewriting with Offline Neural + WordNet…"
              : "Generating Offline Paraphrases…"
            : "Paraphrase Offline"}
        </button>
      </div>

      <div className="para-results-scroll">
        {loading ? (
          <CuteLoader
            compact
            message={
              useNeural
                ? "Local Neural Kitty is polishing your prose… ✨"
                : "Finding sparkling WordNet synonyms… 🎀"
            }
          />
        ) : candidates.length === 0 ? (
          <CuteEmptyState
            mascot="owl"
            title="Ready to Paraphrase Offline ✨"
            subtitle="Highlight any English sentence in your document (or paste above) to generate Ateeqq, Vamsi PAWS & RasaHQ variations."
          />
        ) : (
          candidates.map((cand) => (
            <div key={cand.id} className={`para-card engine-${cand.engineKey}`}>
              <div className="para-card-head">
                <span className={`para-engine-badge engine-${cand.engineKey}`}>
                  {cand.engine}
                </span>
                <div className="para-metrics">
                  <span className="para-metric meaning" title="Semantic Meaning Preservation">
                    Meaning {cand.meaningScore}%
                  </span>
                  <span className="para-metric novelty" title="Lexical & Structural Change">
                    Changed {cand.changePercent}%
                  </span>
                </div>
              </div>

              <div className="para-card-text">
                {cand.tokens.map((tok, tIdx) => {
                  const isInteractive = tok.alternatives.length > 0;
                  const isOpen =
                    activeSwap?.candId === cand.id && activeSwap?.tokenIdx === tIdx;
                  if (!isInteractive) {
                    return <span key={tIdx}>{tok.text}</span>;
                  }
                  return (
                    <span key={tIdx} className="para-tok-wrap">
                      <button
                        type="button"
                        className={`para-tok-btn ${tok.changed ? "changed" : "swappable"}`}
                        onClick={() =>
                          setActiveSwap(
                            isOpen ? null : { candId: cand.id, tokenIdx: tIdx }
                          )
                        }
                        title={
                          tok.original && tok.changed
                            ? `Original: "${tok.original}" — click for synonyms`
                            : "Click to swap offline WordNet synonym"
                        }
                      >
                        {tok.text}
                      </button>
                      {isOpen && (
                        <span className="para-swap-menu" role="menu">
                          {tok.alternatives.map((alt) => (
                            <button
                              key={alt}
                              type="button"
                              className="para-swap-opt"
                              onClick={() => handleSwapWord(cand.id, tIdx, alt)}
                            >
                              {alt}
                            </button>
                          ))}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>

              <div className="para-card-note">{cand.note}</div>

              <div className="para-card-actions">
                <button
                  type="button"
                  className="accept-btn"
                  onClick={() => {
                    onReplaceSelection(cand.text);
                    emitCuteToast("success", "Paraphrase Applied ✨", cand.engine);
                  }}
                  title="Replace selected text in editor"
                >
                  <Wand2 size={12} /> Replace
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    onInsertBelow(cand.text);
                    emitCuteToast("info", "Paraphrase Inserted 🎀");
                  }}
                  title="Insert below current cursor"
                >
                  <CornerDownLeft size={12} /> Insert
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => void handleCopy(cand)}
                  title="Copy to clipboard"
                >
                  {copiedId === cand.id ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
