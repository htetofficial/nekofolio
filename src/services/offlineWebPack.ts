/* Smart Delta Resumable Offline Web Bundle Manager (v2.1 — Safari & iPadOS Hardened)
 *
 * Philosophy: Keep NekoFolio's Full Offline Studio identity while guaranteeing zero lockouts & safe RAM use:
 * 1. Download full assets ONLY ONCE into one persistent cache bucket (nekofolio-smart-assets-v2).
 * 2. On future updates, ONLY download files whose SHA-256 content hash changed (~2 MB delta vs 236 MB).
 * 3. Cryptographic SHA-256 verification (via crypto.subtle when available) for downloaded assets.
 * 4. Zero-bandwidth local migration from legacy nekofolio-offline-* caches.
 * 5. 100% resumable per-file commit: if internet drops mid-download, never restarts from 0%.
 * 6. Editor-First & Online-First: when online, users can enter the Core Editor IMMEDIATELY without
 *    waiting for Tier 1; Tier 1/2/3 sync gently in background with memory- & quota-aware concurrency!
 * 7. Safe build-version transitions: never prune the running build's chunks until after reload,
 *    and never hang on navigator.serviceWorker.ready in restricted Safari / iPadOS contexts.
 */
import {
  detectBrowserCapabilities,
  estimateBrowserStorage,
  getAdaptiveNetworkTimeoutMs,
} from "./browserCapabilities";

export type OfflineGroupKey = "core" | "nlp" | "dictionary" | "fonts" | "neko" | "ocr" | "ai";

export interface OfflineAssetEntry {
  url: string;
  bytes: number;
  hash?: string;
  tier?: 1 | 2 | 3;
  group: OfflineGroupKey;
  label: string;
}

export interface OfflinePackManifest {
  schema?: number;
  version: string;
  builtAt: string;
  totalBytes: number;
  tier1Bytes?: number;
  totalFiles: number;
  assets: OfflineAssetEntry[];
}

export interface GroupProgress {
  key: OfflineGroupKey;
  totalBytes: number;
  downloadedBytes: number;
  totalFiles: number;
  completedFiles: number;
  percent: number;
  status: "queued" | "downloading" | "done";
}

export interface OfflineDownloadProgress {
  phase: "checking" | "downloading" | "verifying" | "ready" | "error";
  percent: number;
  tier1Percent: number;
  editorReady: boolean;
  downloadedBytes: number;
  totalBytes: number;
  reusedBytes: number;
  reusedFiles: number;
  deltaBytesTotal: number;
  deltaBytesDownloaded: number;
  isDeltaUpdate: boolean;
  completedFiles: number;
  totalFiles: number;
  speedBytesPerSec: number;
  currentFileLabel: string;
  currentGroup: OfflineGroupKey | null;
  groups: Record<OfflineGroupKey, GroupProgress>;
  version: string;
  runningVersion: string;
  updateReadyToReload: boolean;
  pausedForSaveData?: boolean;
  pausedReason?: "save-data" | "memory-quota" | null;
  storageQuotaExceeded?: boolean;
  cacheStorageUnavailable?: boolean;
  backgroundMode?: boolean;
  cachedReadyAt?: number;
  errorMessage?: string;
}

export interface OfflineReadyRecord {
  version: string;
  completedAt: number;
  totalBytes: number;
  totalFiles: number;
  lastSavedBandwidthBytes?: number;
  lastDeltaBytes?: number;
}

interface StoredAssetMeta {
  hash: string;
  bytes: number;
  cachedAt: number;
}

const OFFLINE_READY_STORAGE_KEY = "inkwell_web_offline_ready_v1";
const SMART_INDEX_STORAGE_KEY = "nekofolio_smart_asset_index_v2";
const ENABLED_MODULES_STORAGE_KEY = "nekofolio_enabled_offline_modules_v1";
const LEGACY_CACHE_PREFIX = "nekofolio-offline-";
export const SMART_CACHE_NAME = "nekofolio-smart-assets-v2";

export const REQUIRED_OFFLINE_MODULES: OfflineGroupKey[] = ["core", "fonts"];
export const OPTIONAL_OFFLINE_MODULES: OfflineGroupKey[] = ["dictionary", "nlp", "neko", "ocr", "ai"];
export const ALL_OFFLINE_MODULES: OfflineGroupKey[] = [
  ...REQUIRED_OFFLINE_MODULES,
  ...OPTIONAL_OFFLINE_MODULES,
];

/**
 * Modular On-Demand Offline Architecture:
 * Fresh web sessions start lightweight with Core Editor + Fonts only (~17 MB) so writers
 * who just want to write save storage & RAM. Dictionaries, Grammar/NLP, Neko Voices,
 * OCR & Local AI can be installed or removed individually on demand anytime.
 */
export function getEnabledOfflineModules(): OfflineGroupKey[] {
  try {
    const raw = localStorage.getItem(ENABLED_MODULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = new Set<OfflineGroupKey>(REQUIRED_OFFLINE_MODULES);
        for (const k of parsed) {
          if (typeof k === "string" && (ALL_OFFLINE_MODULES as string[]).includes(k)) {
            valid.add(k as OfflineGroupKey);
          }
        }
        return Array.from(valid);
      }
    }
    // Preserve full bundle for existing users who already completed full sync in prior versions
    if (localStorage.getItem(OFFLINE_READY_STORAGE_KEY)) {
      return [...ALL_OFFLINE_MODULES];
    }
  } catch {
    // ignore storage failures
  }
  return [...REQUIRED_OFFLINE_MODULES];
}

export function setEnabledOfflineModules(modules: OfflineGroupKey[]): OfflineGroupKey[] {
  const merged = Array.from(
    new Set<OfflineGroupKey>([
      ...REQUIRED_OFFLINE_MODULES,
      ...modules.filter((m) => (ALL_OFFLINE_MODULES as string[]).includes(m)),
    ])
  );
  try {
    localStorage.setItem(ENABLED_MODULES_STORAGE_KEY, JSON.stringify(merged));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("inkwell:offline-modules-changed", { detail: merged }));
    }
  } catch {
    // ignore
  }
  return merged;
}

const LARGE_FILE_THRESHOLD_BYTES = 2 * 1024 * 1024; // 2 MB
const TIER3_MIN_HEADROOM_BYTES = 260 * 1024 * 1024; // 260 MB safety headroom for 156 MB OCR+AI

export const APP_BASE = (
  ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || "/")
).replace(/\/?$/, "/");

export function withBase(path: string): string {
  return `${APP_BASE}${path.replace(/^\/+/, "")}`;
}

export function getRunningAppVersion(): string {
  if (typeof document === "undefined") return "";
  const el = document.querySelector<HTMLMetaElement>('meta[name="nekofolio-version"]');
  return el?.content?.trim() || "";
}

