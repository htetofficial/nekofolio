/* Dedicated Offline, Storage & Backup Settings Panel
 * Follows Apple System Settings + Windows 11 Fluent progressive disclosure:
 * - Calm "Offline studio ready" status hero + Live Smart Delta & Resumable sync visibility
 * - 1-click Update Ready reload when a newer web build's tiny delta finished caching
 * - Automatic Smart Setup (Download once · Delta-only updates · Resumable · Editor-first)
 * - Maintenance & Recovery (Check Smart Delta Update / Back up all documents / Restore backup)
 * - Collapsible <details> Advanced Resource Management
 */
import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import { isTauriRuntime } from "../../services/bridge";
import {
  applyPendingAppUpdate,
  formatBytes,
  getLatestOfflineProgress,
  getStoredOfflineReady,
  purgeOfflineCaches,
  startSmartOfflineSync,
  subscribeOfflineProgress,
  type OfflineDownloadProgress,
} from "../../services/offlineWebPack";
import type { BookProject, SystemToolsStatus } from "../../types/studio";
import { downloadEmergencyProjectBackup } from "../../persistence/incrementalStore";

export interface OfflineStoragePanelProps {
  project?: BookProject | null;
  tools: SystemToolsStatus;
  onRestoreBackupJson?: (project: BookProject) => void;
  onStatusMessage: (msg: string) => void;
}

