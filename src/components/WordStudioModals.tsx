import { useEffect, useRef, useState } from "react";
import {
  X,
  PenTool,
  Highlighter,
  Eraser,
  Shapes,
  Trash2,
  Check,
  Navigation,
  Link2,
  Mail,
  Plug,
  HelpCircle,
  Globe,
} from "lucide-react";
import type {
  DictPackInfo,
  SelectedObjectContext,
  StudioSettings,
  SystemToolsStatus,
} from "../types/studio";

/* -------------------- 1. Interactive Draw / Ink Canvas -------------------- */
export function DrawCanvasModal({
  initialTool = "pen",
  onInsertDrawing,
  onClose,
}: {
  initialTool?: "pen" | "highlighter" | "eraser" | "ink2shape";
  onInsertDrawing: (dataUrl: string, alt: string) => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState(initialTool);
  const [color, setColor] = useState("#1e1b4b");
  const [drawing, setDrawing] = useState(false);
  const strokePtsRef = useRef<{ x: number; y: number }[]>([]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
  }, []);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPt(e);
    setDrawing(true);
    strokePtsRef.current = [pt];
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const pt = getPt(e);
    strokePtsRef.current.push(pt);
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (tool === "eraser") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 18;
      ctx.globalAlpha = 1;
    } else if (tool === "highlighter") {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 16;
      ctx.globalAlpha = 0.25;
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1;
    }
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  const handleUp = () => {
    if (!drawing) return;
    setDrawing(false);
    const pts = strokePtsRef.current;
    if (tool === "ink2shape" && pts.length > 6 && canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const w = Math.max(20, maxX - minX);
      const h = Math.max(20, maxY - minY);
      const startEndDist = Math.hypot(
        pts[0].x - pts[pts.length - 1].x,
        pts[0].y - pts[pts.length - 1].y
      );
      // Clear bounding region and snap to crisp geometric shape
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(minX - 6, minY - 6, w + 12, h + 12);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (startEndDist > Math.max(w, h) * 0.55) {
        // Straight Line
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      } else if (Math.abs(w - h) < Math.max(w, h) * 0.35 && pts.length > 14) {
        // Circle / Ellipse
        ctx.ellipse(minX + w / 2, minY + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      } else {
        // Crisp Rectangle
        ctx.rect(minX, minY, w, h);
      }
      ctx.stroke();
    }
    strokePtsRef.current = [];
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 610, maxWidth: "95vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Ink Draw &amp; Ink-to-Shape Studio</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="style-format-bar" style={{ marginBottom: 8 }}>
          {(
            [
              ["pen", "Pen", PenTool],
              ["highlighter", "Highlighter", Highlighter],
              ["eraser", "Eraser", Eraser],
              ["ink2shape", "Ink to Shape", Shapes],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={`ribbon-pill-btn ${tool === id ? "active" : ""}`}
              onClick={() => setTool(id)}
            >
              <Icon size={12} /> {label}
            </button>
          ))}
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Ink Color" />
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              const ctx = canvasRef.current?.getContext("2d");
              if (ctx && canvasRef.current) {
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
              }
            }}
          >
            <Trash2 size={12} /> Clear
          </button>
        </div>
        <canvas
          ref={canvasRef}
          width={570}
          height={290}
          className="draw-canvas-pad"
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
        />
        <div className="modal-footer-actions" style={{ marginTop: 10 }}>
          <span className="panel-note" style={{ margin: 0 }}>
            Draw with trackpad, mouse, or touch. “Ink to Shape” auto-snaps circles, boxes &amp; lines.
          </span>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              if (!canvasRef.current) return;
              onInsertDrawing(canvasRef.current.toDataURL("image/png"), "Hand-drawn Ink Sketch");
              onClose();
            }}
          >
            <Check size={13} /> Insert into Document
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 2. Mail Merge Modal -------------------- */
export function MailMergeModal({
  activeMarkdown,
  onInsertPlaceholder,
  onGenerateMerged,
  onClose,
}: {
  activeMarkdown: string;
  onInsertPlaceholder: (token: string) => void;
  onGenerateMerged: (mergedMarkdown: string) => void;
  onClose: () => void;
}) {
  const [csvText, setCsvText] = useState(
    "Name,Title,Organization,City\nAung Kyaw,Director,Yangon Literary Press,Yangon\nSu Myat,Senior Editor,Mandalay Review,Mandalay"
  );

  const runMerge = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(",").map((h) => h.trim());
    const mergedDocs = lines.slice(1).map((row) => {
      const vals = row.split(",").map((v) => v.trim());
      let out = activeMarkdown;
      headers.forEach((h, idx) => {
        out = out.replace(new RegExp(`\\{\\{\\s*${h}\\s*\\}\\}`, "gi"), vals[idx] ?? "");
      });
      return out;
    });
    onGenerateMerged(mergedDocs.join("\n\n---\n\n"));
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 520, maxWidth: "94vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Mail size={15} /> Mail Merge Wizard</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="panel-note">
            Click fields below to insert placeholders into your document, then merge rows:
          </div>
          <div className="dict-syn-row">
            {["Name", "Title", "Organization", "City"].map((fld) => (
              <button
                key={fld}
                type="button"
                className="dict-syn-chip"
                onClick={() => {
                  onInsertPlaceholder(`{{${fld}}}`);
                  onClose();
                }}
              >
                + {`{{${fld}}}`}
              </button>
            ))}
          </div>
          <label className="field-label">
            Recipients Data (CSV Header + Rows)
            <textarea
              className="text-input"
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
          </label>
          <div className="modal-footer-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
            <button type="button" className="primary-btn" onClick={runMerge}>
              Generate Merged Letters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 3. Go To Navigation Modal -------------------- */
export function GoToModal({
  headings,
  bookmarks,
  estimatedPages,
  onJumpPage,
  onJumpPos,
  onFindText,
  onClose,
}: {
  headings: NonNullable<SelectedObjectContext["headingsList"]>;
  bookmarks: string[];
  estimatedPages: number;
  onJumpPage: (pg: number) => void;
  onJumpPos: (pos: number) => void;
  onFindText: (txt: string) => void;
  onClose: () => void;
}) {
  const [targetPage, setTargetPage] = useState(1);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 420, maxWidth: "92vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Navigation size={15} /> Go To (Page / Chapter / Bookmark)</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="mm-input-row">
            <label className="field-label" style={{ flex: 1 }}>
              Go to Page (1 – {estimatedPages})
              <input
                type="number"
                min={1}
                max={Math.max(1, estimatedPages)}
                className="text-input"
                value={targetPage}
                onChange={(e) => setTargetPage(Number(e.target.value) || 1)}
              />
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onJumpPage(targetPage);
                onClose();
              }}
            >
              Go Page
            </button>
          </div>

          <div className="fi-sec-title">Chapters (from Styles)</div>
          <div className="dict-results-scroll" style={{ maxHeight: 150 }}>
            {headings.length === 0 ? (
              <span className="empty-hint">No chapters styled yet.</span>
            ) : (
              headings.map((h, i) => (
                <button
                  key={`${h.pos}-${i}`}
                  type="button"
                  className="ls-nav-item"
                  onClick={() => {
                    onJumpPos(h.pos);
                    onClose();
                  }}
                >
                  <span className="ls-lvl">H{h.level}</span> {h.text}
                </button>
              ))
            )}
          </div>

          {bookmarks.length > 0 && (
            <>
              <div className="fi-sec-title">Bookmarks</div>
              <div className="dict-syn-row">
                {bookmarks.map((bm) => (
                  <button
                    key={bm}
                    type="button"
                    className="dict-syn-chip"
                    onClick={() => {
                      onFindText(bm);
                      onClose();
                    }}
                  >
                    🔖 {bm}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------- 4. Cross-Reference Picker Modal -------------------- */
export function CrossRefModal({
  headings,
  bookmarks,
  onInsertText,
  onClose,
}: {
  headings: NonNullable<SelectedObjectContext["headingsList"]>;
  bookmarks: string[];
  onInsertText: (snippet: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 420, maxWidth: "92vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Link2 size={15} /> Insert Cross-Reference</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="fi-sec-title">Reference Styled Chapters &amp; Headings</div>
          <div className="dict-results-scroll" style={{ maxHeight: 180 }}>
            {headings.length === 0 ? (
              <span className="empty-hint">Apply Heading or Chapter styles first.</span>
            ) : (
              headings.map((h, idx) => (
                <button
                  key={`${h.pos}-${idx}`}
                  type="button"
                  className="ls-nav-item"
                  onClick={() => {
                    onInsertText(`(See *${h.text}*)`);
                    onClose();
                  }}
                >
                  <span className="ls-lvl">H{h.level}</span> {h.text}
                </button>
              ))
            )}
          </div>
          {bookmarks.length > 0 && (
            <>
              <div className="fi-sec-title">Bookmarks</div>
              <div className="dict-syn-row">
                {bookmarks.map((bm) => (
                  <button
                    key={bm}
                    type="button"
                    className="dict-syn-chip"
                    onClick={() => {
                      onInsertText(`(See Bookmark: ${bm})`);
                      onClose();
                    }}
                  >
                    🔖 {bm}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------- 5. Online Pictures & Vector Icons Modal -------------------- */
export function OnlineMediaModal({
  initialTab = "icons",
  onInsertImageUrl,
  onInsertIconOrText,
  onClose,
}: {
  initialTab?: "icons" | "online-pic";
  onInsertImageUrl: (url: string, alt: string) => void;
  onInsertIconOrText: (txt: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState(initialTab);
  const [imgUrl, setImgUrl] = useState("");
  const [imgAlt, setImgAlt] = useState("Inserted illustration");

  const ICONS = [
    "★", "✦", "❖", "✓", "✘", "⚠", "⚑", "✎", "📖", "📚", "⚖️", "🏛️",
    "🔬", "💡", "🌐", "🧭", "📌", "🔖", "📎", "🗓️", "📊", "📈", "✉️", "☎️",
    "✒️", "📜", "🕊️", "🌿", "🎓", "⚙️", "🔒", "🔑", "➤", "➜", "⇒", "◆",
    "🏳️‍🌈", "🏳️‍⚧️", "🌈", "🩷", "💜", "🩵", "🫶", "✨", "🌟",
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 440, maxWidth: "92vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Globe size={15} /> {tab === "online-pic" ? "Online Picture URL" : "Insert Icons"}</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="style-format-bar" style={{ marginBottom: 8 }}>
          <button type="button" className={`ribbon-pill-btn ${tab === "icons" ? "active" : ""}`} onClick={() => setTab("icons")}>
            Icons
          </button>
          <button type="button" className={`ribbon-pill-btn ${tab === "online-pic" ? "active" : ""}`} onClick={() => setTab("online-pic")}>
            Online Picture
          </button>
        </div>
        {tab === "icons" ? (
          <div className="icon-picker-grid">
            {ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                className="sym-btn"
                style={{ fontSize: 18, height: 34 }}
                onClick={() => {
                  onInsertIconOrText(ic + " ");
                  onClose();
                }}
              >
                {ic}
              </button>
            ))}
          </div>
        ) : (
          <div className="modal-body-stack">
            <label className="field-label">
              Image HTTPS URL
              <input
                className="text-input"
                placeholder="https://upload.wikimedia.org/..."
                value={imgUrl}
                onChange={(e) => setImgUrl(e.target.value)}
              />
            </label>
            <label className="field-label">
              Alt Text
              <input
                className="text-input"
                value={imgAlt}
                onChange={(e) => setImgAlt(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                if (imgUrl.trim()) {
                  onInsertImageUrl(imgUrl.trim(), imgAlt.trim() || "Online Image");
                  onClose();
                }
              }}
            >
              Insert Picture
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------- 6. Plugins & Extensions Manager -------------------- */
export function PluginsModal({
  tools,
  dictPacks,
  settings,
  onChangeSettings,
  onClose,
}: {
  tools?: SystemToolsStatus;
  dictPacks: DictPackInfo[];
  settings: StudioSettings;
  onChangeSettings: (patch: Partial<StudioSettings>) => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 520, maxWidth: "94vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><Plug size={15} /> Extensions, Add-ons &amp; Language Plugins</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="wc-table">
            <div><span>Bundled AI (SmolLM2-360M · 8192 ctx)</span><strong>{tools?.builtinAi ? "Active (Offline)" : "Desktop Only"}</strong></div>
            <div><span>WordCraft OOXML Engine</span><strong>{tools?.wordcraft ? "Active (Bundled)" : "Desktop Only"}</strong></div>
            <div><span>Pandoc &amp; Typst Publishing</span><strong>{tools?.pandoc || tools?.typst ? "Active" : "Optional"}</strong></div>
            <div><span>Ollama External Models</span><strong>{tools?.ollama ? "Connected" : "Optional"}</strong></div>
            <div><span>Tesseract OCR (mya+eng)</span><strong>{tools?.tesseract ? "Installed" : "Optional"}</strong></div>
          </div>

          <div className="fi-sec-title">Active Editor Add-ons</div>
          <label className="toggle-row">
            <span>Auto Grammar &amp; Spelling Linter (Harper + 57K Myanmar)</span>
            <input type="checkbox" checked={settings.autoGrammarCheck} onChange={(e) => onChangeSettings({ autoGrammarCheck: e.target.checked })} />
          </label>
          <label className="toggle-row">
            <span>Smart Typography AutoCorrect ((c)→©, --→—)</span>
            <input type="checkbox" checked={settings.autoCorrect} onChange={(e) => onChangeSettings({ autoCorrect: e.target.checked })} />
          </label>
          <label className="toggle-row">
            <span>Trackpad Pinch-to-Zoom</span>
            <input type="checkbox" checked={settings.pinchZoom} onChange={(e) => onChangeSettings({ pinchZoom: e.target.checked })} />
          </label>

          <div className="fi-sec-title">Bundled Dictionary Packs ({dictPacks.length})</div>
          <div className="dict-results-scroll" style={{ maxHeight: 140 }}>
            {dictPacks.map((p) => (
              <div key={p.id} className="dict-pack-row">
                <div><strong>{p.title}</strong><span>{p.count.toLocaleString()} entries</span></div>
                <small>{p.license}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 7. Help Center & Tutorials -------------------- */
export function HelpModal({
  onOpenShortcuts,
  onClose,
}: {
  onOpenShortcuts?: () => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 500, maxWidth: "94vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3><HelpCircle size={15} /> Inkwell Studio Help Center &amp; Tutorials</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="dict-entry-card">
            <strong>1. Chapters vs Document Files</strong>
            <div className="dict-def-body">
              Use Styles (Heading 1–6 or Create New Style with Outline Level) to automatically generate CHAPTERS in the Left Sidebar. Separate Files live cleanly under Document Files (+ New File).
            </div>
          </div>
          <div className="dict-entry-card">
            <strong>2. Offline Bilingual AI &amp; 5-Language Dictionaries</strong>
            <div className="dict-def-body">
              Right-click any word for instant Ornagai En↔My, WordNet Synonyms, Volubilis Th↔En, CC-CEDICT, or EDICT2 definitions. Use AI Tools or the Right AI Rail for offline editing (8192-token context + auto paragraph chunking).
            </div>
          </div>
          <div className="dict-entry-card">
            <strong>3. Auto Citations &amp; Export</strong>
            <div className="dict-def-body">
              Paste formatted references directly into the document or References/Cite panel to auto-parse APA/Chicago/MLA/IEEE entries. Export DOCX, PDF, EPUB, HTML, and Markdown via File → Export.
            </div>
          </div>
          <div className="modal-footer-actions">
            {onOpenShortcuts && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  onClose();
                  onOpenShortcuts();
                }}
              >
                View Keyboard Shortcuts
              </button>
            )}
            <button type="button" className="primary-btn" onClick={onClose}>
              Got It
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 8. Clipboard History Modal -------------------- */
export function ClipboardHistoryModal({
  history,
  onPasteItem,
  onClearHistory,
  onClose,
}: {
  history: { id: string; text: string; createdAt: number }[];
  onPasteItem: (text: string) => void;
  onClearHistory: () => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const shown = filter.trim()
    ? history.filter((h) => h.text.toLowerCase().includes(filter.trim().toLowerCase()))
    : history;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 440, maxWidth: "92vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Clipboard History ({history.length})</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="mm-input-row">
            <input
              className="text-input"
              placeholder="Filter copied clips…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button type="button" className="secondary-btn" onClick={onClearHistory}>
              Clear
            </button>
          </div>
          <div className="dict-results-scroll" style={{ maxHeight: 260 }}>
            {shown.length === 0 ? (
              <p className="empty-hint">Copy or Cut text in the editor to build clipboard history.</p>
            ) : (
              shown.map((item) => (
                <div key={item.id} className="dict-entry-card">
                  <div className="dict-def-body" style={{ fontSize: 11.5 }}>
                    {item.text.slice(0, 180)}
                    {item.text.length > 180 ? "…" : ""}
                  </div>
                  <div className="dict-entry-actions" style={{ justifyContent: "space-between" }}>
                    <small style={{ color: "var(--text-muted)" }}>
                      {new Date(item.createdAt).toLocaleTimeString()}
                    </small>
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => {
                        onPasteItem(item.text);
                        onClose();
                      }}
                    >
                      Paste Clip
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 9. Find & Replace Formatting Modal -------------------- */
export function FindReplaceFormattingModal({
  onApply,
  onClose,
}: {
  onApply: (opts: {
    findText: string;
    replaceText: string;
    matchMark: "any" | "bold" | "italic" | "highlight";
    applyBold: boolean;
    applyItalic: boolean;
    applyHighlight: boolean;
    applyColor: string;
  }) => void;
  onClose: () => void;
}) {
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [matchMark, setMatchMark] = useState<"any" | "bold" | "italic" | "highlight">("any");
  const [applyBold, setApplyBold] = useState(false);
  const [applyItalic, setApplyItalic] = useState(false);
  const [applyHighlight, setApplyHighlight] = useState(false);
  const [applyColor, setApplyColor] = useState("");

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 450, maxWidth: "93vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Find &amp; Replace Formatting</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <label className="field-label">
            Find Text (leave empty to match any text with selected format)
            <input
              className="text-input"
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              placeholder="Optional search phrase…"
            />
          </label>
          <label className="field-label">
            Match Source Format
            <select
              value={matchMark}
              onChange={(e) =>
                setMatchMark(e.target.value as "any" | "bold" | "italic" | "highlight")
              }
            >
              <option value="any">Any Formatting</option>
              <option value="bold">Bold Text Only</option>
              <option value="italic">Italic Text Only</option>
              <option value="highlight">Highlighted Text Only</option>
            </select>
          </label>
          <label className="field-label">
            Replace With Text (blank keeps original text)
            <input
              className="text-input"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Replacement string…"
            />
          </label>
          <div className="fi-sec-title">Apply Target Formatting</div>
          <div className="style-format-bar">
            <label className="case-check">
              <input type="checkbox" checked={applyBold} onChange={(e) => setApplyBold(e.target.checked)} /> Bold
            </label>
            <label className="case-check">
              <input type="checkbox" checked={applyItalic} onChange={(e) => setApplyItalic(e.target.checked)} /> Italic
            </label>
            <label className="case-check">
              <input type="checkbox" checked={applyHighlight} onChange={(e) => setApplyHighlight(e.target.checked)} /> Highlight
            </label>
            <label className="mini-color-pick">
              Color
              <input
                type="color"
                value={applyColor || "#db2777"}
                onChange={(e) => setApplyColor(e.target.value)}
              />
            </label>
          </div>
          <div className="modal-footer-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onApply({ findText, replaceText, matchMark, applyBold, applyItalic, applyHighlight, applyColor });
                onClose();
              }}
            >
              Find &amp; Apply Formatting
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 10. Convert Text to Table Modal -------------------- */
export function TextToTableModal({
  initialText,
  onConvert,
  onClose,
}: {
  initialText: string;
  onConvert: (text: string, delimiter: "auto" | "tab" | "comma" | "pipe") => void;
  onClose: () => void;
}) {
  const [raw, setRaw] = useState(
    initialText.trim() || "Chapter,Topic,Words\nChapter 1,Introduction,1250\nChapter 2,Methodology,2100"
  );
  const [delimiter, setDelimiter] = useState<"auto" | "tab" | "comma" | "pipe">("auto");

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 460, maxWidth: "93vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Convert Text to Table</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <label className="field-label">
            Separate Text At
            <select
              value={delimiter}
              onChange={(e) => setDelimiter(e.target.value as "auto" | "tab" | "comma" | "pipe")}
            >
              <option value="auto">Auto Detect (Tabs / Commas / Pipes)</option>
              <option value="tab">Tabs</option>
              <option value="comma">Commas (CSV)</option>
              <option value="pipe">Pipes (|)</option>
            </select>
          </label>
          <label className="field-label">
            Source Text
            <textarea
              className="text-input"
              rows={5}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
            />
          </label>
          <div className="modal-footer-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onConvert(raw, delimiter);
                onClose();
              }}
            >
              Insert Table
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- 11. Footnotes & Book Publishing Manager -------------------- */
export function FootnoteBookModal({
  markdown,
  headings,
  onJumpPos,
  onInsertFootnote,
  onBuildIndex,
  onPrintPdf,
  onClose,
}: {
  markdown: string;
  headings: NonNullable<SelectedObjectContext["headingsList"]>;
  onJumpPos: (pos: number) => void;
  onInsertFootnote: () => void;
  onBuildIndex: () => void;
  onPrintPdf: () => void;
  onClose: () => void;
}) {
  const footnotes = Array.from(markdown.matchAll(/\[\^?(\d+)\]:?\s*([^\n]*)/g)).map((m) => ({
    num: m[1],
    note: m[2].trim(),
  }));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 500, maxWidth: "94vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Book Layout, Chapters &amp; Footnote Manager</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body-stack">
          <div className="fi-sec-title">Styled Chapters ({headings.length})</div>
          <div className="dict-results-scroll" style={{ maxHeight: 130 }}>
            {headings.length === 0 ? (
              <p className="empty-hint">No chapters styled yet.</p>
            ) : (
              headings.map((h, i) => (
                <button
                  key={`${h.pos}-${i}`}
                  type="button"
                  className="ls-nav-item"
                  onClick={() => {
                    onJumpPos(h.pos);
                    onClose();
                  }}
                >
                  <span className="ls-lvl">Ch {i + 1}</span> {h.text}
                </button>
              ))
            )}
          </div>

          <div className="fi-sec-title">Footnotes &amp; Endnotes ({footnotes.length})</div>
          <div className="dict-results-scroll" style={{ maxHeight: 130 }}>
            {footnotes.length === 0 ? (
              <p className="empty-hint">No footnotes found in document.</p>
            ) : (
              footnotes.map((fn, idx) => (
                <div key={idx} className="dict-pack-row">
                  <div><strong>[{fn.num}]</strong><span>{fn.note || "(inline marker)"}</span></div>
                </div>
              ))
            )}
          </div>

          <div className="modal-footer-actions">
            <div className="diff-actions">
              <button type="button" className="secondary-btn" onClick={() => { onInsertFootnote(); onClose(); }}>
                + Footnote
              </button>
              <button type="button" className="secondary-btn" onClick={() => { onBuildIndex(); onClose(); }}>
                Build Book Index
              </button>
            </div>
            <button type="button" className="primary-btn" onClick={() => { onPrintPdf(); onClose(); }}>
              Print-Ready PDF…
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

