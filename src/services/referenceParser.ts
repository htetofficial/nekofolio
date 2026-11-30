import type { CslAuthor, CslCitationItem } from "../types/studio";

const YEAR_MARKER_RE = /\((\d{4}[a-z]?)\)\./;
const MULTI_ENTRY_LINE_RE = /\(\d{4}[a-z]?\)\./g;

export function looksLikeReferenceList(text: string): boolean {
  const clean = text.replace(/\u00A0/g, " ");
  const matches = clean.match(MULTI_ENTRY_LINE_RE);
  if (matches && matches.length >= 2) return true;
  if (
    matches &&
    matches.length === 1 &&
    (clean.includes("doi.org/") || clean.includes("University Press") || clean.includes("Press."))
  ) {
    return true;
  }
  return false;
}

function parseAuthorsString(rawAuthors: string): {
  authors: CslAuthor[];
  isEditor: boolean;
} {
  let clean = rawAuthors.trim();
  let isEditor = false;
  if (/\(Eds?\.\)/i.test(clean)) {
    isEditor = true;
    clean = clean.replace(/\s*\(Eds?\.\)\.?\s*/gi, "").trim();
  }
  // Keep single-letter initial periods after a comma like "Cheesman, N." or "Callahan, M. P.",
  // while stripping trailing periods on institutional/non-inverted names like "Department of Population." or "Thant Myint-U."
  if (!/,\s*(?:[A-Z]\.\s*)+$/.test(clean)) {
    clean = clean.replace(/\.+$/, "").trim();
  }

  // Institutional / legal names or single non-inverted Burmese names without initials
  // e.g. "Burma Citizenship Law, Pyithu Hluttaw Law No. 4 of 1982", "Department of Population", "Thant Myint-U", "Transnational Institute"
  const hasInitials = /\b[A-Z]\./.test(clean);
  if (!clean.includes(",") || !hasInitials) {
    return { authors: [{ literal: clean }], isEditor };
  }

  // Split multiple academic authors formatted like "South, A., & Lall, M." or "Smith, J., Doe, R."
  const normalizedAmp = clean
    .replace(/\s*,\s*&\s*/g, " | ")
    .replace(/\s+&\s+/g, " | ")
    .replace(/\s+and\s+/g, " | ");

  // Also handle pairs like "Callahan, M. P." (kept together) vs "South, A., Lall, M." (split after initial period + comma)
  const segments = normalizedAmp
    .replace(/([A-Z]\.),\s*(?=[A-Z][^,]+,)/g, "$1 | ")
    .split(/\s*\|\s*/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const authors: CslAuthor[] = segments.map((seg) => {
    const commaIdx = seg.indexOf(",");
    if (commaIdx === -1) {
      return { literal: seg };
    }
    const family = seg.slice(0, commaIdx).trim();
    const given = seg.slice(commaIdx + 1).trim();
    if (!given || given.length > 24 || /\d{3,}/.test(given)) {
      return { literal: seg };
    }
    return { family, given };
  });

  return { authors, isEditor };
}

function makeCitationId(
  authors: CslAuthor[],
  year: string,
  title: string
): string {
  const first = authors[0];
  const baseName = (first?.family || first?.literal || title || "ref")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const titleSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 10);
  return `${baseName || "ref"}-${year}-${titleSlug || "x"}`;
}

