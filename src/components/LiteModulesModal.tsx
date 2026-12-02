import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, HardDrive, Package, Trash2, X } from "lucide-react";
import {
  LITE_MODULES,
  downloadLiteModule,
  getAllLiteModuleStatuses,
  removeLiteModule,
  type LiteDownloadProgress,
  type LiteModuleId,
  type LiteModuleStatus,
} from "../services/liteModuleManager";
import { formatBytes } from "../services/offlineWebPack";
import { emitCuteToast } from "./CuteFeedback";

interface LiteModulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function LiteModulesModal({ open, onClose }: LiteModulesModalProps) {
  const [statuses, setStatuses] = useState<Record<LiteModuleId, LiteModuleStatus> | null>(null);
  const [activeDownload, setActiveDownload] = useState<LiteDownloadProgress | null>(null);
  const [busyId, setBusyId] = useState<LiteModuleId | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    const s = await getAllLiteModuleStatuses();
    setStatuses(s);
  }, []);

  useEffect(() => {
    if (open) void refresh();
  }, [open, refresh]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!open) return null;

  const handleDownload = async (id: LiteModuleId) => {
    if (busyId) return;
    setBusyId(id);
    setErrMsg(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await downloadLiteModule(id, (p) => setActiveDownload(p), ctrl.signal);
      await refresh();
      emitCuteToast("success", "Module downloaded & ready offline ✓");
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        const msg = err instanceof Error ? err.message : "Download failed";
        setErrMsg(msg);
        emitCuteToast("error", msg);
      }
    } finally {
      abortRef.current = null;
      setBusyId(null);
      setActiveDownload(null);
    }
  };

  const handleRemove = async (id: LiteModuleId) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const freed = await removeLiteModule(id);
      await refresh();
      emitCuteToast("info", `Removed module (${formatBytes(freed)} freed) ✓`);
    } finally {
      setBusyId(null);
    }
  };

  const totalInstalledBytes = statuses
    ? Object.values(statuses).reduce((sum, s) => sum + (s.storedBytes || 0), 0)
    : 0;

  return (
    <div
      className="nf-book-studio-backdrop"
      role="dialog"
      aria-label="Neko Desktop Lite — On-Demand Modules"
      onClick={onClose}
    >
      <div
        className="nf-lite-mod-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="nf-lite-mod-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Package size={18} style={{ color: "var(--accent)" }} />
            <div>
              <strong>🧩 Neko Desktop Lite · On-Demand Modules</strong>
              <small>
                AI, Dictionaries &amp; OCR ကို လိုအပ်မှ Download လုပ်ပြီး 100% Offline အသုံးပြုနိုင်ပါသည်
              </small>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>

        <div className="nf-lite-mod-banner">
          <span>
            ✨ <strong>Included in Core Lite (~18 MB):</strong> All 6 Neko Ecosystem Apps
            (NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote), 17 Fonts, Keyboard
            &amp; Calculator.
          </span>
          <span className="nf-lite-storage-pill">
            <HardDrive size={12} /> Optional Packs: {formatBytes(totalInstalledBytes)}
          </span>
        </div>

        {errMsg && (
          <div className="nf-lite-mod-err">
            ⚠️ {errMsg}
          </div>
        )}

        <div className="nf-lite-mod-list">
          {LITE_MODULES.map((mod) => {
            const st = statuses?.[mod.id];
            const isInstalled = Boolean(st?.installed);
            const isDownloading = activeDownload?.moduleId === mod.id;
            return (
              <div key={mod.id} className={`nf-lite-mod-card ${isInstalled ? "installed" : ""}`}>
                <div className="nf-lite-mod-ico">{mod.icon}</div>
                <div className="nf-lite-mod-info">
                  <div className="nf-lite-mod-top">
                    <strong>{mod.titleEn}</strong>
                    <span className="nf-lite-mod-size">~{mod.approxMb} MB</span>
                  </div>
                  <div className="nf-lite-mod-my">{mod.titleMy}</div>
                  <p>{mod.descEn}</p>

                  {isDownloading && activeDownload && (
                    <div className="nf-lite-mod-prog">
                      <div className="nf-lite-mod-bar">
                        <div style={{ width: `${activeDownload.percent}%` }} />
                      </div>
                      <small>
                        {activeDownload.percent}% · {formatBytes(activeDownload.downloadedBytes)} /{" "}
                        {formatBytes(activeDownload.totalBytes)} ({activeDownload.currentFile})
                      </small>
                    </div>
                  )}
                </div>

                <div className="nf-lite-mod-actions">
                  {isDownloading ? (
                    <button
                      type="button"
                      className="nf-dd-btn"
                      onClick={() => abortRef.current?.abort()}
                    >
                      Cancel
                    </button>
                  ) : isInstalled ? (
                    <>
                      <span className="nf-lite-ok-tag">
                        <CheckCircle2 size={13} /> Ready Offline
                      </span>
                      <button
                        type="button"
                        className="nf-dd-btn"
                        disabled={Boolean(busyId)}
                        onClick={() => void handleRemove(mod.id)}
                        title="Remove pack to free device storage"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="nf-dd-btn primary"
                      disabled={Boolean(busyId)}
                      onClick={() => void handleDownload(mod.id)}
                    >
                      <Download size={13} /> Download
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
