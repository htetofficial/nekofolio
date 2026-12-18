import { useEffect, useRef, useState } from "react";
import { DocumentEditor } from "@onlyoffice/document-editor-react";
import {
  FileText,
  Server,
  Cpu,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Download,
  AlertCircle,
} from "lucide-react";
import {
  base64ToUint8Array,
  isFullDesktopTauri,
  registerDocxForOnlyOffice,
  uint8ArrayToBase64,
  wordcraftGetDocInfo,
  wordcraftRenderPage,
} from "../services/bridge";
import {
  buildDocxBytesFromMarkdown,
  renderDocxWithPreview,
} from "../services/docxEngine";
import { buildDocxBytesFromHtml } from "../services/docxRoundTrip";
import type { PageLayoutConfig, SystemToolsStatus } from "../types/studio";

interface DocxOnlyOfficeViewProps {
  docId: string;
  docTitle: string;
  authorName: string;
  markdown: string;
  richHtml?: string;
  docxBase64?: string;
  sourceFilePath?: string;
  layout: PageLayoutConfig;
  fontFamily: string;
  onlyofficeUrl: string;
  tools: SystemToolsStatus;
  onChangeOnlyOfficeUrl: (url: string) => void;
  onSwitchBackToEditor: () => void;
}

type RenderEngineMode = "docx-preview" | "wordcraft" | "onlyoffice";

