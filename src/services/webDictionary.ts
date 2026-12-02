/* Full 5-Language Offline Browser Dictionary & WordNet Synonyms Engine (957,710 entries)
 * Delegates to dedicated off-main-thread dictionary.worker.ts (with O(1) exact + prefix index),
 * falling back cleanly to main-thread execution only when Web Workers are unavailable.
 */
import type {
  DictEntryResult,
  DictPackInfo,
  DictSenseSynonymGroup,
} from "../types/studio";
import { withBase } from "./offlineWebPack";
import { isLiteEdition } from "./runtime";
import { getAllLiteModuleStatuses, getLiteModuleBlob } from "./liteModuleManager";
import { decompressGzipToUtf8 } from "./gzipDecompress";
import {
  getDictionaryStatusWorker,
  lookupDictionaryWorker,
  lookupSynonymsBatchWorker,
  lookupSynonymsWorker,
} from "../dictionary/dictionaryClient";

export type WebDictPackId = "ornagai" | "oewn" | "volubilis" | "cedict" | "edict2";

interface WebDictRow {
  headword: string;
  headLower: string;
  reading: string;
  pos: string;
  definition: string;
  examples: string;
  synsetId: string;
}

interface PackMeta {
  id: WebDictPackId;
  file: string;
  title: string;
  shortTitle: string;
  langPair: string;
  license: string;
  defaultCount: number;
}

const PACK_META: PackMeta[] = [
  {
    id: "ornagai",
    file: "offline-data/ornagai-en-my.tsv.gz",
    title: "Ornagai English ↔ Myanmar",
    shortTitle: "Ornagai EN↔MY",
    langPair: "EN ↔ MY",
    license: "Open Dictionary · Cached Offline in Browser",
    defaultCount: 111232,
  },
  {
    id: "oewn",
    file: "offline-data/oewn-en.tsv.gz",
    title: "Open English WordNet (Definitions & Synonyms)",
    shortTitle: "WordNet EN",
    langPair: "EN ↔ EN",
    license: "CC BY 4.0 · Cached Offline in Browser",
    defaultCount: 212659,
  },
  {
    id: "volubilis",
    file: "offline-data/volubilis-th-en.tsv.gz",
    title: "Volubilis Thai ↔ English",
    shortTitle: "Volubilis TH↔EN",
    langPair: "TH ↔ EN",
    license: "CC BY-SA · Cached Offline in Browser",
    defaultCount: 210979,
  },
  {
    id: "cedict",
    file: "offline-data/cedict-zh-en.tsv.gz",
    title: "CC-CEDICT Chinese ↔ English",
    shortTitle: "CC-CEDICT ZH↔EN",
    langPair: "ZH ↔ EN",
    license: "CC BY-SA 4.0 · Cached Offline in Browser",
    defaultCount: 203546,
  },
  {
    id: "edict2",
    file: "offline-data/edict2-ja-en.tsv.gz",
    title: "EDICT2 / JMdict Japanese ↔ English",
    shortTitle: "EDICT2 JA↔EN",
    langPair: "JA ↔ EN",
    license: "CC BY-SA 4.0 · Cached Offline in Browser",
    defaultCount: 219294,
  },
];

const loadedPacks = new Map<WebDictPackId, WebDictRow[]>();
const loadingPacks = new Map<WebDictPackId, Promise<WebDictRow[]>>();

interface WebSynsetMeta {
  synsetId: string;
  pos: string;
  gloss: string;
  register: "archaic" | "general";
  words: string[];
}

// Lazy WordNet synonym maps built once when oewn loads (grouped strictly by synset!)
let wordToSynsets: Map<string, string[]> | null = null;
let synsetMetaMap: Map<string, WebSynsetMeta> | null = null;

function classifySenseRegister(gloss: string): "archaic" | "general" {
  const g = (gloss || "").toLowerCase();
  if (
    g.includes("not acknowledging the god of") ||
    /\b(archaic|obsolete|dated|slang|derogatory|offensive|vulgar|pejorative|disparaging)\b/.test(g)
  ) {
    return "archaic";
  }
  return "general";
}

