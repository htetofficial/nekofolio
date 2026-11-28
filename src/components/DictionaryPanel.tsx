import { useEffect, useState } from "react";
import { BookA, Clock, Info, Search, X } from "lucide-react";
import { getDictionaryStatus, lookupDictionary } from "../services/bridge";
import { getMyanmarPosTag } from "../services/myanmarNlp";
import type { DictEntryResult, DictPackInfo } from "../types/studio";
import { DictionaryCardItem } from "./DictionaryCardView";
import { CuteEmptyState, CuteLoader } from "./CuteFeedback";

interface DictionaryPanelProps {
  selectedText?: string;
  onInsertText: (snippet: string) => void;
  onClose?: () => void;
}

const PACK_PILLS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ornagai", label: "EN↔MY" },
  { id: "oewn", label: "WordNet" },
  { id: "volubilis", label: "TH↔EN" },
  { id: "cedict", label: "ZH↔EN" },
  { id: "edict2", label: "JA↔EN" },
];

export function DictionaryPanel({
  selectedText,
  onInsertText,
  onClose,
}: DictionaryPanelProps) {
  const [packs, setPacks] = useState<DictPackInfo[]>([]);
  const [packFilter, setPackFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DictEntryResult[]>([]);
  const [myanmarPos, setMyanmarPos] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [showLicenses, setShowLicenses] = useState(false);
  const [recentWords, setRecentWords] = useState<string[]>([
    "democracy",
    "resilient",
    "serendipity",
  ]);

  useEffect(() => {
    void getDictionaryStatus().then(setPacks);
  }, []);

  const runSearch = async (term: string, targetPack = packFilter) => {
    const clean = term.trim();
    if (!clean) {
      setResults([]);
      setMyanmarPos(null);
      return;
    }
    setSearching(true);
    setMyanmarPos(getMyanmarPosTag(clean) ?? null);
    setRecentWords((prev) =>
      [clean, ...prev.filter((w) => w.toLowerCase() !== clean.toLowerCase())].slice(0, 6)
    );
    try {
      const hits = await lookupDictionary(clean, targetPack, 30);
      setResults(hits);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const sel = selectedText?.trim().split(/\s+/)[0] ?? "";
    if (sel && sel.length >= 2 && sel.length <= 40 && !query) {
      setQuery(sel);
      void runSearch(sel);
    }
  }, [selectedText]);

  const totalEntries = packs.reduce((sum, p) => sum + (p.count || 0), 0);

  return (
    <aside className="ai-panel dict-panel">
      <div className="ai-header">
        <div className="ai-title">
          <BookA size={16} />
          <span>Offline Dictionary</span>
        </div>
        <div className="diff-actions">
          <button
            type="button"
            className={`icon-btn ${showLicenses ? "active-icon" : ""}`}
            onClick={() => setShowLicenses((v) => !v)}
            title="Bundled Dictionary Packs & Open Licenses"
          >
            <Info size={14} />
          </button>
          {onClose && (
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              title="Close Right Sidebar"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="panel-note dict-summary-banner">
        <strong>{packs.length} Offline Packs</strong> ·{" "}
        {totalEntries.toLocaleString()} entries · En↔My, WordNet, Th, Zh, Ja
      </div>

      {showLicenses && (
        <div className="dict-license-box">
          {packs.length === 0 ? (
            <div className="empty-hint">
              Dictionary databases load inside macOS Desktop runtime.
            </div>
          ) : (
            packs.map((p) => (
              <div key={p.id} className="dict-pack-row">
                <div>
                  <strong>{p.title}</strong>
                  <span>{p.count.toLocaleString()} entries</span>
                </div>
                <small>{p.license}</small>
              </div>
            ))
          )}
        </div>
      )}

      <div className="ai-controls dict-controls-v2">
        <div className="mm-input-row dict-search-box">
          <Search size={14} className="dict-search-icon" />
          <input
            className="text-input dict-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search English, မြန်မာ, ไทย, 中文, 日本語…"
            onKeyDown={(e) => {
              if (e.key === "Enter") void runSearch(query);
            }}
          />
          {query && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setQuery("");
                setResults([]);
                setMyanmarPos(null);
              }}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
          <button
            type="button"
            className="primary-btn"
            onClick={() => void runSearch(query)}
            disabled={searching}
          >
            Find
          </button>
        </div>

        <div className="dict-pack-pills">
          {PACK_PILLS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`dict-filter-pill ${packFilter === p.id ? "active" : ""}`}
              onClick={() => {
                setPackFilter(p.id);
                if (query.trim()) void runSearch(query, p.id);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {recentWords.length > 0 && !query && (
          <div className="dict-recent-row">
            <Clock size={11} />
            {recentWords.map((w) => (
              <button
                key={w}
                type="button"
                className="dict-recent-chip"
                onClick={() => {
                  setQuery(w);
                  void runSearch(w);
                }}
              >
                {w}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="dict-results-scroll">
        {myanmarPos && (
          <div className="dict-v2-card pos-noun">
            <div className="dict-v2-head">
              <div className="dict-v2-word-group">
                <h4 className="dict-v2-headword">{query.trim()}</h4>
                <div className="dict-v2-badges">
                  <span className="dict-pos-pill pos-noun">{myanmarPos}</span>
                  <span className="dict-pack-pill pack-ornagai">
                    MYANMAR 65K LEXICON
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {searching ? (
          <CuteLoader compact message="Searching offline dictionaries… 📖" />
        ) : results.length === 0 && query.trim() ? (
          <CuteEmptyState
            mascot="bunny"
            title={`No match for “${query.trim()}”`}
            subtitle="Try searching the root word or switching the language filter above."
            actionLabel="Search All Languages"
            onAction={() => {
              setPackFilter("all");
              void runSearch(query, "all");
            }}
          />
        ) : results.length === 0 ? (
          <CuteEmptyState
            mascot="owl"
            title="Offline Bilingual Dictionary ✨"
            subtitle="Type any English, Myanmar, Thai, Chinese, or Japanese word — or select a word in your document and click Define."
          />
        ) : (
          results.map((item, i) => (
            <DictionaryCardItem
              key={`${item.packId}-${item.headword}-${i}`}
              entry={item}
              onSelectWord={(w) => {
                setQuery(w);
                void runSearch(w);
              }}
              onInsertText={onInsertText}
            />
          ))
        )}
      </div>
    </aside>
  );
}
