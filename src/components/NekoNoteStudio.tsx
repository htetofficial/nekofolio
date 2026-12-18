import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSquare,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Send,
  Square,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { studioDb, type NekoNoteRecord } from "../persistence/incrementalStore";
import { markdownToHtml } from "../services/markdown";
import { sanitizeDocumentHtml } from "../services/securityGuard";
import { emitCuteToast } from "./CuteFeedback";
import type { UiLang } from "../services/localization";

interface NekoNoteStudioProps {
  uiLanguage?: UiLang;
  incomingClip?: { title: string; content: string; nonce: number } | null;
  onPromoteToFolio: (title: string, contentText: string) => void;
  onInsertIntoCurrentDoc?: (title: string, contentText: string) => void;
  onExitToFolio: () => void;
}

const DEFAULT_FOLDERS = ["General", "Ideas", "Projects", "Reading Quotes", "Personal"];

const NOTE_COLORS: Array<{ id: NekoNoteRecord["color"]; label: string; hex: string }> = [
  { id: "default", label: "Default", hex: "#94a3b8" },
  { id: "gold", label: "Gold", hex: "#f59e0b" },
  { id: "matcha", label: "Matcha", hex: "#10b981" },
  { id: "sakura", label: "Sakura", hex: "#ec4899" },
  { id: "sky", label: "Sky", hex: "#0ea5e9" },
  { id: "lavender", label: "Lavender", hex: "#8b5cf6" },
];

