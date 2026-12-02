/* 100% Offline Browser Neural & Editorial AI Engine
 * Tier 1: Bundled SmolLM2-135M-Instruct (Q4_K_M GGUF) running locally via wllama (llama.cpp WASM) — 100% Cached Offline
 * Tier 2: Chrome built-in on-device LanguageModel API (if available)
 * Tier 3: Deterministic Offline Editorial Engine (Myanmar 68k Spell + WordNet/Ornagai + Paraphraser)
 */
import { paraphraseEnglishOffline, type ParaphraseMode } from "./englishParaphraser";
import { checkMyanmarTextOffline } from "./myanmarSpellEngine";
import { lookupWebDictionary } from "./webDictionary";
import { withBase } from "./offlineWebPack";
import { isLiteEdition } from "./runtime";
import { getLiteModuleBlob, getLiteModuleBlobUrl } from "./liteModuleManager";

interface ChromeLanguageModelApi {
  availability?: () => Promise<string>;
  create?: (opts?: { systemPrompt?: string }) => Promise<{
    prompt: (text: string) => Promise<string>;
    destroy?: () => void;
  }>;
}

interface WllamaInstanceLike {
  setCompat?: (compat: { wasm: string } | null) => void;
  isModelLoaded?: () => boolean;
  loadModel: (
    blobs: Blob[],
    params?: { n_ctx?: number; n_threads?: number; n_batch?: number }
  ) => Promise<void>;
  createChatCompletion: (options: {
    messages: { role: "system" | "user" | "assistant"; content: string }[];
    max_tokens?: number;
    temperature?: number;
    stream?: false;
  }) => Promise<{
    choices?: { message?: { content?: string } }[];
  }>;
}

interface ShardedModelManifest {
  id: string;
  name: string;
  totalBytes: number;
  parts: { file: string; bytes: number }[];
}

let wllamaSingleton: WllamaInstanceLike | null = null;
let wllamaLoadPromise: Promise<WllamaInstanceLike | null> | null = null;
let wllamaDisabled = false;

function resolveAbs(path: string): string {
  return new URL(withBase(path), window.location.origin).href;
}

async function fetchCachedOrNetwork(relPath: string): Promise<Response | null> {
  // Check Neko Desktop Lite IndexedDB on-demand blob store first (works across all 4 OSes!)
  const liteBlob = await getLiteModuleBlob(relPath);
  if (liteBlob) {
    return new Response(liteBlob);
  }
  if (isLiteEdition()) {
    return null;
  }
  const url = withBase(relPath);
  try {
    if (typeof caches !== "undefined") {
      const hit = await caches.match(url, { ignoreVary: true });
      if (hit && hit.ok) return hit;
    }
    const resp = await fetch(url);
    return resp.ok ? resp : null;
  } catch {
    return null;
  }
}

async function ensureWebWllamaLoaded(): Promise<WllamaInstanceLike | null> {
  if (wllamaDisabled || typeof window === "undefined") return null;
  if (wllamaSingleton?.isModelLoaded?.()) return wllamaSingleton;
  if (wllamaLoadPromise) return wllamaLoadPromise;

  wllamaLoadPromise = (async () => {
    try {
      const manifestResp = await fetchCachedOrNetwork(
        "offline-ai/models/smollm2-135m-q4km.manifest.json"
      );
      if (!manifestResp) return null;
      const manifest = (await manifestResp.json()) as ShardedModelManifest;
      if (!manifest?.parts?.length) return null;

      // Dynamically import locally cached wllama v4 ESM bundle (IndexedDB Blob URL in Lite, or local path in Web)
      const moduleUrl = isLiteEdition()
        ? await getLiteModuleBlobUrl("offline-ai/wllama.mjs", "application/javascript")
        : resolveAbs("offline-ai/wllama.mjs");
      if (!moduleUrl) return null;

      const wllamaMod = (await import(/* @vite-ignore */ moduleUrl)) as {
        Wllama?: new (
          paths: Record<string, string>,
          config?: Record<string, unknown>
        ) => WllamaInstanceLike;
      };
      if (!wllamaMod?.Wllama) return null;

      const mainWasmUrl = isLiteEdition()
        ? await getLiteModuleBlobUrl("offline-ai/wllama.wasm", "application/wasm")
        : resolveAbs("offline-ai/wllama.wasm");
      const compatWasmUrl = isLiteEdition()
        ? await getLiteModuleBlobUrl("offline-ai/wllama-compat.wasm", "application/wasm")
        : resolveAbs("offline-ai/wllama-compat.wasm");
      if (!mainWasmUrl || !compatWasmUrl) return null;

      const instance = new wllamaMod.Wllama(
        {
          default: mainWasmUrl,
          "single-thread/wllama.wasm": mainWasmUrl,
          "multi-thread/wllama.wasm": mainWasmUrl,
        },
        {
          allowOffline: true,
          suppressNativeLog: true,
        }
      );
      instance.setCompat?.({ wasm: compatWasmUrl });

      // Assemble all cached GGUF shards into a single lazy zero-copy Blob
      const partBlobs: Blob[] = [];
      for (const part of manifest.parts) {
        const resp = await fetchCachedOrNetwork(`offline-ai/models/${part.file}`);
        if (!resp) return null;
        partBlobs.push(await resp.blob());
      }
      const combinedGguf = new Blob(partBlobs, { type: "application/octet-stream" });

      await instance.loadModel([combinedGguf], {
        n_ctx: 2048,
        n_threads: 1,
        n_batch: 128,
      });

      wllamaSingleton = instance;
      return instance;
    } catch {
      wllamaDisabled = true;
      return null;
    } finally {
      wllamaLoadPromise = null;
    }
  })();

  return wllamaLoadPromise;
}

