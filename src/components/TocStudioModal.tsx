import { memo, useMemo, useState } from "react";
import { ListTree, X, Sparkles, RefreshCw, ArrowUpRight, Check } from "lucide-react";

export type TocStyleId = "classic-dotted" | "modern-clean" | "academic-numbered" | "blossom-ribbon";

export interface TocHeadingEntry {
  level: number;
  text: string;
  pos: number;
  pageNumber: number;
}

interface TocStudioModalProps {
  headings: TocHeadingEntry[];
  hasExistingToc: boolean;
  onInsertOrUpdateToc: (html: string, replaceExisting: boolean) => void;
  onJumpToPos: (pos: number) => void;
  onClose: () => void;
}

const TITLE_PRESETS = [
  "Table of Contents",
  "မာတိကာ (Table of Contents)",
  "မာတိကာ",
  "Contents",
];

function computeOutlineNumbers(entries: TocHeadingEntry[]): string[] {
  const counters = [0, 0, 0, 0, 0, 0];
  return entries.map((e) => {
    const idx = Math.max(0, Math.min(5, e.level - 1));
    counters[idx] += 1;
    for (let j = idx + 1; j < counters.length; j++) counters[j] = 0;
    return counters
      .slice(0, idx + 1)
      .map((n) => (n === 0 ? 1 : n))
      .join(".");
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildTocHtml(
  entries: TocHeadingEntry[],
  opts: {
    title: string;
    style: TocStyleId;
    maxDepth: number;
    showPageNumbers: boolean;
    showNumbers: boolean;
  }
): string {
  const filtered = entries.filter((e) => e.level >= 1 && e.level <= opts.maxDepth);
  const nums = computeOutlineNumbers(filtered);
  const titleEsc = escapeHtml(opts.title || "Table of Contents");

  if (filtered.length === 0) {
    return `<blockquote data-toc-block="true" data-toc-style="${opts.style}"><p><strong>${titleEsc}</strong></p><p><em>Add Heading 1–${opts.maxDepth} styles to your document, then click Update Table of Contents.</em></p></blockquote>`;
  }

  const rows = filtered
    .map((h, i) => {
      const indentSpaces = "\u00A0\u00A0\u00A0\u00A0".repeat(Math.max(0, h.level - 1));
      const numPrefix = opts.showNumbers ? `${nums[i]} ` : "";
      const ornament =
        opts.style === "blossom-ribbon"
          ? h.level === 1
            ? "🌸 "
            : h.level === 2
            ? "✦ "
            : "· "
          : opts.style === "modern-clean"
          ? h.level === 1
            ? "▸ "
            : "• "
          : "";
      const leader =
        opts.style === "classic-dotted" && opts.showPageNumbers
          ? " ············ "
          : opts.showPageNumbers
          ? " — "
          : "";
      const pageStr = opts.showPageNumbers ? `p. ${h.pageNumber}` : "";
      const labelHtml =
        h.level === 1
          ? `<strong>${ornament}${numPrefix}${escapeHtml(h.text)}</strong>`
          : `${ornament}${numPrefix}${escapeHtml(h.text)}`;
      return `<p data-toc-jump="${h.pos}">${indentSpaces}${labelHtml}${leader}${pageStr ? `<em>${pageStr}</em>` : ""}</p>`;
    })
    .join("");

  const headerOrnament = opts.style === "blossom-ribbon" ? "🎀 " : "";
  return `<blockquote data-toc-block="true" data-toc-style="${opts.style}"><p><strong>${headerOrnament}${titleEsc}</strong></p>${rows}</blockquote><p></p>`;
}

export const TocStudioModal = memo(function TocStudioModal({
  headings,
  hasExistingToc,
  onInsertOrUpdateToc,
  onJumpToPos,
  onClose,
}: TocStudioModalProps) {
  const [title, setTitle] = useState("မာတိကာ (Table of Contents)");
  const [style, setStyle] = useState<TocStyleId>("classic-dotted");
  const [maxDepth, setMaxDepth] = useState<number>(3);
  const [showPageNumbers, setShowPageNumbers] = useState<boolean>(true);
  const [showNumbers, setShowNumbers] = useState<boolean>(true);

  const visibleHeadings = useMemo(
    () => headings.filter((h) => h.level >= 1 && h.level <= maxDepth),
    [headings, maxDepth]
  );
  const outlineNums = useMemo(
    () => computeOutlineNumbers(visibleHeadings),
    [visibleHeadings]
  );

  const handleSubmit = (replaceExisting: boolean) => {
    const html = buildTocHtml(headings, {
      title,
      style,
      maxDepth,
      showPageNumbers,
      showNumbers,
    });
    onInsertOrUpdateToc(html, replaceExisting);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card toc-studio-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Table of Contents Studio"
      >
        <div className="modal-header">
          <div className="sym-studio-title">
            <ListTree size={16} />
            <h3>Table of Contents Studio · မာတိကာ</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="toc-studio-grid">
          <div className="toc-controls-col">
            <label className="field-label">
              TOC Title
              <input
                className="text-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Table of Contents"
              />
            </label>
            <div className="style-cat-pills">
              {TITLE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`style-cat-pill ${title === preset ? "active" : ""}`}
                  onClick={() => setTitle(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="fi-sec-title" style={{ marginTop: 4 }}>
              Design Style (4 Templates)
            </div>
            <div className="toc-style-cards">
              {(
                [
                  ["classic-dotted", "Classic Book", "Dotted leaders & page #"],
                  ["modern-clean", "Modern Clean", "Minimal editorial hierarchy"],
                  ["academic-numbered", "Academic Thesis", "Structured 1.1.1 outline"],
                  ["blossom-ribbon", "Blossom Ribbon 🌸", "Soft feminine pastel card"],
                ] as [TocStyleId, string, string][]
              ).map(([id, name, desc]) => (
                <button
                  key={id}
                  type="button"
                  className={`toc-style-card ${style === id ? "active" : ""}`}
                  onClick={() => {
                    setStyle(id);
                    if (id === "academic-numbered") setShowNumbers(true);
                  }}
                >
                  <div className="toc-sc-top">
                    <strong>{name}</strong>
                    {style === id && <Check size={12} />}
                  </div>
                  <small>{desc}</small>
                </button>
              ))}
            </div>

            <div className="settings-row">
              <label className="field-label" style={{ flex: 1 }}>
                Heading Depth
                <select
                  value={maxDepth}
                  onChange={(e) => setMaxDepth(Number(e.target.value))}
                >
                  <option value={1}>H1 Only (Chapters)</option>
                  <option value={2}>H1 – H2</option>
                  <option value={3}>H1 – H3 (Standard)</option>
                  <option value={4}>H1 – H4</option>
                  <option value={6}>All Headings (H1–H6)</option>
                </select>
              </label>
            </div>

            <div className="rc-toggle-grid">
              <label className="rc-toggle-pill">
                <input
                  type="checkbox"
                  checked={showPageNumbers}
                  onChange={(e) => setShowPageNumbers(e.target.checked)}
                />
                <span>Live Page #</span>
              </label>
              <label className="rc-toggle-pill">
                <input
                  type="checkbox"
                  checked={showNumbers}
                  onChange={(e) => setShowNumbers(e.target.checked)}
                />
                <span>1.1 Outline #</span>
              </label>
            </div>
          </div>

          <div className="toc-preview-col">
            <div className="toc-preview-head">
              <span>
                <Sparkles size={12} /> Live Document Outline ({visibleHeadings.length} headings)
              </span>
              <small>Click any row to jump</small>
            </div>
            <div className={`toc-preview-sheet style-${style}`}>
              <div className="toc-pv-title">
                {style === "blossom-ribbon" ? "🎀 " : ""}
                {title || "Table of Contents"}
              </div>
              {visibleHeadings.length === 0 ? (
                <p className="empty-hint" style={{ margin: "12px 0" }}>
                  No Heading 1–{maxDepth} headings detected yet. Apply Heading 1, Heading 2, or Chapter Title styles to build an automatic Table of Contents!
                </p>
              ) : (
                <div className="toc-pv-list">
                  {visibleHeadings.map((h, i) => (
                    <button
                      key={`${h.pos}-${i}`}
                      type="button"
                      className={`toc-pv-row lvl-${Math.min(4, h.level)}`}
                      onClick={() => {
                        onJumpToPos(h.pos);
                        onClose();
                      }}
                      title={`Jump to "${h.text}" (Page ${h.pageNumber})`}
                    >
                      <span className="toc-pv-text">
                        {style === "blossom-ribbon"
                          ? h.level === 1
                            ? "🌸 "
                            : "✦ "
                          : ""}
                        {showNumbers ? `${outlineNums[i]} ` : ""}
                        {h.text}
                      </span>
                      {style === "classic-dotted" && <span className="toc-pv-dots" />}
                      {showPageNumbers && (
                        <span className="toc-pv-page">{h.pageNumber}</span>
                      )}
                      <ArrowUpRight size={11} className="toc-pv-jump-ic" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="toc-studio-footer">
          {hasExistingToc && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => handleSubmit(true)}
            >
              <RefreshCw size={13} /> Update Existing TOC
            </button>
          )}
          <button
            type="button"
            className="primary-btn"
            onClick={() => handleSubmit(false)}
          >
            <ListTree size={13} /> Insert Table of Contents
          </button>
        </div>
      </div>
    </div>
  );
});
