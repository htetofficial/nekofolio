import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Library,
  List,
  NotebookPen,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { FoliateViewElement } from "foliate-js/view.js";
import type { BookProject } from "../types/studio";
import { resolveDocHtml } from "../editor-core/documentModel";
import {
  studioDb,
  type NekoNoteRecord,
  type ReaderBookRecord,
} from "../persistence/incrementalStore";
import { safeLoadZipArchive, sanitizeDocumentHtml } from "../services/securityGuard";
import { buildValidEpub3File, escapeXmlText } from "../services/nekoEcosystem";
import { emitCuteToast } from "./CuteFeedback";

interface NekoReaderStudioProps {
  project: BookProject;
  initialEpubFile?: File | null;
  onConsumeInitialEpub?: () => void;
  onOpenNekoNote: () => void;
  onExitToFolio: () => void;
}

interface ParsedChapter {
  title: string;
  href: string;
  html: string;
}

const COVER_COLORS = ["#2563eb", "#7c3aed", "#059669", "#d97706", "#db2777", "#0891b2", "#475569"];

/**
 * Extracts chapters cleanly from .epub, .cbz, .fb2, .txt, or .html directly in JS
 * using safeLoadZipArchive + DOMPurify — powers both Smooth Chapter Reader mode
 * AND instant automatic recovery if foliate-js ever stalls inside a restricted WebView!
 */
