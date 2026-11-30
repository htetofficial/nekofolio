import { memo, useRef } from "react";
import {
  FileText,
  FileCode2,
  FileSpreadsheet,
  Plus,
  X,
  Copy,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
} from "lucide-react";
import type { ManuscriptDoc } from "../types/studio";

interface DocumentTabsBarProps {
  docs: ManuscriptDoc[];
  openTabIds: string[];
  activeDocId: string;
  dirtyDocIds?: Set<string>;
  tabBarStyle?: string;
  onSelectTab: (docId: string) => void;
  onRenameTab: (docId: string, title: string) => void;
  onCloseTab: (docId: string) => void;
  onDuplicateTab: (docId: string) => void;
  onCloseOtherTabs: (keepDocId: string) => void;
  onAddBlankTab: () => void;
  onOpenNewDocHub: () => void;
}

function getFormatAccent(fmt?: string): { ext: string; cls: string } {
  const f = (fmt || "docx").toLowerCase();
  if (f === "odt" || f === "ott") return { ext: `.${f.toUpperCase()}`, cls: "fmt-odt" };
  if (f === "rtf") return { ext: ".RTF", cls: "fmt-rtf" };
  if (f === "md" || f === "rst" || f === "adoc" || f === "org" || f === "wiki") {
    return { ext: `.${f.toUpperCase()}`, cls: "fmt-md" };
  }
  if (f === "html" || f === "xml" || f === "json") {
    return { ext: `.${f.toUpperCase()}`, cls: "fmt-html" };
  }
  if (f === "tex" || f === "typ" || f === "fountain") {
    return { ext: `.${f.toUpperCase()}`, cls: "fmt-rtf" };
  }
  if (f === "csv" || f === "tsv") {
    return { ext: `.${f.toUpperCase()}`, cls: "fmt-odt" };
  }
  if (f === "txt") return { ext: ".TXT", cls: "fmt-txt" };
  return { ext: f === "dotx" ? ".DOTX" : ".DOCX", cls: "fmt-docx" };
}

export const DocumentTabsBar = memo(function DocumentTabsBar({
  docs,
  openTabIds,
  activeDocId,
  dirtyDocIds,
  tabBarStyle = "pills",
  onSelectTab,
  onRenameTab,
  onCloseTab,
  onDuplicateTab,
  onCloseOtherTabs,
  onAddBlankTab,
  onOpenNewDocHub,
}: DocumentTabsBarProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);

  const scrollTabs = (dx: number) => {
    stripRef.current?.scrollBy({ left: dx, behavior: "smooth" });
  };

  return (
    <div
      className={`doc-tabs-strip ${tabBarStyle === "classic" ? "style-classic" : "style-pills"}`}
      role="tablist"
      aria-label="Open Documents"
    >
      <button
        type="button"
        className="doc-tabs-scroll-btn"
        onClick={() => scrollTabs(-180)}
        title="Scroll Tabs Left"
        aria-label="Scroll Tabs Left"
      >
        <ChevronLeft size={13} />
      </button>

      <div ref={stripRef} className="doc-tabs-track">
        {openTabIds.map((tid) => {
          const tdoc = docs.find((d) => d.id === tid);
          if (!tdoc) return null;
          const isActive = tid === activeDocId;
          const isDirty = dirtyDocIds?.has(tid);
          const { ext, cls } = getFormatAccent(tdoc.fileFormat);
          const Icon =
            tdoc.fileFormat === "md" || tdoc.fileFormat === "html"
              ? FileCode2
              : tdoc.fileFormat === "odt"
              ? FileSpreadsheet
              : FileText;

          return (
            <div
              key={tid}
              role="tab"
              aria-selected={isActive}
              className={`doc-tab-item ${isActive ? "active" : ""}`}
              onClick={() => {
                if (!isActive) onSelectTab(tid);
              }}
              onAuxClick={(e) => {
                if (e.button === 1 && openTabIds.length > 1) {
                  e.preventDefault();
                  onCloseTab(tid);
                }
              }}
              title={`${tdoc.title || "Untitled Document"} (${ext})${isDirty ? " · Unsaved changes" : ""}`}
            >
              <span className={`doc-tab-fmt ${cls}`}>
                <Icon size={11} />
                <span>{ext.replace(".", "")}</span>
              </span>

              {isActive ? (
                <input
                  className="doc-tab-title-input"
                  value={tdoc.title}
                  onChange={(e) => onRenameTab(tdoc.id, e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="Untitled Document"
                  aria-label="Active Document Title"
                />
              ) : (
                <span className="doc-tab-title-label">
                  {tdoc.title || "Untitled"}
                </span>
              )}

              {isDirty && <span className="doc-tab-dirty-dot" title="Modified" />}

              <div className="doc-tab-actions">
                <button
                  type="button"
                  className="doc-tab-act-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicateTab(tid);
                  }}
                  title="Duplicate Tab"
                  aria-label="Duplicate Tab"
                >
                  <Copy size={11} />
                </button>
                {openTabIds.length > 1 && (
                  <button
                    type="button"
                    className="doc-tab-act-btn close"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tid);
                    }}
                    title="Close Tab (Middle-Click)"
                    aria-label={`Close ${tdoc.title || "Tab"}`}
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          className="doc-tab-new-btn"
          onClick={onAddBlankTab}
          title="New Blank Document Tab (⌘N)"
          aria-label="New Blank Document Tab"
        >
          <Plus size={13} />
        </button>
      </div>

      <div className="doc-tabs-right">
        <button
          type="button"
          className="doc-tabs-scroll-btn"
          onClick={() => scrollTabs(180)}
          title="Scroll Tabs Right"
          aria-label="Scroll Tabs Right"
        >
          <ChevronRight size={13} />
        </button>
        {openTabIds.length > 1 && (
          <button
            type="button"
            className="doc-tabs-meta-btn"
            onClick={() => onCloseOtherTabs(activeDocId)}
            title="Close All Other Tabs"
          >
            Close Others ({openTabIds.length - 1})
          </button>
        )}
        <button
          type="button"
          className="doc-tabs-meta-btn"
          onClick={onOpenNewDocHub}
          title="Create New Document (DOCX, ODT, RTF, Templates, URL…)"
        >
          <FolderPlus size={12} /> New…
        </button>
      </div>
    </div>
  );
});
