import React, { Suspense, lazy, useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { WebOfflinePortal } from "./components/WebOfflinePortal";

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
          Inkwell Studio ကို ဖွင့်နေပါသည်...
        </div>
        <div style={{ fontSize: 13, opacity: 0.72, marginTop: 4 }}>
          Loading 100% Offline Studio from local browser cache...
        </div>
      </div>
    </div>
  );
}

function RootRouter() {
  const desktop = isDesktopTauri();
  const [studioMounted, setStudioMounted] = useState<boolean>(desktop);
  const [showPortal, setShowPortal] = useState<boolean>(!desktop);

  useEffect(() => {
    if (desktop) return;
    const onOpenPortal = () => setShowPortal(true);
    window.addEventListener("inkwell:open-web-portal", onOpenPortal);
    return () => window.removeEventListener("inkwell:open-web-portal", onOpenPortal);
  }, [desktop]);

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
            setStudioMounted(true);
            setShowPortal(false);
          }}
          onReturnToStudio={() => setShowPortal(false)}
        />
      )}
      {studioMounted && (
        <div style={{ display: showPortal ? "none" : "contents" }}>
          <Suspense fallback={<StudioBootFallback />}>
            <StudioEntry />
          </Suspense>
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
