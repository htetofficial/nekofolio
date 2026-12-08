/* Non-Blocking Incremental Persistence Engine (Dexie IndexedDB v4 + Per-Doc Dirty Writes)
 *
 * Fixes all critical persistence bottlenecks & data-loss risks:
 * 1. REMOVES synchronous full-project `localStorage.setItem(JSON.stringify(project))` that blocked the UI thread.
 * 2. Stores project metadata (`projectMeta`) separately from individual documents (`documents` table),
 *    writing ONLY dirty/changed documents in an atomic IndexedDB transaction instead of rewriting the whole book.
 * 3. NEVER swallows storage errors silently: returns structured `SaveStatusEvent` and emits visible alerts
 *    through `subscribeSaveStatus` so the UI displays a Save Failure Recovery Banner with 1-click JSON backup.
 * 4. Seamlessly migrates legacy v1-v3 `projects["current"]` / `localStorage` data without losing user work.
 */
import Dexie, { type Table } from "dexie";
import { sha256Hex } from "../services/securityGuard";
import type {
  BackupEntry,
  BookProject,
  ManuscriptDoc,
  RecoverySnapshot,
} from "../types/studio";

export const LEGACY_STORAGE_KEY = "inkwell_studio_project_v1";

export interface WebVersionEntry {
  id: string;
  hash: string;
  message: string;
  createdAt: number;
}

export interface ProjectMetaRecord {
  id: string;
  projectId: string;
  title: string;
  author: string;
  language: string;
  isbn?: string;
  publisher?: string;
  frontMatter?: string;
  backMatter?: string;
  autoNumberChapters?: boolean;
  layout?: BookProject["layout"];
  styles?: BookProject["styles"];
  citations?: BookProject["citations"];
  docOrder: string[];
  updatedAt: number;
}

export interface SaveStatusEvent {
  ok: boolean;
  timestamp: number;
  engine: "indexeddb" | "tauri+indexeddb" | "failed";
  savedDocIds: string[];
  totalDocs: number;
  durationMs: number;
  error?: string;
  quotaExceeded?: boolean;
}

export interface CustomFontRecord {
  name: string;
  fileName: string;
  buffer: ArrayBuffer;
  addedAt: number;
}

export interface OfflineResearchImageRecord {
  id: string;
  url: string;
  title: string;
  author: string;
  license: string;
  source: string;
  dataUrl: string;
  savedAt: number;
}

export interface SlideDeckRecord {
  id: string;
  title: string;
  data: unknown;
  updatedAt: number;
}

export interface SpreadsheetRecord {
  id: string;
  title: string;
  data: unknown;
  updatedAt: number;
}

export interface PersonalDictRecord {
  id: string; // `${lang}::${word}`
  lang: string;
  word: string;
  freq: number;
  custom: boolean; // true if user manually added; false if learned (opt-in only!)
  updatedAt: number;
}

export type AutofillCategory = "name" | "email" | "password" | "address";

export interface AutofillVaultRecord {
  id: string;
  category: AutofillCategory;
  label: string;
  value: string;
  updatedAt: number;
}

export interface ClipboardClipRecord {
  id: string;
  text: string;
  pinned: boolean;
  source: "local" | "external";
  createdAt: number;
  imageDataUrl?: string;
  mimeType?: string;
}