function normalizePosShort(pos: string): string {
  const p = (pos || "").toLowerCase().trim();
  if (p.startsWith("adj")) return "adj";
  if (p.startsWith("adv")) return "adv";
  if (p.startsWith("noun") || p === "n" || p === "n.") return "noun";
  if (p.startsWith("verb") || p === "v" || p === "v.") return "verb";
  return p;
}

async function decompressGzipBuffer(buf: ArrayBuffer): Promise<string> {
  return await decompressGzipToUtf8(buf);
}

function buildWordnetSynonymIndex(rows: WebDictRow[]): void {
  const w2s = new Map<string, string[]>();
  const sMeta = new Map<string, WebSynsetMeta>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r.synsetId) continue;
    let synList = w2s.get(r.headLower);
    if (!synList) {
      synList = [];
      w2s.set(r.headLower, synList);
    }
    if (!synList.includes(r.synsetId)) synList.push(r.synsetId);

    let meta = sMeta.get(r.synsetId);
    if (!meta) {
      const gloss = (r.definition || "").split("\n")[0].trim();
      meta = {
        synsetId: r.synsetId,
        pos: r.pos || "",
        gloss,
        register: classifySenseRegister(gloss),
        words: [],
      };
      sMeta.set(r.synsetId, meta);
    }
    if (!meta.words.includes(r.headword)) meta.words.push(r.headword);
  }
  wordToSynsets = w2s;
  synsetMetaMap = sMeta;
}

async function ensurePackLoaded(id: WebDictPackId): Promise<WebDictRow[]> {
  const existing = loadedPacks.get(id);
  if (existing) return existing;
  const inflight = loadingPacks.get(id);
  if (inflight) return inflight;

  const meta = PACK_META.find((p) => p.id === id);
  if (!meta) return [];

  const p = (async () => {
    try {
      let buf: ArrayBuffer | null = null;
      // 1. Check Neko Desktop Lite IndexedDB on-demand blob store first (works on all 4 OSes!)
      const liteBlob = await getLiteModuleBlob(meta.file);
      if (liteBlob) {
        buf = await liteBlob.arrayBuffer();
      } else if (isLiteEdition()) {
        // In Lite Edition, dictionaries are strictly on-demand — never fail silently with 404
        return [];
      } else {
        const url = withBase(meta.file);
        let resp: Response | undefined;
        if (typeof caches !== "undefined") {
          resp = (await caches.match(url, { ignoreVary: true })) ?? undefined;
        }
        if (!resp) {
          resp = await fetch(url);
        }
        if (!resp || !resp.ok) return [];
        buf = await resp.arrayBuffer();
      }
      const head = new Uint8Array(buf.slice(0, 2));
      const isGzip = head[0] === 0x1f && head[1] === 0x8b;
      const text = isGzip
        ? await decompressGzipBuffer(buf)
        : new TextDecoder("utf-8").decode(buf);

      const lines = text.split("\n");
      const rows: WebDictRow[] = new Array(lines.length);
      let count = 0;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const parts = line.split("\t");
        const headword = parts[0] || "";
        if (!headword) continue;
        rows[count++] = {
          headword,
          headLower: headword.toLowerCase(),
          reading: parts[1] || "",
          pos: parts[2] || "",
          definition: (parts[3] || "").replace(/ ⏎ /g, "\n"),
          examples: (parts[4] || "").replace(/ ⏎ /g, "\n"),
          synsetId: parts[5] || "",
        };
      }
      rows.length = count;
      loadedPacks.set(id, rows);
      if (id === "oewn") {
        buildWordnetSynonymIndex(rows);
      }
      return rows;
    } catch {
      return [];
    } finally {
      loadingPacks.delete(id);
    }
  })();

  loadingPacks.set(id, p);
  return p;
}

