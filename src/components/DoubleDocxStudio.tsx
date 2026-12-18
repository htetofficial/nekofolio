import { useEffect, useMemo, useRef, useState } from "react";
import DiffMatchPatch from "diff-match-patch";
import {
  ArrowLeftRight,
  Columns2,
  Download,
  FilePlus2,
  FolderOpen,
  GitCompare,
  Link2,
  Unlink2,
  ArrowRight,
  ArrowLeft,
  Eye,
  Edit3,
  Code2,
  Bold,
  Italic,
  Underline,
  List,
} from "lucide-react";
import type { ManuscriptDoc, PageLayoutConfig, StudioSettings } from "../types/studio";
import { resolveDocHtml, resolveDocMarkdown } from "../editor-core/documentModel";
import { exportWysiwygDocx, pickAndImportDocument } from "../services/bridge";
import { htmlToMarkdown, markdownToHtml } from "../services/markdown";
import { sanitizeDocumentHtml } from "../services/securityGuard";
import { emitCuteToast } from "./CuteFeedback";

interface DoubleDocxStudioProps {
  docs: ManuscriptDoc[];
  activeDocId: string;
  layout: PageLayoutConfig;
  settings: StudioSettings;
  authorName: string;
  onUpdateDoc: (docId: string, patch: Partial<ManuscriptDoc>) => void;
  onCreateBlankDocx: (title?: string) => string;
  onImportDocAsNew: (imported: {
    title: string;
    markdown: string;
    richHtml?: string;
    docxBase64?: string;
  }) => string;
  onExitDoubleDocx: () => void;
}

/**
 * Rich HTML contentEditable pane that preserves inline fonts, colors, tables, alignment,
 * tracked changes, and embedded images WITHOUT round-tripping destructively through Markdown.
 */
function RichDocxEditablePane({
  docId,
  initialHtml,
  fontStyle,
  onRichChange,
}: {
  docId: string;
  initialHtml: string;
  fontStyle: React.CSSProperties;
  onRichChange: (html: string, md: string, words: number) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastDocIdRef = useRef<string>("");
  const lastExternalHtmlRef = useRef<string>("");
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Only reset innerHTML when switching documents or external content changed while not focused
    const switchedDoc = lastDocIdRef.current !== docId;
    const isFocused = document.activeElement === el;
    if (switchedDoc || (!isFocused && lastExternalHtmlRef.current !== initialHtml)) {
      const safeHtml = sanitizeDocumentHtml(initialHtml || "<p></p>");
      el.innerHTML = safeHtml;
      lastDocIdRef.current = docId;
      lastExternalHtmlRef.current = safeHtml;
    }
  }, [docId, initialHtml]);

  const flushSync = () => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const el = ref.current;
    if (!el) return;
    const html = sanitizeDocumentHtml(el.innerHTML);
    lastExternalHtmlRef.current = html;
    const plain = (el.innerText || "").trim();
    const wc = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    onRichChange(html, htmlToMarkdown(html), wc);
  };

  const scheduleSync = () => {
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(flushSync, 220);
  };

  const execFmt = (cmd: string, val?: string) => {
    ref.current?.focus();
    try {
      document.execCommand(cmd, false, val);
    } catch {
      // ignore unsupported command
    }
    flushSync();
  };

  return (
    <div className="nf-dd-rich-wrap">
      <div className="nf-dd-mini-fmt" role="toolbar" aria-label="Quick Rich Formatting">
        <button type="button" title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => execFmt("bold")}>
          <Bold size={12} />
        </button>
        <button type="button" title="Italic" onMouseDown={(e) => e.preventDefault()} onClick={() => execFmt("italic")}>
          <Italic size={12} />
        </button>
        <button type="button" title="Underline" onMouseDown={(e) => e.preventDefault()} onClick={() => execFmt("underline")}>
          <Underline size={12} />
        </button>
        <button type="button" title="Heading 2" onMouseDown={(e) => e.preventDefault()} onClick={() => execFmt("formatBlock", "h2")}>
          H2
        </button>
        <button type="button" title="Bullet List" onMouseDown={(e) => e.preventDefault()} onClick={() => execFmt("insertUnorderedList")}>
          <List size={12} />
        </button>
        <span className="nf-dd-fmt-badge">Rich Formatting Preserved ✓</span>
      </div>
      <div
        ref={ref}
        className="nf-dd-paper-preview tiptap-prose nf-dd-rich-editable"
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        style={fontStyle}
        onInput={scheduleSync}
        onBlur={flushSync}
        onPaste={(e) => {
          const htmlClip = e.clipboardData?.getData("text/html");
          if (htmlClip) {
            e.preventDefault();
            const clean = sanitizeDocumentHtml(htmlClip);
            try {
              document.execCommand("insertHTML", false, clean);
            } catch {
              // ignore
            }
            scheduleSync();
          }
        }}
      />
    </div>
  );
}

