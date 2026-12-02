import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Printer,
  Upload,
  X,
  List,
  Sparkles,
} from "lucide-react";
import type { FoliateViewElement } from "foliate-js/view.js";
import { sanitizeDocumentHtml, safeLoadZipArchive } from "../services/securityGuard";
import { emitCuteToast } from "./CuteFeedback";

export type PublishingViewerTab = "paged" | "foliate";

interface BookReaderAndPagedModalProps {
  open: boolean;
  initialTab?: PublishingViewerTab;
  docTitle: string;
  author: string;
  docHtml: string;
  onClose: () => void;
}

const TRIM_SIZES: Record<string, { label: string; cssSize: string; margin: string }> = {
  a4: { label: "A4 (210 × 297 mm)", cssSize: "210mm 297mm", margin: "20mm 18mm" },
  letter: { label: "US Letter (8.5 × 11 in)", cssSize: "8.5in 11in", margin: "0.85in" },
  trade6x9: { label: "Book 6 × 9 in (Trade)", cssSize: "6in 9in", margin: "0.7in 0.65in" },
  novel55x85: { label: "Novel 5.5 × 8.5 in", cssSize: "5.5in 8.5in", margin: "0.65in 0.6in" },
  a5: { label: "A5 Booklet (148 × 210 mm)", cssSize: "148mm 210mm", margin: "14mm" },
};

function escXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function buildManuscriptPreviewEpubFile(
  title: string,
  author: string,
  cleanHtml: string
): Promise<File> {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const uid = `urn:uuid:nekofolio-${Date.now()}`;
  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">${uid}</dc:identifier>
    <dc:title>${escXml(title || "Untitled Manuscript")}</dc:title>
    <dc:creator>${escXml(author || "NekoFolio Author")}</dc:creator>
    <dc:language>my</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="ch1"/>
  </spine>
</package>`
  );
  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Table of Contents</title></head>
<body><nav epub:type="toc"><h1>Contents</h1><ol><li><a href="chapter1.xhtml">${escXml(title || "Chapter 1")}</a></li></ol></nav></body>
</html>`
  );
  // Make safe XHTML self-closing tags for br/hr/img
  const xhtmlBody = cleanHtml
    .replace(/<br\s*>/gi, "<br/>")
    .replace(/<hr\s*>/gi, "<hr/>")
    .replace(/<img\b([^>]*)>/gi, (_m, attrs: string) =>
      attrs.trim().endsWith("/") ? `<img${attrs}>` : `<img${attrs}/>`
    );
  zip.file(
    "OEBPS/chapter1.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8"/>
  <title>${escXml(title || "Manuscript")}</title>
  <style>
    body { font-family: "Pyidaungsu","Noto Sans Myanmar",Georgia,serif; line-height: 1.8; margin: 1.4em; }
    h1, h2, h3 { line-height: 1.35; }
    table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    td, th { border: 1px solid #cbd5e1; padding: 6px 8px; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body><h1>${escXml(title || "Untitled Manuscript")}</h1>${xhtmlBody}</body>
</html>`
  );
  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  return new File([blob], `${(title || "manuscript").replace(/\s+/g, "-")}.epub`, {
    type: "application/epub+zip",
  });
}

export function BookReaderAndPagedModal({
  open,
  initialTab = "paged",
  docTitle,
  author,
  docHtml,
  onClose,
}: BookReaderAndPagedModalProps) {
  const [tab, setTab] = useState<PublishingViewerTab>(initialTab);
  // Paged.js state
  const [trimId, setTrimId] = useState<string>("trade6x9");
  const [pagedZoom, setPagedZoom] = useState<number>(0.78);
  const [pagedLoading, setPagedLoading] = useState(false);
  const [pagedCount, setPagedCount] = useState<number>(0);
  const [pagedError, setPagedError] = useState<string | null>(null);
  const pagedMountRef = useRef<HTMLDivElement | null>(null);

  // Foliate-js state
  const [foliateBookTitle, setFoliateBookTitle] = useState<string>("");
  const [foliateToc, setFoliateToc] = useState<Array<{ label: string; href: string }>>([]);
  const [showToc, setShowToc] = useState(true);
  const [readerTheme, setReaderTheme] = useState<"paper" | "sepia" | "night">("paper");
  const [readerFontPx, setReaderFontPx] = useState<number>(17);
  const [foliateBusy, setFoliateBusy] = useState(false);
  const [foliateError, setFoliateError] = useState<string | null>(null);
  const [foliateProgress, setFoliateProgress] = useState<string>("");
  const foliateHostRef = useRef<HTMLDivElement | null>(null);
  const foliateViewRef = useRef<FoliateViewElement | null>(null);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  // --- 1. Render Live Paginated Book Proof with Paged.js ---
  const renderPagedPreview = useCallback(async () => {
    const mount = pagedMountRef.current;
    if (!mount) return;
    setPagedLoading(true);
    setPagedError(null);
    mount.innerHTML = "";
    try {
      const { Previewer } = await import("pagedjs");
      const safeHtml = sanitizeDocumentHtml(docHtml || "<p>Start writing to preview paginated pages.</p>");
      const trim = TRIM_SIZES[trimId] || TRIM_SIZES.trade6x9;
      const css = `
        @page {
          size: ${trim.cssSize};
          margin: ${trim.margin};
          @top-center {
            content: "${(docTitle || "NekoFolio Manuscript").replace(/"/g, "'")}";
            font-size: 9pt;
            color: #64748b;
            font-family: "Pyidaungsu", "Noto Sans Myanmar", Georgia, serif;
          }
          @bottom-center {
            content: counter(page) " / " counter(pages);
            font-size: 9.5pt;
            color: #475569;
          }
        }
        body {
          font-family: "Pyidaungsu", "Noto Sans Myanmar", "Georgia", serif;
          font-size: 11pt;
          line-height: 1.75;
          color: #0f172a;
        }
        h1, h2, h3 { break-after: avoid; page-break-after: avoid; }
        table, figure, blockquote { break-inside: avoid; }
        table { width: 100%; border-collapse: collapse; margin: 10pt 0; }
        td, th { border: 1px solid #cbd5e1; padding: 5pt 7pt; }
        img { max-width: 100%; height: auto; }
      `;
      const fragment = document.createElement("div");
      fragment.innerHTML = `<article class="nf-paged-doc"><h1 style="margin-top:0">${escXml(docTitle || "Untitled Manuscript")}</h1>${safeHtml}</article>`;
      const previewer = new Previewer();
      const flow = await previewer.preview(fragment, [{ [window.location.href]: css }], mount);
      setPagedCount(flow?.total || mount.querySelectorAll(".pagedjs_page").length || 1);
    } catch (err) {
      setPagedError(err instanceof Error ? err.message : "Paged.js layout failed");
    } finally {
      setPagedLoading(false);
    }
  }, [docHtml, docTitle, trimId]);

  useEffect(() => {
    if (!open || tab !== "paged") return;
    const t = window.setTimeout(() => void renderPagedPreview(), 80);
    return () => window.clearTimeout(t);
  }, [open, tab, renderPagedPreview]);

  const handlePrintPagedBook = () => {
    const mount = pagedMountRef.current;
    if (!mount) return;
    const w = window.open("", "_blank");
    if (!w) {
      emitCuteToast("info", "Allow pop-ups to print Paged.js book proof");
      return;
    }
    const trim = TRIM_SIZES[trimId] || TRIM_SIZES.trade6x9;
    const safeHtml = sanitizeDocumentHtml(docHtml || "");
    w.document.write(`<!doctype html><html><head><title>${escXml(docTitle || "Book Proof")}</title>
      <style>
        @page { size: ${trim.cssSize}; margin: ${trim.margin}; }
        body { font-family: "Pyidaungsu","Noto Sans Myanmar",Georgia,serif; font-size: 11pt; line-height: 1.75; color:#0f172a; }
        table { width:100%; border-collapse:collapse; } td,th { border:1px solid #cbd5e1; padding:5pt; }
        img { max-width:100%; height:auto; }
      </style></head><body><h1>${escXml(docTitle || "Untitled")}</h1>${safeHtml}<script>setTimeout(()=>window.print(),350);</script></body></html>`);
    w.document.close();
  };

  // --- 2. Open EPUB / E-Book inside Foliate-js (<foliate-view>) ---
  const applyFoliateStyles = useCallback(
    (view: FoliateViewElement | null) => {
      if (!view?.renderer?.setStyles) return;
      const bg =
        readerTheme === "night" ? "#0f172a" : readerTheme === "sepia" ? "#fbf5e6" : "#ffffff";
      const fg =
        readerTheme === "night" ? "#e2e8f0" : readerTheme === "sepia" ? "#3b2f1e" : "#0f172a";
      view.renderer.setStyles(`
        html, body {
          background: ${bg} !important;
          color: ${fg} !important;
          font-family: "Pyidaungsu", "Noto Sans Myanmar", Georgia, serif !important;
          font-size: ${readerFontPx}px !important;
          line-height: 1.8 !important;
        }
        a { color: #3b82f6 !important; }
      `);
    },
    [readerFontPx, readerTheme]
  );

  useEffect(() => {
    applyFoliateStyles(foliateViewRef.current);
  }, [applyFoliateStyles]);

  const openBookInFoliate = useCallback(
    async (file: File) => {
      setFoliateBusy(true);
      setFoliateError(null);
      try {
        // ZIP-bomb & path-traversal check for ZIP-based eBooks (.epub / .cbz)
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".epub") || lower.endsWith(".cbz")) {
          await safeLoadZipArchive(file, { maxArchiveBytes: 90 * 1024 * 1024 });
        }
        await import("foliate-js/view.js");
        const host = foliateHostRef.current;
        if (!host) return;
        if (foliateViewRef.current) {
          try {
            foliateViewRef.current.close();
          } catch {
            // ignore
          }
          foliateViewRef.current.remove();
          foliateViewRef.current = null;
        }
        const view = document.createElement("foliate-view") as FoliateViewElement;
        view.style.width = "100%";
        view.style.height = "100%";
        view.style.display = "block";
        host.innerHTML = "";
        host.appendChild(view);
        foliateViewRef.current = view;

        view.addEventListener("relocate", (ev: Event) => {
          const detail = (ev as CustomEvent<{ fraction?: number }>).detail;
          if (typeof detail?.fraction === "number") {
            setFoliateProgress(`${Math.round(detail.fraction * 100)}%`);
          }
        });

        await view.open(file);
        await view.goTo(0);
        applyFoliateStyles(view);

        const rawTitle = view.book?.metadata?.title;
        const resolvedTitle =
          typeof rawTitle === "string"
            ? rawTitle
            : rawTitle && typeof rawTitle === "object"
            ? Object.values(rawTitle)[0] || file.name
            : file.name;
        setFoliateBookTitle(resolvedTitle);
        const flatToc: Array<{ label: string; href: string }> = [];
        for (const item of view.book?.toc || []) {
          flatToc.push({ label: item.label || "Section", href: item.href });
          for (const sub of item.subitems || []) {
            flatToc.push({ label: `  · ${sub.label || "Sub"}`, href: sub.href });
          }
        }
        setFoliateToc(flatToc);
      } catch (err) {
        setFoliateError(err instanceof Error ? err.message : "Could not open e-book file");
      } finally {
        setFoliateBusy(false);
      }
    },
    [applyFoliateStyles]
  );

  const handlePreviewCurrentAsEpub = useCallback(async () => {
    const clean = sanitizeDocumentHtml(docHtml || "<p>Empty document</p>");
    const epubFile = await buildManuscriptPreviewEpubFile(docTitle, author, clean);
    await openBookInFoliate(epubFile);
  }, [author, docHtml, docTitle, openBookInFoliate]);

  // Auto-load current manuscript into Foliate when user switches to Foliate tab with no book loaded
  useEffect(() => {
    if (open && tab === "foliate" && !foliateViewRef.current && !foliateBusy) {
      void handlePreviewCurrentAsEpub();
    }
  }, [open, tab, foliateBusy, handlePreviewCurrentAsEpub]);

  // Clean up foliate view on close
  useEffect(() => {
    if (!open && foliateViewRef.current) {
      try {
        foliateViewRef.current.close();
      } catch {
        // ignore
      }
      foliateViewRef.current.remove();
      foliateViewRef.current = null;
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="nf-pub-modal-backdrop" onClick={onClose} role="dialog" aria-label="Book Print Proof & E-Reader Studio">
      <div className="nf-pub-modal-shell" onClick={(e) => e.stopPropagation()}>
        <header className="nf-pub-modal-head">
          <div className="nf-pub-modal-tabs">
            <button
              type="button"
              className={tab === "paged" ? "active" : ""}
              onClick={() => setTab("paged")}
            >
              <FileText size={14} /> Paged.js Book Print Proof
            </button>
            <button
              type="button"
              className={tab === "foliate" ? "active" : ""}
              onClick={() => setTab("foliate")}
            >
              <BookOpen size={14} /> Foliate-js E-Book Reader (.epub / .cbz / .fb2)
            </button>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>

        {tab === "paged" ? (
          <div className="nf-pub-body">
            <div className="nf-pub-toolbar">
              <label>
                Trim Size:
                <select value={trimId} onChange={(e) => setTrimId(e.target.value)}>
                  {Object.entries(TRIM_SIZES).map(([id, info]) => (
                    <option key={id} value={id}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Zoom ({Math.round(pagedZoom * 100)}%):
                <input
                  type="range"
                  min={0.45}
                  max={1.2}
                  step={0.05}
                  value={pagedZoom}
                  onChange={(e) => setPagedZoom(Number(e.target.value))}
                />
              </label>
              <span className="nf-pub-stat">
                {pagedLoading ? "Paginating with Paged.js…" : `${pagedCount} print page${pagedCount === 1 ? "" : "s"}`}
              </span>
              <button type="button" className="nf-dd-btn primary" onClick={handlePrintPagedBook} style={{ marginLeft: "auto" }}>
                <Printer size={13} /> Print / Save Book PDF
              </button>
            </div>
            {pagedError && <div className="nf-pub-err">{pagedError}</div>}
            <div className="nf-paged-stage">
              <div
                ref={pagedMountRef}
                className="nf-paged-canvas"
                style={{ transform: `scale(${pagedZoom})`, transformOrigin: "top center" }}
              />
            </div>
          </div>
        ) : (
          <div className="nf-pub-body">
            <div className="nf-pub-toolbar">
              <label className="nf-dd-btn" style={{ cursor: "pointer" }}>
                <Upload size={13} /> Open EPUB / CBZ / FB2 / MOBI
                <input
                  type="file"
                  accept=".epub,.cbz,.fb2,.mobi,.azw3"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void openBookInFoliate(f);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                className="nf-dd-btn"
                onClick={() => void handlePreviewCurrentAsEpub()}
                title="Compile current NekoFolio manuscript as EPUB 3.3 and inspect in Foliate-js"
              >
                <Sparkles size={13} /> Preview My Manuscript
              </button>
              <button
                type="button"
                className={`nf-dd-btn ${showToc ? "active" : ""}`}
                onClick={() => setShowToc((v) => !v)}
              >
                <List size={13} /> TOC
              </button>
              <select
                value={readerTheme}
                onChange={(e) => setReaderTheme(e.target.value as "paper" | "sepia" | "night")}
                title="Reader Theme"
              >
                <option value="paper">Paper</option>
                <option value="sepia">Sepia</option>
                <option value="night">Night</option>
              </select>
              <label>
                Font {readerFontPx}px
                <input
                  type="range"
                  min={13}
                  max={26}
                  value={readerFontPx}
                  onChange={(e) => setReaderFontPx(Number(e.target.value))}
                />
              </label>
              <span className="nf-pub-stat" style={{ marginLeft: "auto" }}>
                {foliateBusy ? "Loading e-book…" : `${foliateBookTitle || "Foliate Reader"} ${foliateProgress ? `· ${foliateProgress}` : ""}`}
              </span>
            </div>
            {foliateError && <div className="nf-pub-err">{foliateError}</div>}
            <div className={`nf-foliate-split theme-${readerTheme}`}>
              {showToc && (
                <aside className="nf-foliate-toc">
                  <strong>Table of Contents</strong>
                  {foliateToc.length === 0 ? (
                    <span style={{ fontSize: 12, opacity: 0.65 }}>No chapters listed</span>
                  ) : (
                    foliateToc.map((item, idx) => (
                      <button
                        key={`${item.href}-${idx}`}
                        type="button"
                        onClick={() => void foliateViewRef.current?.goTo(item.href)}
                      >
                        {item.label}
                      </button>
                    ))
                  )}
                </aside>
              )}
              <div className="nf-foliate-viewport-wrap">
                <div ref={foliateHostRef} className="nf-foliate-host" />
                <div className="nf-foliate-nav">
                  <button type="button" className="nf-dd-btn" onClick={() => void foliateViewRef.current?.prev()}>
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <span>{foliateProgress || "0%"}</span>
                  <button type="button" className="nf-dd-btn" onClick={() => void foliateViewRef.current?.next()}>
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
