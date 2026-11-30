import { useMemo, useRef, useState } from "react";
import { Cite, plugins } from "@citation-js/core";
import "@citation-js/plugin-bibtex";
import "@citation-js/plugin-csl";
import {
  BookMarked,
  PlusCircle,
  Copy,
  Check,
  Download,
  Globe,
  RefreshCw,
  Sparkles,
  Trash2,
  ScanSearch,
  Upload,
} from "lucide-react";
import {
  formatInlineCitation,
  looksLikeReferenceList,
  mergeCitationsUnique,
  parseReferenceListToCSL,
  scanInlineCitationsInText,
} from "../services/referenceParser";
import {
  exportCitationsAsCslJson,
  fetchZoteroLocalLibrary,
  looksLikeRis,
  parseRisToCsl,
} from "../services/zoteroImport";
import type { CslCitationItem } from "../types/studio";
import chicagoCsl from "../assets/csl/chicago-author-date.csl?raw";
import mlaCsl from "../assets/csl/modern-language-association.csl?raw";
import ieeeCsl from "../assets/csl/ieee.csl?raw";
import enUsLocale from "../assets/csl/locales-en-US.xml?raw";

const cslConfig = plugins.config.get("@csl") as {
  templates?: { add: (name: string, xml: string) => void };
  locales?: { add: (name: string, xml: string) => void };
};
cslConfig?.templates?.add("chicago", chicagoCsl);
cslConfig?.templates?.add("mla", mlaCsl);
cslConfig?.templates?.add("ieee", ieeeCsl);
cslConfig?.locales?.add("en-US", enUsLocale);

interface CitationPanelProps {
  citations: CslCitationItem[];
  activeMarkdown: string;
  onUpdateCitations: (items: CslCitationItem[]) => void;
  onInsertMarkdown: (snippet: string) => void;
}

type CitationStyle =
  | "apa"
  | "chicago"
  | "mla"
  | "ieee"
  | "vancouver"
  | "harvard1";

