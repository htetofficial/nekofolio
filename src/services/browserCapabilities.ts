/**
 * Capability-Based Browser & Resource Detection (Safari / iPadOS / Mobile / Desktop)
 *
 * Uses actual runtime feature detection and storage/memory signals instead of
 * hardcoding device age or blocking by User-Agent.
 */

export interface BrowserCapabilities {
  hasCacheStorage: boolean;
  hasServiceWorker: boolean;
  hasIndexedDB: boolean;
  hasLocalStorage: boolean;
  hasSessionStorage: boolean;
  hasWebWorker: boolean;
  hasWebAssembly: boolean;
  hasDecompressionStream: boolean;
  hasIntlSegmenter: boolean;
  hasDialogShowModal: boolean;
  hasDialogClosedBy: boolean;
  hasCryptoSubtle: boolean;
  hasWebSpeech: boolean;
  hasRegexLookbehind: boolean;
  hasPromiseWithResolvers: boolean;
  hasMapGetOrInsert: boolean;
  hasUrlParse: boolean;
  saveData: boolean;
  effectiveType: string;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number | null;
  isTouchViewport: boolean;
  isWebKitEngine: boolean;
  /** True when memory/storage constraints warrant gentle concurrency & opt-in Tier 3 heavy packs */
  isConstrainedMemoryProfile: boolean;
}

export interface StorageEstimateInfo {
  quotaBytes: number | null;
  usageBytes: number | null;
  availableBytes: number | null;
}

