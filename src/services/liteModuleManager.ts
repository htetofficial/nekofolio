/**
 * Neko Desktop Lite — Cross-Platform On-Demand Module Manager
 * Works universally on macOS, Windows, Android Tablets, iPadOS & Web!
 *
 * Stores downloaded AI, Dictionary & OCR binary blobs persistently inside IndexedDB
 * (`studioDb.liteModuleBlobs`) so on-demand packs work 100% offline even on custom
 * Tauri schemes (`tauri://localhost` / `http://tauri.localhost`) where Cache API
 * is restricted.
 *
 * Fetches from Myanmar No-VPN primary CDN (Vercel) with automatic failover to
 * Cloudflare Pages mirror.
 */
import { studioDb } from "../persistence/incrementalStore";

export type LiteModuleId = "dict-my-en" | "dict-asia" | "ocr" | "ai";

export interface LiteModuleFileSpec {
  path: string;
  mime: string;
  approxBytes: number;
}

export interface LiteModuleDef {
  id: LiteModuleId;
  icon: string;
  titleEn: string;
  titleMy: string;
  descEn: string;
  descMy: string;
  approxMb: number;
  files: LiteModuleFileSpec[];
}

const CDN_BASES = [
  "https://inkwell-studio-ten.vercel.app/",
  "https://nekofolio.pages.dev/",
];

export const LITE_MODULES: LiteModuleDef[] = [
  {
    id: "dict-my-en",
    icon: "📚",
    titleEn: "Myanmar ↔ English & WordNet Dictionaries",
    titleMy: "မြန်မာ ↔ အင်္ဂလိပ် + WordNet အဘိဓာန် (၃၂၃,၈၉၁ လုံး)",
    descEn: "Ornagai EN↔MY (111,232 entries) + Open English WordNet Definitions & Synonyms (212,659 entries)",
    descMy: "Ornagai အင်္ဂလိပ်-မြန်မာ အဘိဓာန်နှင့် WordNet အဓိပ္ပာယ်/ကြောင်းတူသံကွဲ စကားလုံးများ",
    approxMb: 15,
    files: [
      { path: "offline-data/ornagai-en-my.tsv.gz", mime: "application/gzip", approxBytes: 8_200_000 },
      { path: "offline-data/oewn-en.tsv.gz", mime: "application/gzip", approxBytes: 7_550_000 },
    ],
  },
  {
    id: "dict-asia",
    icon: "🌏",
    titleEn: "Asian Dictionaries Pack (Thai · Chinese · Japanese)",
    titleMy: "ထိုင်း · တရုတ် · ဂျပန် အဘိဓာန် ၃ မျိုး (၆၃၃,၈၁၉ လုံး)",
    descEn: "Volubilis TH↔EN, CC-CEDICT ZH↔EN & EDICT2/JMdict JA↔EN offline dictionaries",
    descMy: "ထိုင်း (Volubilis), တရုတ် (CC-CEDICT) နှင့် ဂျပန် (EDICT2) Offline အဘိဓာန်များ",
    approxMb: 23,
    files: [
      { path: "offline-data/volubilis-th-en.tsv.gz", mime: "application/gzip", approxBytes: 10_500_000 },
      { path: "offline-data/cedict-zh-en.tsv.gz", mime: "application/gzip", approxBytes: 5_900_000 },
      { path: "offline-data/edict2-ja-en.tsv.gz", mime: "application/gzip", approxBytes: 7_200_000 },
    ],
  },
  {
    id: "ocr",
    icon: "🔍",
    titleEn: "Offline Myanmar + English OCR Engine",
    titleMy: "ဓာတ်ပုံမှ စာဖတ် Offline OCR (မြန်မာ + အင်္ဂလိပ်)",
    descEn: "Tesseract v7 WASM engine + Myanmar (mya) and English (eng) traineddata models",
    descMy: "ဓာတ်ပုံနှင့် စကင်န်စာရွက်များမှ မြန်မာ/အင်္ဂလိပ်စာ ဖတ်ယူနိုင်သော Tesseract OCR",
    approxMb: 22,
    files: [
      { path: "offline-ocr/tesseract.min.js", mime: "application/javascript", approxBytes: 63_000 },
      { path: "offline-ocr/worker.min.js", mime: "application/javascript", approxBytes: 112_000 },
      { path: "offline-ocr/tesseract-core-lstm.wasm", mime: "application/wasm", approxBytes: 2_850_000 },
      { path: "offline-ocr/tesseract-core-lstm.wasm.js", mime: "application/javascript", approxBytes: 3_880_000 },
      { path: "offline-ocr/tesseract-core-simd-lstm.wasm", mime: "application/wasm", approxBytes: 2_850_000 },
      { path: "offline-ocr/tesseract-core-simd-lstm.wasm.js", mime: "application/javascript", approxBytes: 3_880_000 },
      { path: "offline-ocr/tessdata/mya.traineddata", mime: "application/octet-stream", approxBytes: 4_600_000 },
      { path: "offline-ocr/tessdata/eng.traineddata", mime: "application/octet-stream", approxBytes: 4_100_000 },
    ],
  },
  {
    id: "ai",
    icon: "🧠",
    titleEn: "On-Device Local Neural AI (SmolLM2-135M)",
    titleMy: "အင်တာနက်မလို Local Neural AI (SmolLM2-135M GGUF)",
    descEn: "100% private on-device SmolLM2-135M-Instruct Q4_K_M GGUF + llama.cpp WASM runtime",
    descMy: "API Key/အင်တာနက် မလိုဘဲ စက်ထဲတင် Run နိုင်သော Local AI မော်ဒယ် (SmolLM2-135M)",
    approxMb: 128,
    files: [
      { path: "offline-ai/wllama.mjs", mime: "application/javascript", approxBytes: 120_000 },
      { path: "offline-ai/wllama.wasm", mime: "application/wasm", approxBytes: 10_500_000 },
      { path: "offline-ai/wllama-compat.wasm", mime: "application/wasm", approxBytes: 17_800_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.manifest.json", mime: "application/json", approxBytes: 1_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.part-01.bin", mime: "application/octet-stream", approxBytes: 17_800_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.part-02.bin", mime: "application/octet-stream", approxBytes: 17_800_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.part-03.bin", mime: "application/octet-stream", approxBytes: 17_800_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.part-04.bin", mime: "application/octet-stream", approxBytes: 17_800_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.part-05.bin", mime: "application/octet-stream", approxBytes: 17_800_000 },
      { path: "offline-ai/models/smollm2-135m-q4km.part-06.bin", mime: "application/octet-stream", approxBytes: 16_800_000 },
    ],
  },
];