export interface NekoNoteRecord {
  id: string;
  title: string;
  content: string;
  folder: string;
  tags: string[];
  color: "default" | "gold" | "matcha" | "sakura" | "sky" | "lavender";
  pinned: boolean;
  checklistMode: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ReaderBookmarkItem {
  id: string;
  label: string;
  href?: string;
  cfi?: string;
  chapterIdx?: number;
  progressPct: number;
  createdAt: number;
}

export interface ReaderBookRecord {
  id: string;
  title: string;
  author: string;
  format: "epub" | "cbz" | "fb2" | "mobi" | "azw3" | "txt" | "html" | "docx" | "doc" | "rtf" | "odt" | "pdf";
  fileName: string;
  fileData?: Blob;
  coverColor: string;
  progressPct: number;
  lastChapterIdx?: number;
  lastCfi?: string;
  bookmarks: ReaderBookmarkItem[];
  addedAt: number;
  lastOpenedAt: number;
}

export interface LiteModuleBlobRecord {
  id: string; // relative path e.g. "offline-data/ornagai-en-my.tsv.gz"
  moduleId: string; // "dict-my-en" | "dict-asia" | "ocr" | "ai"
  mimeType: string;
  bytes: number;
  blob: Blob;
  updatedAt: number;
}

class NekoFolioStudioDB extends Dexie {
  /** Legacy monolithic project table (v1-v3, read-only for one-time migration) */
  projects!: Table<{ id: string; data: BookProject }, string>;
  /** Normalized lightweight project metadata (v4) */
  projectMeta!: Table<ProjectMetaRecord, string>;
  /** Normalized per-document records for incremental dirty-doc saves (v4) */
  documents!: Table<ManuscriptDoc, string>;
  recovery!: Table<{ id: string; data: RecoverySnapshot }, string>;
  backups!: Table<{ id: string; meta: BackupEntry; project: BookProject }, string>;
  versions!: Table<WebVersionEntry, string>;
  /** Persistent user-imported custom fonts (.ttf/.otf/.woff2) (v5) */
  customFonts!: Table<CustomFontRecord, string>;
  /** Offline-cached Research Browser images (base64 data URLs) (v5) */
  offlineImages!: Table<OfflineResearchImageRecord, string>;
  /** NekoFrame Presentation Slide Decks (v5) */
  slideDecks!: Table<SlideDeckRecord, string>;
  /** NekoGrid Myanmar-First Spreadsheets (v5) */
  spreadsheets!: Table<SpreadsheetRecord, string>;
  /** Privacy-first Local Personal Keyboard Dictionary & Frequent Words (v6, opt-in learning) */
  personalDictionary!: Table<PersonalDictRecord, string>;
  /** 100% Local Autofill Vault for Name, Email, Password, Address (v7) */
  autofillVault!: Table<AutofillVaultRecord, string>;
  /** Local Keyboard Clipboard History with Pinning (v7) */
  clipboardClips!: Table<ClipboardClipRecord, string>;
  /** NekoNote Standalone App Notes & Checklists (v8) */
  nekoNotes!: Table<NekoNoteRecord, string>;
  /** NekoReader Standalone App Offline E-Book Library (v8) */
  readerLibrary!: Table<ReaderBookRecord, string>;
  /** Neko Desktop Lite On-Demand Downloaded Module Blobs (AI, Dictionaries, OCR) (v9) */
  liteModuleBlobs!: Table<LiteModuleBlobRecord, string>;

  constructor() {
    super("InkwellStudioDB");
    this.version(1).stores({ projects: "id" });
    this.version(2).stores({
      projects: "id",
      recovery: "id",
      backups: "id",
    });
    this.version(3).stores({
      projects: "id",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
    });
    this.version(4).stores({
      projects: "id",
      projectMeta: "id",
      documents: "id, updatedAt, order",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
    });
    this.version(5).stores({
      projects: "id",
      projectMeta: "id",
      documents: "id, updatedAt, order",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
      customFonts: "name, addedAt",
      offlineImages: "id, url, savedAt",
      slideDecks: "id, updatedAt",
      spreadsheets: "id, updatedAt",
    });
    this.version(6).stores({
      projects: "id",
      projectMeta: "id",
      documents: "id, updatedAt, order",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
      customFonts: "name, addedAt",
      offlineImages: "id, url, savedAt",
      slideDecks: "id, updatedAt",
      spreadsheets: "id, updatedAt",
      personalDictionary: "id, lang, word, freq, updatedAt",
    });
    this.version(7).stores({
      projects: "id",
      projectMeta: "id",
      documents: "id, updatedAt, order",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
      customFonts: "name, addedAt",
      offlineImages: "id, url, savedAt",
      slideDecks: "id, updatedAt",
      spreadsheets: "id, updatedAt",
      personalDictionary: "id, lang, word, freq, updatedAt",
      autofillVault: "id, category, updatedAt",
      clipboardClips: "id, pinned, createdAt",
    });
    this.version(8).stores({
      projects: "id",
      projectMeta: "id",
      documents: "id, updatedAt, order",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
      customFonts: "name, addedAt",
      offlineImages: "id, url, savedAt",
      slideDecks: "id, updatedAt",
      spreadsheets: "id, updatedAt",
      personalDictionary: "id, lang, word, freq, updatedAt",
      autofillVault: "id, category, updatedAt",
      clipboardClips: "id, pinned, createdAt",
      nekoNotes: "id, folder, pinned, updatedAt",
      readerLibrary: "id, format, lastOpenedAt",
    });
    this.version(9).stores({
      projects: "id",
      projectMeta: "id",
      documents: "id, updatedAt, order",
      recovery: "id",
      backups: "id",
      versions: "id, createdAt",
      customFonts: "name, addedAt",
      offlineImages: "id, url, savedAt",
      slideDecks: "id, updatedAt",
      spreadsheets: "id, updatedAt",
      personalDictionary: "id, lang, word, freq, updatedAt",
      autofillVault: "id, category, updatedAt",
      clipboardClips: "id, pinned, createdAt",
      nekoNotes: "id, folder, pinned, updatedAt",
      readerLibrary: "id, format, lastOpenedAt",
      liteModuleBlobs: "id, moduleId, updatedAt",
    });
  }
}

function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    return false;
  }
}