export async function getWebDictionaryStatus(): Promise<DictPackInfo[]> {
  if (isLiteEdition()) {
    const mods = await getAllLiteModuleStatuses();
    return PACK_META.map((m) => {
      const modId = m.id === "ornagai" || m.id === "oewn" ? "dict-my-en" : "dict-asia";
      const installed = Boolean(mods[modId]?.installed);
      return {
        id: m.id,
        title: m.title,
        langPair: m.langPair,
        license: installed ? "Installed On-Demand (Lite Offline)" : "Not Downloaded — Tap Lite Modules to Download",
        count: installed ? loadedPacks.get(m.id)?.length ?? m.defaultCount : 0,
      };
    });
  }
  const fromWorker = await getDictionaryStatusWorker();
  if (fromWorker && fromWorker.length > 0) return fromWorker;
  return PACK_META.map((m) => ({
    id: m.id,
    title: m.title,
    langPair: m.langPair,
    license: m.license,
    count: loadedPacks.get(m.id)?.length ?? m.defaultCount,
  }));
}

function getSynonymsForSynset(synsetId: string, excludeLower: string): string[] {
  if (!synsetId || !synsetMetaMap) return [];
  const meta = synsetMetaMap.get(synsetId);
  if (!meta) return [];
  return meta.words.filter((w) => w.toLowerCase() !== excludeLower).slice(0, 8);
}

function getSenseGroupsForWord(
  wordLower: string,
  targetPos?: string
): DictSenseSynonymGroup[] {
  if (!wordToSynsets || !synsetMetaMap) return [];
  const sids = wordToSynsets.get(wordLower);
  if (!sids || sids.length === 0) return [];
  const normTarget = normalizePosShort(targetPos || "");
  const groups: DictSenseSynonymGroup[] = [];
  for (const sid of sids) {
    const meta = synsetMetaMap.get(sid);
    if (!meta) continue;
    const syns = meta.words.filter((w) => w.toLowerCase() !== wordLower).slice(0, 8);
    if (syns.length === 0) continue;
    groups.push({
      synsetId: sid,
      pos: meta.pos,
      gloss: meta.gloss,
      register: meta.register,
      synonyms: syns,
    });
  }
  groups.sort((a, b) => {
    const regA = a.register === "archaic" ? 1 : 0;
    const regB = b.register === "archaic" ? 1 : 0;
    if (regA !== regB) return regA - regB;
    if (normTarget) {
      const posA = normalizePosShort(a.pos) === normTarget ? 0 : 1;
      const posB = normalizePosShort(b.pos) === normTarget ? 0 : 1;
      if (posA !== posB) return posA - posB;
    }
    return 0;
  });
  return groups;
}

function chooseTargetPacks(query: string, pack: string): WebDictPackId[] {
  if (pack !== "all") {
    const valid = PACK_META.find((p) => p.id === pack);
    return valid ? [valid.id] : ["ornagai"];
  }
  if (/[\u1000-\u109F]/.test(query)) return ["ornagai"];
  if (/[\u0E00-\u0E7F]/.test(query)) return ["volubilis"];
  if (/[\u3040-\u30FF]/.test(query)) return ["edict2"];
  if (/[\u4E00-\u9FFF]/.test(query)) return ["cedict", "edict2"];
  // Default English / Latin query: search Ornagai EN↔MY + WordNet EN first for fast rich bilingual results
  return ["ornagai", "oewn"];
}

