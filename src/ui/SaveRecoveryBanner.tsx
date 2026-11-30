/* Visible Storage Failure Alert & Emergency JSON Backup Banner
 * Guarantees storage write failures are NEVER silently swallowed.
 */
import { AlertTriangle, Download, RefreshCw, X } from "lucide-react";
import type { SaveStatusEvent } from "../persistence/incrementalStore";

export interface SaveRecoveryBannerProps {
  saveStatus: SaveStatusEvent | null;
  onRetrySave: () => void;
  onDownloadEmergencyBackup: () => void;
  onDismiss: () => void;
}

export function SaveRecoveryBanner({
  saveStatus,
  onRetrySave,
  onDownloadEmergencyBackup,
  onDismiss,
}: SaveRecoveryBannerProps) {
  if (!saveStatus || saveStatus.ok) return null;

  return (
    <div className="nf-save-error-banner" role="alert" aria-live="assertive">
      <div className="nf-save-error-copy">
        <AlertTriangle size={16} />
        <div>
          <strong>
            Storage Save Failed · စာဖိုင်သိမ်းဆည်းမှု မအောင်မြင်ပါ
          </strong>
          <p>
            {saveStatus.error ||
              "IndexedDB / local disk save failed. Please export an Emergency Backup immediately so you do not lose your work."}
          </p>
        </div>
      </div>

      <div className="nf-save-error-actions">
        <button
          type="button"
          className="nf-save-err-btn primary"
          onClick={onDownloadEmergencyBackup}
        >
          <Download size={13} />
          <span>Emergency Backup (.json)</span>
        </button>
        <button
          type="button"
          className="nf-save-err-btn"
          onClick={onRetrySave}
        >
          <RefreshCw size={13} />
          <span>Retry Save</span>
        </button>
        <button
          type="button"
          className="nf-save-err-close"
          onClick={onDismiss}
          title="Dismiss warning"
          aria-label="Dismiss save warning"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
