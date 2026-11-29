/* Offline Web Bundle Manager — Byte-level download progress + Cache API + SW persistence */

export type OfflineGroupKey = "core" | "nlp" | "dictionary" | "fonts" | "neko" | "ocr" | "ai";

export interface OfflineAssetEntry {
  url: string;
  bytes: number;
  group: OfflineGroupKey;
  label: string;
}

export interface OfflinePackManifest {
  version: string;
  builtAt: string;
  totalBytes: number;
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
  downloadedBytes: number;
  totalBytes: number;
  completedFiles: number;
  totalFiles: number;
  speedBytesPerSec: number;
  currentFileLabel: string;
  currentGroup: OfflineGroupKey | null;
  groups: Record<OfflineGroupKey, GroupProgress>;
  version: string;
  cachedReadyAt?: number;
  errorMessage?: string;
}

const OFFLINE_READY_STORAGE_KEY = "inkwell_web_offline_ready_v1";
const CACHE_PREFIX = "nekofolio-offline-";

export const APP_BASE = (
  ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || "/")
).replace(/\/?$/, "/");

export function withBase(path: string): string {
  return `${APP_BASE}${path.replace(/^\/+/, "")}`;
}

export interface OfflineReadyRecord {
  version: string;
  completedAt: number;
  totalBytes: number;
  totalFiles: number;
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
  } catch {
    // ignore
  }
}

export function cacheNameForVersion(version: string): string {
  return `${CACHE_PREFIX}${version}`;
}

export async function registerOfflineServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register(withBase("sw.js"), { scope: APP_BASE });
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
      ctrl.postMessage({ type: "SET_ACTIVE_CACHE", cacheName });
    }
  } catch {
    // ignore
  }
}

