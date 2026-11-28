/* Offline Browser Dictionary Engine — 111,232 Ornagai EN↔MY entries from cached TSV.gz */
import type { DictEntryResult, DictPackInfo } from "../types/studio";
import { withBase } from "./offlineWebPack";

interface WebDictRow {
  headword: string;
  headLower: string;
  reading: string;
  pos: string;
  definition: string;
  examples: string;
}

const ORNAGAI_WEB_URL = withBase("offline-data/ornagai-en-my.tsv.gz");

let cachedRows: WebDictRow[] | null = null;
let loadingPromise: Promise<WebDictRow[]> | null = null;

async function decompressGzipBuffer(buf: ArrayBuffer): Promise<string> {
  if (typeof DecompressionStream !== "undefined") {
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([buf]).stream().pipeThrough(ds);
    return await new Response(stream).text();
  }
  // Fallback: if browser auto-decompressed or doesn't support DecompressionStream
  return new TextDecoder("utf-8").decode(buf);
}

async function ensureWebDictLoaded(): Promise<WebDictRow[]> {
  if (cachedRows) return cachedRows;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      let resp: Response | undefined;
      if (typeof caches !== "undefined") {
        resp = (await caches.match(ORNAGAI_WEB_URL)) ?? undefined;
      }
      if (!resp) {
        resp = await fetch(ORNAGAI_WEB_URL);
      }
      if (!resp || !resp.ok) {
        return [];
      }
      const buf = await resp.arrayBuffer();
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
        };
      }
      rows.length = count;
      cachedRows = rows;
      return rows;
    } catch {
      return [];
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

export async function getWebDictionaryStatus(): Promise<DictPackInfo[]> {
  const count = cachedRows ? cachedRows.length : 111232;
  return [
    {
      id: "ornagai",
      title: "Ornagai English ↔ Myanmar (Offline Web Pack)",
      langPair: "EN ↔ MY",
      license: "Open Dictionary · Cached Offline in Browser",
      count,
    },
  ];
}

export async function lookupWebDictionary(
  query: string,
  pack: string = "all",
  limit = 24
): Promise<DictEntryResult[]> {
  if (pack !== "all" && pack !== "ornagai") {
    return [];
  }
  const clean = query.trim().toLowerCase();
  if (!clean) return [];

  const rows = await ensureWebDictLoaded();
  if (rows.length === 0) return [];

  const exact: WebDictRow[] = [];
  const prefix: WebDictRow[] = [];
  const contains: WebDictRow[] = [];
  const isMyanmarQuery = /[\u1000-\u109F]/.test(clean);

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.headLower === clean) {
      exact.push(r);
      if (exact.length >= limit) break;
    } else if (!isMyanmarQuery && r.headLower.startsWith(clean)) {
      if (prefix.length < limit) prefix.push(r);
    } else if (
      contains.length < limit &&
      (r.headLower.includes(clean) ||
        (isMyanmarQuery && r.definition.toLowerCase().includes(clean)))
    ) {
      contains.push(r);
    }
  }

  const merged = [...exact, ...prefix, ...contains].slice(0, limit);
  return merged.map((r) => ({
    packId: "ornagai",
    packTitle: "Ornagai EN↔MY (Offline Web)",
    langPair: "EN ↔ MY",
    headword: r.headword,
    reading: r.reading,
    pos: r.pos,
    definition: r.definition,
    examples: r.examples,
    synonyms: [],
  }));
}