export function CitationPanel({
  citations,
  activeMarkdown,
  onUpdateCitations,
  onInsertMarkdown,
}: CitationPanelProps) {
  const [doiQuery, setDoiQuery] = useState("");
  const [fetchingDoi, setFetchingDoi] = useState(false);
  const [input, setInput] = useState("");
  const [filterText, setFilterText] = useState("");
  const [style, setStyle] = useState<CitationStyle>("apa");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [syncingZotero, setSyncingZotero] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const importRawReferences = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setError(null);
    setStatusMsg(null);

    // 0. Native offline RIS (.ris) parser (Zotero / EndNote / Mendeley / JSTOR)
    if (looksLikeRis(trimmed)) {
      const parsedRis = parseRisToCsl(trimmed);
      if (parsedRis.length > 0) {
        const { merged, addedCount } = mergeCitationsUnique(citations, parsedRis);
        onUpdateCitations(merged);
        setStatusMsg(
          `Imported ${parsedRis.length} RIS reference(s) (${addedCount} new saved).`
        );
        return;
      }
    }

    // 1. Try plain formatted Academic Reference List (APA / Chicago / Legal / DOI lines)
    if (
      looksLikeReferenceList(trimmed) ||
      (!trimmed.startsWith("@") &&
        !trimmed.startsWith("[") &&
        !trimmed.startsWith("{") &&
        /\(\d{4}[a-z]?\)\./.test(trimmed))
    ) {
      const parsed = parseReferenceListToCSL(trimmed);
      if (parsed.length > 0) {
        const { merged, addedCount } = mergeCitationsUnique(citations, parsed);
        onUpdateCitations(merged);
        setStatusMsg(
          `Auto-imported ${parsed.length} reference(s) (${addedCount} new saved).`
        );
        return;
      }
    }

    // 2. Fallback: BibTeX / RIS / CSL-JSON via citation-js
    try {
      const cite = new Cite(trimmed);
      const data = cite.data as CslCitationItem[];
      if (Array.isArray(data) && data.length > 0) {
        const normalized: CslCitationItem[] = data.map((d, idx) => ({
          ...d,
          id: d.id || `bib-${Date.now()}-${idx}`,
          type: d.type || "book",
          title: d.title || "Untitled",
        }));
        const { merged, addedCount } = mergeCitationsUnique(citations, normalized);
        onUpdateCitations(merged);
        setStatusMsg(`Imported ${addedCount} BibTeX/JSON reference(s).`);
        return;
      }
      setError("No valid references found in input.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Paste APA references (with Year), BibTeX, RIS, or CSL-JSON."
      );
    }
  };

  const handleFetchDoi = async () => {
    const clean = doiQuery
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
    if (!clean) return;
    setFetchingDoi(true);
    setError(null);
    try {
      const res = await fetch(
        `https://api.crossref.org/works/${encodeURIComponent(clean)}`
      );
      if (!res.ok) throw new Error(`Crossref returned ${res.status}`);
      const json = (await res.json()) as {
        message?: {
          title?: string[];
          author?: { given?: string; family?: string }[];
          "container-title"?: string[];
          issued?: { "date-parts"?: [[number]] };
          volume?: string;
          page?: string;
          DOI?: string;
        };
      };
      const m = json.message;
      if (!m) throw new Error("Empty Crossref response");
      const item: CslCitationItem = {
        id: m.DOI ?? clean,
        type: "article-journal",
        title: m.title?.[0] ?? "Untitled",
        author: (m.author ?? []).map((a) => ({
          given: a.given ?? "",
          family: a.family ?? "",
        })),
        "container-title": m["container-title"]?.[0] ?? "",
        issued: m.issued ?? { "date-parts": [[2024]] },
        volume: m.volume,
        page: m.page,
        DOI: m.DOI ?? clean,
      };
      const { merged } = mergeCitationsUnique(citations, [item]);
      onUpdateCitations(merged);
      setStatusMsg(`Fetched & added DOI: ${item.title}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        /load failed|failed to fetch|networkerror/i.test(msg)
          ? "Crossref DOI server နှင့် ချိတ်ဆက်မရပါ (Offline ဖြစ်နေ သို့မဟုတ် ကွန်ရက်ပြတ်တောက်နေပါသည်)။"
          : msg || "Could not fetch DOI from Crossref"
      );
    } finally {
      setFetchingDoi(false);
    }
  };

  const formattedBibliography = useMemo(() => {
    if (citations.length === 0) return "";
    try {
      const cslPayload = citations.map(({ rawText: _r, ...rest }) => rest);
      const cite = new Cite(cslPayload);
      return (
        cite.format("bibliography", {
          format: "text",
          template: style,
          lang: "en-US",
        }) as string
      ).trim();
    } catch {
      return citations.map((c) => c.rawText || c.title).join("\n\n");
    }
  }, [citations, style]);

  const filteredLibrary = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return citations;
    return citations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        JSON.stringify(c.author ?? c.editor ?? [])
          .toLowerCase()
          .includes(q) ||
        (c.rawText ?? "").toLowerCase().includes(q)
    );
  }, [citations, filterText]);

  const detectedInline = useMemo(
    () => scanInlineCitationsInText(activeMarkdown || "", citations),
    [activeMarkdown, citations]
  );

  const quickAddInlineSource = (authorKey: string, year: string) => {
    const newItem: CslCitationItem = {
      id: `${authorKey.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}`,
      type: "book",
      title: `Work by ${authorKey} (${year})`,
      author: [{ literal: authorKey }],
      issued: { "date-parts": [[parseInt(year, 10) || 2024]] },
      rawText: `${authorKey} (${year}).`,
    };
    const { merged } = mergeCitationsUnique(citations, [newItem]);
    onUpdateCitations(merged);
    setStatusMsg(`Added quick reference: ${authorKey} (${year})`);
  };

  const handleSyncZoteroLocal = async () => {
    setSyncingZotero(true);
    setError(null);
    setStatusMsg(null);
    try {
      const zItems = await fetchZoteroLocalLibrary(100);
      if (zItems.length === 0) {
        setStatusMsg("Connected to Zotero Local API — no top-level items found.");
      } else {
        const { merged, addedCount } = mergeCitationsUnique(citations, zItems);
        onUpdateCitations(merged);
        setStatusMsg(
          `Synced ${zItems.length} item(s) from local Zotero Desktop (${addedCount} new added) ✓`
        );
      }
    } catch {
      setError(
        "Zotero Desktop (127.0.0.1:23119) မတွေ့ပါ — Zotero 7 ကိုဖွင့်ပြီး Settings → Advanced → 'Allow other applications to communicate with Zotero' ဖွင့်ထားပါ (သို့) .ris / .bib / .json ဖိုင်ကို တိုက်ရိုက် Import လုပ်နိုင်ပါသည်။"
      );
    } finally {
      setSyncingZotero(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importRawReferences(text);
    } catch {
      setError("Could not read reference file.");
    }
    e.target.value = "";
  };

  const handleExportCslJson = () => {
    if (citations.length === 0) return;
    const blob = new Blob([exportCitationsAsCslJson(citations)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nekofolio-references.csl.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${citations.length} citation(s) as CSL-JSON ✓`);
  };

  const handleCopy = async () => {
    if (!formattedBibliography) return;
    await navigator.clipboard.writeText(formattedBibliography);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <BookMarked size={16} />
          <span>Citations ({citations.length})</span>
        </div>
        <button
          type="button"
          className="ribbon-pill-btn"
          onClick={() => importRawReferences(activeMarkdown)}
          title="Scan active document for reference lists"
        >
          <ScanSearch size={12} /> Scan Doc
        </button>
      </div>

      <div className="ai-controls">
        <label className="field-label">
          Paste Reference List (Auto-Import APA / BibTeX / DOI)
          <textarea
            className="cite-textarea"
            rows={5}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text/plain");
              if (pasted && /\(\d{4}[a-z]?\)\./.test(pasted)) {
                setTimeout(() => importRawReferences(pasted), 10);
              }
            }}
            placeholder="Paste one or many references here — e.g. Callahan, M. P. (2003). Making enemies... Automatically added to your Citations Library!"
          />
        </label>

        <div className="fi-btn-grid">
          <button
            type="button"
            className="primary-btn"
            onClick={() => importRawReferences(input)}
            disabled={!input.trim()}
          >
            <Sparkles size={13} /> Auto-Parse & Add
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setInput("");
              setStatusMsg(null);
              setError(null);
            }}
          >
            Clear Box
          </button>
        </div>

        <input
          ref={importFileRef}
          type="file"
          accept=".ris,.bib,.bibtex,.json,.txt"
          hidden
          onChange={handleImportFile}
        />

        <div className="fi-btn-grid">
          <button
            type="button"
            className="secondary-btn"
            onClick={() => void handleSyncZoteroLocal()}
            disabled={syncingZotero}
            title="Sync directly from running Zotero 7 Desktop app (localhost:23119)"
          >
            <RefreshCw size={12} className={syncingZotero ? "nf-spin" : ""} />{" "}
            {syncingZotero ? "Syncing…" : "Zotero Local"}
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => importFileRef.current?.click()}
            title="Import .ris, .bib, or .json (CSL-JSON) exported from Zotero, Mendeley, EndNote, or Scholar"
          >
            <Upload size={12} /> Import .RIS/.BIB
          </button>
        </div>

        {citations.length > 0 && (
          <button
            type="button"
            className="secondary-btn"
            style={{ width: "100%" }}
            onClick={handleExportCslJson}
          >
            <Download size={12} /> Export CSL-JSON Library ({citations.length})
          </button>
        )}

        <label className="field-label">
          Crossref DOI Lookup
          <div className="mm-input-row">
            <input
              className="text-input"
              type="text"
              value={doiQuery}
              onChange={(e) => setDoiQuery(e.target.value)}
              placeholder="e.g. 10.1080/00472336.2017.1297476"
            />
            <button
              type="button"
              className="secondary-btn"
              onClick={() => void handleFetchDoi()}
              disabled={fetchingDoi || !doiQuery.trim()}
            >
              <Globe size={13} /> {fetchingDoi ? "…" : "Fetch"}
            </button>
          </div>
        </label>

        <label className="field-label">
          Citation Style (CSL)
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as CitationStyle)}
          >
            <option value="apa">APA 7th Edition</option>
            <option value="chicago">Chicago (Author-Date)</option>
            <option value="mla">MLA</option>
            <option value="ieee">IEEE</option>
            <option value="vancouver">Vancouver</option>
            <option value="harvard1">Harvard</option>
          </select>
        </label>
      </div>

      {statusMsg && <div className="a11y-ok" style={{ margin: "0 12px 8px" }}>{statusMsg}</div>}
      {error && <div className="ai-error" style={{ margin: "0 12px 8px" }}>{error}</div>}

      {/* Inline Citations Detected in Active Manuscript */}
      <div className="cite-lib-section">
        <div className="cite-lib-head">
          <span>Inline Citations in Doc ({detectedInline.length})</span>
          <button
            type="button"
            className="ribbon-pill-btn active"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("inkwell:link-inline-citations", { detail: { style } })
              );
              setStatusMsg("Linked inline citations & refreshed references.");
            }}
            title="Auto-Link all (Author, Year) citations in active document"
          >
            Auto-Link All
          </button>
        </div>
        {detectedInline.length === 0 ? (
          <p className="empty-hint" style={{ margin: "4px 0 6px" }}>
            Write inline citations like <code>(Lieberman, 2003; Thant Myint-U, 2001)</code> to auto-detect &amp; link.
          </p>
        ) : (
          <div className="cite-lib-list" style={{ maxHeight: 130 }}>
            {detectedInline.map((grp, i) => (
              <div key={i} className="cite-item-card">
                <div className="cite-item-title">{grp.rawGroup}</div>
                <div className="cite-item-meta" style={{ flexWrap: "wrap", gap: 4 }}>
                  {grp.entries.map((ent, j) =>
                    ent.matched ? (
                      <span key={j} className="collab-badge connected">
                        Linked: {ent.entry.authorKey}, {ent.entry.year}
                      </span>
                    ) : (
                      <button
                        key={j}
                        type="button"
                        className="ribbon-pill-btn"
                        onClick={() => quickAddInlineSource(ent.entry.authorKey, ent.entry.year)}
                        title="Create quick CSL source entry for this inline citation"
                      >
                        + Add {ent.entry.authorKey} ({ent.entry.year})
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saved Citations Library */}
      {citations.length > 0 && (
        <div className="cite-lib-section">
          <div className="cite-lib-head">
            <span>Library ({citations.length})</span>
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => onUpdateCitations([])}
              title="Clear All Citations"
            >
              <Trash2 size={12} />
            </button>
          </div>
          <input
            className="text-input"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter saved citations…"
            style={{ marginBottom: 6 }}
          />
          <div className="cite-lib-list">
            {filteredLibrary.map((c) => {
              const inline = formatInlineCitation(c);
              return (
                <div key={c.id} className="cite-item-card">
                  <div className="cite-item-title">{c.title}</div>
                  <div className="cite-item-meta">
                    <span>{inline}</span>
                    <div className="diff-actions">
                      <button
                        type="button"
                        className="ribbon-pill-btn"
                        onClick={() => onInsertMarkdown(` ${inline}`)}
                        title="Insert Inline Citation at Cursor"
                      >
                        + Cite
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() =>
                          onUpdateCitations(citations.filter((x) => x.id !== c.id))
                        }
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {formattedBibliography && (
        <div className="diff-card">
          <div className="diff-header">
            <span>Formatted Bibliography ({style.toUpperCase()})</span>
            <div className="diff-actions">
              <button type="button" className="reject-btn" onClick={handleCopy}>
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                className="accept-btn"
                onClick={() =>
                  onInsertMarkdown(
                    `\n\n## References\n\n${formattedBibliography}\n`
                  )
                }
              >
                <PlusCircle size={12} /> Insert All
              </button>
            </div>
          </div>
          <div className="diff-body">{formattedBibliography}</div>
        </div>
      )}
    </aside>
  );
}
