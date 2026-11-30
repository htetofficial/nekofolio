import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ScanText,
  FileUp,
  PlusCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
  GripVertical,
  Search,
  ExternalLink,
} from "lucide-react";
import { fetchUrlAsDocument, isTauriRuntime, runTesseractOcr } from "../services/bridge";
import { runWebOfflineOcr } from "../services/webOfflineOcr";

let pdfJsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

/**
 * Lazy-load PDF.js 6.5.438 LEGACY build on demand ONLY when the user opens a PDF.
 * - Never blocks or bloats Core Studio startup.
 * - Uses pdfjs-dist/legacy/build/pdf.mjs + legacy worker, which bundle core-js polyfills
 *   for Safari/iPadOS 15–18 (Map.getOrInsertComputed, Math.sumPrecise, URL.parse,
 *   Promise.withResolvers, Uint8Array.fromBase64/toBase64, AbortSignal.any).
 */
async function loadPdfJsCompat(): Promise<typeof import("pdfjs-dist")> {
  if (!pdfJsPromise) {
    pdfJsPromise = (async () => {
      const [pdfMod, workerUrlMod] = await Promise.all([
        import("pdfjs-dist/legacy/build/pdf.mjs"),
        import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
      ]);
      const lib = pdfMod as unknown as typeof import("pdfjs-dist");
      lib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
      return lib;
    })().catch((err) => {
      pdfJsPromise = null;
      throw err;
    });
  }
  return pdfJsPromise;
}

interface ToolsPanelProps {
  onInsertMarkdown: (snippet: string) => void;
}