function loadSmartAssetIndex(): Record<string, StoredAssetMeta> {
  try {
    const raw = localStorage.getItem(SMART_INDEX_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredAssetMeta>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveSmartAssetIndex(index: Record<string, StoredAssetMeta>): void {
  try {
    localStorage.setItem(SMART_INDEX_STORAGE_KEY, JSON.stringify(index));
  } catch {
    // ignore quota / private mode errors
  }
}

export function getStoredOfflineReady(): OfflineReadyRecord | null {
  try {
    const raw = localStorage.getItem(OFFLINE_READY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineReadyRecord;
    if (parsed && typeof parsed.version === "string" && parsed.completedAt > 0) {
      return parsed;
    }
  } catch {
    // ignore storage failures
  }
  return null;
}

export function clearStoredOfflineReady(): void {
  try {
    localStorage.removeItem(OFFLINE_READY_STORAGE_KEY);
    localStorage.removeItem(SMART_INDEX_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function cacheNameForVersion(_version: string): string {
  return SMART_CACHE_NAME;
}

/**
 * Registers the Service Worker without EVER hanging if Safari/iPadOS stalls `serviceWorker.ready`.
 */
export async function registerOfflineServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register(withBase("sw.js"), {
      scope: APP_BASE,
      updateViaCache: "none",
    });
    void reg.update().catch(() => undefined);
    const readyTimeoutMs = getAdaptiveNetworkTimeoutMs("sw-ready");
    await Promise.race([
      navigator.serviceWorker.ready.catch(() => undefined),
      new Promise<void>((resolve) => window.setTimeout(resolve, readyTimeoutMs)),
    ]);
    return reg;
  } catch {
    return null;
  }
}

export function notifyServiceWorkerCache(cacheName: string): void {
  try {
    const ctrl = navigator.serviceWorker?.controller;
    if (ctrl) {
      ctrl.postMessage({ type: "CLEANUP_LEGACY_CACHES", cacheName });
    }
  } catch {
    // ignore
  }
}

export function applyPendingAppUpdate(): void {
  try {
    // Clear ONLY cached HTML shell entries (never touches IndexedDB documents or heavy offline packs!)
    if ("caches" in window) {
      caches
        .open(SMART_CACHE_NAME)
        .then(async (cache) => {
          const keys = await cache.keys();
          await Promise.all(
            keys
              .filter((r) => {
                const p = new URL(r.url).pathname;
                return p === APP_BASE || p === `${APP_BASE}index.html` || p.endsWith("/index.html") || p.endsWith("/");
              })
              .map((r) => cache.delete(r).catch(() => false))
          );
        })
        .catch(() => undefined);
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistration(APP_BASE)
        .then((reg) => {
          if (reg?.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
          }
          if (navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: "CLEAR_SHELL_CACHE" });
          }
          void reg?.update?.().catch(() => undefined);
        })
        .catch(() => undefined);
    }
  } catch {
    // ignore
  }
  window.setTimeout(() => {
    window.location.reload();
  }, 180);
}

async function fetchWithAdaptiveTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const localCtrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const externalSignal = init.signal;
  let timedOut = false;

  const onExternalAbort = () => {
    try {
      localCtrl?.abort();
    } catch {
      // ignore
    }
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new DOMException("Download canceled", "AbortError");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer =
    localCtrl && timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          try {
            localCtrl.abort();
          } catch {
            // ignore
          }
        }, timeoutMs)
      : null;

  try {
    return await fetch(url, {
      ...init,
      signal: localCtrl ? localCtrl.signal : externalSignal,
    });
  } catch (err) {
    if (timedOut) {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    if (timer !== null) clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function computeSha256HexPrefix(buffer: ArrayBuffer, length = 12): Promise<string | null> {
  try {
    if (
      typeof crypto === "undefined" ||
      !crypto.subtle ||
      typeof crypto.subtle.digest !== "function"
    ) {
      return null;
    }
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(digest);
    let hex = "";
    for (let i = 0; i < bytes.length && hex.length < length; i++) {
      hex += bytes[i].toString(16).padStart(2, "0");
    }
    return hex.slice(0, length);
  } catch {
    return null;
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException) {
    return (
      err.name === "QuotaExceededError" ||
      err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      err.code === 22 ||
      err.code === 1014
    );
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /quota|storage.*full|exceeded.*quota|disk.*full/i.test(msg);
}

export async function fetchOfflineManifest(): Promise<OfflinePackManifest | null> {
  const manifestUrl = withBase("offline-manifest.json");
  const timeoutMs = getAdaptiveNetworkTimeoutMs("manifest");
  try {
    const bustUrl =
      typeof navigator !== "undefined" && navigator.onLine
        ? `${manifestUrl}?t=${Date.now()}`
        : manifestUrl;
    const res = await fetchWithAdaptiveTimeout(bustUrl, { cache: "no-store" }, timeoutMs);
    if (res.ok) {
      const data = (await res.json()) as OfflinePackManifest;
      if (data && Array.isArray(data.assets) && data.assets.length > 0) {
        return data;
      }
    }
  } catch {
    // Offline fallback: read from Cache API
    if (typeof caches !== "undefined") {
      try {
        const smart = await caches.open(SMART_CACHE_NAME);
        const cached =
          (await smart.match(manifestUrl, { ignoreSearch: true, ignoreVary: true })) ||
          (await caches.match(manifestUrl, { ignoreSearch: true, ignoreVary: true }));
        if (cached && cached.ok) {
          return (await cached.json()) as OfflinePackManifest;
        }
      } catch {
        // ignore
      }
    }
  }
  return null;
}

function buildEmptyGroups(): Record<OfflineGroupKey, GroupProgress> {
  const mk = (key: OfflineGroupKey): GroupProgress => ({
    key,
    totalBytes: 0,
    downloadedBytes: 0,
    totalFiles: 0,
    completedFiles: 0,
    percent: 0,
    status: "queued",
  });
  return {
    core: mk("core"),
    nlp: mk("nlp"),
    dictionary: mk("dictionary"),
    fonts: mk("fonts"),
    neko: mk("neko"),
    ocr: mk("ocr"),
    ai: mk("ai"),
  };
}

function computeGroupTotals(manifest: OfflinePackManifest): Record<OfflineGroupKey, GroupProgress> {
  const groups = buildEmptyGroups();
  for (const asset of manifest.assets) {
    const g = groups[asset.group];
    g.totalBytes += Math.max(1, asset.bytes);
    g.totalFiles += 1;
  }
  return groups;
}

function assetTier(asset: OfflineAssetEntry): 1 | 2 | 3 {
  if (asset.tier === 1 || asset.tier === 2 || asset.tier === 3) return asset.tier;
  if (asset.group === "core" || asset.group === "fonts") return 1;
  if (asset.group === "neko" || asset.group === "dictionary" || asset.group === "nlp") return 2;
  return 3;
}

function isMutableShellUrl(url: string): boolean {
  return (
    url.endsWith("index.html") ||
    url.endsWith("manifest.webmanifest") ||
    url.endsWith("offline-manifest.json") ||
    url === APP_BASE
  );
}

function isViteContentHashedAsset(url: string): boolean {
  return /\/assets\/.+-[A-Za-z0-9_-]{6,}\.(js|mjs|css|wasm|woff2?|ttf)$/i.test(url);
}

export async function verifyOfflineCacheComplete(
  manifest: OfflinePackManifest
): Promise<{ complete: boolean; cachedCount: number; cachedBytes: number }> {
  if (typeof caches === "undefined") {
    return { complete: false, cachedCount: 0, cachedBytes: 0 };
  }
  try {
    const cache = await caches.open(SMART_CACHE_NAME);
    const index = loadSmartAssetIndex();
    let cachedCount = 0;
    let cachedBytes = 0;
    for (const asset of manifest.assets) {
      const hit = await cache.match(asset.url, { ignoreVary: true });
      if (!hit) continue;
      const meta = index[asset.url];
      const hashMatches =
        !asset.hash ||
        meta?.hash === asset.hash ||
        (isViteContentHashedAsset(asset.url) && !isMutableShellUrl(asset.url));
      if (hashMatches) {
        cachedCount += 1;
        cachedBytes += asset.bytes;
      }
    }
    return {
      complete: cachedCount >= manifest.assets.length && manifest.assets.length > 0,
      cachedCount,
      cachedBytes,
    };
  } catch {
    return { complete: false, cachedCount: 0, cachedBytes: 0 };
  }
}

export async function purgeOfflineCaches(): Promise<void> {
  clearStoredOfflineReady();
  if (typeof caches === "undefined") return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k === SMART_CACHE_NAME || k.startsWith(LEGACY_CACHE_PREFIX))
        .map((k) => caches.delete(k))
    );
  } catch {
    // ignore
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createInitialOfflineProgress(): OfflineDownloadProgress {
  return {
    phase: "checking",
    percent: 0,
    tier1Percent: 0,
    editorReady: Boolean(getStoredOfflineReady()),
    downloadedBytes: 0,
    totalBytes: 0,
    reusedBytes: 0,
    reusedFiles: 0,
    deltaBytesTotal: 0,
    deltaBytesDownloaded: 0,
    isDeltaUpdate: false,
    completedFiles: 0,
    totalFiles: 0,
    speedBytesPerSec: 0,
    currentFileLabel: "Checking local offline cache & smart updates...",
    currentGroup: null,
    groups: buildEmptyGroups(),
    version: getStoredOfflineReady()?.version || "",
    runningVersion: getRunningAppVersion(),
    updateReadyToReload: false,
    pausedForSaveData: false,
    pausedReason: null,
    storageQuotaExceeded: false,
    cacheStorageUnavailable: false,
    backgroundMode: false,
  };
}

/**
 * Smart Delta + Resumable + Memory-Aware + Editor-First Offline Bundle Downloader
 */
export async function downloadAndCacheOfflineBundle(
  onProgress: (p: OfflineDownloadProgress) => void,
  options?: {
    forceRedownload?: boolean;
    signal?: AbortSignal;
    includeHeavyOnSaveData?: boolean;
    getConcurrency?: () => number;
  }
): Promise<OfflineDownloadProgress> {
  const groupsInit = buildEmptyGroups();
  const runningVersion = getRunningAppVersion();
  const caps = detectBrowserCapabilities();
  const emit = (p: OfflineDownloadProgress) => onProgress(p);

  emit({
    ...createInitialOfflineProgress(),
    phase: "checking",
    currentFileLabel: "Checking NekoFolio smart offline manifest...",
    groups: groupsInit,
    runningVersion,
  });

  // Never let Service Worker registration block manifest lookup
  await registerOfflineServiceWorker().catch(() => null);

  const manifest = await fetchOfflineManifest();
  if (!manifest) {
    const devFallback: OfflineDownloadProgress = {
      ...createInitialOfflineProgress(),
      phase: "ready",
      percent: 100,
      tier1Percent: 100,
      editorReady: true,
      completedFiles: 1,
      totalFiles: 1,
      currentFileLabel: "Online / Development mode ready",
      groups: groupsInit,
      version: "dev-local",
      runningVersion,
      updateReadyToReload: false,
      cachedReadyAt: Date.now(),
    };
    emit(devFallback);
    return devFallback;
  }

  const versionMismatchWithRunning =
    Boolean(runningVersion) &&
    Boolean(manifest.version) &&
    runningVersion !== manifest.version;

  const groups = computeGroupTotals(manifest);
  const totalBytes = Math.max(1, manifest.totalBytes);
  const totalFiles = manifest.assets.length;

  if (options?.forceRedownload) {
    await purgeOfflineCaches();
  }

  if (!caps.hasCacheStorage) {
    const errState: OfflineDownloadProgress = {
      ...createInitialOfflineProgress(),
      phase: "error",
      totalBytes,
      totalFiles,
      editorReady: typeof navigator !== "undefined" ? navigator.onLine : true,
      cacheStorageUnavailable: true,
      currentFileLabel: "Browser Cache Storage unavailable — Online Editor still works!",
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: false,
      errorMessage:
        "Cache Storage is disabled in this browser context (e.g. Private Browsing). You can still open and write in the Core Editor immediately while online.",
    };
    emit(errState);
    return errState;
  }

  let cache: Cache;
  try {
    cache = await caches.open(SMART_CACHE_NAME);
  } catch (err) {
    const quota = isQuotaError(err);
    const errState: OfflineDownloadProgress = {
      ...createInitialOfflineProgress(),
      phase: "error",
      totalBytes,
      totalFiles,
      editorReady: typeof navigator !== "undefined" ? navigator.onLine : true,
      storageQuotaExceeded: quota,
      cacheStorageUnavailable: !quota,
      currentFileLabel: quota
        ? "Browser storage quota full — Core Editor still available online"
        : "Cache Storage unavailable — Core Editor still available online",
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: false,
      errorMessage: quota
        ? "Browser storage is full. You can still write in the Core Editor immediately while online."
        : err instanceof Error
        ? err.message
        : "Could not open offline cache.",
    };
    emit(errState);
    return errState;
  }

  const smartIndex = options?.forceRedownload ? {} : loadSmartAssetIndex();

  // Discover any legacy caches for zero-bandwidth local migration of unchanged heavy files
  const allCacheKeys = await caches.keys().catch(() => [] as string[]);
  const legacyCacheNames = allCacheKeys.filter((k) => k.startsWith(LEGACY_CACHE_PREFIX));
  const legacyCaches = await Promise.all(
    legacyCacheNames.map((name) => caches.open(name).catch(() => null))
  );

  // Tier-first order: Tier 1 (core -> fonts) -> Tier 2 (neko -> dictionary -> nlp) -> Tier 3 (ocr -> ai)
  const groupOrder: Record<OfflineGroupKey, number> = {
    core: 0,
    fonts: 1,
    neko: 2,
    dictionary: 3,
    nlp: 4,
    ocr: 5,
    ai: 6,
  };
  const orderedAssets = [...manifest.assets].sort(
    (a, b) =>
      assetTier(a) - assetTier(b) ||
      groupOrder[a.group] - groupOrder[b.group] ||
      a.bytes - b.bytes
  );

  // PASS 1: Fast local delta audit & zero-bandwidth legacy migration!
  let reusedBytes = 0;
  let reusedFiles = 0;
  let downloadedBytes = 0;
  let completedFiles = 0;
  const toDownload: OfflineAssetEntry[] = [];

  const tier1Assets = orderedAssets.filter((a) => assetTier(a) === 1);
  const tier1TotalBytes = Math.max(
    1,
    tier1Assets.reduce((s, a) => s + Math.max(1, a.bytes), 0)
  );
  let tier1CachedBytes = 0;
  let tier1CompletedCount = 0;

  for (const asset of orderedAssets) {
    if (options?.signal?.aborted) {
      saveSmartAssetIndex(smartIndex);
      return singletonProgress;
    }
    const g = groups[asset.group];
    const isT1 = assetTier(asset) === 1;
    let alreadyValid = false;

    if (!options?.forceRedownload) {
      const smartHit = await cache.match(asset.url, { ignoreVary: true }).catch(() => undefined);
      if (smartHit) {
        const meta = smartIndex[asset.url];
        if (
          !asset.hash ||
          meta?.hash === asset.hash ||
          (isViteContentHashedAsset(asset.url) && !isMutableShellUrl(asset.url))
        ) {
          alreadyValid = true;
          if (asset.hash && meta?.hash !== asset.hash) {
            smartIndex[asset.url] = {
              hash: asset.hash,
              bytes: asset.bytes,
              cachedAt: Date.now(),
            };
          }
        }
      }

      // Zero-bandwidth migration from legacy nekofolio-offline-* cache for unchanged static assets
      if (!alreadyValid && legacyCaches.length > 0 && !isMutableShellUrl(asset.url)) {
        for (const leg of legacyCaches) {
          if (!leg) continue;
          const legHit = await leg.match(asset.url, { ignoreVary: true }).catch(() => undefined);
          if (!legHit) continue;
          const cl = Number(legHit.headers.get("content-length") || 0);
          if (cl === asset.bytes || isViteContentHashedAsset(asset.url)) {
            try {
              await cache.put(asset.url, legHit.clone());
              smartIndex[asset.url] = {
                hash: asset.hash || `migrated-${asset.bytes}`,
                bytes: asset.bytes,
                cachedAt: Date.now(),
              };
              alreadyValid = true;
              break;
            } catch {
              // fallback to fresh fetch
            }
          }
        }
      }
    }

    if (alreadyValid) {
      reusedBytes += asset.bytes;
      reusedFiles += 1;
      downloadedBytes += asset.bytes;
      completedFiles += 1;
      g.downloadedBytes += asset.bytes;
      g.completedFiles += 1;
      g.percent = Math.min(100, Math.round((g.downloadedBytes / Math.max(1, g.totalBytes)) * 100));
      if (g.completedFiles >= g.totalFiles) {
        g.percent = 100;
        g.status = "done";
      }
      if (isT1) {
        tier1CachedBytes += asset.bytes;
        tier1CompletedCount += 1;
      }
    } else {
      toDownload.push(asset);
    }
  }

  saveSmartAssetIndex(smartIndex);

  const deltaBytesTotal = toDownload.reduce((s, a) => s + Math.max(1, a.bytes), 0);
  const isDeltaUpdate = reusedBytes > 0 && toDownload.length > 0;
  let deltaBytesDownloaded = 0;

  // If browser is currently OFFLINE and Core Tier 1 is already cached, unlock Editor immediately
  // without wasting retries fetching remaining Tier 2/3 packs over a disconnected network!
  if (
    toDownload.length > 0 &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false &&
    tier1CompletedCount >= tier1Assets.length
  ) {
    const existingRecord = getStoredOfflineReady();
    const offlineReadyState: OfflineDownloadProgress = {
      phase: "ready",
      percent: Number(((downloadedBytes / totalBytes) * 100).toFixed(1)),
      tier1Percent: 100,
      editorReady: true,
      downloadedBytes,
      totalBytes,
      reusedBytes,
      reusedFiles,
      deltaBytesTotal,
      deltaBytesDownloaded: 0,
      isDeltaUpdate: false,
      completedFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel:
        "Core Studio & Fonts Ready Offline — reconnect anytime to sync remaining packs.",
      currentGroup: null,
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: false,
      pausedForSaveData: false,
      pausedReason: null,
      cachedReadyAt: existingRecord?.completedAt || Date.now(),
    };
    emit(offlineReadyState);
    return offlineReadyState;
  }

  // Already 100% up-to-date locally!
  if (toDownload.length === 0) {
    await cache
      .put(
        withBase("offline-manifest.json"),
        new Response(JSON.stringify(manifest), {
          headers: { "Content-Type": "application/json; charset=utf-8" },
        })
      )
      .catch(() => undefined);
    if (legacyCacheNames.length > 0) {
      notifyServiceWorkerCache(SMART_CACHE_NAME);
      await Promise.all(legacyCacheNames.map((k) => caches.delete(k).catch(() => false)));
    }
    const existingRecord = getStoredOfflineReady();
    const record: OfflineReadyRecord = {
      version: manifest.version,
      completedAt: existingRecord?.completedAt || Date.now(),
      totalBytes,
      totalFiles,
      lastSavedBandwidthBytes: reusedBytes,
      lastDeltaBytes: 0,
    };
    try {
      localStorage.setItem(OFFLINE_READY_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }
    for (const k of Object.keys(groups) as OfflineGroupKey[]) {
      groups[k].downloadedBytes = groups[k].totalBytes;
      groups[k].completedFiles = groups[k].totalFiles;
      groups[k].percent = 100;
      groups[k].status = "done";
    }
    const readyState: OfflineDownloadProgress = {
      phase: "ready",
      percent: 100,
      tier1Percent: 100,
      editorReady: true,
      downloadedBytes: totalBytes,
      totalBytes,
      reusedBytes,
      reusedFiles,
      deltaBytesTotal: 0,
      deltaBytesDownloaded: 0,
      isDeltaUpdate: false,
      completedFiles: totalFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: versionMismatchWithRunning
        ? "New version cached — reload to switch to latest NekoFolio!"
        : "100% Cached Offline — Ready to launch without internet!",
      currentGroup: null,
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: versionMismatchWithRunning,
      pausedForSaveData: false,
      pausedReason: null,
      cachedReadyAt: record.completedAt,
    };
    emit(readyState);
    return readyState;
  }

  // Modular On-Demand Filtering:
  // Only download Core + Fonts + explicitly enabled optional modules so writers who only want
  // to write aren't forced to download 156 MB of OCR & Local AI!
  const enabledModules = new Set(
    options?.includeHeavyOnSaveData
      ? [...getEnabledOfflineModules(), "ocr", "ai"]
      : getEnabledOfflineModules()
  );
  const modularQueue = toDownload.filter((a) => enabledModules.has(a.group));

  // Memory- & Storage-Aware Tier 3 Guard:
  // On Save-Data, constrained-memory touch/Safari devices (e.g. 3 GB iPad 7th Gen),
  // or low storage headroom (<260 MB), automatically complete Tier 1 (Core+Fonts) & Tier 2 (Dicts+NLP)
  // and pause heavy Tier 3 (~156 MB OCR + Local AI) until explicitly opted in!
  const storageEst = await estimateBrowserStorage();
  const lowStorageHeadroom =
    storageEst.availableBytes !== null && storageEst.availableBytes < TIER3_MIN_HEADROOM_BYTES;

  const hasTier3ToDownload = modularQueue.some((a) => assetTier(a) === 3);
  const pauseReason: "save-data" | "memory-quota" | null =
    !options?.includeHeavyOnSaveData && !options?.forceRedownload && hasTier3ToDownload
      ? caps.saveData
        ? "save-data"
        : caps.isConstrainedMemoryProfile || lowStorageHeadroom
        ? "memory-quota"
        : null
      : null;

  const activeQueue = pauseReason
    ? modularQueue.filter((a) => assetTier(a) < 3)
    : modularQueue;

  let streamedSinceStart = 0;
  const startedAt = performance.now();
  let lastEmitAt = 0;
  let lastIndexFlushAt = 0;
  let poolStopped = false;
  let activeLabel = activeQueue[0]?.label ?? "Preparing offline assets...";
  let activeGroup: OfflineGroupKey | null = activeQueue[0]?.group ?? null;

  const pushProgress = (force = false) => {
    if (poolStopped) return;
    const now = performance.now();
    if (!force && now - lastEmitAt < 100) return;
    lastEmitAt = now;
    const elapsedSec = Math.max(0.25, (now - startedAt) / 1000);
    const speed = Math.round(streamedSinceStart / elapsedSec);
    const pct = Math.min(99.6, (downloadedBytes / totalBytes) * 100);
    const t1Pct = Math.min(100, Math.round((tier1CachedBytes / tier1TotalBytes) * 100));
    const isEditorReadyNow = tier1CompletedCount >= tier1Assets.length;
    const clonedGroups: Record<OfflineGroupKey, GroupProgress> = {
      core: { ...groups.core },
      nlp: { ...groups.nlp },
      dictionary: { ...groups.dictionary },
      fonts: { ...groups.fonts },
      neko: { ...groups.neko },
      ocr: { ...groups.ocr },
      ai: { ...groups.ai },
    };
    emit({
      phase: "downloading",
      percent: Number(pct.toFixed(1)),
      tier1Percent: isEditorReadyNow ? 100 : Math.min(99, t1Pct),
      editorReady: isEditorReadyNow,
      downloadedBytes: Math.min(downloadedBytes, totalBytes),
      totalBytes,
      reusedBytes,
      reusedFiles,
      deltaBytesTotal,
      deltaBytesDownloaded: Math.min(deltaBytesDownloaded, deltaBytesTotal),
      isDeltaUpdate,
      completedFiles,
      totalFiles,
      speedBytesPerSec: speed,
      currentFileLabel: activeLabel,
      currentGroup: activeGroup,
      groups: clonedGroups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: false,
      pausedForSaveData: false,
      pausedReason: null,
      backgroundMode: singletonBackgroundMode,
    });
  };

  pushProgress(true);

  const assetTimeoutMs = getAdaptiveNetworkTimeoutMs("asset");

  const fetchOneWithRetry = async (asset: OfflineAssetEntry): Promise<void> => {
    if (options?.signal?.aborted) {
      throw new DOMException("Download canceled", "AbortError");
    }

    const g = groups[asset.group];
    const isT1 = assetTier(asset) === 1;
    const isLarge = asset.bytes >= LARGE_FILE_THRESHOLD_BYTES;
    if (g.status === "queued") g.status = "downloading";
    activeLabel = asset.label;
    activeGroup = asset.group;

    let lastErr: unknown = null;
    const isHtmlShell = asset.url.endsWith("index.html") || asset.url === APP_BASE;
    const expectedEntryAsset = isHtmlShell
      ? manifest.assets.find((a) => /\/assets\/index-[A-Za-z0-9_-]+\.js$/i.test(a.url))?.url
      : undefined;

    for (let attempt = 0; attempt < 3; attempt++) {
      let accountedForAsset = 0;
      const cacheBustToken = `${Date.now().toString(36)}-${attempt}-${Math.random().toString(36).slice(2, 6)}`;
      // On retry for /index.html, fetch APP_BASE directly to avoid Cloudflare Pages 308 redirect caching quirks
      const baseTarget = isHtmlShell && attempt >= 1 ? APP_BASE : asset.url;
      const fetchUrl = isMutableShellUrl(asset.url)
        ? `${baseTarget}?v=${encodeURIComponent(manifest.version)}&_cb=${cacheBustToken}`
        : asset.url;
      try {
        const resp = await fetchWithAdaptiveTimeout(
          fetchUrl,
          {
            cache: isMutableShellUrl(asset.url) ? "no-store" : "default",
            redirect: "follow",
            signal: options?.signal,
          },
          isLarge ? Math.max(assetTimeoutMs, 35000) : assetTimeoutMs
        );
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} for ${asset.url}`);
        }
        const contentType = resp.headers.get("content-type") || "application/octet-stream";
        const contentLength = Number(resp.headers.get("content-length") || 0);
        const expectedBytes = asset.bytes > 0 ? asset.bytes : contentLength || 1;

        // Avoid 3x transient RAM amplification on constrained devices & large >2MB shards:
        // Use single ArrayBuffer allocation (immediately released after SHA-256 check + cache.put)
        // instead of accumulating Uint8Array[] + Blob + Response copies!
        let payloadBuf: ArrayBuffer;
        if (
          !isLarge &&
          !caps.isConstrainedMemoryProfile &&
          resp.body &&
          typeof resp.body.getReader === "function"
        ) {
          const reader = resp.body.getReader();
          const chunks: Uint8Array[] = [];
          let fileRead = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              fileRead += value.byteLength;
              streamedSinceStart += value.byteLength;
              const targetAccounted = Math.min(
                expectedBytes,
                contentLength > 0
                  ? Math.round((fileRead / contentLength) * expectedBytes)
                  : Math.min(expectedBytes, fileRead)
              );
              const delta = Math.max(0, targetAccounted - accountedForAsset);
              if (delta > 0) {
                accountedForAsset += delta;
                downloadedBytes += delta;
                deltaBytesDownloaded += delta;
                g.downloadedBytes += delta;
                if (isT1) tier1CachedBytes += delta;
                g.percent = Math.min(
                  99,
                  Math.round((g.downloadedBytes / Math.max(1, g.totalBytes)) * 100)
                );
                pushProgress(false);
              }
            }
          }

          const merged = new Uint8Array(fileRead);
          let pos = 0;
          for (const ch of chunks) {
            merged.set(ch, pos);
            pos += ch.byteLength;
          }
          payloadBuf = merged.buffer;
        } else {
          payloadBuf = await resp.arrayBuffer();
          streamedSinceStart += payloadBuf.byteLength;
        }

        // Preserve Smart Delta cryptographic SHA-256 integrity verification when manifest provides a 12-hex hash.
        // Note: Some servers (e.g. vite preview) serve pre-compressed `.gz` files with `Content-Encoding: gzip`,
        // causing browser `fetch()` to transparently gunzip them before JS reads `payloadBuf`.
        // Skip compressed-byte hash comparison ONLY for transparently gunzipped `.gz` payloads whose bytes expanded.
        const headBytes = new Uint8Array(payloadBuf, 0, Math.min(2, payloadBuf.byteLength));
        const isTransparentlyGunzippedAsset =
          asset.url.toLowerCase().endsWith(".gz") &&
          !(headBytes[0] === 0x1f && headBytes[1] === 0x8b) &&
          payloadBuf.byteLength > asset.bytes;

        if (
          !isTransparentlyGunzippedAsset &&
          asset.hash &&
          /^[0-9a-f]{12}$/i.test(asset.hash) &&
          caps.hasCryptoSubtle
        ) {
          const actualHash = await computeSha256HexPrefix(payloadBuf, 12);
          if (actualHash && actualHash !== asset.hash.toLowerCase()) {
            // If an older Service Worker cached this query URL, delete it immediately before retrying
            await cache.delete(fetchUrl).catch(() => false);
            // For /index.html, CDNs/proxies (e.g. Cloudflare Insights beacon or HTML transform) can legally
            // append a snippet while still serving the exact current build's HTML shell.
            // On the final attempt, verify the HTML contains the current build's exact hashed entry script!
            let htmlVerifiedByEntryChunk = false;
            if (isHtmlShell && attempt >= 1) {
              try {
                const htmlText = new TextDecoder().decode(payloadBuf);
                const looksValidHtml =
                  /<!doctype html>/i.test(htmlText) &&
                  htmlText.includes('id="root"') &&
                  htmlText.includes("</html>");
                if (looksValidHtml) {
                  if (expectedEntryAsset) {
                    const entryBasename = expectedEntryAsset.split("/").pop() || "";
                    htmlVerifiedByEntryChunk =
                      Boolean(entryBasename) && htmlText.includes(entryBasename);
                  } else {
                    htmlVerifiedByEntryChunk = attempt === 2;
                  }
                }
              } catch {
                htmlVerifiedByEntryChunk = false;
              }
            }
            if (!htmlVerifiedByEntryChunk) {
              throw new Error(
                `SHA-256 integrity mismatch for ${asset.url} (expected ${asset.hash}, got ${actualHash})`
              );
            }
          }
        }

        if (options?.signal?.aborted || poolStopped) {
          return;
        }
        const cacheHeaders = new Headers();
        cacheHeaders.set("Content-Type", contentType);
        cacheHeaders.set("Content-Length", String(payloadBuf.byteLength));
        await cache
          .put(
            asset.url,
            new Response(payloadBuf, { status: 200, statusText: "OK", headers: cacheHeaders })
          )
          .catch((putErr) => {
            const m = putErr instanceof Error ? putErr.message : String(putErr || "");
            if (options?.signal?.aborted || poolStopped || /context is stopped/i.test(m)) {
              return;
            }
            throw putErr;
          });

        const remainder = Math.max(0, expectedBytes - accountedForAsset);
        if (remainder > 0) {
          accountedForAsset += remainder;
          downloadedBytes += remainder;
          deltaBytesDownloaded += remainder;
          g.downloadedBytes += remainder;
          if (isT1) tier1CachedBytes += remainder;
        }

        // Resumable per-file commit: immediately record verified hash so interruptions never lose progress!
        smartIndex[asset.url] = {
          hash: asset.hash || `size-${asset.bytes}`,
          bytes: asset.bytes,
          cachedAt: Date.now(),
        };
        const nowFlush = performance.now();
        if (nowFlush - lastIndexFlushAt > 600 || isT1 || isLarge) {
          saveSmartAssetIndex(smartIndex);
          lastIndexFlushAt = nowFlush;
        }

        completedFiles += 1;
        g.completedFiles += 1;
        if (isT1) tier1CompletedCount += 1;
        g.percent = Math.min(
          100,
          Math.round((g.downloadedBytes / Math.max(1, g.totalBytes)) * 100)
        );
        if (g.completedFiles >= g.totalFiles) {
          g.percent = 100;
          g.status = "done";
        }
        if (isT1 && tier1CompletedCount === tier1Assets.length) {
          // Atomically persist shell route + manifest + ready record so offline reload works immediately!
          const cachedIdxHtml = await cache
            .match(withBase("index.html"), { ignoreVary: true })
            .catch(() => undefined);
          if (cachedIdxHtml) {
            await cache.put(APP_BASE, cachedIdxHtml.clone()).catch(() => undefined);
          }
          await cache
            .put(
              withBase("offline-manifest.json"),
              new Response(JSON.stringify(manifest), {
                headers: { "Content-Type": "application/json; charset=utf-8" },
              })
            )
            .catch(() => undefined);
          saveSmartAssetIndex(smartIndex);
          try {
            const existing = getStoredOfflineReady();
            localStorage.setItem(
              OFFLINE_READY_STORAGE_KEY,
              JSON.stringify({
                version: manifest.version,
                completedAt: existing?.completedAt || Date.now(),
                totalBytes,
                totalFiles,
                lastSavedBandwidthBytes: reusedBytes,
                lastDeltaBytes: deltaBytesTotal,
              } satisfies OfflineReadyRecord)
            );
          } catch {
            // ignore
          }
        }
        pushProgress(isT1 && tier1CompletedCount === tier1Assets.length);
        return;
      } catch (err) {
        // Roll back partial progress counters for failed attempt before retry
        if (accountedForAsset > 0) {
          downloadedBytes = Math.max(0, downloadedBytes - accountedForAsset);
          deltaBytesDownloaded = Math.max(0, deltaBytesDownloaded - accountedForAsset);
          g.downloadedBytes = Math.max(0, g.downloadedBytes - accountedForAsset);
          if (isT1) tier1CachedBytes = Math.max(0, tier1CachedBytes - accountedForAsset);
        }
        lastErr = err;
        if (options?.signal?.aborted || isQuotaError(err)) throw err;
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Failed to download ${asset.url}`);
  };

  try {
    // Memory-aware dynamic worker pool:
    // - Heavy files (>2 MB) run strictly 1 at a time on constrained/Safari/background profiles
    //   so iPad 7th Gen (3 GB RAM) never hits WebKit Jetsam OOM!
    // - Small Tier 1 files run 2 streams on constrained profiles, up to 4 on high-memory desktop foreground.
    let cursor = 0;
    let activeWorkers = 0;
    let activeLargeWorkers = 0;

    const poolAbortCtrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const onOuterAbort = () => {
      poolStopped = true;
      try {
        poolAbortCtrl?.abort();
      } catch {
        // ignore
      }
    };
    options?.signal?.addEventListener("abort", onOuterAbort, { once: true });

    await new Promise<void>((resolve, reject) => {
      let rejected = false;
      const launchMore = () => {
        if (rejected || poolStopped) return;
        const requested = options?.getConcurrency ? options.getConcurrency() : 4;
        const maxSmallConcurrency = caps.isConstrainedMemoryProfile
          ? singletonBackgroundMode
            ? 1
            : 2
          : Math.max(1, Math.min(4, requested));
        const maxLargeConcurrency =
          caps.isConstrainedMemoryProfile || singletonBackgroundMode ? 1 : 2;

        while (activeWorkers < maxSmallConcurrency && cursor < activeQueue.length) {
          const nextAsset = activeQueue[cursor];
          const isLarge = nextAsset.bytes >= LARGE_FILE_THRESHOLD_BYTES;
          // Ensure heavy files never overlap past maxLargeConcurrency (1 on iPad/Safari/background)
          if (isLarge && (activeLargeWorkers >= maxLargeConcurrency || (caps.isConstrainedMemoryProfile && activeWorkers > 0))) {
            break;
          }
          cursor += 1;
          activeWorkers += 1;
          if (isLarge) activeLargeWorkers += 1;

          void fetchOneWithRetry(nextAsset)
            .then(() => {
              activeWorkers -= 1;
              if (isLarge) activeLargeWorkers -= 1;
              if (rejected || poolStopped) return;
              if (cursor >= activeQueue.length && activeWorkers === 0) {
                resolve();
              } else {
                launchMore();
              }
            })
            .catch((err) => {
              activeWorkers -= 1;
              if (isLarge) activeLargeWorkers -= 1;
              if (!rejected) {
                rejected = true;
                poolStopped = true;
                try {
                  poolAbortCtrl?.abort();
                } catch {
                  // ignore
                }
                reject(err);
              }
            });
        }
        if (cursor >= activeQueue.length && activeWorkers === 0) {
          resolve();
        }
      };
      launchMore();
    }).finally(() => {
      options?.signal?.removeEventListener("abort", onOuterAbort);
    });

    saveSmartAssetIndex(smartIndex);

    // Ensure base route, index.html, and manifest are atomically updated in SMART_CACHE
    const cachedHtml = await cache.match(withBase("index.html"), { ignoreVary: true }).catch(() => undefined);
    if (cachedHtml) {
      await cache.put(APP_BASE, cachedHtml.clone()).catch(() => undefined);
    }
    await cache
      .put(
        withBase("offline-manifest.json"),
        new Response(JSON.stringify(manifest), {
          headers: { "Content-Type": "application/json; charset=utf-8" },
        })
      )
      .catch(() => undefined);

    // If Save-Data or constrained memory/storage paused Tier 3 heavy packs, report Tier 1+2 Ready cleanly!
    if (pauseReason && activeQueue.length < modularQueue.length) {
      const completedAt = Date.now();
      try {
        localStorage.setItem(
          OFFLINE_READY_STORAGE_KEY,
          JSON.stringify({
            version: manifest.version,
            completedAt,
            totalBytes,
            totalFiles,
            lastSavedBandwidthBytes: reusedBytes,
            lastDeltaBytes: deltaBytesTotal,
          } satisfies OfflineReadyRecord)
        );
      } catch {
        // ignore
      }
      const pausedState: OfflineDownloadProgress = {
        phase: "ready",
        percent: Number(((downloadedBytes / totalBytes) * 100).toFixed(1)),
        tier1Percent: 100,
        editorReady: true,
        downloadedBytes,
        totalBytes,
        reusedBytes,
        reusedFiles,
        deltaBytesTotal,
        deltaBytesDownloaded,
        isDeltaUpdate,
        completedFiles,
        totalFiles,
        speedBytesPerSec: 0,
        currentFileLabel:
          pauseReason === "save-data"
            ? "Core Studio & Dictionaries Ready · Heavy OCR/AI paused (Data Saver ON)"
            : "Core Studio, Fonts & Dictionaries Ready · Heavy OCR/AI (~156 MB) opt-in for memory safety",
        currentGroup: null,
        groups,
        version: manifest.version,
        runningVersion,
        updateReadyToReload: versionMismatchWithRunning,
        pausedForSaveData: true,
        pausedReason: pauseReason,
        cachedReadyAt: completedAt,
      };
      emit(pausedState);
      return pausedState;
    }

    // SAFE BUILD-VERSION PRUNING:
    // ONLY delete old hashed /assets/* once this tab is ALREADY running `manifest.version`!
    // Never delete the active page's own lazy chunks while a delta update is waiting for reload!
    if (!versionMismatchWithRunning) {
      const validUrls = new Set<string>([
        APP_BASE,
        withBase("index.html"),
        withBase("offline-manifest.json"),
        withBase("manifest.webmanifest"),
        ...manifest.assets.map((a) => a.url),
      ]);
      try {
        const cachedRequests = await cache.keys();
        for (const req of cachedRequests) {
          const pathname = new URL(req.url).pathname;
          if (!validUrls.has(pathname)) {
            await cache.delete(req);
            delete smartIndex[pathname];
          }
        }
        saveSmartAssetIndex(smartIndex);
      } catch {
        // ignore pruning errors
      }
    }

    // Clean up legacy nekofolio-offline-* caches after migration completes
    notifyServiceWorkerCache(SMART_CACHE_NAME);
    if (legacyCacheNames.length > 0) {
      await Promise.all(legacyCacheNames.map((k) => caches.delete(k).catch(() => false)));
    }

    if (navigator.storage?.persist) {
      await navigator.storage.persist().catch(() => false);
    }

    const completedAt = Date.now();
    const record: OfflineReadyRecord = {
      version: manifest.version,
      completedAt,
      totalBytes,
      totalFiles,
      lastSavedBandwidthBytes: reusedBytes,
      lastDeltaBytes: deltaBytesTotal,
    };
    try {
      localStorage.setItem(OFFLINE_READY_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }

    for (const k of Object.keys(groups) as OfflineGroupKey[]) {
      if (enabledModules.has(k)) {
        groups[k].downloadedBytes = groups[k].totalBytes;
        groups[k].completedFiles = groups[k].totalFiles;
        groups[k].percent = 100;
        groups[k].status = "done";
      } else {
        groups[k].percent =
          groups[k].totalBytes > 0
            ? Math.min(100, Math.round((groups[k].downloadedBytes / groups[k].totalBytes) * 100))
            : 0;
        groups[k].status =
          groups[k].totalFiles > 0 && groups[k].completedFiles >= groups[k].totalFiles
            ? "done"
            : "queued";
      }
    }

    const allGroupsCached = (Object.keys(groups) as OfflineGroupKey[]).every(
      (k) => groups[k].totalFiles === 0 || groups[k].status === "done"
    );

    const doneState: OfflineDownloadProgress = {
      phase: "ready",
      percent: 100,
      tier1Percent: 100,
      editorReady: true,
      downloadedBytes: allGroupsCached ? totalBytes : downloadedBytes,
      totalBytes,
      reusedBytes,
      reusedFiles,
      deltaBytesTotal: activeQueue.reduce((s, a) => s + Math.max(1, a.bytes), 0),
      deltaBytesDownloaded: activeQueue.reduce((s, a) => s + Math.max(1, a.bytes), 0),
      isDeltaUpdate,
      completedFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: versionMismatchWithRunning
        ? `Update ready (${formatBytes(deltaBytesTotal)} delta downloaded · saved ${formatBytes(reusedBytes)})`
        : allGroupsCached
        ? reusedBytes > 0
          ? `100% Offline Ready · Smart Delta saved ${formatBytes(reusedBytes)} bandwidth!`
          : "100% Cached Offline — All modules ready without internet!"
        : "Core Editor & Selected Modules Ready Offline — install Dictionaries, OCR or Local AI anytime!",
      currentGroup: null,
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: versionMismatchWithRunning,
      pausedForSaveData: false,
      pausedReason: null,
      cachedReadyAt: completedAt,
    };
    emit(doneState);
    return doneState;
  } catch (err) {
    saveSmartAssetIndex(smartIndex);
    const aborted = err instanceof DOMException && err.name === "AbortError";
    const quota = isQuotaError(err);
    const msg = aborted
      ? "Download paused — progress saved! Tap Resume anytime to continue without restarting."
      : quota
      ? "Device browser storage quota reached — already cached files are kept safely, and you can continue writing immediately!"
      : err instanceof Error
      ? err.message
      : "Network error during offline download.";
    const isEditorReadyNow =
      tier1CompletedCount >= tier1Assets.length ||
      (typeof navigator !== "undefined" && navigator.onLine);
    const errState: OfflineDownloadProgress = {
      phase: "error",
      percent: Math.min(99, Number(((downloadedBytes / totalBytes) * 100).toFixed(1))),
      tier1Percent:
        tier1CompletedCount >= tier1Assets.length
          ? 100
          : Math.min(99, Math.round((tier1CachedBytes / tier1TotalBytes) * 100)),
      editorReady: isEditorReadyNow,
      downloadedBytes,
      totalBytes,
      reusedBytes,
      reusedFiles,
      deltaBytesTotal,
      deltaBytesDownloaded,
      isDeltaUpdate,
      completedFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: activeLabel,
      currentGroup: activeGroup,
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: false,
      storageQuotaExceeded: quota,
      errorMessage: msg,
    };
    emit(errState);
    return errState;
  }
}

/* ============================================================================
 * MODULE-LEVEL SINGLETON CONTROLLER
 * Keeps smart background download alive seamlessly when user switches from Portal -> Editor!
 * ============================================================================ */
let singletonProgress: OfflineDownloadProgress = createInitialOfflineProgress();
let singletonAbort: AbortController | null = null;
let singletonRunningPromise: Promise<OfflineDownloadProgress> | null = null;
let singletonBackgroundMode = false;
const progressListeners = new Set<(p: OfflineDownloadProgress) => void>();

function broadcastProgress(next: OfflineDownloadProgress) {
  singletonProgress = { ...next, backgroundMode: singletonBackgroundMode };
  for (const fn of progressListeners) {
    try {
      fn(singletonProgress);
    } catch {
      // ignore listener errors
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("inkwell:offline-sync-progress", { detail: singletonProgress })
      );
    } catch {
      // ignore
    }
  }
}

export function getLatestOfflineProgress(): OfflineDownloadProgress {
  return singletonProgress;
}

export function subscribeOfflineProgress(
  listener: (p: OfflineDownloadProgress) => void
): () => void {
  progressListeners.add(listener);
  listener(singletonProgress);
  return () => {
    progressListeners.delete(listener);
  };
}

export function setOfflineSyncBackgroundMode(isBg: boolean): void {
  singletonBackgroundMode = isBg;
  broadcastProgress(singletonProgress);
}

export function pauseSmartOfflineSync(): void {
  if (singletonAbort) {
    singletonAbort.abort();
    singletonAbort = null;
    singletonRunningPromise = null;
  }
}

// Gracefully abort in-flight background fetches during Safari/WebKit page unload or network drop
// so WebKit does not emit spurious "Context is stopped" Cache API rejections during navigation.
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    pauseSmartOfflineSync();
  });
  window.addEventListener("pagehide", () => {
    pauseSmartOfflineSync();
  });
  window.addEventListener("offline", () => {
    pauseSmartOfflineSync();
  });
}

export function startSmartOfflineSync(options?: {
  forceRedownload?: boolean;
  includeHeavyOnSaveData?: boolean;
  background?: boolean;
}): Promise<OfflineDownloadProgress> {
  if (typeof options?.background === "boolean") {
    singletonBackgroundMode = options.background;
  }
  if (singletonRunningPromise && !options?.forceRedownload) {
    return singletonRunningPromise;
  }
  if (singletonAbort) {
    singletonAbort.abort();
  }
  const ctrl = new AbortController();
  singletonAbort = ctrl;

  const caps = detectBrowserCapabilities();
  const p = downloadAndCacheOfflineBundle(
    (next) => broadcastProgress(next),
    {
      forceRedownload: options?.forceRedownload,
      includeHeavyOnSaveData: options?.includeHeavyOnSaveData,
      signal: ctrl.signal,
      getConcurrency: () => {
        if (caps.isConstrainedMemoryProfile) {
          return singletonBackgroundMode ? 1 : 2;
        }
        return singletonBackgroundMode ? 2 : 4;
      },
    }
  )
    .catch((err) => {
      // Absorb intentional pauses/aborts and Safari/WebKit page-unload "Context is stopped" errors
      // so background offline sync can NEVER produce an unhandled promise rejection.
      const msg = err instanceof Error ? err.message : String(err || "");
      const isBenignCancel =
        ctrl.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError") ||
        /context is stopped|abort|canceled|cancelled/i.test(msg);
      if (!isBenignCancel) {
        const fallback: OfflineDownloadProgress = {
          ...singletonProgress,
          phase: "error",
          errorMessage: msg || "Offline sync interrupted",
        };
        broadcastProgress(fallback);
        return fallback;
      }
      return singletonProgress;
    })
    .finally(() => {
      if (singletonAbort === ctrl) {
        singletonAbort = null;
        singletonRunningPromise = null;
      }
    });
  singletonRunningPromise = p;
  return p;
}

/**
 * Enable & download a single optional offline module on demand (e.g., "dictionary", "nlp", "neko", "ocr", "ai").
 */
export async function downloadOfflineModuleGroup(
  groupKey: OfflineGroupKey
): Promise<OfflineDownloadProgress> {
  const current = getEnabledOfflineModules();
  setEnabledOfflineModules([...current, groupKey]);
  pauseSmartOfflineSync();
  return await startSmartOfflineSync({
    includeHeavyOnSaveData: groupKey === "ocr" || groupKey === "ai",
    background: false,
  });
}

/**
 * Enable & download ALL offline modules (Core + Fonts + Dictionaries + NLP + Neko + OCR + Local AI).
 */
export async function downloadAllOfflineModules(): Promise<OfflineDownloadProgress> {
  setEnabledOfflineModules([...ALL_OFFLINE_MODULES]);
  pauseSmartOfflineSync();
  return await startSmartOfflineSync({
    includeHeavyOnSaveData: true,
    background: false,
  });
}

/**
 * Remove an optional offline module from browser Cache Storage to free disk space & RAM.
 * Core Editor ("core") and essential Fonts ("fonts") cannot be removed.
 */
export async function removeOfflineModuleGroup(
  groupKey: OfflineGroupKey
): Promise<{ removedFiles: number; freedBytes: number }> {
  if (REQUIRED_OFFLINE_MODULES.includes(groupKey)) {
    return { removedFiles: 0, freedBytes: 0 };
  }
  pauseSmartOfflineSync();
  const nextModules = getEnabledOfflineModules().filter((m) => m !== groupKey);
  setEnabledOfflineModules(nextModules);

  let removedFiles = 0;
  let freedBytes = 0;
  try {
    const manifest = await fetchOfflineManifest();
    const smartIndex = loadSmartAssetIndex();
    if (manifest && typeof caches !== "undefined") {
      const cache = await caches.open(SMART_CACHE_NAME);
      const targets = manifest.assets.filter((a) => a.group === groupKey);
      for (const asset of targets) {
        const deleted = await cache.delete(asset.url, { ignoreVary: true }).catch(() => false);
        if (deleted) {
          removedFiles += 1;
          freedBytes += asset.bytes;
        }
        delete smartIndex[asset.url];
      }
      saveSmartAssetIndex(smartIndex);
    }
  } catch {
    // ignore cache deletion failures
  }

  const nextGroups = { ...singletonProgress.groups };
  if (nextGroups[groupKey]) {
    nextGroups[groupKey] = {
      ...nextGroups[groupKey],
      downloadedBytes: 0,
      completedFiles: 0,
      percent: 0,
      status: "queued",
    };
  }
  broadcastProgress({
    ...singletonProgress,
    groups: nextGroups,
    downloadedBytes: Math.max(0, singletonProgress.downloadedBytes - freedBytes),
    completedFiles: Math.max(0, singletonProgress.completedFiles - removedFiles),
  });
  return { removedFiles, freedBytes };
}