export const studioDb = new NekoFolioStudioDB();

// In-memory safety mirror used ONLY when browser IndexedDB is blocked or throws.
// Never overwrites or deletes real IndexedDB databases.
let memoryFallbackProject: BookProject | null = null;

// Save status pub/sub so App & StatusBar always know immediately when a save succeeds or fails
type SaveListener = (evt: SaveStatusEvent) => void;
const saveListeners = new Set<SaveListener>();
let lastSaveEvent: SaveStatusEvent | null = null;

export function getLastSaveStatus(): SaveStatusEvent | null {
  return lastSaveEvent;
}

export function subscribeSaveStatus(listener: SaveListener): () => void {
  saveListeners.add(listener);
  if (lastSaveEvent) listener(lastSaveEvent);
  return () => {
    saveListeners.delete(listener);
  };
}

export function emitSaveStatus(evt: SaveStatusEvent): void {
  lastSaveEvent = evt;
  for (const fn of saveListeners) {
    try {
      fn(evt);
    } catch {
      // keep notifying other listeners
    }
  }
}

/**
 * Fast non-cryptographic FNV-1a 32-bit string hash for change detection without false negatives
 * when array length or string length stays identical after an edit.
 */
function fastHashString(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Pure dirty-document fingerprint used to avoid writing untouched chapters during incremental saves.
 * Uses full content hashing for comments, layout, markdown, and richHtml so same-length edits
 * and comment/reply updates NEVER get skipped.
 */
export function computeDocStamp(doc: ManuscriptDoc): string {
  const pmTag = doc.pmJson
    ? `pm:${(doc.pmJson as { content?: unknown[] }).content?.length ?? 0}:${doc.wordCountCache ?? 0}`
    : "nopm";
  const commentsHash = doc.comments?.length
    ? fastHashString(JSON.stringify(doc.comments))
    : "0";
  const layoutHash = doc.docLayout ? fastHashString(JSON.stringify(doc.docLayout)) : "0";
  const mdHash = fastHashString(doc.markdown || "");
  const htmlHash = doc.richHtml ? fastHashString(doc.richHtml) : "0";
  return [
    doc.updatedAt,
    doc.order,
    doc.title,
    doc.category,
    doc.markdown.length,
    mdHash,
    doc.richHtml?.length ?? 0,
    htmlHash,
    doc.markdownDirty ? 1 : 0,
    pmTag,
    commentsHash,
    layoutHash,
    doc.pinned ? 1 : 0,
    doc.favorite ? 1 : 0,
    doc.trashed ? 1 : 0,
    doc.fileFormat ?? "",
    doc.sourceFilePath ?? "",
  ].join("|");
}

function computeMetaSignature(meta: ProjectMetaRecord): string {
  return fastHashString(
    JSON.stringify({
      projectId: meta.projectId,
      title: meta.title,
      author: meta.author,
      language: meta.language,
      isbn: meta.isbn,
      publisher: meta.publisher,
      frontMatter: meta.frontMatter,
      backMatter: meta.backMatter,
      autoNumberChapters: meta.autoNumberChapters,
      docOrder: meta.docOrder,
      styles: meta.styles ?? [],
      citations: meta.citations ?? [],
      layout: meta.layout ?? null,
    })
  );
}

const persistedDocStamps = new Map<string, string>();
let persistedMetaSig = "";

export function resetIncrementalSaveTracking(): void {
  persistedDocStamps.clear();
  persistedMetaSig = "";
}

function stripOversizedDocxBase64(doc: ManuscriptDoc): ManuscriptDoc {
  if (doc.docxBase64 && doc.docxBase64.length > 180_000) {
    return { ...doc, docxBase64: undefined };
  }
  return doc;
}

/**
 * Loads the project from normalized IndexedDB v4 (`projectMeta` + `documents`),
 * transparently migrating any legacy monolithic `projects["current"]` or `localStorage` entry.
 */
export async function loadProjectFromIndexedDb(): Promise<BookProject | null> {
  if (!isIndexedDbAvailable()) {
    return memoryFallbackProject;
  }
  // 1. Primary path: Normalized v4 tables
  try {
    const meta = await studioDb.projectMeta.get("current");
    if (meta) {
      const allDocs = await studioDb.documents.toArray();
      if (allDocs.length > 0) {
        const orderIndex = new Map(meta.docOrder.map((id, i) => [id, i]));
        allDocs.sort(
          (a, b) =>
            (orderIndex.get(a.id) ?? a.order ?? 9999) -
            (orderIndex.get(b.id) ?? b.order ?? 9999)
        );
        persistedDocStamps.clear();
        for (const d of allDocs) {
          persistedDocStamps.set(d.id, computeDocStamp(d));
        }
        persistedMetaSig = computeMetaSignature(meta);
        return {
          id: meta.projectId || "book-1",
          title: meta.title,
          author: meta.author,
          language: meta.language,
          isbn: meta.isbn,
          publisher: meta.publisher,
          frontMatter: meta.frontMatter,
          backMatter: meta.backMatter,
          autoNumberChapters: meta.autoNumberChapters,
          layout: meta.layout,
          styles: meta.styles,
          citations: meta.citations,
          docs: allDocs,
        };
      }
    }
  } catch (err) {
    console.warn("[NekoFolio Persistence] Normalized IndexedDB read failed:", err);
  }

  // 2. One-time migration from legacy v1-v3 monolithic `projects` table
  try {
    const legacy = await studioDb.projects.get("current");
    if (legacy?.data && Array.isArray(legacy.data.docs) && legacy.data.docs.length > 0) {
      await saveProjectIncrementalToIndexedDb(legacy.data, { forceAll: true }).catch(() => undefined);
      return legacy.data;
    }
  } catch {
    // proceed to legacy localStorage check
  }

  // 3. One-time migration from legacy synchronous localStorage key (then delete it so it never blocks main thread again!)
  if (typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BookProject;
        if (parsed && Array.isArray(parsed.docs) && parsed.docs.length > 0) {
          const res = await saveProjectIncrementalToIndexedDb(parsed, { forceAll: true });
          if (res.ok) {
            try {
              localStorage.removeItem(LEGACY_STORAGE_KEY);
            } catch {
              // ignore cleanup error
            }
          }
          return parsed;
        }
      }
    } catch {
      // ignore malformed legacy entry
    }
  }

  return null;
}