function testStorageAccess(kind: "localStorage" | "sessionStorage"): boolean {
  try {
    if (typeof window === "undefined") return false;
    const store = window[kind];
    if (!store) return false;
    const k = "__nf_cap_probe__";
    store.setItem(k, "1");
    store.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

function testIndexedDbAccess(): boolean {
  try {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    return false;
  }
}

function testCacheStorageAccess(): boolean {
  try {
    return (
      typeof caches !== "undefined" &&
      caches !== null &&
      typeof caches.open === "function"
    );
  } catch {
    return false;
  }
}

function testRegexLookbehind(): boolean {
  try {
    return new RegExp("(?<=a)b").test("ab");
  } catch {
    return false;
  }
}

function testWebAssembly(): boolean {
  try {
    return (
      typeof WebAssembly === "object" &&
      typeof WebAssembly.instantiate === "function"
    );
  } catch {
    return false;
  }
}

let cachedCaps: BrowserCapabilities | null = null;

export function detectBrowserCapabilities(forceRefresh = false): BrowserCapabilities {
  if (cachedCaps && !forceRefresh) return cachedCaps;

  const hasWin = typeof window !== "undefined";
  const nav = typeof navigator !== "undefined" ? navigator : null;
  const ua = nav?.userAgent || "";
  const conn = (
    nav as unknown as {
      connection?: { saveData?: boolean; effectiveType?: string };
      deviceMemory?: number;
    } | null
  )?.connection;
  const deviceMemoryRaw = (nav as unknown as { deviceMemory?: number } | null)?.deviceMemory;
  const deviceMemoryGb =
    typeof deviceMemoryRaw === "number" && Number.isFinite(deviceMemoryRaw)
      ? deviceMemoryRaw
      : null;
  const hardwareConcurrency =
    typeof nav?.hardwareConcurrency === "number" && Number.isFinite(nav.hardwareConcurrency)
      ? nav.hardwareConcurrency
      : null;

  const isWebKitEngine =
    /AppleWebKit/i.test(ua) &&
    !/Chrome|CriOS|Edg|OPR|Android/i.test(ua);

  const coarsePointer =
    hasWin &&
    typeof window.matchMedia === "function" &&
    Boolean(window.matchMedia("(pointer: coarse)").matches);
  const touchPoints = nav?.maxTouchPoints || 0;
  const isTouchViewport = coarsePointer || touchPoints > 0;

  const hasDialogShowModal =
    typeof HTMLDialogElement !== "undefined" &&
    typeof HTMLDialogElement.prototype?.showModal === "function";
  const hasDialogClosedBy =
    typeof HTMLDialogElement !== "undefined" &&
    "closedBy" in HTMLDialogElement.prototype;

  const hasIntlSegmenter =
    typeof Intl !== "undefined" &&
    typeof (Intl as unknown as { Segmenter?: unknown }).Segmenter === "function";

  const hasWebSpeech =
    hasWin &&
    (typeof (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ===
      "function" ||
      typeof (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition ===
        "function");

  const hasCryptoSubtle =
    typeof crypto !== "undefined" &&
    typeof crypto.subtle !== "undefined" &&
    typeof crypto.subtle.digest === "function";

  // Memory-constrained heuristic based on actual runtime capability signals:
  // - explicit deviceMemory <= 4 GB (Chromium)
  // - Safari/WebKit on touch devices (WebKit omits navigator.deviceMemory and enforces strict Jetsam limits)
  // - low CPU core count (<= 4) combined with touch or missing deviceMemory
  const isConstrainedMemoryProfile =
    Boolean(conn?.saveData) ||
    (deviceMemoryGb !== null && deviceMemoryGb <= 4) ||
    (isWebKitEngine && isTouchViewport) ||
    (deviceMemoryGb === null && hardwareConcurrency !== null && hardwareConcurrency <= 4 && isTouchViewport);

  cachedCaps = {
    hasCacheStorage: testCacheStorageAccess(),
    hasServiceWorker: Boolean(nav && "serviceWorker" in nav),
    hasIndexedDB: testIndexedDbAccess(),
    hasLocalStorage: testStorageAccess("localStorage"),
    hasSessionStorage: testStorageAccess("sessionStorage"),
    hasWebWorker: typeof Worker === "function",
    hasWebAssembly: testWebAssembly(),
    hasDecompressionStream: typeof DecompressionStream === "function",
    hasIntlSegmenter,
    hasDialogShowModal,
    hasDialogClosedBy,
    hasCryptoSubtle,
    hasWebSpeech,
    hasRegexLookbehind: testRegexLookbehind(),
    hasPromiseWithResolvers:
      typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers === "function",
    hasMapGetOrInsert:
      typeof Map !== "undefined" &&
      typeof (Map.prototype as unknown as { getOrInsert?: unknown }).getOrInsert === "function",
    hasUrlParse:
      typeof URL !== "undefined" &&
      typeof (URL as unknown as { parse?: unknown }).parse === "function",
    saveData: Boolean(conn?.saveData),
    effectiveType: typeof conn?.effectiveType === "string" ? conn.effectiveType : "unknown",
    deviceMemoryGb,
    hardwareConcurrency,
    isTouchViewport,
    isWebKitEngine,
    isConstrainedMemoryProfile,
  };

  return cachedCaps;
}

export async function estimateBrowserStorage(): Promise<StorageEstimateInfo> {
  try {
    if (
      typeof navigator === "undefined" ||
      !navigator.storage ||
      typeof navigator.storage.estimate !== "function"
    ) {
      return { quotaBytes: null, usageBytes: null, availableBytes: null };
    }
    const est = await navigator.storage.estimate();
    const quotaBytes =
      typeof est.quota === "number" && Number.isFinite(est.quota) ? est.quota : null;
    const usageBytes =
      typeof est.usage === "number" && Number.isFinite(est.usage) ? est.usage : null;
    const availableBytes =
      quotaBytes !== null && usageBytes !== null ? Math.max(0, quotaBytes - usageBytes) : null;
    return { quotaBytes, usageBytes, availableBytes };
  } catch {
    return { quotaBytes: null, usageBytes: null, availableBytes: null };
  }
}

/**
 * Adaptive network timeout scaled by observed network quality & offline-first resilience.
 */
export function getAdaptiveNetworkTimeoutMs(kind: "manifest" | "asset" | "sw-ready"): number {
  const caps = detectBrowserCapabilities();
  const slow =
    caps.saveData ||
    caps.effectiveType === "slow-2g" ||
    caps.effectiveType === "2g" ||
    caps.effectiveType === "3g";

  if (kind === "sw-ready") {
    return slow ? 3500 : 2500;
  }
  if (kind === "manifest") {
    return slow ? 16000 : 9000;
  }
  return slow ? 30000 : 18000;
}

/**
 * Safe cache/SW recovery that strictly preserves all user manuscripts, IndexedDB
 * databases (`InkwellStudioDB`), backups, and user preferences.
 */
export async function repairAppShellCacheSafely(): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // ignore
  }
  try {
    if (typeof caches !== "undefined") {
      const keys = await caches.keys().catch(() => [] as string[]);
      await Promise.all(
        keys
          .filter(
            (k) =>
              k.startsWith("nekofolio-") || k.startsWith("inkwell-studio-offline-")
          )
          .map((k) => caches.delete(k).catch(() => false))
      );
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem("inkwell_web_offline_ready_v1");
      localStorage.removeItem("nekofolio_smart_asset_index_v2");
    }
  } catch {
    // ignore
  }
}
