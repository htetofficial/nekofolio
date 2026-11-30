/* Off-Main-Thread Proofing & Grammar Client
 * Offloads Harper WASM, Hunspell, write-good, and Myanmar 68k SymSpell to proofing.worker.ts
 * with automatic sequence-cancellation and lazy-loaded main-thread fallback so heavy NLP/WASM
 * bundles NEVER bloat or block Core Studio startup.
 */
import type {
  InlineLintMatch,
  InlineLintOptions,
  TextBlockSlice,
} from "../services/inlineEnglishGrammar";
import type {
  MyanmarSpellMatch,
  MyanmarSpellOptions,
} from "../services/myanmarSpellEngine";

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let workerFailed = false;
let reqSeq = 1;
const pending = new Map<number, PendingCall>();
let lastProofingMs = 0;

export function getLastProofingDurationMs(): number {
  return lastProofingMs;
}

function getProofingWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    const w = new Worker(new URL("../workers/proofing.worker.ts", import.meta.url), {
      type: "module",
    });
    w.onmessage = (e: MessageEvent<{ id: number; ok: boolean; data?: unknown; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.data);
      else p.reject(new Error(e.data.error || "Proofing worker failed"));
    };
    w.onerror = () => {
      workerFailed = true;
      for (const [, p] of pending) {
        p.reject(new Error("Proofing worker crashed"));
      }
      pending.clear();
      worker?.terminate();
      worker = null;
    };
    worker = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

function rpcCall<T>(payload: Record<string, unknown>): Promise<T> {
  const w = getProofingWorker();
  if (!w) return Promise.reject(new Error("Proofing worker unavailable"));
  const id = reqSeq++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: resolve as (v: unknown) => void,
      reject,
    });
    w.postMessage({ id, ...payload });
  });
}

export async function lintEditorBlocksOffMainThread(
  blocks: TextBlockSlice[],
  options: InlineLintOptions
): Promise<InlineLintMatch[]> {
  try {
    const res = await rpcCall<{ matches: InlineLintMatch[]; durationMs: number }>({
      type: "lintBlocks",
      blocks,
      options: {
        enableSpell: options.enableSpell,
        enableGrammar: options.enableGrammar,
        enableStyle: options.enableStyle,
        customDictionary: options.customDictionary,
        ignoredKeys: options.ignoredKeys ? Array.from(options.ignoredKeys) : undefined,
      },
    });
    lastProofingMs = res.durationMs;
    return res.matches;
  } catch {
    // Graceful lazy fallback when Web Worker is unavailable or fails (Safari Lockdown / restricted WebView)
    try {
      const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
      const { lintEnglishBlocksForEditor } = await import("../services/inlineEnglishGrammar");
      const matches = await lintEnglishBlocksForEditor(blocks, options);
      lastProofingMs = Number(
        ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
      );
      return matches;
    } catch {
      return [];
    }
  }
}

export async function checkMyanmarOffMainThread(
  text: string,
  options?: MyanmarSpellOptions
): Promise<MyanmarSpellMatch[]> {
  try {
    const res = await rpcCall<{ matches: MyanmarSpellMatch[]; durationMs: number }>({
      type: "checkMyanmar",
      text,
      options,
    });
    lastProofingMs = res.durationMs;
    return res.matches;
  } catch {
    try {
      const { checkMyanmarTextOffline } = await import("../services/myanmarSpellEngine");
      return checkMyanmarTextOffline(text, options);
    } catch {
      return [];
    }
  }
}
