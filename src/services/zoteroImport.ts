/* Academic Research Importer: Zotero Local API (v7) + Native Offline RIS / BibTeX / CSL-JSON Parser
 * Enables seamless offline & local academic workflow with Zotero, Mendeley, EndNote, JSTOR & Google Scholar.
 */
import type { CslCitationItem } from "../types/studio";

type SupportedCslType = CslCitationItem["type"];

const RIS_TYPE_TO_CSL: Record<string, SupportedCslType> = {
  JOUR: "article-journal",
  BOOK: "book",
  CHAP: "chapter",
  CONF: "article-journal",
  CPAPER: "article-journal",
  THES: "report",
  RPRT: "report",
  NEWS: "article-journal",
  MAG: "article-journal",
  ELEC: "webpage",
  WEB: "webpage",
  LEGAL: "legislation",
  CASE: "legislation",
  GEN: "report",
};

function toSupportedCslType(raw?: string): SupportedCslType {
  if (
    raw === "article-journal" ||
    raw === "book" ||
    raw === "chapter" ||
    raw === "report" ||
    raw === "legislation" ||
    raw === "webpage"
  ) {
    return raw;
  }
  return "book";
}

function splitPersonName(raw: string): { given?: string; family?: string; literal?: string } {
  const clean = raw.trim();
  if (!clean) return { literal: "Unknown" };
  if (clean.includes(",")) {
    const [family, ...rest] = clean.split(",");
    return {
      family: family.trim(),
      given: rest.join(",").trim() || undefined,
    };
  }
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return {
      given: parts.slice(0, -1).join(" "),
      family: parts[parts.length - 1],
    };
  }
  return { literal: clean };
}

/**
 * Pure offline RIS (.ris) parser supporting Zotero, EndNote, Mendeley, JSTOR & Google Scholar exports.
 */
export function parseRisToCsl(risText: string): CslCitationItem[] {
  const lines = risText.replace(/\r\n?/g, "\n").split("\n");
  const records: CslCitationItem[] = [];

  let current: {
    type: string;
    title: string;
    authors: { given?: string; family?: string; literal?: string }[];
    editors: { given?: string; family?: string; literal?: string }[];
    container: string;
    publisher: string;
    year: number | null;
    volume: string;
    issue: string;
    sp: string;
    ep: string;
    doi: string;
    url: string;
  } | null = null;

  const flush = () => {
    if (!current || !current.title) {
      current = null;
      return;
    }
    const page =
      current.sp && current.ep
        ? `${current.sp}-${current.ep}`
        : current.sp || current.ep || undefined;
    const firstAuthor =
      current.authors[0]?.family || current.authors[0]?.literal || "ref";
    const idSlug = `${firstAuthor.toLowerCase().replace(/[^a-z0-9]+/g, "")}-${
      current.year ?? "nd"
    }-${records.length + 1}`;
    records.push({
      id: current.doi || `ris-${idSlug}`,
      type: RIS_TYPE_TO_CSL[current.type.toUpperCase()] || "article-journal",
      title: current.title,
      author: current.authors.length > 0 ? current.authors : undefined,
      editor: current.editors.length > 0 ? current.editors : undefined,
      "container-title": current.container || undefined,
      publisher: current.publisher || undefined,
      issued: current.year ? { "date-parts": [[current.year]] } : undefined,
      volume: current.volume || undefined,
      issue: current.issue || undefined,
      page,
      DOI: current.doi || undefined,
      URL: current.url || undefined,
    });
    current = null;
  };

  for (const rawLine of lines) {
    const m = /^([A-Z0-9]{2})\s{1,2}-\s*(.*)$/.exec(rawLine);
    if (!m) continue;
    const tag = m[1];
    const val = m[2].trim();

    if (tag === "TY") {
      flush();
      current = {
        type: val || "JOUR",
        title: "",
        authors: [],
        editors: [],
        container: "",
        publisher: "",
        year: null,
        volume: "",
        issue: "",
        sp: "",
        ep: "",
        doi: "",
        url: "",
      };
      continue;
    }
    if (!current) continue;
    if (tag === "ER") {
      flush();
      continue;
    }
    switch (tag) {
      case "TI":
      case "T1":
        if (!current.title) current.title = val;
        break;
      case "AU":
      case "A1":
        if (val) current.authors.push(splitPersonName(val));
        break;
      case "ED":
      case "A2":
        if (val) current.editors.push(splitPersonName(val));
        break;
      case "JO":
      case "JF":
      case "T2":
      case "BT":
        if (!current.container) current.container = val;
        break;
      case "PB":
        if (!current.publisher) current.publisher = val;
        break;
      case "PY":
      case "Y1":
      case "DA": {
        const ym = /(\d{4})/.exec(val);
        if (ym && !current.year) current.year = parseInt(ym[1], 10);
        break;
      }
      case "VL":
        current.volume = val;
        break;
      case "IS":
        current.issue = val;
        break;
      case "SP":
        current.sp = val;
        break;
      case "EP":
        current.ep = val;
        break;
      case "DO":
        current.doi = val.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
        break;
      case "UR":
      case "L2":
        if (!current.url) current.url = val;
        break;
      default:
        break;
    }
  }
  flush();
  return records;
}

export function looksLikeRis(text: string): boolean {
  return /^TY\s{1,2}-\s*[A-Z]{2,6}/m.test(text) && /^ER\s{1,2}-/m.test(text);
}

/**
 * Connect to Zotero 7's official local read-only HTTP API (http://127.0.0.1:23119)
 * when Zotero Desktop is running on the same computer.
 */
export async function fetchZoteroLocalLibrary(limit = 100): Promise<CslCitationItem[]> {
  const endpoint = `http://127.0.0.1:23119/api/users/0/items/top?format=csljson&limit=${limit}`;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = window.setTimeout(() => controller?.abort(), 3500);
  try {
    const res = await fetch(endpoint, {
      headers: { "Zotero-API-Version": "3" },
      signal: controller?.signal,
    });
    if (!res.ok) {
      throw new Error(`Zotero Local API returned HTTP ${res.status}`);
    }
    const payload = (await res.json()) as { items?: CslCitationItem[] } | CslCitationItem[];
    const list = Array.isArray(payload) ? payload : payload.items ?? [];
    return list
      .filter((item) => item && typeof item.title === "string" && item.title.trim().length > 0)
      .map((item, idx) => ({
        ...item,
        id: item.id || `zotero-${Date.now()}-${idx}`,
        type: toSupportedCslType(item.type),
      }));
  } finally {
    window.clearTimeout(timer);
  }
}

export function exportCitationsAsCslJson(citations: CslCitationItem[]): string {
  const cleaned = citations.map(({ rawText: _r, ...rest }) => rest);
  return JSON.stringify(cleaned, null, 2);
}
