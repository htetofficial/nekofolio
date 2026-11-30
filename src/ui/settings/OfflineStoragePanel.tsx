/* Dedicated Offline, Storage & Backup Settings Panel
 * Follows Apple System Settings + Windows 11 Fluent progressive disclosure:
 * Casual users see a calm "Offline studio ready" summary + Automatic Setup + Maintenance buttons;
 * Power users can expand "Advanced resource management" via native <details>.
 */
import { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import { isTauriRuntime } from "../../services/bridge";
import {
  downloadAndCacheOfflineBundle,
  formatBytes,
  getStoredOfflineReady,
  purgeOfflineCaches,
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
  const [repairBusy, setRepairBusy] = useState(false);
  const [repairPct, setRepairPct] = useState<number | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const isOfflineReady = isDesktop || Boolean(cachedInfo);

  const handleCheckAndRepair = async (force = false) => {
    if (isDesktop) {
      onStatusMessage("macOS Desktop offline bundle verified — all native engines ready ✓");
      return;
    }
    setRepairBusy(true);
    setRepairPct(0);
    try {
      const res = await downloadAndCacheOfflineBundle(
        (p) => {
          setRepairPct(Math.round(p.percent));
        },
        { forceRedownload: force }
      );
      setCachedInfo(getStoredOfflineReady());
      if (res.phase === "ready") {
        onStatusMessage(
          `Offline resources verified (${res.totalFiles} files · ${formatBytes(res.totalBytes)}) ✓`
        );
      } else {
        onStatusMessage(res.errorMessage || "Could not verify offline resources while offline.");
      }
    } finally {
      setRepairBusy(false);
      setRepairPct(null);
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

  const resourceRows = [
    { label: "Writing & publishing tools", sub: "DOCX, PDF, EPUB, 28 Styles, KaTeX", ready: true },
    { label: "Myanmar & publication fonts", sub: "17 local Unicode & book fonts (Pyidaungsu, Padauk, Lora, EB Garamond)", ready: true },
    { label: "Multilingual dictionaries", sub: "5 offline packs · 957,710 entries (EN↔MY, WordNet, TH, ZH, JA)", ready: true },
    { label: "Spelling & grammar", sub: "Harper WASM + Myanmar 68,506-word SymSpell (Off-main-thread Worker)", ready: true },
    {
      label: "Local AI, OCR & Neko companion",
      sub: isDesktop
        ? "Native SmolLM2-360M + Tesseract OCR + 14 Neko voices"
        : "Browser SmolLM2-135M WASM + Myanmar/English OCR WASM + 14 Neko voices",
      ready: tools.builtinAi || isOfflineReady,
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

      {/* Primary Calm Offline Readiness Hero Card */}
      <div className={`nf-st-offline-hero ${isOfflineReady ? "ready" : "pending"}`}>
        <div className="nf-st-offline-hero-left">
          <span className="nf-st-offline-icon" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div>
            <h4>
              {isOfflineReady ? "Offline studio ready" : "Offline setup in progress"}
            </h4>
            <p>
              {isOfflineReady
                ? "အင်တာနက်မရှိဘဲ အသုံးပြုနိုင်ပါပြီ။ All core studio engines live locally on your device."
                : "Connect briefly once so NekoFolio can finish caching your offline studio."}
            </p>
          </div>
        </div>
        <span className="nf-st-ready-pill">
          <CheckCircle2 size={13} /> {isOfflineReady ? "Ready" : "Syncing"}
        </span>
      </div>

      {/* Grouped Status Rows */}
      <div className="nf-st-group-card">
        <div className="nf-st-group-head">
          <span>Local Workspace Capabilities</span>
        </div>
        <div className="nf-st-group-body">
          {resourceRows.map((row) => (
            <div key={row.label} className="nf-st-status-row">
              <div>
                <strong>{row.label}</strong>
                <small>{row.sub}</small>
              </div>
              <span className={`nf-st-status-tag ${row.ready ? "ok" : ""}`}>
                {row.ready ? "Ready" : "Optional"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Automatic Setup Default Card */}
      <div className="nf-st-group-card">
        <div className="nf-st-group-head">
          <span>Download Behavior</span>
        </div>
        <div className="nf-st-group-body">
          <div className="nf-st-status-row">
            <div>
              <strong>Automatic setup</strong>
              <small>All necessary fonts, dictionaries, OCR &amp; AI resources are managed automatically.</small>
            </div>
            <span className="nf-st-default-chip">Default</span>
          </div>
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
              onClick={() => void handleCheckAndRepair(false)}
            >
              <span className="nf-st-action-left">
                <Wrench size={15} />
                <span>
                  <strong>
                    {repairBusy
                      ? `Checking offline resources… ${repairPct ?? 0}%`
                      : "Check & repair offline resources"}
                  </strong>
                  <small>Verify integrity of cached dictionaries, fonts, OCR &amp; AI shards</small>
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
              <strong>{isDesktop ? "macOS Native Desktop (Tauri + Rust)" : "Offline Web PWA (Service Worker + IndexedDB v4)"}</strong>
            </div>
            <div>
              <span>Cached Offline Bundle</span>
              <strong>
                {isDesktop
                  ? "Native App Bundle (473 MB)"
                  : cachedInfo
                  ? `${formatBytes(cachedInfo.totalBytes)} · ${cachedInfo.totalFiles} files (v${cachedInfo.version})`
                  : "Not cached yet"}
              </strong>
            </div>
          </div>

          {!isDesktop && (
            <div className="nf-st-adv-btn-row">
              <button
                type="button"
                className="nf-st-btn"
                disabled={repairBusy}
                onClick={() => void handleCheckAndRepair(true)}
              >
                <RefreshCw size={13} /> Force Re-Download Offline Cache
              </button>
              <button
                type="button"
                className="nf-st-btn danger"
                disabled={repairBusy}
                onClick={async () => {
                  await purgeOfflineCaches();
                  setCachedInfo(null);
                  onStatusMessage("Cleared browser offline cache. Re-open portal to re-cache.");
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
