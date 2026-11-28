/* 100% Offline Browser Editorial AI Engine (Chrome Prompt API when available + Local NLP/WordNet/Ornagai Engine) */
import { paraphraseEnglishOffline, type ParaphraseMode } from "./englishParaphraser";
import { checkMyanmarTextOffline } from "./myanmarSpellEngine";
import { lookupWebDictionary } from "./webDictionary";

interface ChromeLanguageModelApi {
  availability?: () => Promise<string>;
  create?: (opts?: { systemPrompt?: string }) => Promise<{
    prompt: (text: string) => Promise<string>;
    destroy?: () => void;
  }>;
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
    .split(/(?<=[.!?။])\s+|\n+/)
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
  userPrompt: string
): Promise<string> {
  // 1. Prefer Chrome built-in on-device LanguageModel if available
  const nativeLlm = await tryBrowserNativeLanguageModel(systemPrompt, userPrompt);
  if (nativeLlm) return nativeLlm;

  // 2. Deterministic 100% Offline Studio Editorial Engine (Grammar + Myanmar Spell + WordNet + Ornagai)
  const combined = `${systemPrompt}\n${userPrompt}`.toLowerCase();
  const body = extractBodyFromPrompt(userPrompt);
  const hasMyanmar = /[\u1000-\u109F]/.test(body);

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