async function extractFallbackChapters(file: File): Promise<{
  title: string;
  author: string;
  chapters: ParsedChapter[];
}> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, "");

  if (lower.endsWith(".txt")) {
    const raw = await file.text();
    const html = raw
      .split(/\n{2,}/)
      .map((p) => `<p>${escapeXmlText(p).replace(/\n/g, "<br/>")}</p>`)
      .join("\n");
    return { title: baseTitle, author: "", chapters: [{ title: baseTitle, href: "ch1", html }] };
  }

  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    const raw = sanitizeDocumentHtml(await file.text());
    return { title: baseTitle, author: "", chapters: [{ title: baseTitle, href: "ch1", html: raw }] };
  }

  if (lower.endsWith(".fb2")) {
    const xml = await file.text();
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const title = doc.getElementsByTagName("book-title")[0]?.textContent?.trim() || baseTitle;
    const sections = Array.from(doc.getElementsByTagName("section"));
    const chapters: ParsedChapter[] =
      sections.length > 0
        ? sections.slice(0, 120).map((sec, i) => {
            const secTitle = sec.getElementsByTagName("title")[0]?.textContent?.trim() || `Section ${i + 1}`;
            const paras = Array.from(sec.getElementsByTagName("p"))
              .map((p) => `<p>${escapeXmlText(p.textContent || "")}</p>`)
              .join("");
            return { title: secTitle, href: `sec-${i}`, html: paras || "<p></p>" };
          })
        : [{ title, href: "sec-0", html: sanitizeDocumentHtml(xml) }];
    return { title, author: "", chapters };
  }

  if (lower.endsWith(".cbz")) {
    const zip = await safeLoadZipArchive(file, { maxArchiveBytes: 95 * 1024 * 1024 });
    const imgPaths = Object.keys(zip.files)
      .filter((p) => !zip.files[p].dir && /\.(png|jpe?g|webp|gif)$/i.test(p))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const pages: ParsedChapter[] = [];
    for (let i = 0; i < Math.min(imgPaths.length, 80); i++) {
      const p = imgPaths[i];
      const b64 = await zip.files[p].async("base64");
      const ext = (p.split(".").pop() || "jpeg").toLowerCase();
      const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      pages.push({
        title: `Page ${i + 1}`,
        href: p,
        html: `<div style="text-align:center"><img src="data:${mime};base64,${b64}" alt="Page ${i + 1}" style="max-width:100%;height:auto;border-radius:6px"/></div>`,
      });
    }
    return { title: baseTitle, author: "Comic Archive", chapters: pages };
  }

  if (lower.endsWith(".epub")) {
    const zip = await safeLoadZipArchive(file, { maxArchiveBytes: 95 * 1024 * 1024 });
    const parser = new DOMParser();

    // Locate OPF via META-INF/container.xml
    let opfPath = "";
    const containerXml = await zip.file("META-INF/container.xml")?.async("string");
    if (containerXml) {
      const cDoc = parser.parseFromString(containerXml, "application/xml");
      opfPath = cDoc.getElementsByTagName("rootfile")[0]?.getAttribute("full-path") || "";
    }
    if (!opfPath) {
      opfPath = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith(".opf")) || "";
    }

    let title = baseTitle;
    let author = "";
    const orderedHrefs: string[] = [];
    const baseDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";

    if (opfPath && zip.file(opfPath)) {
      const opfXml = await zip.file(opfPath)!.async("string");
      const opfDoc = parser.parseFromString(opfXml, "application/xml");
      title = opfDoc.getElementsByTagName("dc:title")[0]?.textContent?.trim() || baseTitle;
      author = opfDoc.getElementsByTagName("dc:creator")[0]?.textContent?.trim() || "";

      const idToHref = new Map<string, string>();
      for (const item of Array.from(opfDoc.getElementsByTagName("item"))) {
        const id = item.getAttribute("id") || "";
        const href = item.getAttribute("href") || "";
        const mt = item.getAttribute("media-type") || "";
        if (id && href && (mt.includes("html") || /\.(x?html?|htm)$/i.test(href))) {
          idToHref.set(id, href);
        }
      }
      for (const ref of Array.from(opfDoc.getElementsByTagName("itemref"))) {
        const idref = ref.getAttribute("idref") || "";
        const href = idToHref.get(idref);
        if (href) orderedHrefs.push(href);
      }
    }

    const htmlFiles =
      orderedHrefs.length > 0
        ? orderedHrefs.map((h) => `${baseDir}${h.replace(/^\//, "")}`)
        : Object.keys(zip.files)
            .filter((k) => /\.(x?html?|htm)$/i.test(k) && !/nav\.xhtml$/i.test(k))
            .sort();

    const chapters: ParsedChapter[] = [];
    for (let i = 0; i < htmlFiles.length; i++) {
      const path = htmlFiles[i];
      const entry = zip.file(path) || zip.file(decodeURIComponent(path));
      if (!entry) continue;
      const raw = await entry.async("string");
      const htmlDoc = parser.parseFromString(raw, "text/html");
      const chTitle =
        htmlDoc.querySelector("h1, h2, title")?.textContent?.trim() || `Chapter ${i + 1}`;
      const bodyHtml = sanitizeDocumentHtml(htmlDoc.body?.innerHTML || raw);
      if (bodyHtml.trim()) {
        chapters.push({ title: chTitle.slice(0, 60), href: path, html: bodyHtml });
      }
    }

    return {
      title,
      author,
      chapters:
        chapters.length > 0
          ? chapters
          : [{ title, href: "ch1", html: "<p>No readable chapters found in EPUB.</p>" }],
    };
  }

  return {
    title: baseTitle,
    author: "",
    chapters: [{ title: baseTitle, href: "ch1", html: "<p>Use Foliate Paginated engine for MOBI/AZW3 books.</p>" }],
  };
}

