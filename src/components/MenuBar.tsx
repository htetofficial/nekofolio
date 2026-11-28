import { useEffect, useRef, useState } from "react";
import {
  FilePlus2,
  FileText,
  StickyNote,
  FolderOpen,
  Save,
  Printer,
  BookUp,
  Settings,
  Undo2,
  Redo2,
  Scissors,
  Copy,
  ClipboardPaste,
  Search,
  CheckSquare,
  PanelLeft,
  Code2,
  Maximize2,
  Sparkles,
  ShieldCheck,
  BookMarked,
  Users,
  ScanText,
  HelpCircle,
  Keyboard,
  Heart,
  Shapes,
  ListTree,
  Table as TableIcon,
  SeparatorHorizontal,
  SpellCheck,
  Monitor,
  SlidersHorizontal,
  Repeat2,
} from "lucide-react";
import { getUiStrings, type UiLang } from "../services/localization";
import type { DisplayLayoutModePref } from "../services/displayAdaptive";

interface MenuBarProps {
  uiLanguage?: UiLang;
  cuteMode?: boolean;
  showCuteCats?: boolean;
  nekoSoundsOn?: boolean;
  showFloatingDock?: boolean;
  inlineGrammarOn?: boolean;
  displayLayoutMode?: DisplayLayoutModePref;
  onNewChapter: () => void;
  onOpenNewDocHub?: () => void;
  onNewNote: () => void;
  onOpenDocument: () => void;
  onSaveDocx: () => void;
  onSaveDocxAs: () => void;
  onOpenExport: () => void;
  onToggleSidebar: () => void;
  onToggleZen: () => void;
  onToggleMode: () => void;
  onToggleFloatingDock?: () => void;
  onToggleCuteMode?: () => void;
  onToggleCuteCats?: () => void;
  onToggleNekoSounds?: () => void;
  onToggleInlineGrammar?: () => void;
  onChangeDisplayMode?: (mode: DisplayLayoutModePref) => void;
  onOpenPanel: (tab: "ai" | "paraphrase" | "grammar" | "citations" | "collab" | "tools") => void;
  onOpenSettings: () => void;
  onOpenTutorial?: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
  onOpenShowcase?: () => void;
}

type MenuKey = "file" | "edit" | "insert" | "view" | "tools" | "help" | null;

