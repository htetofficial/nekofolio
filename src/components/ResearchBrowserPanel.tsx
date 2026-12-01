import { useEffect, useState } from "react";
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
  HardDriveDownload,
  CheckCircle2,
  Trash2,
  FileText,
  AlertCircle,
} from "lucide-react";
import type { CslCitationItem } from "../types/studio";
import {
  studioDb,
  type OfflineResearchImageRecord,
} from "../persistence/incrementalStore";
import { emitCuteToast } from "./CuteFeedback";

interface ResearchImageHit {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  pageUrl: string;
  license: string;
  artist: string;
  sourceHost: string;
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

interface CleanArticleView {
  title: string;
  source: string;
  url: string;
  extract: string;
  thumbnail?: string;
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

/** Hosts known to send X-Frame-Options / CSP frame-ancestors blocking iframes */
const IFRAME_RESTRICTED_HOSTS = new Set([
  "arxiv.org",
  "openlibrary.org",
  "www.un.org",
  "www.who.int",
]);

function stripHtmlTags(s: string): string {
  return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url, { mode: "cors" });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    if (blob.size > 4_500_000) {
      // Keep IndexedDB & documents fast on iPad
      return null;
    }
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function ResearchBrowserPanel({
  initialQuery = "",
  onInsertImageHtml,
  onInsertText,
}: ResearchBrowserPanelProps) {
  const [tab, setTab] = useState<"images" | "info" | "reader">("images");
  const [imgSubView, setImgSubView] = useState<"search" | "offline">("search");
  const [query, setQuery] = useState(initialQuery);
  const [infoSource, setInfoSource] = useState<"wiki-en" | "wiki-my" | "crossref" | "books">("wiki-en");
  const [loading, setLoading] = useState(false);
  const [savingImgId, setSavingImgId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [images, setImages] = useState<ResearchImageHit[]>([]);
  const [offlineImages, setOfflineImages] = useState<OfflineResearchImageRecord[]>([]);
  const [infos, setInfos] = useState<ResearchInfoHit[]>([]);
  const [previewImg, setPreviewImg] = useState<ResearchImageHit | null>(null);

  const [readerUrl, setReaderUrl] = useState("https://en.m.wikipedia.org/wiki/Myanmar");
  const [readerInput, setReaderInput] = useState("https://en.m.wikipedia.org/wiki/Myanmar");
  const [readerMode, setReaderMode] = useState<"article" | "iframe">("article");
  const [readerArticle, setReaderArticle] = useState<CleanArticleView | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerBlockedMsg, setReaderBlockedMsg] = useState<string | null>(null);

  // Load saved offline images from IndexedDB on mount
  useEffect(() => {
    void studioDb.offlineImages
      .orderBy("savedAt")
      .reverse()
      .toArray()
      .then(setOfflineImages)
      .catch(() => undefined);
  }, []);

  const offlineMapByUrl = new Map(offlineImages.map((r) => [r.url, r]));

  const searchImages = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setImgSubView("search");
    setLoading(true);
    setErrorMsg(null);
    try {
      const api =
        `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*` +
        `&generator=search&gsrnamespace=6&gsrlimit=14&gsrsearch=${encodeURIComponent(clean)}` +
        `&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=640`;
      const res = await fetch(api);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid: number;
              title: string;
              imageinfo?: Array<{
                thumburl?: string;
                url?: string;
                descriptionurl?: string;
                width?: number;
                height?: number;
                extmetadata?: Record<string, { value?: string }>;
              }>;
            }
          >;
        };
      };
      const pages = Object.values(data.query?.pages || {});
      const hits: ResearchImageHit[] = [];
      for (const p of pages) {
        const info = p.imageinfo?.[0];
        const thumb = info?.thumburl || info?.url;
        if (!thumb || /\.(svg|ogg|ogv|webm|pdf|djvu|tif|tiff)$/i.test(info?.url || "")) continue;
        const meta = info?.extmetadata || {};
        hits.push({
          id: String(p.pageid),
          title: p.title.replace(/^File:/i, "").replace(/\.[^.]+$/, "").replace(/_/g, " "),
          thumbUrl: thumb,
          fullUrl: info?.thumburl || info?.url || thumb,
          pageUrl: info?.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,
          license: stripHtmlTags(meta.LicenseShortName?.value || "CC / Public Domain"),
          artist: stripHtmlTags(meta.Artist?.value || "Wikimedia Commons Contributor").slice(0, 72),
          sourceHost: "commons.wikimedia.org",
          width: info?.width,
          height: info?.height,
        });
      }
      setImages(hits);
      if (hits.length === 0) setErrorMsg("No matching open-license images found. Try another keyword.");
    } catch (err) {
      setErrorMsg(
        `Image search needs an active internet connection — switch to "Saved Offline (${offlineImages.length})" to use cached local images (${err instanceof Error ? err.message : "offline"}).`
      );
    } finally {
      setLoading(false);
    }
  };

  const searchInfo = async (q: string, src = infoSource) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      if (src === "wiki-en" || src === "wiki-my") {
        const host = src === "wiki-my" ? "my.wikipedia.org" : "en.wikipedia.org";
        const api =
          `https://${host}/w/api.php?action=query&list=search&format=json&origin=*` +
          `&srlimit=8&srsearch=${encodeURIComponent(clean)}`;
        const res = await fetch(api);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          query?: { search?: Array<{ pageid: number; title: string; snippet: string }> };
        };
        const hits: ResearchInfoHit[] = (data.query?.search || []).map((item) => ({
          id: `${src}-${item.pageid}`,
          title: item.title,
          snippet: stripHtmlTags(item.snippet),
          url: `https://${host.replace(".wikipedia", ".m.wikipedia")}/wiki/${encodeURIComponent(
            item.title.replace(/\s+/g, "_")
          )}`,
          source: src === "wiki-my" ? "Myanmar Wikipedia" : "Wikipedia (EN)",
        }));
        setInfos(hits);
        if (hits.length === 0) setErrorMsg("No encyclopedia articles found for this query.");
      } else if (src === "crossref") {
        const res = await fetch(
          `https://api.crossref.org/works?query=${encodeURIComponent(clean)}&rows=8`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          message?: {
            items?: Array<{
              DOI?: string;
              title?: string[];
              author?: Array<{ given?: string; family?: string }>;
              "container-title"?: string[];
              issued?: { "date-parts"?: number[][] };
              URL?: string;
            }>;
          };
        };
        const hits: ResearchInfoHit[] = (data.message?.items || []).map((w, idx) => {
          const auth = (w.author || [])
            .slice(0, 3)
            .map((a) => `${a.given || ""} ${a.family || ""}`.trim())
            .filter(Boolean)
            .join(", ");
          const yr = w.issued?.["date-parts"]?.[0]?.[0]
            ? String(w.issued["date-parts"][0][0])
            : "";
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

  /** Clean Reader Fallback: extracts structured readable article text even when iframes are blocked */
  const loadCleanReaderArticle = async (targetUrl: string) => {
    setReaderLoading(true);
    setReaderArticle(null);
    try {
      const parsed = new URL(targetUrl);
      const host = parsed.hostname.toLowerCase();
      if (host.endsWith("wikipedia.org") || host.endsWith("wiktionary.org") || host.endsWith("wikisource.org")) {
        const apiHost = host.replace(".m.", ".");
        const rawSlug = decodeURIComponent(parsed.pathname.replace(/^\/wiki\//i, ""));
        const searchQ = parsed.searchParams.get("search");
        const titleParam = searchQ || rawSlug || "Myanmar";
        const summaryRes = await fetch(
          `https://${apiHost}/api/rest_v1/page/summary/${encodeURIComponent(titleParam)}`
        );
        if (summaryRes.ok) {
          const sum = (await summaryRes.json()) as {
            title?: string;
            extract?: string;
            thumbnail?: { source?: string };
            content_urls?: { desktop?: { page?: string } };
          };
          setReaderArticle({
            title: sum.title || titleParam,
            source: apiHost,
            url: sum.content_urls?.desktop?.page || targetUrl,
            extract: sum.extract || "No summary available.",
            thumbnail: sum.thumbnail?.source,
          });
          return;
        }
      }
      if (host === "openlibrary.org") {
        const jsonUrl = targetUrl.endsWith(".json") ? targetUrl : `${targetUrl}.json`;
        const olRes = await fetch(jsonUrl);
        if (olRes.ok) {
          const ol = (await olRes.json()) as {
            title?: string;
            description?: string | { value?: string };
          };
          const desc =
            typeof ol.description === "string"
              ? ol.description
              : ol.description?.value || "Open Library bibliographic record.";
          setReaderArticle({
            title: ol.title || "Open Library Entry",
            source: "openlibrary.org",
            url: targetUrl,
            extract: desc,
          });
          return;
        }
      }
      // Graceful fallback card for iframe-restricted sites (ArXiv, UN, WHO, etc.)
      setReaderArticle({
        title: parsed.pathname.split("/").filter(Boolean).pop() || host,
        source: host,
        url: targetUrl,
        extract:
          `${host} enforces browser iframe security headers (X-Frame-Options / CSP) that block embedded webviews. Use "Open in External Tab" below to read the full page safely, or search this topic in the "Info & Wiki" tab for instant citations & summaries.`,
      });
    } catch {
      setReaderArticle({
        title: "Offline / Direct Extract Unavailable",
        source: "Safe Reader",
        url: targetUrl,
        extract:
          "Could not fetch live preview (offline or blocked by site CORS). You can still open the link externally or switch to Live Frame.",
      });
    } finally {
      setReaderLoading(false);
    }
  };

  useEffect(() => {
    if (tab === "reader" && readerMode === "article") {
      void loadCleanReaderArticle(readerUrl);
    }
  }, [tab, readerMode, readerUrl]);

  const handleNavigateReader = (rawUrl: string) => {
    setReaderBlockedMsg(null);
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      const target = `https://en.m.wikipedia.org/wiki/${encodeURIComponent(trimmed.replace(/\s+/g, "_"))}`;
      setReaderUrl(target);
      setReaderInput(target);
      setReaderMode("article");
      return;
    }
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      if (!ALLOWED_READER_HOSTS.has(host)) {
        setReaderBlockedMsg(
          `Blocked "${parsed.hostname}" — Built-in Research Browser is strictly for Images & Information Search (Wikipedia, Wikimedia Commons, ArXiv, OpenLibrary, UN, WHO) only.`
        );
        return;
      }
      setReaderUrl(parsed.toString());
      setReaderInput(parsed.toString());
      // Auto-select Clean Reader fallback if the host blocks iframes
      if (IFRAME_RESTRICTED_HOSTS.has(host)) {
        setReaderMode("article");
      }
    } catch {
      setReaderBlockedMsg("Enter a valid research URL or keyword.");
    }
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "images") void searchImages(query);
    else if (tab === "info") void searchInfo(query);
    else handleNavigateReader(readerInput);
  };

  const handleSaveImageOffline = async (img: ResearchImageHit): Promise<string | null> => {
    const existing = offlineMapByUrl.get(img.fullUrl);
    if (existing) {
      emitCuteToast("info", "Image is already saved offline ✓");
      return existing.dataUrl;
    }
    setSavingImgId(img.id);
    try {
      const dataUrl = await fetchImageAsDataUrl(img.fullUrl);
      if (!dataUrl) {
        emitCuteToast("info", "Could not download offline copy (CORS/size limit)");
        return null;
      }
      const record: OfflineResearchImageRecord = {
        id: `img-${img.id}-${Date.now().toString(36)}`,
        url: img.fullUrl,
        title: img.title,
        author: img.artist,
        license: img.license,
        source: img.sourceHost,
        dataUrl,
        savedAt: Date.now(),
      };
      await studioDb.offlineImages.put(record);
      setOfflineImages((prev) => [record, ...prev.filter((r) => r.url !== record.url)]);
      emitCuteToast("success", `Saved "${img.title}" offline to Local Library ✓`);
      return dataUrl;
    } finally {
      setSavingImgId(null);
    }
  };

  const handleDeleteOfflineImage = async (id: string) => {
    try {
      await studioDb.offlineImages.delete(id);
      setOfflineImages((prev) => prev.filter((r) => r.id !== id));
      emitCuteToast("info", "Removed image from Offline Library");
    } catch {
      // ignore
    }
  };

  const handleInsertImg = async (img: ResearchImageHit, forceLocalEmbed = true) => {
    const safeAlt = img.title.replace(/"/g, "&quot;");
    const safeCredit = `${img.artist} · ${img.license} · ${img.sourceHost}`.replace(/</g, "&lt;");
    let srcToInsert = offlineMapByUrl.get(img.fullUrl)?.dataUrl || "";
    if (!srcToInsert && forceLocalEmbed) {
      srcToInsert = (await handleSaveImageOffline(img)) || img.fullUrl;
    }
    if (!srcToInsert) srcToInsert = img.fullUrl;
    const isOfflineEmbedded = srcToInsert.startsWith("data:");
    onInsertImageHtml(
      `<p><img src="${srcToInsert}" alt="${safeAlt}" style="max-width:100%;height:auto;border-radius:8px;display:block;margin:10px auto" /></p><p style="text-align:center;font-size:12.5px;color:#64748b"><em>${safeAlt} — ${safeCredit}</em></p>`
    );
    emitCuteToast(
      "success",
      isOfflineEmbedded
        ? "Inserted image (Embedded Offline Asset ✓) + attribution"
        : "Inserted image URL + license attribution ✓"
    );
  };

  const handleInsertOfflineRecord = (rec: OfflineResearchImageRecord) => {
    const safeAlt = rec.title.replace(/"/g, "&quot;");
    const safeCredit = `${rec.author} · ${rec.license} · ${rec.source}`.replace(/</g, "&lt;");
    onInsertImageHtml(
      `<p><img src="${rec.dataUrl}" alt="${safeAlt}" style="max-width:100%;height:auto;border-radius:8px;display:block;margin:10px auto" /></p><p style="text-align:center;font-size:12.5px;color:#64748b"><em>${safeAlt} — ${safeCredit}</em></p>`
    );
    emitCuteToast("success", "Inserted Offline Local Image + attribution ✓");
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

  const isCurrentReaderRestricted = (() => {
    try {
      return IFRAME_RESTRICTED_HOSTS.has(new URL(readerUrl).hostname.toLowerCase());
    } catch {
      return false;
    }
  })();

  return (
    <div className="nf-research-browser">
      <div className="nf-rb-policy">
        <ShieldCheck size={14} />
        <span>
          <strong>Images &amp; Info Search Only</strong> · ပုံနှင့် အချက်အလက်ရှာရန်သာ (Offline Image Cache ပါဝင်သည်)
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

      <form className="nf-rb-search-row" onSubmit={handleSubmitSearch}>
        <Search size={14} className="nf-rb-ico" />
        <input
          value={tab === "reader" ? readerInput : query}
          onChange={(e) =>
            tab === "reader" ? setReaderInput(e.target.value) : setQuery(e.target.value)
          }
          placeholder={
            tab === "images"
              ? "Search open-license images (e.g. Bagan, Lotus, Shan)…"
              : tab === "info"
              ? "Search Wikipedia (EN/MY), Papers, Books…"
              : "Enter topic or allowed reference URL (Wikipedia, ArXiv, UN)…"
          }
        />
        <button type="submit" className="primary-btn" disabled={loading || readerLoading}>
          {loading || readerLoading ? <Loader2 size={13} className="spin" /> : tab === "reader" ? "Go" : "Search"}
        </button>
      </form>

      {tab === "images" && (
        <div className="nf-rb-source-pills">
          <button
            type="button"
            className={imgSubView === "search" ? "active" : ""}
            onClick={() => setImgSubView("search")}
          >
            Wikimedia Search ({images.length})
          </button>
          <button
            type="button"
            className={imgSubView === "offline" ? "active" : ""}
            onClick={() => setImgSubView("offline")}
          >
            Saved Offline ({offlineImages.length})
          </button>
        </div>
      )}

      {tab === "info" && (
        <div className="nf-rb-source-pills">
          {(
            [
              ["wiki-en", "Wikipedia EN"],
              ["wiki-my", "မြန်မာ Wiki"],
              ["crossref", "Academic Papers"],
              ["books", "Open Library"],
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

      {tab === "reader" && (
        <div className="nf-rb-quick-chips">
          <button
            type="button"
            className={readerMode === "article" ? "active-chip" : ""}
            onClick={() => setReaderMode("article")}
            title="Clean Readable Summary (Never Blocked by Iframe Security)"
          >
            <FileText size={11} /> Clean Reader
          </button>
          <button
            type="button"
            className={readerMode === "iframe" ? "active-chip" : ""}
            onClick={() => setReaderMode("iframe")}
            title="Live Embedded Frame (for iframe-friendly wikis)"
          >
            <Globe size={11} /> Live Frame
          </button>
          <button
            type="button"
            onClick={() => handleNavigateReader("https://en.m.wikipedia.org/wiki/Myanmar")}
          >
            Wiki EN
          </button>
          <button
            type="button"
            onClick={() =>
              handleNavigateReader("https://my.m.wikipedia.org/wiki/%E1%80%99%E1%80%BC%E1%80%94%E1%80%BA%E1%80%99%E1%80%AC%E1%80%94%E1%80%AD%E1%80%AF%E1%80%84%E1%80%BA%E1%80%84%E1%80%B6")
            }
          >
            မြန်မာ Wiki
          </button>
          <button
            type="button"
            onClick={() => handleNavigateReader("https://commons.wikimedia.org/wiki/Main_Page")}
          >
            Commons
          </button>
          <button
            type="button"
            onClick={() => handleNavigateReader("https://openlibrary.org")}
          >
            Open Library
          </button>
        </div>
      )}

      {(errorMsg || readerBlockedMsg) && (
        <div className="nf-rb-alert">
          <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{readerBlockedMsg || errorMsg}</span>
        </div>
      )}

      <div className="nf-rb-body">
        {tab === "images" && imgSubView === "search" && (
          <>
            {images.length === 0 && !loading ? (
              <div className="nf-rb-empty">
                <p>
                  Search Wikimedia Commons for high-resolution CC / Public Domain images.
                  Click <strong>Insert</strong> to embed locally (works offline!) with automatic Author, License &amp; Source attribution.
                </p>
                <div className="nf-rb-quick-chips" style={{ justifyContent: "center", borderBottom: "none" }}>
                  {["Bagan Pagoda", "Shan Traditional Dress", "Lotus Flower", "Library Books"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setQuery(chip);
                        void searchImages(chip);
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="nf-rb-img-grid">
                {images.map((img) => {
                  const isSaved = offlineMapByUrl.has(img.fullUrl);
                  return (
                    <div key={img.id} className="nf-rb-img-card">
                      <button
                        type="button"
                        className="nf-rb-thumb-btn"
                        onClick={() => setPreviewImg(img)}
                        title="Preview full image & metadata"
                      >
                        <img src={img.thumbUrl} alt={img.title} loading="lazy" />
                        {isSaved && (
                          <span className="nf-rb-offline-tag">
                            <CheckCircle2 size={10} /> Offline
                          </span>
                        )}
                      </button>
                      <div className="nf-rb-img-meta">
                        <strong title={img.title}>{img.title}</strong>
                        <span title={img.artist}>Author: {img.artist}</span>
                        <span>
                          License: <b>{img.license}</b>
                          {img.width && img.height ? ` · ${img.width}×${img.height}` : ""}
                        </span>
                        <a
                          href={img.pageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="nf-rb-source-link"
                        >
                          Source: {img.sourceHost} <ExternalLink size={10} />
                        </a>
                      </div>
                      <div className="nf-rb-img-actions">
                        <button
                          type="button"
                          className="nf-rb-act primary"
                          disabled={savingImgId === img.id}
                          onClick={() => void handleInsertImg(img, true)}
                          title="Embed as local offline image + insert attribution"
                        >
                          {savingImgId === img.id ? (
                            <Loader2 size={11} className="spin" />
                          ) : (
                            <Plus size={11} />
                          )}{" "}
                          Insert
                        </button>
                        <button
                          type="button"
                          className="nf-rb-act"
                          disabled={savingImgId === img.id}
                          onClick={() => void handleSaveImageOffline(img)}
                          title="Save locally in IndexedDB for offline use"
                        >
                          <HardDriveDownload size={11} /> {isSaved ? "Saved" : "Offline"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === "images" && imgSubView === "offline" && (
          <>
            {offlineImages.length === 0 ? (
              <div className="nf-rb-empty">
                No offline images saved yet. Search any image and click <strong>Offline</strong> or <strong>Insert</strong> to store a local copy in IndexedDB so your document images always render even without internet!
              </div>
            ) : (
              <div className="nf-rb-img-grid">
                {offlineImages.map((rec) => (
                  <div key={rec.id} className="nf-rb-img-card">
                    <div className="nf-rb-thumb-btn" style={{ cursor: "default" }}>
                      <img src={rec.dataUrl} alt={rec.title} />
                      <span className="nf-rb-offline-tag">
                        <CheckCircle2 size={10} /> Local Asset
                      </span>
                    </div>
                    <div className="nf-rb-img-meta">
                      <strong title={rec.title}>{rec.title}</strong>
                      <span>Author: {rec.author}</span>
                      <span>
                        License: <b>{rec.license}</b> · {rec.source}
                      </span>
                    </div>
                    <div className="nf-rb-img-actions">
                      <button
                        type="button"
                        className="nf-rb-act primary"
                        onClick={() => handleInsertOfflineRecord(rec)}
                      >
                        <Plus size={11} /> Insert
                      </button>
                      <button
                        type="button"
                        className="nf-rb-act"
                        onClick={() => void handleDeleteOfflineImage(rec.id)}
                        title="Remove from offline library"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "info" && (
          <>
            {infos.length === 0 && !loading ? (
              <div className="nf-rb-empty">
                <p>
                  Search English Wikipedia, <strong>မြန်မာ Wikipedia</strong>, Crossref Academic Papers, or Open Library Books. Insert clean summaries or add sources directly to your Citations Library.
                </p>
                <div className="nf-rb-quick-chips" style={{ justifyContent: "center", borderBottom: "none" }}>
                  {["Bagan Empire", "မြန်မာစာပေ", "Myanmar Unicode", "Shan State"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setQuery(chip);
                        const nextSrc = /[\u1000-\u109F]/.test(chip) ? "wiki-my" : infoSource;
                        setInfoSource(nextSrc);
                        void searchInfo(chip, nextSrc);
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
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
                          onInsertText(`\n\n> **${item.title}** (${item.source}): ${item.snippet}\n> Source: ${item.url}\n\n`);
                          emitCuteToast("success", "Inserted research note ✓");
                        }}
                      >
                        <Plus size={11} /> Insert Note
                      </button>
                      <button
                        type="button"
                        className="nf-rb-act"
                        onClick={() => handleAddInfoCitation(item)}
                      >
                        <BookmarkPlus size={11} /> Cite
                      </button>
                      <button
                        type="button"
                        className="nf-rb-act"
                        onClick={() => {
                          void navigator.clipboard?.writeText(`${item.title} — ${item.snippet} (${item.url})`);
                          emitCuteToast("info", "Copied summary ✓");
                        }}
                      >
                        <Copy size={11} />
                      </button>
                      {item.url && (
                        <button
                          type="button"
                          className="nf-rb-act"
                          onClick={() => {
                            try {
                              const u = new URL(item.url);
                              if (ALLOWED_READER_HOSTS.has(u.hostname.toLowerCase())) {
                                setTab("reader");
                                handleNavigateReader(item.url);
                              } else {
                                window.open(item.url, "_blank", "noopener,noreferrer");
                              }
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          <ExternalLink size={11} /> Read
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "reader" && (
          <div className="nf-rb-reader-wrap">
            {readerMode === "article" ? (
              <div className="nf-rb-article-fallback">
                {readerLoading ? (
                  <div className="nf-rb-empty">
                    <Loader2 size={18} className="spin" /> Loading clean research view…
                  </div>
                ) : readerArticle ? (
                  <div className="nf-rb-article-card">
                    <div className="nf-rb-article-meta">
                      <span className="nf-rb-src-tag">{readerArticle.source}</span>
                      <a href={readerArticle.url} target="_blank" rel="noreferrer" className="nf-rb-source-link">
                        Open Original Page <ExternalLink size={11} />
                      </a>
                    </div>
                    <h4>{readerArticle.title}</h4>
                    {readerArticle.thumbnail && (
                      <img src={readerArticle.thumbnail} alt={readerArticle.title} className="nf-rb-article-thumb" />
                    )}
                    <p>{readerArticle.extract}</p>
                    <div className="nf-rb-info-actions">
                      <button
                        type="button"
                        className="nf-rb-act primary"
                        onClick={() => {
                          onInsertText(
                            `\n\n> **${readerArticle.title}** (${readerArticle.source}): ${readerArticle.extract}\n> Source: ${readerArticle.url}\n\n`
                          );
                          emitCuteToast("success", "Inserted article summary ✓");
                        }}
                      >
                        <Plus size={12} /> Insert into Document
                      </button>
                      <button
                        type="button"
                        className="nf-rb-act"
                        onClick={() =>
                          handleAddInfoCitation({
                            id: readerArticle.url,
                            title: readerArticle.title,
                            snippet: readerArticle.extract,
                            url: readerArticle.url,
                            source: readerArticle.source,
                          })
                        }
                      >
                        <BookmarkPlus size={12} /> Add Citation
                      </button>
                      {!isCurrentReaderRestricted && (
                        <button
                          type="button"
                          className="nf-rb-act"
                          onClick={() => setReaderMode("iframe")}
                        >
                          <Globe size={12} /> Switch to Live Frame
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div className="nf-rb-iframe-bar">
                  <span>
                    {isCurrentReaderRestricted
                      ? "This host may block iframes — use Clean Reader or Open Externally."
                      : "Sandboxed Read-Only Frame · Frame blank?"}
                  </span>
                  <div style={{ display: "inline-flex", gap: 6 }}>
                    <button type="button" className="nf-rb-act" onClick={() => setReaderMode("article")}>
                      Clean Reader
                    </button>
                    <a href={readerUrl} target="_blank" rel="noreferrer" className="nf-rb-act">
                      External <ExternalLink size={10} />
                    </a>
                  </div>
                </div>
                <iframe
                  title="NekoFolio Safe Research Reader"
                  src={readerUrl}
                  className="nf-rb-iframe"
                  sandbox="allow-same-origin allow-scripts allow-popups"
                  referrerPolicy="no-referrer"
                />
              </>
            )}
          </div>
        )}
      </div>

      <div className="nf-rb-foot">
        Images embedded offline via IndexedDB · Social, video &amp; shopping sites blocked.
      </div>

      {previewImg && (
        <div className="nf-rb-lightbox" onClick={() => setPreviewImg(null)}>
          <div className="nf-rb-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="nf-rb-lightbox-head">
              <strong>{previewImg.title}</strong>
              <button type="button" className="icon-btn" onClick={() => setPreviewImg(null)}>
                <X size={15} />
              </button>
            </div>
            <img src={previewImg.fullUrl} alt={previewImg.title} />
            <div className="nf-rb-lightbox-foot">
              <div>
                <div>
                  <strong>Author:</strong> {previewImg.artist} · <strong>License:</strong> {previewImg.license}
                </div>
                <div>
                  <strong>Source:</strong>{" "}
                  <a href={previewImg.pageUrl} target="_blank" rel="noreferrer">
                    {previewImg.sourceHost}
                  </a>
                  {previewImg.width && previewImg.height ? ` (${previewImg.width}×${previewImg.height}px)` : ""}
                </div>
              </div>
              <div style={{ display: "inline-flex", gap: 8 }}>
                <button
                  type="button"
                  className="nf-rb-act"
                  onClick={() => void handleSaveImageOffline(previewImg)}
                >
                  <HardDriveDownload size={13} /> Save Offline
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    void handleInsertImg(previewImg, true);
                    setPreviewImg(null);
                  }}
                >
                  <Plus size={13} /> Insert Offline Image
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
