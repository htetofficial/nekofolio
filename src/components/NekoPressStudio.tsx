import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  BookMarked,
  Columns2,
  Download,
  FileText,
  Printer,
  RefreshCw,
  Square,
  Sparkles,
  Upload,
} from "lucide-react";
import type { BookProject } from "../types/studio";
import { resolveDocHtml } from "../editor-core/documentModel";
import { sanitizeDocumentHtml } from "../services/securityGuard";
import { buildValidEpub3File, escapeXmlText } from "../services/nekoEcosystem";
import { emitCuteToast } from "./CuteFeedback";
import type { UiLang } from "../services/localization";

interface NekoPressStudioProps {
  project: BookProject;
  activeDocId: string;
  uiLanguage?: UiLang;
  onOpenInNekoReader: (epubFile?: File) => void;
  onExitToFolio: () => void;
}

interface TrimPreset {
  id: string;
  label: string;
  cssSize: string;
  widthPx: number;
  heightPx: number;
}

const TRIM_PRESETS: TrimPreset[] = [
  { id: "trade6x9", label: "Book 6 × 9 in (Trade)", cssSize: "6in 9in", widthPx: 576, heightPx: 864 },
  { id: "novel55x85", label: "Novel 5.5 × 8.5 in", cssSize: "5.5in 8.5in", widthPx: 528, heightPx: 816 },
  { id: "pocket5x8", label: "Pocket 5 × 8 in", cssSize: "5in 8in", widthPx: 480, heightPx: 768 },
  { id: "a5", label: "A5 Booklet (148 × 210 mm)", cssSize: "148mm 210mm", widthPx: 559, heightPx: 794 },
  { id: "a4", label: "A4 Print (210 × 297 mm)", cssSize: "210mm 297mm", widthPx: 794, heightPx: 1123 },
  { id: "letter", label: "US Letter (8.5 × 11 in)", cssSize: "8.5in 11in", widthPx: 816, heightPx: 1056 },
];

const MARGIN_PRESETS: Record<string, { label: string; css: string; padPx: string }> = {
  balanced: { label: "Balanced Book", css: "0.75in 0.68in", padPx: "56px 52px" },
  narrow: { label: "Narrow Compact", css: "0.5in 0.5in", padPx: "38px 38px" },
  academic: { label: "Wide Academic", css: "1in 0.9in", padPx: "72px 66px" },
  gutter: { label: "Mirror Print Gutter", css: "0.75in 0.65in 0.75in 0.9in", padPx: "56px 48px 56px 68px" },
};

const MYANMAR_DIGITS = ["၀", "၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉"];
function toBurmeseNum(n: number): string {
  return String(n)
    .split("")
    .map((ch) => (ch >= "0" && ch <= "9" ? MYANMAR_DIGITS[Number(ch)] : ch))
    .join("");
}

/**
 * Truncates huge HTML cleanly by DOM blocks so 80,000+ word novels paginate in <400ms
 * in Fast Proof mode while still letting the user select Full Manuscript anytime.
 */
function sliceHtmlByWordBudget(html: string, maxWords: number): { html: string; truncated: boolean; totalWords: number } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return { html, truncated: false, totalWords: 0 };

  const fullText = (root.textContent || "").trim();
  const totalWords = fullText ? fullText.split(/\s+/).length : 0;
  if (maxWords <= 0 || totalWords <= maxWords) {
    return { html, truncated: false, totalWords };
  }

  let acc = 0;
  const kept: string[] = [];
  for (const node of Array.from(root.childNodes)) {
    const txt = (node.textContent || "").trim();
    const w = txt ? txt.split(/\s+/).length : 0;
    if (node.nodeType === Node.ELEMENT_NODE) {
      kept.push((node as Element).outerHTML);
    } else if (txt) {
      kept.push(`<p>${escapeXmlText(txt)}</p>`);
    }
    acc += w;
    if (acc >= maxWords) break;
  }
  return { html: kept.join("\n"), truncated: true, totalWords };
}

