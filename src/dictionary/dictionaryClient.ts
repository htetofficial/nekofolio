/* Off-Main-Thread Dictionary Worker RPC Client
 * Keeps UI thread at 60 FPS while searching 957,710 multilingual dictionary entries.
 * Gracefully falls back to inline webDictionary.ts if Web Workers are unavailable.
 */
import type { DictEntryResult, DictPackInfo } from "../types/studio";
import { APP_BASE } from "../services/offlineWebPack";
import type { WorkerDictPackId } from "../workers/dictionary.worker";

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let workerFailed = false;
let reqSeq = 1;
const pending = new Map<number, PendingCall>();

let lastWarmLookupMs = 0;

export function getLastDictionaryLookupMs(): number {
  return lastWarmLookupMs;
}

function getDictWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(new URL("../workers/dictionary.worker.ts", import.meta.url), {
      type: "module",
    });
    w.onmessage = (e: MessageEvent<{ id: number; ok: boolean; data?: unknown; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.data);
      else p.reject(new Error(e.data.error || "Dictionary worker failed"));
    };
    w.onerror = () => {
      workerFailed = true;
      for (const [, p] of pending) {
        p.reject(new Error("Dictionary worker crashed"));
      }
      pending.clear();
      worker?.terminate();
      worker = null;
    };
    worker = w;
    // Send APP_BASE so GitHub Pages subpath (/nekofolio/) resolves offline-data cleanly
    void rpcCall("init", { appBase: APP_BASE }).catch(() => undefined);
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

function rpcCall<T>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
  const w = getDictWorker();
  if (!w) return Promise.reject(new Error("Dictionary worker unavailable"));
  const id = reqSeq++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: resolve as (v: unknown) => void,
      reject,
    });
    w.postMessage({ id, type, ...payload });
  });
}

export async function warmupDictionaryWorker(
  pack: WorkerDictPackId = "ornagai"
): Promise<{ count: number; durationMs: number } | null> {
  try {
    return await rpcCall<{ count: number; durationMs: number }>("warmup", { pack });
  } catch {
    return null;
  }
}

export async function getDictionaryStatusWorker(): Promise<DictPackInfo[] | null> {
  try {
    return await rpcCall<DictPackInfo[]>("status");
  } catch {
    return null;
  }
}

export async function lookupDictionaryWorker(
  query: string,
  pack: string = "all",
  limit = 24
): Promise<{ results: DictEntryResult[]; durationMs: number } | null> {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    const res = await rpcCall<{ results: DictEntryResult[]; durationMs: number }>("lookup", {
      query,
      pack,
      limit,
    });
    lastWarmLookupMs = Number(
      ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
    );
    return res;
  } catch {
    return null;
  }
}

export async function lookupSynonymsWorker(word: string): Promise<string[] | null> {
  try {
    return await rpcCall<string[]>("synonyms", { word });
  } catch {
    return null;
  }
}

export async function lookupSynonymsBatchWorker(
  words: string[]
): Promise<Record<string, string[]> | null> {
  try {
    return await rpcCall<Record<string, string[]>>("synonymsBatch", { words });
  } catch {
    return null;
  }
}
