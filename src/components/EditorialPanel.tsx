import { useEffect, useMemo, useRef, useState } from "react";
import DiffMatchPatch from "diff-match-patch";
import {
  Sparkles,
  RefreshCw,
  Check,
  X,
  AlertCircle,
  Download,
  Trash2,
} from "lucide-react";
import {
  BUILTIN_MODEL_ID,
  CURATED_LOCAL_MODELS,
  deleteOllamaModel,
  fetchOllamaModels,
  formatOllamaError,
  normalizeOllamaModelTag,
  pullOllamaModel,
  runEditorialTask,
  type OllamaModel,
  type PullProgress,
} from "../services/ollama";
import { GITHUB_RELEASES_PAGE } from "../services/updateChecker";
import { checkSystemTools, ensureOllamaRunning, isTauriRuntime } from "../services/bridge";
import type { EditorialTask } from "../types/studio";

interface EditorialPanelProps {
  currentMarkdown: string;
  selectedText?: string;
  bookContext?: string;
  onApplyMarkdown: (newMarkdown: string) => void;
}

const TASKS: { id: EditorialTask; label: string }[] = [
  { id: "proofread", label: "Proofread & Grammar" },
  { id: "paraphrase", label: "Rewrite & Polish" },
  { id: "write_continue", label: "AI Continue Writing" },
  { id: "expand", label: "Expand Paragraph" },
  { id: "shorten", label: "Shorten / Condense" },
  { id: "summarize", label: "Summarize Chapter" },
  { id: "outline", label: "Generate Outline" },
  { id: "title", label: "Generate Titles" },
  { id: "tone_academic", label: "Academic Tone" },
  { id: "tone_narrative", label: "Literary Narrative" },
  { id: "translate_my_en", label: "Burmese → English" },
  { id: "translate_en_my", label: "English → Burmese" },
  { id: "citation_help", label: "Citation Assistant" },
  { id: "qa", label: "Document Q&A (Ask AI)" },
];