export function DocxOnlyOfficeView({
  docId,
  docTitle,
  authorName,
  markdown,
  richHtml,
  docxBase64,
  sourceFilePath,
  layout,
  fontFamily,
  onlyofficeUrl,
  tools,
  onChangeOnlyOfficeUrl,
  onSwitchBackToEditor,
}: DocxOnlyOfficeViewProps) {
  const [engine, setEngine] = useState<RenderEngineMode>(
    tools.wordcraft ? "wordcraft" : "docx-preview"
  );
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const wcRunIdRef = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // WordCraft CLI native state (single page OR all stacked physical pages)
  const [wcPage, setWcPage] = useState(1);
  const [wcTotalPages, setWcTotalPages] = useState(1);
  const [wcPngUrl, setWcPngUrl] = useState<string | null>(null);
  const [wcAllPagesMode, setWcAllPagesMode] = useState(true);
  const [wcAllPageUrls, setWcAllPageUrls] = useState<{ page: number; url: string }[]>([]);

  // ONLYOFFICE state
  const [ooDocUrl, setOoDocUrl] = useState<string | null>(null);
  const [ooServerInput, setOoServerInput] = useState(
    onlyofficeUrl || "http://localhost:8080"
  );
  const [ooKey, setOoKey] = useState(() => `${docId}-${Date.now()}`);

  useEffect(() => {
    setWcPage(1);
  }, [docId]);

  useEffect(() => {
    if (onlyofficeUrl) setOoServerInput(onlyofficeUrl);
  }, [onlyofficeUrl]);

  const getActiveDocxBytesAndB64 = async (): Promise<{
    bytes: Uint8Array;
    b64: string;
  }> => {
    if (docxBase64) {
      return { bytes: base64ToUint8Array(docxBase64), b64: docxBase64 };
    }
    const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdown || richHtml || "");
    const effectiveFont = fontFamily || (hasMy ? "Pyidaungsu" : "Calibri");
    const bytes = richHtml?.trim()
      ? await buildDocxBytesFromHtml(richHtml, {
          title: docTitle || "Document",
          author: authorName || "Author",
          layout,
          fontFamily: effectiveFont,
          myanmarFontFamily: hasMy ? "Pyidaungsu" : effectiveFont,
        })
      : await buildDocxBytesFromMarkdown(
          markdown,
          docTitle || "Document",
          authorName || "Author",
          layout,
          effectiveFont
        );
    return { bytes, b64: uint8ArrayToBase64(bytes) };
  };

  const renderClientPreview = async () => {
    const el = previewContainerRef.current;
    if (!el) return;
    setBusy(true);
    setError(null);
    try {
      const { bytes } = await getActiveDocxBytesAndB64();
      await renderDocxWithPreview(bytes, el);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to render DOCX preview");
    } finally {
      setBusy(false);
    }
  };

  const renderWordCraftEngine = async (page = wcPage, showAll = wcAllPagesMode) => {
    if (!tools.wordcraft) {
      setError(
        "wordcraft-cli engine binary not detected in this runtime. Switch to OOXML Layout or bundle wordcraft-cli."
      );
      return;
    }
    const runId = ++wcRunIdRef.current;
    setBusy(true);
    setError(null);
    try {
      const { b64 } = await getActiveDocxBytesAndB64();
      if (runId !== wcRunIdRef.current) return;
      const srcB64 = docxBase64 ? docxBase64 : b64;
      const info = await wordcraftGetDocInfo(srcB64, sourceFilePath);
      if (runId !== wcRunIdRef.current) return;
      const total =
        info && typeof info.pages === "number" && info.pages > 0 ? info.pages : 1;
      setWcTotalPages(total);
      const safePage = Math.min(total, Math.max(1, page));
      if (showAll) {
        const cap = Math.min(total, 20);
        const list: { page: number; url: string }[] = [];
        for (let p = 1; p <= cap; p++) {
          if (runId !== wcRunIdRef.current) return;
          const url = await wordcraftRenderPage(p, srcB64, sourceFilePath);
          list.push({ page: p, url });
        }
        if (runId !== wcRunIdRef.current) return;
        setWcAllPageUrls(list);
        if (list[0]) setWcPngUrl(list[0].url);
      } else {
        const img = await wordcraftRenderPage(safePage, srcB64, sourceFilePath);
        if (runId !== wcRunIdRef.current) return;
        setWcPngUrl(img);
      }
    } catch (err) {
      if (runId === wcRunIdRef.current) {
        setError(err instanceof Error ? err.message : "WordCraft render failed");
      }
    } finally {
      if (runId === wcRunIdRef.current) setBusy(false);
    }
  };

  const initOnlyOfficeBridge = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!isFullDesktopTauri()) {
        throw new Error(
          "Localhost .docx bridge requires NekoFolio macOS Desktop App."
        );
      }
      const { b64 } = await getActiveDocxBytesAndB64();
      const servedUrl = await registerDocxForOnlyOffice(docId, b64);
      setOoDocUrl(servedUrl);
      setOoKey(`${docId}-${Date.now()}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ONLYOFFICE Document Server bridge failed"
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (engine === "docx-preview") {
        void renderClientPreview();
      } else if (engine === "wordcraft") {
        void renderWordCraftEngine(wcPage);
      } else if (engine === "onlyoffice") {
        void initOnlyOfficeBridge();
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      wcRunIdRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, docId, docxBase64, markdown, richHtml, fontFamily]);

  const handleDownloadGeneratedDocx = async () => {
    try {
      const { bytes } = await getActiveDocxBytesAndB64();
      const blob = new Blob(
        [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
        {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(docTitle || "document").replace(/[<>:"/\\|?*\s]+/g, "_")}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download DOCX");
    }
  };

  return (
    <div className="docx-engine-shell">
      <div className="docx-engine-bar">
        <div className="docx-engine-tabs">
          <button
            type="button"
            className={`ribbon-pill-btn ${engine === "docx-preview" ? "active" : ""}`}
            onClick={() => setEngine("docx-preview")}
          >
            <FileText size={13} /> OOXML Layout (docx-preview)
          </button>
          <button
            type="button"
            className={`ribbon-pill-btn ${engine === "wordcraft" ? "active" : ""}`}
            onClick={() => setEngine("wordcraft")}
          >
            <Cpu size={13} /> WordCraft Rust Engine
          </button>
          <button
            type="button"
            className={`ribbon-pill-btn ${engine === "onlyoffice" ? "active" : ""}`}
            onClick={() => setEngine("onlyoffice")}
          >
            <Server size={13} /> ONLYOFFICE Document Server
          </button>
        </div>

        <div className="docx-engine-actions">
          {docxBase64 ? (
            <span className="collab-badge connected">Original OOXML Loaded</span>
          ) : (
            <span className="collab-badge">Live Compiled OOXML</span>
          )}
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => void handleDownloadGeneratedDocx()}
            title="Download Standard .docx"
          >
            <Download size={12} /> Save .docx
          </button>
          <button
            type="button"
            className="ribbon-pill-btn"
            onClick={() => {
              if (engine === "docx-preview") void renderClientPreview();
              else if (engine === "wordcraft") void renderWordCraftEngine(wcPage);
              else void initOnlyOfficeBridge();
            }}
          >
            <RefreshCw size={12} /> Refresh
          </button>
          <button
            type="button"
            className="ribbon-pill-btn active"
            onClick={onSwitchBackToEditor}
          >
            Edit in Writer
          </button>
        </div>
      </div>

      {error && (
        <div className="error-box" style={{ margin: "10px 14px 0" }}>
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {engine === "docx-preview" && (
        <div className="docx-preview-stage">
          {busy && <div className="wc-busy-pill">Rendering OOXML Pages…</div>}
          <div ref={previewContainerRef} className="docx-preview-mount" />
        </div>
      )}

      {engine === "wordcraft" && (
        <div className="docx-preview-stage">
          <div className="wc-render-controls">
            <button
              type="button"
              className={`ribbon-pill-btn ${wcAllPagesMode ? "active" : ""}`}
              disabled={busy}
              onClick={() => {
                const nextAll = !wcAllPagesMode;
                setWcAllPagesMode(nextAll);
                void renderWordCraftEngine(wcPage, nextAll);
              }}
            >
              {wcAllPagesMode ? "All Pages (Scroll)" : "Single Page Flip"}
            </button>
            {!wcAllPagesMode && (
              <button
                type="button"
                className="ribbon-pill-btn"
                disabled={wcPage <= 1 || busy}
                onClick={() => {
                  const next = Math.max(1, wcPage - 1);
                  setWcPage(next);
                  void renderWordCraftEngine(next, false);
                }}
              >
                <ChevronLeft size={13} /> Prev Page
              </button>
            )}
            <span>
              {wcTotalPages} {wcTotalPages === 1 ? "page" : "pages"} (WordCraft)
              {wcAllPagesMode && wcTotalPages > 20 ? " · Showing first 20 pages (switch to Single Page Flip for remaining)" : ""}
            </span>
            {!wcAllPagesMode && (
              <button
                type="button"
                className="ribbon-pill-btn"
                disabled={wcPage >= wcTotalPages || busy}
                onClick={() => {
                  const next = Math.min(wcTotalPages, wcPage + 1);
                  setWcPage(next);
                  void renderWordCraftEngine(next, false);
                }}
              >
                Next Page <ChevronRight size={13} />
              </button>
            )}
          </div>
          {wcAllPagesMode ? (
            wcAllPageUrls.length > 0 ? (
              <div className="wc-all-pages-stack">
                {wcAllPageUrls.map((pg) => (
                  <div key={pg.page} className="wc-page-sheet-wrap">
                    <div className="wc-page-frame">
                      <img src={pg.url} alt={`WordCraft Page ${pg.page}`} />
                    </div>
                    <div className="wc-page-badge">
                      Page {pg.page} of {wcTotalPages}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-hint">
                {busy ? "Rendering pages via storytold/wordcraft…" : "No rendered pages yet."}
              </p>
            )
          ) : wcPngUrl ? (
            <div className="wc-page-frame">
              <img src={wcPngUrl} alt={`WordCraft Page ${wcPage}`} />
            </div>
          ) : (
            <p className="empty-hint">
              {busy ? "Rendering via wordcraft-cli…" : "No rendered page yet."}
            </p>
          )}
        </div>
      )}

      {engine === "onlyoffice" && (
        <div className="onlyoffice-stage">
          <div className="oo-config-row">
            <span className="oo-label">ONLYOFFICE Document Server URL:</span>
            <input
              className="text-input"
              value={ooServerInput}
              onChange={(e) => setOoServerInput(e.target.value)}
              placeholder="http://localhost:8080"
            />
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onChangeOnlyOfficeUrl(ooServerInput.trim());
                void initOnlyOfficeBridge();
              }}
            >
              Connect & Load DOCX
            </button>
          </div>
          <div className="oo-hint">
            Docker quickstart: <code>docker run -itd -p 8080:80 onlyoffice/documentserver</code> · Local HTTP bridge URL: <code>{ooDocUrl || "initializing…"}</code>
          </div>
          {ooDocUrl && (onlyofficeUrl || ooServerInput) && (
            <div className="oo-editor-frame">
              <DocumentEditor
                id="onlyoffice-doc-editor"
                documentServerUrl={onlyofficeUrl || ooServerInput}
                config={{
                  document: {
                    fileType: "docx",
                    key: ooKey,
                    title: `${docTitle || "Document"}.docx`,
                    url: ooDocUrl,
                  },
                  documentType: "word",
                  editorConfig: {
                    mode: "view",
                    lang: "en",
                    callbackUrl: `${ooDocUrl.split("/docx/")[0]}/callback`,
                    user: {
                      id: "nekofolio-user",
                      name: authorName || "Author",
                    },
                  },
                  height: "100%",
                  width: "100%",
                }}
                onLoadComponentError={(_code, desc) =>
                  setError(
                    `ONLYOFFICE server unreachable at ${onlyofficeUrl || ooServerInput}: ${desc}. Run onlyoffice/documentserver or switch to OOXML Layout / WordCraft Engine.`
                  )
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
