import { invoke } from "@tauri-apps/api/core";
import { isFullDesktopTauri, isLiteEdition, isTauriRuntime } from "./runtime";
import { htmlToMarkdown, markdownToHtml } from "./markdown";
import {
  getWebDictionaryStatus,
  lookupWebDictionary,
  lookupWebSynonyms,
  lookupWebWordnetSynonymsBatch,
} from "./webDictionary";
import type { ExportPdfOptions } from "./exportCompiler";
import { resolveDocMarkdown } from "../editor-core/documentModel";
import {
  emitSaveStatus,
  loadProjectFromIndexedDb,
  saveProjectIncrementalToIndexedDb,
  studioDb,
  type SaveStatusEvent,
} from "../persistence/incrementalStore";
import type {
  BackupEntry,
  BatchRenameOps,
  BookProject,
  DictEntryResult,
  DictPackInfo,
  DiskDocEntry,
  DocFileFormat,
  DocumentStyleDef,
  FetchedUrlDoc,
  ManuscriptDoc,
  PageLayoutConfig,
  QuickFolderInfo,
  RecoverySnapshot,
  RenameResultEntry,
  StorageOverviewInfo,
  SystemToolsStatus,
} from "../types/studio";

export type { SaveStatusEvent };

// File System Access API handles remembered per document ID & pinned folders on Chrome/Edge Web
// so Ctrl+S / Cmd+S and Quick Folders persist natively across Windows/macOS Chrome sessions!
interface WebFileHandleLike {
  kind?: "file";
  name?: string;
  getFile?: () => Promise<File>;
  queryPermission?: (desc?: { mode?: "read" | "readwrite" }) => Promise<"granted" | "denied" | "prompt">;
  requestPermission?: (desc?: { mode?: "read" | "readwrite" }) => Promise<"granted" | "denied" | "prompt">;
  createWritable: () => Promise<{
    write: (data: Blob | Uint8Array | string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}
interface WebDirHandleLike {
  kind: "directory";
  name: string;
  queryPermission?: (desc?: { mode?: "read" | "readwrite" }) => Promise<"granted" | "denied" | "prompt">;
  requestPermission?: (desc?: { mode?: "read" | "readwrite" }) => Promise<"granted" | "denied" | "prompt">;
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<WebFileHandleLike>;
  removeEntry?: (name: string) => Promise<void>;
  entries: () => AsyncIterable<[string, WebDirHandleLike | WebFileHandleLike]>;
}
const webDocFileHandles = new Map<string, WebFileHandleLike>();
const webDirHandles = new Map<string, { label: string; handle: WebDirHandleLike }>();
const webDirFileHandles = new Map<string, { dirPath: string; fileHandle: WebFileHandleLike }>();
const webFallbackFolderFiles = new Map<string, File[]>();
const WEB_FS_DB_NAME = "neko_web_fs_handles_v1";
const WEB_FS_STORE = "handles";
const WEB_DOC_EXT_RE = /\.(docx|doc|dotx|odt|ott|rtf|md|markdown|txt|html|htm)$/i;

export function supportsFolderBrowser(): boolean {
  if (isFullDesktopTauri()) return true;
  if (typeof window === "undefined") return false;
  if (typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function") {
    return true;
  }
  const inp = typeof document !== "undefined" ? document.createElement("input") : null;
  return Boolean(inp && ("webkitdirectory" in inp || typeof navigator?.storage?.getDirectory === "function"));
}

async function openWebHandleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(WEB_FS_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(WEB_FS_STORE)) {
          req.result.createObjectStore(WEB_FS_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutHandle(key: string, val: unknown): Promise<void> {
  const db = await openWebHandleDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(WEB_FS_STORE, "readwrite");
      tx.objectStore(WEB_FS_STORE).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGetHandle<T>(key: string): Promise<T | null> {
  const db = await openWebHandleDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WEB_FS_STORE, "readonly");
      const req = tx.objectStore(WEB_FS_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbListFolderEntries(): Promise<Array<{ path: string; label: string; handle: WebDirHandleLike }>> {
  const db = await openWebHandleDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WEB_FS_STORE, "readonly");
      const store = tx.objectStore(WEB_FS_STORE);
      const out: Array<{ path: string; label: string; handle: WebDirHandleLike }> = [];
      const curReq = store.openCursor();
      curReq.onsuccess = () => {
        const cur = curReq.result;
        if (!cur) {
          resolve(out);
          return;
        }
        if (String(cur.key).startsWith("dir::")) {
          const val = cur.value as { path: string; label: string; handle: WebDirHandleLike };
          if (val?.path && val?.handle) out.push(val);
        }
        cur.continue();
      };
      curReq.onerror = () => resolve(out);
    } catch {
      resolve([]);
    }
  });
}

async function ensureWebHandlePermission(
  handle: { queryPermission?: (d?: { mode?: "read" | "readwrite" }) => Promise<string>; requestPermission?: (d?: { mode?: "read" | "readwrite" }) => Promise<string> },
  mode: "read" | "readwrite"
): Promise<boolean> {
  try {
    if (typeof handle.queryPermission === "function") {
      const state = await handle.queryPermission({ mode });
      if (state === "granted") return true;
    }
    if (typeof handle.requestPermission === "function") {
      const req = await handle.requestPermission({ mode });
      return req === "granted";
    }
    return true;
  } catch {
    return false;
  }
}

function triggerWebBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function pickWebSaveHandleSync(
  suggestedName: string,
  description: string,
  mimeType: string,
  extWithDot: string
): Promise<WebFileHandleLike | "aborted" | null> {
  const picker = (
    window as unknown as {
      showSaveFilePicker?: (opts?: Record<string, unknown>) => Promise<WebFileHandleLike>;
    }
  ).showSaveFilePicker;
  if (typeof picker !== "function") return null;
  try {
    return await picker({
      suggestedName,
      types: [{ description, accept: { [mimeType]: [extWithDot] } }],
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return "aborted";
    return null;
  }
}

async function writeBlobWithWebSaveHandle(
  handle: WebFileHandleLike,
  blob: Blob
): Promise<boolean> {
  try {
    const ok = await ensureWebHandlePermission(handle, "readwrite");
    if (!ok) return false;
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export { isTauriRuntime, isLiteEdition, isFullDesktopTauri };

const IS_MYANMAR_LOCALE =
  typeof navigator !== "undefined" && /^my\b/i.test(navigator.language || "");

const DEFAULT_PROJECT: BookProject = {
  id: "book-1",
  title: "Untitled Document",
  author: "Author",
  language: IS_MYANMAR_LOCALE ? "my-MM" : "en-US",
  docs: [
    {
      id: "ch-1",
      title: "Welcome to NekoOffice",
      category: "chapter",
      order: 0,
      updatedAt: Date.now(),
      fileFormat: "docx",
      markdown: IS_MYANMAR_LOCALE
        ? "# Welcome to NekoOffice · NekoFolio\n\nစာရေးခြင်းကို ဤနေရာမှ စတင်နိုင်ပါသည်။ Start writing or drag & drop any Word (`.docx`, `.doc`), `.odt`, `.rtf`, or `.md` file directly into the page.\n\n> Tip: Press **⌘K / Ctrl+K** anytime to open the NekoOffice Quick Command Palette or switch between **NekoFolio**, **NekoGrid**, **NekoFrame**, **NekoPress**, **NekoReader**, and **NekoNote**."
        : "# Welcome to NekoOffice\n\nStart writing right here, or drag and drop any Microsoft Word (`.docx`, `.doc`), OpenDocument (`.odt`), Rich Text (`.rtf`), or Markdown (`.md`) file directly onto the workspace.\n\n> **Quick Tip:** Press **Cmd+K** (or **Ctrl+K**) anytime to search commands, format your Word document, switch languages, or jump across **NekoFolio**, **NekoGrid**, **NekoFrame**, **NekoPress**, **NekoReader**, and **NekoNote**.",
    },
    {
      id: "char-1",
      title: "Outline & Key Notes",
      category: "character",
      order: 1,
      updatedAt: Date.now(),
      markdown:
        "# Outline & Key Notes\n\n- **Objective:** Draft, review, and export publication-grade Word & PDF documents.\n- **Formats:** Lossless `.docx` OOXML, `.doc`, `.odt`, `.rtf`, `.pdf`, `.epub`, `.md`.\n- **Cross-App Flow:** Convert headings to **NekoFrame** slides or tables to **NekoGrid** spreadsheets.",
    },
    {
      id: "note-1",
      title: "Research & Citations",
      category: "note",
      order: 2,
      updatedAt: Date.now(),
      markdown:
        "# Research & Citations\n\nKeep your background research, APA/MLA/Chicago/IEEE references, and reading notes organized here.",
    },
  ],
};

export function detectDocFileFormat(pathOrTitle?: string, fallback: DocFileFormat = "docx"): DocFileFormat {
  const lower = (pathOrTitle || "").toLowerCase();
  if (lower.endsWith(".odt")) return "odt";
  if (lower.endsWith(".rtf")) return "rtf";
  if (lower.endsWith(".txt")) return "txt";
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "md";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".dotx")) return "dotx";
  if (lower.endsWith(".ott")) return "ott";
  if (lower.endsWith(".tex") || lower.endsWith(".latex")) return "tex";
  if (lower.endsWith(".rst")) return "rst";
  if (lower.endsWith(".adoc") || lower.endsWith(".asciidoc")) return "adoc";
  if (lower.endsWith(".org")) return "org";
  if (lower.endsWith(".typ")) return "typ";
  if (lower.endsWith(".fountain")) return "fountain";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".csv") || lower.endsWith(".tsv")) return "csv";
  if (lower.endsWith(".xml") || lower.endsWith(".fb2")) return "xml";
  if (lower.endsWith(".wiki") || lower.endsWith(".mediawiki")) return "wiki";
  if (lower.endsWith(".docx")) return "docx";
  return fallback;
}

export async function loadProject(): Promise<BookProject> {
  const sanitize = (proj: BookProject): BookProject => ({
    ...proj,
    docs: proj.docs
      .filter((d) => !d.markdown.startsWith("PK!"))
      .map((d) => {
        const inferred = d.sourceFilePath
          ? detectDocFileFormat(d.sourceFilePath, d.fileFormat || "docx")
          : d.fileFormat || "docx";
        return {
          ...d,
          title: (d.title || "Untitled Document")
            .replace(/\.(docx|odt|rtf|txt|md|html|dotx|ott)$/i, "")
            .trim(),
          fileFormat: inferred,
        };
      }),
  });

  if (isFullDesktopTauri()) {
    try {
      const raw = await invoke<string>("read_manuscript_file", {
        relativePath: "project.json",
      });
      const parsed = sanitize(JSON.parse(raw) as BookProject);
      if (parsed.docs.length > 0) return parsed;
    } catch {
      // ignore
    }
    await saveProject(DEFAULT_PROJECT);
    return DEFAULT_PROJECT;
  }

  const savedNormalized = await loadProjectFromIndexedDb();
  if (savedNormalized) {
    const parsed = sanitize(savedNormalized);
    if (parsed.docs.length > 0) return parsed;
  }

  await saveProjectIncrementalToIndexedDb(DEFAULT_PROJECT, { forceAll: true });
  return DEFAULT_PROJECT;
}

const lastSavedDocTextCache = new Map<string, string>();

export async function saveProject(
  project: BookProject,
  options?: { dirtyDocIds?: Iterable<string>; forceAll?: boolean }
): Promise<SaveStatusEvent> {
  // 1. Non-blocking incremental per-document save into IndexedDB (NO synchronous localStorage JSON dump!)
  const idbStatus = await saveProjectIncrementalToIndexedDb(project, options);

  // 2. Desktop Tauri persistence (incremental per-dirty-doc markdown export + project.json)
  if (isFullDesktopTauri()) {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const compact: BookProject = {
        ...project,
        docs: project.docs.map((d) =>
          d.docxBase64 && d.docxBase64.length > 180_000
            ? { ...d, docxBase64: undefined }
            : d
        ),
      };
      await invoke("write_manuscript_file", {
        relativePath: "project.json",
        content: JSON.stringify(compact),
      });
      const writtenIds: string[] = [];
      for (const doc of project.docs) {
        const safeId = doc.id.replace(/[^a-zA-Z0-9_-]/g, "_");
        const contentKey = `${doc.updatedAt}:${doc.wordCountCache ?? doc.markdown.length}:${doc.markdownDirty ? 1 : 0}`;
        if (!options?.forceAll && lastSavedDocTextCache.get(safeId) === contentKey) continue;
        lastSavedDocTextCache.set(safeId, contentKey);
        // Generate Markdown lazily ONLY for dirty docs being synced to disk
        const mdContent = resolveDocMarkdown(doc);
        await invoke("write_manuscript_file", {
          relativePath: `manuscript/${safeId}.md`,
          content: mdContent,
        });
        writtenIds.push(doc.id);
      }
      const combined: SaveStatusEvent = {
        ok: true,
        timestamp: Date.now(),
        engine: "tauri+indexeddb",
        savedDocIds: writtenIds.length > 0 ? writtenIds : idbStatus.savedDocIds,
        totalDocs: project.docs.length,
        durationMs: Number(
          ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
        ),
      };
      emitSaveStatus(combined);
      return combined;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || "Desktop disk write failed");
      const failed: SaveStatusEvent = {
        ok: false,
        timestamp: Date.now(),
        engine: "failed",
        savedDocIds: [],
        totalDocs: project.docs.length,
        durationMs: Number(
          ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
        ),
        error: `Desktop save failed: ${msg}`,
      };
      emitSaveStatus(failed);
      return failed;
    }
  }