export async function lookupWebDictionary(
  query: string,
  pack: string = "all",
  limit = 24
): Promise<DictEntryResult[]> {
  const clean = query.trim().toLowerCase();
  if (!clean) return [];

  if (!isLiteEdition()) {
    const fromWorker = await lookupDictionaryWorker(clean, pack, limit);
    if (fromWorker !== null) return fromWorker.results;
  }

  const targetIds = chooseTargetPacks(clean, pack);
  const perPackLimit = Math.max(8, Math.ceil(limit / targetIds.length) + 4);
  const isNonLatin = /[^\x00-\x7F]/.test(clean);
  const results: DictEntryResult[] = [];

  for (const packId of targetIds) {
    const meta = PACK_META.find((m) => m.id === packId)!;
    const rows = await ensurePackLoaded(packId);
    if (rows.length === 0) continue;

    const exact: WebDictRow[] = [];
    const prefix: WebDictRow[] = [];
    const contains: WebDictRow[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r.headLower === clean) {
        exact.push(r);
        if (exact.length >= perPackLimit) break;
      } else if (r.headLower.startsWith(clean)) {
        if (prefix.length < perPackLimit) prefix.push(r);
      } else if (
        contains.length < perPackLimit &&
        (r.headLower.includes(clean) ||
          (r.reading && r.reading.toLowerCase().includes(clean)) ||
          ((isNonLatin || packId === "volubilis" || packId === "cedict" || packId === "edict2") &&
            r.definition.toLowerCase().includes(clean)))
      ) {
        contains.push(r);
      }
    }

    if (packId === "ornagai" && !synsetMetaMap && targetIds.includes("oewn")) {
      await ensurePackLoaded("oewn");
    }

    const merged = [...exact, ...prefix, ...contains].slice(0, perPackLimit);
    for (const r of merged) {
      if (packId === "oewn") {
        const synMeta = r.synsetId && synsetMetaMap ? synsetMetaMap.get(r.synsetId) : undefined;
        results.push({
          packId: meta.id,
          packTitle: meta.shortTitle,
          langPair: meta.langPair,
          headword: r.headword,
          reading: r.reading,
          pos: r.pos,
          definition: r.definition,
          examples: r.examples,
          synonyms: getSynonymsForSynset(r.synsetId, r.headLower),
          synsetId: r.synsetId || undefined,
          senseRegister: synMeta?.register ?? classifySenseRegister(r.definition),
        });
      } else if (packId === "ornagai" && r.headLower === clean) {
        const senseGroups = getSenseGroupsForWord(r.headLower, r.pos);
        const primaryGeneral = senseGroups.find((g) => g.register !== "archaic");
        results.push({
          packId: meta.id,
          packTitle: meta.shortTitle,
          langPair: meta.langPair,
          headword: r.headword,
          reading: r.reading,
          pos: r.pos,
          definition: r.definition,
          examples: r.examples,
          synonyms: primaryGeneral ? primaryGeneral.synonyms : [],
          senseGroups: senseGroups.length > 0 ? senseGroups : undefined,
        });
      } else {
        results.push({
          packId: meta.id,
          packTitle: meta.shortTitle,
          langPair: meta.langPair,
          headword: r.headword,
          reading: r.reading,
          pos: r.pos,
          definition: r.definition,
          examples: r.examples,
          synonyms: [],
        });
      }
    }
  }

  return results.slice(0, limit);
}

export async function lookupWebSynonyms(word: string): Promise<string[]> {
  const clean = word.trim().toLowerCase();
  if (!clean) return [];
  if (!isLiteEdition()) {
    const fromWorker = await lookupSynonymsWorker(clean);
    if (fromWorker !== null) return fromWorker;
  }
  await ensurePackLoaded("oewn");
  const groups = getSenseGroupsForWord(clean).filter((g) => g.register !== "archaic");
  const out = new Set<string>();
  for (const g of groups) {
    for (const w of g.synonyms) {
      out.add(w);
      if (out.size >= 16) break;
    }
    if (out.size >= 16) break;
  }
  return Array.from(out);
}

export async function lookupWebWordnetSynonymsBatch(
  words: string[]
): Promise<Record<string, string[]>> {
  if (!words.length) return {};
  if (!isLiteEdition()) {
    const fromWorker = await lookupSynonymsBatchWorker(words);
    if (fromWorker !== null) return fromWorker;
  }
  await ensurePackLoaded("oewn");
  if (!wordToSynsets || !synsetMetaMap) return {};
  const result: Record<string, string[]> = {};
  for (const raw of words) {
    const clean = raw.trim().toLowerCase();
    if (!clean || result[clean]) continue;
    const groups = getSenseGroupsForWord(clean).filter((g) => g.register !== "archaic");
    const set = new Set<string>();
    for (const g of groups) {
      for (const w of g.synonyms) {
        if (!w.includes("_")) set.add(w);
        if (set.size >= 10) break;
      }
      if (set.size >= 10) break;
    }
    if (set.size > 0) result[clean] = Array.from(set);
  }
  return result;
}