export function parseSingleReferenceLine(rawLine: string): CslCitationItem | null {
  const normalized = rawLine
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return null;

  const yearMatch = YEAR_MARKER_RE.exec(normalized);
  if (!yearMatch) return null;

  const yearStr = yearMatch[1];
  const yearNum = parseInt(yearStr, 10) || 2024;
  const authorsPart = normalized.slice(0, yearMatch.index).trim();
  let rest = normalized.slice(yearMatch.index + yearMatch[0].length).trim();

  if (!authorsPart || !rest) return null;

  // Extract DOI or URL at the end
  let doi: string | undefined;
  let url: string | undefined;
  const doiMatch = /(https?:\/\/(?:dx\.)?doi\.org\/([^\s]+))/i.exec(rest);
  if (doiMatch) {
    doi = doiMatch[2].replace(/\.$/, "");
    url = doiMatch[1].replace(/\.$/, "");
    rest = rest.replace(doiMatch[0], "").trim();
  } else {
    const urlMatch = /(https?:\/\/[^\s]+)/i.exec(rest);
    if (urlMatch) {
      url = urlMatch[1].replace(/\.$/, "");
      rest = rest.replace(urlMatch[0], "").trim();
    }
  }
  rest = rest.replace(/\.+$/, "").trim();

  const { authors, isEditor } = parseAuthorsString(authorsPart);

  // Split remaining text into sentence segments carefully without breaking initials / abbreviations like "No. 4" or "Ed." or "c. 800" or "2nd ed."
  const sentences = rest
    .split(/\.\s+(?=[A-Z\d])/)
    .map((s) => s.trim())
    .filter(Boolean);

  let title = rest;
  let containerTitle: string | undefined;
  let publisher: string | undefined;
  let volume: string | undefined;
  let issue: string | undefined;
  let page: string | undefined;
  let type: CslCitationItem["type"] = "book";

  if (sentences.length >= 2) {
    // Handle patterns like "2nd ed." attached after title ("...politics of ethnicity (2nd ed.). Zed Books") -> already merged or split right before Publisher
    const lastSeg = sentences[sentences.length - 1];
    const inMatch = /^In\s+(.+)$/i.exec(sentences[1]);

    // Case 1: Journal Article: Title. Journal Name, 47(3), 461-483
    const journalRe = /^(.+?),\s*(\d+)(?:\(([^)]+)\))?,\s*([0-9]+[\u2013\u2014\-–—][0-9]+|[0-9]+)$/;
    const jMatch = journalRe.exec(lastSeg);

    if (jMatch) {
      type = "article-journal";
      title = sentences.slice(0, sentences.length - 1).join(". ");
      containerTitle = jMatch[1].trim();
      volume = jMatch[2].trim();
      if (jMatch[3]) issue = jMatch[3].trim();
      page = jMatch[4].trim();
    } else if (inMatch) {
      // Case 2: Chapter / Encyclopedia entry: "Title. In Oxford Research Encyclopedia... . Oxford University Press"
      type = "chapter";
      title = sentences[0];
      containerTitle = inMatch[1].trim();
      if (sentences.length >= 3) {
        publisher = sentences.slice(2).join(". ");
      }
    } else {
      // Case 3: Book or Report: "Title. Publisher"
      publisher = lastSeg;
      title = sentences.slice(0, sentences.length - 1).join(". ");
      if (url && !publisher.toLowerCase().includes("press") && /briefing|report/i.test(rest)) {
        type = "report";
      }
    }
  } else {
    // E.g. Legislation: "Burma Citizenship Law... (1982). Socialist Republic of the Union of Burma."
    if (/law/i.test(authorsPart)) {
      type = "legislation";
      title = authorsPart;
      publisher = rest;
    } else if (url) {
      type = "report";
      title = rest;
    } else {
      publisher = rest;
      title = rest;
    }
  }

  return {
    id: makeCitationId(authors, yearStr, title),
    type,
    title,
    ...(isEditor ? { editor: authors, author: authors } : { author: authors }),
    ...(containerTitle ? { "container-title": containerTitle } : {}),
    ...(publisher ? { publisher } : {}),
    ...(volume ? { volume } : {}),
    ...(issue ? { issue } : {}),
    ...(page ? { page } : {}),
    ...(doi ? { DOI: doi } : {}),
    ...(url ? { URL: url } : {}),
    issued: { "date-parts": [[yearNum]] },
    rawText: normalized,
  };
}

/**
 * Splits a multi-line pasted reference block into clean individual references
 * and converts all of them to CSL-JSON entries.
 */
export function parseReferenceListToCSL(rawText: string): CslCitationItem[] {
  const clean = rawText.replace(/\r\n/g, "\n").replace(/\u00A0/g, " ");
  const rawLines = clean
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Combine wrapped continuation lines that belong to the previous citation
  const entries: string[] = [];
  for (const line of rawLines) {
    if (YEAR_MARKER_RE.test(line) || entries.length === 0) {
      entries.push(line);
    } else {
      entries[entries.length - 1] = `${entries[entries.length - 1]} ${line}`;
    }
  }

  const parsed: CslCitationItem[] = [];
  for (const entry of entries) {
    const item = parseSingleReferenceLine(entry);
    if (item) parsed.push(item);
  }
  return parsed;
}

export function formatInlineCitation(item: CslCitationItem): string {
  const year = item.issued?.["date-parts"]?.[0]?.[0] ?? "n.d.";
  const authors = item.author ?? item.editor ?? [];
  if (authors.length === 0) return `(${item.title.slice(0, 24)}, ${year})`;
  const first = authors[0];
  const name0 = first.family || first.literal || "Anon.";
  if (authors.length === 1) return `(${name0}, ${year})`;
  if (authors.length === 2) {
    const second = authors[1];
    const name1 = second.family || second.literal || "";
    return `(${name0} & ${name1}, ${year})`;
  }
  return `(${name0} et al., ${year})`;
}