/**
 * Deterministic instant fallback sheet splitter (used if Paged.js cannot run or user selects Instant Sheets).
 */
function splitHtmlIntoBookSheets(html: string, approxCharsPerPage: number): string[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return [html];

  const blocks = Array.from(root.children);
  if (blocks.length === 0) return [html];

  const pages: string[] = [];
  let curHtml: string[] = [];
  let curChars = 0;
  const limit = Math.max(700, approxCharsPerPage);

  for (const el of blocks) {
    const textLen = (el.textContent || "").trim().length;
    const isMajorBreak = /^H1$/i.test(el.tagName) && curChars > limit * 0.25;
    if ((curChars + textLen > limit && curHtml.length > 0) || isMajorBreak) {
      pages.push(curHtml.join("\n"));
      curHtml = [];
      curChars = 0;
    }
    curHtml.push(el.outerHTML);
    curChars += Math.max(40, textLen);
  }
  if (curHtml.length > 0) pages.push(curHtml.join("\n"));
  return pages.length > 0 ? pages : [html];
}

function cleanupPagedJsStyles(): void {
  try {
    document
      .querySelectorAll(
        'style[data-pagedjs-inserted-styles], style[data-nekopress-paged="true"]'
      )
      .forEach((el) => el.remove());
  } catch {
    // ignore
  }
}

