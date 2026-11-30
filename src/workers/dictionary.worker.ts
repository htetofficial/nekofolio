/* Dedicated Off-Main-Thread Multilingual Dictionary Web Worker
 * Handles gzip decompression, TSV parsing, O(1) Exact Hash Index, 2-char Prefix Bucket Index,
 * and Open English WordNet synset synonym lookup across all 5 packs (957,710 entries)
 * without ever blocking the Editor UI thread.
 */
import type {
  DictEntryResult,
  DictPackInfo,
  DictSenseSynonymGroup,
} from "../types/studio";

export type WorkerDictPackId = "ornagai" | "oewn" | "volubilis" | "cedict" | "edict2";

interface DictRow {
  headword: string;
  headLower: string;
  reading: string;
  pos: string;
  definition: string;
  examples: string;
  synsetId: string;
}

interface IndexedPack {
  rows: DictRow[];
  exactIndex: Map<string, number[]>;
  prefix2Index: Map<string, number[]>;
}

interface PackMeta {
  id: WorkerDictPackId;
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
    license: "Open Dictionary · Worker Indexed Offline",
    defaultCount: 111232,
  },
  {
    id: "oewn",
    file: "offline-data/oewn-en.tsv.gz",
    title: "Open English WordNet (Definitions & Synonyms)",
    shortTitle: "WordNet EN",
    langPair: "EN ↔ EN",
    license: "CC BY 4.0 · Worker Indexed Offline",
    defaultCount: 212659,
  },
  {
    id: "volubilis",
    file: "offline-data/volubilis-th-en.tsv.gz",
    title: "Volubilis Thai ↔ English",
    shortTitle: "Volubilis TH↔EN",
    langPair: "TH ↔ EN",
    license: "CC BY-SA · Worker Indexed Offline",
    defaultCount: 210979,
  },
  {
    id: "cedict",
    file: "offline-data/cedict-zh-en.tsv.gz",
    title: "CC-CEDICT Chinese ↔ English",
    shortTitle: "CC-CEDICT ZH↔EN",
    langPair: "ZH ↔ EN",
    license: "CC BY-SA 4.0 · Worker Indexed Offline",
    defaultCount: 203546,
  },
  {
    id: "edict2",
    file: "offline-data/edict2-ja-en.tsv.gz",
    title: "EDICT2 / JMdict Japanese ↔ English",
    shortTitle: "EDICT2 JA↔EN",
    langPair: "JA ↔ EN",
    license: "CC BY-SA 4.0 · Worker Indexed Offline",
    defaultCount: 219294,
  },
];

let appBase = "/";
const loadedPacks = new Map<WorkerDictPackId, IndexedPack>();
const loadingPacks = new Map<WorkerDictPackId, Promise<IndexedPack>>();
interface SynsetMeta {
  synsetId: string;
  pos: string;
  gloss: string;
  register: "archaic" | "general";
  words: string[];
}

let wordToSynsets: Map<string, string[]> | null = null;
let synsetMetaMap: Map<string, SynsetMeta> | null = null;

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