async function tryBundledWllamaModel(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 260
): Promise<string | null> {
  try {
    const wllama = await ensureWebWllamaLoaded();
    if (!wllama) return null;
    const clippedUser = userPrompt.length > 2600 ? userPrompt.slice(0, 2600) : userPrompt;
    const res = await wllama.createChatCompletion({
      messages: [
        {
          role: "system",
          content:
            systemPrompt.trim() ||
            "You are NekoFolio's concise offline writing assistant. Reply directly with clean, helpful prose.",
        },
        { role: "user", content: clippedUser },
      ],
      max_tokens: Math.min(320, Math.max(64, maxTokens)),
      temperature: 0.45,
      stream: false,
    });
    const out = res?.choices?.[0]?.message?.content?.trim();
    return out && out.length > 2 ? out : null;
  } catch {
    return null;
  }
}

async function tryBrowserNativeLanguageModel(
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  try {
    const lm = (globalThis as unknown as { LanguageModel?: ChromeLanguageModelApi }).LanguageModel;
    if (!lm?.create) return null;
    if (lm.availability) {
      const avail = await lm.availability();
      if (avail !== "available" && avail !== "readily") return null;
    }
    const session = await lm.create({ systemPrompt });
    try {
      const out = await session.prompt(userPrompt);
      return out?.trim() || null;
    } finally {
      session.destroy?.();
    }
  } catch {
    return null;
  }
}

function cleanTypography(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\bi\b/g, "I")
    .replace(/\bdont\b/gi, "don't")
    .replace(/\bcant\b/gi, "can't")
    .replace(/\bwont\b/gi, "won't")
    .replace(/\bteh\b/gi, "the")
    .replace(/\brecieve\b/gi, "receive")
    .replace(/\bseperate\b/gi, "separate")
    .replace(/\boccured\b/gi, "occurred")
    .replace(/\bdefinately\b/gi, "definitely")
    .replace(/\b([.!?])\s+([a-z])/g, (_, p, c: string) => `${p} ${c.toUpperCase()}`)
    .trim();
}

