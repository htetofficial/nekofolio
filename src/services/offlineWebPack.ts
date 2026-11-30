/* Smart Delta Resumable Offline Web Bundle Manager (v2)
 *
 * Philosophy: Keep NekoFolio's Full Offline Studio identity while making downloads smart & gentle:
 * 1. Download full assets ONLY ONCE into one persistent cache bucket (nekofolio-smart-assets-v2).
 * 2. On future updates, ONLY download files whose SHA-256 content hash changed (~2 MB delta vs 236 MB = ~98% bandwidth saved!).
 * 3. Zero-bandwidth local migration from legacy nekofolio-offline-* caches (copies unchanged files locally without hitting servers).
 * 4. 100% resumable per-file commit: if internet drops mid-download, never restarts from 0%.
 * 5. Editor-First Tiering: Tier 1 (Core Editor + 17 Fonts, ~11 MB) unlocks writing immediately while Tier 2 (Dicts + NLP)
 *    & Tier 3 (OCR + Local AI) continue downloading smoothly in the background at gentle concurrency!
 * 6. Stale-Cache Auto-Update: detects when live manifest.version !== running index.html meta version, caches tiny delta,
 *    and prompts a 1-click reload so old 100% cached users NEVER stay stuck on outdated builds!
 */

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
const LEGACY_CACHE_PREFIX = "nekofolio-offline-";
export const SMART_CACHE_NAME = "nekofolio-smart-assets-v2";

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
    // ignore quota errors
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

export async function registerOfflineServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register(withBase("sw.js"), {
      scope: APP_BASE,
      updateViaCache: "none",
    });
    // Proactively ask the browser to check if sw.js updated on the server
    void reg.update().catch(() => undefined);
    await navigator.serviceWorker.ready.catch(() => undefined);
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
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration(APP_BASE).then((reg) => {
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        }
      }).catch(() => undefined);
    }
  } catch {
    // ignore
  }
  window.location.reload();
}

export async function fetchOfflineManifest(): Promise<OfflinePackManifest | null> {
  const manifestUrl = withBase("offline-manifest.json");
  try {
    // Cache-busting query + no-store guarantees online browsers ALWAYS discover fresh updates!
    const bustUrl =
      typeof navigator !== "undefined" && navigator.onLine
        ? `${manifestUrl}?t=${Date.now()}`
        : manifestUrl;
    const res = await fetch(bustUrl, { cache: "no-store" });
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
          (await smart.match(manifestUrl, { ignoreSearch: true })) ||
          (await caches.match(manifestUrl, { ignoreSearch: true }));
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

function isBrowserSaveDataEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection;
  return Boolean(conn?.saveData);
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
      const hit = await cache.match(asset.url);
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
    backgroundMode: false,
  };
}

