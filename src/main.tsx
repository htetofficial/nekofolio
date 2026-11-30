import React, { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import { WebOfflinePortal } from "./components/WebOfflinePortal";
import {
  applyPendingAppUpdate,
  formatBytes,
  getLatestOfflineProgress,
  pauseSmartOfflineSync,
  setOfflineSyncBackgroundMode,
  startSmartOfflineSync,
  subscribeOfflineProgress,
  type OfflineDownloadProgress,
} from "./services/offlineWebPack";
import { repairAppShellCacheSafely } from "./services/browserCapabilities";
import { isTauriRuntime } from "./services/runtime";
import { initWebVitalsMonitor } from "./services/webVitalsMonitor";

declare global {
  interface Window {
    __NEKOFOLIO_BOOT__?: {
      markStage: (stage: string, label?: string) => void;
      markReady: () => void;
      reportError: (msg: string) => void;
      repairCache: () => void;
      getDiagnostics: () => string;
    };
  }
}

if (typeof window !== "undefined") {
  window.__NEKOFOLIO_BOOT__?.markStage("main-loaded", "Initializing NekoFolio…");
  // Defer optional Core Web Vitals observers so telemetry can never block or crash startup
  window.setTimeout(() => {
    try {
      initWebVitalsMonitor();
    } catch {
      // ignore optional telemetry failures
    }
  }, 0);
}

/**
 * Resilient lazy loader for StudioEntry:
 * 1) Temporarily yields in-flight background offline caching so Core Editor chunks
 *    get 100% of HTTP/2 bandwidth on slow cellular / iPad connections.
 * 2) Retries transient chunk fetch errors once.
 * 3) Resumes background Smart Offline Sync quietly after StudioEntry resolves.
 */
async function importStudioEntryWithRetry() {
  const shouldYieldSync =
    typeof navigator !== "undefined" &&
    navigator.onLine &&
    !isTauriRuntime() &&
    !getLatestOfflineProgress().editorReady;

  if (shouldYieldSync) {
    pauseSmartOfflineSync();
  }

  try {
    const mod = await import("./StudioEntry").catch(async (firstErr) => {
      await new Promise((r) => setTimeout(r, 700));
      try {
        return await import("./StudioEntry");
      } catch {
        throw firstErr;
      }
    });
    if (shouldYieldSync && typeof window !== "undefined") {
      window.setTimeout(() => {
        void startSmartOfflineSync({ background: true });
      }, 1200);
    }
    return mod;
  } catch (err) {
    if (shouldYieldSync && typeof window !== "undefined") {
      window.setTimeout(() => {
        void startSmartOfflineSync({ background: false });
      }, 1500);
    }
    throw err;
  }
}

const StudioEntry = lazy(importStudioEntryWithRetry);

function StudioBootFallback({ onBackToPortal }: { onBackToPortal?: () => void }) {
  const [slowHint, setSlowHint] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setSlowHint(true), 5000);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "linear-gradient(155deg, #fff7fb, #fdf2f8, #f5f3ff)",
        color: "#3b1d36",
        fontFamily: '"Pyidaungsu", "Padauk", -apple-system, sans-serif',
        textAlign: "center",
        padding: 24,
      }}
    >
      <div style={{ maxWidth: 420 }}>
        <div style={{ fontSize: 40, marginBottom: 10 }}>🐱✨</div>
        <div style={{ fontWeight: 800, fontSize: 18 }}>
          NekoFolio ကို ဖွင့်နေပါသည်...
        </div>
        <div style={{ fontSize: 13, opacity: 0.72, marginTop: 4 }}>
          Loading Core Writing Studio…
        </div>
        {slowHint && (
          <div style={{ marginTop: 14, fontSize: 12.5, lineHeight: 1.55, opacity: 0.85 }}>
            <div>
              Slow network detected — downloading the Core Editor (~450 KB) for the first time.
              Once cached, it opens instantly offline.
            </div>
            <div style={{ marginTop: 4 }}>
              အင်တာနက်နှေးနေသဖြင့် Core Editor ကို ခေတ္တဒေါင်းလုဒ်ဆွဲနေပါသည်…
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 12 }}>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  border: "none",
                  borderRadius: 9,
                  background: "#7162D9",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 12.5,
                  padding: "8px 14px",
                  minHeight: 40,
                  cursor: "pointer",
                }}
              >
                🔄 Retry
              </button>
              {onBackToPortal && (
                <button
                  type="button"
                  onClick={onBackToPortal}
                  style={{
                    border: "1px solid rgba(113, 98, 217, 0.35)",
                    borderRadius: 9,
                    background: "#fff",
                    color: "#2c1630",
                    fontWeight: 600,
                    fontSize: 12.5,
                    padding: "8px 14px",
                    minHeight: 40,
                    cursor: "pointer",
                  }}
                >
                  ← Portal
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface RecoveryBoundaryProps {
  children: ReactNode;
  scopeLabel: string;
  onBackToPortal?: () => void;
}

interface RecoveryBoundaryState {
  error: Error | null;
  copied: boolean;
  repairing: boolean;
}

/**
 * Lightweight zero-heavy-import ErrorBoundary protecting RootRouter & lazy StudioEntry.
 * Preserves all user IndexedDB manuscripts & settings during recovery.
 */
class ResilientRecoveryBoundary extends Component<RecoveryBoundaryProps, RecoveryBoundaryState> {
  state: RecoveryBoundaryState = { error: null, copied: false, repairing: false };

  static getDerivedStateFromError(error: Error): Partial<RecoveryBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[NekoFolio ${this.props.scopeLabel}] Caught render/chunk error:`, error);
  }

  private handleCopyDiagnostics = () => {
    const baseDiag =
      (typeof window !== "undefined" && window.__NEKOFOLIO_BOOT__?.getDiagnostics?.()) ||
      `UA: ${typeof navigator !== "undefined" ? navigator.userAgent : "unknown"}`;
    const full = `${baseDiag}\nBoundary: ${this.props.scopeLabel}\nError: ${
      this.state.error?.stack || this.state.error?.message || "Unknown error"
    }`;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(full)
        .then(() => {
          this.setState({ copied: true });
          window.setTimeout(() => this.setState({ copied: false }), 2200);
        })
        .catch(() => undefined);
    }
  };

  private handleSafeRepair = async () => {
    this.setState({ repairing: true });
    await repairAppShellCacheSafely();
    window.location.replace(
      `${window.location.pathname}?_nf_recovered=${Date.now()}${window.location.hash}`
    );
  };

  render() {
    if (!this.state.error) return this.props.children;
    const msg = this.state.error.message || "Unexpected application error";
    const isChunkErr =
      /failed to fetch dynamically imported module|importing a module script failed|chunk|loading/i.test(
        msg
      );

    return (
      <div
        role="alert"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          background: "linear-gradient(155deg, #fff7fb, #fdf2f8, #f5f3ff)",
          color: "#2c1630",
          fontFamily: '-apple-system, BlinkMacSystemFont, "Pyidaungsu", system-ui, sans-serif',
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 520,
            background: "#ffffff",
            borderRadius: 20,
            border: "1px solid rgba(113, 98, 217, 0.24)",
            padding: 24,
            boxShadow: "0 18px 46px rgba(44, 22, 48, 0.12)",
          }}
        >
          <h2 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 800 }}>
            {isChunkErr
              ? "🔄 App Update / Module Reload Needed"
              : "🛠️ NekoFolio Safe Recovery"}
          </h2>
          <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "#5b4566", lineHeight: 1.5 }}>
            {isChunkErr
              ? "A newly deployed version or interrupted connection prevented the Studio module from loading. Repairing the app shell cache fixes this cleanly."
              : "An unexpected runtime error interrupted this screen. You can retry or repair the cached app shell safely."}
          </p>
          <div
            style={{
              background: "#fff1f2",
              border: "1px solid #fecdd3",
              color: "#881337",
              borderRadius: 10,
              padding: "10px 12px",
              fontSize: 12,
              marginBottom: 12,
              wordBreak: "break-word",
            }}
          >
            {msg}
          </div>
          <div
            style={{
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
              borderRadius: 10,
              padding: "8px 10px",
              fontSize: 12,
              marginBottom: 14,
            }}
          >
            🔒 <strong>Your manuscripts &amp; settings are untouched:</strong> Recovery never deletes
            IndexedDB documents, backups, or preferences.
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              style={{
                border: "none",
                borderRadius: 10,
                background: "#7162d9",
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                padding: "10px 14px",
                minHeight: 44,
                cursor: "pointer",
              }}
            >
              🔄 Retry
            </button>
            <button
              type="button"
              disabled={this.state.repairing}
              onClick={() => void this.handleSafeRepair()}
              style={{
                border: "1px solid #fdba74",
                borderRadius: 10,
                background: "#fff7ed",
                color: "#9a3412",
                fontWeight: 700,
                fontSize: 13,
                padding: "10px 14px",
                minHeight: 44,
                cursor: "pointer",
              }}
            >
              {this.state.repairing ? "Repairing…" : "🛠️ Repair App Cache & Reload"}
            </button>
            {this.props.onBackToPortal && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ error: null });
                  this.props.onBackToPortal?.();
                }}
                style={{
                  border: "1px solid rgba(113, 98, 217, 0.3)",
                  borderRadius: 10,
                  background: "#ffffff",
                  color: "#2c1630",
                  fontWeight: 700,
                  fontSize: 13,
                  padding: "10px 14px",
                  minHeight: 44,
                  cursor: "pointer",
                }}
              >
                ← Back to Start Portal
              </button>
            )}
            <button
              type="button"
              onClick={this.handleCopyDiagnostics}
              style={{
                border: "1px solid rgba(113, 98, 217, 0.3)",
                borderRadius: 10,
                background: "#ffffff",
                color: "#2c1630",
                fontWeight: 600,
                fontSize: 12.5,
                padding: "10px 14px",
                minHeight: 44,
                cursor: "pointer",
              }}
            >
              {this.state.copied ? "✓ Copied!" : "📋 Copy Diagnostics"}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

/**
 * Calm, non-blocking floating pill shown inside Studio on Web while:
 * 1) Tier 2/3 offline packs quietly finish downloading in background, OR
 * 2) A tiny Smart Delta update finished caching and is ready for a 1-click reload
 */
function SmartOfflineStatusPill({
  progress,
  onOpenSettingsOffline,
}: {
  progress: OfflineDownloadProgress;
  onOpenSettingsOffline: () => void;
}) {
  const [dismissedUpdate, setDismissedUpdate] = useState(false);

  if (progress.updateReadyToReload && !dismissedUpdate) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: "fixed",
          right: 16,
          bottom: 16,
          zIndex: 9500,
          display: "flex",
          alignItems: "center",
          gap: 10,
          maxWidth: "min(440px, calc(100vw - 32px))",
          padding: "10px 14px",
          borderRadius: 14,
          background: "#292539",
          color: "#ffffff",
          boxShadow: "0 12px 32px rgba(24, 20, 48, 0.28)",
          fontFamily: '"Inter", "Pyidaungsu", system-ui, sans-serif',
          fontSize: 12.5,
          lineHeight: 1.4,
        }}
      >
        <span style={{ fontSize: 16 }} aria-hidden="true">
          ✨
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ display: "block", fontSize: 13 }}>
            NekoFolio ဗားရှင်းအသစ် အသင့်ဖြစ်ပါပြီ (Update Ready)
          </strong>
          <span style={{ opacity: 0.85, fontSize: 11.5 }}>
            {progress.deltaBytesTotal > 0
              ? `Smart Delta ${formatBytes(progress.deltaBytesTotal)} သာ ဒေါင်းခဲ့သည် · စာဖိုင်အားလုံး စိတ်ချရသည်`
              : "New cached build is ready — reload to apply latest fixes."}
          </span>
        </div>
        <button
          type="button"
          onClick={() => applyPendingAppUpdate()}
          style={{
            border: "none",
            borderRadius: 9,
            background: "#7162D9",
            color: "#ffffff",
            fontWeight: 700,
            fontSize: 12,
            padding: "7px 12px",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          🔄 Reload
        </button>
        <button
          type="button"
          aria-label="Dismiss update notice"
          onClick={() => setDismissedUpdate(true)}
          style={{
            border: "none",
            background: "transparent",
            color: "rgba(255,255,255,0.7)",
            fontSize: 16,
            cursor: "pointer",
            padding: "0 4px",
          }}
        >
          ×
        </button>
      </div>
    );
  }

  if (progress.phase === "downloading") {
    const pct = Math.min(99, Math.round(progress.percent));
    return (
      <button
        type="button"
        onClick={onOpenSettingsOffline}
        title="Smart Offline Download is running quietly in background (Resumable)"
        style={{
          position: "fixed",
          right: 16,
          bottom: 16,
          zIndex: 9400,
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "7px 12px",
          borderRadius: 999,
          border: "1px solid rgba(113, 98, 217, 0.28)",
          background: "rgba(255, 255, 255, 0.94)",
          WebkitBackdropFilter: "blur(8px)",
          backdropFilter: "blur(8px)",
          color: "#292539",
          boxShadow: "0 6px 20px rgba(24, 20, 48, 0.14)",
          fontFamily: '"Inter", "Pyidaungsu", system-ui, sans-serif',
          fontSize: 12,
          fontWeight: 650,
          cursor: "pointer",
        }}
      >
        <span style={{ color: "#7162D9" }}>⬇</span>
        <span>
          Offline Sync {pct}% · {formatBytes(progress.downloadedBytes)} /{" "}
          {formatBytes(progress.totalBytes)}
        </span>
      </button>
    );
  }

  return null;
}

function RootRouter() {
  const desktop = isTauriRuntime();
  const [studioMounted, setStudioMounted] = useState<boolean>(desktop);
  const [showPortal, setShowPortal] = useState<boolean>(!desktop);
  const [syncProgress, setSyncProgress] = useState<OfflineDownloadProgress>(() =>
    getLatestOfflineProgress()
  );

  // Dismiss the independent HTML boot shield once React has committed its first UI tree
  useEffect(() => {
    window.__NEKOFOLIO_BOOT__?.markReady();
  }, []);

  useEffect(() => {
    if (desktop) return;
    const unsub = subscribeOfflineProgress((p) => setSyncProgress(p));
    const onOpenPortal = () => {
      setOfflineSyncBackgroundMode(false);
      setShowPortal(true);
    };
    const onOnline = () => {
      void startSmartOfflineSync({ background: !showPortal });
    };
    window.addEventListener("inkwell:open-web-portal", onOpenPortal);
    window.addEventListener("online", onOnline);
    return () => {
      unsub();
      window.removeEventListener("inkwell:open-web-portal", onOpenPortal);
      window.removeEventListener("online", onOnline);
    };
  }, [desktop, showPortal]);

  if (desktop) {
    return (
      <ResilientRecoveryBoundary scopeLabel="DesktopStudio">
        <Suspense fallback={<StudioBootFallback />}>
          <StudioEntry />
        </Suspense>
      </ResilientRecoveryBoundary>
    );
  }

  return (
    <>
      {showPortal && (
        <WebOfflinePortal
          launchedBefore={studioMounted}
          onLaunchStudio={() => {
            setOfflineSyncBackgroundMode(true);
            setStudioMounted(true);
            setShowPortal(false);
          }}
          onReturnToStudio={() => {
            setOfflineSyncBackgroundMode(true);
            setShowPortal(false);
          }}
        />
      )}
      {studioMounted && (
        <div style={{ display: showPortal ? "none" : "contents" }}>
          <ResilientRecoveryBoundary
            scopeLabel="WebStudio"
            onBackToPortal={() => {
              setOfflineSyncBackgroundMode(false);
              setShowPortal(true);
            }}
          >
            <Suspense
              fallback={
                <StudioBootFallback
                  onBackToPortal={() => {
                    setOfflineSyncBackgroundMode(false);
                    setShowPortal(true);
                  }}
                />
              }
            >
              <StudioEntry />
            </Suspense>
          </ResilientRecoveryBoundary>
          {!showPortal && (
            <SmartOfflineStatusPill
              progress={syncProgress}
              onOpenSettingsOffline={() => {
                window.dispatchEvent(
                  new CustomEvent("inkwell:open-setting", { detail: "autoSaveIntervalSec" })
                );
              }}
            />
          )}
        </div>
      )}
    </>
  );
}

try {
  const rootEl = document.getElementById("root");
  if (!rootEl) {
    throw new Error("Root mount element #root not found in document.");
  }
  window.__NEKOFOLIO_BOOT__?.markStage("mounting", "Rendering NekoFolio…");
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <ResilientRecoveryBoundary scopeLabel="Root">
        <RootRouter />
      </ResilientRecoveryBoundary>
    </React.StrictMode>
  );
} catch (err) {
  window.__NEKOFOLIO_BOOT__?.reportError(
    err instanceof Error ? err.message : String(err || "Root render failed")
  );
}
