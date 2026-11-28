import { useState } from "react";
import { CheckCircle2, FileUp, FolderOpen, RefreshCw, Trash2, X } from "lucide-react";
import {
  pickBatchOutputFolder,
  pickMultipleFilesForBatch,
  revealInFinder,
  runBatchConversion,
} from "../services/bridge";

interface BatchConvertModalProps {
  onClose: () => void;
}

const TARGET_FORMATS = [
  { value: "docx", label: "Word Document (.docx)" },
  { value: "pdf", label: "PDF Document (.pdf)" },
  { value: "odt", label: "OpenDocument Text (.odt)" },
  { value: "rtf", label: "Rich Text Format (.rtf)" },
  { value: "html", label: "HTML5 Web Page (.html)" },
  { value: "md", label: "Markdown (.md)" },
  { value: "tex", label: "LaTeX (.tex)" },
  { value: "txt", label: "Plain Text (.txt)" },
] as const;

export function BatchConvertModal({ onClose }: BatchConvertModalProps) {
  const [files, setFiles] = useState<string[]>([]);
  const [targetFormat, setTargetFormat] = useState<string>("docx");
  const [outputDir, setOutputDir] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleAddFiles = async () => {
    setError(null);
    try {
      const picked = await pickMultipleFilesForBatch();
      if (picked.length > 0) {
        setFiles((prev) => Array.from(new Set([...prev, ...picked])));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not pick files");
    }
  };

  const handlePickOutDir = async () => {
    setError(null);
    try {
      const dir = await pickBatchOutputFolder();
      if (dir) setOutputDir(dir);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not choose folder");
    }
  };

  const handleConvertAll = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    setResults([]);
    try {
      const out = await runBatchConversion(files, targetFormat, outputDir);
      setResults(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch conversion failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 620, maxWidth: "94vw", maxHeight: "86vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <RefreshCw size={15} /> Batch Document Conversion (`wordcraft-cli`)
          </h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p className="modal-hint" style={{ marginBottom: 12 }}>
          Convert multiple Word (`.docx`, `.doc`), `.odt`, `.rtf`, `.md`, `.html`, `.tex`, or `.txt` files at once via bundled `storytold/wordcraft`.
        </p>

        <div className="modal-row" style={{ marginBottom: 10 }}>
          <button type="button" className="secondary-btn" onClick={() => void handleAddFiles()}>
            <FileUp size={13} /> Select Source Files…
          </button>
          <select
            value={targetFormat}
            onChange={(e) => setTargetFormat(e.target.value)}
          >
            {TARGET_FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                To: {f.label}
              </option>
            ))}
          </select>
          <button type="button" className="secondary-btn" onClick={() => void handlePickOutDir()}>
            <FolderOpen size={13} /> {outputDir ? outputDir.split("/").pop() : "Default Exports Folder"}
          </button>
        </div>

        <div className="batch-file-list">
          {files.length === 0 ? (
            <p className="empty-hint">No source files selected yet.</p>
          ) : (
            files.map((fp) => (
              <div key={fp} className="batch-file-row">
                <span title={fp}>{fp.split("/").pop()}</span>
                <small>{fp}</small>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setFiles((fs) => fs.filter((x) => x !== fp))}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="fi-btn-grid" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="primary-btn"
            disabled={files.length === 0 || busy}
            onClick={() => void handleConvertAll()}
          >
            {busy ? "Converting Batch…" : `Convert ${files.length} File(s) → .${targetFormat}`}
          </button>
        </div>

        {error && (
          <div className="error-box" style={{ marginTop: 10 }}>
            {error}
          </div>
        )}

        {results.length > 0 && (
          <div className="modal-section" style={{ marginTop: 12 }}>
            <h4>
              <CheckCircle2 size={14} /> Completed ({results.length})
            </h4>
            <div className="batch-file-list">
              {results.map((r, i) => (
                <div key={i} className="batch-file-row">
                  <span>{r}</span>
                  {r.startsWith("/") && (
                    <button
                      type="button"
                      className="ribbon-pill-btn"
                      onClick={() => void revealInFinder(r)}
                    >
                      <FolderOpen size={11} /> Finder
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