export function mergeCitationsUnique(
  existing: CslCitationItem[],
  incoming: CslCitationItem[]
): { merged: CslCitationItem[]; addedCount: number } {
  const byId = new Map<string, CslCitationItem>();
  for (const e of existing) {
    byId.set(e.id, e);
  }
  let addedCount = 0;
  for (const item of incoming) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
      addedCount++;
    }
  }
  return { merged: Array.from(byId.values()), addedCount };
}

export interface ParsedInlineEntry {
  raw: string;
  authorKey: string;
  year: string;
  locator?: string;
}

export interface InlineCiteMatch {
  rawGroup: string;
  entries: {
    entry: ParsedInlineEntry;
    matched: CslCitationItem | null;
  }[];
}

export function getCitationAuthorLabel(item: CslCitationItem): string {
  const authors = item.author ?? item.editor ?? [];
  if (authors.length === 0) return item.title.slice(0, 26);
  const a0 = authors[0].family || authors[0].literal || "Anon.";
  if (authors.length === 1) return a0;
  if (authors.length === 2) {
    const a1 = authors[1].family || authors[1].literal || "";
    return `${a0} & ${a1}`;
  }
  return `${a0} et al.`;
}

export function getCitationYear(item: CslCitationItem): string {
  const y = item.issued?.["date-parts"]?.[0]?.[0];
  return y !== undefined ? String(y) : "n.d.";
}

