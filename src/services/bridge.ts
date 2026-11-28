import { invoke } from "@tauri-apps/api/core";
import Dexie, { type Table } from "dexie";
import { htmlToMarkdown, markdownToHtml } from "./markdown";
import { buildDocxBytesFromHtml, importDocxBytesToRichDoc } from "./docxRoundTrip";
import { getWebDictionaryStatus, lookupWebDictionary } from "./webDictionary";
import type { ExportPdfOptions } from "./exportCompiler";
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

const STORAGE_KEY = "inkwell_studio_project_v1";

class StudioDB extends Dexie {
  projects!: Table<{ id: string; data: BookProject }, string>;
  recovery!: Table<{ id: string; data: RecoverySnapshot }, string>;
  backups!: Table<
    { id: string; meta: BackupEntry; project: BookProject },
    string
  >;
  constructor() {
    super("InkwellStudioDB");
    this.version(1).stores({ projects: "id" });
    this.version(2).stores({
      projects: "id",
      recovery: "id",
      backups: "id",
    });
  }
}

const studioDb = new StudioDB();

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const DEFAULT_PROJECT: BookProject = {
  id: "book-1",
  title: "Untitled Manuscript",
  author: "Author",
  language: "my-MM",
  docs: [
    {
      id: "ch-1",
      title: "Chapter 1: The Beginning",
      category: "chapter",
      order: 0,
      updatedAt: Date.now(),
      fileFormat: "docx",
      markdown:
        "# Chapter 1: The Beginning\n\nစာရေးခြင်းကို ဤနေရာမှ စတင်နိုင်ပါသည်။\n\n> Tip: Switch between **Rich Text (Tiptap)** and **Markdown (CodeMirror)** anytime using the top toolbar.",
    },
    {
      id: "char-1",
      title: "Main Protagonist",
      category: "character",
      order: 1,
      updatedAt: Date.now(),
      markdown:
        "# Main Protagonist\n\n- **Role:** Lead character\n- **Goal:** Complete the manuscript\n- **Notes:** Add character traits and timeline details here.",
    },
    {
      id: "note-1",
      title: "Research & Citations",
      category: "note",
      order: 2,
      updatedAt: Date.now(),
      markdown:
        "# Research & Citations\n\nKeep your background research, references, and outline notes organized here.",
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

  if (isTauriRuntime()) {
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

  const savedDexie = await studioDb.projects.get("current").catch(() => undefined);
  if (savedDexie?.data) {
    const parsed = sanitize(savedDexie.data);
    if (parsed.docs.length > 0) return parsed;
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = sanitize(JSON.parse(saved) as BookProject);
      if (parsed.docs.length > 0) return parsed;
    } catch {
      // Fallback to default if corrupted
    }
  }
  await studioDb.projects.put({ id: "current", data: DEFAULT_PROJECT }).catch(() => undefined);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PROJECT));
  return DEFAULT_PROJECT;
}

const lastSavedDocTextCache = new Map<string, string>();

export async function saveProject(project: BookProject): Promise<void> {
  // Strip heavy base64 docx mirrors from JSON/localStorage snapshots (native .docx files live on disk)
  const compact: BookProject = {
    ...project,
    docs: project.docs.map((d) =>
      d.docxBase64 && d.docxBase64.length > 180_000
        ? { ...d, docxBase64: undefined }
        : d
    ),
  };
  await studioDb.projects.put({ id: "current", data: compact }).catch(() => undefined);
  const compactJson = JSON.stringify(compact);
  try {
    localStorage.setItem(STORAGE_KEY, compactJson);
  } catch {
    // Dexie handles large docs with embedded images when localStorage quota is exceeded
  }
  if (isTauriRuntime()) {
    await invoke("write_manuscript_file", {
      relativePath: "project.json",
      content: compactJson,
    });
    for (const doc of project.docs) {
      const safeId = doc.id.replace(/[^a-zA-Z0-9_-]/g, "_");
      const contentKey = `${doc.updatedAt}:${doc.markdown.length}`;
      if (lastSavedDocTextCache.get(safeId) === contentKey) continue;
      lastSavedDocTextCache.set(safeId, contentKey);
      await invoke("write_manuscript_file", {
        relativePath: `manuscript/${safeId}.md`,
        content: doc.markdown,
      });
    }
  }
}

export async function checkSystemTools(): Promise<SystemToolsStatus> {
  if (isTauriRuntime()) {
    try {
      return await invoke<SystemToolsStatus>("check_system_tools");
    } catch {
      // ignore
    }
  }
  return {
    ollama: false,
    pandoc: false,
    typst: false,
    tesseract: false,
    git: false,
    wordcraft: false,
    builtinAi: false,
  };
}