function buildWordnetSynonyms(rows: DictRow[]): void {
  const w2s = new Map<string, string[]>();
  const sMeta = new Map<string, SynsetMeta>();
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

function withAppBase(relPath: string): string {
  const base = appBase.endsWith("/") ? appBase : `${appBase}/`;
  return `${base}${relPath.replace(/^\/+/, "")}`;
}

async function decompressGzip(buf: ArrayBuffer): Promise<string> {
  if (typeof DecompressionStream !== "undefined") {
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([buf]).stream().pipeThrough(ds);
    return await new Response(stream).text();
  }
  return new TextDecoder("utf-8").decode(buf);
}

async function ensurePackLoaded(id: WorkerDictPackId): Promise<IndexedPack> {
  const existing = loadedPacks.get(id);
  if (existing) return existing;
  const inflight = loadingPacks.get(id);
  if (inflight) return inflight;

  const meta = PACK_META.find((p) => p.id === id);
  if (!meta) {
    return { rows: [], exactIndex: new Map(), prefix2Index: new Map() };
  }

  const promise = (async (): Promise<IndexedPack> => {
    try {
      const url = withAppBase(meta.file);
      let resp: Response | undefined;
      if (typeof caches !== "undefined") {
        resp = (await caches.match(url)) ?? undefined;
      }
      if (!resp) {
        resp = await fetch(url);
      }
      if (!resp || !resp.ok) {
        return { rows: [], exactIndex: new Map(), prefix2Index: new Map() };
      }

      const buf = await resp.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 2));
      const isGzip = head[0] === 0x1f && head[1] === 0x8b;
      const text = isGzip ? await decompressGzip(buf) : new TextDecoder("utf-8").decode(buf);

      const lines = text.split("\n");
      const rows: DictRow[] = new Array(lines.length);
      const exactIndex = new Map<string, number[]>();
      const prefix2Index = new Map<string, number[]>();
      let count = 0;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const parts = line.split("\t");
        const headword = parts[0] || "";
        if (!headword) continue;
        const headLower = headword.toLowerCase();
        const rowIdx = count++;
        rows[rowIdx] = {
          headword,
          headLower,
          reading: parts[1] || "",
          pos: parts[2] || "",
          definition: (parts[3] || "").replace(/ ⏎ /g, "\n"),
          examples: (parts[4] || "").replace(/ ⏎ /g, "\n"),
          synsetId: parts[5] || "",
        };

        let exactList = exactIndex.get(headLower);
        if (!exactList) {
          exactList = [rowIdx];
          exactIndex.set(headLower, exactList);
        } else {
          exactList.push(rowIdx);
        }

        const p2 = headLower.slice(0, 2);
        if (p2.length > 0) {
          let pList = prefix2Index.get(p2);
          if (!pList) {
            pList = [rowIdx];
            prefix2Index.set(p2, pList);
          } else {
            pList.push(rowIdx);
          }
        }
      }
      rows.length = count;

      const indexed: IndexedPack = { rows, exactIndex, prefix2Index };
      loadedPacks.set(id, indexed);
      if (id === "oewn") {
        buildWordnetSynonyms(rows);
      }
      return indexed;
    } catch {
      return { rows: [], exactIndex: new Map(), prefix2Index: new Map() };
    } finally {
      loadingPacks.delete(id);
    }
  })();

  loadingPacks.set(id, promise);
  return promise;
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
  // Rank: general before archaic, matching POS before other POS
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

function chooseTargetPacks(query: string, pack: string): WorkerDictPackId[] {
  if (pack !== "all") {
    const valid = PACK_META.find((p) => p.id === pack);
    return valid ? [valid.id] : ["ornagai"];
  }
  if (/[\u1000-\u109F]/.test(query)) return ["ornagai"];
  if (/[\u0E00-\u0E7F]/.test(query)) return ["volubilis"];
  if (/[\u3040-\u30FF]/.test(query)) return ["edict2"];
  if (/[\u4E00-\u9FFF]/.test(query)) return ["cedict", "edict2"];
  return ["ornagai", "oewn"];
}