export function DoubleDocxStudio({
  docs,
  activeDocId,
  layout,
  settings,
  authorName,
  onUpdateDoc,
  onCreateBlankDocx,
  onImportDocAsNew,
  onExitDoubleDocx,
}: DoubleDocxStudioProps) {
  const liveDocs = useMemo(
    () => docs.filter((d) => !d.trashed).sort((a, b) => a.order - b.order),
    [docs]
  );

  const [leftId, setLeftId] = useState<string>(activeDocId || liveDocs[0]?.id || "");
  const [rightId, setRightId] = useState<string>(
    () => liveDocs.find((d) => d.id !== activeDocId)?.id || activeDocId || liveDocs[0]?.id || ""
  );
  const [syncScroll, setSyncScroll] = useState(true);
  const [showDiffOverlay, setShowDiffOverlay] = useState(false);
  const [paneView, setPaneView] = useState<"rich" | "markdown" | "preview">("rich");
  const [exporting, setExporting] = useState<"left" | "right" | "both" | null>(null);

  const leftScrollRef = useRef<HTMLDivElement | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingRef = useRef(false);

  const leftDoc = liveDocs.find((d) => d.id === leftId) || liveDocs[0];
  const rightDoc = liveDocs.find((d) => d.id === rightId) || liveDocs[1] || liveDocs[0];

  const leftMdScrollRef = useRef<HTMLTextAreaElement | null>(null);
  const rightMdScrollRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (leftDoc && leftDoc.id !== leftId) setLeftId(leftDoc.id);
    if (rightDoc && rightDoc.id !== rightId) setRightId(rightDoc.id);
  }, [leftDoc, leftId, rightDoc, rightId]);

  const leftMd = leftDoc ? resolveDocMarkdown(leftDoc) : "";
  const rightMd = rightDoc ? resolveDocMarkdown(rightDoc) : "";
  const leftHtml = leftDoc ? resolveDocHtml(leftDoc) : "";
  const rightHtml = rightDoc ? resolveDocHtml(rightDoc) : "";

  const diffs = useMemo(() => {
    if (!showDiffOverlay) return [];
    const dmp = new DiffMatchPatch();
    const d = dmp.diff_main(leftMd, rightMd);
    dmp.diff_cleanupSemantic(d);
    return d;
  }, [showDiffOverlay, leftMd, rightMd]);

  const handleSyncScroll = (source: "left" | "right", useTextareas = false) => {
    if (!syncScroll || syncingRef.current) return;
    const fromEl: HTMLElement | null = useTextareas
      ? source === "left"
        ? leftMdScrollRef.current
        : rightMdScrollRef.current
      : source === "left"
      ? leftScrollRef.current
      : rightScrollRef.current;
    const toEl: HTMLElement | null = useTextareas
      ? source === "left"
        ? rightMdScrollRef.current
        : leftMdScrollRef.current
      : source === "left"
      ? rightScrollRef.current
      : leftScrollRef.current;
    if (!fromEl || !toEl) return;
    syncingRef.current = true;
    const maxFrom = Math.max(1, fromEl.scrollHeight - fromEl.clientHeight);
    const ratio = fromEl.scrollTop / maxFrom;
    toEl.scrollTop = ratio * Math.max(0, toEl.scrollHeight - toEl.clientHeight);
    window.requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  const handleOpenExternalDocxInto = async (side: "left" | "right") => {
    try {
      const imported = await pickAndImportDocument();
      if (!imported) return;
      const newId = onImportDocAsNew({
        title: imported.title,
        markdown: imported.markdown,
        richHtml: imported.richHtml,
        docxBase64: imported.docxBase64,
      });
      if (side === "left") setLeftId(newId);
      else setRightId(newId);
      emitCuteToast("success", `Opened "${imported.title}" in ${side === "left" ? "Left" : "Right"} DOCX pane ✓`);
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Could not open file");
    }
  };

  const exportSingleDoc = async (doc: ManuscriptDoc): Promise<boolean> => {
    const cleanBase = (doc.title || "Untitled").replace(/\.docx$/i, "").replace(/\s+/g, "-");
    const saved = await exportWysiwygDocx(resolveDocHtml(doc), cleanBase, {
      title: doc.title || "Untitled",
      author: authorName || "Author",
      layout,
      fontFamily: settings.fontFamily || "Calibri",
      myanmarFontFamily: settings.myanmarFontFamily || "Pyidaungsu",
    });
    return Boolean(saved);
  };

  const handleExportOne = async (doc: ManuscriptDoc, side: "left" | "right") => {
    setExporting(side);
    try {
      const ok = await exportSingleDoc(doc);
      if (ok) emitCuteToast("success", `Exported "${(doc.title || "Untitled").replace(/\.docx$/i, "")}.docx" ✓`);
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  };

  const handleExportBoth = async () => {
    if (!leftDoc || !rightDoc) return;
    setExporting("both");
    try {
      const okLeft = await exportSingleDoc(leftDoc);
      let okRight = false;
      if (rightDoc.id !== leftDoc.id) {
        okRight = await exportSingleDoc(rightDoc);
      }
      if (okLeft || okRight) {
        emitCuteToast("success", "Exported DOCX document(s) ✓");
      }
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  };

  const wordCount = (txt: string) => txt.trim().split(/\s+/).filter(Boolean).length;
  const sharedFontStyle: React.CSSProperties = {
    fontFamily: `"${settings.fontFamily}", "${settings.myanmarFontFamily || "Pyidaungsu"}", "Pyidaungsu", serif`,
    fontSize: `${settings.fontSize}px`,
    lineHeight: settings.lineHeight,
  };

  return (
    <section className="nf-double-docx" aria-label="Double DOCX Side-by-Side Studio">
      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <Columns2 size={15} />
          <strong>
            {settings.uiLanguage === "my" || settings.uiLanguage === "bilingual"
              ? "Double DOCX Studio · စာရွက် ၂ ခုယှဉ်တွဲရေး/နှိုင်းယှဉ်ရန်"
              : "Double DOCX Studio · Side-by-Side Edit & Diff"}
          </strong>
        </div>

        <div className="nf-dd-controls">
          <div className="nf-dd-seg" role="group" aria-label="Pane Mode">
            <button
              type="button"
              className={paneView === "rich" && !showDiffOverlay ? "active" : ""}
              onClick={() => {
                setShowDiffOverlay(false);
                setPaneView("rich");
              }}
              title="Edit Both DOCX with Rich Formatting Preserved"
            >
              <Edit3 size={12} /> Rich Edit
            </button>
            <button
              type="button"
              className={paneView === "markdown" && !showDiffOverlay ? "active" : ""}
              onClick={() => {
                setShowDiffOverlay(false);
                setPaneView("markdown");
              }}
              title="Edit Raw Markdown Source"
            >
              <Code2 size={12} /> MD Source
            </button>
            <button
              type="button"
              className={paneView === "preview" && !showDiffOverlay ? "active" : ""}
              onClick={() => {
                setShowDiffOverlay(false);
                setPaneView("preview");
              }}
            >
              <Eye size={12} /> Preview
            </button>
            <button
              type="button"
              className={showDiffOverlay ? "active" : ""}
              onClick={() => setShowDiffOverlay((v) => !v)}
            >
              <GitCompare size={12} /> Live Diff
            </button>
          </div>

          <button
            type="button"
            className={`nf-dd-btn ${syncScroll ? "active" : ""}`}
            onClick={() => setSyncScroll((v) => !v)}
            title="Synchronize scrolling between Left and Right DOCX"
          >
            {syncScroll ? <Link2 size={12} /> : <Unlink2 size={12} />} Sync Scroll
          </button>

          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              setLeftId(rightId);
              setRightId(leftId);
            }}
            title="Swap Left and Right documents"
          >
            <ArrowLeftRight size={12} /> Swap
          </button>

          <button
            type="button"
            className="nf-dd-btn primary"
            disabled={exporting !== null}
            onClick={() => void handleExportBoth()}
            title="Download Both Left & Right DOCX Files"
          >
            <Download size={12} /> {exporting === "both" ? "Exporting…" : "Export Both .docx"}
          </button>

          <button type="button" className="nf-dd-btn" onClick={onExitDoubleDocx}>
            Single View
          </button>
        </div>
      </header>

      {showDiffOverlay ? (
        <div className="nf-dd-diff-stage">
          <div className="nf-dd-diff-legend">
            <span>
              Comparing <strong>{leftDoc?.title}</strong> → <strong>{rightDoc?.title}</strong>
            </span>
            <div style={{ display: "inline-flex", gap: 8 }}>
              <span className="nf-rp-pill ins">Added in Right</span>
              <span className="nf-rp-pill del">Removed from Left</span>
            </div>
          </div>
          <div className="nf-dd-diff-paper">
            {diffs.map(([op, txt], i) => {
              if (op === 0) return <span key={i}>{txt}</span>;
              if (op === -1) return <del key={i} className="nf-track-del">{txt}</del>;
              return <ins key={i} className="nf-track-ins">{txt}</ins>;
            })}
          </div>
        </div>
      ) : (
        <div className="nf-dd-split-grid">
          {/* LEFT DOCX PANE */}
          <div className="nf-dd-pane">
            <div className="nf-dd-pane-bar">
              <span className="nf-dd-badge left">DOCX 1</span>
              <select value={leftDoc?.id || ""} onChange={(e) => setLeftId(e.target.value)}>
                {liveDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (.{(d.fileFormat || "docx").toUpperCase()})
                  </option>
                ))}
              </select>
              <span className="nf-dd-wc">{wordCount(leftMd)}w</span>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Open local .docx into Left Pane"
                onClick={() => void handleOpenExternalDocxInto("left")}
              >
                <FolderOpen size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Copy Left formatted content to Right document (Preserves Rich Formatting)"
                onClick={() => {
                  if (!leftDoc || !rightDoc || leftDoc.id === rightDoc.id) return;
                  const combinedHtml = `${rightHtml || markdownToHtml(rightMd)}\n${leftHtml || markdownToHtml(leftMd)}`;
                  onUpdateDoc(rightDoc.id, {
                    richHtml: combinedHtml,
                    markdown: `${rightMd}\n\n${leftMd}`.trim(),
                    pmJson: undefined,
                    markdownDirty: false,
                  });
                  emitCuteToast("success", `Copied formatted "${leftDoc.title}" → "${rightDoc.title}" ✓`);
                }}
              >
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Export Left .docx"
                disabled={exporting !== null || !leftDoc}
                onClick={() => leftDoc && void handleExportOne(leftDoc, "left")}
              >
                <Download size={13} />
              </button>
            </div>

            <div
              ref={leftScrollRef}
              className="nf-dd-pane-scroll"
              onScroll={() => handleSyncScroll("left")}
            >
              {paneView === "rich" && leftDoc ? (
                <RichDocxEditablePane
                  docId={leftDoc.id}
                  initialHtml={leftHtml || markdownToHtml(leftMd)}
                  fontStyle={sharedFontStyle}
                  onRichChange={(html, md, wc) =>
                    onUpdateDoc(leftDoc.id, {
                      richHtml: html,
                      markdown: md,
                      pmJson: undefined,
                      markdownDirty: false,
                      wordCountCache: wc,
                    })
                  }
                />
              ) : paneView === "markdown" && leftDoc ? (
                <textarea
                  ref={leftMdScrollRef}
                  className="nf-dd-editor"
                  value={leftMd}
                  style={sharedFontStyle}
                  onScroll={() => handleSyncScroll("left", true)}
                  onChange={(e) =>
                    onUpdateDoc(leftDoc.id, {
                      markdown: e.target.value,
                      richHtml: markdownToHtml(e.target.value),
                      pmJson: undefined,
                      markdownDirty: false,
                      wordCountCache: wordCount(e.target.value),
                    })
                  }
                  placeholder="Write or edit Left DOCX Markdown…"
                />
              ) : (
                <article
                  className="nf-dd-paper-preview tiptap-prose"
                  style={sharedFontStyle}
                  dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(leftHtml || markdownToHtml(leftMd)) }}
                />
              )}
            </div>
          </div>

          {/* RIGHT DOCX PANE */}
          <div className="nf-dd-pane">
            <div className="nf-dd-pane-bar">
              <span className="nf-dd-badge right">DOCX 2</span>
              <select value={rightDoc?.id || ""} onChange={(e) => setRightId(e.target.value)}>
                {liveDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (.{(d.fileFormat || "docx").toUpperCase()})
                  </option>
                ))}
              </select>
              <span className="nf-dd-wc">{wordCount(rightMd)}w</span>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="New Blank .docx in Right Pane"
                onClick={() => {
                  const id = onCreateBlankDocx("Second DOCX Draft");
                  setRightId(id);
                }}
              >
                <FilePlus2 size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Open local .docx into Right Pane"
                onClick={() => void handleOpenExternalDocxInto("right")}
              >
                <FolderOpen size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Copy Right formatted content to Left document (Preserves Rich Formatting)"
                onClick={() => {
                  if (!leftDoc || !rightDoc || leftDoc.id === rightDoc.id) return;
                  const combinedHtml = `${leftHtml || markdownToHtml(leftMd)}\n${rightHtml || markdownToHtml(rightMd)}`;
                  onUpdateDoc(leftDoc.id, {
                    richHtml: combinedHtml,
                    markdown: `${leftMd}\n\n${rightMd}`.trim(),
                    pmJson: undefined,
                    markdownDirty: false,
                  });
                  emitCuteToast("success", `Copied formatted "${rightDoc.title}" → "${leftDoc.title}" ✓`);
                }}
              >
                <ArrowLeft size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Export Right .docx"
                disabled={exporting !== null || !rightDoc}
                onClick={() => rightDoc && void handleExportOne(rightDoc, "right")}
              >
                <Download size={13} />
              </button>
            </div>

            <div
              ref={rightScrollRef}
              className="nf-dd-pane-scroll"
              onScroll={() => handleSyncScroll("right")}
            >
              {paneView === "rich" && rightDoc ? (
                <RichDocxEditablePane
                  docId={rightDoc.id}
                  initialHtml={rightHtml || markdownToHtml(rightMd)}
                  fontStyle={sharedFontStyle}
                  onRichChange={(html, md, wc) =>
                    onUpdateDoc(rightDoc.id, {
                      richHtml: html,
                      markdown: md,
                      pmJson: undefined,
                      markdownDirty: false,
                      wordCountCache: wc,
                    })
                  }
                />
              ) : paneView === "markdown" && rightDoc ? (
                <textarea
                  ref={rightMdScrollRef}
                  className="nf-dd-editor"
                  value={rightMd}
                  style={sharedFontStyle}
                  onScroll={() => handleSyncScroll("right", true)}
                  onChange={(e) =>
                    onUpdateDoc(rightDoc.id, {
                      markdown: e.target.value,
                      richHtml: markdownToHtml(e.target.value),
                      pmJson: undefined,
                      markdownDirty: false,
                      wordCountCache: wordCount(e.target.value),
                    })
                  }
                  placeholder="Write or edit Right DOCX Markdown…"
                />
              ) : (
                <article
                  className="nf-dd-paper-preview tiptap-prose"
                  style={sharedFontStyle}
                  dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(rightHtml || markdownToHtml(rightMd)) }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
