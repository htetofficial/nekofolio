/* 100% Offline Browser & Neko Desktop Lite OCR Engine (Tesseract.js v7 WASM + Myanmar mya & English eng Traineddata) */
import { withBase } from "./offlineWebPack";
import { isLiteEdition } from "./runtime";
import { getLiteModuleBlob, getLiteModuleBlobUrl } from "./liteModuleManager";

interface TesseractWorkerLike {
  recognize: (image: File | Blob | string) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<void>;
}

interface TesseractGlobal {
  createWorker: (
    langs: string,
    oem?: number,
    options?: Record<string, unknown>
  ) => Promise<TesseractWorkerLike>;
}

let scriptPromise: Promise<TesseractGlobal> | null = null;
let liteWorkerShimUrl: string | null = null;

function resolveAbs(path: string): string {
  return new URL(withBase(path), window.location.origin).href;
}

async function loadLocalTesseractScript(): Promise<TesseractGlobal> {
  const existing = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
  if (existing?.createWorker) return existing;
  if (scriptPromise) return scriptPromise;

  let scriptUrl = resolveAbs("offline-ocr/tesseract.min.js");
  if (isLiteEdition()) {
    const liteUrl = await getLiteModuleBlobUrl("offline-ocr/tesseract.min.js", "application/javascript");
    if (!liteUrl) {
      throw new Error(
        "Offline OCR module is not downloaded yet. Open 🧩 Lite Modules (or Settings → Offline) to download the 22 MB Myanmar + English OCR pack."
      );
    }
    scriptUrl = liteUrl;
  }

  scriptPromise = new Promise<TesseractGlobal>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => {
      const api = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
      if (api?.createWorker) resolve(api);
      else {
        scriptPromise = null;
        reject(new Error("Offline OCR engine script loaded without Tesseract global."));
      }
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(
        new Error(
          isLiteEdition()
            ? "Offline OCR module is not downloaded yet. Open 🧩 Lite Modules to download."
            : "Offline OCR assets not cached yet. Refresh the Offline Cache once while online."
        )
      );
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/**
 * In Neko Desktop Lite, creates a local offline Worker shim that intercepts Tesseract's
 * fetch() & importScripts() calls for WASM cores and mya/eng traineddata and serves them
 * directly from IndexedDB Blob URLs — 100% offline across macOS, Windows, Android & iPad!
 */
async function buildLiteOcrWorkerShim(): Promise<string> {
  if (liteWorkerShimUrl) return liteWorkerShimUrl;

  const workerBlob = await getLiteModuleBlob("offline-ocr/worker.min.js");
  if (!workerBlob) {
    throw new Error(
      "Offline OCR module is incomplete. Please re-download OCR in 🧩 Lite Modules."
    );
  }

  const assetFiles = [
    ["tesseract-core-lstm.wasm", "offline-ocr/tesseract-core-lstm.wasm", "application/wasm"],
    ["tesseract-core-lstm.wasm.js", "offline-ocr/tesseract-core-lstm.wasm.js", "application/javascript"],
    ["tesseract-core-simd-lstm.wasm", "offline-ocr/tesseract-core-simd-lstm.wasm", "application/wasm"],
    ["tesseract-core-simd-lstm.wasm.js", "offline-ocr/tesseract-core-simd-lstm.wasm.js", "application/javascript"],
    ["mya.traineddata", "offline-ocr/tessdata/mya.traineddata", "application/octet-stream"],
    ["eng.traineddata", "offline-ocr/tessdata/eng.traineddata", "application/octet-stream"],
  ] as const;

  const urlMap: Record<string, string> = {};
  for (const [name, rel, mime] of assetFiles) {
    const u = await getLiteModuleBlobUrl(rel, mime);
    if (u) urlMap[name] = u;
  }

  const workerText = await workerBlob.text();
  const shimHeader = `
    (function(){
      var __NEKO_MAP = ${JSON.stringify(urlMap)};
      function __resolveNekoUrl(u) {
        if (typeof u !== "string") return u;
        var clean = u.split("?")[0].split("#")[0];
        var base = clean.substring(clean.lastIndexOf("/") + 1);
        if (__NEKO_MAP[base]) return __NEKO_MAP[base];
        return u;
      }
      var __origFetch = self.fetch;
      if (typeof __origFetch === "function") {
        self.fetch = function(input, init) {
          var target = typeof input === "string" ? __resolveNekoUrl(input) : input;
          return __origFetch.call(self, target, init);
        };
      }
      var __origImport = self.importScripts;
      if (typeof __origImport === "function") {
        self.importScripts = function() {
          var mapped = [];
          for (var i = 0; i < arguments.length; i++) {
            mapped.push(__resolveNekoUrl(arguments[i]));
          }
          return __origImport.apply(self, mapped);
        };
      }
    })();
  `;

  const combined = new Blob([shimHeader, "\n", workerText], {
    type: "application/javascript",
  });
  liteWorkerShimUrl = URL.createObjectURL(combined);
  return liteWorkerShimUrl;
}

export async function runWebOfflineOcr(
  imageInput: File | Blob | string,
  lang: string = "mya+eng",
  onProgress?: (status: string, progress: number) => void
): Promise<string> {
  const Tesseract = await loadLocalTesseractScript();
  const safeLang = lang === "eng" || lang === "mya" || lang === "mya+eng" ? lang : "mya+eng";
  onProgress?.("Loading offline Tesseract WASM core...", 5);

  const workerPath = isLiteEdition()
    ? await buildLiteOcrWorkerShim()
    : resolveAbs("offline-ocr/worker.min.js");

  const corePath = isLiteEdition()
    ? "https://nekofolio-lite.local/offline-ocr"
    : resolveAbs("offline-ocr");

  const langPath = isLiteEdition()
    ? "https://nekofolio-lite.local/offline-ocr/tessdata"
    : resolveAbs("offline-ocr/tessdata");

  const worker = await Tesseract.createWorker(safeLang, 1, {
    workerPath,
    corePath,
    langPath,
    gzip: false,
    workerBlobURL: false,
    cacheMethod: "none",
    logger: (m: { status?: string; progress?: number }) => {
      if (m && typeof m.progress === "number") {
        onProgress?.(m.status || "Scanning...", Math.round(m.progress * 100));
      }
    },
  });

  try {
    const result = await worker.recognize(imageInput);
    return (result?.data?.text || "").trim();
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}