async function handleLookup(
  query: string,
  pack: string,
  limit: number
): Promise<{ results: DictEntryResult[]; durationMs: number }> {
  const t0 = performance.now();
  const clean = query.trim().toLowerCase();
  if (!clean) return { results: [], durationMs: 0 };

  const targetIds = chooseTargetPacks(clean, pack);
  const perPackLimit = Math.max(8, Math.ceil(limit / targetIds.length) + 4);
  const isNonLatin = /[^\x00-\x7F]/.test(clean);
  const results: DictEntryResult[] = [];

  for (const packId of targetIds) {
    const meta = PACK_META.find((m) => m.id === packId)!;
    const indexed = await ensurePackLoaded(packId);
    const { rows, exactIndex, prefix2Index } = indexed;
    if (rows.length === 0) continue;

    const seen = new Set<number>();
    const picked: DictRow[] = [];

    // 1. O(1) Exact hash lookup
    const exactIds = exactIndex.get(clean);
    if (exactIds) {
      for (let i = 0; i < exactIds.length && picked.length < perPackLimit; i++) {
        const idx = exactIds[i];
        seen.add(idx);
        picked.push(rows[idx]);
      }
    }

    // 2. Indexed 2-char prefix bucket scan (orders of magnitude faster than full 219k scan!)
    if (picked.length < perPackLimit) {
      const bucket = prefix2Index.get(clean.slice(0, 2));
      if (bucket) {
        for (let i = 0; i < bucket.length && picked.length < perPackLimit; i++) {
          const idx = bucket[i];
          if (seen.has(idx)) continue;
          const r = rows[idx];
          if (r.headLower.startsWith(clean)) {
            seen.add(idx);
            picked.push(r);
          }
        }
      }
    }

    // 3. Fallback substring / definition match (e.g. searching Myanmar definition in Ornagai EN↔MY)
    if (picked.length < perPackLimit && (isNonLatin || picked.length < 4)) {
      for (let i = 0; i < rows.length && picked.length < perPackLimit; i++) {
        if (seen.has(i)) continue;
        const r = rows[i];
        if (
          r.headLower.includes(clean) ||
          (r.reading && r.reading.toLowerCase().includes(clean)) ||
          ((isNonLatin || packId === "volubilis" || packId === "cedict" || packId === "edict2") &&
            r.definition.toLowerCase().includes(clean))
        ) {
          seen.add(i);
          picked.push(r);
        }
      }
    }

    if (packId === "ornagai" && !synsetMetaMap) {
      // Load OEWN lazily if already in memory or when ornagai exact hit benefits from sense-disambiguated synonyms
      if (targetIds.includes("oewn")) {
        await ensurePackLoaded("oewn");
      }
    }

    for (const r of picked) {
      if (packId === "oewn") {
        const synMeta = r.synsetId && synsetMetaMap ? synsetMetaMap.get(r.synsetId) : undefined;
        const senseSyns = getSynonymsForSynset(r.synsetId, r.headLower);
        const register = synMeta?.register ?? classifySenseRegister(r.definition);
        results.push({
          packId: meta.id,
          packTitle: meta.shortTitle,
          langPair: meta.langPair,
          headword: r.headword,
          reading: r.reading,
          pos: r.pos,
          definition: r.definition,
          examples: r.examples,
          synonyms: senseSyns,
          synsetId: r.synsetId || undefined,
          senseRegister: register,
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

  return {
    results: results.slice(0, limit),
    durationMs: Number((performance.now() - t0).toFixed(2)),
  };
}

async function handleSynonyms(word: string): Promise<string[]> {
  const clean = word.trim().toLowerCase();
  if (!clean) return [];
  await ensurePackLoaded("oewn");
  // Strictly prefer non-archaic / modern WordNet senses so e.g. "ethnic" never yields "heathen"/"pagan"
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

async function handleSynonymsBatch(words: string[]): Promise<Record<string, string[]>> {
  if (!words.length) return {};
  await ensurePackLoaded("oewn");
  if (!wordToSynsets || !synsetMetaMap) return {};
  const result: Record<string, string[]> = {};
  for (const raw of words) {
    const clean = raw.trim().toLowerCase();
    if (!clean || result[clean]) continue;
    // Exclude archaic/religious-only/derogatory senses from automatic paraphrasing substitutions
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

function handleStatus(): DictPackInfo[] {
  return PACK_META.map((m) => ({
    id: m.id,
    title: m.title,
    langPair: m.langPair,
    license: m.license,
    count: loadedPacks.get(m.id)?.rows.length ?? m.defaultCount,
  }));
}

type DictWorkerReq =
  | { id: number; type: "init"; appBase: string }
  | { id: number; type: "status" }
  | { id: number; type: "warmup"; pack: WorkerDictPackId }
  | { id: number; type: "lookup"; query: string; pack: string; limit: number }
  | { id: number; type: "synonyms"; word: string }
  | { id: number; type: "synonymsBatch"; words: string[] };

self.addEventListener("message", (event: MessageEvent<DictWorkerReq>) => {
  const msg = event.data;
  void (async () => {
    try {
      switch (msg.type) {
        case "init":
          appBase = msg.appBase || "/";
          self.postMessage({ id: msg.id, ok: true, data: true });
          break;
        case "status":
          self.postMessage({ id: msg.id, ok: true, data: handleStatus() });
          break;
        case "warmup": {
          const t0 = performance.now();
          const p = await ensurePackLoaded(msg.pack);
          self.postMessage({
            id: msg.id,
            ok: true,
            data: { count: p.rows.length, durationMs: Number((performance.now() - t0).toFixed(2)) },
          });
          break;
        }
        case "lookup": {
          const res = await handleLookup(msg.query, msg.pack, msg.limit);
          self.postMessage({ id: msg.id, ok: true, data: res });
          break;
        }
        case "synonyms": {
          const res = await handleSynonyms(msg.word);
          self.postMessage({ id: msg.id, ok: true, data: res });
          break;
        }
        case "synonymsBatch": {
          const res = await handleSynonymsBatch(msg.words);
          self.postMessage({ id: msg.id, ok: true, data: res });
          break;
        }
      }
    } catch (err) {
      self.postMessage({
        id: msg.id,
        ok: false,
        error: err instanceof Error ? err.message : "Dictionary worker error",
      });
    }
  })();
});
