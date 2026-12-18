import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderOpen,
  GitCommit,
  Layers,
  ListChecks,
  Save,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import {
  createGitSnapshot,
  exportManuscriptWithPandoc,
  exportWysiwygDocx,
  listGitHistory,
  openFileNative,
  revealInFinder,
  saveDocumentAs,
  type ExportFormat,
} from "../services/bridge";
import {
  compileExportBundle,
  sanitizeExportFilename,
  type ExportPdfOptions,
  type ExportPdfStandard,
  type ExportScope,
  type ExportStylePreset,
} from "../services/exportCompiler";
import { playNekoSound } from "../services/nekoSound";
import type {
  BookProject,
  DocumentStyleDef,
  PageLayoutConfig,
  StudioSettings,
  SystemToolsStatus,
} from "../types/studio";

interface ExportModalProps {
  project: BookProject;
  activeDocId?: string;
  layout?: PageLayoutConfig;
  settings?: StudioSettings;
  docStyles?: DocumentStyleDef[];
  fontFamily: string;
  tools: SystemToolsStatus;
  onUpdateProjectMeta: (patch: Partial<BookProject>) => void;
  onClose: () => void;
}

const FORMAT_CARDS: {
  id: ExportFormat;
  label: string;
  ext: string;
  badge: string;
  desc: string;
}[] = [
  { id: "pdf", label: "Print PDF", ext: ".pdf", badge: "Typst Pro", desc: "Bundled Pyidaungsu & Book Fonts" },
  { id: "docx", label: "Word DOCX", ext: ".docx", badge: "WYSIWYG", desc: "Native OOXML Tables & Styles" },
  { id: "doc", label: "Word 97-2003", ext: ".doc", badge: "Legacy DOC", desc: "Unicode-Safe Word .doc File" },
  { id: "epub", label: "EPUB 3 Book", ext: ".epub", badge: "E-Book", desc: "Embedded Myanmar Fonts + TOC" },
  { id: "html", label: "Web HTML5", ext: ".html", badge: "Single File", desc: "Responsive Light/Dark Webpage" },
  { id: "odt", label: "OpenDocument", ext: ".odt", badge: "LibreOffice", desc: "Open Standard Document" },
  { id: "rtf", label: "Rich Text", ext: ".rtf", badge: "Universal", desc: "Cross-Editor Formatted Text" },
  { id: "tex", label: "LaTeX", ext: ".tex", badge: "Academic", desc: "Publication LaTeX Source" },
  { id: "md", label: "Markdown", ext: ".md", badge: "Clean Text", desc: "Portable Plain Markdown" },
  { id: "txt", label: "Plain Text", ext: ".txt", badge: "UTF-8", desc: "Raw Unformatted Text" },
  { id: "xml", label: "DocBook XML", ext: ".xml", badge: "Publishing", desc: "Structured Technical XML" },
  { id: "typ", label: "Typst Source", ext: ".typ", badge: "Typesetting", desc: "Modern Publication Markup" },
  { id: "rst", label: "reStructuredText", ext: ".rst", badge: "Sphinx", desc: "Python & Academic Docs" },
  { id: "adoc", label: "AsciiDoc", ext: ".adoc", badge: "Tech Books", desc: "O'Reilly / Antora Publishing" },
  { id: "org", label: "Org-Mode", ext: ".org", badge: "Research", desc: "Emacs Org Notes & Outlines" },
  { id: "fountain", label: "Fountain Script", ext: ".fountain", badge: "Screenplay", desc: "Film & Drama Scriptwriting" },
  { id: "fb2", label: "FictionBook 2", ext: ".fb2", badge: "E-Book XML", desc: "International E-Reader Book" },
  { id: "wiki", label: "MediaWiki", ext: ".wiki", badge: "Wikipedia", desc: "Wiki Article Markup" },
  { id: "json", label: "Manuscript JSON", ext: ".json", badge: "Structured", desc: "Full Metadata + Content JSON" },
  { id: "csv", label: "CSV Table", ext: ".csv", badge: "Spreadsheet", desc: "Tables / Blocks to Excel CSV" },
  { id: "tsv", label: "TSV Table", ext: ".tsv", badge: "Tab Data", desc: "Tab-Separated Data Export" },
];