export type ExportFormat =
  | "pdf"
  | "docx"
  | "epub"
  | "odt"
  | "rtf"
  | "html"
  | "tex"
  | "md"
  | "txt"
  | "xml";

export async function exportManuscriptWithPandoc(
  markdownContent: string,
  outputFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<string> {
  if (isTauriRuntime()) {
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

  // Browser offline export fallback: styled PDF Print, standalone HTML, or Markdown/Text download
  if (format === "pdf") {
    const htmlBody = markdownToHtml(markdownContent);
    const printWin = window.open("", "_blank", "width=900,height=720");
    if (printWin) {
      const safeTitle = (outputFilename || "Inkwell_Document").replace(/</g, "&lt;");
      const pageSizeCss = options?.paperSize === "us-letter" ? "letter" : "A4";
      const orientCss = options?.orientation === "landscape" ? "landscape" : "portrait";
      printWin.document.open();
      printWin.document.write(`<!doctype html>
<html lang="my">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  @page { size: ${pageSizeCss} ${orientCss}; margin: 22mm; }
  body { font-family: "Pyidaungsu", "Padauk", "Noto Sans Myanmar", Georgia, serif; line-height: 1.75; color: #111827; max-width: 780px; margin: 0 auto; padding: 12px; }
  h1, h2, h3 { line-height: 1.35; color: #0f172a; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
  blockquote { border-left: 3px solid #ec4899; padding-left: 12px; color: #475569; margin: 12px 0; }
  img { max-width: 100%; height: auto; }
</style>
</head>
<body>${htmlBody}</body>
</html>`);
      printWin.document.close();
      setTimeout(() => {
        printWin.focus();
        printWin.print();
      }, 300);
      return `Opened Print-to-PDF dialog for ${outputFilename}.pdf`;
    }
  }

  if (format === "html") {
    const htmlDoc = `<!doctype html><html lang="my"><head><meta charset="utf-8"/><title>${outputFilename}</title><style>body{font-family:"Pyidaungsu","Padauk",sans-serif;max-width:780px;margin:40px auto;padding:0 20px;line-height:1.75;color:#111827}</style></head><body>${markdownToHtml(markdownContent)}</body></html>`;
    const blob = new Blob([htmlDoc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${outputFilename}.html`;
    a.click();
    URL.revokeObjectURL(url);
    return `Downloaded ${outputFilename}.html`;
  }

  const blob = new Blob([markdownContent], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${outputFilename}.${format === "md" || format === "txt" ? format : "md"}`;
  a.click();
  URL.revokeObjectURL(url);
  return `Downloaded ${outputFilename}.${format}`;
}

export async function saveDocumentAs(
  markdownContent: string,
  defaultFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<string | null> {
  if (isTauriRuntime()) {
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
  const bytes = await buildDocxBytesFromHtml(richHtml, opts);
  const base64Data = uint8ArrayToBase64(bytes);
  if (isTauriRuntime()) {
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${outputFilename}.docx`;
  a.click();
  URL.revokeObjectURL(url);
  return `Downloaded ${outputFilename}.docx`;
}

export async function openFileNative(path: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("open_file_native", { path });
  }
}

export async function createGitSnapshot(message: string): Promise<string> {
  if (isTauriRuntime()) {
    return await invoke<string>("git_snapshot", { message });
  }
  return "Saved locally in browser storage (Run in macOS Tauri app for Git commit)";
}

export async function runTesseractOcr(
  imagePath: string,
  lang: string
): Promise<string> {
  if (isTauriRuntime()) {
    return await invoke<string>("run_tesseract_ocr", { imagePath, lang });
  }
  throw new Error(
    "Tesseract OCR requires the macOS Tauri desktop app (`pnpm tauri dev`)."
  );
}

export async function ensureOllamaRunning(): Promise<"running" | "started" | "browser"> {
  if (isTauriRuntime()) {
    const res = await invoke<string>("ensure_ollama_running");
    return res === "started" ? "started" : "running";
  }
  return "browser";
}

export async function listSystemFonts(): Promise<string[]> {
  const bundled = [
    "Padauk",
    "Noto Sans Myanmar",
    "Noto Serif Myanmar",
    "Myanmar3",
    "Pyidaungsu",
    "Charter",
    "Georgia",
  ];
  if (isTauriRuntime()) {
    try {
      const sys = await invoke<string[]>("list_system_fonts");
      return Array.from(new Set([...bundled, ...sys]));
    } catch {
      return bundled;
    }
  }
  return [...bundled, "SF Pro Text", "Times New Roman", "Palatino", "Menlo"];
}

export async function listOfflineVoices(): Promise<string[]> {
  if (isTauriRuntime()) {
    try {
      const voices = await invoke<string[]>("list_offline_voices");
      return ["Default", ...voices];
    } catch {
      return ["Default"];
    }
  }
  return ["Default"];
}

export async function speakTextNative(
  text: string,
  rate: number,
  voice?: string
): Promise<boolean> {
  if (isTauriRuntime()) {
    await invoke("speak_text", { text, rate, voice });
    return true;
  }
  return false;
}

export async function stopSpeakingNative(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("stop_speaking");
  }
}

export async function listGitHistory(): Promise<string[]> {
  if (isTauriRuntime()) {
    try {
      return await invoke<string[]>("list_git_history");
    } catch {
      return [];
    }
  }
  return [];
}

export async function revealInFinder(path: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("reveal_in_finder", { path });
  }
}

export interface ImportedDocResult {
  title: string;
  markdown: string;
  richHtml?: string;
  fileFormat?: "docx" | "md";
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
  if (isTauriRuntime()) {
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
    input.accept = ".docx,.doc,.md,.txt,.html,.rtf";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const title = file.name.replace(/\.[^.]+$/, "");
      const buf = await file.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 4));
      const isZipDocx =
        head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
      const isOleDoc =
        head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;

      if (isZipDocx || file.name.toLowerCase().endsWith(".docx")) {
        const rich = await importDocxBytesToRichDoc(new Uint8Array(buf), title);
        resolve({
          title: rich.title,
          richHtml: rich.richHtml,
          markdown: rich.markdown,
          fileFormat: "docx",
          layoutPatch: rich.layoutPatch,
          docxBase64: rich.docxBase64,
        });
      } else if (isOleDoc) {
        window.alert(
          "Legacy .doc files require the macOS desktop app (Inkwell Studio.app)."
        );
        resolve(null);
      } else if (file.name.toLowerCase().endsWith(".html")) {
        const txt = new TextDecoder("utf-8").decode(buf).normalize("NFC");
        resolve({ title, richHtml: txt, markdown: htmlToMarkdown(txt).normalize("NFC"), fileFormat: "docx" });
      } else {
        const txt = new TextDecoder("utf-8").decode(buf).normalize("NFC");
        resolve({ title, richHtml: markdownToHtml(txt), markdown: txt, fileFormat: "docx" });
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
  const html = doc.richHtml || markdownToHtml(doc.markdown || "");
  const bytes = await buildDocxBytesFromHtml(html, {
    title: doc.title || "Untitled Document",
    author: layout.coverAuthor || "Author",
    layout,
    fontFamily,
    myanmarFontFamily,
    docStyles,
  });
  const docxBase64 = uint8ArrayToBase64(bytes);

  if (isTauriRuntime()) {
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

  if (options?.promptSaveAs) {
    const blob = new Blob(
      [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
      { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(doc.title || "Untitled Document").replace(/\s+/g, "_")}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return { docxBase64 };
}

export async function wordcraftGetDocInfo(
  docxBase64?: string,
  sourcePath?: string
): Promise<Record<string, unknown> | null> {
  if (!isTauriRuntime()) return null;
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
  if (!isTauriRuntime()) {
    throw new Error("wordcraft-cli native rendering runs in Inkwell Studio desktop app.");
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
  if (!isTauriRuntime()) {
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
  if (isTauriRuntime()) {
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
  if (isTauriRuntime()) {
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
  if (isTauriRuntime()) {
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
  if (isTauriRuntime()) {
    await invoke("write_recovery_snapshot", {
      recoveryJson: JSON.stringify(snapshot),
    }).catch(() => undefined);
  }
}

export async function readRecoverySnapshot(): Promise<RecoverySnapshot | null> {
  if (isTauriRuntime()) {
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
  if (isTauriRuntime()) {
    await invoke("clear_recovery_snapshot").catch(() => undefined);
  }
}

export async function runBuiltinLocalAi(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 320
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Built-in GGUF local model runs inside the Inkwell Studio macOS Desktop app."
    );
  }
  return await invoke<string>("run_builtin_local_ai", {
    systemPrompt,
    userPrompt,
    maxTokens,
  });
}

export async function getDictionaryStatus(): Promise<DictPackInfo[]> {
  if (!isTauriRuntime()) {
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
  if (!isTauriRuntime()) {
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
  if (!isTauriRuntime()) return [];
  try {
    return await invoke<string[]>("lookup_synonyms", { word });
  } catch {
    return [];
  }
}

export async function pickMultipleFilesForBatch(): Promise<string[]> {
  if (!isTauriRuntime()) {
    throw new Error("Native batch file selection runs inside the macOS desktop app.");
  }
  return await invoke<string[]>("pick_multiple_files");
}

export async function pickBatchOutputFolder(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return await invoke<string | null>("pick_output_folder");
}

export async function runBatchConversion(
  inputPaths: string[],
  outputFormat: string,
  outputDir: string
): Promise<string[]> {
  if (!isTauriRuntime()) {
    throw new Error("Batch conversion runs in Inkwell Studio macOS Desktop App.");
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
  if (!isTauriRuntime()) {
    throw new Error("Direct path import runs in Inkwell Studio macOS Desktop App.");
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
  if (!isTauriRuntime()) return [];
  try {
    return await invoke<string[]>("drain_pending_opened_files");
  } catch {
    return [];
  }
}

export async function registerMacosFileAssociations(): Promise<string> {
  if (!isTauriRuntime()) {
    return "macOS Finder Open With registration requires the desktop .app bundle.";
  }
  return await invoke<string>("register_macos_file_associations");
}

export async function getQuickAccessFolders(): Promise<QuickFolderInfo[]> {
  if (!isTauriRuntime()) return [];
  try {
    return await invoke<QuickFolderInfo[]>("get_quick_access_folders");
  } catch {
    return [];
  }
}

export async function pickFolderToPin(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return await invoke<string | null>("pick_folder_path");
}

export async function listFolderDocuments(dirPath: string): Promise<DiskDocEntry[]> {
  if (!isTauriRuntime()) return [];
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
  if (!isTauriRuntime()) {
    throw new Error("Renaming files on disk runs inside Inkwell Studio desktop app.");
  }
  return await invoke<RenameResultEntry[]>("batch_rename_disk_files", { paths, ops });
}

export async function exportProjectDocToFile(
  doc: ManuscriptDoc,
  targetFormat: string,
  outputDir: string
): Promise<string> {
  const html = doc.richHtml || markdownToHtml(doc.markdown || "");
  if (isTauriRuntime()) {
    return await invoke<string>("export_project_doc_to_file", {
      docHtml: html,
      docMarkdown: doc.markdown || "",
      docxBase64: doc.docxBase64 ?? null,
      title: doc.title || "Untitled Document",
      targetFormat,
      outputDir,
    });
  }
  // Browser fallback download
  const ext = targetFormat.replace(/^\./, "").toLowerCase();
  const content = ext === "html" ? `<!DOCTYPE html><html><body>${html}</body></html>` : doc.markdown || "";
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(doc.title || "Untitled").replace(/\s+/g, "_")}.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
  return a.download;
}

export async function saveFormattedDocumentFile(
  doc: ManuscriptDoc,
  format: DocFileFormat,
  options?: { targetPath?: string; customName?: string; promptSaveAs?: boolean }
): Promise<string | null> {
  const html = doc.richHtml || markdownToHtml(doc.markdown || "");
  const name = options?.customName?.trim() || doc.title || "Untitled Document";
  if (!isTauriRuntime()) {
    await exportProjectDocToFile({ ...doc, title: name }, format, "");
    return `${name}.${format}`;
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
  if (isTauriRuntime()) {
    return await invoke<FetchedUrlDoc>("fetch_url_document", { url });
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const html = await resp.text();
  const matchTitle = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  return {
    url,
    title: matchTitle?.[1]?.trim() || "Imported Web Page",
    html: html.replace(/[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*/i, ""),
  };
}

export async function getStorageOverview(): Promise<StorageOverviewInfo | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<StorageOverviewInfo>("get_storage_overview");
  } catch {
    return null;
  }
}

export async function pruneOldBackups(keepLatest = 10): Promise<number> {
  if (!isTauriRuntime()) return 0;
  return await invoke<number>("prune_old_backups", { keepLatest });
}

export async function lookupWordnetSynonymsBatch(
  words: string[]
): Promise<Record<string, string[]>> {
  if (!isTauriRuntime() || words.length === 0) return {};
  try {
    return await invoke<Record<string, string[]>>("lookup_wordnet_synonyms_batch", {
      words,
    });
  } catch {
    return {};
  }
}

export async function runOfflineParaphraseNeural(
  text: string,
  engine: string,
  mode: string,
  temperature = 0.62
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Local neural paraphrase requires the Inkwell Studio macOS desktop runtime.");
  }
  return await invoke<string>("run_offline_paraphrase_neural", {
    text,
    engine,
    mode,
    temperature,
  });
}
