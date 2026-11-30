import { useState } from "react";
import {
  X,
  FileText,
  FilePlus2,
  Copy,
  FolderOpen,
  ClipboardPaste,
  Globe,
  LayoutGrid,
  FileCode2,
  FileType,
  Sparkles,
  ArrowRight,
  Loader2,
} from "lucide-react";
import type { DocFileFormat, ManuscriptDoc } from "../types/studio";
import { getUiStrings, type UiLang } from "../services/localization";

export interface FormatCardMeta {
  format: DocFileFormat;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  primary?: boolean;
}

export const PRIMARY_CREATE_FORMATS: FormatCardMeta[] = [
  {
    format: "docx",
    title: "Blank Document",
    subtitle: "DOCX · Microsoft Word Compatible",
    badge: ".docx",
    accent: "#2563eb",
    primary: true,
  },
  {
    format: "odt",
    title: "ODT Document",
    subtitle: "OpenDocument · LibreOffice & ISO",
    badge: ".odt",
    accent: "#059669",
    primary: true,
  },
  {
    format: "rtf",
    title: "RTF Document",
    subtitle: "Rich Text Format · Universal",
    badge: ".rtf",
    accent: "#d97706",
    primary: true,
  },
  {
    format: "txt",
    title: "TXT Document",
    subtitle: "Plain Text · Lightweight UTF-8",
    badge: ".txt",
    accent: "#475569",
    primary: true,
  },
];

export const OTHER_CREATE_FORMATS: FormatCardMeta[] = [
  {
    format: "md",
    title: "Markdown (.md)",
    subtitle: "Clean structured prose & code blocks",
    badge: ".md",
    accent: "#7c3aed",
  },
  {
    format: "html",
    title: "HTML (.html)",
    subtitle: "Semantic web document with styling",
    badge: ".html",
    accent: "#ea580c",
  },
  {
    format: "dotx",
    title: "DOCX Template (.dotx)",
    subtitle: "Reusable Word template blueprint",
    badge: ".dotx",
    accent: "#1d4ed8",
  },
  {
    format: "ott",
    title: "ODT Template (.ott)",
    subtitle: "Reusable OpenDocument template",
    badge: ".ott",
    accent: "#0d9488",
  },
  {
    format: "tex",
    title: "LaTeX Paper (.tex)",
    subtitle: "Academic TeX / journal manuscript",
    badge: ".tex",
    accent: "#0f766e",
  },
  {
    format: "typ",
    title: "Typst Source (.typ)",
    subtitle: "Next-gen book & thesis typesetting",
    badge: ".typ",
    accent: "#0284c7",
  },
  {
    format: "rst",
    title: "reStructuredText (.rst)",
    subtitle: "Sphinx documentation & manuals",
    badge: ".rst",
    accent: "#4f46e5",
  },
  {
    format: "adoc",
    title: "AsciiDoc (.adoc)",
    subtitle: "Technical book & docs format",
    badge: ".adoc",
    accent: "#b45309",
  },
  {
    format: "org",
    title: "Org-Mode (.org)",
    subtitle: "Structured research notes & outlines",
    badge: ".org",
    accent: "#6d28d9",
  },
  {
    format: "fountain",
    title: "Screenplay (.fountain)",
    subtitle: "Film, drama & dialogue scripts",
    badge: ".fountain",
    accent: "#be123c",
  },
  {
    format: "wiki",
    title: "MediaWiki (.wiki)",
    subtitle: "Wikipedia & encyclopedia drafts",
    badge: ".wiki",
    accent: "#334155",
  },
  {
    format: "xml",
    title: "DocBook XML (.xml)",
    subtitle: "Structured publishing XML",
    badge: ".xml",
    accent: "#9333ea",
  },
  {
    format: "json",
    title: "Structured JSON (.json)",
    subtitle: "Portable data & manuscript JSON",
    badge: ".json",
    accent: "#0369a1",
  },
  {
    format: "csv",
    title: "Data Table (.csv)",
    subtitle: "Spreadsheet-ready tabular notes",
    badge: ".csv",
    accent: "#15803d",
  },
];

interface NewDocumentModalProps {
  uiLanguage: UiLang;
  projectDocs: ManuscriptDoc[];
  activeDocId?: string;
  onCreateBlankFormat: (format: DocFileFormat, customName?: string) => void;
  onOpenTemplateGallery: () => void;
  onCreateFromExisting: () => void;
  onDuplicateDoc: (docId: string) => void;
  onImportDocument: () => void;
  onCreateFromClipboard: () => void;
  onCreateFromUrl: (url: string) => Promise<void>;
  onClose: () => void;
}

