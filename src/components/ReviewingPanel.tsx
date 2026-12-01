import { useMemo, useState } from "react";
import {
  Check,
  CheckCheck,
  X,
  XCircle,
  ChevronDown,
  ChevronUp,
  MessageSquarePlus,
  GitPullRequest,
  Eye,
  Trash2,
  CornerDownRight,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type { TrackedChangeEntry } from "../editor-core/extensions";
import type { DocComment, ReviewMarkupMode } from "../types/studio";

interface ReviewingPanelProps {
  trackChangesOn: boolean;
  markupMode: ReviewMarkupMode;
  trackedChanges: TrackedChangeEntry[];
  comments: DocComment[];
  authorName: string;
  onToggleTrackChanges: () => void;
  onChangeMarkupMode: (mode: ReviewMarkupMode) => void;
  onJumpToChange: (change: TrackedChangeEntry) => void;
  onStepChange: (delta: 1 | -1) => void;
  onDecisionChange: (change: TrackedChangeEntry, decision: "accept" | "reject") => void;
  onDecisionAll: (decision: "accept" | "reject") => void;
  onAddComment: (text: string) => void;
  onReplyComment: (commentId: string, replyText: string) => void;
  onToggleResolveComment: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onClose: () => void;
}

export function ReviewingPanel({
  trackChangesOn,
  markupMode,
  trackedChanges,
  comments,
  authorName,
  onToggleTrackChanges,
  onChangeMarkupMode,
  onJumpToChange,
  onStepChange,
  onDecisionChange,
  onDecisionAll,
  onAddComment,
  onReplyComment,
  onToggleResolveComment,
  onDeleteComment,
  onClose,
}: ReviewingPanelProps) {
  const [subTab, setSubTab] = useState<"changes" | "comments">("changes");
  const [commentFilter, setCommentFilter] = useState<"all" | "open" | "resolved">("all");
  const [newComment, setNewComment] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [paneWidth, setPaneWidth] = useState<number>(330);
  const [panePopout, setPanePopout] = useState(false);
  const [floatRect, setFloatRect] = useState({ x: 96, y: 84, w: 460, h: 560 });

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panePopout || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = floatRect.x;
    const oy = floatRect.y;
    const onMove = (ev: PointerEvent) => {
      setFloatRect((r) => ({
        ...r,
        x: Math.max(8, Math.min(window.innerWidth - 220, Math.round(ox + ev.clientX - sx))),
        y: Math.max(46, Math.min(window.innerHeight - 120, Math.round(oy + ev.clientY - sy))),
      }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panePopout) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const ow = floatRect.w;
    const oh = floatRect.h;
    const onMove = (ev: PointerEvent) => {
      setFloatRect((r) => ({
        ...r,
        w: Math.max(300, Math.min(window.innerWidth - 24, Math.round(ow + ev.clientX - sx))),
        h: Math.max(320, Math.min(window.innerHeight - 64, Math.round(oh + ev.clientY - sy))),
      }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const insCount = useMemo(
    () => trackedChanges.filter((c) => c.kind === "ins").length,
    [trackedChanges]
  );
  const delCount = useMemo(
    () => trackedChanges.filter((c) => c.kind === "del").length,
    [trackedChanges]
  );

  const visibleComments = useMemo(() => {
    if (commentFilter === "open") return comments.filter((c) => !c.resolved);
    if (commentFilter === "resolved") return comments.filter((c) => Boolean(c.resolved));
    return comments;
  }, [comments, commentFilter]);

  return (
    <>
      <aside
        className={`nf-review-pane ${panePopout ? "is-popout-floating" : ""}`}
        style={
          panePopout
            ? {
                left: `${Math.min(floatRect.x, Math.max(8, window.innerWidth - 320))}px`,
                top: `${Math.min(floatRect.y, Math.max(46, window.innerHeight - 200))}px`,
                width: `${Math.min(floatRect.w, window.innerWidth - 20)}px`,
                height: `${Math.min(floatRect.h, window.innerHeight - 64)}px`,
              }
            : { width: `${paneWidth}px` }
        }
        aria-label="Reviewing and Track Changes Studio"
      >
        <div
          className={`nf-rp-head ${panePopout ? "is-draggable" : ""}`}
          onPointerDown={startDrag}
          title={panePopout ? "Drag header to move Reviewing Studio anywhere (Document stays editable!)" : undefined}
        >
          <div className="nf-rp-title">
            <GitPullRequest size={15} />
            <strong>{panePopout ? "⠿ " : ""}Reviewing Studio</strong>
          </div>
          <div className="right-drawer-bar-actions">
            {!panePopout && (
              <div className="drawer-size-pills" role="group" aria-label="Reviewing Pane Width">
                <button
                  type="button"
                  className={paneWidth <= 340 ? "active" : ""}
                  onClick={() => setPaneWidth(310)}
                  title="Compact (310px)"
                >
                  S
                </button>
                <button
                  type="button"
                  className={paneWidth > 340 && paneWidth <= 450 ? "active" : ""}
                  onClick={() => setPaneWidth(410)}
                  title="Medium (410px)"
                >
                  M
                </button>
                <button
                  type="button"
                  className={paneWidth > 450 ? "active" : ""}
                  onClick={() => setPaneWidth(540)}
                  title="Wide (540px)"
                >
                  L
                </button>
              </div>
            )}
            <button
              type="button"
              className={`icon-btn ${panePopout ? "active-icon" : ""}`}
              onClick={() => setPanePopout((p) => !p)}
              title={
                panePopout
                  ? "Dock Reviewing Pane Back to Editor"
                  : "Pop Out as Draggable Floating Window (Non-Blocking)"
              }
            >
              {panePopout ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setPanePopout(false);
                onClose();
              }}
              aria-label="Close Reviewing Pane"
            >
              <X size={14} />
            </button>
          </div>
        </div>

      {/* Master Track Changes Switch + Markup Display Mode */}
      <div className="nf-rp-controls">
        <button
          type="button"
          className={`nf-rp-track-btn ${trackChangesOn ? "on" : ""}`}
          onClick={onToggleTrackChanges}
          aria-pressed={trackChangesOn}
        >
          <span className="nf-rp-dot" aria-hidden="true" />
          {trackChangesOn ? "Tracking Changes: ON" : "Track Changes: OFF"}
        </button>

        <label className="nf-rp-mode-row">
          <span>
            <Eye size={12} /> Display
          </span>
          <select
            value={markupMode}
            onChange={(e) => onChangeMarkupMode(e.target.value as ReviewMarkupMode)}
          >
            <option value="all">All Markup (Ins + Del)</option>
            <option value="simple">Simple Markup (Clean)</option>
            <option value="none">No Markup (Final Preview)</option>
            <option value="original">Original (Pre-Edit)</option>
          </select>
        </label>

        <div className="nf-rp-nav-row">
          <button
            type="button"
            className="nf-rp-mini-btn"
            disabled={trackedChanges.length === 0}
            onClick={() => onStepChange(-1)}
            title="Previous Change"
          >
            <ChevronUp size={13} /> Prev
          </button>
          <button
            type="button"
            className="nf-rp-mini-btn"
            disabled={trackedChanges.length === 0}
            onClick={() => onStepChange(1)}
            title="Next Change"
          >
            <ChevronDown size={13} /> Next
          </button>
          <button
            type="button"
            className="nf-rp-mini-btn accept"
            disabled={trackedChanges.length === 0}
            onClick={() => onDecisionAll("accept")}
            title="Accept All Tracked Changes (1-step undoable)"
          >
            <CheckCheck size={13} /> Accept All
          </button>
          <button
            type="button"
            className="nf-rp-mini-btn reject"
            disabled={trackedChanges.length === 0}
            onClick={() => onDecisionAll("reject")}
            title="Reject All Tracked Changes (1-step undoable)"
          >
            <XCircle size={13} /> Reject All
          </button>
        </div>
      </div>

      {/* Sub-Tabs: Tracked Edits vs Threaded Comments */}
      <div className="nf-rp-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "changes"}
          className={subTab === "changes" ? "active" : ""}
          onClick={() => setSubTab("changes")}
        >
          Changes ({trackedChanges.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "comments"}
          className={subTab === "comments" ? "active" : ""}
          onClick={() => setSubTab("comments")}
        >
          Comments ({comments.length})
        </button>
      </div>

      <div className="nf-rp-body">
        {subTab === "changes" ? (
          <>
            <div className="nf-rp-summary-pills">
              <span className="nf-rp-pill ins">+{insCount} Insertions</span>
              <span className="nf-rp-pill del">−{delCount} Deletions</span>
            </div>
            {trackedChanges.length === 0 ? (
              <div className="nf-rp-empty">
                <strong>No tracked edits yet</strong>
                <p>
                  Turn <strong>Track Changes ON</strong> above and edit your manuscript. Insertions
                  highlight in emerald and deletions strike through in crimson so you can accept or
                  reject each edit individually or all at once.
                </p>
              </div>
            ) : (
              <div className="nf-rp-list">
                {trackedChanges.map((ch) => (
                  <div
                    key={`${ch.id}-${ch.from}`}
                    className={`nf-rp-card ${ch.kind}`}
                    onClick={() => onJumpToChange(ch)}
                  >
                    <div className="nf-rp-card-head">
                      <span className={`nf-rp-badge ${ch.kind}`}>
                        {ch.kind === "ins" ? "Inserted" : "Deleted"}
                      </span>
                      <span className="nf-rp-meta">
                        {ch.author || authorName}
                        {ch.timestamp ? ` · ${new Date(ch.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                      </span>
                    </div>
                    <div className="nf-rp-card-text">
                      {ch.kind === "ins" ? <ins>{ch.text}</ins> : <del>{ch.text}</del>}
                    </div>
                    <div className="nf-rp-card-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="nf-rp-mini-btn accept"
                        onClick={() => onDecisionChange(ch, "accept")}
                      >
                        <Check size={12} /> Accept
                      </button>
                      <button
                        type="button"
                        className="nf-rp-mini-btn reject"
                        onClick={() => onDecisionChange(ch, "reject")}
                      >
                        <X size={12} /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <form
              className="nf-rp-new-comment"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newComment.trim()) return;
                onAddComment(newComment.trim());
                setNewComment("");
              }}
            >
              <textarea
                rows={2}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add review comment on selection… · မှတ်ချက်ထည့်ရန်"
              />
              <button type="submit" className="primary-btn" disabled={!newComment.trim()}>
                <MessageSquarePlus size={13} /> Add Comment
              </button>
            </form>

            <div className="nf-rp-filter-row">
              {(["all", "open", "resolved"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={commentFilter === f ? "active" : ""}
                  onClick={() => setCommentFilter(f)}
                >
                  {f === "all" ? "All" : f === "open" ? "Open" : "Resolved"}
                </button>
              ))}
            </div>

            {visibleComments.length === 0 ? (
              <div className="nf-rp-empty">
                <p>No {commentFilter === "all" ? "" : commentFilter} review comments yet.</p>
              </div>
            ) : (
              <div className="nf-rp-list">
                {visibleComments.map((c) => (
                  <div key={c.id} className={`nf-rp-card comment ${c.resolved ? "resolved" : ""}`}>
                    <div className="nf-rp-card-head">
                      <strong>{c.author || authorName}</strong>
                      <span className="nf-rp-meta">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {c.quote && <div className="nf-rp-quote">“{c.quote.slice(0, 90)}”</div>}
                    <div className="nf-rp-card-text">{c.text}</div>

                    {c.replies && c.replies.length > 0 && (
                      <div className="nf-rp-replies">
                        {c.replies.map((r) => (
                          <div key={r.id} className="nf-rp-reply-item">
                            <CornerDownRight size={11} />
                            <div>
                              <strong>{r.author}</strong>: {r.text}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="nf-rp-reply-box">
                      <input
                        type="text"
                        value={replyDrafts[c.id] || ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Reply…"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (replyDrafts[c.id] || "").trim()) {
                            onReplyComment(c.id, replyDrafts[c.id].trim());
                            setReplyDrafts((prev) => ({ ...prev, [c.id]: "" }));
                          }
                        }}
                      />
                    </div>

                    <div className="nf-rp-card-actions">
                      <button
                        type="button"
                        className="nf-rp-mini-btn accept"
                        onClick={() => onToggleResolveComment(c.id)}
                      >
                        <Check size={12} /> {c.resolved ? "Reopen" : "Resolve"}
                      </button>
                      <button
                        type="button"
                        className="nf-rp-mini-btn reject"
                        onClick={() => onDeleteComment(c.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {panePopout && (
        <div
          className="floating-panel-resize-handle"
          onPointerDown={startResize}
          title="Drag corner to resize Reviewing Window"
          aria-label="Resize Reviewing Window"
        />
      )}
      </aside>
    </>
  );
}
