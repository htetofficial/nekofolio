import React, { Suspense, lazy, useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { WebOfflinePortal } from "./components/WebOfflinePortal";
import {
  applyPendingAppUpdate,
  formatBytes,
  getLatestOfflineProgress,
  setOfflineSyncBackgroundMode,
  startSmartOfflineSync,
  subscribeOfflineProgress,
  type OfflineDownloadProgress,
} from "./services/offlineWebPack";
import { initWebVitalsMonitor } from "./services/webVitalsMonitor";

initWebVitalsMonitor();

const StudioEntry = lazy(() => import("./StudioEntry"));

function isDesktopTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function StudioBootFallback() {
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
      <div>
        <div style={{ fontSize: 40, marginBottom: 10 }}>🐱✨</div>
        <div style={{ fontWeight: 800, fontSize: 18 }}>
          NekoFolio ကို ဖွင့်နေပါသည်...
        </div>
        <div style={{ fontSize: 13, opacity: 0.72, marginTop: 4 }}>
          Loading 100% Offline Studio from local browser cache...
        </div>
      </div>
    </div>
  );
}

/**
 * Calm, non-blocking floating pill shown inside Studio on Web while:
 * 1) Tier 2/3 offline packs (Dictionaries, OCR, Local AI) quietly finish downloading in background, OR
 * 2) A tiny Smart Delta update finished caching and is ready for a 1-click reload (fixes stale 100% caches!)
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
  const desktop = isDesktopTauri();
  const [studioMounted, setStudioMounted] = useState<boolean>(desktop);
  const [showPortal, setShowPortal] = useState<boolean>(!desktop);
  const [syncProgress, setSyncProgress] = useState<OfflineDownloadProgress>(() =>
    getLatestOfflineProgress()
  );

  useEffect(() => {
    if (desktop) return;
    const unsub = subscribeOfflineProgress((p) => setSyncProgress(p));
    const onOpenPortal = () => {
      setOfflineSyncBackgroundMode(false);
      setShowPortal(true);
    };
    // Auto-check for tiny Smart Delta updates whenever user comes back online!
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
      <Suspense fallback={<StudioBootFallback />}>
        <StudioEntry />
      </Suspense>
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
          <Suspense fallback={<StudioBootFallback />}>
            <StudioEntry />
          </Suspense>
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

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
