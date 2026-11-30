/**
 * Lightweight zero-dependency runtime detection helpers.
 * Kept isolated from bridge.ts so entry chunks (WebOfflinePortal, SupportAndUpdatePanels)
 * never pull heavy editor/NLP/DOCX/PDF dependencies into the initial page load.
 */

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
