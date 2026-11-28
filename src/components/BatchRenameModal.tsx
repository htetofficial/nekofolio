import { useMemo, useState } from "react";
import { X, ArrowRight, CheckCircle2, FileEdit } from "lucide-react";
import type { BatchRenameOps } from "../types/studio";

export interface RenameTargetItem {
  id: string;
  currentName: string;
  ext: string;
  isDiskPath?: boolean;
}

interface BatchRenameModalProps {
  items: RenameTargetItem[];
  onConfirm: (
    renamed: { id: string; nextStem: string }[],
    ops: BatchRenameOps
  ) => Promise<void> | void;
  onClose: () => void;
}

function applyStemOps(stem: string, idx: number, ops: BatchRenameOps): string {
  let next = stem;
  if (ops.find) {
    next = next.split(ops.find).join(ops.replace ?? "");
  }
  switch (ops.case_mode) {
    case "lower":
      next = next.toLowerCase();
      break;
    case "upper":
      next = next.toUpperCase();
      break;
    case "kebab":
      next = next.trim().split(/\s+/).join("-").toLowerCase();
      break;
    case "snake":
      next = next.trim().split(/\s+/).join("_").toLowerCase();
      break;
    case "title":
      next = next
        .split(/\s+/)
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ""))
        .join(" ");
      break;
    default:
      break;
  }
  const seq = ops.seq_start && ops.seq_start > 0
    ? `_${String(ops.seq_start + idx).padStart(3, "0")}`
    : "";
  return `${ops.prefix || ""}${next.trim()}${ops.suffix || ""}${seq}`;
}

export function BatchRenameModal({
  items,
  onConfirm,
  onClose,
}: BatchRenameModalProps) {
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const [useSeq, setUseSeq] = useState(false);
  const [seqStart, setSeqStart] = useState(1);
  const [caseMode, setCaseMode] = useState<NonNullable<BatchRenameOps["case_mode"]>>("keep");
  const [busy, setBusy] = useState(false);

  const ops: BatchRenameOps = useMemo(
    () => ({
      find: find || undefined,
      replace,
      prefix: prefix || undefined,
      suffix: suffix || undefined,
      seq_start: useSeq ? seqStart : undefined,
      case_mode: caseMode,
    }),
    [find, replace, prefix, suffix, useSeq, seqStart, caseMode]
  );

  const preview = useMemo(
    () =>
      items.map((it, idx) => {
        const stem = it.currentName.replace(/\.[^.]+$/, "");
        const nextStem = applyStemOps(stem, idx, ops) || stem;
        return {
          id: it.id,
          oldDisplay: `${stem}.${it.ext}`,
          newDisplay: `${nextStem}.${it.ext}`,
          nextStem,
        };
      }),
    [items, ops]
  );

  const handleApply = async () => {
    setBusy(true);
    try {
      await onConfirm(
        preview.map((p) => ({ id: p.id, nextStem: p.nextStem })),
        ops
      );
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 640, maxWidth: "94vw", maxHeight: "86vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <FileEdit size={16} />
            <h3>Batch Rename ({items.length} selected)</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="batch-rename-form">
          <div className="br-grid">
            <label className="field-label">
              Find Text
              <input
                className="text-input"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder="e.g. Draft"
              />
            </label>
            <label className="field-label">
              Replace With
              <input
                className="text-input"
                value={replace}
                onChange={(e) => setReplace(e.target.value)}
                placeholder="e.g. Final"
              />
            </label>
            <label className="field-label">
              Prefix
              <input
                className="text-input"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="2026_"
              />
            </label>
            <label className="field-label">
              Suffix
              <input
                className="text-input"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                placeholder="_v2"
              />
            </label>
            <label className="field-label">
              Case Style
              <select
                value={caseMode}
                onChange={(e) =>
                  setCaseMode(e.target.value as NonNullable<BatchRenameOps["case_mode"]>)
                }
              >
                <option value="keep">Keep Original</option>
                <option value="title">Title Case</option>
                <option value="lower">lowercase</option>
                <option value="upper">UPPERCASE</option>
                <option value="kebab">kebab-case</option>
                <option value="snake">snake_case</option>
              </select>
            </label>
            <div className="field-label">
              <span>Sequential Numbering</span>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={useSeq}
                  onChange={(e) => setUseSeq(e.target.checked)}
                />
                <input
                  type="number"
                  className="text-input"
                  style={{ width: 80 }}
                  disabled={!useSeq}
                  min={1}
                  value={seqStart}
                  onChange={(e) => setSeqStart(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="br-preview-list">
          {preview.map((row) => (
            <div key={row.id} className="br-preview-row">
              <span className="br-old">{row.oldDisplay}</span>
              <ArrowRight size={13} />
              <strong className="br-new">{row.newDisplay}</strong>
            </div>
          ))}
        </div>

        <div className="ps-footer">
          <span className="ps-hint">Extensions (.docx, .odt, .md, etc.) remain preserved.</span>
          <div className="diff-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={busy}
              onClick={() => void handleApply()}
            >
              <CheckCircle2 size={14} /> Rename {items.length} Files
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