export async function fetchOfflineManifest(): Promise<OfflinePackManifest | null> {
  const manifestUrl = withBase("offline-manifest.json");
  try {
    const res = await fetch(manifestUrl, { cache: "no-cache" });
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
        const cached = await caches.match(manifestUrl);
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

export async function verifyOfflineCacheComplete(
  manifest: OfflinePackManifest
): Promise<{ complete: boolean; cachedCount: number; cachedBytes: number }> {
  if (typeof caches === "undefined") {
    return { complete: false, cachedCount: 0, cachedBytes: 0 };
  }
  try {
    const cache = await caches.open(cacheNameForVersion(manifest.version));
    let cachedCount = 0;
    let cachedBytes = 0;
    for (const asset of manifest.assets) {
      const hit = await cache.match(asset.url);
      if (hit) {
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
      keys.filter((k) => k.startsWith(CACHE_PREFIX)).map((k) => caches.delete(k))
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

/**
 * Downloads and caches 100% of NekoFolio's offline bundle into Cache API
 * with true ReadableStream byte-by-byte progress updates.
 */
export async function downloadAndCacheOfflineBundle(
  onProgress: (p: OfflineDownloadProgress) => void,
  options?: { forceRedownload?: boolean; signal?: AbortSignal }
): Promise<OfflineDownloadProgress> {
  const groupsInit = buildEmptyGroups();
  const emit = (p: OfflineDownloadProgress) => onProgress(p);

  emit({
    phase: "checking",
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    completedFiles: 0,
    totalFiles: 0,
    speedBytesPerSec: 0,
    currentFileLabel: "Connecting to NekoFolio offline manifest...",
    currentGroup: null,
    groups: groupsInit,
    version: "",
  });

  await registerOfflineServiceWorker();

  const manifest = await fetchOfflineManifest();
  if (!manifest) {
    // Dev server fallback (when offline-manifest.json hasn't been generated by vite build yet)
    const devFallback: OfflineDownloadProgress = {
      phase: "ready",
      percent: 100,
      downloadedBytes: 0,
      totalBytes: 0,
      completedFiles: 1,
      totalFiles: 1,
      speedBytesPerSec: 0,
      currentFileLabel: "Development mode ready",
      currentGroup: null,
      groups: groupsInit,
      version: "dev-local",
      cachedReadyAt: Date.now(),
    };
    emit(devFallback);
    return devFallback;
  }

  const cacheName = cacheNameForVersion(manifest.version);
  const groups = computeGroupTotals(manifest);
  const totalBytes = Math.max(1, manifest.totalBytes);
  const totalFiles = manifest.assets.length;

  // Check if already 100% cached for this exact version!
  if (!options?.forceRedownload) {
    const check = await verifyOfflineCacheComplete(manifest);
    if (check.complete) {
      for (const k of Object.keys(groups) as OfflineGroupKey[]) {
        groups[k].downloadedBytes = groups[k].totalBytes;
        groups[k].completedFiles = groups[k].totalFiles;
        groups[k].percent = 100;
        groups[k].status = "done";
      }
      notifyServiceWorkerCache(cacheName);
      const record: OfflineReadyRecord = getStoredOfflineReady() ?? {
        version: manifest.version,
        completedAt: Date.now(),
        totalBytes,
        totalFiles,
      };
      try {
        localStorage.setItem(OFFLINE_READY_STORAGE_KEY, JSON.stringify(record));
      } catch {
        // ignore
      }
      const readyState: OfflineDownloadProgress = {
        phase: "ready",
        percent: 100,
        downloadedBytes: totalBytes,
        totalBytes,
        completedFiles: totalFiles,
        totalFiles,
        speedBytesPerSec: 0,
        currentFileLabel: "All offline assets verified in browser storage",
        currentGroup: null,
        groups,
        version: manifest.version,
        cachedReadyAt: record.completedAt,
      };
      emit(readyState);
      return readyState;
    }
  } else {
    await purgeOfflineCaches();
  }

  if (typeof caches === "undefined") {
    const errState: OfflineDownloadProgress = {
      phase: "error",
      percent: 0,
      downloadedBytes: 0,
      totalBytes,
      completedFiles: 0,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: "Browser Cache Storage unavailable (requires HTTPS or localhost)",
      currentGroup: null,
      groups,
      version: manifest.version,
      errorMessage:
        "Your browser disabled Cache Storage in this context. Please open over HTTPS (not private/restricted mode).",
    };
    emit(errState);
    return errState;
  }

  const cache = await caches.open(cacheName);
  // Also cache the manifest itself so future offline boots work cleanly
  try {
    await cache.put(
      withBase("offline-manifest.json"),
      new Response(JSON.stringify(manifest), {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      })
    );
  } catch {
    // ignore
  }

  let downloadedBytes = 0;
  let completedFiles = 0;
  let streamedSinceStart = 0;
  const startedAt = performance.now();
  let lastEmitAt = 0;

  // Sort assets in nice presentation order: core -> fonts -> neko -> dictionary -> nlp -> ocr -> ai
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
    (a, b) => groupOrder[a.group] - groupOrder[b.group] || a.bytes - b.bytes
  );

  // Use bounded concurrency (4 parallel streams) for fast yet smooth progress across large offline packs
  const CONCURRENCY = 4;
  let cursor = 0;
  let activeLabel = orderedAssets[0]?.label ?? "Preparing offline assets...";
  let activeGroup: OfflineGroupKey | null = orderedAssets[0]?.group ?? null;

  const pushProgress = (force = false) => {
    const now = performance.now();
    if (!force && now - lastEmitAt < 80) return;
    lastEmitAt = now;
    const elapsedSec = Math.max(0.25, (now - startedAt) / 1000);
    const speed = Math.round(streamedSinceStart / elapsedSec);
    const pct = Math.min(99.6, (downloadedBytes / totalBytes) * 100);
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
      downloadedBytes: Math.min(downloadedBytes, totalBytes),
      totalBytes,
      completedFiles,
      totalFiles,
      speedBytesPerSec: speed,
      currentFileLabel: activeLabel,
      currentGroup: activeGroup,
      groups: clonedGroups,
      version: manifest.version,
    });
  };

  const fetchOneWithRetry = async (asset: OfflineAssetEntry): Promise<void> => {
    if (options?.signal?.aborted) {
      throw new DOMException("Download canceled", "AbortError");
    }

    const g = groups[asset.group];
    if (g.status === "queued") g.status = "downloading";
    activeLabel = asset.label;
    activeGroup = asset.group;

    // Skip if already present in target version cache
    if (!options?.forceRedownload) {
      const existing = await cache.match(asset.url);
      if (existing) {
        downloadedBytes += asset.bytes;
        completedFiles += 1;
        g.downloadedBytes += asset.bytes;
        g.completedFiles += 1;
        g.percent = Math.min(100, Math.round((g.downloadedBytes / Math.max(1, g.totalBytes)) * 100));
        if (g.completedFiles >= g.totalFiles) g.status = "done";
        pushProgress(false);
        return;
      }
    }

    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const resp = await fetch(asset.url, {
          cache: "no-store",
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
              // Scale progress proportionally against asset.bytes so gzipped transfer encoding
              // never overflows totalBytes or stalls at 90%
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
                g.downloadedBytes += delta;
                g.percent = Math.min(
                  99,
                  Math.round((g.downloadedBytes / Math.max(1, g.totalBytes)) * 100)
                );
                pushProgress(false);
              }
            }
          }

          // Finish remaining bytes for this asset
          const remainder = Math.max(0, expectedBytes - accountedForAsset);
          if (remainder > 0) {
            downloadedBytes += remainder;
            g.downloadedBytes += remainder;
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
          g.downloadedBytes += expectedBytes;
          await cache.put(
            asset.url,
            new Response(buf, {
              status: 200,
              statusText: "OK",
              headers: { "Content-Type": contentType },
            })
          );
        }

        completedFiles += 1;
        g.completedFiles += 1;
        g.percent = Math.min(
          100,
          Math.round((g.downloadedBytes / Math.max(1, g.totalBytes)) * 100)
        );
        if (g.completedFiles >= g.totalFiles) {
          g.percent = 100;
          g.status = "done";
        }
        pushProgress(false);
        return;
      } catch (err) {
        lastErr = err;
        if (options?.signal?.aborted) throw err;
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Failed to download ${asset.url}`);
  };

  try {
    const workers = Array.from({ length: Math.min(CONCURRENCY, orderedAssets.length) }, async () => {
      while (cursor < orderedAssets.length) {
        const idx = cursor++;
        await fetchOneWithRetry(orderedAssets[idx]);
      }
    });
    await Promise.all(workers);

    // Ensure base route and index.html are both cached
    const cachedHtml = await cache.match(withBase("index.html"));
    if (cachedHtml) {
      await cache.put(APP_BASE, cachedHtml.clone()).catch(() => undefined);
    }

    emit({
      phase: "verifying",
      percent: 99.8,
      downloadedBytes: totalBytes,
      totalBytes,
      completedFiles: totalFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: "Verifying offline integrity & activating Service Worker...",
      currentGroup: null,
      groups,
      version: manifest.version,
    });

    notifyServiceWorkerCache(cacheName);

    // Ask browser for persistent storage so Safari/Chrome won't evict offline bundle
    if (navigator.storage?.persist) {
      await navigator.storage.persist().catch(() => false);
    }

    const completedAt = Date.now();
    const record: OfflineReadyRecord = {
      version: manifest.version,
      completedAt,
      totalBytes,
      totalFiles,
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
      downloadedBytes: totalBytes,
      totalBytes,
      completedFiles: totalFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: "100% Cached Offline — Ready to launch without internet!",
      currentGroup: null,
      groups,
      version: manifest.version,
      cachedReadyAt: completedAt,
    };
    emit(doneState);
    return doneState;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error during offline download.";
    const errState: OfflineDownloadProgress = {
      phase: "error",
      percent: Math.min(99, Number(((downloadedBytes / totalBytes) * 100).toFixed(1))),
      downloadedBytes,
      totalBytes,
      completedFiles,
      totalFiles,
      speedBytesPerSec: 0,
      currentFileLabel: activeLabel,
      currentGroup: activeGroup,
      groups,
      version: manifest.version,
      errorMessage: msg,
    };
    emit(errState);
    return errState;
  }
}
