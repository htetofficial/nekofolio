/**
 * Lightweight zero-dependency runtime & edition detection helpers.
 * Kept isolated from bridge.ts so entry chunks (WebOfflinePortal, SupportAndUpdatePanels)
 * never pull heavy editor/NLP/DOCX/PDF dependencies into the initial page load.
 */

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * True when compiled as "Neko Desktop Lite" (macOS, Windows, Android Tablets, iPad).
 * Lite bundles all 6 Neko Ecosystem writing & office apps + essential fonts,
 * while AI, Dictionaries, and OCR are downloaded strictly on demand!
 */
export function isLiteEdition(): boolean {
  return (
    (import.meta as unknown as { env?: { VITE_NEKO_EDITION?: string } }).env
      ?.VITE_NEKO_EDITION === "lite"
  );
}

/**
 * True ONLY inside the Full macOS Desktop bundle (which ships bundled SQLite dicts,
 * Typst, Pandoc, Whisper & local llama-server sidecars).
 */
export function isFullDesktopTauri(): boolean {
  return isTauriRuntime() && !isLiteEdition();
}

/**
 * True ONLY when running inside the Web App (browser / PWA) —
 * strictly FALSE on all Desktop (macOS, Windows) and Mobile (Android Tablet, iPad) native apps.
 */
export function isWebAppRuntime(): boolean {
  return !isTauriRuntime() && !isLiteEdition();
}

/** Lightweight release-origin policy, shared with the updater and document security guard. */
export function isTrustedReleaseDownloadUrl(url: string, repoSlug = "htetofficial/nekofolio"): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "github.com") {
      return u.pathname.toLowerCase().startsWith(`/${repoSlug.toLowerCase()}/releases/`);
    }
    if (host === "objects.githubusercontent.com" || host === "release-assets.githubusercontent.com") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