  return idbStatus;
}

export async function checkSystemTools(): Promise<SystemToolsStatus> {
  if (isFullDesktopTauri()) {
    try {
      return await invoke<SystemToolsStatus>("check_system_tools");
    } catch {
      // ignore
    }
  }
  return {
    ollama: false,
    pandoc: true, // Full 10-format Offline Browser Export Engine (DOCX/EPUB3/ODT/RTF/HTML5/LaTeX/XML/MD/TXT)
    typst: true,  // Print-to-PDF Engine
    tesseract: true, // 100% Offline Tesseract.js v7 WASM OCR (mya+eng)
    git: true,    // Local IndexedDB Version History Snapshots
    wordcraft: false,
    builtinAi: true, // 100% Offline Browser Neural AI (SmolLM2-135M GGUF WASM + Editorial NLP)
  };
}

export type ExportFormat =
  | "pdf"
  | "docx"
  | "doc"
  | "epub"
  | "odt"
  | "rtf"
  | "html"
  | "tex"
  | "md"
  | "txt"
  | "xml"
  | "rst"
  | "adoc"
  | "org"
  | "typ"
  | "fountain"
  | "json"
  | "csv"
  | "tsv"
  | "fb2"
  | "wiki";

export async function exportManuscriptWithPandoc(
  markdownContent: string,
  outputFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<string> {
  if (isFullDesktopTauri()) {
    if (format === "pdf") {
      return await invoke<string>("export_pdf_with_typst", {
        markdownContent,
        outputFilename,
        paperSize: options?.paperSize,
        fontFamily: options?.fontFamily,
        margins: options?.margins,
        orientation: options?.orientation,
        headerText: options?.headerText,
        footerText: options?.footerText,
        showPageNumbers: options?.showPageNumbers,
        options,
      });
    }
    return await invoke<string>("export_with_pandoc", {
      markdownContent,
      outputFilename,
      format,
      options,
    });
  }

  // Full 10-format 100% offline browser exporter (PDF, EPUB3, ODT, RTF, HTML5, LaTeX, DocBook XML, MD, TXT)
  const { exportInBrowserAllFormats } = await import("./webExportEngine");
  return await exportInBrowserAllFormats(markdownContent, outputFilename, format, options);
}

export async function saveDocumentAs(
  markdownContent: string,
  defaultFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<string | null> {
  if (isFullDesktopTauri()) {
    return await invoke<string | null>("save_document_as", {
      markdownContent,
      defaultFilename,
      format,
      options,
    });
  }
  return await exportManuscriptWithPandoc(markdownContent, defaultFilename, format, options);
}

export async function exportWysiwygDocx(
  richHtml: string,
  outputFilename: string,
  opts: {
    title: string;
    author: string;
    layout: PageLayoutConfig;
    fontFamily: string;
    myanmarFontFamily?: string;
    docStyles?: DocumentStyleDef[];
  },
  saveAsDialog = false
): Promise<string | null> {
  const safeBase = (outputFilename || "Untitled Document").replace(/[<>:"/\\|?*]+/g, "_");
  // Acquire Save As picker BEFORE heavy async DOCX ZIP generation so Windows Chrome keeps user gesture!
  let pickedHandle: WebFileHandleLike | "aborted" | null = null;
  if (!isFullDesktopTauri() && saveAsDialog) {
    pickedHandle = await pickWebSaveHandleSync(
      `${safeBase}.docx`,
      "Microsoft Word Document (.docx)",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".docx"
    );
    if (pickedHandle === "aborted") return null;
  }

  const { buildDocxBytesFromHtml } = await import("./docxRoundTrip");
  const bytes = await buildDocxBytesFromHtml(richHtml, opts);
  const base64Data = uint8ArrayToBase64(bytes);
  if (isFullDesktopTauri()) {
    if (saveAsDialog) {
      return await invoke<string | null>("save_base64_as", {
        base64Data,
        defaultFilename: outputFilename,
        ext: "docx",
      });
    }
    return await invoke<string>("export_base64_to_exports", {
      base64Data,
      outputFilename,
      ext: "docx",
    });
  }
  const blob = new Blob([new Uint8Array(bytes)], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  if (pickedHandle) {
    const wrote = await writeBlobWithWebSaveHandle(pickedHandle, blob);
    if (wrote) return pickedHandle.name || `${safeBase}.docx`;
  }
  triggerWebBlobDownload(blob, `${safeBase}.docx`);
  return `Downloads/${safeBase}.docx`;
}

export async function openFileNative(path: string): Promise<void> {
  if (isFullDesktopTauri()) {
    await invoke("open_file_native", { path });
  }
}

export async function createGitSnapshot(message: string): Promise<string> {
  if (isFullDesktopTauri()) {
    return await invoke<string>("git_snapshot", { message });
  }
  const now = Date.now();
  const hash = now.toString(16).slice(-7);
  const cleanMsg = (message || "Manual web snapshot").trim();
  await studioDb.versions
    .put({ id: `ver-${now}`, hash, message: cleanMsg, createdAt: now })
    .catch(() => undefined);
  return `Saved offline version snapshot ${hash}: ${cleanMsg}`;
}

export async function runTesseractOcr(
  imagePath: string,
  lang: string
): Promise<string> {
  if (isFullDesktopTauri()) {
    return await invoke<string>("run_tesseract_ocr", { imagePath, lang });
  }
  throw new Error(
    "Tesseract OCR requires the macOS Tauri desktop app (`pnpm tauri dev`)."
  );
}

export async function ensureOllamaRunning(): Promise<"running" | "started" | "browser"> {
  if (isFullDesktopTauri()) {
    const res = await invoke<string>("ensure_ollama_running");
    return res === "started" ? "started" : "running";
  }
  return "browser";
}

export async function listSystemFonts(): Promise<string[]> {
  const bundled = [
    // Myanmar Unicode (Core + Extended from User's Mac)
    "Pyidaungsu",
    "Pyidaungsu Book",
    "Padauk",
    "Padauk Book",
    "MiSans Myanmar",
    "Noto Sans Myanmar",
    "Noto Serif Myanmar",
    "Myanmar3",
    "Myanmar Angoun",
    "Myanmar Gantgaw",
    "Myanmar Sagar",
    "Myanmar Tagu",
    "Myanmar Phetsot",
    "Paoh Dragon Uni",
    // Bundled Editorial, Sans, Handwriting & Display (OFL / Open)
    "EB Garamond",
    "Lora",
    "Inter",
    "Open Sans",
    "JetBrains Mono",
    "Caveat",
    "Dancing Script",
    "Amatic SC",
    "Comic Neue",
    "Architects Daughter",
    "Courgette",
    "Cookie",
    "Berkshire Swash",
    "Borel",
    "Delius",
    // System Classics
    "Charter",
    "Georgia",
    "SF Pro Text",
    "SF Pro Display",
    "SF Mono",
    "New York",
    "Baskerville",
    "Palatino",
    "Hoefler Text",
    "Iowan Old Style",
    "Times New Roman",
    "Helvetica Neue",
    "Avenir Next",
    "Futura",
    "Optima",
    "Didot",
    "Menlo",
    "PingFang SC",
    "Hiragino Sans",
    "Thonburi",
  ];
  const { ONLINE_GOOGLE_FONT_NAMES } = await import("./fontSystem");
  if (isFullDesktopTauri()) {
    try {
      const sys = await invoke<string[]>("list_system_fonts");
      return Array.from(new Set([...bundled, ...sys, ...ONLINE_GOOGLE_FONT_NAMES]));
    } catch {
      return Array.from(new Set([...bundled, ...ONLINE_GOOGLE_FONT_NAMES]));
    }
  }
  return Array.from(new Set([...bundled, ...ONLINE_GOOGLE_FONT_NAMES]));
}

export async function listOfflineVoices(): Promise<string[]> {
  if (isFullDesktopTauri()) {
    try {
      const voices = await invoke<string[]>("list_offline_voices");
      return ["Default", ...voices];
    } catch {
      return ["Default"];
    }
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const names = Array.from(
      new Set(window.speechSynthesis.getVoices().map((v) => v.name).filter(Boolean))
    );
    if (names.length > 0) return ["Default", ...names];
  }
  return ["Default"];
}

export async function speakTextNative(
  text: string,
  rate: number,
  voice?: string
): Promise<boolean> {
  if (isFullDesktopTauri()) {
    await invoke("speak_text", { text, rate, voice });
    return true;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window && text.trim()) {
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate = Math.max(0.5, Math.min(2.0, rate || 1));
      if (voice && voice !== "Default") {
        const match = window.speechSynthesis.getVoices().find((v) => v.name === voice);
        if (match) utt.voice = match;
      }
      window.speechSynthesis.speak(utt);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function stopSpeakingNative(): Promise<void> {
  if (isFullDesktopTauri()) {
    await invoke("stop_speaking");
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export async function listGitHistory(): Promise<string[]> {
  if (isFullDesktopTauri()) {
    try {
      return await invoke<string[]>("list_git_history");
    } catch {
      return [];
    }
  }
  try {
    const rows = await studioDb.versions.orderBy("createdAt").reverse().limit(30).toArray();
    return rows.map((r) => `${r.hash} | ${new Date(r.createdAt).toLocaleString()} | ${r.message}`);
  } catch {
    return [];
  }
}

export async function revealInFinder(path: string): Promise<void> {
  if (isFullDesktopTauri()) {
    await invoke("reveal_in_finder", { path });
  }
}

export interface ImportedDocResult {
  title: string;
  markdown: string;
  richHtml?: string;
  fileFormat?: DocFileFormat;
  layoutPatch?: Partial<PageLayoutConfig>;
  sourcePath?: string;
  docxBase64?: string;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function extractHtmlBody(raw: string): string {
  const m = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(raw);
  return (m ? m[1] : raw).trim();
}

export async function pickAndImportDocument(): Promise<ImportedDocResult | null> {
  if (isFullDesktopTauri()) {
    const res = await invoke<{
      title: string;
      content: string;
      is_html: boolean;
      source_path: string;
      docx_base64?: string | null;
    } | null>("pick_and_import_document");
    if (!res) return null;

    const cleanTitle = (res.title || "Imported Document").replace(/\.(docx|md)$/i, "").trim();
    const wcHtml = res.is_html ? extractHtmlBody(res.content).normalize("NFC") : "";
    const hasMeaningfulWcHtml = Boolean(wcHtml && wcHtml !== "<p></p>" && wcHtml.length > 0);

    let layoutPatch: Partial<PageLayoutConfig> | undefined;
    let richFallbackHtml: string | undefined;
    let richFallbackMd: string | undefined;

    if (res.docx_base64) {
      try {
        const { importDocxBytesToRichDoc } = await import("./docxRoundTrip");
        const bytes = base64ToUint8Array(res.docx_base64);
        const parsed = await importDocxBytesToRichDoc(bytes, cleanTitle);
        layoutPatch = parsed.layoutPatch;
        // Preserve embedded base64 images if OOXML contained images that HTML export omitted
        const parsedHasImg = /<img\s/i.test(parsed.richHtml);
        const wcHasImg = /<img\s/i.test(wcHtml);
        if (!hasMeaningfulWcHtml || (parsedHasImg && !wcHasImg)) {
          richFallbackHtml = parsed.richHtml;
          richFallbackMd = parsed.markdown;
        }
      } catch {
        // WordCraft HTML remains primary
      }
    }

    if (richFallbackHtml && richFallbackMd !== undefined) {
      return {
        title: cleanTitle,
        richHtml: richFallbackHtml,
        markdown: richFallbackMd,
        fileFormat: "docx",
        layoutPatch,
        sourcePath: res.source_path,
        docxBase64: res.docx_base64 ?? undefined,
      };
    }

    const md = res.is_html ? htmlToMarkdown(wcHtml) : res.content;
    return {
      title: cleanTitle,
      richHtml: res.is_html ? wcHtml || "<p></p>" : markdownToHtml(md.normalize("NFC")),
      markdown: md.normalize("NFC"),
      fileFormat: res.source_path.toLowerCase().endsWith(".md") ? "md" : "docx",
      layoutPatch,
      sourcePath: res.source_path,
      docxBase64: res.docx_base64 ?? undefined,
    };
  }

  // Browser fallback with Lossless JSZip DOCX + OOXML parser
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept =
      ".docx,.doc,.dotx,.odt,.ott,.rtf,.md,.markdown,.txt,.html,.htm,.tex,.typ,.rst,.adoc,.org,.fountain,.json,.csv,.tsv,.xml,.fb2,.wiki";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const title = file.name.replace(/\.[^.]+$/, "");
      const detectedFmt = detectDocFileFormat(file.name, "docx");
      const buf = await file.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 4));
      const isZip =
        head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
      const isOleDoc =
        head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;

      if (
        (isZip && (detectedFmt === "docx" || detectedFmt === "dotx")) ||
        file.name.toLowerCase().endsWith(".docx") ||
        file.name.toLowerCase().endsWith(".dotx")
      ) {
        const { importDocxBytesToRichDoc } = await import("./docxRoundTrip");
        const rich = await importDocxBytesToRichDoc(new Uint8Array(buf), title);
        resolve({
          title: rich.title,
          richHtml: rich.richHtml,
          markdown: rich.markdown,
          fileFormat: detectedFmt,
          layoutPatch: rich.layoutPatch,
          docxBase64: rich.docxBase64,
        });
      } else if (
        isOleDoc ||
        detectedFmt === "rtf" ||
        detectedFmt === "odt" ||
        detectedFmt === "ott" ||
        file.name.toLowerCase().endsWith(".doc")
      ) {
        try {
          const { parseAnyLegacyDocOrRtfBytes } = await import("./legacyDocParser");
          const parsed = await parseAnyLegacyDocOrRtfBytes(new Uint8Array(buf), file.name);
          resolve({
            title: parsed.title,
            richHtml: parsed.richHtml,
            markdown: parsed.markdown,
            fileFormat:
              detectedFmt === "rtf" || detectedFmt === "odt" || detectedFmt === "ott"
                ? detectedFmt
                : "docx",
          });
        } catch (err) {
          window.alert(`Could not read document (${file.name}): ${String(err)}`);
          resolve(null);
        }
      } else if (detectedFmt === "html") {
        const txt = new TextDecoder("utf-8").decode(buf).normalize("NFC");
        const body = extractHtmlBody(txt);
        resolve({ title, richHtml: body, markdown: htmlToMarkdown(body).normalize("NFC"), fileFormat: "html" });
      } else if (detectedFmt === "json") {
        const raw = new TextDecoder("utf-8").decode(buf).normalize("NFC");
        try {
          const parsed = JSON.parse(raw) as { title?: string; markdown?: string; richHtml?: string };
          const md = typeof parsed.markdown === "string" ? parsed.markdown : "```json\n" + raw + "\n```";
          resolve({
            title: parsed.title || title,
            richHtml: parsed.richHtml || markdownToHtml(md),
            markdown: md,
            fileFormat: "json",
          });
        } catch {
          resolve({ title, richHtml: markdownToHtml(raw), markdown: raw, fileFormat: "json" });
        }
      } else if (detectedFmt === "csv") {
        const raw = new TextDecoder("utf-8").decode(buf).normalize("NFC").trim();
        const delim = file.name.toLowerCase().endsWith(".tsv") ? "\t" : ",";
        const rows = raw.split(/\r?\n/).filter(Boolean).map((line) => line.split(delim).map((c) => c.replace(/^"|"$/g, "").trim()));
        const mdTable =
          rows.length > 0
            ? [
                `| ${rows[0].join(" | ")} |`,
                `| ${rows[0].map(() => "---").join(" | ")} |`,
                ...rows.slice(1).map((r) => `| ${r.join(" | ")} |`),
              ].join("\n")
            : raw;
        resolve({ title, richHtml: markdownToHtml(mdTable), markdown: mdTable, fileFormat: "csv" });
      } else {
        const txt = new TextDecoder("utf-8").decode(buf).normalize("NFC");
        resolve({ title, richHtml: markdownToHtml(txt), markdown: txt, fileFormat: detectedFmt });
      }
    };
    input.click();
  });
}

export async function saveNativeDocxDocument(
  doc: ManuscriptDoc,
  layout: PageLayoutConfig,
  fontFamily: string,
  myanmarFontFamily?: string,
  docStyles?: DocumentStyleDef[],
  options?: { promptSaveAs?: boolean; createBackup?: boolean }
): Promise<{ savedPath?: string; docxBase64: string } | null> {
  const safeName = `${(doc.title || "Untitled Document").replace(/[<>:"/\\|?*]+/g, "_")}.docx`;

  // On Web (Windows Chrome/Edge), acquire/verify FileSystemFileHandle SYNCHRONOUSLY inside user gesture
  // BEFORE heavy async DOCX generation, so Windows Chrome never rejects showSaveFilePicker()!
  let webHandle: WebFileHandleLike | null = null;
  if (!isFullDesktopTauri()) {
    webHandle = options?.promptSaveAs ? null : (webDocFileHandles.get(doc.id) ?? (await idbGetHandle<WebFileHandleLike>(`doc::${doc.id}`)));
    if (!webHandle) {
      const picked = await pickWebSaveHandleSync(
        safeName,
        "Microsoft Word Document (.docx)",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".docx"
      );
      if (picked === "aborted") return null;
      if (picked) {
        webHandle = picked;
        webDocFileHandles.set(doc.id, picked);
        void idbPutHandle(`doc::${doc.id}`, picked);
      }
    }
  }

  const html = doc.richHtml || markdownToHtml(doc.markdown || "");
  const { buildDocxBytesFromHtml } = await import("./docxRoundTrip");
  const bytes = await buildDocxBytesFromHtml(html, {
    title: doc.title || "Untitled Document",
    author: layout.coverAuthor || "Author",
    layout,
    fontFamily,
    myanmarFontFamily,
    docStyles,
  });
  const docxBase64 = uint8ArrayToBase64(bytes);

  if (isFullDesktopTauri()) {
    if (options?.promptSaveAs) {
      const chosen = await invoke<string | null>("pick_save_docx_path", {
        defaultName: doc.title || "Untitled Document",
        bytesB64: docxBase64,
      });
      if (!chosen) return null;
      return { savedPath: chosen, docxBase64 };
    }
    const targetPath =
      doc.sourceFilePath && doc.sourceFilePath.toLowerCase().endsWith(".docx")
        ? doc.sourceFilePath
        : null;
    const savedPath = await invoke<string>("save_docx_bytes", {
      targetPath,
      docId: doc.id,
      title: doc.title || "Untitled Document",
      bytesB64: docxBase64,
      createBackup: options?.createBackup ?? true,
    });
    return { savedPath, docxBase64 };
  }

  const docxBlob = new Blob(
    [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
    { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }
  );

  if (webHandle) {
    const wrote = await writeBlobWithWebSaveHandle(webHandle, docxBlob);
    if (wrote) {
      webDocFileHandles.set(doc.id, webHandle);
      void idbPutHandle(`doc::${doc.id}`, webHandle);
      return { savedPath: webHandle.name || safeName, docxBase64 };
    }
    // Permission revoked or handle expired -> fall through to browser download
    webDocFileHandles.delete(doc.id);
  }

  // Always trigger real download fallback so clicking Save NEVER silently does nothing!
  triggerWebBlobDownload(docxBlob, safeName);
  return { savedPath: `Downloads/${safeName}`, docxBase64 };
}

export async function wordcraftGetDocInfo(
  docxBase64?: string,
  sourcePath?: string
): Promise<Record<string, unknown> | null> {
  if (!isFullDesktopTauri()) return null;
  try {
    const raw = await invoke<string>("wordcraft_doc_info", {
      docxBase64: docxBase64 ?? null,
      sourcePath: sourcePath ?? null,
    });
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function wordcraftRenderPage(
  pageNum: number,
  docxBase64?: string,
  sourcePath?: string
): Promise<string> {
  if (!isFullDesktopTauri()) {
    throw new Error("wordcraft-cli native rendering runs in NekoFolio desktop app.");
  }
  return await invoke<string>("wordcraft_render_page_png", {
    docxBase64: docxBase64 ?? null,
    sourcePath: sourcePath ?? null,
    pageNum,
  });
}

export async function registerDocxForOnlyOffice(
  docId: string,
  docxBase64: string
): Promise<string> {
  if (!isFullDesktopTauri()) {
    throw new Error("Localhost OOXML bridge requires Tauri runtime.");
  }
  return await invoke<string>("register_docx_for_onlyoffice", {
    docId,
    docxBase64,
  });
}

export async function createBackupSnapshot(
  project: BookProject,
  label = "Manual Backup"
): Promise<BackupEntry> {
  const json = JSON.stringify(project, null, 2);
  if (isFullDesktopTauri()) {
    const res = await invoke<{
      id: string;
      filename: string;
      label: string;
      created_at: number;
      size_bytes: number;
    }>("create_backup_snapshot", { projectJson: json, label });
    return {
      id: res.id,
      filename: res.filename,
      label: res.label,
      createdAt: res.created_at,
      sizeBytes: res.size_bytes,
      docCount: project.docs.length,
    };
  }
  const now = Date.now();
  const meta: BackupEntry = {
    id: `bak-${now}`,
    filename: `backup-${now}.json`,
    label,
    createdAt: now,
    sizeBytes: json.length,
    docCount: project.docs.length,
  };
  await studioDb.backups.put({ id: meta.id, meta, project }).catch(() => undefined);
  return meta;
}

export async function listBackupSnapshots(): Promise<BackupEntry[]> {
  if (isFullDesktopTauri()) {
    try {
      const list = await invoke<
        {
          id: string;
          filename: string;
          label: string;
          created_at: number;
          size_bytes: number;
        }[]
      >("list_backup_snapshots");
      return list.map((b) => ({
        id: b.id,
        filename: b.filename,
        label: b.label,
        createdAt: b.created_at,
        sizeBytes: b.size_bytes,
      }));
    } catch {
      return [];
    }
  }
  const rows = await studioDb.backups.toArray().catch(() => []);
  return rows.map((r) => r.meta).sort((a, b) => b.createdAt - a.createdAt);
}

export async function restoreBackupSnapshot(
  filenameOrId: string
): Promise<BookProject | null> {
  if (isFullDesktopTauri()) {
    const raw = await invoke<string>("restore_backup_snapshot", {
      filename: filenameOrId,
    });
    return JSON.parse(raw) as BookProject;
  }
  const row = await studioDb.backups.get(filenameOrId).catch(() => undefined);
  return row?.project ?? null;
}

export async function writeRecoverySnapshot(
  snapshot: RecoverySnapshot
): Promise<void> {
  await studioDb.recovery.put({ id: "latest", data: snapshot }).catch(() => undefined);
  if (isFullDesktopTauri()) {
    await invoke("write_recovery_snapshot", {
      recoveryJson: JSON.stringify(snapshot),
    }).catch(() => undefined);
  }
}

export async function readRecoverySnapshot(): Promise<RecoverySnapshot | null> {
  if (isFullDesktopTauri()) {
    try {
      const raw = await invoke<string | null>("read_recovery_snapshot");
      if (raw) return JSON.parse(raw) as RecoverySnapshot;
    } catch {
      // ignore
    }
  }
  const row = await studioDb.recovery.get("latest").catch(() => undefined);
  return row?.data ?? null;
}

export async function clearRecoverySnapshot(): Promise<void> {
  await studioDb.recovery.delete("latest").catch(() => undefined);
  if (isFullDesktopTauri()) {
    await invoke("clear_recovery_snapshot").catch(() => undefined);
  }
}

export async function runBuiltinLocalAi(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 320
): Promise<string> {
  if (!isFullDesktopTauri()) {
    const { runWebOfflineEditorialAi } = await import("./webOfflineAi");
    return await runWebOfflineEditorialAi(systemPrompt, userPrompt, maxTokens);
  }
  return await invoke<string>("run_builtin_local_ai", {
    systemPrompt,
    userPrompt,
    maxTokens,
  });
}

export async function getDictionaryStatus(): Promise<DictPackInfo[]> {
  if (!isFullDesktopTauri()) {
    return await getWebDictionaryStatus();
  }
  try {
    return await invoke<DictPackInfo[]>("get_dictionary_status");
  } catch {
    return await getWebDictionaryStatus();
  }
}

export async function lookupDictionary(
  query: string,
  pack: string = "all",
  limit = 24
): Promise<DictEntryResult[]> {
  if (!isFullDesktopTauri()) {
    return await lookupWebDictionary(query, pack, limit);
  }
  try {
    return await invoke<DictEntryResult[]>("lookup_dictionary", {
      query,
      pack,
      limit,
    });
  } catch {
    return await lookupWebDictionary(query, pack, limit);
  }
}

export async function lookupSynonyms(word: string): Promise<string[]> {
  if (!isFullDesktopTauri()) {
    return await lookupWebSynonyms(word);
  }
  try {
    return await invoke<string[]>("lookup_synonyms", { word });
  } catch {
    return await lookupWebSynonyms(word);
  }
}

export async function pickMultipleFilesForBatch(): Promise<string[]> {
  if (!isFullDesktopTauri()) {
    throw new Error("Native batch file selection runs inside the macOS desktop app.");
  }
  return await invoke<string[]>("pick_multiple_files");
}

async function parseWebDiskFile(file: File, sourcePath?: string): Promise<ImportedFileResult> {
  const cleanTitle = (file.name || "Imported Document").replace(/\.[^.]+$/, "").trim();
  const fmt = detectDocFileFormat(file.name, "docx");
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 4));
  const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
  if ((isZip && (fmt === "docx" || fmt === "dotx")) || /\.(docx|dotx)$/i.test(file.name)) {
    const { importDocxBytesToRichDoc } = await import("./docxRoundTrip");
    const rich = await importDocxBytesToRichDoc(new Uint8Array(buf), cleanTitle);
    return {
      title: rich.title,
      richHtml: rich.richHtml,
      markdown: rich.markdown,
      fileFormat: fmt,
      layoutPatch: rich.layoutPatch,
      sourcePath,
      docxBase64: rich.docxBase64,
    };
  }
  if (
    head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0 ||
    fmt === "rtf" ||
    fmt === "odt" ||
    fmt === "ott" ||
    /\.doc$/i.test(file.name)
  ) {
    const { parseAnyLegacyDocOrRtfBytes } = await import("./legacyDocParser");
    const parsed = await parseAnyLegacyDocOrRtfBytes(new Uint8Array(buf), file.name);
    return {
      title: parsed.title,
      richHtml: parsed.richHtml,
      markdown: parsed.markdown,
      fileFormat: fmt === "rtf" || fmt === "odt" || fmt === "ott" ? fmt : "docx",
      sourcePath,
    };
  }
  const txt = new TextDecoder("utf-8").decode(buf).normalize("NFC");
  if (fmt === "html") {
    const body = extractHtmlBody(txt);
    return { title: cleanTitle, richHtml: body, markdown: htmlToMarkdown(body).normalize("NFC"), fileFormat: "html", sourcePath };
  }
  return { title: cleanTitle, richHtml: markdownToHtml(txt), markdown: txt, fileFormat: fmt, sourcePath };
}

async function resolveWebDirHandle(dirPath: string): Promise<WebDirHandleLike | null> {
  const cached = webDirHandles.get(dirPath);
  if (cached) return cached.handle;
  const saved = await idbListFolderEntries();
  const hit = saved.find((s) => s.path === dirPath);
  if (hit) {
    webDirHandles.set(hit.path, { label: hit.label, handle: hit.handle });
    return hit.handle;
  }
  if (dirPath === "web-opfs://workspace" && typeof navigator?.storage?.getDirectory === "function") {
    try {
      const root = (await navigator.storage.getDirectory()) as unknown as WebDirHandleLike;
      webDirHandles.set(dirPath, { label: "Browser Workspace", handle: root });
      return root;
    } catch {
      return null;
    }
  }
  return null;
}

export async function pickBatchOutputFolder(): Promise<string | null> {
  if (!isFullDesktopTauri()) {
    const dirPicker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: Record<string, unknown>) => Promise<WebDirHandleLike>;
      }
    ).showDirectoryPicker;
    if (typeof dirPicker === "function") {
      try {
        const handle = await dirPicker({ mode: "readwrite" });
        const path = `webfs://${handle.name}`;
        webDirHandles.set(path, { label: handle.name, handle });
        void idbPutHandle(`dir::${path}`, { path, label: handle.name, handle });
        return path;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return null;
      }
    }
    return "browser-downloads";
  }
  return await invoke<string | null>("pick_output_folder");
}

export async function runBatchConversion(
  inputPaths: string[],
  outputFormat: string,
  outputDir: string
): Promise<string[]> {
  if (!isFullDesktopTauri()) {
    const results: string[] = [];
    for (const path of inputPaths) {
      const imported = await importDocumentFromPath(path);
      const fakeDoc: ManuscriptDoc = {
        id: `batch-${Date.now()}`,
        title: imported.title,
        category: "chapter",
        order: 0,
        updatedAt: Date.now(),
        fileFormat: imported.fileFormat,
        markdown: imported.markdown,
        richHtml: imported.richHtml,
        docxBase64: imported.docxBase64,
      };
      const saved = await exportProjectDocToFile(fakeDoc, outputFormat, outputDir);
      results.push(saved);
    }
    return results;
  }
  return await invoke<string[]>("batch_convert_files", {
    inputPaths,
    outputFormat,
    outputDir,
  });
}

export interface ImportedFileResult {
  title: string;
  richHtml: string;
  markdown: string;
  fileFormat: DocFileFormat;
  layoutPatch?: Partial<PageLayoutConfig>;
  sourcePath?: string;
  docxBase64?: string;
}

export async function importDocumentFromPath(
  filePath: string
): Promise<ImportedFileResult> {
  if (!isFullDesktopTauri()) {
    const ref = webDirFileHandles.get(filePath);
    if (ref?.fileHandle && typeof ref.fileHandle.getFile === "function") {
      await ensureWebHandlePermission(ref.fileHandle, "readwrite");
      const file = await ref.fileHandle.getFile();
      return await parseWebDiskFile(file, filePath);
    }
    for (const [dirPath, files] of webFallbackFolderFiles.entries()) {
      const hit = files.find((f) => `${dirPath}/${f.name}` === filePath);
      if (hit) return await parseWebDiskFile(hit, filePath);
    }
    throw new Error("Please select this folder again to grant browser file access.");
  }
  const res = await invoke<{
    title: string;
    content: string;
    is_html: boolean;
    source_path: string;
    docx_base64: string | null;
  }>("import_document_by_path", { filePath });

  const cleanTitle = (res.title || "Imported Document")
    .replace(/\.(docx|doc|odt|rtf|txt|md|html|dotx|ott|pdf)$/i, "")
    .trim();
  const fmt = detectDocFileFormat(res.source_path, "docx");

  let richFallbackHtml: string | undefined;
  let richFallbackMd: string | undefined;
  let layoutPatch: Partial<PageLayoutConfig> | undefined;

  if (res.docx_base64 && (fmt === "docx" || fmt === "dotx")) {
    try {
      const { importDocxBytesToRichDoc } = await import("./docxRoundTrip");
      const bin = Uint8Array.from(atob(res.docx_base64), (c) => c.charCodeAt(0));
      const rich = await importDocxBytesToRichDoc(bin, cleanTitle);
      richFallbackHtml = rich.richHtml;
      richFallbackMd = rich.markdown;
      layoutPatch = rich.layoutPatch;
    } catch {
      // ignore fallback parse error
    }
  }

  const wcHtml = (res.is_html ? res.content : markdownToHtml(res.content || "")).normalize("NFC");
  if (richFallbackHtml && richFallbackMd !== undefined) {
    return {
      title: cleanTitle,
      richHtml: richFallbackHtml,
      markdown: richFallbackMd,
      fileFormat: fmt,
      layoutPatch,
      sourcePath: res.source_path,
      docxBase64: res.docx_base64 ?? undefined,
    };
  }
  const md = res.is_html ? htmlToMarkdown(wcHtml) : res.content;
  return {
    title: cleanTitle,
    richHtml: wcHtml || "<p></p>",
    markdown: md.normalize("NFC"),
    fileFormat: fmt,
    layoutPatch,
    sourcePath: res.source_path,
    docxBase64: res.docx_base64 ?? undefined,
  };
}

export async function drainPendingOpenedFiles(): Promise<string[]> {
  if (!isFullDesktopTauri()) return [];
  try {
    return await invoke<string[]>("drain_pending_opened_files");
  } catch {
    return [];
  }
}

export async function registerMacosFileAssociations(): Promise<string> {
  if (!isFullDesktopTauri()) {
    return "macOS Finder Open With registration requires the desktop .app bundle.";
  }
  return await invoke<string>("register_macos_file_associations");
}

export async function getQuickAccessFolders(): Promise<QuickFolderInfo[]> {
  if (!isFullDesktopTauri()) {
    const saved = await idbListFolderEntries();
    const out: QuickFolderInfo[] = [];
    for (const entry of saved) {
      webDirHandles.set(entry.path, { label: entry.label, handle: entry.handle });
      out.push({ id: entry.path, label: entry.label, path: entry.path, doc_count: 0 });
    }
    for (const [dirPath, files] of webFallbackFolderFiles.entries()) {
      if (!webDirHandles.has(dirPath)) {
        out.push({
          id: dirPath,
          label: dirPath.replace(/^web-picker:\/\//, ""),
          path: dirPath,
          doc_count: files.filter((f) => WEB_DOC_EXT_RE.test(f.name)).length,
        });
      }
    }
    if (typeof navigator?.storage?.getDirectory === "function" && !webDirHandles.has("web-opfs://workspace")) {
      out.push({ id: "web-opfs", label: "Browser Workspace", path: "web-opfs://workspace", doc_count: 0 });
    }
    return out;
  }
  try {
    return await invoke<QuickFolderInfo[]>("get_quick_access_folders");
  } catch {
    return [];
  }
}

export async function pickFolderToPin(): Promise<string | null> {
  if (!isFullDesktopTauri()) {
    const dirPicker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: Record<string, unknown>) => Promise<WebDirHandleLike>;
      }
    ).showDirectoryPicker;
    if (typeof dirPicker === "function") {
      try {
        const handle = await dirPicker({ mode: "readwrite" });
        const path = `webfs://${handle.name}`;
        webDirHandles.set(path, { label: handle.name, handle });
        await idbPutHandle(`dir::${path}`, { path, label: handle.name, handle });
        return path;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return null;
      }
    }
    // Fallback for browsers or embedded frames blocking showDirectoryPicker
    return await new Promise<string | null>((resolve) => {
      const inp = document.createElement("input");
      inp.type = "file";
      (inp as HTMLInputElement & { webkitdirectory?: boolean }).webkitdirectory = true;
      inp.multiple = true;
      inp.onchange = () => {
        const files = Array.from(inp.files || []);
        if (!files.length) {
          resolve(null);
          return;
        }
        const rel = (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath || files[0].name;
        const folderName = rel.split("/")[0] || "Selected Folder";
        const key = `web-picker://${folderName}`;
        webFallbackFolderFiles.set(key, files);
        resolve(key);
      };
      inp.click();
    });
  }
  return await invoke<string | null>("pick_folder_path");
}

export async function listFolderDocuments(dirPath: string): Promise<DiskDocEntry[]> {
  if (!isFullDesktopTauri()) {
    const out: DiskDocEntry[] = [];
    const fallbackFiles = webFallbackFolderFiles.get(dirPath);
    if (fallbackFiles) {
      for (const f of fallbackFiles) {
        if (!WEB_DOC_EXT_RE.test(f.name)) continue;
        const ext = f.name.split(".").pop()?.toLowerCase() || "txt";
        out.push({
          name: f.name,
          path: `${dirPath}/${f.name}`,
          ext,
          size_bytes: f.size,
          modified_ms: f.lastModified || Date.now(),
        });
      }
      return out.sort((a, b) => b.modified_ms - a.modified_ms);
    }
    const dirHandle = await resolveWebDirHandle(dirPath);
    if (!dirHandle) return [];
    const allowed = await ensureWebHandlePermission(dirHandle, "read");
    if (!allowed) return [];
    try {
      for await (const [name, entry] of dirHandle.entries()) {
        if (entry.kind === "directory" || !WEB_DOC_EXT_RE.test(name)) continue;
        const fh = entry as WebFileHandleLike;
        const file = typeof fh.getFile === "function" ? await fh.getFile() : null;
        const fullPath = `${dirPath}/${name}`;
        webDirFileHandles.set(fullPath, { dirPath, fileHandle: fh });
        out.push({
          name,
          path: fullPath,
          ext: name.split(".").pop()?.toLowerCase() || "docx",
          size_bytes: file?.size ?? 0,
          modified_ms: file?.lastModified ?? Date.now(),
        });
      }
    } catch {
      return [];
    }
    return out.sort((a, b) => b.modified_ms - a.modified_ms);
  }
  try {
    return await invoke<DiskDocEntry[]>("list_folder_documents", { dirPath });
  } catch {
    return [];
  }
}

export async function batchRenameDiskFiles(
  paths: string[],
  ops: BatchRenameOps
): Promise<RenameResultEntry[]> {
  if (!isFullDesktopTauri()) {
    const renamed: RenameResultEntry[] = [];
    for (let idx = 0; idx < paths.length; idx++) {
      const oldPath = paths[idx];
      const ref = webDirFileHandles.get(oldPath);
      if (!ref || typeof ref.fileHandle.getFile !== "function") continue;
      const dir = await resolveWebDirHandle(ref.dirPath);
      if (!dir) continue;
      const ok = await ensureWebHandlePermission(dir, "readwrite");
      if (!ok) continue;
      const oldFile = await ref.fileHandle.getFile();
      const dot = oldFile.name.lastIndexOf(".");
      const stem = dot > 0 ? oldFile.name.slice(0, dot) : oldFile.name;
      const ext = dot > 0 ? oldFile.name.slice(dot) : "";
      let nextStem = stem;
      if (ops.find) {
        nextStem = nextStem.split(ops.find).join(ops.replace || "");
      }
      if (ops.case_mode === "upper") nextStem = nextStem.toUpperCase();
      else if (ops.case_mode === "lower") nextStem = nextStem.toLowerCase();
      else if (ops.case_mode === "title") {
        nextStem = nextStem.replace(/\b\w/g, (c) => c.toUpperCase());
      } else if (ops.case_mode === "kebab") {
        nextStem = nextStem.trim().toLowerCase().replace(/[\s_]+/g, "-");
      } else if (ops.case_mode === "snake") {
        nextStem = nextStem.trim().toLowerCase().replace(/[\s-]+/g, "_");
      }
      const numStr =
        typeof ops.seq_start === "number"
          ? `${String(ops.seq_start + idx).padStart(2, "0")}_`
          : "";
      const newName = `${ops.prefix || ""}${numStr}${nextStem}${ops.suffix || ""}${ext}`.replace(/[<>:"/\\|?*]+/g, "_");
      if (newName === oldFile.name) continue;
      const bytes = await oldFile.arrayBuffer();
      const targetHandle = await dir.getFileHandle(newName, { create: true });
      const writable = await targetHandle.createWritable();
      await writable.write(new Blob([bytes]));
      await writable.close();
      if (typeof dir.removeEntry === "function") {
        await dir.removeEntry(oldFile.name).catch(() => undefined);
      }
      const newPath = `${ref.dirPath}/${newName}`;
      webDirFileHandles.delete(oldPath);
      webDirFileHandles.set(newPath, { dirPath: ref.dirPath, fileHandle: targetHandle });
      renamed.push({ old_path: oldPath, new_path: newPath, ok: true });
    }
    return renamed;
  }
  return await invoke<RenameResultEntry[]>("batch_rename_disk_files", { paths, ops });
}

export async function exportProjectDocToFile(
  doc: ManuscriptDoc,
  targetFormat: string,
  outputDir: string
): Promise<string> {
  const html = doc.richHtml || markdownToHtml(doc.markdown || "");
  if (isFullDesktopTauri()) {
    return await invoke<string>("export_project_doc_to_file", {
      docHtml: html,
      docMarkdown: doc.markdown || "",
      docxBase64: doc.docxBase64 ?? null,
      title: doc.title || "Untitled Document",
      targetFormat,
      outputDir,
    });
  }
  const ext = targetFormat.replace(/^\./, "").toLowerCase() as ExportFormat;
  const dirHandle = outputDir && outputDir !== "browser-downloads" ? await resolveWebDirHandle(outputDir) : null;
  if (dirHandle && ext !== "pdf") {
    const ok = await ensureWebHandlePermission(dirHandle, "readwrite");
    if (ok) {
      let blob: Blob;
      let filename: string;
      if (ext === "docx") {
        const { buildDocxBytesFromHtml } = await import("./docxRoundTrip");
        const bytes = await buildDocxBytesFromHtml(html, {
          title: doc.title || "Untitled Document",
          author: "Author",
          layout: {
            paperSize: "a4",
            margins: "normal",
            orientation: "portrait",
            columns: 1,
            multiplePages: true,
            firstLineIndent: false,
            letterSpacing: 0,
            paragraphSpacing: 8,
            dropCap: false,
            showLineNumbers: false,
            differentFirstPage: false,
            mirrorMargins: false,
            tableStyle: "classic",
            pageColor: "#ffffff",
            pageBorder: "none",
            watermark: "",
            viewMode: "print",
            showHeader: false,
            headerText: "",
            showFooter: false,
            footerText: "",
            showPageNumbers: true,
            pageNumberStyle: "numeric",
            showCoverPage: false,
            coverTitle: doc.title || "Untitled Document",
            coverSubtitle: "",
            coverAuthor: "Author",
            coverStyle: "vintage-parchment",
            ...(doc.docLayout || {}),
          },
          fontFamily: /[\u1000-\u109F\uAA60-\uAA7F]/.test(doc.markdown || "") ? "Pyidaungsu" : "Calibri",
        });
        filename = `${(doc.title || "Untitled").replace(/[<>:"/\\|?*]+/g, "_")}.docx`;
        blob = new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
      } else {
        const { buildBrowserExportFileBlob } = await import("./webExportEngine");
        const built = await buildBrowserExportFileBlob(doc.markdown || "", doc.title || "Untitled", ext);
        blob = built.blob;
        filename = built.filename;
      }
      const fh = await dirHandle.getFileHandle(filename, { create: true });
      const writable = await fh.createWritable();
      await writable.write(blob);
      await writable.close();
      return `${outputDir}/${filename}`;
    }
  }
  const { exportInBrowserAllFormats } = await import("./webExportEngine");
  return await exportInBrowserAllFormats(doc.markdown || "", doc.title || "Untitled", ext);
}

export async function saveFormattedDocumentFile(
  doc: ManuscriptDoc,
  format: DocFileFormat,
  options?: { targetPath?: string; customName?: string; promptSaveAs?: boolean }
): Promise<string | null> {
  const html = doc.richHtml || markdownToHtml(doc.markdown || "");
  const name = (options?.customName?.trim() || doc.title || "Untitled Document").replace(/[<>:"/\\|?*]+/g, "_");
  if (!isFullDesktopTauri()) {
    const mapped: ExportFormat =
      format === "dotx" ? "docx" : format === "ott" ? "odt" : (format as ExportFormat);
    // Acquire Save picker BEFORE async blob generation so Chrome Windows keeps user gesture!
    let webHandle: WebFileHandleLike | null = options?.promptSaveAs
      ? null
      : (webDocFileHandles.get(doc.id) ?? (await idbGetHandle<WebFileHandleLike>(`doc::${doc.id}`)));
    if (!webHandle && mapped !== "pdf") {
      const picked = await pickWebSaveHandleSync(
        `${name}.${format}`,
        `${format.toUpperCase()} Document`,
        format === "html" ? "text/html" : format === "txt" ? "text/plain" : "application/octet-stream",
        `.${format}`
      );
      if (picked === "aborted") return null;
      if (picked) {
        webHandle = picked;
        webDocFileHandles.set(doc.id, picked);
        void idbPutHandle(`doc::${doc.id}`, picked);
      }
    }
    const { buildBrowserExportFileBlob } = await import("./webExportEngine");
    const built = await buildBrowserExportFileBlob(doc.markdown || "", name, mapped);
    if (webHandle) {
      const wrote = await writeBlobWithWebSaveHandle(webHandle, built.blob);
      if (wrote) return webHandle.name || built.filename;
    }
    triggerWebBlobDownload(built.blob, built.filename);
    return `Downloads/${built.filename}`;
  }
  return await invoke<string | null>("save_formatted_document_file", {
    docHtml: html,
    docMarkdown: doc.markdown || "",
    docxBase64: doc.docxBase64 ?? null,
    format,
    defaultName: name,
    targetPath: options?.promptSaveAs ? null : (options?.targetPath ?? null),
  });
}

export async function fetchUrlAsDocument(url: string): Promise<FetchedUrlDoc> {
  if (isFullDesktopTauri()) {
    return await invoke<FetchedUrlDoc>("fetch_url_document", { url });
  }
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const html = await resp.text();
    const matchTitle = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
    return {
      url,
      title: matchTitle?.[1]?.trim() || "Imported Web Page",
      html: html.replace(/[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*/i, ""),
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (/load failed|failed to fetch|networkerror/i.test(raw)) {
      throw new Error(
        "Browser CORS လုံခြုံရေးကြောင့် ဤ Website ကို တိုက်ရိုက်မဖတ်နိုင်ပါ — စာသားကို Copy ကူးပြီး 'Create from Clipboard' သုံးပါ (သို့မဟုတ် macOS Desktop App ဖြင့် ဖွင့်ပါ)။"
      );
    }
    throw err;
  }
}

export async function getStorageOverview(): Promise<StorageOverviewInfo | null> {
  if (!isFullDesktopTauri()) {
    try {
      const est = navigator.storage?.estimate
        ? await navigator.storage.estimate()
        : { usage: 0 };
      const backups = await studioDb.backups.toArray().catch(() => []);
      const proj = await studioDb.projects.get("current").catch(() => undefined);
      const projBytes = proj ? JSON.stringify(proj.data).length : 0;
      const backupsBytes = backups.reduce((sum, b) => sum + (b.meta?.sizeBytes || 0), 0);
      return {
        workspace_path: "Browser Offline Storage (IndexedDB + Service Worker Cache)",
        project_bytes: projBytes,
        manuscript_bytes: projBytes,
        documents_bytes: projBytes,
        backups_bytes: backupsBytes,
        exports_bytes: 0,
        dicts_bytes: 39_500_000,
        binaries_bytes: Math.max(0, (est.usage || 0) - projBytes - backupsBytes),
        backup_count: backups.length,
        doc_file_count: proj?.data?.docs?.length ?? 0,
      };
    } catch {
      return null;
    }
  }
  try {
    return await invoke<StorageOverviewInfo>("get_storage_overview");
  } catch {
    return null;
  }
}

export async function pruneOldBackups(keepLatest = 10): Promise<number> {
  if (!isFullDesktopTauri()) {
    const rows = await studioDb.backups.toArray().catch(() => []);
    const sorted = rows.sort((a, b) => b.meta.createdAt - a.meta.createdAt);
    const toDelete = sorted.slice(keepLatest);
    for (const r of toDelete) {
      await studioDb.backups.delete(r.id).catch(() => undefined);
    }
    return toDelete.length;
  }
  return await invoke<number>("prune_old_backups", { keepLatest });
}

export async function lookupWordnetSynonymsBatch(
  words: string[]
): Promise<Record<string, string[]>> {
  if (words.length === 0) return {};
  if (!isFullDesktopTauri()) {
    return await lookupWebWordnetSynonymsBatch(words);
  }
  try {
    return await invoke<Record<string, string[]>>("lookup_wordnet_synonyms_batch", {
      words,
    });
  } catch {
    return await lookupWebWordnetSynonymsBatch(words);
  }
}

export async function runOfflineParaphraseNeural(
  text: string,
  engine: string,
  mode: string,
  temperature = 0.62
): Promise<string> {
  if (!isFullDesktopTauri()) {
    const { runWebOfflineParaphrase } = await import("./webOfflineAi");
    return await runWebOfflineParaphrase(text, mode);
  }
  return await invoke<string>("run_offline_paraphrase_neural", {
    text,
    engine,
    mode,
    temperature,
  });
}
