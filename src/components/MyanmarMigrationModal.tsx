import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Languages,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  convertHtmlZawgyiToUnicode,
  detectMyanmarEncoding,
  zawgyiToUnicode,
} from "../services/myanmarEncoding";

interface MyanmarMigrationModalProps {
  open: boolean;
  docTitle: string;
  currentHtml: string;
  currentMarkdown: string;
  canUndo: boolean;
  onApplyMigration: (convertedHtml: string, convertedMarkdown: string) => void;
  onUndoMigration: () => void;
  onClose: () => void;
}

export function MyanmarMigrationModal({
  open,
  docTitle,
  currentHtml,
  currentMarkdown,
  canUndo,
  onApplyMigration,
  onUndoMigration,
  onClose,
}: MyanmarMigrationModalProps) {
  const [forceConvertAll, setForceConvertAll] = useState(false);

  const detection = useMemo(
    () => detectMyanmarEncoding(currentMarkdown || currentHtml),
    [currentMarkdown, currentHtml]
  );

  const preview = useMemo(() => {
    if (!open) return { convertedHtml: currentHtml, convertedMd: currentMarkdown, runs: [] as Array<{ before: string; after: string }> };
    if (forceConvertAll) {
      const convertedMd = zawgyiToUnicode(currentMarkdown);
      const htmlRes = convertHtmlZawgyiToUnicode(currentHtml);
      return {
        convertedHtml: htmlRes.convertedHtml,
        convertedMd,
        runs:
          htmlRes.changedRuns.length > 0
            ? htmlRes.changedRuns
            : convertedMd !== currentMarkdown
            ? [{ before: currentMarkdown.slice(0, 200), after: convertedMd.slice(0, 200) }]
            : [],
      };
    }
    const htmlRes = convertHtmlZawgyiToUnicode(currentHtml);
    const convertedMd =
      detection.encoding === "zawgyi" || detection.encoding === "mixed"
        ? zawgyiToUnicode(currentMarkdown)
        : currentMarkdown;
    return {
      convertedHtml: htmlRes.convertedHtml,
      convertedMd,
      runs: htmlRes.changedRuns,
    };
  }, [open, currentHtml, currentMarkdown, forceConvertAll, detection.encoding]);

  if (!open) return null;

  const isZawgyi = detection.encoding === "zawgyi" || detection.encoding === "mixed";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 760, maxWidth: "95vw", maxHeight: "88dvh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <Languages size={16} />
            <h3>Myanmar Document Migration · Zawgyi → Unicode (Preview &amp; Undo)</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: "14px 18px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
          <div className={`nf-mig-banner ${isZawgyi ? "warn" : "ok"}`}>
            {isZawgyi ? <ShieldAlert size={18} /> : <CheckCircle2 size={18} />}
            <div>
              <strong>
                {docTitle} —{" "}
                {detection.encoding === "zawgyi"
                  ? `Zawgyi-One Detected (${Math.round(detection.confidence * 100)}% confidence)`
                  : detection.encoding === "mixed"
                  ? "Mixed Zawgyi + Unicode Detected"
                  : detection.encoding === "unicode"
                  ? `Clean Myanmar Unicode (${Math.round(detection.confidence * 100)}% confidence)`
                  : "No Zawgyi Encoding Detected"}
              </strong>
              <p className="bilingual-sub" style={{ margin: "3px 0 0" }}>
                {isZawgyi
                  ? "မူရင်း Formatting (Fonts, Tables, Colors, Styles) မပျက်စေဘဲ Zawgyi မှ Myanmar Unicode သို့ Preview ကြည့်ပြီး ပြောင်းလဲနိုင်ပါသည်။"
                  : "ဤစာမူသည် Unicode စံစနစ်ဖြင့် မှန်ကန်ပြီးသားဖြစ်ပါသည်။ လိုအပ်ပါက Force Convert ဖြင့် စစ်ဆေးနိုင်ပါသည်။"}
              </p>
            </div>
          </div>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={forceConvertAll}
              onChange={(e) => setForceConvertAll(e.target.checked)}
            />
            Force convert even low-confidence / short Zawgyi passages
          </label>

          <div className="nf-mig-preview-list">
            <div className="nf-mig-preview-head">
              <span>Before (Original / Zawgyi)</span>
              <span>After (Converted Unicode)</span>
            </div>
            {preview.runs.length === 0 ? (
              <div className="nf-rp-empty">
                No Zawgyi text runs need conversion in this document.
              </div>
            ) : (
              preview.runs.map((r, i) => (
                <div key={i} className="nf-mig-row">
                  <div className="nf-mig-before">{r.before}</div>
                  <ArrowRight size={14} className="nf-mig-arrow" />
                  <div className="nf-mig-after">{r.after}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            padding: "12px 18px",
            borderTop: "1px solid var(--border)",
          }}
        >
          <button
            type="button"
            className="nf-dd-btn"
            disabled={!canUndo}
            onClick={onUndoMigration}
            title="Restore the exact pre-migration HTML & Markdown"
          >
            <RotateCcw size={13} /> Undo Last Migration
          </button>

          <div style={{ display: "inline-flex", gap: 8 }}>
            <button type="button" className="nf-dd-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={preview.runs.length === 0 && !forceConvertAll}
              onClick={() => {
                onApplyMigration(preview.convertedHtml, preview.convertedMd);
              }}
            >
              <Sparkles size={13} /> Convert to Unicode (Preserve Formatting)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