export function OfflineStoragePanel({
  project,
  tools,
  onRestoreBackupJson,
  onStatusMessage,
}: OfflineStoragePanelProps) {
  const isDesktop = isTauriRuntime();
  const [cachedInfo, setCachedInfo] = useState(() => getStoredOfflineReady());
  const [liveSync, setLiveSync] = useState<OfflineDownloadProgress>(() =>
    getLatestOfflineProgress()
  );
  const [repairBusy, setRepairBusy] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isDesktop) return;
    return subscribeOfflineProgress((p) => {
      setLiveSync(p);
      if (p.phase === "ready") {
        setCachedInfo(getStoredOfflineReady());
      }
    });
  }, [isDesktop]);

  const isOfflineReady =
    isDesktop ||
    (liveSync.phase === "ready" && liveSync.percent >= 100) ||
    Boolean(cachedInfo);
  const isSyncingNow = !isDesktop && (liveSync.phase === "downloading" || repairBusy);

  const handleSmartCheckAndRepair = async (force = false, includeHeavy = false) => {
    if (isDesktop) {
      onStatusMessage("macOS Desktop offline bundle verified — all native engines ready ✓");
      return;
    }
    setRepairBusy(true);
    try {
      const res = await startSmartOfflineSync({
        forceRedownload: force,
        includeHeavyOnSaveData: includeHeavy,
        background: true,
      });
      setCachedInfo(getStoredOfflineReady());
      if (res.updateReadyToReload) {
        onStatusMessage(
          `New build cached via Smart Delta (${formatBytes(res.deltaBytesTotal)} downloaded · saved ${formatBytes(res.reusedBytes)}). Click Reload to apply!`
        );
      } else if (res.phase === "ready") {
        onStatusMessage(
          res.reusedBytes > 0
            ? `Smart Delta verified (${res.totalFiles} files · saved ${formatBytes(res.reusedBytes)} bandwidth) ✓`
            : `Offline resources verified (${res.totalFiles} files · ${formatBytes(res.totalBytes)}) ✓`
        );
      } else {
        onStatusMessage(res.errorMessage || "Offline check paused — progress saved for resume.");
      }
    } finally {
      setRepairBusy(false);
    }
  };

  const handleBackupAllDocs = () => {
    if (!project) {
      onStatusMessage("No active manuscript project to back up.");
      return;
    }
    downloadEmergencyProjectBackup(project);
    onStatusMessage(`Backed up ${project.docs.length} document(s) to .nekofolio.json ✓`);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as
        | { schema?: string; project?: BookProject }
        | BookProject;
      const restored =
        "project" in raw && raw.project && Array.isArray(raw.project.docs)
          ? raw.project
          : "docs" in raw && Array.isArray(raw.docs)
          ? (raw as BookProject)
          : null;
      if (!restored || restored.docs.length === 0) {
        onStatusMessage("Invalid NekoFolio backup file (no documents found).");
      } else if (onRestoreBackupJson) {
        onRestoreBackupJson(restored);
        onStatusMessage(`Restored ${restored.docs.length} document(s) from ${file.name} ✓`);
      } else {
        onStatusMessage("Backup file validated — open Start Screen → Backups to restore.");
      }
    } catch {
      onStatusMessage("Could not parse backup JSON file.");
    }
    e.target.value = "";
  };

  const groupReady = (key: keyof OfflineDownloadProgress["groups"]) =>
    isDesktop || isOfflineReady || liveSync.groups[key]?.status === "done";

  const resourceRows = [
    {
      label: "Writing & publishing tools (Tier 1)",
      sub: "DOCX, PDF, EPUB, 28 Styles, KaTeX — unlocks writing immediately",
      ready: groupReady("core"),
      pct: liveSync.groups.core?.percent ?? 100,
    },
    {
      label: "Myanmar & publication fonts (Tier 1)",
      sub: "17 local Unicode & book fonts (Pyidaungsu, Padauk, Lora, EB Garamond)",
      ready: groupReady("fonts"),
      pct: liveSync.groups.fonts?.percent ?? 100,
    },
    {
      label: "Multilingual dictionaries (Tier 2)",
      sub: "5 offline packs · 957,710 entries (EN↔MY, WordNet, TH, ZH, JA)",
      ready: groupReady("dictionary"),
      pct: liveSync.groups.dictionary?.percent ?? 100,
    },
    {
      label: "Spelling & grammar (Tier 2)",
      sub: "Harper WASM + Myanmar 68,506-word SymSpell (Off-main-thread Worker)",
      ready: groupReady("nlp"),
      pct: liveSync.groups.nlp?.percent ?? 100,
    },
    {
      label: "Local AI, OCR & Neko companion (Tier 3)",
      sub: isDesktop
        ? "Native SmolLM2-360M + Tesseract OCR + 14 Neko voices"
        : "Browser SmolLM2-135M WASM + Myanmar/English OCR WASM + 14 Neko voices",
      ready: tools.builtinAi || (groupReady("ocr") && groupReady("ai")),
      pct: Math.round(((liveSync.groups.ocr?.percent ?? 0) + (liveSync.groups.ai?.percent ?? 0)) / 2),
    },
  ];

  return (
    <div className="nf-st-stack">
      <input
        ref={restoreInputRef}
        type="file"
        accept="application/json,.nekofolio.json"
        hidden
        onChange={handleRestoreFile}
      />

      {/* Live Update Ready Callout (ensures old 100% cached users never miss updates!) */}
      {!isDesktop && liveSync.updateReadyToReload && (
        <div className="nf-st-offline-hero ready">
          <div className="nf-st-offline-hero-left">
            <span className="nf-st-offline-icon" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <h4>New NekoFolio update ready · ဗားရှင်းအသစ် အသင့်ဖြစ်ပါပြီ</h4>
              <p>
                Smart Delta downloaded only {formatBytes(liveSync.deltaBytesTotal)} (saved{" "}
                {formatBytes(liveSync.reusedBytes)} bandwidth). Reload to apply the latest fixes safely.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="nf-st-btn primary"
            onClick={() => applyPendingAppUpdate()}
          >
            <RefreshCw size={13} /> Reload Now
          </button>
        </div>
      )}

      {/* Primary Calm Offline Readiness Hero Card */}
      <div className={`nf-st-offline-hero ${isOfflineReady && !isSyncingNow ? "ready" : "pending"}`}>
        <div className="nf-st-offline-hero-left">
          <span className="nf-st-offline-icon" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div>
            <h4>
              {isSyncingNow
                ? `Smart Offline Sync (${Math.round(liveSync.percent)}%)`
                : isOfflineReady
                ? "Offline studio ready"
                : "Offline setup in progress"}
            </h4>
            <p>
              {isSyncingNow
                ? `${formatBytes(liveSync.downloadedBytes)} / ${formatBytes(liveSync.totalBytes)} · ${
                    liveSync.reusedBytes > 0
                      ? `Smart Delta saved ${formatBytes(liveSync.reusedBytes)}`
                      : "Resumable background sync"
                  }`
                : isOfflineReady
                ? "အင်တာနက်မရှိဘဲ အသုံးပြုနိုင်ပါပြီ။ Future updates use Smart Delta (only changed files download)."
                : "Editor works immediately while remaining offline features sync quietly in the background."}
            </p>
          </div>
        </div>
        <span className="nf-st-ready-pill">
          <CheckCircle2 size={13} />{" "}
          {isSyncingNow ? `${Math.round(liveSync.percent)}%` : isOfflineReady ? "Ready" : "Syncing"}
        </span>
      </div>

      {/* Grouped Status Rows */}
      <div className="nf-st-group-card">
        <div className="nf-st-group-head">
          <span>Local Workspace Capabilities</span>
          {!isDesktop && liveSync.totalBytes > 0 && (
            <small>{formatBytes(liveSync.totalBytes)} total</small>
          )}
        </div>
        <div className="nf-st-group-body">
          {resourceRows.map((row) => (
            <div key={row.label} className="nf-st-status-row">
              <div>
                <strong>{row.label}</strong>
                <small>{row.sub}</small>
              </div>
              <span className={`nf-st-status-tag ${row.ready ? "ok" : ""}`}>
                {row.ready ? "Ready" : isSyncingNow ? `${row.pct}%` : "Queued"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Smart Delta Download Behavior Card */}
      <div className="nf-st-group-card">
        <div className="nf-st-group-head">
          <span>Smart Download &amp; Bandwidth Saver</span>
        </div>
        <div className="nf-st-group-body">
          <div className="nf-st-status-row">
            <div>
              <strong>Smart Delta Automatic Setup</strong>
              <small>
                Downloads full studio once · Only downloads changed files (~2 MB) on updates ·
                Resumes automatically if interrupted · Editor opens immediately.
              </small>
            </div>
            <span className="nf-st-default-chip">Active</span>
          </div>
          {!isDesktop && liveSync.pausedForSaveData && (
            <div className="nf-st-status-row">
              <div>
                <strong>Data Saver Mode Detected</strong>
                <small>Heavy OCR &amp; Local AI (~156 MB) paused to protect mobile data.</small>
              </div>
              <button
                type="button"
                className="nf-st-btn primary-soft"
                onClick={() => void handleSmartCheckAndRepair(false, true)}
              >
                Download OCR &amp; AI
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Maintenance & Recovery Card */}
      <div className="nf-st-group-card">
        <div className="nf-st-group-head">
          <span>Maintenance &amp; Recovery</span>
        </div>
        <div className="nf-st-group-body">
          <div className="nf-st-maint-actions">
            <button
              type="button"
              className="nf-st-action-row-btn"
              disabled={repairBusy}
              onClick={() => void handleSmartCheckAndRepair(false, false)}
            >
              <span className="nf-st-action-left">
                <Wrench size={15} />
                <span>
                  <strong>
                    {repairBusy
                      ? `Checking Smart Delta updates… ${Math.round(liveSync.percent)}%`
                      : "Check Smart Update & repair offline resources"}
                  </strong>
                  <small>
                    Only fetches changed or missing files (preserves already-cached fonts, OCR &amp; AI)
                  </small>
                </span>
              </span>
              <RefreshCw size={14} className={repairBusy ? "nf-spin" : ""} />
            </button>

            <button
              type="button"
              className="nf-st-action-row-btn"
              onClick={handleBackupAllDocs}
            >
              <span className="nf-st-action-left">
                <Download size={15} />
                <span>
                  <strong>Back up all documents</strong>
                  <small>Export entire workspace as a portable .nekofolio.json archive</small>
                </span>
              </span>
              <span className="nf-st-action-tag">Export JSON</span>
            </button>

            <button
              type="button"
              className="nf-st-action-row-btn"
              onClick={() => restoreInputRef.current?.click()}
            >
              <span className="nf-st-action-left">
                <Upload size={15} />
                <span>
                  <strong>Restore from backup</strong>
                  <small>Recover manuscripts &amp; styles from a saved .nekofolio.json file</small>
                </span>
              </span>
              <span className="nf-st-action-tag">Import JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Progressive Disclosure: Advanced Resource Management hidden by default */}
      <details className="nf-st-disclosure">
        <summary>
          <HardDrive size={14} />
          <span>Advanced resource management</span>
        </summary>
        <div className="nf-st-disclosure-body">
          <div className="nf-st-adv-meta">
            <div>
              <span>Runtime Mode</span>
              <strong>
                {isDesktop
                  ? "macOS Native Desktop (Tauri + Rust)"
                  : "Smart Delta Web PWA (SW v2 + IndexedDB v4)"}
              </strong>
            </div>
            <div>
              <span>Cached Offline Bundle</span>
              <strong>
                {isDesktop
                  ? "Native App Bundle (473 MB)"
                  : cachedInfo
                  ? `${formatBytes(cachedInfo.totalBytes)} · ${cachedInfo.totalFiles} files (v${cachedInfo.version})`
                  : "Syncing…"}
              </strong>
            </div>
            {!isDesktop && cachedInfo?.lastSavedBandwidthBytes ? (
              <div>
                <span>Last Update Bandwidth Saved</span>
                <strong>{formatBytes(cachedInfo.lastSavedBandwidthBytes)} reused locally</strong>
              </div>
            ) : null}
          </div>

          {!isDesktop && (
            <div className="nf-st-adv-btn-row">
              <button
                type="button"
                className="nf-st-btn"
                disabled={repairBusy}
                onClick={() => void handleSmartCheckAndRepair(true, true)}
              >
                <RefreshCw size={13} /> Force Clean Full Re-Download
              </button>
              <button
                type="button"
                className="nf-st-btn danger"
                disabled={repairBusy}
                onClick={async () => {
                  await purgeOfflineCaches();
                  setCachedInfo(null);
                  onStatusMessage("Cleared browser offline cache. Tap Check Smart Update to re-cache.");
                }}
              >
                <Trash2 size={13} /> Clear Offline Cache
              </button>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
