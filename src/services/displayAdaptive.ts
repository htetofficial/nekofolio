export type DisplayScreenProfile = "compact" | "tablet" | "laptop" | "desktop" | "ultrawide";
export type DisplayLayoutModePref = "auto" | DisplayScreenProfile;

export interface AdaptiveDisplayMetrics {
  profile: DisplayScreenProfile;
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

export function detectDisplayScreenProfile(
  width: number,
  height: number,
  override: DisplayLayoutModePref = "auto"
): AdaptiveDisplayMetrics {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const isPortrait = height > width;
  const coarsePointer =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(pointer: coarse)").matches);

  let profile: DisplayScreenProfile;
  if (override !== "auto") {
    profile = override;
  } else if (coarsePointer && width >= 680 && width <= 1380) {
    profile = "tablet";
  } else if (width < 1060 || isPortrait) {
    profile = "compact";
  } else if (width < 1420) {
    profile = "laptop";
  } else if (width < 1860) {
    profile = "desktop";
  } else {
    profile = "ultrawide";
  }

  switch (profile) {
    case "tablet":
      return {
        profile,
        label: "iPad / Tablet Touch",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: true,
        useOverlayDrawers: true,
        recommendedSidebarWidth: 268,
        recommendedCanvasPadX: 18,
        recommendedGridCols: isPortrait ? 2 : 3,
        autoCollapseRightPanel: true,
        autoCollapseLeftPanel: isPortrait || width < 1024,
        compactTopbar: true,
      };
    case "compact":
      return {
        profile,
        label: "Compact / Split Screen",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: coarsePointer,
        useOverlayDrawers: width < 920 || isPortrait,
        recommendedSidebarWidth: 218,
        recommendedCanvasPadX: 16,
        recommendedGridCols: 2,
        autoCollapseRightPanel: true,
        autoCollapseLeftPanel: width < 820,
        compactTopbar: true,
      };
    case "laptop":
      return {
        profile,
        label: "Laptop (13\"–14\")",
        width,
        height,
        dpr,
        isPortrait,
        isTouchFriendly: false,
        useOverlayDrawers: false,
        recommendedSidebarWidth: 244,
        recommendedCanvasPadX: 28,
        recommendedGridCols: 3,
        autoCollapseRightPanel: false,
        autoCollapseLeftPanel: false,
        compactTopbar: width < 1220,
      };
    case "desktop":
      return {
        profile,
        label: "Desktop Studio (16\"–24\")",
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