export function parseParentheticalCitationEntries(inner: string): ParsedInlineEntry[] {
  const parts = inner
    .split(/\s*;\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const entries: ParsedInlineEntry[] = [];
  for (const p of parts) {
    const m = /^(.+?),\s*((?:1\d{3}|20\d{2}|n\.d\.)[a-z]?)(?:,\s*(p{1,2}\.?\s*[\d\u2013\-–]+.*))?$/i.exec(p);
    if (!m) continue;
    entries.push({
      raw: p,
      authorKey: m[1].replace(/^(?:see|cf\.?|e\.g\.?,?)\s+/i, "").trim(),
      year: m[2].trim(),
      locator: m[3]?.trim(),
    });
  }
  return entries;
}

export function matchInlineCitationItem(
  authorKey: string,
  year: string,
  library: CslCitationItem[]
): CslCitationItem | null {
  const normA = authorKey.toLowerCase().replace(/\s+et\s+al\.?/i, "").replace(/[^\w\u1000-\u109F-]+/g, " ").trim();
  const yearPrefix = year.replace(/[a-z]$/i, "");
  if (!normA) return null;

  for (const item of library) {
    const itemYear = getCitationYear(item);
    if (yearPrefix !== "n.d." && itemYear !== year && itemYear !== yearPrefix) {
      continue;
    }
    const candidates: string[] = [item.title, item.rawText ?? ""];
    for (const a of [...(item.author ?? []), ...(item.editor ?? [])]) {
      if (a.family) candidates.push(a.family);
      if (a.literal) candidates.push(a.literal);
    }
    const combined = candidates.join(" ").toLowerCase();
    if (combined.includes(normA)) {
      return item;
    }
    // Check token subset match (handles "Smith & Doe" vs "Smith", or "Burma Citizenship Law" -> "Burma Citizenship Law...")
    const tokens = normA.split(/\s+/).filter((t) => t.length >= 3);
    if (tokens.length > 0 && tokens.every((t) => combined.includes(t))) {
      return item;
    }
  }
  return null;
}

export function scanInlineCitationsInText(
  text: string,
  library: CslCitationItem[]
): InlineCiteMatch[] {
  const results: InlineCiteMatch[] = [];
  const seen = new Set<string>();
  const re = /\(([^()]{3,140}?(?:1\d{3}|20\d{2}|n\.d\.)[a-z]?(?:\s*[,;][^()]{0,80})?)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const inner = m[1];
    const entries = parseParentheticalCitationEntries(inner);
    if (entries.length === 0) continue;
    const rawGroup = m[0];
    if (seen.has(rawGroup)) continue;
    seen.add(rawGroup);
    results.push({
      rawGroup,
      entries: entries.map((entry) => ({
        entry,
        matched: matchInlineCitationItem(entry.authorKey, entry.year, library),
      })),
    });
  }
  return results;
}

function escapeCiteAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Safely wraps plain-text parenthetical citations like `(Lieberman, 2003; Thant Myint-U, 2001)`
 * inside HTML text nodes without corrupting existing tags or double-wrapping linked citations.
 */
export function linkInlineCitationsInHtml(
  html: string,
  library: CslCitationItem[]
): { html: string; matchedIds: string[]; unmatchedRefs: string[] } {
  if (typeof DOMParser === "undefined" || !html) {
    return { html, matchedIds: [], unmatchedRefs: [] };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const matchedIds = new Set<string>();
  const unmatchedRefs = new Set<string>();
  const re = /\(([^()]{3,140}?(?:1\d{3}|20\d{2}|n\.d\.)[a-z]?(?:\s*[,;][^()]{0,80})?)\)/gi;

  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (
        el.hasAttribute("data-cite-ids") ||
        el.classList.contains("inline-cite-link") ||
        el.classList.contains("inline-cite-pending") ||
        /^(A|CODE|PRE|SCRIPT|STYLE|SVG)$/i.test(el.tagName)
      ) {
        if (el.hasAttribute("data-cite-ids")) {
          for (const cid of (el.getAttribute("data-cite-ids") || "").split(",")) {
            if (cid) matchedIds.add(cid);
          }
        }
        return;
      }
      for (const ch of Array.from(el.childNodes)) {
        walk(ch);
      }
      return;
    }

    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent || "";
      re.lastIndex = 0;
      if (!re.test(txt)) return;
      re.lastIndex = 0;

      const frag = doc.createDocumentFragment();
      let lastIdx = 0;
      let match: RegExpExecArray | null;
      let changed = false;

      while ((match = re.exec(txt)) !== null) {
        const entries = parseParentheticalCitationEntries(match[1]);
        if (entries.length === 0) continue;
        changed = true;
        if (match.index > lastIdx) {
          frag.appendChild(doc.createTextNode(txt.slice(lastIdx, match.index)));
        }
        const resolved = entries.map((e) => ({
          entry: e,
          item: matchInlineCitationItem(e.authorKey, e.year, library),
        }));
        const hitIds = resolved
          .map((r) => r.item?.id)
          .filter((x): x is string => Boolean(x));
        for (const id of hitIds) matchedIds.add(id);
        for (const r of resolved) {
          if (!r.item) unmatchedRefs.add(`${r.entry.authorKey} (${r.entry.year})`);
        }

        const span = doc.createElement("span");
        if (hitIds.length > 0) {
          span.className = "inline-cite-link";
          span.setAttribute("data-cite-ids", hitIds.join(","));
          const preview = resolved
            .map((r) =>
              r.item
                ? `${getCitationAuthorLabel(r.item)} (${getCitationYear(r.item)}): ${r.item.title}`
                : `Unmatched: ${r.entry.raw}`
            )
            .join(" | ");
          span.setAttribute("title", preview);
        } else {
          span.className = "inline-cite-pending";
          span.setAttribute("data-cite-raw", match[1]);
          span.setAttribute("title", "Unlinked citation — click to link or add reference");
        }
        span.textContent = match[0];
        frag.appendChild(span);
        lastIdx = match.index + match[0].length;
      }

      if (!changed) return;
      if (lastIdx < txt.length) {
        frag.appendChild(doc.createTextNode(txt.slice(lastIdx)));
      }
      node.parentNode?.replaceChild(frag, node);
    }
  };

  walk(doc.body);
  // Also preserve reference lookup attrs on re-serialized output safely
  void escapeCiteAttr;
  return {
    html: doc.body.innerHTML,
    matchedIds: Array.from(matchedIds),
    unmatchedRefs: Array.from(unmatchedRefs),
  };
}

export function formatSimpleBibliographyLine(item: CslCitationItem): string {
  if (item.rawText && item.rawText.trim().length > 10) return item.rawText.trim();
  const authors = (item.author ?? item.editor ?? [])
    .map((a) => (a.family ? `${a.family}${a.given ? `, ${a.given}` : ""}` : a.literal || ""))
    .filter(Boolean)
    .join(", & ");
  const year = getCitationYear(item);
  const container = item["container-title"] ? ` *${item["container-title"]}*` : "";
  const volIssue = item.volume ? `, ${item.volume}${item.issue ? `(${item.issue})` : ""}` : "";
  const pages = item.page ? `, ${item.page}` : "";
  const pub = item.publisher ? ` ${item.publisher}.` : "";
  const doi = item.DOI ? ` https://doi.org/${item.DOI}` : item.URL ? ` ${item.URL}` : "";
  return `${authors || "Anonymous"} (${year}). ${item.title}.${container}${volIssue}${pages}.${pub}${doi}`.replace(/\.\./g, ".").trim();
}
