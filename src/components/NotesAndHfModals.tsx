import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  Keyboard,
  LayoutTemplate,
  PanelTop,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  formatNoteMarker,
  HEADER_FOOTER_SMART_FIELDS,
  HEADER_FOOTER_TEMPLATES,
  KEYBOARD_SHORTCUT_GROUPS,
  parseDocumentNotes,
  resolveHeaderFooterTemplate,
  type NoteKind,
  type NoteNumberStyle,
} from "../services/notesEngine";
import type { ExportFormat } from "../services/bridge";
import type { CslCitationItem, PageLayoutConfig, PageNumberStyle } from "../types/studio";

/* =========================================================================
   1. UPGRADED FOOTNOTE & ENDNOTE STUDIO MODAL
   ========================================================================= */
interface FootnoteEndnoteStudioModalProps {
  initialKind: NoteKind;
  html: string;
  markdown: string;
  layout: PageLayoutConfig;
  citations?: CslCitationItem[];
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onInsertNote: (kind: NoteKind, text: string) => void;
  onUpdateNoteText: (noteId: string, kind: NoteKind, nextText: string) => void;
  onDeleteNote: (noteId: string, kind: NoteKind) => void;
  onConvertAllNotes: (fromKind: NoteKind, toKind: NoteKind) => void;
  onRenumberAllNotes: () => void;
  onClose: () => void;
}