export function NekoPressStudio({
  project,
  activeDocId,
  uiLanguage = "en",
  onOpenInNekoReader,
  onExitToFolio,
}: NekoPressStudioProps) {
  const [sourceScope, setSourceScope] = useState<string>(activeDocId || "all");
  const [importedDoc, setImportedDoc] = useState<{ title: string; html: string } | null>(null);
  const [trimId, setTrimId] = useState<string>("trade6x9");
  const [marginId, setMarginId] = useState<string>("balanced");
  const [fontFamily, setFontFamily] = useState<string>(
    uiLanguage === "my" || /[\u1000-\u109F]/.test(project.docs?.[0]?.markdown || "")
      ? "Pyidaungsu"
      : "Georgia"
  );
  const [fontSizePt, setFontSizePt] = useState<number>(11);
  const [lineHeight, setLineHeight] = useState<number>(1.72);
  const [runningHeader, setRunningHeader] = useState<string>(project.title || "NekoPress Book Proof");
  const [pageNumStyle, setPageNumStyle] = useState<"arabic" | "myanmar" | "none">("arabic");
  const [dropCaps, setDropCaps] = useState<boolean>(false);
  const [spreadMode, setSpreadMode] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(0.76);
  const [proofScope, setProofScope] = useState<"fast" | "medium" | "full">("fast");
  const [engineMode, setEngineMode] = useState<"pagedjs" | "instant">("pagedjs");

  const [loading, setLoading] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const [engineStatus, setEngineStatus] = useState<string>("Ready");
  const [fallbackSheets, setFallbackSheets] = useState<string[]>([]);

  const pagedMountRef = useRef<HTMLDivElement | null>(null);
  const renderSeqRef = useRef(0);

  const visibleDocs = useMemo(
    () => (project.docs || []).filter((d) => !d.trashed),
    [project.docs]
  );

  // Resolve active manuscript HTML & title
  const resolvedSource = useMemo(() => {
    if (importedDoc) {
      return {
        title: importedDoc.title,
        html: sanitizeDocumentHtml(importedDoc.html),
        chapters: [{ title: importedDoc.title, html: importedDoc.html }],
      };
    }
    if (sourceScope === "all") {
      const chs = visibleDocs.map((d) => ({
        title: d.title || "Untitled",
        html: sanitizeDocumentHtml(resolveDocHtml(d) || ""),
      }));
      const combined = chs
        .map((c) => `<section class="np-chapter"><h1>${escapeXmlText(c.title)}</h1>${c.html}</section>`)
        .join("\n");
      return {
        title: project.title || "NekoPress Manuscript",
        html: combined || "<p>Start writing in NekoFolio or import a file to typeset.</p>",
        chapters: chs,
      };
    }
    const targetDoc = visibleDocs.find((d) => d.id === sourceScope) || visibleDocs[0];
    const html = sanitizeDocumentHtml(
      targetDoc ? resolveDocHtml(targetDoc) : "<p>Empty document.</p>"
    );
    return {
      title: targetDoc?.title || project.title || "Untitled Document",
      html: `<section class="np-chapter"><h1>${escapeXmlText(targetDoc?.title || "Untitled")}</h1>${html}</section>`,
      chapters: [{ title: targetDoc?.title || "Chapter 1", html }],
    };
  }, [importedDoc, project.title, sourceScope, visibleDocs]);

  const trim = TRIM_PRESETS.find((t) => t.id === trimId) || TRIM_PRESETS[0];
  const margin = MARGIN_PRESETS[marginId] || MARGIN_PRESETS.balanced;

  const slicedData = useMemo(() => {
    const budget = proofScope === "fast" ? 4500 : proofScope === "medium" ? 15000 : 0;
    return sliceHtmlByWordBudget(resolvedSource.html, budget);
  }, [resolvedSource.html, proofScope]);

  // Run Paged.js safely OR Instant Sheet Engine (never crashes on WKWebView!)
  const renderBookProof = useCallback(async () => {
    const seq = ++renderSeqRef.current;
    const mount = pagedMountRef.current;
    cleanupPagedJsStyles();

    const approxChars = Math.round(
      ((trim.widthPx - 110) * (trim.heightPx - 130)) / (fontSizePt * fontSizePt * lineHeight * 0.95)
    );

    if (engineMode === "instant" || !mount) {
      const sheets = splitHtmlIntoBookSheets(slicedData.html, approxChars);
      setFallbackSheets(sheets);
      setPageCount(sheets.length);
      setEngineStatus(`Instant Sheets · ${sheets.length} page${sheets.length === 1 ? "" : "s"}`);
      setLoading(false);
      return;
    }

    setLoading(true);
    setFallbackSheets([]);
    mount.innerHTML = "";

    try {
      const { Previewer } = await import("pagedjs");
      if (seq !== renderSeqRef.current) return;

      const headerSafe = (runningHeader || resolvedSource.title || "NekoPress").replace(/"/g, "'");
      const counterCss =
        pageNumStyle === "none"
          ? 'content: "";'
          : 'content: counter(page) " / " counter(pages);';
      const dropCapCss = dropCaps
        ? `.np-chapter p:first-of-type::first-letter { float: left; font-size: 3.1em; line-height: 0.85; padding-right: 7px; font-weight: 700; color: #7c3aed; }`
        : "";

      const css = `
        @page {
          size: ${trim.cssSize};
          margin: ${margin.css};
          @top-center {
            content: "${headerSafe}";
            font-size: 8.5pt;
            color: #64748b;
            font-family: "${fontFamily}", "Noto Sans Myanmar", Georgia, serif;
          }
          @bottom-center {
            ${counterCss}
            font-size: 9pt;
            color: #475569;
            font-family: "${fontFamily}", "Noto Sans Myanmar", Georgia, serif;
          }
        }
        .np-book-root {
          font-family: "${fontFamily}", "Noto Sans Myanmar", "Padauk", Georgia, serif;
          font-size: ${fontSizePt}pt;
          line-height: ${lineHeight};
          color: #0f172a;
          text-align: justify;
        }
        .np-book-root h1 { font-size: 1.75em; line-height: 1.3; margin: 0 0 0.65em; text-align: left; break-after: avoid; }
        .np-book-root h2, .np-book-root h3 { break-after: avoid; text-align: left; }
        .np-book-root p { margin: 0 0 0.55em; }
        .np-book-root table { width: 100%; border-collapse: collapse; margin: 10pt 0; break-inside: avoid; }
        .np-book-root td, .np-book-root th { border: 1px solid #cbd5e1; padding: 5pt 7pt; }
        .np-book-root img { max-width: 100%; height: auto; }
        ${dropCapCss}
      `;

      const previewer = new Previewer();

      // Bulletproof WebKit / Tauri WKWebView guard for `this.styleSheet.insertRule`!
      const polisher = (previewer as unknown as {
        polisher?: {
          setup?: () => CSSStyleSheet | null;
          styleEl?: HTMLStyleElement;
          styleSheet?: CSSStyleSheet | null;
        };
      }).polisher;

      if (polisher && typeof polisher.setup === "function") {
        const origSetup = polisher.setup.bind(polisher);
        polisher.setup = () => {
          const sheet = origSetup();
          if (polisher.styleEl) {
            polisher.styleEl.setAttribute("data-nekopress-paged", "true");
            if (!polisher.styleEl.textContent) {
              polisher.styleEl.appendChild(document.createTextNode("/* nekopress */"));
            }
          }
          if (!polisher.styleSheet && polisher.styleEl?.sheet) {
            polisher.styleSheet = polisher.styleEl.sheet;
          }
          if (!polisher.styleSheet) {
            // Secondary guaranteed connected <style> fallback
            const backup = document.createElement("style");
            backup.setAttribute("data-nekopress-paged", "true");
            backup.textContent = "/* nekopress-sheet */";
            document.head.appendChild(backup);
            polisher.styleEl = backup;
            polisher.styleSheet = backup.sheet;
          }
          return polisher.styleSheet || sheet;
        };
      }

      const fragment = document.createElement("div");
      fragment.innerHTML = `<article class="np-book-root">${slicedData.html}</article>`;

      const flow = await previewer.preview(
        fragment,
        [{ [`${window.location.origin}/nekopress-book.css`]: css }],
        mount
      );
      if (seq !== renderSeqRef.current) return;

      const renderedPages = flow?.total || mount.querySelectorAll(".pagedjs_page").length || 0;
      if (renderedPages > 0) {
        setPageCount(renderedPages);
        setEngineStatus(`Paged.js CSS Paged Media · ${renderedPages} print page${renderedPages === 1 ? "" : "s"}`);
      } else {
        throw new Error("Paged.js produced zero pages");
      }
    } catch {
      if (seq !== renderSeqRef.current) return;
      // Seamless automatic fallback to NekoPress Deterministic Book Sheet Engine (zero crash!)
      cleanupPagedJsStyles();
      if (mount) mount.innerHTML = "";
      const sheets = splitHtmlIntoBookSheets(slicedData.html, approxChars);
      setFallbackSheets(sheets);
      setPageCount(sheets.length);
      setEngineStatus(`Book Sheet Engine (WebKit Safe) · ${sheets.length} page${sheets.length === 1 ? "" : "s"}`);
    } finally {
      if (seq === renderSeqRef.current) setLoading(false);
    }
  }, [
    dropCaps,
    engineMode,
    fontFamily,
    fontSizePt,
    lineHeight,
    margin.css,
    pageNumStyle,
    resolvedSource.title,
    runningHeader,
    slicedData.html,
    trim.cssSize,
    trim.heightPx,
    trim.widthPx,
  ]);

  useEffect(() => {
    const t = window.setTimeout(() => void renderBookProof(), 90);
    return () => {
      window.clearTimeout(t);
    };
  }, [renderBookProof]);

  // Always remove injected Paged.js head stylesheets when leaving NekoPress!
  useEffect(() => {
    return () => {
      cleanupPagedJsStyles();
    };
  }, []);

  const handlePrintPdf = useCallback(() => {
    const w = window.open("", "_blank");
    if (!w) {
      emitCuteToast("info", "Please allow pop-ups to print or save Book PDF");
      return;
    }
    const headerSafe = escapeXmlText(runningHeader || resolvedSource.title);
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${headerSafe}</title>
      <style>
        @page { size: ${trim.cssSize}; margin: ${margin.css}; }
        body { font-family: "${fontFamily}","Noto Sans Myanmar","Padauk",Georgia,serif; font-size: ${fontSizePt}pt; line-height: ${lineHeight}; color: #0f172a; text-align: justify; margin: 0; }
        h1 { font-size: 1.75em; line-height: 1.3; margin: 0 0 0.65em; text-align: left; page-break-after: avoid; }
        h2, h3 { page-break-after: avoid; text-align: left; }
        table { width: 100%; border-collapse: collapse; margin: 10pt 0; }
        td, th { border: 1px solid #cbd5e1; padding: 5pt 7pt; }
        img { max-width: 100%; height: auto; }
        ${dropCaps ? ".np-chapter p:first-of-type::first-letter { float:left; font-size:3em; line-height:0.85; padding-right:7px; font-weight:700; }" : ""}
      </style></head><body>${resolvedSource.html}<script>setTimeout(()=>window.print(),350);</script></body></html>`);
    w.document.close();
  }, [dropCaps, fontFamily, fontSizePt, lineHeight, margin.css, resolvedSource.html, resolvedSource.title, runningHeader, trim.cssSize]);

  const handleExportEpub = useCallback(async () => {
    try {
      const file = await buildValidEpub3File(
        resolvedSource.title,
        project.author || "NekoFolio Author",
        resolvedSource.chapters
      );
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      emitCuteToast("success", `Exported ${file.name} (EPUB 3.3) ✓`);
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "EPUB export failed");
    }
  }, [project.author, resolvedSource.chapters, resolvedSource.title]);

  const handleSendToReader = useCallback(async () => {
    try {
      const file = await buildValidEpub3File(
        resolvedSource.title,
        project.author || "NekoFolio Author",
        resolvedSource.chapters
      );
      onOpenInNekoReader(file);
    } catch {
      onOpenInNekoReader();
    }
  }, [onOpenInNekoReader, project.author, resolvedSource.chapters, resolvedSource.title]);

  // Support Topbar Save / Publish shortcuts
  useEffect(() => {
    const onSave = () => handlePrintPdf();
    const onSaveAs = () => void handleExportEpub();
    window.addEventListener("inkwell:press-save", onSave);
    window.addEventListener("inkwell:press-save-as", onSaveAs);
    return () => {
      window.removeEventListener("inkwell:press-save", onSave);
      window.removeEventListener("inkwell:press-save-as", onSaveAs);
    };
  }, [handleExportEpub, handlePrintPdf]);

  const handleImportHtmlOrText = async (file: File) => {
    const txt = await file.text();
    const lower = file.name.toLowerCase();
    const html =
      lower.endsWith(".html") || lower.endsWith(".htm")
        ? txt
        : txt
            .split(/\n{2,}/)
            .map((p) => `<p>${escapeXmlText(p).replace(/\n/g, "<br/>")}</p>`)
            .join("\n");
    setImportedDoc({ title: file.name.replace(/\.[^.]+$/, ""), html });
    setRunningHeader(file.name.replace(/\.[^.]+$/, ""));
    emitCuteToast("success", `Loaded "${file.name}" into NekoPress ✓`);
  };

  return (
    <section className="nf-press-app" aria-label="NekoPress Book Typesetting Studio">
      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <BookMarked size={16} style={{ color: "#7c3aed" }} />
          <strong>NekoPress</strong>
          <span className="nf-suite-badge" style={{ background: "rgba(124,58,237,0.14)", color: "#7c3aed" }}>
            Book Print Studio
          </span>
          <select
            className="ribbon-select"
            value={importedDoc ? "__imported__" : sourceScope}
            onChange={(e) => {
              if (e.target.value !== "__imported__") {
                setImportedDoc(null);
                setSourceScope(e.target.value);
              }
            }}
            title="Select Manuscript Source from NekoFolio Project"
          >
            {importedDoc && <option value="__imported__">Imported: {importedDoc.title}</option>}
            <option value="all">Entire Book Project ({visibleDocs.length} docs)</option>
            {visibleDocs.map((d) => (
              <option key={d.id} value={d.id}>
                Doc: {d.title || "Untitled"}
              </option>
            ))}
          </select>
        </div>

        <div className="nf-dd-controls">
          <label className="nf-dd-btn" style={{ cursor: "pointer" }} title="Import HTML, Markdown or TXT to Typeset">
            <Upload size={13} /> Import File
            <input
              type="file"
              accept=".html,.htm,.md,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportHtmlOrText(f);
                e.currentTarget.value = "";
              }}
            />
          </label>
          <button
            type="button"
            className={`nf-dd-btn ${spreadMode ? "active" : ""}`}
            onClick={() => setSpreadMode((v) => !v)}
            title="Toggle Single Page / 2-Page Book Spread"
          >
            {spreadMode ? <Columns2 size={13} /> : <Square size={12} />} {spreadMode ? "2-Page Spread" : "Single Page"}
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => void renderBookProof()}
            title="Re-paginate Book Proof"
          >
            <RefreshCw size={13} className={loading ? "nf-spin" : ""} /> Refresh
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => void handleSendToReader()}
            title="Compile to EPUB 3.3 & open in NekoReader"
          >
            <BookOpen size={13} /> Open in NekoReader
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => void handleExportEpub()}>
            <Download size={13} /> Export EPUB
          </button>
          <button type="button" className="nf-dd-btn primary" onClick={handlePrintPdf}>
            <Printer size={13} /> Print / Save Book PDF
          </button>
          <button type="button" className="nf-dd-btn" onClick={onExitToFolio}>
            <FileText size={12} /> NekoFolio
          </button>
        </div>
      </header>

      <div className="nf-press-body">
        {/* Left Typesetting Controls Sidebar */}
        <aside className="nf-press-sidebar">
          <div className="nf-press-group">
            <h4>📐 Trim Size &amp; Margins</h4>
            <label>
              Book Trim Size
              <select value={trimId} onChange={(e) => setTrimId(e.target.value)}>
                {TRIM_PRESETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Margin Preset
              <select value={marginId} onChange={(e) => setMarginId(e.target.value)}>
                {Object.entries(MARGIN_PRESETS).map(([id, m]) => (
                  <option key={id} value={id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="nf-press-group">
            <h4>🔤 Book Typography</h4>
            <label>
              Body Font
              <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
                <option value="Pyidaungsu">Pyidaungsu (Myanmar + EN)</option>
                <option value="Noto Sans Myanmar">Noto Sans Myanmar</option>
                <option value="Padauk">Padauk</option>
                <option value="EB Garamond">EB Garamond (Classic Serif)</option>
                <option value="Lora">Lora Editorial</option>
                <option value="Charter">Charter Book</option>
              </select>
            </label>
            <label>
              Font Size ({fontSizePt} pt)
              <input
                type="range"
                min={9}
                max={14}
                step={0.5}
                value={fontSizePt}
                onChange={(e) => setFontSizePt(Number(e.target.value))}
              />
            </label>
            <label>
              Line Leading ({lineHeight.toFixed(2)}×)
              <input
                type="range"
                min={1.35}
                max={2.1}
                step={0.05}
                value={lineHeight}
                onChange={(e) => setLineHeight(Number(e.target.value))}
              />
            </label>
            <label className="nf-press-check">
              <input
                type="checkbox"
                checked={dropCaps}
                onChange={(e) => setDropCaps(e.target.checked)}
              />
              Chapter Drop Caps
            </label>
          </div>

          <div className="nf-press-group">
            <h4>📑 Running Headers &amp; Scope</h4>
            <label>
              Header Title
              <input
                type="text"
                value={runningHeader}
                onChange={(e) => setRunningHeader(e.target.value)}
                placeholder="Book Running Header"
              />
            </label>
            <label>
              Page Numbers
              <select
                value={pageNumStyle}
                onChange={(e) => setPageNumStyle(e.target.value as "arabic" | "myanmar" | "none")}
              >
                <option value="arabic">Arabic (1, 2, 3)</option>
                <option value="myanmar">Myanmar (၁, ၂, ၃)</option>
                <option value="none">Hide Numbers</option>
              </select>
            </label>
            <label>
              Pagination Engine
              <select
                value={engineMode}
                onChange={(e) => setEngineMode(e.target.value as "pagedjs" | "instant")}
              >
                <option value="pagedjs">Paged.js CSS Paged Media</option>
                <option value="instant">Instant Book Sheets (Ultra-Fast)</option>
              </select>
            </label>
            <label>
              Proof Length ({slicedData.totalWords.toLocaleString()} words)
              <select
                value={proofScope}
                onChange={(e) => setProofScope(e.target.value as "fast" | "medium" | "full")}
              >
                <option value="fast">Fast Proof (First ~4,500 words)</option>
                <option value="medium">Extended (~15,000 words)</option>
                <option value="full">Full Manuscript (All Words)</option>
              </select>
            </label>
            <label>
              Stage Zoom ({Math.round(zoom * 100)}%)
              <input
                type="range"
                min={0.45}
                max={1.15}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="nf-press-status-card">
            <Sparkles size={13} />
            <div>
              <strong>{loading ? "Paginating Book…" : `${pageCount} Print Page${pageCount === 1 ? "" : "s"}`}</strong>
              <span>{engineStatus}</span>
              {slicedData.truncated && (
                <small>
                  Showing fast proof subset for instant speed — switch Proof Length to Full Manuscript or click Print Book PDF for all {slicedData.totalWords.toLocaleString()} words.
                </small>
              )}
            </div>
          </div>
        </aside>

        {/* Main Paginated Book Proof Desk */}
        <div className="nf-press-stage">
          <div
            className={`nf-press-canvas-wrap ${spreadMode ? "spread" : "single"}`}
            style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
          >
            {/* Paged.js live target */}
            <div
              ref={pagedMountRef}
              className={`nf-press-paged-host ${spreadMode ? "spread" : "single"}`}
              style={{ display: fallbackSheets.length > 0 ? "none" : "block" }}
            />

            {/* Instant / Safe Book Sheet Renderer */}
            {fallbackSheets.length > 0 && (
              <div className={`nf-press-sheet-grid ${spreadMode ? "spread" : "single"}`}>
                {fallbackSheets.map((sheetHtml, idx) => (
                  <article
                    key={idx}
                    className="nf-press-sheet"
                    style={{
                      width: trim.widthPx,
                      minHeight: trim.heightPx,
                      padding: margin.padPx,
                      fontFamily: `"${fontFamily}", "Noto Sans Myanmar", "Padauk", Georgia, serif`,
                      fontSize: `${fontSizePt}pt`,
                      lineHeight,
                    }}
                  >
                    <header className="nf-press-sheet-head">{runningHeader || resolvedSource.title}</header>
                    <div
                      className={`nf-press-sheet-content ${dropCaps && idx === 0 ? "drop-caps" : ""}`}
                      dangerouslySetInnerHTML={{ __html: sheetHtml }}
                    />
                    {pageNumStyle !== "none" && (
                      <footer className="nf-press-sheet-foot">
                        {pageNumStyle === "myanmar"
                          ? `${toBurmeseNum(idx + 1)} / ${toBurmeseNum(fallbackSheets.length)}`
                          : `${idx + 1} / ${fallbackSheets.length}`}
                      </footer>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