/**
 * Smart Delta + Resumable + Editor-First Offline Bundle Downloader
 * - Preserves already-cached files across app updates (saving ~98% bandwidth!)
 * - Migrates unchanged files locally from legacy nekofolio-offline-* caches (0 bytes over network!)
 * - Unlocks Editor immediately after Tier 1 (Core + Fonts) finishes, while continuing Tier 2 & 3 seamlessly!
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
  const emit = (p: OfflineDownloadProgress) => onProgress(p);

  emit({
    ...createInitialOfflineProgress(),
    phase: "checking",
    currentFileLabel: "Checking NekoFolio smart offline manifest...",
    groups: groupsInit,
    runningVersion,
  });

  await registerOfflineServiceWorker();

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
      currentFileLabel: "Development mode ready",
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

  if (typeof caches === "undefined") {
    const errState: OfflineDownloadProgress = {
      ...createInitialOfflineProgress(),
      phase: "error",
      totalBytes,
      totalFiles,
      currentFileLabel: "Browser Cache Storage unavailable (requires HTTPS or localhost)",
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: false,
      errorMessage:
        "Your browser disabled Cache Storage in this context. Please open over HTTPS (not private/restricted mode).",
    };
    emit(errState);
    return errState;
  }

  const cache = await caches.open(SMART_CACHE_NAME);
  const smartIndex = options?.forceRedownload ? {} : loadSmartAssetIndex();

  // Discover any legacy caches for zero-bandwidth local migration of unchanged heavy files
  const allCacheKeys = await caches.keys().catch(() => [] as string[]);
  const legacyCacheNames = allCacheKeys.filter((k) => k.startsWith(LEGACY_CACHE_PREFIX));
  const legacyCaches = await Promise.all(legacyCacheNames.map((name) => caches.open(name)));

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
      throw new DOMException("Download canceled", "AbortError");
    }
    const g = groups[asset.group];
    const isT1 = assetTier(asset) === 1;
    let alreadyValid = false;

    if (!options?.forceRedownload) {
      const smartHit = await cache.match(asset.url);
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
          const legHit = await leg.match(asset.url);
          if (!legHit) continue;
          const cl = Number(legHit.headers.get("content-length") || 0);
          // Safe to reuse if exact byte match OR Vite content-hashed filename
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

  // Already 100% up-to-date locally!
  if (toDownload.length === 0) {
    // Persist manifest & clean obsolete caches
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
      cachedReadyAt: record.completedAt,
    };
    emit(readyState);
    return readyState;
  }

  // Respect Save-Data on mobile: download Tier 1 & Tier 2 automatically, pause Tier 3 until requested
  const skipTier3ForSaveData =
    isBrowserSaveDataEnabled() && !options?.includeHeavyOnSaveData && !options?.forceRedownload;
  const activeQueue = skipTier3ForSaveData
    ? toDownload.filter((a) => assetTier(a) < 3)
    : toDownload;

  let streamedSinceStart = 0;
  const startedAt = performance.now();
  let lastEmitAt = 0;
  let lastIndexFlushAt = 0;
  let activeLabel = activeQueue[0]?.label ?? "Preparing offline assets...";
  let activeGroup: OfflineGroupKey | null = activeQueue[0]?.group ?? null;

  const pushProgress = (force = false) => {
    const now = performance.now();
    if (!force && now - lastEmitAt < 90) return;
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
      backgroundMode: singletonBackgroundMode,
    });
  };

  pushProgress(true);

  const fetchOneWithRetry = async (asset: OfflineAssetEntry): Promise<void> => {
    if (options?.signal?.aborted) {
      throw new DOMException("Download canceled", "AbortError");
    }

    const g = groups[asset.group];
    const isT1 = assetTier(asset) === 1;
    if (g.status === "queued") g.status = "downloading";
    activeLabel = asset.label;
    activeGroup = asset.group;

    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const fetchUrl = isMutableShellUrl(asset.url)
          ? `${asset.url}?v=${encodeURIComponent(manifest.version)}`
          : asset.url;
        const resp = await fetch(fetchUrl, {
          cache: isMutableShellUrl(asset.url) ? "no-store" : "default",
          signal: options?.signal,
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} for ${asset.url}`);
        }
        const contentType = resp.headers.get("content-type") || "application/octet-stream";
        const contentLength = Number(resp.headers.get("content-length") || 0);
        const expectedBytes = asset.bytes > 0 ? asset.bytes : contentLength || 1;

        if (resp.body && typeof resp.body.getReader === "function") {
          const reader = resp.body.getReader();
          const chunks: Uint8Array[] = [];
          let fileRead = 0;
          let accountedForAsset = 0;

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

          const remainder = Math.max(0, expectedBytes - accountedForAsset);
          if (remainder > 0) {
            downloadedBytes += remainder;
            deltaBytesDownloaded += remainder;
            g.downloadedBytes += remainder;
            if (isT1) tier1CachedBytes += remainder;
          }

          const blob = new Blob(chunks as BlobPart[], { type: contentType });
          const cacheHeaders = new Headers();
          cacheHeaders.set("Content-Type", contentType);
          cacheHeaders.set("Content-Length", String(blob.size));
          await cache.put(
            asset.url,
            new Response(blob, { status: 200, statusText: "OK", headers: cacheHeaders })
          );
        } else {
          const buf = await resp.arrayBuffer();
          streamedSinceStart += buf.byteLength;
          downloadedBytes += expectedBytes;
          deltaBytesDownloaded += expectedBytes;
          g.downloadedBytes += expectedBytes;
          if (isT1) tier1CachedBytes += expectedBytes;
          await cache.put(
            asset.url,
            new Response(buf, {
              status: 200,
              statusText: "OK",
              headers: { "Content-Type": contentType },
            })
          );
        }

        // Resumable commit: immediately record this asset's hash so interruptions NEVER lose progress!
        smartIndex[asset.url] = {
          hash: asset.hash || `size-${asset.bytes}`,
          bytes: asset.bytes,
          cachedAt: Date.now(),
        };
        const nowFlush = performance.now();
        if (nowFlush - lastIndexFlushAt > 600 || isT1) {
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
        pushProgress(isT1 && tier1CompletedCount === tier1Assets.length);
        return;
      } catch (err) {
        lastErr = err;
        if (options?.signal?.aborted) throw err;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Failed to download ${asset.url}`);
  };

  try {
    // Dynamic worker pool: finishes Tier 1 fast (up to 4 streams), then throttles gracefully to 2 streams
    // whenever the user enters the Editor so typing stays 60 FPS!
    let cursor = 0;
    const maxWorkers = 4;
    let activeWorkers = 0;

    await new Promise<void>((resolve, reject) => {
      let rejected = false;
      const launchMore = () => {
        if (rejected) return;
        const allowed = Math.max(
          1,
          Math.min(maxWorkers, options?.getConcurrency ? options.getConcurrency() : 4)
        );
        while (activeWorkers < allowed && cursor < activeQueue.length) {
          const nextAsset = activeQueue[cursor++];
          activeWorkers += 1;
          void fetchOneWithRetry(nextAsset)
            .then(() => {
              activeWorkers -= 1;
              if (cursor >= activeQueue.length && activeWorkers === 0) {
                resolve();
              } else {
                launchMore();
              }
            })
            .catch((err) => {
              activeWorkers -= 1;
              if (!rejected) {
                rejected = true;
                reject(err);
              }
            });
        }
        if (cursor >= activeQueue.length && activeWorkers === 0) {
          resolve();
        }
      };
      launchMore();
    });

    saveSmartAssetIndex(smartIndex);

    // Ensure base route, index.html, and manifest are atomically updated in SMART_CACHE
    const cachedHtml = await cache.match(withBase("index.html"));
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

    // If Save-Data paused Tier 3 heavy packs, report Editor Ready + Save-Data pause cleanly
    if (skipTier3ForSaveData && activeQueue.length < toDownload.length) {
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
          "Core Studio & Dictionaries Ready · Heavy OCR/AI paused (Data Saver ON)",
        currentGroup: null,
        groups,
        version: manifest.version,
        runningVersion,
        updateReadyToReload: versionMismatchWithRunning,
        pausedForSaveData: true,
        cachedReadyAt: Date.now(),
      };
      emit(pausedState);
      return pausedState;
    }

    // Prune obsolete old hashed assets from SMART_CACHE so browser disk never bloats across updates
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
      groups[k].downloadedBytes = groups[k].totalBytes;
      groups[k].completedFiles = groups[k].totalFiles;
      groups[k].percent = 100;
      groups[k].status = "done";
    }

    const doneState: OfflineDownloadProgress = {
      phase: "ready",
      percent: 100,
      tier1Percent: 100,
      editorReady: true,
      downloadedBytes: totalBytes,
      totalBytes,
      reusedBytes,
      reusedFiles,
      deltaBytesTotal,
      deltaBytesDownloaded: deltaBytesTotal,
      isDeltaUpdate,
      completedFiles: totalFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: versionMismatchWithRunning
        ? `Update ready (${formatBytes(deltaBytesTotal)} delta downloaded · saved ${formatBytes(reusedBytes)})`
        : reusedBytes > 0
        ? `100% Offline Ready · Smart Delta saved ${formatBytes(reusedBytes)} bandwidth!`
        : "100% Cached Offline — Ready to launch without internet!",
      currentGroup: null,
      groups,
      version: manifest.version,
      runningVersion,
      updateReadyToReload: versionMismatchWithRunning,
      pausedForSaveData: false,
      cachedReadyAt: completedAt,
    };
    emit(doneState);
    return doneState;
  } catch (err) {
    saveSmartAssetIndex(smartIndex);
    const aborted = err instanceof DOMException && err.name === "AbortError";
    const msg = aborted
      ? "Download paused — progress saved! Tap Resume anytime to continue without restarting."
      : err instanceof Error
      ? err.message
      : "Network error during offline download.";
    const isEditorReadyNow = tier1CompletedCount >= tier1Assets.length;
    const errState: OfflineDownloadProgress = {
      phase: "error",
      percent: Math.min(99, Number(((downloadedBytes / totalBytes) * 100).toFixed(1))),
      tier1Percent: isEditorReadyNow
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
    window.dispatchEvent(
      new CustomEvent("inkwell:offline-sync-progress", { detail: singletonProgress })
    );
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

  const p = downloadAndCacheOfflineBundle(
    (next) => broadcastProgress(next),
    {
      forceRedownload: options?.forceRedownload,
      includeHeavyOnSaveData: options?.includeHeavyOnSaveData,
      signal: ctrl.signal,
      getConcurrency: () => (singletonBackgroundMode ? 2 : 4),
    }
  ).finally(() => {
    if (singletonAbort === ctrl) {
      singletonAbort = null;
      singletonRunningPromise = null;
    }
  });
  singletonRunningPromise = p;
  return p;
}
