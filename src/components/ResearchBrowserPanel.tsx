import { useState } from "react";
import {
  Search,
  Image as ImageIcon,
  BookOpen,
  Globe,
  ShieldCheck,
  Plus,
  Copy,
  ExternalLink,
  Loader2,
  BookmarkPlus,
  X,
} from "lucide-react";
import type { CslCitationItem } from "../types/studio";
import { emitCuteToast } from "./CuteFeedback";

interface ResearchImageHit {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  pageUrl: string;
  license: string;
  artist: string;
  width?: number;
  height?: number;
}

interface ResearchInfoHit {
  id: string;
  title: string;
  snippet: string;
  url: string;
  source: string;
  year?: string;
  authors?: string;
  doi?: string;
}

interface ResearchBrowserPanelProps {
  initialQuery?: string;
  onInsertImageHtml: (html: string) => void;
  onInsertText: (text: string) => void;
  onClose: () => void;
}

const ALLOWED_READER_HOSTS = new Set([
  "en.wikipedia.org",
  "en.m.wikipedia.org",
  "my.wikipedia.org",
  "my.m.wikipedia.org",
  "commons.wikimedia.org",
  "en.wiktionary.org",
  "en.wikisource.org",
  "arxiv.org",
  "openlibrary.org",
  "www.un.org",
  "www.who.int",
]);