/**
 * Incrementally saves ONLY dirty documents and changed project metadata into IndexedDB.
 * Never touches synchronous `localStorage` and NEVER swallows write errors silently.
 */
export async function saveProjectIncrementalToIndexedDb(
  project: BookProject,
  options?: { dirtyDocIds?: Iterable<string>; forceAll?: boolean }
): Promise<SaveStatusEvent> {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const explicitDirty = options?.dirtyDocIds ? new Set(options.dirtyDocIds) : null;

  const docsToWrite: ManuscriptDoc[] = [];
  const currentIds = new Set<string>();

  for (let i = 0; i < project.docs.length; i++) {
    const doc = stripOversizedDocxBase64(project.docs[i]);
    currentIds.add(doc.id);
    const stamp = computeDocStamp(doc);
    const prevStamp = persistedDocStamps.get(doc.id);
    const isDirty =
      Boolean(options?.forceAll) ||
      prevStamp !== stamp ||
      (explicitDirty !== null && explicitDirty.has(doc.id));
    if (isDirty) {
      docsToWrite.push(doc);
    }
  }

  const deletedIds: string[] = [];
  for (const knownId of persistedDocStamps.keys()) {
    if (!currentIds.has(knownId)) {
      deletedIds.push(knownId);
    }
  }

  const metaRecord: ProjectMetaRecord = {
    id: "current",
    projectId: project.id,
    title: project.title,
    author: project.author,
    language: project.language,
    isbn: project.isbn,
    publisher: project.publisher,
    frontMatter: project.frontMatter,
    backMatter: project.backMatter,
    autoNumberChapters: project.autoNumberChapters,
    layout: project.layout,
    styles: project.styles,
    citations: project.citations,
    docOrder: project.docs.map((d) => d.id),
    updatedAt: Date.now(),
  };

  const nextMetaSig = computeMetaSignature(metaRecord);
  const metaChanged = Boolean(options?.forceAll) || nextMetaSig !== persistedMetaSig;

  if (docsToWrite.length === 0 && deletedIds.length === 0 && !metaChanged) {
    const evt: SaveStatusEvent = {
      ok: true,
      timestamp: Date.now(),
      engine: "indexeddb",
      savedDocIds: [],
      totalDocs: project.docs.length,
      durationMs: Number(
        ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
      ),
    };
    return evt;
  }

  if (!isIndexedDbAvailable()) {
    memoryFallbackProject = project;
    const evt: SaveStatusEvent = {
      ok: false,
      timestamp: Date.now(),
      engine: "failed",
      savedDocIds: [],
      totalDocs: project.docs.length,
      durationMs: Number(
        ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
      ),
      error:
        "Browser IndexedDB storage is unavailable (restricted/private mode). Changes are kept in memory — export an Emergency JSON Backup before closing this tab.",
      quotaExceeded: false,
    };
    emitSaveStatus(evt);
    return evt;
  }

  try {
    await studioDb.transaction("rw", studioDb.projectMeta, studioDb.documents, async () => {
      if (metaChanged) {
        await studioDb.projectMeta.put(metaRecord);
      }
      if (docsToWrite.length > 0) {
        await studioDb.documents.bulkPut(docsToWrite);
      }
      if (deletedIds.length > 0) {
        await studioDb.documents.bulkDelete(deletedIds);
      }
    });

    for (const d of docsToWrite) {
      persistedDocStamps.set(d.id, computeDocStamp(d));
    }
    for (const delId of deletedIds) {
      persistedDocStamps.delete(delId);
    }
    persistedMetaSig = nextMetaSig;

    const evt: SaveStatusEvent = {
      ok: true,
      timestamp: Date.now(),
      engine: "indexeddb",
      savedDocIds: docsToWrite.map((d) => d.id),
      totalDocs: project.docs.length,
      durationMs: Number(
        ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
      ),
    };
    emitSaveStatus(evt);
    return evt;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || "IndexedDB write failed");
    const quotaExceeded = /quota|storage|disk|full/i.test(msg);
    const evt: SaveStatusEvent = {
      ok: false,
      timestamp: Date.now(),
      engine: "failed",
      savedDocIds: [],
      totalDocs: project.docs.length,
      durationMs: Number(
        ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0).toFixed(2)
      ),
      error: quotaExceeded
        ? "Browser storage quota is full — export an Emergency JSON Backup immediately and free storage space."
        : `Autosave failed: ${msg}`,
      quotaExceeded,
    };
    emitSaveStatus(evt);
    return evt;
  }
}