export function FootnoteEndnoteStudioModal({
  initialKind,
  html,
  markdown,
  layout,
  citations = [],
  onChangeLayout,
  onInsertNote,
  onUpdateNoteText,
  onDeleteNote,
  onConvertAllNotes,
  onRenumberAllNotes,
  onClose,
}: FootnoteEndnoteStudioModalProps) {
  const [tab, setTab] = useState<"insert" | "manage">("insert");
  const [kind, setKind] = useState<NoteKind>(initialKind);
  const [noteText, setNoteText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const notes = useMemo(() => parseDocumentNotes(html, markdown), [html, markdown]);
  const footnotes = notes.filter((n) => n.kind === "footnote");
  const endnotes = notes.filter((n) => n.kind === "endnote");

  const fnStyle = (layout.footnoteNumberStyle || "arabic") as NoteNumberStyle;
  const enStyle = (layout.endnoteNumberStyle || "roman") as NoteNumberStyle;
  const nextPreviewMarker =
    kind === "footnote"
      ? formatNoteMarker(footnotes.length + 1, fnStyle)
      : formatNoteMarker(endnotes.length + 1, enStyle);

  const handleInsert = () => {
    if (!noteText.trim()) return;
    onInsertNote(kind, noteText.trim());
    setNoteText("");
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <BookOpen size={16} />
            <span>Footnotes &amp; Endnotes Studio</span>
          </div>
          <div className="ls-seg-row" style={{ marginRight: 8 }}>
            <button
              type="button"
              className={tab === "insert" ? "active" : ""}
              onClick={() => setTab("insert")}
            >
              <Plus size={12} /> Insert Note
            </button>
            <button
              type="button"
              className={tab === "manage" ? "active" : ""}
              onClick={() => setTab("manage")}
            >
              Manage All ({notes.length})
            </button>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="studio-modal-scroll">
          {tab === "insert" ? (
            <>
              <div className="ls-two-col">
                <div className="ls-box">
                  <div className="ls-section-lbl">Note Type &amp; Live Marker Preview</div>
                  <div className="ls-seg-row">
                    <button
                      type="button"
                      className={kind === "footnote" ? "active" : ""}
                      onClick={() => setKind("footnote")}
                    >
                      Footnote ({footnotes.length})
                    </button>
                    <button
                      type="button"
                      className={kind === "endnote" ? "active" : ""}
                      onClick={() => setKind("endnote")}
                    >
                      Endnote ({endnotes.length})
                    </button>
                  </div>

                  <div className="fn-marker-preview">
                    <span>In-text superscript marker:</span>
                    <sup className={`fn-sup-demo ${kind}`}>[{nextPreviewMarker}]</sup>
                  </div>

                  <label className="field-label">
                    {kind === "footnote" ? "Footnote Text" : "Endnote Text"} (EN / မြန်မာ)
                    <textarea
                      className="cite-textarea"
                      rows={4}
                      autoFocus
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder={
                        kind === "footnote"
                          ? "Enter scholarly note, source citation, or explanation…"
                          : "Enter endnote commentary or bibliographic appendix note…"
                      }
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          handleInsert();
                        }
                      }}
                    />
                  </label>

                  {citations.length > 0 && (
                    <div className="fn-cite-quick">
                      <span className="ls-section-lbl">Quick-Insert Citation Source:</span>
                      <div className="wm-preset-chips">
                        {citations.slice(0, 5).map((c) => {
                          const author = c.author?.[0]?.family || c.author?.[0]?.literal || "Author";
                          const year = c.issued?.["date-parts"]?.[0]?.[0] || "";
                          const snippet = `${author} (${year}), "${c.title}".`;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              className="wm-chip"
                              onClick={() =>
                                setNoteText((prev) => (prev ? `${prev} ${snippet}` : snippet))
                              }
                            >
                              + {author} {year}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="ls-box">
                  <div className="ls-section-lbl">Numbering &amp; Separator Settings</div>
                  <label className="field-label">
                    Footnote Numbering Format
                    <select
                      value={fnStyle}
                      onChange={(e) =>
                        onChangeLayout({
                          footnoteNumberStyle: e.target.value as PageLayoutConfig["footnoteNumberStyle"],
                        })
                      }
                    >
                      <option value="arabic">1, 2, 3 (Arabic Standard)</option>
                      <option value="burmese">၁, ၂, ၃ (Myanmar Numerals)</option>
                      <option value="roman">i, ii, iii (Lower Roman)</option>
                      <option value="alpha">a, b, c (Alphabetic)</option>
                      <option value="symbols">*, †, ‡, § (Symbols)</option>
                    </select>
                  </label>

                  <label className="field-label">
                    Endnote Numbering Format
                    <select
                      value={enStyle}
                      onChange={(e) =>
                        onChangeLayout({
                          endnoteNumberStyle: e.target.value as PageLayoutConfig["endnoteNumberStyle"],
                        })
                      }
                    >
                      <option value="roman">i, ii, iii (Scholarly Roman)</option>
                      <option value="arabic">1, 2, 3 (Arabic)</option>
                      <option value="burmese">၁, ၂, ၃ (Myanmar Numerals)</option>
                      <option value="alpha">a, b, c (Alphabetic)</option>
                    </select>
                  </label>

                  <label className="field-label">
                    Footnote Separator Rule
                    <select
                      value={layout.footnoteSeparator || "short"}
                      onChange={(e) =>
                        onChangeLayout({
                          footnoteSeparator: e.target.value as PageLayoutConfig["footnoteSeparator"],
                        })
                      }
                    >
                      <option value="short">Short Academic Rule (35%)</option>
                      <option value="full">Full Width Rule (100%)</option>
                      <option value="double">Double Classic Rule</option>
                      <option value="blossom">Blossom Accent Rule 🌸</option>
                    </select>
                  </label>

                  <div className="ls-quick-actions" style={{ marginTop: 4 }}>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={onRenumberAllNotes}
                      title="Re-sequence all footnote and endnote markers cleanly"
                    >
                      <RefreshCw size={12} /> Re-number All
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="ls-box">
              <div className="exp-card-head">
                <strong>
                  Footnotes ({footnotes.length}) &amp; Endnotes ({endnotes.length})
                </strong>
                <div className="diff-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onConvertAllNotes("footnote", "endnote")}
                    disabled={footnotes.length === 0}
                  >
                    <ArrowLeftRight size={12} /> All Footnotes → Endnotes
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onConvertAllNotes("endnote", "footnote")}
                    disabled={endnotes.length === 0}
                  >
                    <ArrowLeftRight size={12} /> All Endnotes → Footnotes
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={onRenumberAllNotes}
                  >
                    <RefreshCw size={12} /> Re-number
                  </button>
                </div>
              </div>

              {notes.length === 0 ? (
                <p className="empty-hint">
                  No footnotes or endnotes yet. Switch to “Insert Note” or press ⌥⌘F / ⌥⌘E while writing!
                </p>
              ) : (
                <div className="fn-manage-list">
                  {notes.map((n) => (
                    <div key={`${n.kind}-${n.id}`} className={`fn-manage-item kind-${n.kind}`}>
                      <span className={`fn-sup-demo ${n.kind}`}>
                        {n.kind === "footnote" ? "FN" : "EN"} [{n.marker}]
                      </span>
                      {editingId === n.id ? (
                        <div className="fn-edit-inline">
                          <input
                            className="text-input"
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                          />
                          <button
                            type="button"
                            className="primary-btn"
                            onClick={() => {
                              onUpdateNoteText(n.id, n.kind, editDraft);
                              setEditingId(null);
                            }}
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <span className="fn-manage-text">{n.text || "(Empty note)"}</span>
                      )}
                      <div className="diff-actions">
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            setEditingId(n.id);
                            setEditDraft(n.text);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => onDeleteNote(n.id, n.kind)}
                          title="Delete Note"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 10 }}>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
          {tab === "insert" && (
            <button
              type="button"
              className="primary-btn"
              onClick={handleInsert}
              disabled={!noteText.trim()}
            >
              <Plus size={14} /> Insert {kind === "footnote" ? "Footnote" : "Endnote"} [{nextPreviewMarker}] (⌘⏎)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   2. UPGRADED 3-ZONE HEADER & FOOTER STUDIO MODAL
   ========================================================================= */
interface HeaderFooterStudioModalProps {
  layout: PageLayoutConfig;
  docTitle: string;
  authorName: string;
  wordCount: number;
  onChangeLayout: (patch: Partial<PageLayoutConfig>) => void;
  onClose: () => void;
}

export function HeaderFooterStudioModal({
  layout,
  docTitle,
  authorName,
  wordCount,
  onChangeLayout,
  onClose,
}: HeaderFooterStudioModalProps) {
  const [focusedField, setFocusedField] = useState<
    "headerLeft" | "headerCenter" | "headerRight" | "footerLeft" | "footerCenter" | "footerRight"
  >("headerLeft");

  const insertToken = (token: string) => {
    const curVal = (layout[focusedField] as string | undefined) || "";
    const sep = curVal && !curVal.endsWith(" ") ? " " : "";
    onChangeLayout({ [focusedField]: `${curVal}${sep}${token}` });
  };

  const previewCtx = {
    title: docTitle || "Untitled Document",
    author: authorName || "Author",
    page: 2,
    totalPages: 12,
    chapter: docTitle || "Chapter 1",
    words: wordCount,
  };

  const hLeft = resolveHeaderFooterTemplate(layout.headerLeft ?? layout.headerText, previewCtx);
  const hCenter = resolveHeaderFooterTemplate(layout.headerCenter, previewCtx);
  const hRight = resolveHeaderFooterTemplate(layout.headerRight, previewCtx);
  const fLeft = resolveHeaderFooterTemplate(layout.footerLeft ?? layout.footerText, previewCtx);
  const fCenter = resolveHeaderFooterTemplate(layout.footerCenter, previewCtx);
  const fRight = resolveHeaderFooterTemplate(
    layout.footerRight || (layout.showPageNumbers ? "Page {page} of {pages}" : ""),
    previewCtx
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <PanelTop size={16} />
            <span>Header &amp; Footer Designer Studio (3-Zone + Smart Fields)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="studio-modal-scroll">
          {/* 6 One-Click Designer Templates */}
          <div className="ls-section-lbl">
            <LayoutTemplate size={12} /> 1-Click Header &amp; Footer Templates
          </div>
          <div className="ls-preset-grid">
            {HEADER_FOOTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="ls-preset-card"
                onClick={() => onChangeLayout(tpl.patch)}
              >
                <div className="ls-p-top">
                  <strong>{tpl.name}</strong>
                </div>
                <small>{tpl.desc}</small>
              </button>
            ))}
          </div>

          {/* Clickable Dynamic Smart Field Chips */}
          <div className="ls-box">
            <div className="ls-section-lbl">
              <Sparkles size={12} /> Click to Insert Smart Field into{" "}
              <strong style={{ color: "var(--accent)" }}>{focusedField}</strong>
            </div>
            <div className="wm-preset-chips">
              {HEADER_FOOTER_SMART_FIELDS.map((sf) => (
                <button
                  key={sf.token}
                  type="button"
                  className="wm-chip"
                  onClick={() => insertToken(sf.token)}
                  title={`Inserts ${sf.token} (e.g. ${sf.example})`}
                >
                  + {sf.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Zone Header Inputs */}
          <div className="ls-box">
            <div className="exp-card-head">
              <strong>Top Running Header (Left · Center · Right)</strong>
              <label className="exp-mini-chk">
                <input
                  type="checkbox"
                  checked={layout.showHeader}
                  onChange={(e) => onChangeLayout({ showHeader: e.target.checked })}
                />
                Enable Header
              </label>
            </div>
            <div className="hf-3zone-grid">
              <label className="field-label">
                Left
                <input
                  className="text-input"
                  value={layout.headerLeft ?? layout.headerText ?? ""}
                  onFocus={() => setFocusedField("headerLeft")}
                  onChange={(e) =>
                    onChangeLayout({ headerLeft: e.target.value, headerText: e.target.value })
                  }
                  placeholder="{title}"
                />
              </label>
              <label className="field-label">
                Center
                <input
                  className="text-input"
                  value={layout.headerCenter ?? ""}
                  onFocus={() => setFocusedField("headerCenter")}
                  onChange={(e) => onChangeLayout({ headerCenter: e.target.value })}
                  placeholder="{chapter}"
                />
              </label>
              <label className="field-label">
                Right
                <input
                  className="text-input"
                  value={layout.headerRight ?? ""}
                  onFocus={() => setFocusedField("headerRight")}
                  onChange={(e) => onChangeLayout({ headerRight: e.target.value })}
                  placeholder="{author} or {date}"
                />
              </label>
            </div>
          </div>

          {/* 3-Zone Footer Inputs */}
          <div className="ls-box">
            <div className="exp-card-head">
              <strong>Bottom Running Footer (Left · Center · Right)</strong>
              <div className="diff-actions">
                <label className="exp-mini-chk">
                  <input
                    type="checkbox"
                    checked={layout.showFooter}
                    onChange={(e) => onChangeLayout({ showFooter: e.target.checked })}
                  />
                  Enable Footer
                </label>
                <label className="exp-mini-chk">
                  <input
                    type="checkbox"
                    checked={layout.showPageNumbers}
                    onChange={(e) => onChangeLayout({ showPageNumbers: e.target.checked })}
                  />
                  Page #
                </label>
              </div>
            </div>
            <div className="hf-3zone-grid">
              <label className="field-label">
                Left
                <input
                  className="text-input"
                  value={layout.footerLeft ?? layout.footerText ?? ""}
                  onFocus={() => setFocusedField("footerLeft")}
                  onChange={(e) =>
                    onChangeLayout({ footerLeft: e.target.value, footerText: e.target.value })
                  }
                  placeholder="{date} or © Author"
                />
              </label>
              <label className="field-label">
                Center
                <input
                  className="text-input"
                  value={layout.footerCenter ?? ""}
                  onFocus={() => setFocusedField("footerCenter")}
                  onChange={(e) => onChangeLayout({ footerCenter: e.target.value })}
                  placeholder="Page {page} of {pages}"
                />
              </label>
              <label className="field-label">
                Right
                <input
                  className="text-input"
                  value={layout.footerRight ?? ""}
                  onFocus={() => setFocusedField("footerRight")}
                  onChange={(e) => onChangeLayout({ footerRight: e.target.value })}
                  placeholder="{burmesePage}"
                />
              </label>
            </div>
          </div>

          {/* Styling, Divider, First Page & Odd/Even Options */}
          <div className="ls-two-col">
            <div className="ls-box">
              <div className="margin-4-grid">
                <label className="field-label">
                  Divider Line Style
                  <select
                    value={layout.hfDividerStyle || "thin"}
                    onChange={(e) =>
                      onChangeLayout({
                        hfDividerStyle: e.target.value as PageLayoutConfig["hfDividerStyle"],
                      })
                    }
                  >
                    <option value="none">None (Clean)</option>
                    <option value="thin">Thin Subtle Rule</option>
                    <option value="double">Double Academic Rule</option>
                    <option value="accent">Theme Accent Rule</option>
                    <option value="dashed">Cute Dashed Rule</option>
                  </select>
                </label>
                <label className="field-label">
                  Page Number Format
                  <select
                    value={layout.pageNumberStyle}
                    onChange={(e) =>
                      onChangeLayout({ pageNumberStyle: e.target.value as PageNumberStyle })
                    }
                  >
                    <option value="english">Page 1 of N</option>
                    <option value="burmese">စာမျက်နှာ ၁ / N</option>
                    <option value="numeric">1 / N</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                H&amp;F Font Size ({layout.hfFontSizePx ?? 11}px)
                <input
                  type="range"
                  min={9}
                  max={14}
                  step={0.5}
                  value={layout.hfFontSizePx ?? 11}
                  onChange={(e) => onChangeLayout({ hfFontSizePx: Number(e.target.value) })}
                />
              </label>
              <label className="toggle-row">
                <span>Different First Page (Hide on Cover/Page 1)</span>
                <input
                  type="checkbox"
                  checked={layout.differentFirstPage}
                  onChange={(e) => onChangeLayout({ differentFirstPage: e.target.checked })}
                />
              </label>
              <label className="toggle-row">
                <span>Different Odd &amp; Even Book Spread Pages</span>
                <input
                  type="checkbox"
                  checked={Boolean(layout.differentOddEvenPages)}
                  onChange={(e) => onChangeLayout({ differentOddEvenPages: e.target.checked })}
                />
              </label>
            </div>

            {/* Live Miniature Header/Footer Preview */}
            <div className="hf-live-paper">
              <div
                className={`hf-prev-bar top div-${layout.hfDividerStyle || "thin"}`}
                style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
              >
                <span>{layout.showHeader ? hLeft : ""}</span>
                <span>{layout.showHeader ? hCenter : ""}</span>
                <span>{layout.showHeader ? hRight : ""}</span>
              </div>
              <div className="hf-prev-body">
                <div className="mpd-line w80" />
                <div className="mpd-line" />
                <div className="mpd-line" />
                <div className="mpd-line w60" />
              </div>
              <div
                className={`hf-prev-bar bot div-${layout.hfDividerStyle || "thin"}`}
                style={{ fontSize: `${layout.hfFontSizePx ?? 11}px` }}
              >
                <span>{layout.showFooter ? fLeft : ""}</span>
                <span>{layout.showFooter ? fCenter : ""}</span>
                <span>{layout.showFooter || layout.showPageNumbers ? fRight : ""}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 10 }}>
          <button type="button" className="primary-btn" onClick={onClose}>
            Done ✨
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   3. UPGRADED SAVE AS STUDIO MODAL (⇧⌘S)
   ========================================================================= */
interface SaveAsStudioModalProps {
  docTitle: string;
  currentFormat: string;
  currentPath?: string;
  onSaveAs: (opts: {
    filename: string;
    format: ExportFormat;
    switchActivePath: boolean;
  }) => Promise<string | null>;
  onOpenFile?: (path: string) => void;
  onRevealFinder?: (path: string) => void;
  onClose: () => void;
}

const SAVE_AS_FORMATS: { id: ExportFormat; name: string; tag: string; desc: string }[] = [
  { id: "docx", name: "Word Document (.docx)", tag: "Native OOXML", desc: "Full styles, tables, margins & images" },
  { id: "pdf", name: "Print-Ready PDF (.pdf)", tag: "Typst Pro", desc: "Bundled Pyidaungsu & Book fonts" },
  { id: "epub", name: "EPUB 3 Book (.epub)", tag: "E-Book", desc: "Embedded Myanmar font + TOC" },
  { id: "odt", name: "OpenDocument (.odt)", tag: "LibreOffice", desc: "Open standard rich document" },
  { id: "rtf", name: "Rich Text (.rtf)", tag: "Universal", desc: "Compatible with WordPad / TextEdit" },
  { id: "html", name: "Web Page (.html)", tag: "Single File", desc: "Responsive self-contained HTML5" },
  { id: "md", name: "Markdown (.md)", tag: "Plain Text", desc: "Clean portable Markdown" },
  { id: "txt", name: "Plain Text (.txt)", tag: "UTF-8", desc: "Unformatted raw text" },
];

export function SaveAsStudioModal({
  docTitle,
  currentFormat,
  currentPath,
  onSaveAs,
  onOpenFile,
  onRevealFinder,
  onClose,
}: SaveAsStudioModalProps) {
  const initFmt = (["docx", "pdf", "epub", "odt", "rtf", "html", "md", "txt"].includes(currentFormat)
    ? currentFormat
    : "docx") as ExportFormat;
  const [format, setFormat] = useState<ExportFormat>(initFmt);
  const [filename, setFilename] = useState<string>(docTitle || "Untitled Document");
  const [switchActivePath, setSwitchActivePath] = useState<boolean>(true);
  const [busy, setBusy] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const appendDateStamp = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (!filename.includes(stamp)) {
      setFilename(`${filename.trim()}_${stamp}`);
    }
  };

  const handleConfirm = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await onSaveAs({
        filename: filename.trim() || "Untitled Document",
        format,
        switchActivePath,
      });
      if (res) {
        setSavedPath(res);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Save As failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" style={{ width: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <Save size={16} />
            <span>Save As Studio (Choose Format &amp; Destination)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="studio-modal-scroll">
          {currentPath && (
            <div className="saveas-cur-path">
              <FileText size={13} />
              <span>Current saved file:</span>
              <code>{currentPath}</code>
            </div>
          )}

          <div className="exp-quick-bar">
            <label className="field-label" style={{ flex: 1 }}>
              New Filename (Myanmar &amp; English Unicode supported)
              <div className="exp-fn-wrap">
                <input
                  className="text-input"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleConfirm();
                  }}
                />
                <span className="exp-fn-ext">.{format}</span>
              </div>
            </label>
            <button type="button" className="secondary-btn" onClick={appendDateStamp}>
              + Date Suffix
            </button>
          </div>

          <div className="ls-section-lbl">Choose File Format</div>
          <div className="exp-format-grid">
            {SAVE_AS_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`exp-fmt-card ${format === f.id ? "active" : ""}`}
                onClick={() => setFormat(f.id)}
              >
                <div className="exp-fmt-top">
                  <strong>{f.name}</strong>
                  <span className="exp-fmt-badge">{f.tag}</span>
                </div>
                <small>{f.desc}</small>
              </button>
            ))}
          </div>

          <label className="toggle-row" style={{ padding: "8px 10px", borderRadius: 10, background: "var(--bg-app)", border: "1px solid var(--border)" }}>
            <span>
              <strong>Link active document to this new file</strong>
              <small style={{ display: "block", color: "var(--text-muted)" }}>
                When ON, pressing ⌘S later saves directly here without asking again. Turn OFF to save a separate copy.
              </small>
            </span>
            <input
              type="checkbox"
              checked={switchActivePath}
              onChange={(e) => setSwitchActivePath(e.target.checked)}
            />
          </label>

          {errorMsg && <div className="modal-status is-error">{errorMsg}</div>}
          {savedPath && (
            <div className="modal-status">
              <CheckCircle2 size={15} />
              <span style={{ flex: 1, wordBreak: "break-word" }}>Saved → {savedPath}</span>
              <div className="diff-actions">
                {onOpenFile && (
                  <button
                    type="button"
                    className="ribbon-pill-btn active"
                    onClick={() => onOpenFile(savedPath)}
                  >
                    <ExternalLink size={12} /> Open
                  </button>
                )}
                {onRevealFinder && (
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    onClick={() => onRevealFinder(savedPath)}
                  >
                    <FolderOpen size={12} /> Finder
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 10 }}>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={busy}
            onClick={() => void handleConfirm()}
          >
            <Save size={14} /> {busy ? "Saving…" : `Choose Location & Save .${format.toUpperCase()}…`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   4. UPGRADED SEARCHABLE KEYBOARD & TRACKPAD SHORTCUTS STUDIO (⌘/)
   ========================================================================= */
export function ShortcutsStudioModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!q) return KEYBOARD_SHORTCUT_GROUPS;
    return KEYBOARD_SHORTCUT_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (it) =>
          it.action.toLowerCase().includes(q) ||
          it.keys.toLowerCase().includes(q) ||
          g.title.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [q]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="ai-title">
            <Keyboard size={16} />
            <span>Keyboard &amp; Trackpad Shortcuts (40+ Commands)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="search-box" style={{ marginBottom: 8 }}>
          <Search size={13} className="search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shortcuts (Save, Footnote, Heading, Zoom, Trackpad)…"
            autoFocus
          />
          {query && (
            <button type="button" className="search-clear-btn" onClick={() => setQuery("")}>
              ×
            </button>
          )}
        </div>

        <div className="studio-modal-scroll">
          <div className="sc-shortcuts-grid">
            {filteredGroups.map((g) => (
              <div key={g.id} className="ls-box">
                <div className="ls-section-lbl">{g.title}</div>
                <div className="wc-table">
                  {g.items.map((it) => (
                    <div key={it.action}>
                      <span>{it.action}</span>
                      <kbd className="sc-kbd-pill">{it.keys}</kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