function makeStarterNote(isMy = false): NekoNoteRecord {
  const now = Date.now();
  return {
    id: `note-welcome-${now.toString(36)}`,
    title: isMy ? "Welcome to NekoNote · မှတ်စုစာအုပ်" : "Welcome to NekoNote",
    content: `- [x] Fast Offline Notes & Checklists\n- [x] Syncs locally with NekoOffice Ecosystem (IndexedDB)\n- [ ] Capture quick ideas, research excerpts & meeting notes\n- [ ] Save reading quotes directly from NekoReader\n- [ ] Click "Send to NekoFolio" or "Insert into Doc" anytime!`,
    folder: "General",
    tags: ["welcome", "ecosystem"],
    color: "sakura",
    pinned: true,
    checklistMode: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function NekoNoteStudio({
  uiLanguage = "en",
  incomingClip,
  onPromoteToFolio,
  onInsertIntoCurrentDoc,
  onExitToFolio,
}: NekoNoteStudioProps) {
  const isMy = uiLanguage === "my";
  const lastClipNonceRef = useRef<number>(0);
  const [notes, setNotes] = useState<NekoNoteRecord[]>([]);
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<string>("all"); // "all" | "pinned" | "checklists" | folder name
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [tagDraft, setTagDraft] = useState<string>("");
  const [newTaskDraft, setNewTaskDraft] = useState<string>("");
  const [newFolderDraft, setNewFolderDraft] = useState<string>("");
  const [showFolderAdd, setShowFolderAdd] = useState<boolean>(false);
  const [showMobileFolders, setShowMobileFolders] = useState<boolean>(false);
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [deletedUndo, setDeletedUndo] = useState<NekoNoteRecord | null>(null);

  const pendingPutRef = useRef<Map<string, NekoNoteRecord>>(new Map());
  const flushTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const flushPendingSaves = useCallback(async () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const items = Array.from(pendingPutRef.current.values());
    if (items.length === 0) return;
    pendingPutRef.current.clear();
    try {
      await studioDb.nekoNotes.bulkPut(items);
      setSyncWarning(null);
    } catch (err) {
      setSyncWarning(err instanceof Error ? err.message : "IndexedDB save warning");
    }
  }, []);

  useEffect(() => {
    return () => {
      void flushPendingSaves();
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, [flushPendingSaves]);

  const loadNotes = useCallback(async () => {
    try {
      let list = await studioDb.nekoNotes.orderBy("updatedAt").reverse().toArray();
      const alreadyInit = localStorage.getItem("nekonote_initialized") === "1";
      if (list.length === 0 && !alreadyInit) {
        const starter = makeStarterNote(isMy);
        await studioDb.nekoNotes.put(starter);
        localStorage.setItem("nekonote_initialized", "1");
        list = [starter];
      } else if (list.length > 0 && !alreadyInit) {
        localStorage.setItem("nekonote_initialized", "1");
      }
      const sorted = [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
      setNotes(sorted);
      setActiveNoteId((cur) => (cur && sorted.some((n) => n.id === cur) ? cur : sorted[0]?.id || null));
      setSyncWarning(null);
    } catch (err) {
      const starter = makeStarterNote(isMy);
      setNotes([starter]);
      setActiveNoteId(starter.id);
      setSyncWarning(err instanceof Error ? err.message : "Local storage offline — export Backup JSON to keep notes safe.");
    }
  }, [isMy]);

  useEffect(() => {
    if (!incomingClip || incomingClip.nonce === lastClipNonceRef.current) return;
    lastClipNonceRef.current = incomingClip.nonce;
    const now = Date.now();
    const rec: NekoNoteRecord = {
      id: `note-clip-${now.toString(36)}`,
      title: incomingClip.title || "Clipped from NekoFolio",
      content: incomingClip.content || "",
      folder: "Projects",
      tags: ["clipped", "word"],
      color: "sky",
      pinned: false,
      checklistMode: false,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [rec, ...prev]);
    setActiveNoteId(rec.id);
    setPreviewMode(false);
    localStorage.setItem("nekonote_initialized", "1");
    void studioDb.nekoNotes.put(rec).catch(() => {});
    emitCuteToast("success", `Clipped "${rec.title}" into NekoNote ✓`);
  }, [incomingClip]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  const schedulePut = useCallback(
    (rec: NekoNoteRecord) => {
      pendingPutRef.current.set(rec.id, rec);
      if (flushTimerRef.current !== null) window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = window.setTimeout(() => {
        void flushPendingSaves();
      }, 280);
    },
    [flushPendingSaves]
  );

  const updateActiveNote = useCallback(
    (patchOrUpdater: Partial<NekoNoteRecord> | ((cur: NekoNoteRecord) => Partial<NekoNoteRecord>)) => {
      if (!activeNoteId) return;
      const now = Date.now();
      setNotes((prev) => {
        const next = prev.map((n) => {
          if (n.id !== activeNoteId) return n;
          const patch = typeof patchOrUpdater === "function" ? patchOrUpdater(n) : patchOrUpdater;
          const updated: NekoNoteRecord = { ...n, ...patch, updatedAt: now };
          schedulePut(updated);
          return updated;
        });
        return next.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
      });
    },
    [activeNoteId, schedulePut]
  );

  const handleCreateNote = useCallback(
    (checklistMode = false) => {
      const now = Date.now();
      const folder =
        filterMode !== "all" && filterMode !== "pinned" && filterMode !== "checklists"
          ? filterMode
          : "General";
      const created: NekoNoteRecord = {
        id: `note-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        title: checklistMode
          ? isMy ? "New Checklist · လုပ်ဆောင်ရန်စာရင်း" : "New Checklist"
          : isMy ? "Untitled Note · မှတ်စုအသစ်" : "Untitled Note",
        content: checklistMode ? "- [ ] First task\n- [ ] Second task" : "",
        folder,
        tags: checklistMode ? ["todo"] : activeTagFilter ? [activeTagFilter] : [],
        color: "default",
        pinned: false,
        checklistMode,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [created, ...prev]);
      setActiveNoteId(created.id);
      setPreviewMode(false);
      localStorage.setItem("nekonote_initialized", "1");
      void studioDb.nekoNotes.put(created).catch((err) => {
        setSyncWarning(err instanceof Error ? err.message : "Could not save note to IndexedDB");
      });
    },
    [activeTagFilter, filterMode]
  );

  const handleDeleteNote = async (id: string) => {
    const victim = notes.find((n) => n.id === id) || null;
    pendingPutRef.current.delete(id);
    try {
      await studioDb.nekoNotes.delete(id);
    } catch (err) {
      setSyncWarning(err instanceof Error ? err.message : "Failed to delete from IndexedDB");
    }
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (activeNoteId === id) {
        setActiveNoteId(next[0]?.id || null);
      }
      return next;
    });
    if (victim) {
      setDeletedUndo(victim);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setDeletedUndo(null), 6000);
    }
  };

  const handleUndoDelete = async () => {
    if (!deletedUndo) return;
    const restored = deletedUndo;
    setDeletedUndo(null);
    setNotes((prev) =>
      [restored, ...prev].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
    );
    setActiveNoteId(restored.id);
    try {
      await studioDb.nekoNotes.put(restored);
    } catch (err) {
      setSyncWarning(err instanceof Error ? err.message : "Undo save failed");
    }
    emitCuteToast("success", "Restored deleted note ✓");
  };

  const handleImportBackupOrText = async (file: File) => {
    try {
      const raw = (await file.text()).normalize("NFC");
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(raw) as { notes?: NekoNoteRecord[] } | NekoNoteRecord[];
        const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : [];
        const valid = incoming
          .filter((n) => n && typeof n.title === "string" && typeof n.content === "string")
          .map((n) => ({
            ...n,
            id: n.id || `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            folder: n.folder || "General",
            tags: Array.isArray(n.tags) ? n.tags : [],
            color: n.color || "default",
            pinned: Boolean(n.pinned),
            checklistMode: Boolean(n.checklistMode),
            createdAt: n.createdAt || Date.now(),
            updatedAt: Date.now(),
          }));
        if (valid.length === 0) {
          emitCuteToast("error", "No valid notes found in backup JSON");
          return;
        }
        await studioDb.nekoNotes.bulkPut(valid);
        await loadNotes();
        emitCuteToast("success", `Imported ${valid.length} note(s) from backup ✓`);
        return;
      }
      const now = Date.now();
      const rec: NekoNoteRecord = {
        id: `note-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        title: file.name.replace(/\.[^.]+$/, "") || "Imported Note",
        content: raw,
        folder: filterMode !== "all" && filterMode !== "pinned" && filterMode !== "checklists" ? filterMode : "General",
        tags: /- \[[ xX]\]/.test(raw) ? ["imported", "todo"] : ["imported"],
        color: "default",
        pinned: false,
        checklistMode: /- \[[ xX]\]/.test(raw),
        createdAt: now,
        updatedAt: now,
      };
      await studioDb.nekoNotes.put(rec);
      await loadNotes();
      setActiveNoteId(rec.id);
      emitCuteToast("success", `Imported "${rec.title}" ✓`);
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Could not import note file");
    }
  };

  const handleExportMarkdown = useCallback(() => {
    if (!activeNote) return;
    const md = `# ${activeNote.title}\n\nFolder: ${activeNote.folder}\nTags: ${activeNote.tags.join(", ")}\n\n${activeNote.content}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(activeNote.title || "nekonote").replace(/[^a-zA-Z0-9\u1000-\u109F_-]+/g, "-")}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    emitCuteToast("success", "Exported note as Markdown (.md) ✓");
  }, [activeNote]);

  const handleExportAllJson = useCallback(() => {
    const blob = new Blob([JSON.stringify({ schema: "nekonote-v1", exportedAt: new Date().toISOString(), notes }, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nekonote-backup-${new Date().toISOString().slice(0, 10)}.nekonote.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    emitCuteToast("success", `Exported ${notes.length} note(s) to .nekonote.json ✓`);
  }, [notes]);

  useEffect(() => {
    const onSave = () => handleExportMarkdown();
    const onSaveAs = () => handleExportAllJson();
    window.addEventListener("inkwell:note-save", onSave);
    window.addEventListener("inkwell:note-save-as", onSaveAs);
    return () => {
      window.removeEventListener("inkwell:note-save", onSave);
      window.removeEventListener("inkwell:note-save-as", onSaveAs);
    };
  }, [handleExportAllJson, handleExportMarkdown]);

  const allFolders = useMemo(() => {
    const set = new Set<string>([...DEFAULT_FOLDERS, ...customFolders]);
    for (const n of notes) if (n.folder) set.add(n.folder);
    return Array.from(set);
  }, [customFolders, notes]);

  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) {
      for (const t of n.tags || []) {
        map.set(t, (map.get(t) || 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filterMode === "pinned" && !n.pinned) return false;
        if (filterMode === "checklists" && !n.checklistMode && !/- \[[ xX]\]/.test(n.content)) return false;
        if (filterMode !== "all" && filterMode !== "pinned" && filterMode !== "checklists" && n.folder !== filterMode) {
          return false;
        }
        if (activeTagFilter && !(n.tags || []).includes(activeTagFilter)) return false;
        if (q) {
          const hay = `${n.title} ${n.content} ${n.folder} ${(n.tags || []).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [activeTagFilter, filterMode, notes, searchQuery]);

  // Checklist helpers (only mutate actual `- [ ]` / `- [x]` task lines!)
  const checklistLines = useMemo(() => {
    if (!activeNote) return [];
    return activeNote.content
      .split("\n")
      .map((line, idx) => {
        const m = /^\s*[-*]\s*\[([ xX])\]\s*(.*)$/.exec(line);
        if (m) return { idx, isTask: true, checked: m[1].toLowerCase() === "x", text: m[2] };
        return { idx, isTask: false, checked: false, text: line };
      })
      .filter((l) => l.isTask);
  }, [activeNote]);

  const toggleChecklistLine = (lineIdx: number) => {
    updateActiveNote((cur) => {
      const lines = cur.content.split("\n");
      const target = lines[lineIdx] ?? "";
      const m = /^(\s*[-*]\s*\[)([ xX])(\]\s*.*)$/.exec(target);
      if (m) {
        lines[lineIdx] = `${m[1]}${m[2].toLowerCase() === "x" ? " " : "x"}${m[3]}`;
      }
      return { content: lines.join("\n") };
    });
  };

  const deleteChecklistLine = (lineIdx: number) => {
    updateActiveNote((cur) => {
      const lines = cur.content.split("\n");
      lines.splice(lineIdx, 1);
      return { content: lines.join("\n") };
    });
  };

  const addChecklistItem = () => {
    if (!activeNote || !newTaskDraft.trim()) return;
    const itemText = newTaskDraft.trim();
    updateActiveNote((cur) => {
      const prefix = cur.content.trim() ? `${cur.content}\n` : "";
      return {
        content: `${prefix}- [ ] ${itemText}`,
        checklistMode: true,
      };
    });
    setNewTaskDraft("");
  };

  const insertFormatToken = (before: string, after = "", fallback = "text") => {
    const ta = textareaRef.current;
    if (!activeNote) return;
    if (!ta) {
      updateActiveNote((cur) => ({ content: `${cur.content}${cur.content ? "\n" : ""}${before}${fallback}${after}` }));
      return;
    }
    const start = ta.selectionStart ?? activeNote.content.length;
    const end = ta.selectionEnd ?? activeNote.content.length;
    const selected = activeNote.content.slice(start, end) || fallback;
    const nextText = `${activeNote.content.slice(0, start)}${before}${selected}${after}${activeNote.content.slice(end)}`;
    updateActiveNote({ content: nextText });
    window.requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const wordCount = activeNote?.content.trim()
    ? activeNote.content.trim().split(/\s+/).length
    : 0;

  return (
    <section className="nf-note-app" aria-label="NekoNote Bilingual Notes App">
      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => setShowMobileFolders((v) => !v)}
            title="Toggle Folders & Search Sidebar"
          >
            <Folder size={13} />
          </button>
          <NotebookPen size={16} style={{ color: "#ec4899" }} />
          <strong>NekoNote</strong>
          <span className="nf-suite-badge" style={{ background: "rgba(236,72,153,0.14)", color: "#ec4899" }}>
            Notes &amp; Checklists
          </span>
          {syncWarning && (
            <span className="nf-suite-badge" style={{ background: "rgba(239,68,68,0.14)", color: "#dc2626" }} title={syncWarning}>
              ⚠ Storage Warning
            </span>
          )}
        </div>

        <div className="nf-dd-controls">
          {deletedUndo && (
            <button type="button" className="nf-dd-btn primary" onClick={() => void handleUndoDelete()}>
              <RotateCcw size={12} /> Undo Delete "{deletedUndo.title.slice(0, 14)}"
            </button>
          )}
          <button type="button" className="nf-dd-btn primary" onClick={() => handleCreateNote(false)}>
            <Plus size={13} /> New Note
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => handleCreateNote(true)}>
            <CheckSquare size={13} /> New Checklist
          </button>
          <label className="nf-dd-btn" style={{ cursor: "pointer" }} title="Restore .nekonote.json backup or import .md/.txt">
            <Upload size={13} /> Import
            <input
              type="file"
              accept=".json,.nekonote.json,.md,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportBackupOrText(f);
                e.currentTarget.value = "";
              }}
            />
          </label>
          <button type="button" className="nf-dd-btn" onClick={handleExportMarkdown} disabled={!activeNote}>
            <Download size={13} /> .MD
          </button>
          <button type="button" className="nf-dd-btn" onClick={handleExportAllJson}>
            Backup JSON
          </button>
          {activeNote && onInsertIntoCurrentDoc && (
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => onInsertIntoCurrentDoc(activeNote.title, activeNote.content)}
              title="Insert this note into your currently open NekoFolio document"
            >
              <FilePlus2 size={13} /> Insert in Doc
            </button>
          )}
          {activeNote && (
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => onPromoteToFolio(activeNote.title, activeNote.content)}
              title="Create a new chapter document in NekoFolio from this note"
            >
              <Send size={13} /> New Chapter
            </button>
          )}
          <button type="button" className="nf-dd-btn" onClick={onExitToFolio}>
            <FileText size={12} /> NekoFolio
          </button>
        </div>
      </header>

      <div className="nf-note-body">
        {/* Column 1: Folders, Search & Tags */}
        <aside className={`nf-note-folders ${showMobileFolders ? "mobile-open" : ""}`}>
          <div className="nf-note-search">
            <Search size={13} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes & tags…"
              aria-label="Search notes and tags"
            />
            {searchQuery && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
              >
                <X size={11} />
              </button>
            )}
          </div>

          <div className="nf-note-nav-group">
            <button
              type="button"
              className={filterMode === "all" && !activeTagFilter ? "active" : ""}
              onClick={() => {
                setFilterMode("all");
                setActiveTagFilter(null);
              }}
            >
              <span>📝 All Notes</span>
              <small>{notes.length}</small>
            </button>
            <button
              type="button"
              className={filterMode === "pinned" ? "active" : ""}
              onClick={() => setFilterMode("pinned")}
            >
              <span>📌 Pinned</span>
              <small>{notes.filter((n) => n.pinned).length}</small>
            </button>
            <button
              type="button"
              className={filterMode === "checklists" ? "active" : ""}
              onClick={() => setFilterMode("checklists")}
            >
              <span>☑️ Checklists</span>
              <small>{notes.filter((n) => n.checklistMode || /- \[[ xX]\]/.test(n.content)).length}</small>
            </button>
          </div>

          <div className="nf-note-nav-label" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span>Folders</span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Create custom folder"
              title="Add custom folder"
              onClick={() => setShowFolderAdd((v) => !v)}
            >
              <FolderPlus size={12} />
            </button>
          </div>
          {showFolderAdd && (
            <div style={{ display: "flex", gap: 4 }}>
              <input
                className="text-input"
                style={{ flex: 1, fontSize: 12, padding: "4px 6px" }}
                value={newFolderDraft}
                onChange={(e) => setNewFolderDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newFolderDraft.trim()) {
                    const clean = newFolderDraft.trim();
                    if (!allFolders.includes(clean)) setCustomFolders((prev) => [...prev, clean]);
                    setFilterMode(clean);
                    setNewFolderDraft("");
                    setShowFolderAdd(false);
                  }
                }}
                placeholder="Folder name…"
              />
            </div>
          )}
          <div className="nf-note-nav-group">
            {allFolders.map((f) => (
              <button
                key={f}
                type="button"
                className={filterMode === f ? "active" : ""}
                onClick={() => setFilterMode(f)}
              >
                <span>
                  <Folder size={12} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  {f}
                </span>
                <small>{notes.filter((n) => n.folder === f).length}</small>
              </button>
            ))}
          </div>

          {allTags.length > 0 && (
            <>
              <div className="nf-note-nav-label">Tags</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {allTags.slice(0, 14).map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    className={`nf-note-tag-pill ${activeTagFilter === tag ? "active" : ""}`}
                    style={{
                      cursor: "pointer",
                      border: activeTagFilter === tag ? "1px solid #ec4899" : undefined,
                      fontWeight: activeTagFilter === tag ? 700 : undefined,
                    }}
                    onClick={() => setActiveTagFilter((cur) => (cur === tag ? null : tag))}
                  >
                    #{tag} ({count})
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>

        {/* Column 2: Note Cards List */}
        <aside className="nf-note-list">
          {filteredNotes.map((n) => {
            const colorSpec = NOTE_COLORS.find((c) => c.id === n.color) || NOTE_COLORS[0];
            const totalTasks = (n.content.match(/^\s*[-*]\s*\[[ xX]\]/gm) || []).length;
            const doneTasks = (n.content.match(/^\s*[-*]\s*\[[xX]\]/gm) || []).length;
            return (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                className={`nf-note-card ${n.id === activeNoteId ? "active" : ""}`}
                style={{ borderLeftColor: n.color === "default" ? "transparent" : colorSpec.hex }}
                onClick={() => setActiveNoteId(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveNoteId(n.id);
                  }
                }}
              >
                <div className="nf-note-card-top">
                  <strong>
                    {n.pinned ? "📌 " : ""}
                    {n.title || "Untitled Note"}
                  </strong>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Delete ${n.title || "note"}`}
                    title="Delete Note"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteNote(n.id);
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <p>{n.content.replace(/[-*]\s*\[[ xX]\]\s*/g, "• ").slice(0, 88) || "Empty note…"}</p>
                <div className="nf-note-card-meta">
                  <span>
                    {n.folder}
                    {totalTasks > 0 ? ` · ✓ ${doneTasks}/${totalTasks}` : ""}
                  </span>
                  <span>{new Date(n.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            );
          })}
          {filteredNotes.length === 0 && (
            <p className="muted" style={{ fontSize: 12.5, padding: 14 }}>
              No matching notes. Click <strong>+ New Note</strong> or clear filters.
            </p>
          )}
        </aside>

        {/* Column 3: Note Editor Canvas */}
        <div className="nf-note-editor-col">
          {activeNote ? (
            <>
              <div className="nf-note-editor-meta">
                <select
                  className="ribbon-select"
                  value={activeNote.folder}
                  onChange={(e) => updateActiveNote({ folder: e.target.value })}
                  title="Note Folder"
                >
                  {allFolders.map((f) => (
                    <option key={f} value={f}>
                      Folder: {f}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className={`nf-dd-btn ${activeNote.pinned ? "active" : ""}`}
                  aria-pressed={activeNote.pinned}
                  onClick={() => updateActiveNote({ pinned: !activeNote.pinned })}
                >
                  <Pin size={12} /> {activeNote.pinned ? "Pinned" : "Pin"}
                </button>

                <button
                  type="button"
                  className={`nf-dd-btn ${activeNote.checklistMode ? "active" : ""}`}
                  aria-pressed={activeNote.checklistMode}
                  onClick={() => updateActiveNote({ checklistMode: !activeNote.checklistMode })}
                >
                  <CheckSquare size={12} /> Checklist View
                </button>

                <button
                  type="button"
                  className={`nf-dd-btn ${previewMode ? "active" : ""}`}
                  aria-pressed={previewMode}
                  onClick={() => setPreviewMode((v) => !v)}
                  title="Toggle Rendered Markdown Preview"
                >
                  <Eye size={12} /> {previewMode ? "Edit" : "Preview"}
                </button>

                <div className="nf-note-color-dots" role="group" aria-label="Note Color Label">
                  {NOTE_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`nf-note-dot ${activeNote.color === c.id ? "active" : ""}`}
                      style={{ background: c.hex }}
                      aria-label={`Set color ${c.label}`}
                      aria-pressed={activeNote.color === c.id}
                      title={c.label}
                      onClick={() => updateActiveNote({ color: c.id })}
                    />
                  ))}
                </div>

                <span className="nf-note-stats">
                  {wordCount} words · {activeNote.content.length} chars
                </span>
              </div>

              <input
                className="nf-note-title-input"
                value={activeNote.title}
                onChange={(e) => updateActiveNote({ title: e.target.value })}
                placeholder={isMy ? "ခေါင်းစဉ်…" : "Note Title…"}
                aria-label="Note title"
              />

              {/* Tags Strip & Quick Markdown Format Toolbar */}
              <div className="nf-note-tags-row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Tag size={12} />
                  {activeNote.tags.map((t) => (
                    <span key={t} className="nf-note-tag-pill">
                      <button
                        type="button"
                        style={{ background: "none", border: "none", padding: 0, color: "inherit", cursor: "pointer", font: "inherit" }}
                        title={`Filter by #${t}`}
                        onClick={() => setActiveTagFilter((cur) => (cur === t ? null : t))}
                      >
                        #{t}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove tag ${t}`}
                        onClick={() =>
                          updateActiveNote({ tags: activeNote.tags.filter((x) => x !== t) })
                        }
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    className="nf-note-tag-input"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && tagDraft.trim()) {
                        e.preventDefault();
                        const clean = tagDraft.trim().replace(/^#/, "");
                        if (clean && !activeNote.tags.includes(clean)) {
                          updateActiveNote({ tags: [...activeNote.tags, clean] });
                        }
                        setTagDraft("");
                      }
                    }}
                    placeholder="+ Add tag (Enter)"
                    aria-label="Add tag"
                  />
                </div>
                {!previewMode && (
                  <div style={{ display: "inline-flex", gap: 4 }}>
                    <button type="button" className="nf-dd-btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => insertFormatToken("## ", "", "Heading")}>H2</button>
                    <button type="button" className="nf-dd-btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => insertFormatToken("**", "**", "bold")}>B</button>
                    <button type="button" className="nf-dd-btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => insertFormatToken("> ", "", "Quote")}>Quote</button>
                    <button type="button" className="nf-dd-btn" style={{ padding: "2px 6px", fontSize: 11 }} onClick={() => insertFormatToken("- [ ] ", "", "Task")}>Task</button>
                  </div>
                )}
              </div>

              {/* Interactive Checklist Panel when Checklist View is ON (only real tasks, plus per-task delete) */}
              {activeNote.checklistMode && (
                <div className="nf-note-checklist-box">
                  {checklistLines.map((l) => (
                    <div key={l.idx} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <button
                        type="button"
                        style={{ flex: 1 }}
                        className={`nf-note-check-item ${l.checked ? "done" : ""}`}
                        onClick={() => toggleChecklistLine(l.idx)}
                      >
                        {l.checked ? <CheckSquare size={15} /> : <Square size={15} />}
                        <span>{l.text || "(Empty task)"}</span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Delete task item"
                        title="Delete task"
                        onClick={() => deleteChecklistLine(l.idx)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                  <div className="nf-note-check-add">
                    <input
                      value={newTaskDraft}
                      onChange={(e) => setNewTaskDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addChecklistItem();
                        }
                      }}
                      placeholder="+ Add checklist task (Enter)…"
                      aria-label="New checklist task"
                    />
                    <button type="button" className="nf-dd-btn" onClick={addChecklistItem}>
                      Add
                    </button>
                  </div>
                </div>
              )}

              {previewMode ? (
                <article
                  className="nf-dd-paper-preview tiptap-prose"
                  style={{ flex: 1, overflowY: "auto", padding: "16px 20px" }}
                  dangerouslySetInnerHTML={{
                    __html: sanitizeDocumentHtml(markdownToHtml(activeNote.content || "")),
                  }}
                />
              ) : (
                <textarea
                  ref={textareaRef}
                  className="nf-note-textarea"
                  aria-label="Note body"
                  value={activeNote.content}
                  onChange={(e) => updateActiveNote({ content: e.target.value })}
                  placeholder="Write bilingual notes, outlines, Markdown lists, or Myanmar prose here… (Works with Neko Keyboard & Calculator)"
                />
              )}
            </>
          ) : (
            <div className="nf-foliate-empty">
              <h3>📝 NekoNote</h3>
              <p>Select a note, import a backup, or create a new one.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