export function MenuBar({
  uiLanguage = "bilingual",
  cuteMode = false,
  showCuteCats = true,
  nekoSoundsOn = true,
  showFloatingDock = true,
  inlineGrammarOn = true,
  displayLayoutMode = "auto",
  onNewChapter,
  onOpenNewDocHub,
  onNewNote,
  onOpenDocument,
  onSaveDocx,
  onSaveDocxAs,
  onOpenExport,
  onToggleSidebar,
  onToggleZen,
  onToggleMode,
  onToggleFloatingDock,
  onToggleCuteMode,
  onToggleCuteCats,
  onToggleNekoSounds,
  onToggleInlineGrammar,
  onChangeDisplayMode,
  onOpenPanel,
  onOpenSettings,
  onOpenTutorial,
  onOpenShortcuts,
  onOpenAbout,
  onOpenShowcase,
}: MenuBarProps) {
  const s = getUiStrings(uiLanguage);
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const run = (fn: () => void) => {
    fn();
    setOpenMenu(null);
  };

  const emitEdit = (action: string) => {
    window.dispatchEvent(new CustomEvent("inkwell:edit", { detail: action }));
    setOpenMenu(null);
  };

  const emitStudio = (eventName: string, detail?: unknown) => {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
    setOpenMenu(null);
  };

  const hoverSwitch = (key: Exclude<MenuKey, null>) => {
    if (openMenu !== null && openMenu !== key) setOpenMenu(key);
  };

  return (
    <div ref={barRef} className="menubar upgraded">
      {/* FILE */}
      <div className="menu-wrap">
        <button
          type="button"
          className={`menu-trigger ${openMenu === "file" ? "active" : ""}`}
          onClick={() => setOpenMenu((m) => (m === "file" ? null : "file"))}
          onMouseEnter={() => hoverSwitch("file")}
        >
          {s.menuFile}
        </button>
        {openMenu === "file" && (
          <div className="menu-dropdown upgraded">
            {onOpenNewDocHub && (
              <button type="button" onClick={() => run(onOpenNewDocHub)}>
                <span className="m-left"><FilePlus2 size={13} /> {s.newDocument} (All Formats…)</span>
                <kbd>⌘N</kbd>
              </button>
            )}
            <button type="button" onClick={() => run(onNewChapter)}>
              <span className="m-left"><FileText size={13} /> Blank Document (.docx)</span>
            </button>
            <button type="button" onClick={() => run(onNewNote)}>
              <span className="m-left"><StickyNote size={13} /> New Research Note</span>
            </button>
            <button type="button" onClick={() => run(onOpenDocument)}>
              <span className="m-left"><FolderOpen size={13} /> Open Local File…</span>
              <kbd>⌘O</kbd>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => run(onSaveDocx)}>
              <span className="m-left"><Save size={13} /> Save Document</span>
              <kbd>⌘S</kbd>
            </button>
            <button type="button" onClick={() => run(onSaveDocxAs)}>
              <span className="m-left"><Save size={13} /> Save As Studio…</span>
              <kbd>⇧⌘S</kbd>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => emitEdit("print")}>
              <span className="m-left"><Printer size={13} /> Print / Save as PDF…</span>
              <kbd>⌘P</kbd>
            </button>
            <button type="button" onClick={() => run(onOpenExport)}>
              <span className="m-left"><BookUp size={13} /> Publish / Export (DOCX, PDF, EPUB)…</span>
              <kbd>⌘E</kbd>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => run(onOpenSettings)}>
              <span className="m-left"><Settings size={13} /> Studio Settings…</span>
              <kbd>⌘,</kbd>
            </button>
          </div>
        )}
      </div>

      {/* EDIT */}
      <div className="menu-wrap">
        <button
          type="button"
          className={`menu-trigger ${openMenu === "edit" ? "active" : ""}`}
          onClick={() => setOpenMenu((m) => (m === "edit" ? null : "edit"))}
          onMouseEnter={() => hoverSwitch("edit")}
        >
          {s.menuEdit}
        </button>
        {openMenu === "edit" && (
          <div className="menu-dropdown upgraded">
            <button type="button" onClick={() => emitEdit("undo")}>
              <span className="m-left"><Undo2 size={13} /> Undo</span>
              <kbd>⌘Z</kbd>
            </button>
            <button type="button" onClick={() => emitEdit("redo")}>
              <span className="m-left"><Redo2 size={13} /> Redo</span>
              <kbd>⇧⌘Z</kbd>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => emitEdit("cut")}>
              <span className="m-left"><Scissors size={13} /> Cut</span>
              <kbd>⌘X</kbd>
            </button>
            <button type="button" onClick={() => emitEdit("copy")}>
              <span className="m-left"><Copy size={13} /> Copy</span>
              <kbd>⌘C</kbd>
            </button>
            <button type="button" onClick={() => emitEdit("paste")}>
              <span className="m-left"><ClipboardPaste size={13} /> Paste</span>
              <kbd>⌘V</kbd>
            </button>
            <button type="button" onClick={() => emitEdit("pastePlain")}>
              <span className="m-left"><ClipboardPaste size={13} /> Paste as Plain Text</span>
              <kbd>⇧⌘V</kbd>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => emitEdit("find")}>
              <span className="m-left"><Search size={13} /> Find &amp; Replace</span>
              <kbd>⌘F</kbd>
            </button>
            <button type="button" onClick={() => emitEdit("selectAll")}>
              <span className="m-left"><CheckSquare size={13} /> Select All</span>
              <kbd>⌘A</kbd>
            </button>
          </div>
        )}
      </div>

      {/* INSERT */}
      <div className="menu-wrap">
        <button
          type="button"
          className={`menu-trigger ${openMenu === "insert" ? "active" : ""}`}
          onClick={() => setOpenMenu((m) => (m === "insert" ? null : "insert"))}
          onMouseEnter={() => hoverSwitch("insert")}
        >
          {uiLanguage === "my" ? "ထည့်သွင်း" : "Insert"}
        </button>
        {openMenu === "insert" && (
          <div className="menu-dropdown upgraded">
            <button type="button" onClick={() => emitStudio("inkwell:open-toc")}>
              <span className="m-left"><ListTree size={13} /> Table of Contents Studio…</span>
            </button>
            <button type="button" onClick={() => emitStudio("inkwell:open-rich-object", "sticker")}>
              <span className="m-left"><Heart size={13} /> Cute Stickers &amp; Dividers 🎀</span>
            </button>
            <button type="button" onClick={() => emitStudio("inkwell:open-rich-object", "shape")}>
              <span className="m-left"><Shapes size={13} /> Shapes, Charts &amp; SmartArt…</span>
            </button>
            <button type="button" onClick={() => emitStudio("inkwell:open-symbol-studio", "unicode")}>
              <span className="m-left"><Sparkles size={13} /> Symbols, Open-Symbols &amp; Iconify…</span>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => emitStudio("inkwell:inspector", { type: "openHeaderFooterStudio" })}>
              <span className="m-left"><FileText size={13} /> Header &amp; Footer Studio…</span>
              <kbd>⌥⌘H</kbd>
            </button>
            <button type="button" onClick={() => emitStudio("inkwell:inspector", { type: "openFootnoteStudio" })}>
              <span className="m-left"><StickyNote size={13} /> Footnotes &amp; Endnotes Studio…</span>
              <kbd>⌥⌘F</kbd>
            </button>
            <div className="menu-divider" />
            <button type="button" onClick={() => emitStudio("inkwell:inspector", { type: "tableCmd", cmd: "insert" })}>
              <span className="m-left"><TableIcon size={13} /> Styled Table (3×3)</span>
            </button>
            <button type="button" onClick={() => emitStudio("inkwell:insert-page-break")}>
              <span className="m-left"><SeparatorHorizontal size={13} /> Page Break</span>
              <kbd>⌘⏎</kbd>
            </button>
          </div>
        )}
      </div>

      {/* VIEW */}
      <div className="menu-wrap">
        <button
          type="button"
          className={`menu-trigger ${openMenu === "view" ? "active" : ""}`}
          onClick={() => setOpenMenu((m) => (m === "view" ? null : "view"))}
          onMouseEnter={() => hoverSwitch("view")}
        >
          {s.menuView}
        </button>
        {openMenu === "view" && (
          <div className="menu-dropdown upgraded">
            <button type="button" onClick={() => run(onToggleSidebar)}>
              <span className="m-left"><PanelLeft size={13} /> Toggle Navigation Sidebar</span>
            </button>
            <button type="button" onClick={() => run(onToggleMode)}>
              <span className="m-left"><Code2 size={13} /> Switch Rich Word / Markdown</span>
            </button>
            <button type="button" onClick={() => run(onToggleZen)}>
              <span className="m-left"><Maximize2 size={13} /> Toggle Zen Focus Mode</span>
            </button>
            {onToggleFloatingDock && (
              <button type="button" onClick={() => run(onToggleFloatingDock)}>
                <span className="m-left"><SlidersHorizontal size={13} /> {showFloatingDock ? "✓ " : ""}Floating Studio Bar</span>
              </button>
            )}
            {onToggleCuteMode && (
              <button type="button" onClick={() => run(onToggleCuteMode)}>
                <span className="m-left"><Heart size={13} /> {cuteMode ? "✓ " : ""}Cute Aesthetic Mode 🎀</span>
              </button>
            )}
            {onToggleCuteCats && (
              <button type="button" onClick={() => run(onToggleCuteCats)}>
                <span className="m-left"><Sparkles size={13} /> {showCuteCats ? "✓ " : ""}Animated Live Cute Cats 🐱</span>
              </button>
            )}
            {onToggleNekoSounds && (
              <button type="button" onClick={() => run(onToggleNekoSounds)}>
                <span className="m-left"><Sparkles size={13} /> {nekoSoundsOn ? "✓ " : ""}Neko Sound Effects 🐱🔊</span>
              </button>
            )}
            {onChangeDisplayMode && (
              <>
                <div className="menu-divider" />
                <div className="menu-section-head"><Monitor size={11} /> Display Screen Layout</div>
                {(
                  [
                    ["auto", "Auto-Adapt to Screen"],
                    ["tablet", "iPad / Tablet Touch UI 📱"],
                    ["compact", "Compact / Split Screen"],
                    ["laptop", "Laptop (13\"–14\")"],
                    ["desktop", "Desktop Studio"],
                    ["ultrawide", "Ultrawide Display"],
                  ] as [DisplayLayoutModePref, string][]
                ).map(([mId, lbl]) => (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => run(() => onChangeDisplayMode(mId))}
                  >
                    <span className="m-left">
                      {displayLayoutMode === mId ? "✓ " : "  "}
                      {lbl}
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* TOOLS */}
      <div className="menu-wrap">
        <button
          type="button"
          className={`menu-trigger ${openMenu === "tools" ? "active" : ""}`}
          onClick={() => setOpenMenu((m) => (m === "tools" ? null : "tools"))}
          onMouseEnter={() => hoverSwitch("tools")}
        >
          {s.menuTools}
        </button>
        {openMenu === "tools" && (
          <div className="menu-dropdown upgraded">
            {onToggleInlineGrammar && (
              <button type="button" onClick={() => run(onToggleInlineGrammar)}>
                <span className="m-left"><SpellCheck size={13} /> {inlineGrammarOn ? "✓ " : ""}Inline English Spell &amp; Grammar</span>
              </button>
            )}
            <button type="button" onClick={() => run(() => onOpenPanel("grammar"))}>
              <span className="m-left"><ShieldCheck size={13} /> Grammar, Myanmar &amp; EN Spell</span>
            </button>
            <button type="button" onClick={() => run(() => onOpenPanel("paraphrase"))}>
              <span className="m-left"><Repeat2 size={13} /> Offline English Paraphraser</span>
            </button>
            <button type="button" onClick={() => run(() => onOpenPanel("ai"))}>
              <span className="m-left"><Sparkles size={13} /> AI Editorial Workspace</span>
            </button>
            <button type="button" onClick={() => run(() => onOpenPanel("citations"))}>
              <span className="m-left"><BookMarked size={13} /> Citations &amp; Bibliography</span>
            </button>
            <button type="button" onClick={() => run(() => onOpenPanel("collab"))}>
              <span className="m-left"><Users size={13} /> Yjs Collaboration Sync</span>
            </button>
            <button type="button" onClick={() => run(() => onOpenPanel("tools"))}>
              <span className="m-left"><ScanText size={13} /> Tesseract OCR &amp; PDF Viewer</span>
            </button>
          </div>
        )}
      </div>

      {/* HELP */}
      <div className="menu-wrap">
        <button
          type="button"
          className={`menu-trigger ${openMenu === "help" ? "active" : ""}`}
          onClick={() => setOpenMenu((m) => (m === "help" ? null : "help"))}
          onMouseEnter={() => hoverSwitch("help")}
        >
          {s.menuHelp}
        </button>
        {openMenu === "help" && (
          <div className="menu-dropdown upgraded">
            {onOpenTutorial && (
              <button type="button" onClick={() => run(onOpenTutorial)}>
                <span className="m-left"><HelpCircle size={13} /> {s.welcomeTutorial}</span>
              </button>
            )}
            <button type="button" onClick={() => run(onOpenSettings)}>
              <span className="m-left"><Settings size={13} /> Studio Preferences &amp; Themes</span>
            </button>
            <button type="button" onClick={() => run(onOpenShortcuts)}>
              <span className="m-left"><Keyboard size={13} /> Keyboard &amp; Trackpad Shortcuts</span>
              <kbd>⌘/</kbd>
            </button>
            {onOpenShowcase && (
              <button type="button" onClick={() => run(onOpenShowcase)}>
                <span className="m-left"><Sparkles size={13} /> 🌸 Full App Guide &amp; Comparisons</span>
              </button>
            )}
            <button type="button" onClick={() => run(onOpenAbout)}>
              <span className="m-left"><Heart size={13} /> About Inkwell Studio (Htet · 🏳️‍🌈)</span>
            </button>
            <div className="menu-info">
              Inkwell Studio v0.1.0 · Myanmar 🎀
              <br />
              Developer: Htet (She/Her)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