/**
 * Triggers a 1-click external Emergency JSON Backup download of the entire project
 * so a user can NEVER lose work even if browser storage is restricted or full.
 */
export function downloadEmergencyProjectBackup(project: BookProject): void {
  const payload = {
    schema: "nekofolio-backup-v2",
    exportedAt: new Date().toISOString(),
    project,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (project.title || "nekofolio-manuscript")
    .replace(/[^a-zA-Z0-9\u1000-\u109F_-]+/g, "-")
    .slice(0, 48);
  a.href = url;
  a.download = `${safeName}-backup-${new Date().toISOString().slice(0, 10)}.nekofolio.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}


// ============================================================================
// Local Database Health Audit, Autosave Verification & SHA-256 Backup Integrity
// ============================================================================
export interface DatabaseIntegrityReport {
  ok: boolean;
  checkedAt: number;
  indexedDbAvailable: boolean;
  docCount: number;
  backupCount: number;
  hasRecoverySnapshot: boolean;
  lastSavedAt: number | null;
  orphanedDocsCount: number;
  estimatedUsageBytes: number;
  estimatedQuotaBytes: number;
  issues: string[];
}

export async function runDatabaseIntegrityAudit(): Promise<DatabaseIntegrityReport> {
  const issues: string[] = [];
  const avail = isIndexedDbAvailable();
  if (!avail) {
    return {
      ok: false,
      checkedAt: Date.now(),
      indexedDbAvailable: false,
      docCount: 0,
      backupCount: 0,
      hasRecoverySnapshot: false,
      lastSavedAt: lastSaveEvent?.timestamp ?? null,
      orphanedDocsCount: 0,
      estimatedUsageBytes: 0,
      estimatedQuotaBytes: 0,
      issues: ["IndexedDB is unavailable in this browser session — export a backup file before closing."],
    };
  }

  let docCount = 0;
  let backupCount = 0;
  let hasRecoverySnapshot = false;
  let orphanedDocsCount = 0;
  let estimatedUsageBytes = 0;
  let estimatedQuotaBytes = 0;

  try {
    const [meta, docs, backups, rec] = await Promise.all([
      studioDb.projectMeta.get("current"),
      studioDb.documents.toArray(),
      studioDb.backups.count(),
      studioDb.recovery.get("latest"),
    ]);
    docCount = docs.length;
    backupCount = backups;
    hasRecoverySnapshot = Boolean(rec?.data);

    if (meta?.docOrder) {
      const orderSet = new Set(meta.docOrder);
      orphanedDocsCount = docs.filter((d) => !orderSet.has(d.id)).length;
      if (orphanedDocsCount > 0) {
        issues.push(`${orphanedDocsCount} unindexed document record(s) found in local storage.`);
      }
    }
    if (docCount === 0 && !meta) {
      issues.push("No saved project metadata yet (fresh session).");
    }
    if (lastSaveEvent && !lastSaveEvent.ok) {
      issues.push(lastSaveEvent.error || "Last autosave reported an error.");
    }
  } catch (err) {
    issues.push(err instanceof Error ? err.message : "Database read error during audit.");
  }

  try {
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      estimatedUsageBytes = est.usage ?? 0;
      estimatedQuotaBytes = est.quota ?? 0;
      if (estimatedQuotaBytes > 0 && estimatedUsageBytes / estimatedQuotaBytes > 0.88) {
        issues.push("Browser storage is over 88% full — export a backup and free cache space.");
      }
    }
  } catch {
    // ignore
  }

  return {
    ok: issues.length === 0,
    checkedAt: Date.now(),
    indexedDbAvailable: true,
    docCount,
    backupCount,
    hasRecoverySnapshot,
    lastSavedAt: lastSaveEvent?.timestamp ?? null,
    orphanedDocsCount,
    estimatedUsageBytes,
    estimatedQuotaBytes,
    issues,
  };
}

/**
 * Exports a cryptographically SHA-256 verified full project backup (.nekofolio.backup.json).
 */
export async function downloadVerifiedProjectBackup(project: BookProject): Promise<string> {
  const projectJson = JSON.stringify(project);
  const checksum = await sha256Hex(projectJson);
  const payload = {
    schema: "nekofolio-verified-backup-v3",
    exportedAt: new Date().toISOString(),
    sha256: checksum,
    project,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (project.title || "nekofolio-manuscript")
    .replace(/[^a-zA-Z0-9\u1000-\u109F_-]+/g, "-")
    .slice(0, 48);
  a.href = url;
  a.download = `${safeName || "nekofolio"}-${new Date().toISOString().slice(0, 10)}.nekofolio.backup.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return checksum;
}