export function EditorialPanel({
  currentMarkdown,
  selectedText,
  bookContext,
  onApplyMarkdown,
}: EditorialPanelProps) {
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [task, setTask] = useState<EditorialTask>("proofread");
  const [userQuestion, setUserQuestion] = useState("");
  const [useContext, setUseContext] = useState(false);
  const [scopeSelection, setScopeSelection] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);

  const [showDownloader, setShowDownloader] = useState(false);
  const [downloadTag, setDownloadTag] = useState(CURATED_LOCAL_MODELS[1].tag);
  const [pulling, setPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState<PullProgress | null>(null);
  const pullAbortRef = useRef<AbortController | null>(null);

  const loadModels = async () => {
    setError(null);
    const tools = await checkSystemTools();
    const builtinList: OllamaModel[] = tools.builtinAi
      ? [
          {
            name: BUILTIN_MODEL_ID,
            size: isTauriRuntime() ? 229_000_000 : 12_000_000,
          },
        ]
      : [];

    if (!isTauriRuntime()) {
      setModels(builtinList);
      if (builtinList.length > 0) {
        setSelectedModel(builtinList[0].name);
      }
      return;
    }

    try {
      await ensureOllamaRunning();
      const list = await fetchOllamaModels();
      const combined = [...builtinList, ...list];
      setModels(combined);
      if (combined.length > 0 && !combined.some((m) => m.name === selectedModel)) {
        setSelectedModel(combined[0].name);
      } else if (combined.length === 0) {
        setSelectedModel("");
      }
    } catch (err) {
      setModels(builtinList);
      if (builtinList.length > 0) {
        setSelectedModel(builtinList[0].name);
        setError(null);
      } else {
        setError(
          err instanceof Error && err.message.includes("not installed")
            ? "Ollama မသွင်းရသေးပါ။ ollama.com မှ Download ဆွဲပြီး ထည့်သွင်းပါ။"
            : "Local AI Engine (Ollama) နှင့် ချိတ်ဆက်မရပါ။ Ollama app ကို ဖွင့်ထားပါ။"
        );
      }
    }
  };

  useEffect(() => {
    void loadModels();
  }, []);

  const hasSel = Boolean(selectedText?.trim());
  const targetInput = scopeSelection && hasSel ? selectedText!.trim() : currentMarkdown;

  const diffs = useMemo(() => {
    if (!suggestion) return [];
    const dmp = new DiffMatchPatch();
    const d = dmp.diff_main(targetInput, suggestion);
    dmp.diff_cleanupSemantic(d);
    return d;
  }, [targetInput, suggestion]);

  const handleRun = async () => {
    if (!selectedModel) {
      setError("Local AI model တစ်ခုကို အရင်ရွေးချယ် သို့မဟုတ် Download ဆွဲပါ။");
      return;
    }
    if (!targetInput.trim()) return;

    setLoading(true);
    setError(null);
    setSuggestion(null);
    try {
      const result = await runEditorialTask(
        selectedModel,
        task,
        targetInput,
        useContext ? bookContext : undefined,
        task === "qa" ? userQuestion : undefined
      );
      setSuggestion(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed");
    } finally {
      setLoading(false);
    }
  };

  const handlePull = async (tagToPull: string) => {
    const cleanTag = normalizeOllamaModelTag(tagToPull);
    if (!cleanTag || pulling) return;

    if (!isTauriRuntime()) {
      setError(formatOllamaError(new Error("Load failed")));
      return;
    }

    if (cleanTag !== tagToPull.trim()) {
      setDownloadTag(cleanTag);
    }

    const controller = new AbortController();
    pullAbortRef.current = controller;
    setPulling(true);
    setError(null);
    setPullProgress({ status: "Starting Ollama & preparing download…", percent: 0 });

    try {
      await ensureOllamaRunning();
      const installedTag = await pullOllamaModel(
        cleanTag,
        (p) => setPullProgress(p),
        controller.signal
      );
      await loadModels();
      setSelectedModel(installedTag || cleanTag);
      setPullProgress({ status: `Ready: ${installedTag || cleanTag}`, percent: 100 });
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(formatOllamaError(err));
      }
      setPullProgress(null);
    } finally {
      setPulling(false);
      pullAbortRef.current = null;
    }
  };

  const handleDeleteModel = async () => {
    if (!selectedModel || !isTauriRuntime()) return;
    try {
      await deleteOllamaModel(selectedModel);
      await loadModels();
    } catch (err) {
      setError(formatOllamaError(err));
    }
  };

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <Sparkles size={16} />
          <span>AI Editorial Workspace</span>
        </div>
        <div className="diff-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowDownloader((s) => !s)}
            title="Download / Manage Local AI Models"
          >
            <Download size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={loadModels}
            title="Refresh Ollama Models"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {showDownloader && !isTauriRuntime() && (
        <div className="model-manager">
          <div className="mm-title">✨ Built-in 100% Offline Browser AI Active</div>
          <p className="mm-item-note" style={{ margin: "4px 0 8px", lineHeight: 1.5 }}>
            Web App တွင် <strong>Built-in Offline Browser AI</strong> (WordNet + Ornagai + 68.5K Myanmar Spell + Chrome Prompt API) အသင့်ပါဝင်ပြီး ထပ်ဒေါင်းစရာမလိုဘဲ Offline သုံးနိုင်ပါသည်။
          </p>
          <p className="mm-item-note" style={{ margin: "0 0 10px", lineHeight: 1.5 }}>
            Browser (HTTPS) လုံခြုံရေးစနစ်ကြောင့် local Ollama server (<code>127.0.0.1:11434</code>) သို့ တိုက်ရိုက်ဒေါင်း၍မရပါ — ကြီးမားသော Ollama GGUF Model များ (Qwen3, Sailor2 Burmese, Gemma3) ဒေါင်းသုံးလိုပါက macOS Desktop App (<code>.dmg</code>) ကို အသုံးပြုပါ။
          </p>
          <a
            href={GITHUB_RELEASES_PAGE}
            target="_blank"
            rel="noreferrer"
            className="primary-btn"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
          >
            <Download size={13} /> Download macOS Desktop App (.dmg)
          </a>
        </div>
      )}

      {showDownloader && isTauriRuntime() && (
        <div className="model-manager">
          <div className="mm-title">Download Local AI Model (Ollama · Desktop)</div>
          <div className="mm-list">
            {CURATED_LOCAL_MODELS.map((m) => (
              <button
                key={m.tag}
                type="button"
                className={`mm-item ${downloadTag === m.tag ? "active" : ""}`}
                onClick={() => setDownloadTag(m.tag)}
              >
                <div className="mm-item-top">
                  <strong>{m.label}</strong>
                  <span>{m.sizeLabel}</span>
                </div>
                <div className="mm-item-note">{m.note}</div>
              </button>
            ))}
          </div>

          <div className="mm-input-row">
            <input
              type="text"
              value={downloadTag}
              onChange={(e) => setDownloadTag(e.target.value)}
              placeholder="e.g. qwen3:1.7b or sailor2:1b"
              disabled={pulling}
            />
            {pulling ? (
              <button
                type="button"
                className="reject-btn"
                onClick={() => pullAbortRef.current?.abort()}
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className="primary-btn"
                onClick={() => void handlePull(downloadTag)}
              >
                Download
              </button>
            )}
          </div>

          {pullProgress && (
            <div className="mm-progress">
              <div className="mm-progress-text">
                <span>{pullProgress.status}</span>
                {pullProgress.percent !== null && (
                  <span>{pullProgress.percent}%</span>
                )}
              </div>
              {pullProgress.percent !== null && (
                <div className="mm-bar">
                  <div
                    className="mm-bar-fill"
                    style={{ width: `${pullProgress.percent}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="ai-controls">
        <label className="field-label">
          {isTauriRuntime() ? "Local Model (Built-in / Ollama)" : "Offline AI Engine (Browser)"}
          <div className="mm-input-row">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              disabled={models.length === 0}
              style={{ flex: 1 }}
            >
              {models.length === 0 ? (
                <option value="">No models — click Download icon above</option>
              ) : (
                models.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name === BUILTIN_MODEL_ID
                      ? isTauriRuntime()
                        ? "Built-in AI: SmolLM2-360M (219 MB Offline)"
                        : "Built-in Offline Browser AI (WordNet + Ornagai + Spell)"
                      : m.name}
                  </option>
                ))
              )}
            </select>
            {selectedModel && selectedModel !== BUILTIN_MODEL_ID && (
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => void handleDeleteModel()}
                title="Delete selected model to free disk space"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </label>

        <label className="field-label">
          Editorial Task
          <select
            value={task}
            onChange={(e) => setTask(e.target.value as EditorialTask)}
          >
            {TASKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        {task === "qa" && (
          <label className="field-label">
            Question about Document
            <input
              className="text-input"
              type="text"
              value={userQuestion}
              onChange={(e) => setUserQuestion(e.target.value)}
              placeholder="Ask anything about this document…"
            />
          </label>
        )}

        {hasSel && (
          <label className="toggle-row">
            <span>Selected Text Only ({selectedText!.trim().length} chars)</span>
            <input
              type="checkbox"
              checked={scopeSelection}
              onChange={(e) => setScopeSelection(e.target.checked)}
            />
          </label>
        )}

        {bookContext?.trim() && (
          <label className="toggle-row">
            <span>Include Book Characters & Notes</span>
            <input
              type="checkbox"
              checked={useContext}
              onChange={(e) => setUseContext(e.target.checked)}
            />
          </label>
        )}

        <button
          type="button"
          className="primary-btn"
          onClick={handleRun}
          disabled={loading || models.length === 0}
        >
          {loading ? "Analyzing locally…" : "Run Local AI"}
        </button>
      </div>

      {error && (
        <div className="ai-error">
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      )}

      {suggestion !== null && (
        <div className="diff-card">
          <div className="diff-header">
            <span>Human-in-the-Loop Review</span>
            <div className="diff-actions">
              <button
                type="button"
                className="accept-btn"
                onClick={() => {
                  if (scopeSelection && hasSel && currentMarkdown.includes(selectedText!.trim())) {
                    onApplyMarkdown(currentMarkdown.replace(selectedText!.trim(), suggestion));
                  } else if (scopeSelection && hasSel) {
                    window.dispatchEvent(new CustomEvent("inkwell:insert-text", { detail: suggestion }));
                  } else {
                    onApplyMarkdown(suggestion);
                  }
                  setSuggestion(null);
                }}
                title="Accept AI changes"
              >
                <Check size={14} /> Accept
              </button>
              <button
                type="button"
                className="reject-btn"
                onClick={() => setSuggestion(null)}
                title="Reject AI changes"
              >
                <X size={14} /> Reject
              </button>
            </div>
          </div>

          <div className="diff-body">
            {task === "summarize" ||
            task === "outline" ||
            task === "title" ||
            task === "citation_help" ||
            task === "qa" ? (
              <pre className="summary-pre">{suggestion}</pre>
            ) : (
              diffs.map(([op, text], idx) => {
                if (op === 0) return <span key={idx}>{text}</span>;
                if (op === -1)
                  return (
                    <del key={idx} className="diff-del">
                      {text}
                    </del>
                  );
                return (
                  <ins key={idx} className="diff-ins">
                    {text}
                  </ins>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
