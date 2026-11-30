import { useMemo, useRef, useState } from "react";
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
} from "lucide-react";
import type { ManuscriptDoc, PageLayoutConfig, StudioSettings } from "../types/studio";
import { resolveDocHtml, resolveDocMarkdown } from "../editor-core/documentModel";
import { exportWysiwygDocx, pickAndImportDocument } from "../services/bridge";
import { markdownToHtml } from "../services/markdown";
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
  const [paneView, setPaneView] = useState<"edit" | "preview">("edit");
  const [exporting, setExporting] = useState<"left" | "right" | "both" | null>(null);

  const leftScrollRef = useRef<HTMLDivElement | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingRef = useRef(false);

  const leftDoc = liveDocs.find((d) => d.id === leftId) || liveDocs[0];
  const rightDoc = liveDocs.find((d) => d.id === rightId) || liveDocs[1] || liveDocs[0];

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

  const handleSyncScroll = (source: "left" | "right") => {
    if (!syncScroll || syncingRef.current) return;
    const fromEl = source === "left" ? leftScrollRef.current : rightScrollRef.current;
    const toEl = source === "left" ? rightScrollRef.current : leftScrollRef.current;
    if (!fromEl || !toEl) return;
    syncingRef.current = true;
    const ratio = fromEl.scrollTop / Math.max(1, fromEl.scrollHeight - fromEl.clientHeight);
    toEl.scrollTop = ratio * Math.max(0, toEl.scrollHeight - toEl.clientHeight);
    window.requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  const handleOpenExternalDocxInto = async (side: "left" | "right") => {
    try {
      const res = await pickAndImportDocument();
      if (!res) return;
      const newId = onImportDocAsNew({
        title: res.title,
        markdown: res.markdown,
        richHtml: res.richHtml,
        docxBase64: res.docxBase64,
      });
      if (side === "left") setLeftId(newId);
      else setRightId(newId);
      emitCuteToast("success", `Loaded "${res.title}" into ${side === "left" ? "Left" : "Right"} DOCX ✓`);
    } catch (err) {
      emitCuteToast("error", "Could not open file", String(err));
    }
  };

  const handleExportOne = async (doc: ManuscriptDoc, which: "left" | "right") => {
    setExporting(which);
    try {
      const html = resolveDocHtml(doc) || markdownToHtml(resolveDocMarkdown(doc));
      await exportWysiwygDocx(html, `${doc.title || "Document"}.docx`, {
        title: doc.title || "Document",
        author: authorName || "Author",
        layout,
        fontFamily: settings.fontFamily,
        myanmarFontFamily: settings.myanmarFontFamily,
      });
      emitCuteToast("success", `Exported ${doc.title}.docx ✓`);
    } catch (err) {
      emitCuteToast("error", "DOCX export failed", String(err));
    } finally {
      setExporting(null);
    }
  };

  const handleExportBoth = async () => {
    if (!leftDoc || !rightDoc) return;
    setExporting("both");
    try {
      await handleExportOne(leftDoc, "left");
      if (rightDoc.id !== leftDoc.id) {
        await handleExportOne(rightDoc, "right");
      }
    } finally {
      setExporting(null);
    }
  };

  const wordCount = (txt: string) => txt.trim().split(/\s+/).filter(Boolean).length;

  return (
    <section className="nf-double-docx" aria-label="Double DOCX Side-by-Side Studio">
      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <Columns2 size={15} />
          <strong>Double DOCX Studio · စာရွက် ၂ ခုယှဉ်တွဲရေး/နှိုင်းယှဉ်ရန်</strong>
        </div>

        <div className="nf-dd-controls">
          <div className="nf-dd-seg" role="group" aria-label="Pane Mode">
            <button
              type="button"
              className={paneView === "edit" && !showDiffOverlay ? "active" : ""}
              onClick={() => {
                setShowDiffOverlay(false);
                setPaneView("edit");
              }}
            >
              <Edit3 size={12} /> Dual Edit
            </button>
            <button
              type="button"
              className={paneView === "preview" && !showDiffOverlay ? "active" : ""}
              onClick={() => {
                setShowDiffOverlay(false);
                setPaneView("preview");
              }}
            >
              <Eye size={12} /> Paper Preview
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

          <button
            type="button"
            className="nf-dd-btn"
            onClick={onExitDoubleDocx}
          >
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
                title="Copy Left content to Right document"
                onClick={() => {
                  if (!leftDoc || !rightDoc || leftDoc.id === rightDoc.id) return;
                  onUpdateDoc(rightDoc.id, {
                    markdown: `${rightMd}\n\n${leftMd}`.trim(),
                    richHtml: undefined,
                    pmJson: undefined,
                    markdownDirty: false,
                  });
                  emitCuteToast("success", `Appended "${leftDoc.title}" → "${rightDoc.title}" ✓`);
                }}
              >
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Export Left .docx"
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
              {paneView === "edit" && leftDoc ? (
                <textarea
                  className="nf-dd-editor"
                  value={leftMd}
                  style={{
                    fontFamily: `"${settings.fontFamily}", "${settings.myanmarFontFamily || "Pyidaungsu"}", "Pyidaungsu", serif`,
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                  }}
                  onChange={(e) =>
                    onUpdateDoc(leftDoc.id, {
                      markdown: e.target.value,
                      richHtml: undefined,
                      pmJson: undefined,
                      markdownDirty: false,
                      wordCountCache: wordCount(e.target.value),
                    })
                  }
                  placeholder="Write or edit Left DOCX…"
                />
              ) : (
                <article
                  className="nf-dd-paper-preview tiptap-prose"
                  dangerouslySetInnerHTML={{ __html: leftHtml || markdownToHtml(leftMd) }}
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
                title="Copy Right content to Left document"
                onClick={() => {
                  if (!leftDoc || !rightDoc || leftDoc.id === rightDoc.id) return;
                  onUpdateDoc(leftDoc.id, {
                    markdown: `${leftMd}\n\n${rightMd}`.trim(),
                    richHtml: undefined,
                    pmJson: undefined,
                    markdownDirty: false,
                  });
                  emitCuteToast("success", `Appended "${rightDoc.title}" → "${leftDoc.title}" ✓`);
                }}
              >
                <ArrowLeft size={13} />
              </button>
              <button
                type="button"
                className="nf-dd-icon-btn"
                title="Export Right .docx"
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
              {paneView === "edit" && rightDoc ? (
                <textarea
                  className="nf-dd-editor"
                  value={rightMd}
                  style={{
                    fontFamily: `"${settings.fontFamily}", "${settings.myanmarFontFamily || "Pyidaungsu"}", "Pyidaungsu", serif`,
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                  }}
                  onChange={(e) =>
                    onUpdateDoc(rightDoc.id, {
                      markdown: e.target.value,
                      richHtml: undefined,
                      pmJson: undefined,
                      markdownDirty: false,
                      wordCountCache: wordCount(e.target.value),
                    })
                  }
                  placeholder="Write or edit Right DOCX…"
                />
              ) : (
                <article
                  className="nf-dd-paper-preview tiptap-prose"
                  dangerouslySetInnerHTML={{ __html: rightHtml || markdownToHtml(rightMd) }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
