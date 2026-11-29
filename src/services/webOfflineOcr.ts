/* 100% Offline Browser OCR Engine (Tesseract.js v7 WASM + Bundled Myanmar mya & English eng Traineddata) */
import { withBase } from "./offlineWebPack";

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

function resolveAbs(path: string): string {
  return new URL(withBase(path), window.location.origin).href;
}

function loadLocalTesseractScript(): Promise<TesseractGlobal> {
  const existing = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
  if (existing?.createWorker) return Promise.resolve(existing);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TesseractGlobal>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = resolveAbs("offline-ocr/tesseract.min.js");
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
          "Offline OCR assets not cached yet. Refresh the Offline Cache once while online."
        )
      );
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export async function runWebOfflineOcr(
  imageInput: File | Blob | string,
  lang: string = "mya+eng",
  onProgress?: (status: string, progress: number) => void
): Promise<string> {
  const Tesseract = await loadLocalTesseractScript();
  const safeLang = lang === "eng" || lang === "mya" || lang === "mya+eng" ? lang : "mya+eng";
  onProgress?.("Loading offline Tesseract WASM core...", 5);

  const worker = await Tesseract.createWorker(safeLang, 1, {
    workerPath: resolveAbs("offline-ocr/worker.min.js"),
    corePath: resolveAbs("offline-ocr"),
    langPath: resolveAbs("offline-ocr/tessdata"),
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