const PDF_PRESETS: {
  id: ExportStylePreset;
  label: string;
  sub: string;
}[] = [
  { id: "modern", label: "Modern Clean", sub: "Lora + Pyidaungsu" },
  { id: "academic", label: "Academic / APA", sub: "Numbered Headings" },
  { id: "book", label: "Trade Book", sub: "EB Garamond Literary" },
  { id: "executive", label: "Executive", sub: "Inter Crisp Report" },
  { id: "blossom", label: "Blossom 🌸", sub: "Soft Rose Stationery" },
];

export function ExportModal({
  project,
  activeDocId,
  layout,
  settings,
  docStyles,
  fontFamily,
  tools,
  onUpdateProjectMeta,
  onClose,
}: ExportModalProps) {
  const effectiveLayout = layout ?? project.layout;
  const liveDocs = useMemo(
    () => project.docs.filter((d) => !d.trashed).sort((a, b) => a.order - b.order),
    [project.docs]
  );
  const resolvedActiveId = useMemo(() => {
    if (activeDocId && project.docs.some((d) => d.id === activeDocId)) {
      return activeDocId;
    }
    return liveDocs[0]?.id ?? project.docs[0]?.id ?? "";
  }, [activeDocId, project.docs, liveDocs]);

  const [tab, setTab] = useState<"export" | "layout" | "git">("export");
  const [scope, setScope] = useState<ExportScope>("current");
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(() =>
    resolvedActiveId ? [resolvedActiveId] : []
  );
  const [includeNotesInBook, setIncludeNotesInBook] = useState(false);
  const [includeCharactersInBook, setIncludeCharactersInBook] = useState(false);

  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [preset, setPreset] = useState<ExportStylePreset>("modern");
  const [pdfStandard, setPdfStandard] = useState<ExportPdfStandard>("1.7");
  const [useWysiwygContent, setUseWysiwygContent] = useState(true);

  const [includeCoverPage, setIncludeCoverPage] = useState<boolean>(false);
  const [includeToc, setIncludeToc] = useState<boolean>(false);
  const [includeFrontMatter, setIncludeFrontMatter] = useState<boolean>(false);
  const [includeBackMatter, setIncludeBackMatter] = useState<boolean>(false);
  const [chapterPageBreaks, setChapterPageBreaks] = useState<boolean>(true);
  const [autoNumberChapters, setAutoNumberChapters] = useState<boolean>(
    Boolean(project.autoNumberChapters)
  );
  const [includeWatermark, setIncludeWatermark] = useState<boolean>(
    Boolean(effectiveLayout?.watermarkConfig?.enabled ?? effectiveLayout?.watermark)
  );
  const [paperSizeOverride, setPaperSizeOverride] = useState<string>(
    effectiveLayout?.paperSize || "iso-a4"
  );
  const [orientationOverride, setOrientationOverride] = useState<"portrait" | "landscape">(
    effectiveLayout?.orientation || "portrait"
  );
  const [pageNumberStyleOverride, setPageNumberStyleOverride] = useState<string>(
    effectiveLayout?.pageNumberStyle || "english"
  );

  const [customFilename, setCustomFilename] = useState<string>("");
  const [filenameDirty, setFilenameDirty] = useState<boolean>(false);

  const [commitMsg, setCommitMsg] = useState("Manuscript snapshot");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isErrorStatus, setIsErrorStatus] = useState(false);
  const [exportedPath, setExportedPath] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const refreshHistory = () => {
    void listGitHistory().then(setHistory);
  };

  useEffect(() => {
    refreshHistory();
  }, []);

  // When switching between single-doc and full book, smartly adapt book-only toggles
  const handleChangeScope = (nextScope: ExportScope) => {
    setScope(nextScope);
    setFilenameDirty(false);
    if (nextScope === "current") {
      setIncludeCoverPage(false);
      setIncludeFrontMatter(false);
      setIncludeBackMatter(false);
    } else if (nextScope === "book") {
      setIncludeCoverPage(Boolean(effectiveLayout?.showCoverPage));
      setIncludeFrontMatter(Boolean(project.frontMatter?.trim()));
      setIncludeBackMatter(Boolean(project.backMatter?.trim()));
    } else if (nextScope === "selected" && selectedDocIds.length === 0 && resolvedActiveId) {
      setSelectedDocIds([resolvedActiveId]);
    }
  };

  const bundle = useMemo(
    () =>
      compileExportBundle(project, effectiveLayout, {
        scope,
        activeDocId: resolvedActiveId,
        selectedDocIds,
        includeNotesInBook,
        includeCharactersInBook,
        includeCoverPage,
        includeFrontMatter,
        includeBackMatter,
        includeToc,
        tocDepth: 3,
        autoNumberChapters,
        chapterPageBreaks,
      }),
    [
      project,
      effectiveLayout,
      scope,
      resolvedActiveId,
      selectedDocIds,
      includeNotesInBook,
      includeCharactersInBook,
      includeCoverPage,
      includeFrontMatter,
      includeBackMatter,
      includeToc,
      autoNumberChapters,
      chapterPageBreaks,
    ]
  );

  useEffect(() => {
    if (!filenameDirty) {
      setCustomFilename(bundle.defaultFilename);
    }
  }, [bundle.defaultFilename, filenameDirty]);

  const toggleDocSelected = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const moveSelectedDoc = (id: string, delta: -1 | 1) => {
    setSelectedDocIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const buildOptions = (): ExportPdfOptions => {
    const wc = effectiveLayout?.watermarkConfig;
    const wmText = includeWatermark
      ? (wc?.text || effectiveLayout?.watermark || "").trim()
      : "";
    return {
      title: bundle.title,
      subtitle: bundle.subtitle,
      author: bundle.author,
      publisher: project.publisher,
      isbn: project.isbn,
      language: project.language || "my-MM",
      paperSize: paperSizeOverride,
      customPaperWidth: effectiveLayout?.customPaperWidth,
      customPaperHeight: effectiveLayout?.customPaperHeight,
      customPaperUnit: effectiveLayout?.customPaperUnit,
      fontFamily,
      myanmarFontFamily: settings?.myanmarFontFamily || "Pyidaungsu",
      fontSizePt: settings?.fontSize ? Math.max(9.5, Math.min(18, Math.round(settings.fontSize * 0.72 * 10) / 10)) : 11,
      lineHeight: settings?.lineHeight || 1.65,
      margins: effectiveLayout?.margins || "normal",
      customMarginsMm: effectiveLayout?.customMarginsMm,
      gutterWidthMm: effectiveLayout?.gutterWidthMm ?? 0,
      mirrorMargins: Boolean(effectiveLayout?.mirrorMargins),
      orientation: orientationOverride,
      columns: effectiveLayout?.columns ?? 1,
      headerText: effectiveLayout?.showHeader ? effectiveLayout.headerText : "",
      footerText: effectiveLayout?.showFooter ? effectiveLayout.footerText : "",
      showHeader: effectiveLayout?.showHeader ?? true,
      showFooter: effectiveLayout?.showFooter ?? true,
      showPageNumbers: effectiveLayout?.showPageNumbers ?? true,
      pageNumberStyle: pageNumberStyleOverride,
      differentFirstPage: Boolean(effectiveLayout?.differentFirstPage),
      includeCoverPage,
      coverStyle: effectiveLayout?.coverStyle || "rose",
      includeToc,
      tocDepth: 3,
      watermarkText: wmText,
      watermarkColor: wc?.color || "#64748b",
      watermarkOpacity: wc?.opacity ?? 0.14,
      watermarkAngle: wc?.angle ?? -38,
      watermarkTiled: Boolean(wc?.tiled),
      watermarkInFront: Boolean(wc?.inFront),
      pageBorder: effectiveLayout?.pageBorder || "none",
      preset,
      pdfStandard,
      richHtml: useWysiwygContent ? bundle.compiledHtml : undefined,
    };
  };

  const safeOutName = sanitizeExportFilename(customFilename || bundle.defaultFilename, "document");

  const runExport = async (asSaveDialog: boolean) => {
    if (bundle.docs.length === 0) {
      setIsErrorStatus(true);
      setStatusMsg("Please select at least 1 document to export.");
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    setIsErrorStatus(false);
    setExportedPath(null);
    try {
      const opts = buildOptions();
      let res: string | null = null;
      if (format === "docx" && useWysiwygContent && effectiveLayout) {
        const exportLayout: PageLayoutConfig = {
          ...effectiveLayout,
          paperSize: paperSizeOverride,
          orientation: orientationOverride,
        };
        res = await exportWysiwygDocx(
          bundle.compiledHtml,
          safeOutName,
          {
            title: bundle.title,
            author: bundle.author,
            layout: exportLayout,
            fontFamily,
            myanmarFontFamily: settings?.myanmarFontFamily || "Pyidaungsu",
            docStyles,
          },
          asSaveDialog
        );
      } else if (asSaveDialog) {
        res = await saveDocumentAs(bundle.compiledMarkdown, safeOutName, format, opts);
      } else {
        res = await exportManuscriptWithPandoc(
          bundle.compiledMarkdown,
          safeOutName,
          format,
          opts
        );
      }
      if (res) {
        playNekoSound("celebrate");
        setIsErrorStatus(false);
        setStatusMsg(
          `Exported ${bundle.docs.length} document${bundle.docs.length === 1 ? "" : "s"} → ${res}`
        );
        if (res.startsWith("/")) {
          setExportedPath(res);
        }
      }
    } catch (err) {
      setIsErrorStatus(true);
      setStatusMsg(err instanceof Error ? err.message : String(err || "Export failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleSnapshot = async () => {
    setBusy(true);
    setStatusMsg(null);
    setIsErrorStatus(false);
    try {
      const res = await createGitSnapshot(commitMsg || "Manuscript snapshot");
      setStatusMsg(res || "Git snapshot created.");
      refreshHistory();
    } catch (err) {
      setIsErrorStatus(true);
      setStatusMsg(err instanceof Error ? err.message : "Git snapshot failed");
    } finally {
      setBusy(false);
    }
  };

  const activeDocObj = liveDocs.find((d) => d.id === resolvedActiveId) ?? project.docs[0];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card export-studio-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <BookOpen size={17} />
            <span>Publish &amp; Document Export Studio</span>
          </div>
          <div className="exp-engine-pills">
            <span className={`exp-eng-pill ${tools.typst ? "ok" : ""}`}>
              Typst PDF
            </span>
            <span className={`exp-eng-pill ${tools.pandoc ? "ok" : ""}`}>
              Pandoc 3.14
            </span>
            <span className="exp-eng-pill ok">17 Bundled Fonts</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Studio Navigation Tabs */}
        <div className="exp-tabs-bar">
          <button
            type="button"
            className={`exp-tab-btn ${tab === "export" ? "active" : ""}`}
            onClick={() => setTab("export")}
          >
            <Download size={13} /> 1. Document Scope &amp; Export
          </button>
          <button
            type="button"
            className={`exp-tab-btn ${tab === "layout" ? "active" : ""}`}
            onClick={() => setTab("layout")}
          >
            <Sliders size={13} /> 2. Page, Cover &amp; Book Metadata
          </button>
          <button
            type="button"
            className={`exp-tab-btn ${tab === "git" ? "active" : ""}`}
            onClick={() => setTab("git")}
          >
            <GitCommit size={13} /> 3. Git Snapshots
          </button>
        </div>

        <div className="exp-studio-scroll">
          {tab === "export" && (
            <>
              {/* STEP 1: DOCUMENT SCOPE SELECTOR — Prevents mixing unrelated docs! */}
              <div className="exp-card">
                <div className="exp-card-head">
                  <strong>
                    <FileCheck2 size={14} />{" "}
                    {settings?.uiLanguage === "my" || settings?.uiLanguage === "bilingual"
                      ? "What to Export (မဆိုင်သော Doc များ မရောစေရန် ရွေးချယ်ပါ)"
                      : "What to Export (Select Document Scope)"}
                  </strong>
                  <span className="exp-count-badge">
                    {bundle.docs.length} doc{bundle.docs.length === 1 ? "" : "s"} ·{" "}
                    {bundle.totalWords.toLocaleString()} words
                  </span>
                </div>

                <div className="exp-scope-grid">
                  <button
                    type="button"
                    className={`exp-scope-card ${scope === "current" ? "active" : ""}`}
                    onClick={() => handleChangeScope("current")}
                  >
                    <div className="exp-sc-top">
                      <FileText size={14} />
                      <strong>Current Document Only</strong>
                      <span className="exp-rec-tag">Recommended</span>
                    </div>
                    <small>
                      Exports ONLY “{activeDocObj?.title || "Active Document"}” — zero other docs mixed in.
                    </small>
                  </button>

                  <button
                    type="button"
                    className={`exp-scope-card ${scope === "selected" ? "active" : ""}`}
                    onClick={() => handleChangeScope("selected")}
                  >
                    <div className="exp-sc-top">
                      <ListChecks size={14} />
                      <strong>Pick Documents</strong>
                    </div>
                    <small>
                      Hand-pick &amp; reorder specific documents to combine into one PDF / Book.
                    </small>
                  </button>

                  <button
                    type="button"
                    className={`exp-scope-card ${scope === "book" ? "active" : ""}`}
                    onClick={() => handleChangeScope("book")}
                  >
                    <div className="exp-sc-top">
                      <Layers size={14} />
                      <strong>Full Book (Chapters)</strong>
                    </div>
                    <small>
                      Compiles all chapters &amp; scenes in order (excludes Trash &amp; Notes).
                    </small>
                  </button>
                </div>

                {/* Multi-Doc Checkbox Picker + Reorder when scope === "selected" */}
                {scope === "selected" && (
                  <div className="exp-picker-box">
                    <div className="exp-picker-tools">
                      <span>Select &amp; order documents to include:</span>
                      <div className="diff-actions">
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() =>
                            setSelectedDocIds(resolvedActiveId ? [resolvedActiveId] : [])
                          }
                        >
                          Active Only
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() =>
                            setSelectedDocIds(
                              liveDocs
                                .filter((d) => d.category === "chapter" || d.category === "scene")
                                .map((d) => d.id)
                            )
                          }
                        >
                          Chapters Only
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => setSelectedDocIds(liveDocs.map((d) => d.id))}
                        >
                          All ({liveDocs.length})
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => setSelectedDocIds([])}
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="exp-picker-list">
                      {liveDocs.map((d) => {
                        const selIdx = selectedDocIds.indexOf(d.id);
                        const checked = selIdx >= 0;
                        const w = d.markdown.trim()
                          ? d.markdown.trim().split(/\s+/).length
                          : 0;
                        return (
                          <div
                            key={d.id}
                            className={`exp-picker-row ${checked ? "checked" : ""}`}
                          >
                            <label className="exp-picker-label">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDocSelected(d.id)}
                              />
                              <span className="exp-doc-title">
                                {checked && <em className="exp-ord">#{selIdx + 1}</em>}
                                {d.title}
                                {d.id === resolvedActiveId && (
                                  <span className="exp-cur-pill">Active</span>
                                )}
                              </span>
                            </label>
                            <span className="exp-doc-meta">
                              {d.category} · {w.toLocaleString()}w
                            </span>
                            {checked && selectedDocIds.length > 1 && (
                              <div className="exp-order-btns">
                                <button
                                  type="button"
                                  className="icon-btn"
                                  disabled={selIdx === 0}
                                  onClick={() => moveSelectedDoc(d.id, -1)}
                                  title="Move Earlier"
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  disabled={selIdx === selectedDocIds.length - 1}
                                  onClick={() => moveSelectedDoc(d.id, 1)}
                                  title="Move Later"
                                >
                                  <ArrowDown size={12} />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {scope === "book" && (
                  <div className="exp-book-flags">
                    <label className="exp-mini-chk">
                      <input
                        type="checkbox"
                        checked={includeNotesInBook}
                        onChange={(e) => setIncludeNotesInBook(e.target.checked)}
                      />
                      Include Research Notes
                    </label>
                    <label className="exp-mini-chk">
                      <input
                        type="checkbox"
                        checked={includeCharactersInBook}
                        onChange={(e) => setIncludeCharactersInBook(e.target.checked)}
                      />
                      Include Character Sheets
                    </label>
                  </div>
                )}

                {/* Transparent Included Documents Verification Strip */}
                <div className="exp-included-strip">
                  <span className="exp-inc-lbl">Included in Output:</span>
                  {bundle.docs.length === 0 ? (
                    <span className="exp-inc-empty">No documents selected</span>
                  ) : (
                    bundle.docs.map((d, i) => (
                      <span key={d.id} className="exp-inc-chip">
                        {bundle.docs.length > 1 ? `${i + 1}. ` : ""}
                        {d.title}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* STEP 2: OUTPUT FORMAT GRID */}
              <div className="exp-card">
                <div className="exp-card-head">
                  <strong>Output Format ({FORMAT_CARDS.length} Professional Formats)</strong>
                  <label className="exp-mini-chk" title="Preserves rich tables, styles, colors, and embedded images/shapes">
                    <input
                      type="checkbox"
                      checked={useWysiwygContent}
                      onChange={(e) => setUseWysiwygContent(e.target.checked)}
                    />
                    Rich Formatting &amp; Images ({bundle.embeddedImageCount})
                  </label>
                </div>

                <div className="exp-format-grid">
                  {FORMAT_CARDS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`exp-fmt-card ${format === f.id ? "active" : ""}`}
                      onClick={() => setFormat(f.id)}
                    >
                      <div className="exp-fmt-top">
                        <strong>{f.label}</strong>
                        <span className="exp-fmt-badge">{f.badge}</span>
                      </div>
                      <small>{f.desc}</small>
                    </button>
                  ))}
                </div>

                {/* PDF Publishing Style Presets + PDF/A Standard */}
                {format === "pdf" && (
                  <div className="exp-pdf-presets-wrap">
                    <div className="ls-section-lbl" style={{ marginBottom: 6 }}>
                      <Sparkles size={12} /> PDF Typography &amp; Publishing Theme (Typst Pro)
                    </div>
                    <div className="exp-preset-row">
                      {PDF_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={`exp-preset-pill ${preset === p.id ? "active" : ""}`}
                          onClick={() => setPreset(p.id)}
                        >
                          <strong>{p.label}</strong>
                          <small>{p.sub}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Filename + Quick Toggles */}
                <div className="exp-quick-bar">
                  <label className="field-label" style={{ flex: 1 }}>
                    Output Filename (Unicode / Myanmar supported)
                    <div className="exp-fn-wrap">
                      <input
                        className="text-input"
                        type="text"
                        value={customFilename}
                        onChange={(e) => {
                          setCustomFilename(e.target.value);
                          setFilenameDirty(true);
                        }}
                        placeholder={bundle.defaultFilename}
                      />
                      <span className="exp-fn-ext">.{format}</span>
                    </div>
                  </label>
                  {format === "pdf" && (
                    <label className="field-label" style={{ width: 170 }}>
                      PDF Standard
                      <select
                        value={pdfStandard}
                        onChange={(e) =>
                          setPdfStandard(e.target.value as ExportPdfStandard)
                        }
                      >
                        <option value="1.7">PDF 1.7 (Standard)</option>
                        <option value="a-2b">PDF/A-2b (Archival)</option>
                      </select>
                    </label>
                  )}
                </div>

                <div className="exp-toggle-pills">
                  <label className="exp-mini-chk">
                    <input
                      type="checkbox"
                      checked={includeCoverPage}
                      onChange={(e) => setIncludeCoverPage(e.target.checked)}
                    />
                    Cover Page
                  </label>
                  <label className="exp-mini-chk">
                    <input
                      type="checkbox"
                      checked={includeToc}
                      onChange={(e) => setIncludeToc(e.target.checked)}
                    />
                    Table of Contents
                  </label>
                  {bundle.docs.length > 1 && (
                    <>
                      <label className="exp-mini-chk">
                        <input
                          type="checkbox"
                          checked={chapterPageBreaks}
                          onChange={(e) => setChapterPageBreaks(e.target.checked)}
                        />
                        Page Break Between Docs
                      </label>
                      <label className="exp-mini-chk">
                        <input
                          type="checkbox"
                          checked={autoNumberChapters}
                          onChange={(e) => {
                            setAutoNumberChapters(e.target.checked);
                            onUpdateProjectMeta({ autoNumberChapters: e.target.checked });
                          }}
                        />
                        Auto-Number Chapters
                      </label>
                    </>
                  )}
                  <label className="exp-mini-chk">
                    <input
                      type="checkbox"
                      checked={includeWatermark}
                      onChange={(e) => setIncludeWatermark(e.target.checked)}
                    />
                    Include Watermark
                  </label>
                </div>
              </div>
            </>
          )}

          {tab === "layout" && (
            <div className="exp-card">
              <div className="exp-card-head">
                <strong>Page Geometry, Typography &amp; Book Production Metadata</strong>
              </div>

              <div className="exp-meta-grid">
                <label className="field-label">
                  Paper / Trim Size
                  <select
                    value={paperSizeOverride}
                    onChange={(e) => setPaperSizeOverride(e.target.value)}
                  >
                    <option value="iso-a4">A4 (210 × 297 mm)</option>
                    <option value="us-letter">US Letter (8.5 × 11 in)</option>
                    <option value="us-legal">US Legal (8.5 × 14 in)</option>
                    <option value="iso-a5">A5 Pocket Book (148 × 210 mm)</option>
                    <option value="book6x9">6 × 9 in Trade Book</option>
                    <option value="digest55x85">5.5 × 8.5 in Digest</option>
                    <option value="iso-a3">A3 Poster (297 × 420 mm)</option>
                  </select>
                </label>

                <label className="field-label">
                  Orientation
                  <select
                    value={orientationOverride}
                    onChange={(e) =>
                      setOrientationOverride(e.target.value as "portrait" | "landscape")
                    }
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </label>

                <label className="field-label">
                  Page Number Format
                  <select
                    value={pageNumberStyleOverride}
                    onChange={(e) => setPageNumberStyleOverride(e.target.value)}
                  >
                    <option value="english">Page 1 of N</option>
                    <option value="numeric">1 / N</option>
                    <option value="burmese">စာမျက်နှာ ၁ / N (Burmese)</option>
                  </select>
                </label>

                <label className="field-label">
                  Active Fonts
                  <input
                    className="text-input"
                    readOnly
                    value={`${fontFamily} + ${settings?.myanmarFontFamily || "Pyidaungsu"}`}
                  />
                </label>
              </div>

              <div className="exp-meta-grid" style={{ marginTop: 8 }}>
                <label className="field-label">
                  ISBN
                  <input
                    className="text-input"
                    type="text"
                    value={project.isbn ?? ""}
                    onChange={(e) => onUpdateProjectMeta({ isbn: e.target.value })}
                    placeholder="978-3-16-148410-0"
                  />
                </label>
                <label className="field-label">
                  Publisher
                  <input
                    className="text-input"
                    type="text"
                    value={project.publisher ?? ""}
                    onChange={(e) => onUpdateProjectMeta({ publisher: e.target.value })}
                    placeholder="NekoFolio Press"
                  />
                </label>
              </div>

              <div className="exp-toggle-pills" style={{ marginTop: 8 }}>
                <label className="exp-mini-chk">
                  <input
                    type="checkbox"
                    checked={includeFrontMatter}
                    onChange={(e) => setIncludeFrontMatter(e.target.checked)}
                  />
                  Include Front Matter (Dedication / Preface)
                </label>
                <label className="exp-mini-chk">
                  <input
                    type="checkbox"
                    checked={includeBackMatter}
                    onChange={(e) => setIncludeBackMatter(e.target.checked)}
                  />
                  Include Back Matter / Glossary
                </label>
              </div>

              <div className="exp-meta-grid" style={{ marginTop: 8 }}>
                <label className="field-label">
                  Front Matter (Dedication / Preface)
                  <textarea
                    className="cite-textarea"
                    rows={3}
                    value={project.frontMatter ?? ""}
                    onChange={(e) => onUpdateProjectMeta({ frontMatter: e.target.value })}
                    placeholder="Dedicated to…"
                  />
                </label>
                <label className="field-label">
                  Back Matter / Glossary
                  <textarea
                    className="cite-textarea"
                    rows={3}
                    value={project.backMatter ?? ""}
                    onChange={(e) => onUpdateProjectMeta({ backMatter: e.target.value })}
                    placeholder="Glossary & Notes…"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === "git" && (
            <div className="exp-card">
              <div className="exp-card-head">
                <strong>Git Manuscript Snapshot &amp; Version History</strong>
              </div>
              <div className="modal-row">
                <input
                  className="text-input"
                  type="text"
                  value={commitMsg}
                  onChange={(e) => setCommitMsg(e.target.value)}
                  placeholder="Snapshot message…"
                />
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleSnapshot}
                  disabled={busy}
                >
                  <GitCommit size={14} /> Save Snapshot
                </button>
              </div>

              {history.length > 0 && (
                <div className="git-history">
                  <div className="mm-title" style={{ marginTop: 10 }}>
                    Recent Snapshots
                  </div>
                  {history.map((item, idx) => (
                    <div key={idx} className="git-row">
                      {item}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Status Bar + Primary Export Actions */}
        {statusMsg && (
          <div className={`modal-status ${isErrorStatus ? "is-error" : ""}`}>
            <CheckCircle2 size={15} />
            <span style={{ flex: 1, wordBreak: "break-word" }}>{statusMsg}</span>
            {exportedPath && (
              <div className="diff-actions">
                <button
                  type="button"
                  className="ribbon-pill-btn active"
                  onClick={() => void openFileNative(exportedPath)}
                >
                  <ExternalLink size={12} /> Open
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() => void revealInFinder(exportedPath)}
                >
                  <FolderOpen size={12} /> Finder
                </button>
              </div>
            )}
          </div>
        )}

        <div className="exp-studio-footer">
          <div className="exp-foot-summary">
            <strong>
              {scope === "current"
                ? "Single Doc"
                : scope === "selected"
                ? `${bundle.docs.length} Picked Docs`
                : `Full Book (${bundle.docs.length} Chapters)`}
            </strong>
            <span>
              → {safeOutName}.{format}
            </span>
          </div>
          <div className="diff-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => void runExport(true)}
              disabled={busy || bundle.docs.length === 0}
            >
              <Save size={14} /> Save As…
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => void runExport(false)}
              disabled={busy || bundle.docs.length === 0}
            >
              <Download size={14} />{" "}
              {busy
                ? "Exporting…"
                : `Export ${format.toUpperCase()} (${bundle.docs.length} ${
                    bundle.docs.length === 1 ? "Doc" : "Docs"
                  })`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
