import { memo, useMemo, useState } from "react";
import MiniSearch from "minisearch";
import {
  FolderTree,
  Search,
  Heading1,
  Files,
  ListTree,
  MessageSquare,
  Bookmark,
  Layers,
  Replace,
  History,
  BookOpen,
  FileText,
  Users,
  StickyNote,
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Save,
  BookA,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { paginateMarkdown } from "../services/pagination";
import type {
  BackupEntry,
  DocCategory,
  DocComment,
  LeftSidebarTab,
  ManuscriptDoc,
  PageLayoutConfig,
  RecentEditEntry,
  SelectedObjectContext,
} from "../types/studio";

interface ManuscriptSidebarProps {
  collapsed?: boolean;
  onExpand?: () => void;
  onToggleCollapse?: () => void;
  onOpenDictionary?: () => void;
  bookTitle: string;
  onChangeBookTitle: (title: string) => void;
  docs: ManuscriptDoc[];
  activeDocId: string;
  layout: PageLayoutConfig;
  selectionCtx: SelectedObjectContext;
  recentEdits: RecentEditEntry[];
  backups: BackupEntry[];
  onSelectDoc: (id: string) => void;
  onAddDoc: (category: DocCategory) => void;
  onDeleteDoc: (id: string) => void;
  onJumpToPos: (pos: number) => void;
  onJumpToPage: (pageNumber: number) => void;
  onFindNext: (query: string, caseSensitive: boolean) => void;
  onReplaceAll: (query: string, replacement: string, caseSensitive: boolean) => void;
  onAddComment: (text: string) => void;
  onToggleResolveComment: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onAddBookmark: (name: string) => void;
  onCreateBackupNow: () => void;
  onRestoreBackup: (filename: string) => void;
}

const LEFT_TABS: {
  id: LeftSidebarTab;
  label: string;
  icon: typeof FolderTree;
}[] = [
  { id: "navigation", label: "Files & Chapters", icon: FolderTree },
  { id: "headings", label: "Chapters (from Styles)", icon: Heading1 },
  { id: "search", label: "Search", icon: Search },
  { id: "pages", label: "Pages / Thumbnails", icon: Files },
  { id: "outline", label: "Document Outline", icon: ListTree },
  { id: "dictionary", label: "Offline Dictionary (En↔My & Multi)", icon: BookA },
  { id: "comments", label: "Comments", icon: MessageSquare },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
  { id: "structure", label: "Document Structure", icon: Layers },
  { id: "find", label: "Find & Replace", icon: Replace },
  { id: "changes", label: "Recent Changes & Backups", icon: History },
];

const CATEGORIES: { key: DocCategory; label: string; icon: typeof BookOpen }[] = [
  { key: "chapter", label: "Document Files", icon: BookOpen },
  { key: "scene", label: "Sections", icon: FileText },
  { key: "character", label: "Characters", icon: Users },
  { key: "note", label: "Notes & Research", icon: StickyNote },
];

export const ManuscriptSidebar = memo(function ManuscriptSidebar({
  collapsed = false,
  onExpand,
  onToggleCollapse,
  onOpenDictionary,
  bookTitle,
  onChangeBookTitle,
  docs,
  activeDocId,
  layout,
  selectionCtx,
  recentEdits,
  backups,
  onSelectDoc,
  onAddDoc,
  onDeleteDoc,
  onJumpToPos,
  onJumpToPage,
  onFindNext,
  onReplaceAll,
  onAddComment,
  onToggleResolveComment,
  onDeleteComment,
  onAddBookmark,
  onCreateBackupNow,
  onRestoreBackup,
}: ManuscriptSidebarProps) {
  const [activeTab, setActiveTab] = useState<LeftSidebarTab>("navigation");
  const [query, setQuery] = useState("");
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [newBookmark, setNewBookmark] = useState("");

  const activeDoc = docs.find((d) => d.id === activeDocId) ?? docs[0];
  const activeMd = activeDoc?.markdown ?? "";

  const searchResults = useMemo(() => {
    const q = query.trim();
    if (!q || activeTab !== "search") return null;
    const ms = new MiniSearch<ManuscriptDoc>({
      fields: ["title", "markdown"],
      storeFields: ["id", "title", "category"],
      searchOptions: { prefix: true, fuzzy: 0.2 },
    });
    ms.addAll(docs.filter((d) => !d.trashed));
    return ms.search(q);
  }, [query, docs, activeTab]);

  const headings = useMemo<NonNullable<SelectedObjectContext["headingsList"]>>(() => {
    if (selectionCtx.headingsList && selectionCtx.headingsList.length > 0) {
      return selectionCtx.headingsList;
    }
    return activeMd
      .split("\n")
      .map((line) => /^(#{1,3})\s+(.+)$/.exec(line.trim()))
      .filter((m): m is RegExpExecArray => Boolean(m))
      .map((m, idx) => ({ level: m[1].length, text: m[2], pos: idx + 1 }));
  }, [selectionCtx.headingsList, activeMd]);

  const paginatedPages = useMemo(() => {
    if (activeTab !== "pages") return [];
    if (selectionCtx.livePages && selectionCtx.livePages.length > 0) {
      return selectionCtx.livePages;
    }
    return paginateMarkdown(activeMd, activeDoc?.title || "Document", layout);
  }, [activeTab, selectionCtx.livePages, activeMd, activeDoc?.title, layout]);

  const bookmarks = useMemo(() => {
    const matches = Array.from(activeMd.matchAll(/🔖\s*\[([^\]]+)\]/g));
    return matches.map((m, idx) => ({ id: idx, name: m[1] }));
  }, [activeMd]);

  const structure = useMemo(() => {
    if (selectionCtx.structureCounts) return selectionCtx.structureCounts;
    return {
      headings: headings.length,
      tables: (activeMd.match(/^\|.+\|/gm) ?? []).length > 0 ? 1 : 0,
      images: (activeMd.match(/!\[[^\]]*\]\(/g) ?? []).length,
      blockquotes: (activeMd.match(/^>\s+/gm) ?? []).length,
      links: Array.from(activeMd.matchAll(/(!)?\[[^\]]+\]\([^)]+\)/g)).filter((m) => !m[1]).length,
      pageBreaks: (activeMd.match(/^(?:---|\*\*\*|\\pagebreak)$/gm) ?? []).length,
      bookmarks: bookmarks.length,
      footnotes: (activeMd.match(/\[\d+\]/g) ?? []).length,
    };
  }, [selectionCtx.structureCounts, activeMd, headings.length, bookmarks.length]);

  const findMatchCount = useMemo(() => {
    if (!findQuery.trim()) return 0;
    try {
      const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(escaped, caseSensitive ? "g" : "gi");
      return (activeMd.match(re) ?? []).length;
    } catch {
      return 0;
    }
  }, [findQuery, caseSensitive, activeMd]);

  const comments: DocComment[] = activeDoc?.comments ?? [];

  const activeTabLabel =
    LEFT_TABS.find((t) => t.id === activeTab)?.label ?? "Navigation";

  const handleRailClick = (id: LeftSidebarTab) => {
    if (id === "dictionary" && onOpenDictionary) {
      onOpenDictionary();
      return;
    }
    if (collapsed) {
      setActiveTab(id);
      onExpand?.();
    } else if (activeTab === id) {
      onToggleCollapse?.();
    } else {
      setActiveTab(id);
    }
  };

  return (
    <aside
      className={`sidebar studio-left-sidebar ${collapsed ? "collapsed" : ""}`}
    >
      {/* Persistent Vertical Mini Icon Rail (Always visible even when sidebar collapses) */}
      <div className="left-icon-rail">
        <button
          type="button"
          className="rail-tab-icon rail-collapse-toggle"
          onClick={onToggleCollapse}
          title={collapsed ? "Expand Left Sidebar" : "Collapse Left Sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
        </button>
        <div className="rail-divider" />
        {LEFT_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`rail-tab-icon ${!collapsed && activeTab === id ? "active" : ""}`}
            onClick={() => handleRailClick(id)}
            title={label}
          >
            <Icon size={14} />
          </button>
        ))}
      </div>

      {!collapsed && (
        <div className="left-drawer-pane">
          <div className="sidebar-header">
            <div className="nav-pane-head">
              <span className="nav-pane-title">{activeTabLabel}</span>
              {onToggleCollapse && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onToggleCollapse}
                  title="Collapse Left Sidebar (keeps icon rail visible)"
                >
                  <PanelLeftClose size={13} />
                </button>
              )}
            </div>
            {activeTab === "navigation" && (
              <input
                className="book-title-input"
                value={bookTitle}
                onChange={(e) => onChangeBookTitle(e.target.value)}
                placeholder="Workspace / Book Title"
              />
            )}
          </div>

          <div className="sidebar-body">
            {/* 1. Separated Chapters (from Styles) + Project Files */}
            {activeTab === "navigation" && (
              <>
                <div className="cat-group">
                  <div className="cat-header">
                    <span className="cat-title">
                      <Heading1 size={12} />
                      CHAPTERS (from Styles)
                    </span>
                    <button
                      type="button"
                      className="secondary-btn"
                      style={{ padding: "1px 6px", fontSize: 10 }}
                      onClick={() => setActiveTab("headings")}
                      title="Open Chapters Outline"
                    >
                      All ({headings.length})
                    </button>
                  </div>
                  {headings.length === 0 ? (
                    <p className="empty-hint" style={{ padding: "4px 6px" }}>
                      Apply Heading 1–3 or a Chapter Style to show chapters here.
                    </p>
                  ) : (
                    headings.map((h, i) => (
                      <button
                        key={`${h.pos}-${i}`}
                        type="button"
                        className="ls-nav-item"
                        style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
                        onClick={() => onJumpToPos(h.pos)}
                        title={h.styleName ? `Style: ${h.styleName}` : `Heading ${h.level}`}
                      >
                        <span className="ls-lvl">H{h.level}</span>
                        <span className="doc-name">{h.text}</span>
                      </button>
                    ))
                  )}
                </div>

                <div className="ls-section-sep" />

                {CATEGORIES.map(({ key, label, icon: Icon }) => {
                  const group = docs
                    .filter((d) => !d.trashed && d.category === key)
                    .sort((a, b) => a.order - b.order);

                  return (
                    <div key={key} className="cat-group">
                      <div className="cat-header">
                        <span className="cat-title">
                          <Icon size={12} />
                          {label}
                        </span>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onAddDoc(key)}
                          title={`New File (${label})`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      {group.map((doc) => (
                        <div
                          key={doc.id}
                          className={`doc-row ${doc.id === activeDocId ? "active" : ""}`}
                        >
                          <button
                            type="button"
                            className="doc-item"
                            onClick={() => onSelectDoc(doc.id)}
                          >
                            <span className="doc-name">
                              {doc.title || "Untitled File"}
                            </span>
                            {doc.fileFormat !== "md" && (
                              <span className="sb-docx-tag">.docx</span>
                            )}
                          </button>
                          {docs.length > 1 && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              onClick={() => onDeleteDoc(doc.id)}
                              title="Delete File"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </>
            )}

          {/* 2. Search */}
          {activeTab === "search" && (
            <div className="ls-stack">
              <div className="search-box">
                <Search size={13} className="search-icon" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search manuscript…"
                  autoFocus
                />
              </div>
              {!query.trim() ? (
                <p className="empty-hint">
                  Search keywords across all chapters, scenes, characters, and notes.
                </p>
              ) : searchResults && searchResults.length === 0 ? (
                <p className="empty-hint">No matching passages found.</p>
              ) : (
                searchResults?.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    className={`ls-hit-btn ${hit.id === activeDocId ? "active" : ""}`}
                    onClick={() => onSelectDoc(String(hit.id))}
                  >
                    <strong>{String(hit.title)}</strong>
                    <span>{String(hit.category)}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {/* 3. Headings */}
          {activeTab === "headings" && (
            <div className="ls-stack">
              {headings.length === 0 ? (
                <p className="empty-hint">
                  Apply H1–H3 styles to jump quickly between sections.
                </p>
              ) : (
                headings.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    className="ls-nav-item"
                    style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
                    onClick={() => onJumpToPos(h.pos)}
                  >
                    <span className="ls-lvl">H{h.level}</span>
                    <span>{h.text}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {/* 4. Pages / Thumbnails */}
          {activeTab === "pages" && (
            <div className="page-thumbs-list">
              <div className="pt-summary-bar">
                <span>
                  {paginatedPages.length} {paginatedPages.length === 1 ? "Page" : "Pages"} ·{" "}
                  {layout.paperSize.toUpperCase()}
                </span>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ padding: "2px 7px", fontSize: 10.5 }}
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent("inkwell:insert-page-break"))
                  }
                  title="Insert Page Break (⌘Enter)"
                >
                  + Page Break
                </button>
              </div>
              {paginatedPages.map((pg) => {
                const isActivePg =
                  (selectionCtx.activePageNumber ?? 1) === pg.pageNumber;
                return (
                  <button
                    key={pg.pageNumber}
                    type="button"
                    className={`page-thumb-card ${isActivePg ? "active" : ""}`}
                    onClick={() => onJumpToPage(pg.pageNumber)}
                  >
                    <div className="pt-paper">
                      {pg.showHeader && (
                        <div className="pt-hdr">{pg.headerLabel}</div>
                      )}
                      <div className="pt-body">{pg.previewText}</div>
                      {pg.showFooter && (
                        <div className="pt-ftr">{pg.pageLabel}</div>
                      )}
                    </div>
                    <div className="pt-caption">
                      <span>
                        Page {pg.pageNumber}
                        {isActivePg ? " · Active" : ""}
                      </span>
                      <span>{pg.wordCount} w</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 5. Document Outline */}
          {activeTab === "outline" && (
            <div className="ls-stack">
              <div className="ls-meta-row">
                <span>Outline Depth</span>
                <strong>{headings.length} sections</strong>
              </div>
              {headings.length === 0 ? (
                <p className="empty-hint">No outline nodes yet.</p>
              ) : (
                headings.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    className="ls-outline-item"
                    style={{ paddingLeft: `${(h.level - 1) * 12 + 8}px` }}
                    onClick={() => onJumpToPos(h.pos)}
                  >
                    <span>•</span> {h.text}
                  </button>
                ))
              )}
            </div>
          )}

          {/* 6. Comments */}
          {activeTab === "comments" && (
            <div className="ls-stack">
              <div className="mm-input-row">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add comment…"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newComment.trim()) {
                      onAddComment(newComment.trim());
                      setNewComment("");
                    }
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    if (!newComment.trim()) return;
                    onAddComment(newComment.trim());
                    setNewComment("");
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
              {comments.length === 0 ? (
                <p className="empty-hint">No review comments yet.</p>
              ) : (
                comments.map((c) => (
                  <div
                    key={c.id}
                    className={`comment-card ${c.resolved ? "resolved" : ""}`}
                  >
                    <div className="comment-meta">
                      <strong>{c.author}</strong>
                      <div className="diff-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onToggleResolveComment(c.id)}
                          title="Resolve"
                        >
                          <CheckCircle2 size={12} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => onDeleteComment(c.id)}
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="comment-quote">“{c.quote}”</div>
                    <div className="comment-body">{c.text}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 7. Bookmarks */}
          {activeTab === "bookmarks" && (
            <div className="ls-stack">
              <div className="mm-input-row">
                <input
                  value={newBookmark}
                  onChange={(e) => setNewBookmark(e.target.value)}
                  placeholder="Bookmark name…"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newBookmark.trim()) {
                      onAddBookmark(newBookmark.trim());
                      setNewBookmark("");
                    }
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    if (!newBookmark.trim()) return;
                    onAddBookmark(newBookmark.trim());
                    setNewBookmark("");
                  }}
                  title="Insert Bookmark"
                >
                  <Plus size={14} />
                </button>
              </div>
              {bookmarks.length === 0 ? (
                <p className="empty-hint">
                  No bookmarks inserted. Add one above or via Insert → Bookmark.
                </p>
              ) : (
                bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    className="ls-nav-item"
                    onClick={() => onFindNext(bm.name, false)}
                  >
                    <Bookmark size={12} />
                    <span>{bm.name}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {/* 8. Document Structure */}
          {activeTab === "structure" && (
            <div className="wc-table" style={{ fontSize: 12 }}>
              <div><span>Headings</span><strong>{structure.headings}</strong></div>
              <div><span>Tables & Charts</span><strong>{structure.tables}</strong></div>
              <div><span>Images</span><strong>{structure.images}</strong></div>
              <div><span>Shapes / Callouts</span><strong>{structure.blockquotes}</strong></div>
              <div><span>Hyperlinks</span><strong>{structure.links}</strong></div>
              <div><span>Page Breaks</span><strong>{structure.pageBreaks}</strong></div>
              <div><span>Bookmarks</span><strong>{structure.bookmarks}</strong></div>
              <div><span>Footnotes</span><strong>{structure.footnotes}</strong></div>
            </div>
          )}

          {/* 9. Find & Replace */}
          {activeTab === "find" && (
            <div className="ls-stack">
              <label className="field-label">
                Find ({findMatchCount} matches)
                <input
                  className="text-input"
                  value={findQuery}
                  onChange={(e) => setFindQuery(e.target.value)}
                  placeholder="Find text…"
                  onKeyDown={(e) =>
                    e.key === "Enter" && onFindNext(findQuery, caseSensitive)
                  }
                />
              </label>
              <label className="field-label">
                Replace With
                <input
                  className="text-input"
                  value={replaceQuery}
                  onChange={(e) => setReplaceQuery(e.target.value)}
                  placeholder="Replacement text…"
                />
              </label>
              <label className="toggle-row">
                <span>Match Case (Aa)</span>
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                />
              </label>
              <div className="fi-btn-grid">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => onFindNext(findQuery, caseSensitive)}
                >
                  Find Next
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() =>
                    onReplaceAll(findQuery, replaceQuery, caseSensitive)
                  }
                >
                  Replace All
                </button>
              </div>
            </div>
          )}

          {/* 10. Recent Changes & Backups */}
          {activeTab === "changes" && (
            <div className="ls-stack">
              <button
                type="button"
                className="primary-btn"
                onClick={onCreateBackupNow}
              >
                <Save size={13} /> Save Backup Snapshot
              </button>

              <div className="cat-header" style={{ paddingLeft: 0 }}>
                <span>Recent Session Edits</span>
              </div>
              {recentEdits.length === 0 ? (
                <p className="empty-hint">Edits will appear here as you write.</p>
              ) : (
                recentEdits.slice(0, 8).map((ed) => (
                  <div key={ed.id} className="change-row">
                    <div className="change-row-top">
                      <strong>{ed.docTitle}</strong>
                      <span>
                        {ed.wordDelta >= 0 ? `+${ed.wordDelta}` : ed.wordDelta} w
                      </span>
                    </div>
                    <div className="change-row-sub">
                      {new Date(ed.timestamp).toLocaleTimeString()} · {ed.wordCount} total words
                    </div>
                  </div>
                ))
              )}

              <div className="cat-header" style={{ paddingLeft: 0, marginTop: 6 }}>
                <span>Versioned Backups ({backups.length})</span>
              </div>
              {backups.length === 0 ? (
                <p className="empty-hint">
                  No snapshots yet. Automatic backups run periodically.
                </p>
              ) : (
                backups.slice(0, 10).map((b) => (
                  <div key={b.id} className="change-row">
                    <div className="change-row-top">
                      <strong>{b.label}</strong>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onRestoreBackup(b.filename)}
                        title="Restore this backup"
                      >
                        <RotateCcw size={12} />
                      </button>
                    </div>
                    <div className="change-row-sub">
                      {new Date(b.createdAt).toLocaleString()} ·{" "}
                      {Math.max(1, Math.round(b.sizeBytes / 1024))} KB
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </aside>
  );
});
