import { runBuiltinLocalAi } from "./bridge";
import type { EditorialTask } from "../types/studio";

export const BUILTIN_MODEL_ID = "builtin:smollm2-360m";
const OLLAMA_BASE = "http://localhost:11434";

export interface OllamaModel {
  name: string;
  size: number;
}

export interface CuratedModel {
  tag: string;
  label: string;
  sizeLabel: string;
  note: string;
}

export const CURATED_LOCAL_MODELS: CuratedModel[] = [
  {
    tag: "qwen3:0.6b",
    label: "Qwen3 0.6B",
    sizeLabel: "~484 MB",
    note: "Fastest & lightest (M2 16GB friendly)",
  },
  {
    tag: "qwen3:1.7b",
    label: "Qwen3 1.7B",
    sizeLabel: "~1.28 GB",
    note: "Recommended for writing & Burmese–English",
  },
  {
    tag: "gemma3:1b",
    label: "Gemma 3 1B",
    sizeLabel: "~815 MB",
    note: "Compact Google model for text tasks",
  },
  {
    tag: "llama3.2:1b",
    label: "Llama 3.2 1B",
    sizeLabel: "~1.3 GB",
    note: "Balanced lightweight English editing",
  },
  {
    tag: "hf.co/URajinda/ShweYon-Qwen-1.5B-GGUF",
    label: "ShweYon Qwen (Burmese)",
    sizeLabel: "~1.1 GB",
    note: "Burmese-focused model via Hugging Face GGUF",
  },
];

export interface PullProgress {
  status: string;
  percent: number | null;
}

export async function pullOllamaModel(
  model: string,
  onProgress: (p: PullProgress) => void,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(`${OLLAMA_BASE}/api/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ name: model, stream: true }),
  });

  if (!res.ok) {
    throw new Error(`Failed to pull ${model}: ${res.status}`);
  }
  if (!res.body) return;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const evt = JSON.parse(trimmed) as {
          status?: string;
          completed?: number;
          total?: number;
          error?: string;
        };
        if (evt.error) throw new Error(evt.error);
        const percent =
          evt.total && evt.completed !== undefined
            ? Math.min(100, Math.round((evt.completed / evt.total) * 100))
            : null;
        onProgress({ status: evt.status ?? "Downloading…", percent });
      } catch (err) {
        if (err instanceof Error && err.message !== "Unexpected end of JSON input") {
          throw err;
        }
      }
    }
  }
}

export async function deleteOllamaModel(model: string): Promise<void> {
  const res = await fetch(`${OLLAMA_BASE}/api/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: model }),
  });
  if (!res.ok) {
    throw new Error(`Failed to delete ${model}: ${res.status}`);
  }
}

export async function fetchOllamaModels(): Promise<OllamaModel[]> {
  const res = await fetch(`${OLLAMA_BASE}/api/tags`);
  if (!res.ok) {
    throw new Error(`Ollama server returned ${res.status}`);
  }
  const data = (await res.json()) as { models?: OllamaModel[] };
  return data.models ?? [];
}

const TASK_PROMPTS: Record<EditorialTask, string> = {
  proofread:
    "You are a professional book editor. Proofread and fix grammar, spelling, and punctuation errors in the following text while preserving the author's voice and meaning. Return ONLY the corrected text without commentary.",
  paraphrase:
    "Rewrite and polish the following text for clarity, flow, and readability while keeping the exact meaning. Return ONLY the revised text.",
  tone_academic:
    "Rewrite the following text in a formal, scholarly academic tone suitable for publication. Return ONLY the revised text.",
  tone_narrative:
    "Rewrite the following text with vivid literary narrative flow suitable for a book. Return ONLY the revised text.",
  translate_my_en:
    "Translate the following Burmese text into natural, publication-quality English. Return ONLY the English translation.",
  translate_en_my:
    "Translate the following English text into natural, accurate Burmese (Unicode). Return ONLY the Burmese translation.",
  summarize:
    "Provide a concise editorial summary (3-5 bullet points) of the following chapter or passage.",
  expand:
    "Expand and enrich the following passage with deeper supporting detail, sensory description, and clear transitions while preserving the author's voice. Return ONLY the expanded text.",
  shorten:
    "Condense the following passage to be crisp, concise, and punchy without losing core ideas. Return ONLY the shortened text.",
  outline:
    "Generate a clear structured Markdown outline (H1, H2, H3, bullet points) based on the following document or topic.",
  title:
    "Suggest 5 compelling, publication-ready titles and subtitles for the following manuscript.",
  citation_help:
    "Identify claims in the following text that would benefit from academic citations and suggest how to format or verify them cleanly.",
  qa: "Answer the user's question accurately based strictly on the provided document text.",
  write_continue:
    "Continue writing seamlessly from the end of the following text in the exact same language, tone, and style (2-3 paragraphs).",
};