function summarizeExtractive(text: string): string {
  const sentences = text
    .replace(/[#*_`>]/g, "")
    .replace(/([.!?။])\s+/g, "$1\n")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 18);
  if (sentences.length <= 3) {
    return `### Summary\n\n${sentences.map((s) => `- ${s}`).join("\n")}`;
  }
  const picked = [
    sentences[0],
    sentences[Math.floor(sentences.length / 2)],
    sentences[sentences.length - 1],
  ];
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  return `### Concise Summary (~${wordCount} words)\n\n${picked.map((s) => `- ${s}`).join("\n")}`;
}

function extractBodyFromPrompt(userPrompt: string): string {
  const markers = ["TEXT:\n", "Text:\n", "PASSAGE:\n", "Passage:\n", "---\n"];
  for (const m of markers) {
    const idx = userPrompt.indexOf(m);
    if (idx >= 0) return userPrompt.slice(idx + m.length).trim();
  }
  return userPrompt.trim();
}

export async function runWebOfflineParaphrase(
  text: string,
  mode: string
): Promise<string> {
  const clean = text.trim();
  if (!clean) return "";

  const validModes: ParaphraseMode[] = [
    "standard",
    "fluency",
    "formal",
    "academic",
    "simple",
    "creative",
    "concise",
  ];
  const m = (validModes.includes(mode as ParaphraseMode) ? mode : "standard") as ParaphraseMode;
  const candidates = await paraphraseEnglishOffline(clean, {
    engine: "ateeqq",
    mode: m,
    intensity: "medium",
    includeNeural: false,
  });
  return candidates[0]?.text || clean;
}

export async function runWebOfflineEditorialAi(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 260
): Promise<string> {
  const combined = `${systemPrompt}\n${userPrompt}`.toLowerCase();
  const body = extractBodyFromPrompt(userPrompt);
  const hasMyanmar = /[\u1000-\u109F]/.test(body);

  // 1. Prefer Chrome built-in on-device LanguageModel if immediately ready
  const nativeLlm = await tryBrowserNativeLanguageModel(systemPrompt, userPrompt);
  if (nativeLlm) return nativeLlm;

  // 2. For English / general writing tasks, run bundled SmolLM2-135M-Instruct GGUF (wllama WASM) 100% offline!
  //    (For Burmese-heavy translation/spellfix, fall through to our dedicated Myanmar 68k + Ornagai 111k engine first.)
  if (!hasMyanmar && !combined.includes("burmese") && !combined.includes("myanmar")) {
    const wasmLlm = await tryBundledWllamaModel(systemPrompt, userPrompt, maxTokens);
    if (wasmLlm) return wasmLlm;
  }

  // 3. Deterministic 100% Offline Studio Editorial Engine (Grammar + Myanmar Spell + WordNet + Ornagai)
  if (combined.includes("summar")) {
    return summarizeExtractive(body);
  }

  if (combined.includes("translat") || combined.includes("burmese") || combined.includes("myanmar")) {
    const engWords = Array.from(
      new Set((body.match(/[A-Za-z]{4,}/g) ?? []).map((w) => w.toLowerCase()))
    ).slice(0, 10);
    const glossaryLines: string[] = [];
    for (const w of engWords) {
      const hits = await lookupWebDictionary(w, "ornagai", 1);
      if (hits[0]) {
        const shortDef = hits[0].definition.split("\n")[0].slice(0, 90);
        glossaryLines.push(
          `- **${hits[0].headword}** ${hits[0].reading ? `(${hits[0].reading})` : ""}: ${shortDef}`
        );
      }
    }
    if (glossaryLines.length > 0) {
      return `### Offline Bilingual Glossary Assist (Ornagai 111k)\n\n${glossaryLines.join("\n")}\n\n---\n${body}`;
    }
  }

  if (combined.includes("formal") || combined.includes("academic")) {
    return await runWebOfflineParaphrase(body, "academic");
  }

  if (
    combined.includes("rewrite") ||
    combined.includes("paraphras") ||
    combined.includes("polish") ||
    combined.includes("clarity")
  ) {
    if (!hasMyanmar) {
      return await runWebOfflineParaphrase(body, "fluency");
    }
  }

  if (combined.includes("expand") || combined.includes("continue") || combined.includes("outline")) {
    const lines = body.split("\n").filter((l) => l.trim().length > 0);
    const title = lines[0]?.replace(/^#+\s*/, "").slice(0, 80) || "Manuscript Section";
    return `${body}\n\n### Suggested Next Section: ${title}\n\n1. **Core Context & Evidence** — Develop the primary theme introduced above with concrete examples.\n2. **Counterpoint & Nuance** — Address an alternative perspective to deepen reader engagement.\n3. **Closing Transition** — Summarize the key takeaway and bridge smoothly into the next section.`;
  }

  // Default: Proofread & Polish (Myanmar spellcheck + English typography cleanup)
  let polished = cleanTypography(body);
  if (hasMyanmar) {
    try {
      const myIssues = checkMyanmarTextOffline(polished);
      const sorted = [...myIssues]
        .filter((iss) => iss.suggestions.length > 0 && iss.end > iss.start)
        .sort((a, b) => b.start - a.start);
      for (const iss of sorted.slice(0, 20)) {
        polished =
          polished.slice(0, iss.start) + iss.suggestions[0] + polished.slice(iss.end);
      }
    } catch {
      // keep typography-cleaned text
    }
  }
  return polished;
}
