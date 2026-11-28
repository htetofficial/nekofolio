export type DisplayScreenProfile =
  | "phone"
  | "tablet"
  | "compact"
  | "laptop"
  | "desktop"
  | "ultrawide";

export type DisplayLayoutModePref = "auto" | DisplayScreenProfile;

export type HostOs = "macos" | "windows" | "ipados" | "ios" | "android" | "linux";

export interface AdaptiveDisplayMetrics {
  profile: DisplayScreenProfile;
  hostOs: HostOs;
  menuBarMode: "sheet" | "tablet-bar" | "desktop-bar";
  label: string;
  width: number;
  height: number;
  dpr: number;
  isPortrait: boolean;
  isTouchFriendly: boolean;
  useOverlayDrawers: boolean;
  recommendedSidebarWidth: number;
  recommendedCanvasPadX: number;
  recommendedGridCols: number;
  autoCollapseRightPanel: boolean;
  autoCollapseLeftPanel: boolean;
  compactTopbar: boolean;
}

export function detectHostOs(): HostOs {
  if (typeof navigator === "undefined") return "macos";
  const ua = navigator.userAgent || "";
  const platform =
    (navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData
      ?.platform ||
    navigator.platform ||
    "";
  const touchPoints = navigator.maxTouchPoints || 0;

  if (/iPhone|iPod/i.test(ua)) return "ios";
  if (/iPad/i.test(ua) || (/Mac/i.test(platform) && touchPoints > 1)) return "ipados";
  if (/Android/i.test(ua)) return "android";
  if (/Win/i.test(platform) || /Windows/i.test(ua)) return "windows";
  if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) return "macos";
  return "linux";
}

export function isAppleShortcutPlatform(): boolean {
  const os = detectHostOs();
  return os === "macos" || os === "ipados" || os === "ios";
}

/**
 * Translates macOS shortcut notation (e.g. "⇧⌘S", "⌥⌘H", "⌘⏎") into
 * Windows/Linux notation ("Ctrl+Shift+S", "Alt+Ctrl+H", "Ctrl+Enter") automatically.
 */
export function formatShortcutLabel(macShortcut: string): string {
  if (!macShortcut) return "";
  if (isAppleShortcutPlatform()) return macShortcut;

  let hasCtrl = false;
  let hasAlt = false;
  let hasShift = false;
  let rest = "";

  for (const ch of macShortcut) {
    if (ch === "⌘" || ch === "⌃") hasCtrl = true;
    else if (ch === "⌥") hasAlt = true;
    else if (ch === "⇧") hasShift = true;
    else if (ch === "⏎") rest += "Enter";
    else rest += ch;
  }

  const parts: string[] = [];
  if (hasCtrl) parts.push("Ctrl");
  if (hasAlt) parts.push("Alt");
  if (hasShift) parts.push("Shift");
  if (rest) parts.push(rest);
  return parts.join("+");
}

export function detectDisplayScreenProfile(
  width: number,
  height: number,
  override: DisplayLayoutModePref = "auto"
): AdaptiveDisplayMetrics {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const isPortrait = height > width;
  const hostOs = detectHostOs();
  const coarsePointer =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints || 0 : 0;
  const isTouchDevice = coarsePointer || touchPoints > 0 || hostOs === "ipados" || hostOs === "ios" || hostOs === "android";

  let profile: DisplayScreenProfile;
  if (override !== "auto") {
    profile = override;
  } else if (width < 680 || (isTouchDevice && height < 480 && width < 920)) {
    profile = "phone";
  } else if (
    (isTouchDevice && width >= 680 && width <= 1380) ||
    hostOs === "ipados"
  ) {
    profile = "tablet";
  } else if (width < 1060 || isPortrait) {
    profile = "compact";
  } else if (width < 1440) {
    profile = "laptop";
  } else if (width < 1920) {
    profile = "desktop";
  } else {
    profile = "ultrawide";
  }

  switch (profile) {
    case "phone":
      return {
        profile,
        hostOs,
        menuBarMode: "sheet",
        label: "Phone Touch UI",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: true,
        useOverlayDrawers: true,
        recommendedSidebarWidth: Math.min(320, Math.max(260, width - 36)),
        recommendedCanvasPadX: 8,
        recommendedGridCols: 1,
        autoCollapseRightPanel: true,
        autoCollapseLeftPanel: true,
        compactTopbar: true,
      };
    case "tablet":
      return {
        profile,
        hostOs,
        menuBarMode: "tablet-bar",
        label: hostOs === "ipados" ? "iPad Touch UI" : "Tablet Touch UI",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: true,
        useOverlayDrawers: true,
        recommendedSidebarWidth: 276,
        recommendedCanvasPadX: 16,
        recommendedGridCols: isPortrait ? 2 : 3,
        autoCollapseRightPanel: true,
        autoCollapseLeftPanel: isPortrait || width < 1024,
        compactTopbar: true,
      };
    case "compact":
      return {
        profile,
        hostOs,
        menuBarMode: width < 760 ? "tablet-bar" : "desktop-bar",
        label: "Compact / Split Screen",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: isTouchDevice,
        useOverlayDrawers: width < 940 || isPortrait,
        recommendedSidebarWidth: 222,
        recommendedCanvasPadX: 16,
        recommendedGridCols: 2,
        autoCollapseRightPanel: true,
        autoCollapseLeftPanel: width < 860,
        compactTopbar: true,
      };
    case "laptop":
      return {
        profile,
        hostOs,
        menuBarMode: "desktop-bar",
        label: hostOs === "windows" ? "Windows Laptop" : "Laptop (13\"–14\")",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: false,
        useOverlayDrawers: false,
        recommendedSidebarWidth: 242,
        recommendedCanvasPadX: 26,
        recommendedGridCols: 3,
        autoCollapseRightPanel: false,
        autoCollapseLeftPanel: false,
        compactTopbar: width < 1260,
      };
    case "desktop":
      return {
        profile,
        hostOs,
        menuBarMode: "desktop-bar",
        label: hostOs === "windows" ? "Windows Desktop" : "Desktop Studio (16\"–24\")",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: false,
        useOverlayDrawers: false,
        recommendedSidebarWidth: 264,
        recommendedCanvasPadX: 40,
        recommendedGridCols: 4,
        autoCollapseRightPanel: false,
        autoCollapseLeftPanel: false,
        compactTopbar: false,
      };
    case "ultrawide":
      return {
        profile,
        hostOs,
        menuBarMode: "desktop-bar",
        label: "Ultrawide / Studio Display",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: false,
        useOverlayDrawers: false,
        recommendedSidebarWidth: 288,
        recommendedCanvasPadX: 64,
        recommendedGridCols: 5,
        autoCollapseRightPanel: false,
        autoCollapseLeftPanel: false,
        compactTopbar: false,
      };
  }
}
