import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  Download,
  FileText,
  Folder,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Send,
  Square,
  Tag,
  Trash2,
} from "lucide-react";
import { studioDb, type NekoNoteRecord } from "../persistence/incrementalStore";
import { emitCuteToast } from "./CuteFeedback";

interface NekoNoteStudioProps {
  onPromoteToFolio: (title: string, contentText: string) => void;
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

function makeStarterNote(): NekoNoteRecord {
  const now = Date.now();
  return {
    id: `note-welcome-${now.toString(36)}`,
    title: "Welcome to NekoNote · မှတ်စုစာအုပ်",
    content: `- [x] Offline Bilingual Notes (Myanmar + English)\n- [x] Syncs locally with Neko Ecosystem (IndexedDB)\n- [ ] Capture quick ideas, outlines & checklists\n- [ ] Save reading quotes directly from NekoReader\n- [ ] Click "Send to NekoFolio" anytime to expand into a full book or .docx document!`,
    folder: "General",
    tags: ["welcome", "ecosystem"],
    color: "sakura",
    pinned: true,
    checklistMode: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function NekoNoteStudio({ onPromoteToFolio, onExitToFolio }: NekoNoteStudioProps) {
  const [notes, setNotes] = useState<NekoNoteRecord[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<string>("all"); // "all" | "pinned" | "checklists" | folder name
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [tagDraft, setTagDraft] = useState<string>("");
  const [newTaskDraft, setNewTaskDraft] = useState<string>("");

  const loadNotes = useCallback(async () => {
    try {
      let list = await studioDb.nekoNotes.orderBy("updatedAt").reverse().toArray();
      if (list.length === 0) {
        const starter = makeStarterNote();
        await studioDb.nekoNotes.put(starter);
        list = [starter];
      }
      setNotes(list);
      setActiveNoteId((cur) => (cur && list.some((n) => n.id === cur) ? cur : list[0]?.id || null));
    } catch {
      const starter = makeStarterNote();
      setNotes([starter]);
      setActiveNoteId(starter.id);
    }
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  const persistNote = useCallback((updated: NekoNoteRecord) => {
    setNotes((prev) =>
      prev
        .map((n) => (n.id === updated.id ? updated : n))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
    );
    void studioDb.nekoNotes.put(updated).catch(() => undefined);
  }, []);

  const updateActiveNote = useCallback(
    (patch: Partial<NekoNoteRecord>) => {
      if (!activeNote) return;
      persistNote({
        ...activeNote,
        ...patch,
        updatedAt: Date.now(),
      });
    },
    [activeNote, persistNote]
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
        title: checklistMode ? "New Checklist · လုပ်ဆောင်ရန်စာရင်း" : "Untitled Note · မှတ်စုအသစ်",
        content: checklistMode ? "- [ ] First task\n- [ ] Second task" : "",
        folder,
        tags: checklistMode ? ["todo"] : [],
        color: "default",
        pinned: false,
        checklistMode,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [created, ...prev]);
      setActiveNoteId(created.id);
      void studioDb.nekoNotes.put(created).catch(() => undefined);
    },
    [filterMode]
  );

  const handleDeleteNote = async (id: string) => {
    await studioDb.nekoNotes.delete(id).catch(() => undefined);
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (activeNoteId === id) {
        setActiveNoteId(next[0]?.id || null);
      }
      return next;
    });
    emitCuteToast("info", "Note deleted");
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
    const set = new Set<string>(DEFAULT_FOLDERS);
    for (const n of notes) if (n.folder) set.add(n.folder);
    return Array.from(set);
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
        if (q) {
          const hay = `${n.title} ${n.content} ${n.folder} ${n.tags.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [filterMode, notes, searchQuery]);

  // Checklist helpers
  const checklistLines = useMemo(() => {
    if (!activeNote) return [];
    return activeNote.content.split("\n").map((line, idx) => {
      const m = /^\s*[-*]\s*\[([ xX])\]\s*(.*)$/.exec(line);
      if (m) return { idx, isTask: true, checked: m[1].toLowerCase() === "x", text: m[2] };
      return { idx, isTask: false, checked: false, text: line };
    });
  }, [activeNote]);

  const toggleChecklistLine = (lineIdx: number) => {
    if (!activeNote) return;
    const lines = activeNote.content.split("\n");
    const target = lines[lineIdx] ?? "";
    const m = /^(\s*[-*]\s*\[)([ xX])(\]\s*.*)$/.exec(target);
    if (m) {
      lines[lineIdx] = `${m[1]}${m[2].toLowerCase() === "x" ? " " : "x"}${m[3]}`;
    } else {
      lines[lineIdx] = `- [x] ${target}`;
    }
    updateActiveNote({ content: lines.join("\n") });
  };

  const addChecklistItem = () => {
    if (!activeNote || !newTaskDraft.trim()) return;
    const prefix = activeNote.content.trim() ? `${activeNote.content}\n` : "";
    updateActiveNote({
      content: `${prefix}- [ ] ${newTaskDraft.trim()}`,
      checklistMode: true,
    });
    setNewTaskDraft("");
  };

  const wordCount = activeNote?.content.trim()
    ? activeNote.content.trim().split(/\s+/).length
    : 0;

  return (
    <section className="nf-note-app" aria-label="NekoNote Bilingual Notes App">
      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <NotebookPen size={16} style={{ color: "#ec4899" }} />
          <strong>NekoNote</strong>
          <span className="nf-suite-badge" style={{ background: "rgba(236,72,153,0.14)", color: "#ec4899" }}>
            Notes &amp; Checklists
          </span>
        </div>

        <div className="nf-dd-controls">
          <button type="button" className="nf-dd-btn primary" onClick={() => handleCreateNote(false)}>
            <Plus size={13} /> New Note
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => handleCreateNote(true)}>
            <CheckSquare size={13} /> New Checklist
          </button>
          <button type="button" className="nf-dd-btn" onClick={handleExportMarkdown} disabled={!activeNote}>
            <Download size={13} /> Export .MD
          </button>
          <button type="button" className="nf-dd-btn" onClick={handleExportAllJson}>
            Backup All
          </button>
          {activeNote && (
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => onPromoteToFolio(activeNote.title, activeNote.content)}
              title="Convert this note into a full formatted document in NekoFolio"
            >
              <Send size={13} /> Send to NekoFolio
            </button>
          )}
          <button type="button" className="nf-dd-btn" onClick={onExitToFolio}>
            <FileText size={12} /> NekoFolio
          </button>
        </div>
      </header>

      <div className="nf-note-body">
        {/* Column 1: Folders & Smart Filters */}
        <aside className="nf-note-folders">
          <div className="nf-note-search">
            <Search size={13} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes & tags…"
            />
          </div>

          <div className="nf-note-nav-group">
            <button
              type="button"
              className={filterMode === "all" ? "active" : ""}
              onClick={() => setFilterMode("all")}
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

          <div className="nf-note-nav-label">Folders</div>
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
        </aside>

        {/* Column 2: Note Cards List */}
        <aside className="nf-note-list">
          {filteredNotes.map((n) => {
            const colorSpec = NOTE_COLORS.find((c) => c.id === n.color) || NOTE_COLORS[0];
            return (
              <div
                key={n.id}
                className={`nf-note-card ${n.id === activeNoteId ? "active" : ""}`}
                style={{ borderLeftColor: n.color === "default" ? "transparent" : colorSpec.hex }}
                onClick={() => setActiveNoteId(n.id)}
              >
                <div className="nf-note-card-top">
                  <strong>
                    {n.pinned ? "📌 " : ""}
                    {n.title || "Untitled Note"}
                  </strong>
                  <button
                    type="button"
                    className="icon-btn"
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
                  <span>{n.folder}</span>
                  <span>{new Date(n.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            );
          })}
          {filteredNotes.length === 0 && (
            <p className="muted" style={{ fontSize: 12.5, padding: 14 }}>
              No matching notes. Click <strong>+ New Note</strong> to create one.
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
                  onClick={() => updateActiveNote({ pinned: !activeNote.pinned })}
                >
                  <Pin size={12} /> {activeNote.pinned ? "Pinned" : "Pin"}
                </button>

                <button
                  type="button"
                  className={`nf-dd-btn ${activeNote.checklistMode ? "active" : ""}`}
                  onClick={() => updateActiveNote({ checklistMode: !activeNote.checklistMode })}
                >
                  <CheckSquare size={12} /> Checklist View
                </button>

                <div className="nf-note-color-dots" role="group" aria-label="Note Color Label">
                  {NOTE_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`nf-note-dot ${activeNote.color === c.id ? "active" : ""}`}
                      style={{ background: c.hex }}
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
                placeholder="Note Title · ခေါင်းစဉ်…"
              />

              {/* Tags Strip */}
              <div className="nf-note-tags-row">
                <Tag size={12} />
                {activeNote.tags.map((t) => (
                  <span key={t} className="nf-note-tag-pill">
                    #{t}
                    <button
                      type="button"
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
                />
              </div>

              {/* Interactive Checklist Panel when Checklist View is ON */}
              {activeNote.checklistMode && (
                <div className="nf-note-checklist-box">
                  {checklistLines
                    .filter((l) => l.text.trim() !== "")
                    .map((l) => (
                      <button
                        key={l.idx}
                        type="button"
                        className={`nf-note-check-item ${l.checked ? "done" : ""}`}
                        onClick={() => toggleChecklistLine(l.idx)}
                      >
                        {l.checked ? <CheckSquare size={15} /> : <Square size={15} />}
                        <span>{l.text}</span>
                      </button>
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
                    />
                    <button type="button" className="nf-dd-btn" onClick={addChecklistItem}>
                      Add
                    </button>
                  </div>
                </div>
              )}

              <textarea
                className="nf-note-textarea"
                value={activeNote.content}
                onChange={(e) => updateActiveNote({ content: e.target.value })}
                placeholder="Write bilingual notes, outlines, Markdown lists, or Myanmar prose here… (Works with Neko Keyboard & Calculator)"
              />
            </>
          ) : (
            <div className="nf-foliate-empty">
              <h3>📝 NekoNote</h3>
              <p>Select a note or create a new one.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