function stripHtmlTags(s: string): string {
  return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

export function ResearchBrowserPanel({
  initialQuery = "",
  onInsertImageHtml,
  onInsertText,
  onClose,
}: ResearchBrowserPanelProps) {
  const [tab, setTab] = useState<"images" | "info" | "reader">("images");
  const [query, setQuery] = useState(initialQuery);
  const [infoSource, setInfoSource] = useState<"wiki-en" | "wiki-my" | "crossref" | "books">("wiki-en");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [images, setImages] = useState<ResearchImageHit[]>([]);
  const [infos, setInfos] = useState<ResearchInfoHit[]>([]);
  const [previewImg, setPreviewImg] = useState<ResearchImageHit | null>(null);
  const [readerUrl, setReaderUrl] = useState("https://en.m.wikipedia.org/wiki/Myanmar");
  const [readerInput, setReaderInput] = useState("https://en.m.wikipedia.org/wiki/Myanmar");
  const [readerBlockedMsg, setReaderBlockedMsg] = useState<string | null>(null);

  const searchImages = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const apiUrl =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          clean
        )}&gsrnamespace=6&gsrlimit=18&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=480&format=json&origin=*`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid: number;
              title: string;
              imageinfo?: Array<{
                url?: string;
                thumburl?: string;
                descriptionurl?: string;
                width?: number;
                height?: number;
                extmetadata?: {
                  LicenseShortName?: { value?: string };
                  Artist?: { value?: string };
                };
              }>;
            }
          >;
        };
      };
      const pages = Object.values(data.query?.pages || {});
      const parsed: ResearchImageHit[] = [];
      for (const p of pages) {
        const info = p.imageinfo?.[0];
        if (!info?.thumburl || !info?.url) continue;
        if (/\.(pdf|djvu|ogv|webm|ogg|mp3|wav)$/i.test(p.title)) continue;
        parsed.push({
          id: String(p.pageid),
          title: p.title.replace(/^File:/i, "").replace(/\.[^.]+$/, ""),
          thumbUrl: info.thumburl,
          fullUrl: info.thumburl || info.url,
          pageUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,
          license: stripHtmlTags(info.extmetadata?.LicenseShortName?.value || "Wikimedia CC"),
          artist: stripHtmlTags(info.extmetadata?.Artist?.value || "Wikimedia Commons"),
          width: info.width,
          height: info.height,
        });
      }
      setImages(parsed);
      if (parsed.length === 0) {
        setErrorMsg("No Creative Commons images matched. Try simpler English keywords (e.g. 'Bagan pagoda', 'solar system').");
      }
    } catch (err) {
      setErrorMsg(
        `Image search requires an active internet connection (${err instanceof Error ? err.message : "network error"}).`
      );
    } finally {
      setLoading(false);
    }
  };

  const searchInfo = async (q: string, source = infoSource) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      if (source === "wiki-en" || source === "wiki-my") {
        const lang = source === "wiki-my" ? "my" : "en";
        const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          clean
        )}&srlimit=10&utf8=1&format=json&origin=*`;
        const res = await fetch(apiUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          query?: { search?: Array<{ pageid: number; title: string; snippet: string }> };
        };
        const hits: ResearchInfoHit[] = (data.query?.search || []).map((item) => ({
          id: `wiki-${lang}-${item.pageid}`,
          title: item.title,
          snippet: stripHtmlTags(item.snippet),
          url: `https://${lang}.m.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
          source: lang === "my" ? "မြန်မာ ဝီကီပီးဒီးယား" : "Wikipedia (EN)",
        }));
        setInfos(hits);
        if (hits.length === 0) setErrorMsg("No encyclopedia articles found for this query.");
      } else if (source === "crossref") {
        const res = await fetch(
          `https://api.crossref.org/works?query=${encodeURIComponent(clean)}&rows=8`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          message?: {
            items?: Array<{
              DOI?: string;
              title?: string[];
              URL?: string;
              "container-title"?: string[];
              author?: Array<{ given?: string; family?: string }>;
              issued?: { "date-parts"?: number[][] };
            }>;
          };
        };
        const hits: ResearchInfoHit[] = (data.message?.items || []).map((w, idx) => {
          const auth = (w.author || [])
            .slice(0, 3)
            .map((a) => [a.given, a.family].filter(Boolean).join(" "))
            .join(", ");
          const yr = String(w.issued?.["date-parts"]?.[0]?.[0] || "");
          return {
            id: w.DOI || `cr-${idx}`,
            title: w.title?.[0] || "Untitled Paper",
            snippet: `${auth || "Unknown author"}${yr ? ` (${yr})` : ""} · ${
              w["container-title"]?.[0] || "Academic Publication"
            }${w.DOI ? ` · DOI: ${w.DOI}` : ""}`,
            url: w.URL || (w.DOI ? `https://doi.org/${w.DOI}` : ""),
            source: "Crossref Academic",
            year: yr,
            authors: auth,
            doi: w.DOI,
          };
        });
        setInfos(hits);
      } else {
        const res = await fetch(
          `https://openlibrary.org/search.json?q=${encodeURIComponent(clean)}&limit=8`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          docs?: Array<{
            key: string;
            title?: string;
            author_name?: string[];
            first_publish_year?: number;
          }>;
        };
        const hits: ResearchInfoHit[] = (data.docs || []).map((b) => ({
          id: b.key,
          title: b.title || "Untitled Book",
          snippet: `${(b.author_name || ["Unknown author"]).slice(0, 2).join(", ")}${
            b.first_publish_year ? ` (${b.first_publish_year})` : ""
          }`,
          url: `https://openlibrary.org${b.key}`,
          source: "Open Library",
          year: b.first_publish_year ? String(b.first_publish_year) : undefined,
          authors: (b.author_name || []).join(", "),
        }));
        setInfos(hits);
      }
    } catch (err) {
      setErrorMsg(
        `Info search requires an active internet connection (${err instanceof Error ? err.message : "network error"}).`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "images") void searchImages(query);
    else if (tab === "info") void searchInfo(query);
    else handleNavigateReader(readerInput);
  };

  const handleNavigateReader = (rawUrl: string) => {
    setReaderBlockedMsg(null);
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    // If user typed a keyword instead of a URL, open Wikipedia mobile cleanly
    if (!/^https?:\/\//i.test(trimmed)) {
      const target = `https://en.m.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(trimmed)}`;
      setReaderUrl(target);
      setReaderInput(target);
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (!ALLOWED_READER_HOSTS.has(parsed.hostname.toLowerCase())) {
        setReaderBlockedMsg(
          `Blocked "${parsed.hostname}" — Built-in Research Browser is strictly for Images & Information Search (Wikipedia, Wikimedia Commons, ArXiv, OpenLibrary, UN, WHO) only.`
        );
        return;
      }
      setReaderUrl(parsed.toString());
      setReaderInput(parsed.toString());
    } catch {
      setReaderBlockedMsg("Enter a valid research URL or keyword.");
    }
  };

  const handleInsertImg = (img: ResearchImageHit) => {
    const safeAlt = img.title.replace(/"/g, "&quot;");
    const safeCredit = `${img.artist} (${img.license})`.replace(/</g, "&lt;");
    onInsertImageHtml(
      `<p><img src="${img.fullUrl}" alt="${safeAlt}" style="max-width:100%;height:auto;border-radius:8px;display:block;margin:10px auto" /></p><p style="text-align:center;font-size:12px;color:#64748b"><em>${safeAlt} — ${safeCredit}</em></p>`
    );
    emitCuteToast("success", "Inserted image + license attribution ✓");
  };

  const handleAddInfoCitation = (item: ResearchInfoHit) => {
    const cite: CslCitationItem = {
      id: `res-${Date.now()}`,
      type: item.doi ? "article-journal" : item.source === "Open Library" ? "book" : "webpage",
      title: item.title,
      author: (item.authors || item.source).split(",").map((full) => {
        const parts = full.trim().split(/\s+/);
        return { family: parts.pop() || full.trim(), given: parts.join(" ") };
      }),
      issued: item.year ? { "date-parts": [[Number(item.year) || new Date().getFullYear()]] } : undefined,
      DOI: item.doi,
      URL: item.url,
    };
    window.dispatchEvent(new CustomEvent("inkwell:auto-add-citations", { detail: [cite] }));
    emitCuteToast("success", "Added source to Citations Library ✓");
  };

  return (
    <div className="nf-research-browser">
      <div className="nf-rb-policy">
        <ShieldCheck size={13} />
        <span>
          <strong>Images &amp; Info Search Only</strong> · ပုံနှင့် အချက်အလက်ရှာရန်သာ
        </span>
      </div>

      <div className="nf-rb-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "images"}
          className={tab === "images" ? "active" : ""}
          onClick={() => setTab("images")}
        >
          <ImageIcon size={13} /> Images
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "info"}
          className={tab === "info" ? "active" : ""}
          onClick={() => setTab("info")}
        >
          <BookOpen size={13} /> Info &amp; Wiki
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "reader"}
          className={tab === "reader" ? "active" : ""}
          onClick={() => setTab("reader")}
        >
          <Globe size={13} /> Safe Reader
        </button>
      </div>

      {tab !== "reader" ? (
        <form className="nf-rb-search-row" onSubmit={handleSubmitSearch}>
          <Search size={13} className="nf-rb-ico" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === "images"
                ? "Search free CC images (e.g. Bagan, nebula, lotus)…"
                : "Search Wikipedia, Myanmar Wiki, Papers, Books…"
            }
          />
          <button type="submit" className="primary-btn" disabled={loading || !query.trim()}>
            {loading ? <Loader2 size={13} className="spin" /> : "Search"}
          </button>
        </form>
      ) : (
        <form className="nf-rb-search-row" onSubmit={handleSubmitSearch}>
          <Globe size={13} className="nf-rb-ico" />
          <input
            type="text"
            value={readerInput}
            onChange={(e) => setReaderInput(e.target.value)}
            placeholder="Wikipedia / Wikimedia / ArXiv URL or topic…"
          />
          <button type="submit" className="primary-btn">
            Go
          </button>
        </form>
      )}

      {tab === "info" && (
        <div className="nf-rb-source-pills">
          {(
            [
              ["wiki-en", "Wikipedia EN"],
              ["wiki-my", "မြန်မာ Wiki"],
              ["crossref", "Academic Papers"],
              ["books", "Books"],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              className={infoSource === id ? "active" : ""}
              onClick={() => {
                setInfoSource(id);
                if (query.trim()) void searchInfo(query, id);
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
      )}

      {errorMsg && <div className="nf-rb-alert">{errorMsg}</div>}
      {readerBlockedMsg && <div className="nf-rb-alert">{readerBlockedMsg}</div>}

      <div className="nf-rb-body">
        {tab === "images" && (
          <>
            {images.length === 0 && !loading && (
              <div className="nf-rb-empty">
                <ImageIcon size={24} />
                <p>
                  Search millions of free Creative Commons &amp; Public Domain images from Wikimedia
                  Commons and insert them directly into your manuscript with automatic attribution.
                </p>
                <div className="nf-rb-quick-chips">
                  {["Bagan Myanmar", "Shan mountains", "Library books", "Botanical sketch"].map(
                    (s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setQuery(s);
                          void searchImages(s);
                        }}
                      >
                        {s}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
            <div className="nf-rb-img-grid">
              {images.map((img) => (
                <article key={img.id} className="nf-rb-img-card">
                  <button
                    type="button"
                    className="nf-rb-thumb-btn"
                    onClick={() => setPreviewImg(img)}
                    title="Preview full image"
                  >
                    <img src={img.thumbUrl} alt={img.title} loading="lazy" />
                  </button>
                  <div className="nf-rb-img-meta">
                    <strong title={img.title}>{img.title}</strong>
                    <small>{img.license}</small>
                  </div>
                  <div className="nf-rb-img-actions">
                    <button
                      type="button"
                      className="nf-rb-act primary"
                      onClick={() => handleInsertImg(img)}
                    >
                      <Plus size={12} /> Insert
                    </button>
                    <button
                      type="button"
                      className="nf-rb-act"
                      onClick={() => {
                        void navigator.clipboard?.writeText(img.fullUrl);
                        emitCuteToast("info", "Image URL copied");
                      }}
                      title="Copy image URL"
                    >
                      <Copy size={11} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === "info" && (
          <>
            {infos.length === 0 && !loading && (
              <div className="nf-rb-empty">
                <BookOpen size={24} />
                <p>
                  Look up verified facts from English &amp; Myanmar Wikipedia, Crossref academic
                  journals, and Open Library books — insert summaries or auto-cite in 1 click.
                </p>
                <div className="nf-rb-quick-chips">
                  {["Shan State", "မြန်မာစာပေ", "Unicode typography", "Academic writing"].map(
                    (s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          const nextSrc = /[\u1000-\u109F]/.test(s) ? "wiki-my" : infoSource;
                          setInfoSource(nextSrc);
                          setQuery(s);
                          void searchInfo(s, nextSrc);
                        }}
                      >
                        {s}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
            <div className="nf-rb-info-list">
              {infos.map((item) => (
                <article key={item.id} className="nf-rb-info-card">
                  <div className="nf-rb-info-head">
                    <strong>{item.title}</strong>
                    <span className="nf-rb-src-tag">{item.source}</span>
                  </div>
                  <p>{item.snippet}</p>
                  <div className="nf-rb-info-actions">
                    <button
                      type="button"
                      className="nf-rb-act primary"
                      onClick={() => {
                        onInsertText(`${item.title}: ${item.snippet} (${item.source})`);
                        emitCuteToast("success", "Inserted research note ✓");
                      }}
                    >
                      <Plus size={12} /> Insert Note
                    </button>
                    <button
                      type="button"
                      className="nf-rb-act"
                      onClick={() => handleAddInfoCitation(item)}
                    >
                      <BookmarkPlus size={12} /> Cite
                    </button>
                    {item.url && (
                      <button
                        type="button"
                        className="nf-rb-act"
                        onClick={() => {
                          setTab("reader");
                          handleNavigateReader(item.url);
                        }}
                        title="Open in Safe Reader"
                      >
                        <ExternalLink size={11} /> Read
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === "reader" && (
          <div className="nf-rb-reader-wrap">
            <div className="nf-rb-quick-chips" style={{ marginBottom: 6 }}>
              {[
                ["EN Wiki", "https://en.m.wikipedia.org/wiki/Main_Page"],
                ["မြန်မာ Wiki", "https://my.m.wikipedia.org/wiki/ဗဟိုစာမျက်နှာ"],
                ["Commons Images", "https://commons.wikimedia.org/wiki/Main_Page"],
                ["OpenLibrary", "https://openlibrary.org/"],
              ].map(([lbl, u]) => (
                <button key={lbl} type="button" onClick={() => handleNavigateReader(u)}>
                  {lbl}
                </button>
              ))}
            </div>
            <iframe
              title="NekoFolio Safe Research Reader"
              src={readerUrl}
              className="nf-rb-iframe"
              sandbox="allow-same-origin allow-scripts allow-forms"
              referrerPolicy="no-referrer"
            />
          </div>
        )}
      </div>

      {previewImg && (
        <div className="nf-rb-lightbox" onClick={() => setPreviewImg(null)}>
          <div className="nf-rb-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="nf-rb-lightbox-head">
              <strong>{previewImg.title}</strong>
              <button type="button" className="icon-btn" onClick={() => setPreviewImg(null)}>
                <X size={14} />
              </button>
            </div>
            <img src={previewImg.fullUrl} alt={previewImg.title} />
            <div className="nf-rb-lightbox-foot">
              <small>
                {previewImg.artist} · {previewImg.license}
                {previewImg.width && previewImg.height ? ` · ${previewImg.width}×${previewImg.height}` : ""}
              </small>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  handleInsertImg(previewImg);
                  setPreviewImg(null);
                }}
              >
                <Plus size={13} /> Insert Into Document
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="nf-rb-foot">
        <small>Safe Research Scope · No social media, video, or ad browsing</small>
        <button type="button" className="nf-rb-act" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
