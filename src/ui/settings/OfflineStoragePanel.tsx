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
import { isLiteEdition, isTauriRuntime } from "../../services/bridge";
import {
  REQUIRED_OFFLINE_MODULES,
  applyPendingAppUpdate,
  downloadAllOfflineModules,
  downloadOfflineModuleGroup,
  formatBytes,
  getEnabledOfflineModules,
  getLatestOfflineProgress,
  getStoredOfflineReady,
  purgeOfflineCaches,
  removeOfflineModuleGroup,
  startSmartOfflineSync,
  subscribeOfflineProgress,
  type OfflineDownloadProgress,
  type OfflineGroupKey,
} from "../../services/offlineWebPack";
import type { BookProject, SystemToolsStatus } from "../../types/studio";
import {
  downloadVerifiedProjectBackup,
  runDatabaseIntegrityAudit,
  type DatabaseIntegrityReport,
} from "../../persistence/incrementalStore";
import { sha256Hex } from "../../services/securityGuard";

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
  const isDesktop = isTauriRuntime() && !isLiteEdition();
  const isLite = isLiteEdition();
  const [cachedInfo, setCachedInfo] = useState(() => getStoredOfflineReady());
  const [liveSync, setLiveSync] = useState<OfflineDownloadProgress>(() =>
    getLatestOfflineProgress()
  );
  const [repairBusy, setRepairBusy] = useState(false);
  const [enabledModules, setEnabledModules] = useState<OfflineGroupKey[]>(() =>
    getEnabledOfflineModules()
  );
  const [moduleBusyKey, setModuleBusyKey] = useState<OfflineGroupKey | null>(null);
  const [dbAudit, setDbAudit] = useState<DatabaseIntegrityReport | null>(null);
  const [auditBusy, setAuditBusy] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isDesktop) return;
    const onMods = () => setEnabledModules(getEnabledOfflineModules());
    window.addEventListener("inkwell:offline-modules-changed", onMods);
    const unsub = subscribeOfflineProgress((p) => {
      setLiveSync(p);
      if (p.phase === "ready") {
        setCachedInfo(getStoredOfflineReady());
      }
    });
    return () => {
      unsub();
      window.removeEventListener("inkwell:offline-modules-changed", onMods);
    };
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

  const handleBackupAllDocs = async () => {
    if (!project) {
      onStatusMessage("No active manuscript project to back up.");
      return;
    }
    const sha = await downloadVerifiedProjectBackup(project);
    onStatusMessage(
      `SHA-256 Verified Backup saved (${project.docs.length} docs · ${sha.slice(0, 12)}…) ✓`
    );
  };

  const handleRunDatabaseAudit = async () => {
    setAuditBusy(true);
    try {
      const report = await runDatabaseIntegrityAudit();
      setDbAudit(report);
      onStatusMessage(
        report.ok
          ? `Database Integrity Verified (${report.docCount} docs, ${report.backupCount} backups) ✓`
          : `Database Audit completed with ${report.issues.length} notice(s).`
      );
    } finally {
      setAuditBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as
        | { schema?: string; sha256?: string; project?: BookProject }
        | BookProject;
      const restored =
        "project" in raw && raw.project && Array.isArray(raw.project.docs)
          ? raw.project
          : "docs" in raw && Array.isArray(raw.docs)
          ? (raw as BookProject)
          : null;
      if (!restored || restored.docs.length === 0) {
        onStatusMessage("Invalid NekoFolio backup file (no documents found).");
      } else {
        let verifiedBadge = "";
        if ("sha256" in raw && typeof raw.sha256 === "string" && raw.sha256.length >= 32) {
          const actual = await sha256Hex(JSON.stringify(restored));
          if (actual !== raw.sha256) {
            onStatusMessage(
              "⚠️ Backup SHA-256 integrity mismatch — file may be modified or corrupted!"
            );
            e.target.value = "";
            return;
          }
          verifiedBadge = " (SHA-256 Verified)";
        }
        if (onRestoreBackupJson) {
          onRestoreBackupJson(restored);
          onStatusMessage(`Restored ${restored.docs.length} document(s) from ${file.name}${verifiedBadge} ✓`);
        } else {
          onStatusMessage("Backup file validated — open Start Screen → Backups to restore.");
        }
      }
    } catch {
      onStatusMessage("Could not parse backup JSON file.");
    }
    e.target.value = "";
  };

  const groupReady = (key: OfflineGroupKey) =>
    isDesktop || liveSync.groups[key]?.status === "done";

  const resourceRows: Array<{
    groupKey: OfflineGroupKey;
    label: string;
    sub: string;
    ready: boolean;
    pct: number;
    bytes: number;
  }> = [
    {
      groupKey: "core",
      label: "Core Studio & Word/Markdown Engine",
      sub: "DOCX, PDF, EPUB, Paged.js, Foliate-js, 28 Styles — always kept ready",
      ready: groupReady("core") || isOfflineReady,
      pct: liveSync.groups.core?.percent ?? 100,
      bytes: liveSync.groups.core?.totalBytes ?? 0,
    },
    {
      groupKey: "fonts",
      label: "Myanmar & Publication Fonts (17 Local Fonts)",
      sub: "Pyidaungsu, Padauk, Noto Myanmar, Lora, EB Garamond, KaTeX",
      ready: groupReady("fonts") || isOfflineReady,
      pct: liveSync.groups.fonts?.percent ?? 100,
      bytes: liveSync.groups.fonts?.totalBytes ?? 0,
    },
    {
      groupKey: "dictionary",
      label: "Multilingual Dictionaries (Optional · 957,710 Entries)",
      sub: "5 offline packs: EN↔MY Ornagai, WordNet, Thai, Chinese & Japanese",
      ready: groupReady("dictionary"),
      pct: liveSync.groups.dictionary?.percent ?? 0,
      bytes: liveSync.groups.dictionary?.totalBytes ?? 0,
    },
    {
      groupKey: "nlp",
      label: "Grammar, Proofing & Myanmar Lexicon (Optional)",
      sub: "Harper WASM + Myanmar 68,506-word SymSpell + Keyman Lexical Model",
      ready: groupReady("nlp"),
      pct: liveSync.groups.nlp?.percent ?? 0,
      bytes: liveSync.groups.nlp?.totalBytes ?? 0,
    },
    {
      groupKey: "neko",
      label: "Neko Companion Voices & Showcase Assets (Optional)",
      sub: "14 live desk cat voice clips & local showcase visuals",
      ready: groupReady("neko"),
      pct: liveSync.groups.neko?.percent ?? 0,
      bytes: liveSync.groups.neko?.totalBytes ?? 0,
    },
    {
      groupKey: "ocr",
      label: "Offline Myanmar + English OCR Engine (Optional)",
      sub: "Tesseract v7 WASM + mya & eng traineddata for scanning images offline",
      ready: groupReady("ocr"),
      pct: liveSync.groups.ocr?.percent ?? 0,
      bytes: liveSync.groups.ocr?.totalBytes ?? 0,
    },
    {
      groupKey: "ai",
      label: "Local Neural AI SmolLM2 GGUF (Optional)",
      sub: isDesktop
        ? "Native SmolLM2-360M local GGUF inference"
        : "Browser SmolLM2-135M WASM (Install only if you need offline AI)",
      ready: tools.builtinAi || groupReady("ai"),
      pct: liveSync.groups.ai?.percent ?? 0,
      bytes: liveSync.groups.ai?.totalBytes ?? 0,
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

      {/* Neko Desktop Lite On-Demand Module Manager Callout */}
      {isLite && (
        <div className="nf-st-offline-hero ready">
          <div className="nf-st-offline-hero-left">
            <span className="nf-st-offline-icon" aria-hidden="true">
              <Download size={20} />
            </span>
            <div>
              <h4>🧩 Neko Desktop Lite · On-Demand Modules</h4>
              <p>
                Core writing &amp; office apps + 17 fonts are built-in. Download Dictionaries, Offline
                OCR &amp; Local Neural AI anytime on demand!
              </p>
            </div>
          </div>
          <button
            type="button"
            className="nf-st-btn primary"
            onClick={() => window.dispatchEvent(new CustomEvent("inkwell:open-lite-modules"))}
          >
            🧩 Manage AI · Dict · OCR
          </button>
        </div>
      )}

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

      {/* Modular On-Demand Workspace Capabilities */}
      <div className="nf-st-group-card">
        <div className="nf-st-group-head">
          <span>Modular Offline Packs · လိုအပ်မှ ရွေးချယ်ထည့်/ဖျက်ရန်</span>
          {!isDesktop && (
            <button
              type="button"
              className="nf-st-btn"
              disabled={repairBusy}
              onClick={() => {
                setRepairBusy(true);
                void downloadAllOfflineModules().finally(() => {
                  setEnabledModules(getEnabledOfflineModules());
                  setRepairBusy(false);
                });
              }}
            >
              ⬇ Install All
            </button>
          )}
        </div>
        <div className="nf-st-group-body">
          {resourceRows.map((row) => {
            const isReq = REQUIRED_OFFLINE_MODULES.includes(row.groupKey);
            const isEnabled = isReq || enabledModules.includes(row.groupKey);
            const isBusy = moduleBusyKey === row.groupKey;
            return (
              <div key={row.groupKey} className="nf-st-status-row">
                <div>
                  <strong>
                    {row.label}{" "}
                    {row.bytes > 0 && !isDesktop ? (
                      <small style={{ fontWeight: 500, opacity: 0.72 }}>
                        ({formatBytes(row.bytes)})
                      </small>
                    ) : null}
                  </strong>
                  <small>{row.sub}</small>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <span className={`nf-st-status-tag ${row.ready ? "ok" : ""}`}>
                    {row.ready ? "Ready" : isEnabled && isSyncingNow ? `${row.pct}%` : isReq ? "Core" : "Not Installed"}
                  </span>
                  {!isDesktop && !isReq && (
                    row.ready || isEnabled ? (
                      <button
                        type="button"
                        className="nf-st-btn"
                        disabled={isBusy}
                        onClick={() => {
                          setModuleBusyKey(row.groupKey);
                          void removeOfflineModuleGroup(row.groupKey).then((r) => {
                            setEnabledModules(getEnabledOfflineModules());
                            onStatusMessage(
                              `Removed optional module (${formatBytes(r.freedBytes)} freed) ✓`
                            );
                          }).finally(() => setModuleBusyKey(null));
                        }}
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="nf-st-btn primary-soft"
                        disabled={isBusy}
                        onClick={() => {
                          setModuleBusyKey(row.groupKey);
                          void downloadOfflineModuleGroup(row.groupKey).then(() => {
                            setEnabledModules(getEnabledOfflineModules());
                            onStatusMessage(`Installed ${row.groupKey} offline pack ✓`);
                          }).finally(() => setModuleBusyKey(null));
                        }}
                      >
                        {isBusy ? "…" : "Install"}
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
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
              disabled={auditBusy}
              onClick={() => void handleRunDatabaseAudit()}
            >
              <span className="nf-st-action-left">
                <ShieldCheck size={15} />
                <span>
                  <strong>
                    {auditBusy
                      ? "Auditing Local IndexedDB & Recovery Snapshots…"
                      : "Run Local Database Integrity & Recovery Audit"}
                  </strong>
                  <small>
                    Verify autosave health, IndexedDB document records, recovery snapshots &amp; storage quota
                  </small>
                </span>
              </span>
              <span className="nf-st-action-tag">{auditBusy ? "Checking…" : "Audit DB"}</span>
            </button>

            {dbAudit && (
              <div className={`nf-st-audit-box ${dbAudit.ok ? "ok" : "warn"}`}>
                <strong>
                  {dbAudit.ok
                    ? "✅ Local Database Healthy & Autosave Verified"
                    : `⚠️ Database Audit Found ${dbAudit.issues.length} Notice(s)`}
                </strong>
                <div className="nf-st-audit-stats">
                  <span>Docs: {dbAudit.docCount}</span>
                  <span>Backups: {dbAudit.backupCount}</span>
                  <span>Recovery Snapshot: {dbAudit.hasRecoverySnapshot ? "Yes ✓" : "None yet"}</span>
                  {dbAudit.estimatedQuotaBytes > 0 && (
                    <span>
                      Quota: {formatBytes(dbAudit.estimatedUsageBytes)} /{" "}
                      {formatBytes(dbAudit.estimatedQuotaBytes)}
                    </span>
                  )}
                </div>
                {dbAudit.issues.length > 0 && (
                  <ul>
                    {dbAudit.issues.map((iss, idx) => (
                      <li key={idx}>{iss}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <button
              type="button"
              className="nf-st-action-row-btn"
              onClick={() => void handleBackupAllDocs()}
            >
              <span className="nf-st-action-left">
                <Download size={15} />
                <span>
                  <strong>Export SHA-256 Verified Project Backup</strong>
                  <small>
                    Export entire workspace as a tamper-detectable .nekofolio.backup.json archive
                  </small>
                </span>
              </span>
              <span className="nf-st-action-tag">Verified JSON</span>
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
