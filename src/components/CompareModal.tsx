import { useMemo, useState } from "react";
import DiffMatchPatch from "diff-match-patch";
import { X, GitCompare } from "lucide-react";
import type { ManuscriptDoc } from "../types/studio";

interface CompareModalProps {
  docs: ManuscriptDoc[];
  activeDocId: string;
  onClose: () => void;
}

export function CompareModal({
  docs,
  activeDocId,
  onClose,
}: CompareModalProps) {
  const [leftId, setLeftId] = useState(activeDocId);
  const [rightId, setRightId] = useState(
    docs.find((d) => d.id !== activeDocId)?.id ?? activeDocId
  );

  const leftDoc = docs.find((d) => d.id === leftId);
  const rightDoc = docs.find((d) => d.id === rightId);

  const diffs = useMemo(() => {
    if (!leftDoc || !rightDoc) return [];
    const dmp = new DiffMatchPatch();
    const d = dmp.diff_main(leftDoc.markdown, rightDoc.markdown);
    dmp.diff_cleanupSemantic(d);
    return d;
  }, [leftDoc, rightDoc]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 680, maxHeight: "84vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <GitCompare size={16} />
            <span>Compare Documents (Track Changes)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="settings-row" style={{ marginBottom: 12 }}>
          <label className="field-label" style={{ flex: 1 }}>
            Original Document
            <select value={leftId} onChange={(e) => setLeftId(e.target.value)}>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label" style={{ flex: 1 }}>
            Revised Document
            <select value={rightId} onChange={(e) => setRightId(e.target.value)}>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="diff-card" style={{ margin: 0, flex: 1, overflow: "auto" }}>
          <div className="diff-body" style={{ maxHeight: "none" }}>
            {diffs.map(([op, text], idx) => {
              if (op === 0) return <span key={idx}>{text}</span>;
              if (op === -1)
                return (
                  <del key={idx} className="diff-del">
                    {text}
                  </del>
                );
              return (
                <ins key={idx} className="diff-ins">
                  {text}
                </ins>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