export function NekoReaderStudio({
  project,
  initialEpubFile,
  onConsumeInitialEpub,
  onOpenNekoNote,
  onExitToFolio,
}: NekoReaderStudioProps) {
  const [library, setLibrary] = useState<ReaderBookRecord[]>([]);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<"bookshelf" | "toc" | "bookmarks">("bookshelf");
  const [showSidebar, setShowSidebar] = useState<boolean>(true);
  const [engineMode, setEngineMode] = useState<"foliate" | "chapter">("foliate");

  // Reader Typography & Theme
  const [readerTheme, setReaderTheme] = useState<"paper" | "sepia" | "matcha" | "night">("paper");
  const [readerFont, setReaderFont] = useState<string>("Pyidaungsu");
  const [readerFontPx, setReaderFontPx] = useState<number>(17);
  const [readerLineHeight, setReaderLineHeight] = useState<number>(1.82);

  // Active Book Runtime State
  const [bookTitle, setBookTitle] = useState<string>("");
  const [bookAuthor, setBookAuthor] = useState<string>("");
  const [tocItems, setTocItems] = useState<Array<{ label: string; href: string; chapterIdx?: number }>>([]);
  const [chapters, setChapters] = useState<ParsedChapter[]>([]);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [busy, setBusy] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>("Select a book or read your active NekoFolio manuscript");

  const foliateHostRef = useRef<HTMLDivElement | null>(null);
  const foliateViewRef = useRef<FoliateViewElement | null>(null);
  const chapterScrollRef = useRef<HTMLDivElement | null>(null);
  const openSeqRef = useRef<number>(0);
  const currentFileRef = useRef<File | null>(null);

  const visibleDocs = useMemo(
    () => (project.docs || []).filter((d) => !d.trashed),
    [project.docs]
  );

  // Load saved offline bookshelf from IndexedDB
  const reloadLibrary = useCallback(async () => {
    try {
      const all = await studioDb.readerLibrary.orderBy("lastOpenedAt").reverse().toArray();
      setLibrary(all);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void reloadLibrary();
  }, [reloadLibrary]);

  const applyFoliateStyles = useCallback(
    (view: FoliateViewElement | null) => {
      if (!view?.renderer?.setStyles) return;
      const palette =
        readerTheme === "night"
          ? { bg: "#0f172a", fg: "#e2e8f0" }
          : readerTheme === "sepia"
          ? { bg: "#fbf5e6", fg: "#3b2f1e" }
          : readerTheme === "matcha"
          ? { bg: "#f2f7f0", fg: "#1e3222" }
          : { bg: "#ffffff", fg: "#0f172a" };
      view.renderer.setStyles(`
        html, body {
          background: ${palette.bg} !important;
          color: ${palette.fg} !important;
          font-family: "${readerFont}", "Noto Sans Myanmar", "Padauk", Georgia, serif !important;
          font-size: ${readerFontPx}px !important;
          line-height: ${readerLineHeight} !important;
        }
        a { color: #0891b2 !important; }
      `);
    },
    [readerFont, readerFontPx, readerLineHeight, readerTheme]
  );

  useEffect(() => {
    applyFoliateStyles(foliateViewRef.current);
  }, [applyFoliateStyles]);

  const destroyFoliate = useCallback(() => {
    if (foliateViewRef.current) {
      try {
        foliateViewRef.current.close();
      } catch {
        // ignore
      }
      foliateViewRef.current.remove();
      foliateViewRef.current = null;
    }
  }, []);

  useEffect(() => () => destroyFoliate(), [destroyFoliate]);

  // Persist reading progress cleanly (NEVER stores NaN)
  const persistProgress = useCallback(
    (bookId: string | null, pct: number, chIdx?: number) => {
      const safePct = Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : 0;
      setProgressPct(safePct);
      if (!bookId) return;
      void studioDb.readerLibrary
        .update(bookId, {
          progressPct: safePct,
          lastChapterIdx: chIdx,
          lastOpenedAt: Date.now(),
        })
        .catch(() => undefined);
    },
    []
  );

  // Core Unified Book Opener (Tries Foliate-js with 4.5s watchdog + pre-parsed Native Chapter fallback!)
  const openBookFile = useCallback(
    async (
      file: File,
      opts?: { saveToLibrary?: boolean; existingBookId?: string; preferredEngine?: "foliate" | "chapter" }
    ) => {
      const seq = ++openSeqRef.current;
      setBusy(true);
      setStatusMsg(`Opening "${file.name}"…`);
      currentFileRef.current = file;
      destroyFoliate();

      const lower = file.name.toLowerCase();
      const format: ReaderBookRecord["format"] = lower.endsWith(".cbz")
        ? "cbz"
        : lower.endsWith(".fb2")
        ? "fb2"
        : lower.endsWith(".mobi")
        ? "mobi"
        : lower.endsWith(".azw3")
        ? "azw3"
        : lower.endsWith(".txt")
        ? "txt"
        : lower.endsWith(".html") || lower.endsWith(".htm")
        ? "html"
        : "epub";

      try {
        // 1. Always extract clean native chapters for EPUB/CBZ/FB2/TXT/HTML (also enforces safeLoadZipArchive!)
        let extracted: { title: string; author: string; chapters: ParsedChapter[] } | null = null;
        if (format !== "mobi" && format !== "azw3") {
          extracted = await extractFallbackChapters(file);
          if (seq !== openSeqRef.current) return;
          setChapters(extracted.chapters);
          setActiveChapterIdx(0);
          setBookTitle(extracted.title);
          setBookAuthor(extracted.author);
          setTocItems(
            extracted.chapters.map((c, idx) => ({
              label: c.title,
              href: c.href,
              chapterIdx: idx,
            }))
          );
        }

        // Save into IndexedDB Offline Bookshelf if newly imported
        let resolvedBookId = opts?.existingBookId || null;
        if (opts?.saveToLibrary) {
          const recId = `book-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
          const newRec: ReaderBookRecord = {
            id: recId,
            title: extracted?.title || file.name.replace(/\.[^.]+$/, ""),
            author: extracted?.author || "",
            format,
            fileName: file.name,
            fileData: file,
            coverColor: COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)],
            progressPct: 0,
            lastChapterIdx: 0,
            bookmarks: [],
            addedAt: Date.now(),
            lastOpenedAt: Date.now(),
          };
          await studioDb.readerLibrary.put(newRec);
          resolvedBookId = recId;
          await reloadLibrary();
        }
        setActiveBookId(resolvedBookId);

        const useEngine =
          opts?.preferredEngine ||
          (format === "txt" || format === "html" ? "chapter" : engineMode);

        if (useEngine === "chapter" && extracted) {
          setEngineMode("chapter");
          setProgressPct(extracted.chapters.length > 1 ? Math.round((1 / extracted.chapters.length) * 100) : 100);
          setStatusMsg(`${extracted.title} · Smooth Chapter Reader (${extracted.chapters.length} sections)`);
          setBusy(false);
          return;
        }

        // 2. Mount Foliate-js (<foliate-view>) with a 4.5s watchdog so WKWebView can NEVER hang forever!
        setEngineMode("foliate");
        await import("foliate-js/view.js");
        if (seq !== openSeqRef.current) return;

        // Wait one frame so foliateHostRef has real non-zero viewport dimensions
        await new Promise((r) => window.requestAnimationFrame(() => r(undefined)));
        const host = foliateHostRef.current;
        if (!host) throw new Error("Reader stage not mounted");

        const view = document.createElement("foliate-view") as FoliateViewElement;
        view.style.width = "100%";
        view.style.height = "100%";
        view.style.display = "block";
        host.innerHTML = "";
        host.appendChild(view);
        foliateViewRef.current = view;

        view.addEventListener("relocate", (ev: Event) => {
          const detail = (ev as CustomEvent<{ fraction?: number }>).detail;
          if (typeof detail?.fraction === "number" && Number.isFinite(detail.fraction)) {
            persistProgress(resolvedBookId, detail.fraction * 100);
          }
        });

        await Promise.race([
          (async () => {
            await view.open(file);
            await view.goTo(0);
          })(),
          new Promise<never>((_, reject) =>
            window.setTimeout(() => reject(new Error("Foliate WebView timeout")), 4500)
          ),
        ]);

        if (seq !== openSeqRef.current) return;
        applyFoliateStyles(view);

        const rawTitle = view.book?.metadata?.title;
        const resolvedTitle =
          typeof rawTitle === "string"
            ? rawTitle
            : rawTitle && typeof rawTitle === "object"
            ? Object.values(rawTitle)[0] || extracted?.title || file.name
            : extracted?.title || file.name;
        setBookTitle(resolvedTitle);

        const flatToc: Array<{ label: string; href: string; chapterIdx?: number }> = [];
        for (const item of view.book?.toc || []) {
          flatToc.push({ label: item.label || "Chapter", href: item.href });
          for (const sub of item.subitems || []) {
            flatToc.push({ label: `  · ${sub.label || "Section"}`, href: sub.href });
          }
        }
        if (flatToc.length > 0) setTocItems(flatToc);
        setProgressPct(0);
        setStatusMsg(`${resolvedTitle} · Foliate-js Paginated`);
      } catch (err) {
        if (seq !== openSeqRef.current) return;
        destroyFoliate();
        // Seamless automatic switch to Built-in Smooth Chapter Reader!
        if (chapters.length > 0 || format !== "mobi") {
          setEngineMode("chapter");
          setProgressPct(0);
          setStatusMsg("Switched cleanly to Smooth Chapter Reader (100% WebKit Safe)");
        } else {
          setStatusMsg(err instanceof Error ? err.message : "Could not open e-book");
          emitCuteToast("error", err instanceof Error ? err.message : "Could not open e-book");
        }
      } finally {
        if (seq === openSeqRef.current) setBusy(false);
      }
    },
    [applyFoliateStyles, chapters.length, destroyFoliate, engineMode, persistProgress, reloadLibrary]
  );

  // Open current active NekoFolio book manuscript as valid EPUB 3.3
  const handleReadCurrentManuscript = useCallback(async () => {
    const chInputs = visibleDocs.map((d) => ({
      title: d.title || "Untitled",
      html: resolveDocHtml(d) || "<p></p>",
    }));
    const epub = await buildValidEpub3File(
      project.title || "NekoFolio Manuscript",
      project.author || "NekoFolio Author",
      chInputs
    );
    await openBookFile(epub, { saveToLibrary: false });
  }, [openBookFile, project.author, project.title, visibleDocs]);

  // Auto-open handed-off EPUB from NekoPress OR auto-open current manuscript on first mount
  useEffect(() => {
    if (initialEpubFile) {
      void openBookFile(initialEpubFile, { saveToLibrary: false });
      onConsumeInitialEpub?.();
      return;
    }
    if (!currentFileRef.current) {
      void handleReadCurrentManuscript();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEpubFile]);

  // Keyboard page turning
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.key === "ArrowRight") {
        if (engineMode === "foliate") void foliateViewRef.current?.next();
        else if (activeChapterIdx < chapters.length - 1) {
          const nextIdx = activeChapterIdx + 1;
          setActiveChapterIdx(nextIdx);
          chapterScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
          persistProgress(activeBookId, ((nextIdx + 1) / Math.max(1, chapters.length)) * 100, nextIdx);
        }
      } else if (e.key === "ArrowLeft") {
        if (engineMode === "foliate") void foliateViewRef.current?.prev();
        else if (activeChapterIdx > 0) {
          const prevIdx = activeChapterIdx - 1;
          setActiveChapterIdx(prevIdx);
          chapterScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
          persistProgress(activeBookId, ((prevIdx + 1) / Math.max(1, chapters.length)) * 100, prevIdx);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeBookId, activeChapterIdx, chapters.length, engineMode, persistProgress]);

  const activeBookRecord = library.find((b) => b.id === activeBookId) || null;

  const handleAddBookmark = async () => {
    if (!activeBookRecord) {
      emitCuteToast("info", "Import a book into your Bookshelf to save persistent bookmarks.");
      return;
    }
    const label =
      engineMode === "chapter"
        ? chapters[activeChapterIdx]?.title || `Chapter ${activeChapterIdx + 1}`
        : `Page at ${progressPct}%`;
    const nextBms = [
      {
        id: `bm-${Date.now().toString(36)}`,
        label,
        chapterIdx: activeChapterIdx,
        progressPct,
        createdAt: Date.now(),
      },
      ...(activeBookRecord.bookmarks || []),
    ].slice(0, 40);
    await studioDb.readerLibrary.update(activeBookRecord.id, { bookmarks: nextBms });
    await reloadLibrary();
    emitCuteToast("success", `Bookmarked "${label}" ✓`);
  };

  // Ecosystem Cross-App Handoff: Save current selection or chapter excerpt straight into NekoNote!
  const handleSaveQuoteToNekoNote = async () => {
    const selText = window.getSelection()?.toString()?.trim() || "";
    const fallbackSnippet =
      chapters[activeChapterIdx]?.html
        ?.replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 260) || "";
    const quote = selText || fallbackSnippet || `Reading note from ${bookTitle}`;
    const note: NekoNoteRecord = {
      id: `note-${Date.now().toString(36)}`,
      title: `Quote · ${bookTitle || "NekoReader"}`,
      content: `> ${quote}\n\n— From **${bookTitle || "E-Book"}**${bookAuthor ? ` (${bookAuthor})` : ""} · ${progressPct}%`,
      folder: "Reading Quotes",
      tags: ["reading", "quote"],
      color: "sky",
      pinned: false,
      checklistMode: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await studioDb.nekoNotes.put(note);
    emitCuteToast("success", "Saved reading quote to NekoNote ✓");
  };

  const handleDeleteBook = async (id: string) => {
    await studioDb.readerLibrary.delete(id);
    if (activeBookId === id) setActiveBookId(null);
    await reloadLibrary();
    emitCuteToast("info", "Removed book from offline shelf");
  };

  const currentChapter = chapters[activeChapterIdx] || null;

  return (
    <section className="nf-reader-app" aria-label="NekoReader Offline E-Book App">
      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <BookOpen size={16} style={{ color: "#0891b2" }} />
          <strong>NekoReader</strong>
          <span className="nf-suite-badge" style={{ background: "rgba(8,145,178,0.14)", color: "#0891b2" }}>
            E-Book Library
          </span>
          {bookTitle && <span className="nf-reader-active-title">{bookTitle}</span>}
        </div>

        <div className="nf-dd-controls">
          <label className="nf-dd-btn primary" style={{ cursor: "pointer" }} title="Import .epub, .cbz, .fb2, .mobi, .txt or .html into Bookshelf">
            <Upload size={13} /> Add E-Book
            <input
              type="file"
              accept=".epub,.cbz,.fb2,.mobi,.azw3,.txt,.html,.htm"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void openBookFile(f, { saveToLibrary: true });
                e.currentTarget.value = "";
              }}
            />
          </label>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => void handleReadCurrentManuscript()}
            title="Read current NekoFolio book manuscript inside NekoReader"
          >
            <Sparkles size={13} /> Read Manuscript
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${showSidebar ? "active" : ""}`}
            onClick={() => setShowSidebar((v) => !v)}
          >
            <Library size={13} /> Shelf / TOC
          </button>
          <select
            className="ribbon-select"
            value={engineMode}
            onChange={(e) => {
              const next = e.target.value as "foliate" | "chapter";
              setEngineMode(next);
              if (currentFileRef.current) {
                void openBookFile(currentFileRef.current, {
                  existingBookId: activeBookId || undefined,
                  preferredEngine: next,
                });
              }
            }}
            title="Switch between Foliate-js Paginated Engine and Smooth Scroll Chapter Reader"
          >
            <option value="foliate">Engine: Foliate Paginated</option>
            <option value="chapter">Engine: Smooth Chapter</option>
          </select>
          <select
            className="ribbon-select"
            value={readerTheme}
            onChange={(e) => setReaderTheme(e.target.value as "paper" | "sepia" | "matcha" | "night")}
            title="Reading Paper Theme"
          >
            <option value="paper">Paper</option>
            <option value="sepia">Sepia</option>
            <option value="matcha">Matcha</option>
            <option value="night">Night</option>
          </select>
          <select
            className="ribbon-select"
            value={readerFont}
            onChange={(e) => setReaderFont(e.target.value)}
            title="Reading Font"
          >
            <option value="Pyidaungsu">Pyidaungsu</option>
            <option value="Padauk">Padauk</option>
            <option value="Noto Sans Myanmar">Noto Myanmar</option>
            <option value="Georgia">Georgia</option>
            <option value="Charter">Charter</option>
            <option value="Inter">Inter</option>
          </select>
          <label className="nf-reader-font-slider" title="Font Size">
            {readerFontPx}px
            <input
              type="range"
              min={14}
              max={28}
              value={readerFontPx}
              onChange={(e) => setReaderFontPx(Number(e.target.value))}
            />
          </label>
          <select
            className="ribbon-select"
            value={String(readerLineHeight)}
            onChange={(e) => setReaderLineHeight(Number(e.target.value))}
            title="Line Spacing"
          >
            <option value="1.55">1.55×</option>
            <option value="1.82">1.82×</option>
            <option value="2.1">2.1×</option>
          </select>
          <button type="button" className="nf-dd-btn" onClick={() => void handleAddBookmark()} title="Bookmark Current Position">
            <Bookmark size={13} />
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => void handleSaveQuoteToNekoNote()}
            title="Save selected text or excerpt into NekoNote"
          >
            <NotebookPen size={13} /> Save Quote
          </button>
          <button type="button" className="nf-dd-btn" onClick={onOpenNekoNote} title="Open NekoNote">
            Notes
          </button>
          <button type="button" className="nf-dd-btn" onClick={onExitToFolio}>
            <FileText size={12} /> NekoFolio
          </button>
        </div>
      </header>

      <div className="nf-reader-body">
        {showSidebar && (
          <aside className="nf-reader-sidebar">
            <div className="nf-reader-side-tabs">
              <button
                type="button"
                className={sideTab === "bookshelf" ? "active" : ""}
                onClick={() => setSideTab("bookshelf")}
              >
                <Library size={12} /> Shelf ({library.length})
              </button>
              <button
                type="button"
                className={sideTab === "toc" ? "active" : ""}
                onClick={() => setSideTab("toc")}
              >
                <List size={12} /> TOC ({tocItems.length})
              </button>
              <button
                type="button"
                className={sideTab === "bookmarks" ? "active" : ""}
                onClick={() => setSideTab("bookmarks")}
              >
                <Bookmark size={12} /> Marks
              </button>
            </div>

            <div className="nf-reader-side-scroll">
              {sideTab === "bookshelf" && (
                <>
                  <button
                    type="button"
                    className={`nf-reader-shelf-card manuscript ${!activeBookId ? "active" : ""}`}
                    onClick={() => void handleReadCurrentManuscript()}
                  >
                    <div className="nf-reader-spine" style={{ background: "#2563eb" }}>
                      ✍️
                    </div>
                    <div className="nf-reader-book-meta">
                      <strong>{project.title || "Current Manuscript"}</strong>
                      <span>Live NekoFolio Book · {visibleDocs.length} doc(s)</span>
                    </div>
                  </button>

                  {library.map((b) => (
                    <div
                      key={b.id}
                      className={`nf-reader-shelf-card ${activeBookId === b.id ? "active" : ""}`}
                      onClick={() => {
                        if (b.fileData) {
                          const file = new File([b.fileData], b.fileName);
                          void openBookFile(file, { existingBookId: b.id });
                        }
                      }}
                    >
                      <div className="nf-reader-spine" style={{ background: b.coverColor }}>
                        {b.format.toUpperCase()}
                      </div>
                      <div className="nf-reader-book-meta">
                        <strong>{b.title}</strong>
                        <span>
                          {b.author || b.fileName} · {b.progressPct}%
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Remove book"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteBook(b.id);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                  {library.length === 0 && (
                    <p className="muted" style={{ fontSize: 12, padding: "10px 6px" }}>
                      Click <strong>Add E-Book</strong> above to build your offline `.epub`, `.cbz`, `.fb2` or `.mobi` library.
                    </p>
                  )}
                </>
              )}

              {sideTab === "toc" && (
                <div className="nf-reader-toc-list">
                  {tocItems.map((item, idx) => (
                    <button
                      key={`${item.href}-${idx}`}
                      type="button"
                      className={engineMode === "chapter" && activeChapterIdx === idx ? "active" : ""}
                      onClick={() => {
                        if (engineMode === "foliate" && foliateViewRef.current) {
                          void foliateViewRef.current.goTo(item.href);
                        } else if (typeof item.chapterIdx === "number") {
                          setActiveChapterIdx(item.chapterIdx);
                          chapterScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                          persistProgress(
                            activeBookId,
                            ((item.chapterIdx + 1) / Math.max(1, chapters.length)) * 100,
                            item.chapterIdx
                          );
                        }
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                  {tocItems.length === 0 && (
                    <p className="muted" style={{ fontSize: 12, padding: 8 }}>
                      No table of contents entries found.
                    </p>
                  )}
                </div>
              )}

              {sideTab === "bookmarks" && (
                <div className="nf-reader-toc-list">
                  {(activeBookRecord?.bookmarks || []).map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => {
                        if (typeof bm.chapterIdx === "number" && engineMode === "chapter") {
                          setActiveChapterIdx(bm.chapterIdx);
                        }
                      }}
                    >
                      🔖 {bm.label} ({bm.progressPct}%)
                    </button>
                  ))}
                  {(!activeBookRecord || activeBookRecord.bookmarks.length === 0) && (
                    <p className="muted" style={{ fontSize: 12, padding: 8 }}>
                      No bookmarks yet — tap the bookmark icon in the toolbar while reading a saved book.
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Main E-Book Reading Stage */}
        <div className={`nf-reader-stage theme-${readerTheme}`}>
          {busy && <div className="nf-reader-loading-pill">Loading e-book…</div>}

          {/* Foliate-js Paginated Viewport */}
          <div
            ref={foliateHostRef}
            className="nf-reader-foliate-viewport"
            style={{ display: engineMode === "foliate" ? "block" : "none" }}
          />

          {/* Built-in Smooth Chapter Reader Viewport */}
          {engineMode === "chapter" && (
            <div ref={chapterScrollRef} className="nf-reader-chapter-scroll">
              {currentChapter ? (
                <article
                  className="nf-reader-chapter-article"
                  style={{
                    fontFamily: `"${readerFont}", "Noto Sans Myanmar", "Padauk", Georgia, serif`,
                    fontSize: `${readerFontPx}px`,
                    lineHeight: readerLineHeight,
                  }}
                >
                  <header className="nf-reader-ch-head">
                    <span className="nf-reader-ch-kicker">
                      {bookTitle} · Section {activeChapterIdx + 1} / {Math.max(1, chapters.length)}
                    </span>
                    <h2>{currentChapter.title}</h2>
                  </header>
                  <div
                    className="nf-reader-ch-body"
                    dangerouslySetInnerHTML={{ __html: currentChapter.html }}
                  />
                </article>
              ) : (
                <div className="nf-foliate-empty">
                  <h3>📚 NekoReader Offline Library</h3>
                  <p>Open any `.epub`, `.cbz`, `.fb2`, `.mobi` book or read your NekoFolio manuscript.</p>
                </div>
              )}
            </div>
          )}

          {/* Crisp Bottom Reading Progress & Navigation Bar (NEVER prints NaN%!) */}
          <footer className="nf-reader-footer">
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => {
                if (engineMode === "foliate") {
                  void foliateViewRef.current?.prev();
                } else if (activeChapterIdx > 0) {
                  const p = activeChapterIdx - 1;
                  setActiveChapterIdx(p);
                  chapterScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                  persistProgress(activeBookId, ((p + 1) / Math.max(1, chapters.length)) * 100, p);
                }
              }}
            >
              <ChevronLeft size={14} /> Prev
            </button>

            <div className="nf-reader-progress-wrap">
              <span className="nf-reader-status-text">{statusMsg}</span>
              <div className="nf-reader-progress-track">
                <div className="nf-reader-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <strong>{progressPct}%</strong>
            </div>

            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => {
                if (engineMode === "foliate") {
                  void foliateViewRef.current?.next();
                } else if (activeChapterIdx < chapters.length - 1) {
                  const n = activeChapterIdx + 1;
                  setActiveChapterIdx(n);
                  chapterScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                  persistProgress(activeBookId, ((n + 1) / Math.max(1, chapters.length)) * 100, n);
                }
              }}
            >
              Next <ChevronRight size={14} />
            </button>
          </footer>
        </div>
      </div>
    </section>
  );
}