export interface LiteModuleStatus {
  id: LiteModuleId;
  installed: boolean;
  installedFiles: number;
  totalFiles: number;
  storedBytes: number;
}

export interface LiteDownloadProgress {
  moduleId: LiteModuleId;
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  currentFile: string;
}

const objectUrlCache = new Map<string, string>();

export function getLiteModuleDef(id: LiteModuleId): LiteModuleDef | undefined {
  return LITE_MODULES.find((m) => m.id === id);
}

export async function getLiteModuleBlob(relPath: string): Promise<Blob | null> {
  const clean = relPath.replace(/^\/+/, "");
  try {
    const rec = await studioDb.liteModuleBlobs.get(clean);
    return rec?.blob || null;
  } catch {
    return null;
  }
}

export async function getLiteModuleBlobUrl(
  relPath: string,
  mimeOverride?: string
): Promise<string | null> {
  const clean = relPath.replace(/^\/+/, "");
  const cached = objectUrlCache.get(clean);
  if (cached) return cached;
  const blob = await getLiteModuleBlob(clean);
  if (!blob) return null;
  const typed = mimeOverride && blob.type !== mimeOverride
    ? new Blob([blob], { type: mimeOverride })
    : blob;
  const url = URL.createObjectURL(typed);
  objectUrlCache.set(clean, url);
  return url;
}

export async function getAllLiteModuleStatuses(): Promise<Record<LiteModuleId, LiteModuleStatus>> {
  const result = {} as Record<LiteModuleId, LiteModuleStatus>;
  let allMeta: Array<{ id: string; moduleId: string; bytes: number }> = [];
  try {
    const rows = await studioDb.liteModuleBlobs.toArray();
    allMeta = rows.map((r) => ({ id: r.id, moduleId: r.moduleId, bytes: r.bytes || 0 }));
  } catch {
    allMeta = [];
  }
  const byPath = new Map(allMeta.map((r) => [r.id, r]));

  for (const mod of LITE_MODULES) {
    let installedFiles = 0;
    let storedBytes = 0;
    for (const f of mod.files) {
      const hit = byPath.get(f.path);
      if (hit) {
        installedFiles += 1;
        storedBytes += hit.bytes;
      }
    }
    result[mod.id] = {
      id: mod.id,
      installed: installedFiles === mod.files.length && mod.files.length > 0,
      installedFiles,
      totalFiles: mod.files.length,
      storedBytes,
    };
  }
  return result;
}