export function ToolsPanel({ onInsertMarkdown }: ToolsPanelProps) {
  const isDesktop = isTauriRuntime();
  const [imagePath, setImagePath] = useState("");
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrProgress, setOcrProgress] = useState<string>("");
  const [ocrLang, setOcrLang] = useState("mya+eng");
  const [ocrText, setOcrText] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfName, setPdfName] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageText, setPageText] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Web Search & Drag-Drop Clip state
  const [webQuery, setWebQuery] = useState("");
  const [webBusy, setWebBusy] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);
  const [webClips, setWebClips] = useState<
    { title: string; snippet: string; url: string }[]
  >([]);

  const runWebSearch = async () => {
    const q = webQuery.trim();
    if (!q) return;
    setWebBusy(true);
    setWebError(null);
    try {
      if (/^https?:\/\//i.test(q)) {
        const res = await fetchUrlAsDocument(q);
        const textOnly = res.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        setWebClips([
          {
            title: res.title || q,
            snippet: textOnly.slice(0, 320),
            url: res.url,
          },
        ]);
      } else {
        const api = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&utf8=1&format=json&origin=*&srlimit=6`;
        const resp = await fetch(api);
        if (!resp.ok) throw new Error(`Search failed (${resp.status})`);
        const data = (await resp.json()) as {
          query?: { search?: { title: string; snippet: string; pageid: number }[] };
        };
        const hits = (data.query?.search ?? []).map((item) => ({
          title: item.title,
          snippet: item.snippet.replace(/<[^>]+>/g, "").trim(),
          url: `https://en.wikipedia.org/?curid=${item.pageid}`,
        }));
        if (hits.length === 0) {
          setWebClips([
            {
              title: `Web Search: ${q}`,
              snippet: `Open external browser results for "${q}" or drag snippets back here.`,
              url: `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
            },
          ]);
        } else {
          setWebClips(hits);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setWebError(
        /load failed|failed to fetch|networkerror/i.test(msg)
          ? "Web search ချိတ်ဆက်မရပါ — Offline ဖြစ်နေ သို့မဟုတ် CORS ကန့်သတ်ထားပါသည် (အင်တာနက်ချိတ်ဆက်ပြီး ထပ်စမ်းကြည့်ပါ)။"
          : msg || "Web search unavailable offline"
      );
    } finally {
      setWebBusy(false);
    }
  };

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    void (async () => {
      const page = await pdfDoc.getPage(pageNum);
      if (cancelled) return;
      const viewport = page.getViewport({ scale: 1.1 });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      const content = await page.getTextContent();
      const extracted = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .trim();
      if (!cancelled) setPageText(extracted);
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum]);

  const handleOcr = async () => {
    if (!ocrFile && !imagePath.trim()) return;
    setOcrBusy(true);
    setOcrError(null);
    setOcrProgress("");
    try {
      if (ocrFile) {
        const text = await runWebOfflineOcr(ocrFile, ocrLang, (status, pct) => {
          setOcrProgress(`${status} (${pct}%)`);
        });
        setOcrText(text || "(No text detected in image)");
      } else if (isDesktop) {
        const text = await runTesseractOcr(imagePath.trim(), ocrLang);
        setOcrText(text);
      } else {
        setOcrError("Please choose an image file or camera photo to run 100% Offline OCR.");
      }
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setOcrBusy(false);
      setOcrProgress("");
    }
  };

  const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfBusy(true);
    setPdfError(null);
    try {
      const pdfjsLib = await loadPdfJsCompat();
      const data = await file.arrayBuffer();
      const loaded = await pdfjsLib.getDocument({ data }).promise;
      setPdfDoc(loaded);
      setPdfName(file.name);
      setTotalPages(loaded.numPages);
      setPageNum(1);
    } catch (err) {
      setPdfDoc(null);
      setPdfError(
        err instanceof Error
          ? `PDF reader error: ${err.message}`
          : "Could not open PDF on this browser."
      );
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <ScanText size={16} />
          <span>OCR & PDF.js Reader</span>
        </div>
      </div>

      <div className="ai-controls">
        <label className="secondary-btn pdf-upload-btn">
          <FileUp size={14} />
          <span>{ocrFile ? ocrFile.name : "Pick Image / Photo for Offline OCR…"}</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setOcrFile(f);
              setOcrError(null);
            }}
            hidden
          />
        </label>

        {isDesktop && (
          <label className="field-label">
            Or Desktop Image Path (Tesseract CLI)
            <input
              className="text-input"
              type="text"
              value={imagePath}
              onChange={(e) => {
                setImagePath(e.target.value);
                if (e.target.value.trim()) setOcrFile(null);
              }}
              placeholder="/Users/htet/Desktop/page.png"
            />
          </label>
        )}

        <label className="field-label">
          OCR Language (100% Offline Cached)
          <select
            value={ocrLang}
            onChange={(e) => setOcrLang(e.target.value)}
          >
            <option value="mya+eng">Burmese + English (mya+eng)</option>
            <option value="eng">English (eng)</option>
            <option value="mya">Burmese (mya)</option>
          </select>
        </label>

        <button
          type="button"
          className="primary-btn"
          onClick={handleOcr}
          disabled={ocrBusy || (!ocrFile && !imagePath.trim())}
        >
          {ocrBusy ? (ocrProgress || "Scanning offline…") : "Extract Text (100% Offline OCR)"}
        </button>
      </div>

      {ocrError && (
        <div className="ai-error">
          <AlertCircle size={14} />
          <span>{ocrError}</span>
        </div>
      )}

      {ocrText && (
        <div className="diff-card">
          <div className="diff-header">
            <span>Extracted Text</span>
            <button
              type="button"
              className="accept-btn"
              onClick={() => onInsertMarkdown(`\n\n${ocrText}\n`)}
            >
              <PlusCircle size={12} /> Insert
            </button>
          </div>
          <div className="diff-body">{ocrText}</div>
        </div>
      )}

      <div className="pdf-section">
        <div className="cat-header">
          <span>Mozilla PDF.js Viewer</span>
        </div>
        <label className="secondary-btn pdf-upload-btn">
          <FileUp size={14} />
          <span>{pdfBusy ? "Loading PDF.js…" : pdfName || "Open Local PDF…"}</span>
          <input
            type="file"
            accept="application/pdf"
            disabled={pdfBusy}
            onChange={(e) => void handlePdfSelect(e)}
            hidden
          />
        </label>

        {pdfError && (
          <div className="ai-error">
            <AlertCircle size={14} />
            <span>{pdfError}</span>
          </div>
        )}

        {pdfDoc && (
          <>
            <div className="pdf-nav">
              <button
                type="button"
                className="icon-btn"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
              </button>
              <span>
                Page {pageNum} / {totalPages}
              </span>
              <button
                type="button"
                className="icon-btn"
                disabled={pageNum >= totalPages}
                onClick={() => setPageNum((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight size={14} />
              </button>
              {pageText && (
                <button
                  type="button"
                  className="accept-btn"
                  onClick={() => onInsertMarkdown(`\n\n${pageText}\n`)}
                  title="Extract text from this PDF page into manuscript"
                >
                  <FileText size={11} /> Extract
                </button>
              )}
            </div>
            <div className="pdf-canvas-wrap">
              <canvas ref={canvasRef} className="pdf-canvas" />
            </div>
          </>
        )}
      </div>

      <div className="pdf-section">
        <div className="cat-header">
          <span><Globe size={12} /> Web Search &amp; Drag-Drop Research</span>
        </div>
        <div className="mm-input-row">
          <input
            className="text-input"
            value={webQuery}
            onChange={(e) => setWebQuery(e.target.value)}
            placeholder="Search Wikipedia or paste https://..."
            onKeyDown={(e) => {
              if (e.key === "Enter") void runWebSearch();
            }}
          />
          <button
            type="button"
            className="primary-btn"
            disabled={webBusy || !webQuery.trim()}
            onClick={() => void runWebSearch()}
          >
            <Search size={12} />
          </button>
        </div>
        {webError && <div className="ai-error">{webError}</div>}
        <p className="panel-note" style={{ marginTop: 6 }}>
          Drag any card below—or highlight text/links in Safari or Chrome and drop straight onto your canvas.
        </p>
        <div className="web-clips-list">
          {webClips.map((clip, i) => {
            const snippetHtml = `<blockquote><p><strong>${clip.title}</strong> — ${clip.snippet}</p><p><small>Source: <a href="${clip.url}">${clip.url}</a></small></p></blockquote>`;
            return (
              <div
                key={`${clip.url}-${i}`}
                className="dict-entry-card web-clip-card"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-inkwell-snippet", snippetHtml);
                  e.dataTransfer.setData("text/uri-list", clip.url);
                  e.dataTransfer.setData("text/plain", `${clip.title}: ${clip.snippet} (${clip.url})`);
                }}
                title="Drag this research clip directly into the document"
              >
                <div className="dict-entry-head">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <GripVertical size={12} /> {clip.title}
                  </strong>
                  <a href={clip.url} target="_blank" rel="noreferrer" className="mini-chip">
                    <ExternalLink size={10} />
                  </a>
                </div>
                <div className="dict-def-body">{clip.snippet}</div>
                <div className="dict-entry-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() =>
                      onInsertMarkdown(
                        `\n> **${clip.title}** — ${clip.snippet}\n> *Source:* [${clip.url}](${clip.url})\n`
                      )
                    }
                  >
                    <PlusCircle size={11} /> Insert Citation Clip
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
