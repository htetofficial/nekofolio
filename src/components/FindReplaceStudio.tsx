import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  Search,
  Replace,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  X,
  List,
  Sparkles,
  CaseSensitive,
  WholeWord,
  Regex,
  Wand2,
  RotateCcw,
} from "lucide-react";
import { findHighlightKey } from "../editor-core/extensions";
import { emitCuteToast } from "./CuteFeedback";

export interface FindMatchItem {
  from: number;
  to: number;
  text: string;
  before: string;
  after: string;
  blockIndex: number;
}

interface FindReplaceStudioProps {
  editor: Editor;
  open: boolean;
  initialReplaceExpanded?: boolean;
  initialQuery?: string;
  onClose: () => void;
  onOpenFormatFindReplace?: () => void;
}

const RECENT_FIND_KEY = "nekofolio_recent_finds_v1";

function loadRecentFinds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_FIND_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecentFind(q: string): string[] {
  const clean = q.trim();
  if (!clean) return loadRecentFinds();
  const next = [clean, ...loadRecentFinds().filter((x) => x !== clean)].slice(0, 6);
  try {
    localStorage.setItem(RECENT_FIND_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

/**
 * Canonicalize Myanmar Unicode combining order variations (e.g. \u1037\u103A vs \u103A\u1037,
 * \u1036\u102F vs \u102F\u1036) while keeping 1:1 character length so ProseMirror offsets stay exact!
 */
function normalizeMyanmarSameLength(s: string): string {
  return s
    .replace(/\u103A\u1037/g, "\u1037\u103A")
    .replace(/\u102F\u1036/g, "\u1036\u102F")
    .replace(/\u102E\u1036/g, "\u1036\u102E")
    .replace(/\u103E\u103B/g, "\u103B\u103E")
    .replace(/\u103E\u103C/g, "\u103C\u103E");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyPreserveCase(matched: string, replacement: string): string {
  if (!matched || !replacement) return replacement;
  if (matched === matched.toUpperCase() && matched !== matched.toLowerCase()) {
    return replacement.toUpperCase();
  }
  if (matched === matched.toLowerCase()) {
    return replacement.toLowerCase();
  }
  if (
    matched[0] === matched[0].toUpperCase() &&
    matched.slice(1) === matched.slice(1).toLowerCase()
  ) {
    return replacement[0].toUpperCase() + replacement.slice(1).toLowerCase();
  }
  return replacement;
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[A-Za-z0-9_\u1000-\u109F\uAA60-\uAA7F]/.test(ch);
}

interface TextSegment {
  text: string;
  pmFrom: number;
  blockIndex: number;
}

function collectDocMatches(
  editor: Editor,
  query: string,
  opts: {
    caseSensitive: boolean;
    wholeWord: boolean;
    useRegex: boolean;
    myanmarSmart: boolean;
    selectionBounds: { from: number; to: number } | null;
  }
): { matches: FindMatchItem[]; regexError: string | null } {
  if (!query) return { matches: [], regexError: null };

  let regex: RegExp;
  try {
    const flags = opts.caseSensitive ? "g" : "gi";
    const sourceQuery = opts.myanmarSmart && !opts.useRegex ? normalizeMyanmarSameLength(query) : query;
    const pattern = opts.useRegex ? sourceQuery : escapeRegExp(sourceQuery);
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return {
      matches: [],
      regexError: err instanceof Error ? err.message : "Invalid regular expression",
    };
  }

  // Group contiguous text within each block so matches can span inline marks (e.g. partial bold!)
  const blocks: Array<{ text: string; map: number[]; blockIndex: number }> = [];
  let blockIdx = -1;

  editor.state.doc.descendants((node, pos) => {
    if (node.isBlock && node.isTextblock) {
      blockIdx += 1;
      const chars: string[] = [];
      const posMap: number[] = [];
      const blockSegments: TextSegment[] = [];
      node.descendants((child, childOffset) => {
        if (child.isText && child.text) {
          blockSegments.push({
            text: child.text,
            pmFrom: pos + 1 + childOffset,
            blockIndex: blockIdx,
          });
        }
      });
      for (const seg of blockSegments) {
        const segText = opts.myanmarSmart && !opts.useRegex ? normalizeMyanmarSameLength(seg.text) : seg.text;
        for (let i = 0; i < segText.length; i++) {
          chars.push(segText[i]);
          posMap.push(seg.pmFrom + i);
        }
      }
      if (chars.length > 0) {
        blocks.push({ text: chars.join(""), map: posMap, blockIndex: blockIdx });
      }
      return false;
    }
    return true;
  });

  const matches: FindMatchItem[] = [];
  const MAX_MATCHES = 1500;

  for (const blk of blocks) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(blk.text)) !== null) {
      const matchText = m[0];
      if (matchText.length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      const startIdx = m.index;
      const endIdx = startIdx + matchText.length;

      if (opts.wholeWord) {
        const prevCh = startIdx > 0 ? blk.text[startIdx - 1] : undefined;
        const nextCh = endIdx < blk.text.length ? blk.text[endIdx] : undefined;
        if (isWordChar(prevCh) || isWordChar(nextCh)) {
          continue;
        }
      }

      const pmFrom = blk.map[startIdx];
      const pmTo = blk.map[endIdx - 1] + 1;
      if (
        opts.selectionBounds &&
        (pmFrom < opts.selectionBounds.from || pmTo > opts.selectionBounds.to)
      ) {
        continue;
      }

      const beforeStart = Math.max(0, startIdx - 22);
      const afterEnd = Math.min(blk.text.length, endIdx + 28);
      matches.push({
        from: pmFrom,
        to: pmTo,
        text: matchText,
        before: (beforeStart > 0 ? "…" : "") + blk.text.slice(beforeStart, startIdx),
        after: blk.text.slice(endIdx, afterEnd) + (afterEnd < blk.text.length ? "…" : ""),
        blockIndex: blk.blockIndex,
      });
      if (matches.length >= MAX_MATCHES) break;
    }
    if (matches.length >= MAX_MATCHES) break;
  }

  return { matches, regexError: null };
}

const POWER_PRESETS: Array<{
  label: string;
  find: string;
  replace: string;
  useRegex: boolean;
}> = [
  { label: "Double Spaces", find: "  +", replace: " ", useRegex: true },
  { label: "Trailing Spaces", find: "[ \\t]+$", replace: "", useRegex: true },
  { label: "Burmese Spaces (။)", find: " +။", replace: "။", useRegex: true },
  { label: "Straight Quotes", find: '"([^"]+)"', replace: "“$1”", useRegex: true },
  { label: "Myanmar Digits", find: "[၀-၉]+", replace: "", useRegex: true },
];

export function FindReplaceStudio({
  editor,
  open,
  initialReplaceExpanded = false,
  initialQuery,
  onClose,
  onOpenFormatFindReplace,
}: FindReplaceStudioProps) {
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [replaceExpanded, setReplaceExpanded] = useState(initialReplaceExpanded);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [myanmarSmart, setMyanmarSmart] = useState(true);
  const [preserveCase, setPreserveCase] = useState(false);
  const [inSelectionOnly, setInSelectionOnly] = useState(false);
  const [selectionBounds, setSelectionBounds] = useState<{ from: number; to: number } | null>(null);
  const [showResultsList, setShowResultsList] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [docRev, setDocRev] = useState(0);
  const [recentFinds, setRecentFinds] = useState<string[]>(() => loadRecentFinds());

  const findInputRef = useRef<HTMLInputElement | null>(null);

  // Sync initialQuery & focus input whenever Find Studio opens
  useEffect(() => {
    if (!open) return;
    if (initialReplaceExpanded) setReplaceExpanded(true);
    if (initialQuery && initialQuery.trim().length > 0 && initialQuery.length <= 120 && !initialQuery.includes("\n")) {
      setFindQuery(initialQuery);
    }
    window.setTimeout(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    }, 30);
  }, [open, initialReplaceExpanded, initialQuery]);

  // Listen to document edits so match counts & highlights stay live
  useEffect(() => {
    if (!open) return;
    const bump = () => setDocRev((r) => r + 1);
    editor.on("update", bump);
    return () => {
      editor.off("update", bump);
    };
  }, [editor, open]);

  // Capture selection bounds when toggling "In Selection Only"
  const toggleInSelection = () => {
    if (inSelectionOnly) {
      setInSelectionOnly(false);
      setSelectionBounds(null);
      return;
    }
    const { from, to, empty } = editor.state.selection;
    if (empty || to - from < 2) {
      emitCuteToast("info", "Select a block of text first to search inside selection.");
      return;
    }
    setSelectionBounds({ from, to });
    setInSelectionOnly(true);
  };

  const { matches, regexError } = useMemo(() => {
    if (!open || !findQuery) return { matches: [] as FindMatchItem[], regexError: null };
    return collectDocMatches(editor, findQuery, {
      caseSensitive,
      wholeWord,
      useRegex,
      myanmarSmart,
      selectionBounds: inSelectionOnly ? selectionBounds : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editor, findQuery, caseSensitive, wholeWord, useRegex, myanmarSmart, inSelectionOnly, selectionBounds, docRev]);

  const safeActiveIndex = matches.length === 0 ? 0 : Math.min(activeIndex, matches.length - 1);

  // Push live ProseMirror inline highlight decorations whenever matches or activeIndex change
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const tr = editor.state.tr.setMeta(
      findHighlightKey,
      open && matches.length > 0 ? { matches, activeIndex: safeActiveIndex } : null
    );
    tr.setMeta("addToHistory", false);
    editor.view.dispatch(tr);
  }, [editor, open, matches, safeActiveIndex]);

  // Clear decorations cleanly on unmount
  useEffect(() => {
    return () => {
      if (!editor || editor.isDestroyed) return;
      try {
        const tr = editor.state.tr.setMeta(findHighlightKey, null);
        tr.setMeta("addToHistory", false);
        editor.view.dispatch(tr);
      } catch {
        // ignore
      }
    };
  }, [editor]);

  const scrollToMatch = useCallback(
    (index: number, focusEditor = false) => {
      const m = matches[index];
      if (!m) return;
      setActiveIndex(index);
      try {
        const chain = focusEditor ? editor.chain().focus() : editor.chain();
        chain.setTextSelection({ from: m.from, to: m.to }).scrollIntoView().run();
        // Smoothly center the active decorated match in the editor scroll viewport
        window.requestAnimationFrame(() => {
          const domNode = editor.view.dom.querySelector(".pm-find-match-active") as HTMLElement | null;
          domNode?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        });
      } catch {
        // ignore
      }
    },
    [editor, matches]
  );

  const handleStep = useCallback(
    (delta: 1 | -1) => {
      if (matches.length === 0) return;
      setRecentFinds(saveRecentFind(findQuery));
      const next = (safeActiveIndex + delta + matches.length) % matches.length;
      scrollToMatch(next, false);
    },
    [matches.length, safeActiveIndex, scrollToMatch, findQuery]
  );

  const computeReplacement = useCallback(
    (matchedText: string): string => {
      if (useRegex) {
        try {
          const re = new RegExp(findQuery, caseSensitive ? "" : "i");
          const out = matchedText.replace(re, replaceQuery);
          return preserveCase ? applyPreserveCase(matchedText, out) : out;
        } catch {
          return replaceQuery;
        }
      }
      return preserveCase ? applyPreserveCase(matchedText, replaceQuery) : replaceQuery;
    },
    [useRegex, findQuery, caseSensitive, replaceQuery, preserveCase]
  );

  const handleReplaceCurrent = useCallback(() => {
    const m = matches[safeActiveIndex];
    if (!m) return;
    setRecentFinds(saveRecentFind(findQuery));
    const rep = computeReplacement(m.text);
    const delta = rep.length - m.text.length;
    const tr = editor.state.tr.insertText(rep, m.from, m.to);
    editor.view.dispatch(tr);
    if (inSelectionOnly && delta !== 0) {
      setSelectionBounds((prev) => (prev ? { ...prev, to: Math.max(prev.from, prev.to + delta) } : prev));
    }
    setDocRev((r) => r + 1);
  }, [matches, safeActiveIndex, findQuery, computeReplacement, editor, inSelectionOnly]);

  const handleReplaceAll = useCallback(() => {
    if (matches.length === 0) return;
    setRecentFinds(saveRecentFind(findQuery));
    // Replace from end to start in ONE atomic ProseMirror transaction so formatting & ⌘Z Undo stay intact!
    const tr = editor.state.tr;
    let count = 0;
    let totalDelta = 0;
    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      const rep = computeReplacement(m.text);
      tr.insertText(rep, m.from, m.to);
      totalDelta += rep.length - m.text.length;
      count += 1;
    }
    editor.view.dispatch(tr);
    if (inSelectionOnly && totalDelta !== 0) {
      setSelectionBounds((prev) =>
        prev ? { ...prev, to: Math.max(prev.from, prev.to + totalDelta) } : prev
      );
    }
    setDocRev((r) => r + 1);
    emitCuteToast(
      "success",
      `Replaced ${count} occurrence${count === 1 ? "" : "s"} ✓`,
      "Press ⌘Z / Ctrl+Z anytime to undo cleanly."
    );
  }, [matches, findQuery, computeReplacement, editor, inSelectionOnly]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      handleStep(e.shiftKey ? -1 : 1);
    } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (e.altKey) handleReplaceAll();
      else handleReplaceCurrent();
    }
  };

  if (!open) return null;

  return (
    <section
      className="nf-find-studio"
      role="region"
      aria-label="Find and Replace Studio"
      onKeyDown={handleKeyDown}
    >
      {/* Top Row: Toggle Replace + Find Input + Match Counter + Nav + Close */}
      <div className="nf-fs-row">
        <button
          type="button"
          className={`nf-fs-icon-btn ${replaceExpanded ? "active" : ""}`}
          onClick={() => setReplaceExpanded((v) => !v)}
          title={replaceExpanded ? "Hide Replace" : "Show Replace (⌘H / Ctrl+H)"}
          aria-expanded={replaceExpanded}
          aria-label="Toggle Replace row"
        >
          {replaceExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>

        <div className="nf-fs-input-wrap">
          <Search size={13} className="nf-fs-lead-ico" aria-hidden="true" />
          <input
            ref={findInputRef}
            className="nf-fs-input"
            type="text"
            value={findQuery}
            onChange={(e) => {
              setFindQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Find text or regex… · ရှာဖွေရန်"
            aria-label="Find query"
          />
          {findQuery && (
            <button
              type="button"
              className="nf-fs-clear-btn"
              onClick={() => {
                setFindQuery("");
                findInputRef.current?.focus();
              }}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
          <span
            className={`nf-fs-count ${
              regexError ? "err" : findQuery && matches.length === 0 ? "zero" : ""
            }`}
            aria-live="polite"
          >
            {regexError
              ? "Regex Err"
              : !findQuery
              ? ""
              : matches.length === 0
              ? "0 / 0"
              : `${safeActiveIndex + 1} / ${matches.length}${matches.length >= 1500 ? "+" : ""}`}
          </span>
        </div>

        <div className="nf-fs-nav-group">
          <button
            type="button"
            className="nf-fs-icon-btn"
            disabled={matches.length === 0}
            onClick={() => handleStep(-1)}
            title="Previous Match (Shift+Enter)"
            aria-label="Previous match"
          >
            <ChevronUp size={15} />
          </button>
          <button
            type="button"
            className="nf-fs-icon-btn"
            disabled={matches.length === 0}
            onClick={() => handleStep(1)}
            title="Next Match (Enter)"
            aria-label="Next match"
          >
            <ChevronDown size={15} />
          </button>
          <button
            type="button"
            className={`nf-fs-icon-btn ${showResultsList ? "active" : ""}`}
            disabled={matches.length === 0}
            onClick={() => setShowResultsList((v) => !v)}
            title="Toggle Live Match List"
            aria-label="Toggle match list"
          >
            <List size={14} />
          </button>
          <button
            type="button"
            className="nf-fs-icon-btn nf-fs-close"
            onClick={onClose}
            title="Close Find & Replace (Esc)"
            aria-label="Close Find and Replace"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Mode Toggles & Quick Presets Row */}
      <div className="nf-fs-modes">
        <button
          type="button"
          className={`nf-fs-chip ${caseSensitive ? "active" : ""}`}
          onClick={() => setCaseSensitive((v) => !v)}
          aria-pressed={caseSensitive}
          title="Match Case (Aa)"
        >
          <CaseSensitive size={13} /> Aa
        </button>
        <button
          type="button"
          className={`nf-fs-chip ${wholeWord ? "active" : ""}`}
          onClick={() => setWholeWord((v) => !v)}
          aria-pressed={wholeWord}
          title="Match Whole Word (English & Myanmar)"
        >
          <WholeWord size={13} /> Word
        </button>
        <button
          type="button"
          className={`nf-fs-chip ${useRegex ? "active" : ""}`}
          onClick={() => setUseRegex((v) => !v)}
          aria-pressed={useRegex}
          title="Regular Expression Mode (.*)"
        >
          <Regex size={13} /> Regex
        </button>
        <button
          type="button"
          className={`nf-fs-chip ${myanmarSmart ? "active" : ""}`}
          onClick={() => setMyanmarSmart((v) => !v)}
          aria-pressed={myanmarSmart}
          title="Myanmar Smart Match: matches both Unicode combining orders (e.g. အောက်မြစ်/အသတ်)"
        >
          မြန် Smart
        </button>
        <button
          type="button"
          className={`nf-fs-chip ${inSelectionOnly ? "active" : ""}`}
          onClick={toggleInSelection}
          aria-pressed={inSelectionOnly}
          title="Search & Replace Inside Selected Text Only"
        >
          ✂ Selection
        </button>
        <button
          type="button"
          className={`nf-fs-chip ${showPresets ? "active" : ""}`}
          onClick={() => setShowPresets((v) => !v)}
          title="Quick Cleanup Presets & Recent Searches"
        >
          <Sparkles size={12} /> Presets
        </button>
        {onOpenFormatFindReplace && (
          <button
            type="button"
            className="nf-fs-chip"
            onClick={() => {
              onClose();
              onOpenFormatFindReplace();
            }}
            title="Find & Replace Formatting (Font, Color, Styles)"
          >
            <Wand2 size={12} /> Format…
          </button>
        )}
      </div>

      {/* Replace Row (Expandable) */}
      {replaceExpanded && (
        <div className="nf-fs-row nf-fs-replace-row">
          <div className="nf-fs-spacer" aria-hidden="true">
            <Replace size={13} />
          </div>
          <div className="nf-fs-input-wrap">
            <input
              className="nf-fs-input"
              type="text"
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              placeholder="Replace with… · အစားထိုးရန်"
              aria-label="Replace with"
            />
            <button
              type="button"
              className={`nf-fs-inline-flag ${preserveCase ? "active" : ""}`}
              onClick={() => setPreserveCase((v) => !v)}
              aria-pressed={preserveCase}
              title="Preserve Case (Apple → Orange, APPLE → ORANGE)"
            >
              AB→ab
            </button>
          </div>
          <div className="nf-fs-action-group">
            <button
              type="button"
              className="nf-fs-act-btn"
              disabled={matches.length === 0}
              onClick={handleReplaceCurrent}
              title="Replace Current Match (⌘Enter)"
            >
              Replace
            </button>
            <button
              type="button"
              className="nf-fs-act-btn primary"
              disabled={matches.length === 0}
              onClick={handleReplaceAll}
              title="Replace All Matches in One Undoable Step (⌥⌘Enter)"
            >
              All ({matches.length})
            </button>
            <button
              type="button"
              className="nf-fs-icon-btn"
              onClick={() => editor.chain().focus().undo().run()}
              title="Undo Last Replace (⌘Z)"
              aria-label="Undo replace"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Regex Error Banner */}
      {regexError && (
        <div className="nf-fs-err-line" role="alert">
          ⚠ {regexError}
        </div>
      )}

      {/* Quick Presets & Recent Searches */}
      {showPresets && (
        <div className="nf-fs-presets">
          <div className="nf-fs-presets-lbl">Quick Cleanup Presets · အမြန်သန့်ရှင်းရန်</div>
          <div className="nf-fs-presets-row">
            {POWER_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="nf-fs-preset-pill"
                onClick={() => {
                  setFindQuery(p.find);
                  setReplaceQuery(p.replace);
                  setUseRegex(p.useRegex);
                  setReplaceExpanded(true);
                  setActiveIndex(0);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          {recentFinds.length > 0 && (
            <>
              <div className="nf-fs-presets-lbl">Recent Searches</div>
              <div className="nf-fs-presets-row">
                {recentFinds.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="nf-fs-preset-pill recent"
                    onClick={() => {
                      setFindQuery(item);
                      setActiveIndex(0);
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Collapsible Live Context Match List */}
      {showResultsList && matches.length > 0 && (
        <div className="nf-fs-results" role="listbox" aria-label="Search Matches">
          {matches.slice(0, 80).map((m, idx) => (
            <button
              key={`${m.from}-${m.to}-${idx}`}
              type="button"
              role="option"
              aria-selected={idx === safeActiveIndex}
              className={`nf-fs-res-item ${idx === safeActiveIndex ? "active" : ""}`}
              onClick={() => scrollToMatch(idx, true)}
            >
              <span className="nf-fs-res-num">#{idx + 1}</span>
              <span className="nf-fs-res-snip">
                <span className="nf-fs-res-ctx">{m.before}</span>
                <mark className="nf-fs-res-hit">{m.text}</mark>
                <span className="nf-fs-res-ctx">{m.after}</span>
              </span>
            </button>
          ))}
          {matches.length > 80 && (
            <div className="nf-fs-res-more">
              Showing first 80 of {matches.length} matches — use ↑ / ↓ to step through all.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