async function fetchFromMirrors(
  relPath: string,
  signal?: AbortSignal,
  onChunk?: (addedBytes: number) => void
): Promise<Blob> {
  let lastErr: unknown = null;
  for (const base of CDN_BASES) {
    const url = `${base}${relPath.replace(/^\/+/, "")}`;
    try {
      const res = await fetch(url, { signal, mode: "cors", cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
      if (res.body && typeof res.body.getReader === "function") {
        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
            onChunk?.(value.byteLength);
          }
        }
        return new Blob(chunks);
      }
      const buf = await res.arrayBuffer();
      onChunk?.(buf.byteLength);
      return new Blob([buf]);
    } catch (err) {
      if (signal?.aborted) throw err;
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`Failed to download ${relPath}`);
}

export async function downloadLiteModule(
  moduleId: LiteModuleId,
  onProgress?: (p: LiteDownloadProgress) => void,
  signal?: AbortSignal
): Promise<LiteModuleStatus> {
  const def = getLiteModuleDef(moduleId);
  if (!def) throw new Error(`Unknown module: ${moduleId}`);

  const totalBytes = def.files.reduce((s, f) => s + f.approxBytes, 0);
  let downloadedBytes = 0;

  for (const fileSpec of def.files) {
    if (signal?.aborted) throw new DOMException("Canceled", "AbortError");
    const existing = await studioDb.liteModuleBlobs.get(fileSpec.path).catch(() => undefined);
    if (existing?.blob && existing.bytes > 0) {
      downloadedBytes += existing.bytes;
      onProgress?.({
        moduleId,
        percent: Math.min(99, Math.round((downloadedBytes / Math.max(1, totalBytes)) * 100)),
        downloadedBytes,
        totalBytes,
        currentFile: fileSpec.path.split("/").pop() || fileSpec.path,
      });
      continue;
    }

    let fileLoaded = 0;
    const rawBlob = await fetchFromMirrors(fileSpec.path, signal, (delta) => {
      fileLoaded += delta;
      const cur = downloadedBytes + fileLoaded;
      onProgress?.({
        moduleId,
        percent: Math.min(99, Math.round((cur / Math.max(1, totalBytes)) * 100)),
        downloadedBytes: cur,
        totalBytes: Math.max(totalBytes, cur),
        currentFile: fileSpec.path.split("/").pop() || fileSpec.path,
      });
    });

    const typedBlob = new Blob([rawBlob], { type: fileSpec.mime });
    downloadedBytes += typedBlob.size;

    // Revoke any old cached object URL for this path
    const oldUrl = objectUrlCache.get(fileSpec.path);
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      objectUrlCache.delete(fileSpec.path);
    }

    await studioDb.liteModuleBlobs.put({
      id: fileSpec.path,
      moduleId,
      mimeType: fileSpec.mime,
      bytes: typedBlob.size,
      blob: typedBlob,
      updatedAt: Date.now(),
    });
  }

  onProgress?.({
    moduleId,
    percent: 100,
    downloadedBytes: totalBytes,
    totalBytes,
    currentFile: "Complete",
  });

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("inkwell:lite-modules-changed", { detail: { moduleId } }));
  }

  const all = await getAllLiteModuleStatuses();
  return all[moduleId];
}

export async function removeLiteModule(moduleId: LiteModuleId): Promise<number> {
  const def = getLiteModuleDef(moduleId);
  if (!def) return 0;
  let freed = 0;
  for (const f of def.files) {
    const rec = await studioDb.liteModuleBlobs.get(f.path).catch(() => undefined);
    if (rec) freed += rec.bytes || 0;
    await studioDb.liteModuleBlobs.delete(f.path).catch(() => undefined);
    const oldUrl = objectUrlCache.get(f.path);
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      objectUrlCache.delete(f.path);
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("inkwell:lite-modules-changed", { detail: { moduleId } }));
  }
  return freed;
}