export function NewDocumentModal({
  uiLanguage,
  projectDocs,
  activeDocId,
  onCreateBlankFormat,
  onOpenTemplateGallery,
  onCreateFromExisting,
  onDuplicateDoc,
  onImportDocument,
  onCreateFromClipboard,
  onCreateFromUrl,
  onClose,
}: NewDocumentModalProps) {
  const s = getUiStrings(uiLanguage);
  const [docTitle, setDocTitle] = useState("");
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [urlLoading, setUrlLoading] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [showDupPicker, setShowDupPicker] = useState(false);
  const [dupTargetId, setDupTargetId] = useState(
    activeDocId || projectDocs.find((d) => !d.trashed)?.id || ""
  );

  const handleFetchUrl = async () => {
    if (!urlInput.trim()) return;
    setUrlLoading(true);
    setUrlError(null);
    try {
      await onCreateFromUrl(urlInput.trim());
      onClose();
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : "Failed to fetch webpage");
    } finally {
      setUrlLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card new-doc-modal-card"
        style={{ width: 820, maxWidth: "95vw", maxHeight: "88vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <FilePlus2 size={16} />
            <h3>{s.createNewSection}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="nd-title-row">
          <input
            className="text-input"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder={
              uiLanguage === "my"
                ? "Document အမည် (ထည့်သွင်းနိုင်သည် — ဥပမာ Chapter 2)"
                : "Optional document name (e.g. Research Proposal)…"
            }
          />
        </div>

        <div className="nd-section-label">{s.createNewSection}</div>
        <div className="nd-primary-grid">
          {PRIMARY_CREATE_FORMATS.map((f) => (
            <button
              key={f.format}
              type="button"
              className="nd-format-card"
              onClick={() => {
                onCreateBlankFormat(f.format, docTitle.trim() || undefined);
                onClose();
              }}
            >
              <div className="nd-format-badge" style={{ background: f.accent }}>
                {f.badge}
              </div>
              <div className="nd-format-meta">
                <strong>{f.title}</strong>
                <span>{f.subtitle}</span>
              </div>
              <ArrowRight size={14} className="nd-arrow" />
            </button>
          ))}
        </div>

        <div className="nd-section-label">{s.otherFormats}</div>
        <div className="nd-secondary-grid">
          {OTHER_CREATE_FORMATS.map((f) => (
            <button
              key={f.format}
              type="button"
              className="nd-compact-card"
              onClick={() => {
                onCreateBlankFormat(f.format, docTitle.trim() || undefined);
                onClose();
              }}
            >
              <span className="nd-ext-pill" style={{ background: `${f.accent}18`, color: f.accent }}>
                {f.badge}
              </span>
              <div>
                <strong>{f.title}</strong>
                <small>{f.subtitle}</small>
              </div>
            </button>
          ))}
        </div>

        <div className="nd-section-label">{s.moreNewOptions}</div>
        <div className="nd-options-grid">
          <button
            type="button"
            className="nd-option-btn"
            onClick={() => {
              onClose();
              onOpenTemplateGallery();
            }}
          >
            <LayoutGrid size={15} />
            <span>{s.optFromTemplate}</span>
          </button>

          <button
            type="button"
            className="nd-option-btn"
            onClick={() => {
              onClose();
              onCreateFromExisting();
            }}
          >
            <FileText size={15} />
            <span>{s.optFromExisting}</span>
          </button>

          <button
            type="button"
            className={`nd-option-btn ${showDupPicker ? "active" : ""}`}
            onClick={() => setShowDupPicker((v) => !v)}
          >
            <Copy size={15} />
            <span>{s.optDuplicate}</span>
          </button>

          <button
            type="button"
            className="nd-option-btn"
            onClick={() => {
              onClose();
              onImportDocument();
            }}
          >
            <FolderOpen size={15} />
            <span>{s.optImport}</span>
          </button>

          <button
            type="button"
            className="nd-option-btn"
            onClick={() => {
              onClose();
              onCreateFromClipboard();
            }}
          >
            <ClipboardPaste size={15} />
            <span>{s.optClipboard}</span>
          </button>

          <button
            type="button"
            className={`nd-option-btn ${showUrlForm ? "active" : ""}`}
            onClick={() => setShowUrlForm((v) => !v)}
          >
            <Globe size={15} />
            <span>{s.optFromUrl}</span>
          </button>
        </div>

        {showDupPicker && (
          <div className="nd-inline-drawer">
            <label className="field-label" style={{ flex: 1 }}>
              Choose Document to Duplicate
              <select
                value={dupTargetId}
                onChange={(e) => setDupTargetId(e.target.value)}
              >
                {projectDocs
                  .filter((d) => !d.trashed)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} (.{d.fileFormat || "docx"})
                    </option>
                  ))}
              </select>
            </label>
            <button
              type="button"
              className="primary-btn"
              disabled={!dupTargetId}
              onClick={() => {
                onDuplicateDoc(dupTargetId);
                onClose();
              }}
            >
              <Copy size={13} /> Duplicate Now
            </button>
          </div>
        )}

        {showUrlForm && (
          <div className="nd-inline-drawer">
            <div style={{ flex: 1 }}>
              <label className="field-label">
                Webpage URL (Article, Wikipedia, Docs, Blog)
                <input
                  className="text-input"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://en.wikipedia.org/wiki/Myanmar"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleFetchUrl();
                  }}
                />
              </label>
              {urlError && <div className="ps-error-inline">{urlError}</div>}
            </div>
            <button
              type="button"
              className="primary-btn"
              disabled={urlLoading || !urlInput.trim()}
              onClick={() => void handleFetchUrl()}
            >
              {urlLoading ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
              Fetch &amp; Create
            </button>
          </div>
        )}

        <div className="nd-tip-bar">
          <FileType size={12} /> <FileCode2 size={12} />
          <span>
            Supports Finder “Open With”, external file Drag &amp; Drop, and offline Wordcraft conversion across DOCX, ODT, RTF, TXT, MD, HTML, DOTX, and OTT.
          </span>
        </div>
      </div>
    </div>
  );
}