const UTF8_ENCODER = new TextEncoder();

function sliceUtf8Bytes(input: string, maxBytes: number): string {
  if (UTF8_ENCODER.encode(input).length <= maxBytes) return input;
  let total = 0;
  let cut = 0;
  for (const ch of input) {
    const chBytes = UTF8_ENCODER.encode(ch).length;
    if (total + chBytes > maxBytes) break;
    total += chBytes;
    cut += ch.length;
  }
  return input.slice(0, cut);
}

function splitParagraphChunksByBytes(text: string, maxBytes: number): string[] {
  const paras = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let cur = "";
  for (const para of paras) {
    const p = para.trim();
    if (!p) continue;
    const candidate = cur ? `${cur}\n\n${p}` : p;
    if (UTF8_ENCODER.encode(candidate).length <= maxBytes) {
      cur = candidate;
    } else {
      if (cur) chunks.push(cur);
      if (UTF8_ENCODER.encode(p).length <= maxBytes) {
        cur = p;
      } else {
        chunks.push(sliceUtf8Bytes(p, maxBytes));
        cur = "";
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks.length > 0 ? chunks : [sliceUtf8Bytes(text, maxBytes)];
}

export async function runEditorialTask(
  model: string,
  task: EditorialTask,
  text: string,
  bookContext?: string,
  userQuestion?: string,
  signal?: AbortSignal
): Promise<string> {
  const basePrompt = TASK_PROMPTS[task];

  if (model === BUILTIN_MODEL_ID) {
    const boundedCtx = bookContext?.trim()
      ? sliceUtf8Bytes(bookContext.trim(), 900)
      : "";
    const systemPrompt = boundedCtx
      ? `${basePrompt}\n\nReference Context:\n${boundedCtx}`
      : basePrompt;

    const chunkableTasks: EditorialTask[] = [
      "proofread",
      "paraphrase",
      "tone_academic",
      "tone_narrative",
      "translate_my_en",
      "translate_en_my",
      "expand",
      "shorten",
    ];

    if (chunkableTasks.includes(task) && UTF8_ENCODER.encode(text).length > 3000) {
      const chunks = splitParagraphChunksByBytes(text, 2800).slice(0, 6);
      const outputs: string[] = [];
      for (const ch of chunks) {
        if (signal?.aborted) throw new Error("Aborted");
        outputs.push(await runBuiltinLocalAi(systemPrompt, ch, 380));
      }
      return outputs.join("\n\n");
    }

    const userMessage =
      task === "qa" && userQuestion?.trim()
        ? `Document:\n${sliceUtf8Bytes(text, 3200)}\n\nQuestion: ${sliceUtf8Bytes(
            userQuestion.trim(),
            400
          )}`
        : sliceUtf8Bytes(text, 3800);

    return await runBuiltinLocalAi(systemPrompt, userMessage, 380);
  }

  const systemPrompt = bookContext?.trim()
    ? `${basePrompt}\n\nBook Characters & Notes Reference:\n${bookContext.slice(0, 2500)}`
    : basePrompt;
  const userMessage =
    task === "qa" && userQuestion?.trim()
      ? `Document:\n${text}\n\nQuestion: ${userQuestion.trim()}`
      : text;

  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  return data.message?.content?.trim() ?? "";
}
