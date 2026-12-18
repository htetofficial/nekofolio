import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  Minimize2,
  Scan,
  Compass,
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
  Menu as MenuIcon,
  X,
  Globe,
  Smartphone,
  Tablet,
  Laptop,
  Download,
  Mic,
  Calculator,
} from "lucide-react";
import { getUiStrings, type UiLang } from "../services/localization";
import {
  formatShortcutLabel,
  type DisplayLayoutModePref,
  type DisplayScreenProfile,
} from "../services/displayAdaptive";
import { isTauriRuntime } from "../services/bridge";

interface MenuBarProps {
  uiLanguage?: UiLang;
  cleanUi?: boolean;
  cuteMode?: boolean;
  showCuteCats?: boolean;
  nekoSoundsOn?: boolean;
  showFloatingDock?: boolean;
  showTextBoundaries?: boolean;
  inlineGrammarOn?: boolean;
  displayLayoutMode?: DisplayLayoutModePref;
  screenProfile?: DisplayScreenProfile;
  isFullDisplay?: boolean;
  onNewChapter: () => void;
  onOpenNewDocHub?: () => void;
  onNewNote: () => void;
  onOpenDocument: () => void;
  onSaveDocx: () => void;
  onSaveDocxAs: () => void;
  onOpenExport: () => void;
  onToggleSidebar: () => void;
  onToggleZen: () => void;
  onToggleFullDisplay?: () => void;
  onToggleMode: () => void;
  onToggleFloatingDock?: () => void;
  onToggleTextBoundaries?: () => void;
  onToggleCleanUi?: () => void;
  onToggleCuteMode?: () => void;
  onToggleCuteCats?: () => void;
  onToggleNekoSounds?: () => void;
  onToggleInlineGrammar?: () => void;
  onChangeDisplayMode?: (mode: DisplayLayoutModePref) => void;
  onOpenPanel: (tab: "format" | "ai" | "paraphrase" | "grammar" | "dictionary" | "citations" | "collab" | "tools" | "research") => void;
  onOpenDoubleDocx?: () => void;
  onOpenNekoFrame?: () => void;
  onOpenNekoGrid?: () => void;
  onToggleKeyboardDock?: () => void;
  onOpenMyanmarMigration?: () => void;
  onOpenSettings: () => void;
  onOpenTutorial?: () => void;
  onOpenDeviceGuide?: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
  onOpenShowcase?: () => void;
}

type ActiveMenuKey = "file" | "edit" | "insert" | "view" | "tools" | "help";
type MenuKey = ActiveMenuKey | null;

const MENU_ORDER: ActiveMenuKey[] = ["file", "edit", "insert", "view", "tools", "help"];

export function MenuBar({
  uiLanguage = "bilingual",
  cleanUi = false,
  cuteMode = false,
  showCuteCats = true,
  nekoSoundsOn = true,
  showFloatingDock = true,
  showTextBoundaries = false,
  inlineGrammarOn = true,
  displayLayoutMode = "auto",
  screenProfile,
  isFullDisplay = false,
  onNewChapter,
  onOpenNewDocHub,
  onNewNote,
  onOpenDocument,
  onSaveDocx,
  onSaveDocxAs,
  onOpenExport,
  onToggleSidebar,
  onToggleZen,
  onToggleFullDisplay,
  onToggleMode,
  onToggleFloatingDock,
  onToggleTextBoundaries,
  onToggleCleanUi,
  onToggleCuteMode,
  onToggleCuteCats,
  onToggleNekoSounds,
  onToggleInlineGrammar,
  onChangeDisplayMode,
  onOpenPanel,
  onOpenDoubleDocx,
  onOpenNekoFrame,
  onOpenNekoGrid,
  onToggleKeyboardDock,
  onOpenMyanmarMigration,
  onOpenSettings,
  onOpenTutorial,
  onOpenDeviceGuide,
  onOpenShortcuts,
  onOpenAbout,
  onOpenShowcase,
}: MenuBarProps) {
  const s = getUiStrings(uiLanguage);
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [rovingIdx, setRovingIdx] = useState<number>(0);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const barRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<ActiveMenuKey, HTMLButtonElement | null>>({
    file: null,
    edit: null,
    insert: null,
    view: null,
    tools: null,
    help: null,
  });
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const windowBlurredRef = useRef(false);

  const isPhoneMode = screenProfile === "phone" || (!screenProfile && viewportWidth < 680);
  const isTabletMode =
    !isPhoneMode &&
    (screenProfile === "tablet" || (!screenProfile && viewportWidth < 1040));
  const showKbd = !isPhoneMode;
  const kbd = (mac: string) => (showKbd ? <kbd>{formatShortcutLabel(mac)}</kbd> : null);

  const menuLabels: Record<ActiveMenuKey, string> = {
    file: s.menuFile,
    edit: s.menuEdit,
    insert: uiLanguage === "my" ? "ထည့်သွင်း" : "Insert",
    view: s.menuView,
    tools: s.menuTools,
    help: s.menuHelp,
  };

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    const onWinBlur = () => {
      windowBlurredRef.current = true;
      setOpenMenu(null);
    };
    const onWinFocus = () => {
      window.setTimeout(() => {
        windowBlurredRef.current = false;
      }, 60);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("blur", onWinBlur);
    window.addEventListener("focus", onWinFocus);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", onWinBlur);
      window.removeEventListener("focus", onWinFocus);
    };
  }, []);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (
        barRef.current &&
        !barRef.current.contains(e.target as Node) &&
        (!dropdownRef.current || !dropdownRef.current.contains(e.target as Node))
      ) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openMenu) {
        const keyToFocus = openMenu;
        setOpenMenu(null);
        if (!isPhoneMode) {
          triggerRefs.current[keyToFocus]?.focus({ preventScroll: true });
        }
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [openMenu, isPhoneMode]);

  // Viewport-clamped fixed positioning for Desktop / Laptop / Tablet dropdowns
  // so File/Edit/Insert/View/Tools/Help menus NEVER clip off 1366x768 Windows laptops or iPad edges
  useLayoutEffect(() => {
    if (!openMenu || isPhoneMode) {
      setDropdownStyle({});
      return;
    }
    const trigger = triggerRefs.current[openMenu];
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const menuWidth = isTabletMode ? Math.min(340, vw - 24) : Math.min(286, vw - 20);
    const clampedLeft = Math.max(10, Math.min(rect.left, vw - menuWidth - 10));
    const top = Math.max(44, Math.min(rect.bottom + 6, vh - 160));
    const maxHeight = Math.max(200, vh - top - 16);
    setDropdownStyle({
      position: "fixed",
      left: `${clampedLeft}px`,
      top: `${top}px`,
      width: isTabletMode ? `${menuWidth}px` : undefined,
      minWidth: isTabletMode ? `${menuWidth}px` : "248px",
      maxWidth: `calc(100vw - 20px)`,
      maxHeight: `${maxHeight}px`,
      overflowY: "auto",
      zIndex: 1510,
    });
  }, [openMenu, isPhoneMode, isTabletMode, viewportWidth]);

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

  const moveTrigger = (fromIdx: number, delta: number, keepOpen: boolean) => {
    const nextIdx = (fromIdx + delta + MENU_ORDER.length) % MENU_ORDER.length;
    const nextKey = MENU_ORDER[nextIdx];
    setRovingIdx(nextIdx);
    if (keepOpen) setOpenMenu(nextKey);
    triggerRefs.current[nextKey]?.focus({ preventScroll: true });
  };

  const focusFirstMenuItem = () => {
    window.requestAnimationFrame(() => {
      const first = dropdownRef.current?.querySelector<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)'
      );
      first?.focus({ preventScroll: true });
    });
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent, idx: number, key: ActiveMenuKey) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveTrigger(idx, 1, openMenu !== null);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveTrigger(idx, -1, openMenu !== null);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpenMenu(key);
      focusFirstMenuItem();
    } else if (e.key === "Home") {
      e.preventDefault();
      setRovingIdx(0);
      triggerRefs.current[MENU_ORDER[0]]?.focus({ preventScroll: true });
    } else if (e.key === "End") {
      e.preventDefault();
      const last = MENU_ORDER.length - 1;
      setRovingIdx(last);
      triggerRefs.current[MENU_ORDER[last]]?.focus({ preventScroll: true });
    } else if (e.key === "Tab") {
      setOpenMenu(null);
    }
  };

  const handleDropdownKeyDown = (e: React.KeyboardEvent) => {
    if (!openMenu) return;
    const idx = MENU_ORDER.indexOf(openMenu);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveTrigger(idx, 1, true);
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveTrigger(idx, -1, true);
      return;
    }
    if (e.key === "Tab") {
      setOpenMenu(null);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      const items = Array.from(
        dropdownRef.current?.querySelectorAll<HTMLButtonElement>(
          'button[role="menuitem"]:not(:disabled)'
        ) ?? []
      );
      if (items.length === 0) return;
      const cur = items.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        e.key === "Home"
          ? 0
          : e.key === "End"
          ? items.length - 1
          : (cur + (e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
      e.preventDefault();
      items[next]?.focus({ preventScroll: true });
    }
  };

  const handlePointerEnterTrigger = (e: React.PointerEvent, idx: number, key: ActiveMenuKey) => {
    // Only hover-switch for mouse pointers when a menu is already open (never on touch screens)
    if (e.pointerType !== "mouse" || windowBlurredRef.current) return;
    if (openMenu !== null && openMenu !== key) {
      setRovingIdx(idx);
      setOpenMenu(key);
    }
  };

  const renderMenuItems = (key: ActiveMenuKey) => {
    switch (key) {
      case "file":
        return (
          <>
            {onOpenNewDocHub && (
              <button type="button" role="menuitem" onClick={() => run(onOpenNewDocHub)}>
                <span className="m-left"><FilePlus2 size={14} /> {s.newDocument} (All Formats…)</span>
                {kbd("⌘N")}
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => run(onNewChapter)}>
              <span className="m-left"><FileText size={14} /> Blank Document (.docx)</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(onNewNote)}>
              <span className="m-left"><StickyNote size={14} /> New Research Note</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(onOpenDocument)}>
              <span className="m-left"><FolderOpen size={14} /> Open Local File…</span>
              {kbd("⌘O")}
            </button>
            <div className="menu-divider" role="separator" />
            <button type="button" role="menuitem" onClick={() => run(onSaveDocx)}>
              <span className="m-left"><Save size={14} /> Save Document</span>
              {kbd("⌘S")}
            </button>
            <button type="button" role="menuitem" onClick={() => run(onSaveDocxAs)}>
              <span className="m-left"><Save size={14} /> Save As Studio…</span>
              {kbd("⇧⌘S")}
            </button>
            <div className="menu-divider" role="separator" />
            <button type="button" role="menuitem" onClick={() => emitEdit("print")}>
              <span className="m-left"><Printer size={14} /> Print / Save as PDF…</span>
              {kbd("⌘P")}
            </button>
            <button type="button" role="menuitem" onClick={() => run(onOpenExport)}>
              <span className="m-left"><BookUp size={14} /> Publish / Export (DOCX, PDF, EPUB)…</span>
              {kbd("⌘E")}
            </button>
            <div className="menu-divider" role="separator" />
            <button type="button" role="menuitem" onClick={() => run(onOpenSettings)}>
              <span className="m-left"><Settings size={14} /> Studio Settings…</span>
              {kbd("⌘,")}
            </button>
          </>
        );

      case "edit":
        return (
          <>
            <button type="button" role="menuitem" onClick={() => emitEdit("undo")}>
              <span className="m-left"><Undo2 size={14} /> Undo</span>
              {kbd("⌘Z")}
            </button>
            <button type="button" role="menuitem" onClick={() => emitEdit("redo")}>
              <span className="m-left"><Redo2 size={14} /> Redo</span>
              {kbd("⇧⌘Z")}
            </button>
            <div className="menu-divider" role="separator" />
            <button type="button" role="menuitem" onClick={() => emitEdit("cut")}>
              <span className="m-left"><Scissors size={14} /> Cut</span>
              {kbd("⌘X")}
            </button>
            <button type="button" role="menuitem" onClick={() => emitEdit("copy")}>
              <span className="m-left"><Copy size={14} /> Copy</span>
              {kbd("⌘C")}
            </button>
            <button type="button" role="menuitem" onClick={() => emitEdit("paste")}>
              <span className="m-left"><ClipboardPaste size={14} /> Paste</span>
              {kbd("⌘V")}
            </button>
            <button type="button" role="menuitem" onClick={() => emitEdit("pastePlain")}>
              <span className="m-left"><ClipboardPaste size={14} /> Paste as Plain Text</span>
              {kbd("⇧⌘V")}
            </button>
            <div className="menu-divider" role="separator" />
            <button type="button" role="menuitem" onClick={() => emitEdit("find")}>
              <span className="m-left"><Search size={14} /> Find &amp; Replace</span>
              {kbd("⌘F")}
            </button>
            <button type="button" role="menuitem" onClick={() => emitEdit("selectAll")}>
              <span className="m-left"><CheckSquare size={14} /> Select All</span>
              {kbd("⌘A")}
            </button>
          </>
        );

      case "insert":
        return (
          <>
            <button type="button" role="menuitem" onClick={() => emitStudio("inkwell:open-toc")}>
              <span className="m-left"><ListTree size={14} /> Table of Contents Studio…</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => emitStudio("inkwell:open-rich-object", "sticker")}
            >
              <span className="m-left"><Heart size={14} /> Cute Stickers &amp; Dividers 🎀</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => emitStudio("inkwell:open-rich-object", "shape")}
            >
              <span className="m-left"><Shapes size={14} /> Shapes, Charts &amp; SmartArt…</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => emitStudio("inkwell:open-symbol-studio", "unicode")}
            >
              <span className="m-left"><Sparkles size={14} /> Symbols, Open-Symbols &amp; Iconify…</span>
            </button>
            <div className="menu-divider" role="separator" />
            <button
              type="button"
              role="menuitem"
              onClick={() => emitStudio("inkwell:inspector", { type: "openHeaderFooterStudio" })}
            >
              <span className="m-left"><FileText size={14} /> Header &amp; Footer Studio…</span>
              {kbd("⌥⌘H")}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => emitStudio("inkwell:inspector", { type: "openFootnoteStudio" })}
            >
              <span className="m-left"><StickyNote size={14} /> Footnotes &amp; Endnotes Studio…</span>
              {kbd("⌥⌘F")}
            </button>
            <div className="menu-divider" role="separator" />
            <button
              type="button"
              role="menuitem"
              onClick={() => emitStudio("inkwell:inspector", { type: "tableCmd", cmd: "insert" })}
            >
              <span className="m-left"><TableIcon size={14} /> Styled Table (3×3)</span>
            </button>
            <button type="button" role="menuitem" onClick={() => emitStudio("inkwell:insert-page-break")}>
              <span className="m-left"><SeparatorHorizontal size={14} /> Page Break</span>
              {kbd("⌘⏎")}
            </button>
            <div className="menu-divider" role="separator" />
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("research"))}>
              <span className="m-left"><Globe size={14} /> Research Browser (Images &amp; Info Only)</span>
            </button>
          </>
        );

      case "view":
        return (
          <>
            <button type="button" role="menuitem" onClick={() => run(onToggleSidebar)}>
              <span className="m-left"><PanelLeft size={14} /> Toggle Navigation Sidebar</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(onToggleMode)}>
              <span className="m-left"><Code2 size={14} /> Switch Rich Word / Markdown</span>
            </button>
            {onOpenDoubleDocx && (
              <button type="button" role="menuitem" onClick={() => run(onOpenDoubleDocx)}>
                <span className="m-left"><PanelLeft size={14} /> Double DOCX Side-by-Side Studio (2× DOCX)</span>
              </button>
            )}
            {onOpenNekoFrame && (
              <button type="button" role="menuitem" onClick={() => run(onOpenNekoFrame)}>
                <span className="m-left"><Sparkles size={14} /> NekoFrame Presentation Studio (.pptx)</span>
              </button>
            )}
            {onOpenNekoGrid && (
              <button type="button" role="menuitem" onClick={() => run(onOpenNekoGrid)}>
                <span className="m-left"><TableIcon size={14} /> NekoGrid Spreadsheet (.xlsx)</span>
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => run(onToggleZen)}>
              <span className="m-left"><Maximize2 size={14} /> Toggle Zen Focus Mode</span>
            </button>
            {onToggleFullDisplay && (
              <button type="button" role="menuitem" onClick={() => run(onToggleFullDisplay)}>
                <span className="m-left">
                  {isFullDisplay ? <Minimize2 size={14} /> : <Scan size={14} />}{" "}
                  {uiLanguage === "my" || uiLanguage === "bilingual"
                    ? isFullDisplay
                      ? "Exit Full Display · မျက်နှာပြင်အပြည့်မှ ထွက်မည်"
                      : "Full Display · မျက်နှာပြင်အပြည့်"
                    : isFullDisplay
                    ? "Exit Full Display"
                    : "Full Display"}
                </span>
                {kbd("⇧⌘F")}
              </button>
            )}
            {onToggleTextBoundaries && (
              <button type="button" role="menuitem" onClick={() => run(onToggleTextBoundaries)}>
                <span className="m-left">
                  <CheckSquare size={14} /> {showTextBoundaries ? "✓ " : ""}
                  {uiLanguage === "my" || uiLanguage === "bilingual"
                    ? "Show Margin Guides (ဘေးမျဉ်းပြမည်)"
                    : "Show Margin Guides"}
                </span>
              </button>
            )}
            {onToggleCleanUi && (
              <button type="button" role="menuitem" onClick={() => run(onToggleCleanUi)}>
                <span className="m-left">
                  <Sparkles size={14} /> {cleanUi ? "✓ " : ""}Clean Minimal UI (StartScreen &amp; Editor)
                </span>
              </button>
            )}
            {onToggleFloatingDock && (
              <button type="button" role="menuitem" onClick={() => run(onToggleFloatingDock)}>
                <span className="m-left">
                  <SlidersHorizontal size={14} /> {showFloatingDock ? "✓ " : ""}Floating Studio Bar
                </span>
              </button>
            )}
            {onToggleCuteMode && (
              <button type="button" role="menuitem" onClick={() => run(onToggleCuteMode)}>
                <span className="m-left">
                  <Heart size={14} /> {cuteMode ? "✓ " : ""}Cute Aesthetic Mode 🎀
                </span>
              </button>
            )}
            {onToggleCuteCats && (
              <button type="button" role="menuitem" onClick={() => run(onToggleCuteCats)}>
                <span className="m-left">
                  <Sparkles size={14} /> {showCuteCats ? "✓ " : ""}Animated Live Cute Cats 🐱
                </span>
              </button>
            )}
            {onToggleNekoSounds && (
              <button type="button" role="menuitem" onClick={() => run(onToggleNekoSounds)}>
                <span className="m-left">
                  <Sparkles size={14} /> {nekoSoundsOn ? "✓ " : ""}Neko Sound Effects 🐱🔊
                </span>
              </button>
            )}
            {onChangeDisplayMode && (
              <>
                <div className="menu-divider" role="separator" />
                <div className="menu-section-head">
                  <Monitor size={12} /> Display Device Layout
                </div>
                {(
                  [
                    ["auto", "Auto-Adapt to Device", Monitor],
                    ["phone", "Phone Compact UI (Bottom Sheet)", Smartphone],
                    ["tablet", "iPad / Tablet Touch UI (44px)", Tablet],
                    ["compact", "Compact / Split Screen", Tablet],
                    ["laptop", "Laptop / Windows 13\"–14\"", Laptop],
                    ["desktop", "Desktop Studio (Win / Mac)", Monitor],
                    ["ultrawide", "Ultrawide Display", Monitor],
                  ] as [DisplayLayoutModePref, string, typeof Monitor][]
                ).map(([mId, lbl, IconComp]) => (
                  <button
                    key={mId}
                    type="button"
                    role="menuitem"
                    onClick={() => run(() => onChangeDisplayMode(mId))}
                  >
                    <span className="m-left">
                      <IconComp size={13} />
                      {displayLayoutMode === mId ? "✓ " : ""}
                      {lbl}
                    </span>
                  </button>
                ))}
              </>
            )}
          </>
        );

      case "tools":
        return (
          <>
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("format"))}>
              <span className="m-left"><SlidersHorizontal size={14} /> Format &amp; Styles Inspector</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("dictionary"))}>
              <span className="m-left"><BookMarked size={14} /> Offline Dictionary (111k EN↔MY)</span>
            </button>
            {onToggleInlineGrammar && (
              <button type="button" role="menuitem" onClick={() => run(onToggleInlineGrammar)}>
                <span className="m-left">
                  <SpellCheck size={14} /> {inlineGrammarOn ? "✓ " : ""}Inline English Spell &amp; Grammar
                </span>
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("grammar"))}>
              <span className="m-left"><ShieldCheck size={14} /> Grammar, Myanmar &amp; EN Spell</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => run(() => onOpenPanel("paraphrase"))}
            >
              <span className="m-left"><Repeat2 size={14} /> Offline English Paraphraser</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:toggle-dictate"));
              }}
            >
              <span className="m-left"><Mic size={14} /> 🎙️ Dictate (Speech-to-Text)</span>
              {kbd("⌥⌘D")}
            </button>
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("ai"))}>
              <span className="m-left"><Sparkles size={14} /> AI Editorial Workspace</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => run(() => onOpenPanel("citations"))}
            >
              <span className="m-left"><BookMarked size={14} /> Citations &amp; Bibliography</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("collab"))}>
              <span className="m-left"><Users size={14} /> Yjs Collaboration Sync</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("tools"))}>
              <span className="m-left"><ScanText size={14} /> Tesseract OCR &amp; PDF Viewer</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(() => onOpenPanel("research"))}>
              <span className="m-left"><Globe size={14} /> Built-in Research Browser (Images &amp; Info Only)</span>
            </button>
            {onToggleKeyboardDock && (
              <button type="button" role="menuitem" onClick={() => run(onToggleKeyboardDock)}>
                <span className="m-left"><Keyboard size={14} /> Built-in Keyboard (English · Myanmar3 · Shan · Karen · Mon)</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:open-ecosystem-app", { detail: { app: "nekopress" } }));
              }}
            >
              <span className="m-left"><FileText size={14} /> 📖 Open NekoPress (Book Print Studio · Paged.js)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:open-ecosystem-app", { detail: { app: "nekoreader" } }));
              }}
            >
              <span className="m-left"><BookMarked size={14} /> 📚 Open NekoReader (E-Book Library · Foliate-js)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:open-ecosystem-app", { detail: { app: "nekonote" } }));
              }}
            >
              <span className="m-left"><Sparkles size={14} /> 📝 Open NekoNote (Notes &amp; Checklists)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:toggle-calculator"));
              }}
            >
              <span className="m-left">
                <Calculator size={14} />{" "}
                {uiLanguage === "my" || uiLanguage === "bilingual"
                  ? "Built-in Calculator · ဂဏန်းပေါင်းစက်"
                  : "Built-in Calculator"}
              </span>
            </button>
            {onOpenMyanmarMigration && (
              <button type="button" role="menuitem" onClick={() => run(onOpenMyanmarMigration)}>
                <span className="m-left"><Sparkles size={14} /> Zawgyi → Unicode Migration (Preview &amp; Undo)</span>
              </button>
            )}
            <div className="menu-divider" role="separator" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:open-perf-benchmark"));
              }}
            >
              <span className="m-left"><Sparkles size={14} /> ⚡ 500-Page Performance Benchmarks</span>
            </button>
          </>
        );

      case "help":
        return (
          <>
            {onOpenDeviceGuide && (
              <button type="button" role="menuitem" onClick={() => run(onOpenDeviceGuide)}>
                <span className="m-left">
                  <Compass size={14} />{" "}
                  {uiLanguage === "my" || uiLanguage === "bilingual"
                    ? "User Guide for This Device · သင့်စက်အတွက် လမ်းညွှန်"
                    : "User Guide for This Device"}
                </span>
              </button>
            )}
            {onOpenTutorial && (
              <button type="button" role="menuitem" onClick={() => run(onOpenTutorial)}>
                <span className="m-left"><HelpCircle size={14} /> {s.welcomeTutorial}</span>
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => run(onOpenSettings)}>
              <span className="m-left"><Settings size={14} /> Studio Preferences &amp; Themes</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(onOpenShortcuts)}>
              <span className="m-left"><Keyboard size={14} /> Keyboard &amp; Trackpad Shortcuts</span>
              {kbd("⌘/")}
            </button>
            {onOpenShowcase && (
              <button type="button" role="menuitem" onClick={() => run(onOpenShowcase)}>
                <span className="m-left"><Sparkles size={14} /> 🌸 Full App Guide, Web App &amp; Comparisons</span>
              </button>
            )}
            {!isTauriRuntime() && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  window.dispatchEvent(new CustomEvent("inkwell:open-web-portal"));
                }}
              >
                <span className="m-left"><Globe size={14} /> 🌐 Official Website &amp; Offline Cache</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:open-dmg-update"));
              }}
            >
              <span className="m-left"><Download size={14} /> 🔄 Check for New .dmg Update…</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                window.dispatchEvent(new CustomEvent("inkwell:open-support-donate"));
              }}
            >
              <span className="m-left"><Heart size={14} /> 💝 Support &amp; Donate (Ask via Email)…</span>
            </button>
            <button type="button" role="menuitem" onClick={() => run(onOpenAbout)}>
              <span className="m-left"><Heart size={14} /> About NekoFolio (Htet · 🏳️‍🌈)</span>
            </button>
            <div className="menu-info">
              NekoFolio v0.3.1 · Neko Ecosystem 🎀
              <br />
              Early Alpha · Work in Progress · Htet (She/Her)
            </div>
          </>
        );
    }
  };

  // PHONE MODE: Single clean Menu trigger in topbar + Full-Width Thumb-Friendly Bottom Sheet
  if (isPhoneMode) {
    return (
      <div ref={barRef} className="menubar upgraded menubar-phone-mode">
        <button
          type="button"
          className={`menu-trigger phone-menu-trigger ${openMenu ? "active" : ""}`}
          aria-haspopup="menu"
          aria-expanded={openMenu !== null}
          onClick={() => setOpenMenu((m) => (m ? null : "file"))}
        >
          <MenuIcon size={15} />
          <span>{openMenu ? menuLabels[openMenu] : uiLanguage === "my" ? "မီနူး" : "Menu"}</span>
        </button>

        {openMenu &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="menubar-sheet-backdrop"
              onClick={() => setOpenMenu(null)}
              role="presentation"
            >
              <div
                ref={dropdownRef}
                className="menubar-sheet"
                role="menu"
                aria-label="Document Commands"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handleDropdownKeyDown}
              >
              <div className="menubar-sheet-handle" aria-hidden="true" />
              <div className="menubar-sheet-quickrow" aria-label="Quick Studio Actions">
                <button type="button" onClick={() => run(onSaveDocx)}>
                  💾 Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    window.dispatchEvent(new CustomEvent("inkwell:toggle-dictate"));
                  }}
                >
                  🎙️ Dictate
                </button>
                <button type="button" onClick={() => run(onToggleZen)}>
                  🧘 Zen
                </button>
                {onToggleFullDisplay && (
                  <button type="button" onClick={() => run(onToggleFullDisplay)}>
                    {isFullDisplay ? "↙ Exit Full" : "⛶ Full Display"}
                  </button>
                )}
                {onOpenDeviceGuide && (
                  <button type="button" onClick={() => run(onOpenDeviceGuide)}>
                    🧭 This Device
                  </button>
                )}
                {onToggleCleanUi && (
                  <button type="button" onClick={() => run(onToggleCleanUi)}>
                    ✨ {cleanUi ? "Clean ✓" : "Clean UI"}
                  </button>
                )}
                <button type="button" onClick={() => run(() => onOpenPanel("format"))}>
                  🎛 Format
                </button>
                <button type="button" onClick={() => run(() => onOpenPanel("dictionary"))}>
                  📖 Dict
                </button>
                <button type="button" onClick={() => run(onOpenSettings)}>
                  ⚙️ Settings
                </button>
                {onOpenShowcase && (
                  <button type="button" onClick={() => run(onOpenShowcase)}>
                    🌸 Guide
                  </button>
                )}
                {!isTauriRuntime() && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      window.dispatchEvent(new CustomEvent("inkwell:open-web-portal"));
                    }}
                  >
                    🌐 Web
                  </button>
                )}
              </div>
              <div className="menubar-sheet-head">
                <div className="menubar-sheet-tabs" role="tablist" aria-label="Menu Categories">
                  {MENU_ORDER.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={openMenu === key}
                      className={`menubar-sheet-tab ${openMenu === key ? "active" : ""}`}
                      onClick={() => setOpenMenu(key)}
                    >
                      {menuLabels[key]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="menubar-sheet-close"
                  onClick={() => setOpenMenu(null)}
                  aria-label="Close Menu"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="menubar-sheet-body">{renderMenuItems(openMenu)}</div>
            </div>
          </div>,
            document.body
          )}
      </div>
    );
  }

  // IPAD / TABLET + WINDOWS LAPTOP / DESKTOP CONTINUOUS MENUBAR
  return (
    <div
      ref={barRef}
      className={`menubar upgraded ${isTabletMode ? "menubar-tablet-mode" : "menubar-desktop-mode"} ${openMenu ? "has-open-menu" : ""}`}
      role="menubar"
      aria-label="Document commands"
    >
      {MENU_ORDER.map((key, idx) => {
        const isOpen = openMenu === key;
        return (
          <button
            key={key}
            ref={(el) => {
              triggerRefs.current[key] = el;
            }}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            tabIndex={rovingIdx === idx ? 0 : -1}
            className={`menu-trigger ${isOpen ? "active" : ""}`}
            onClick={() => {
              setRovingIdx(idx);
              setOpenMenu((m) => (m === key ? null : key));
            }}
            onPointerEnter={(e) => handlePointerEnterTrigger(e, idx, key)}
            onKeyDown={(e) => handleTriggerKeyDown(e, idx, key)}
          >
            {menuLabels[key]}
          </button>
        );
      })}

      {openMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            {isTabletMode && (
              <div
                className="menubar-tablet-backdrop"
                onClick={() => setOpenMenu(null)}
                aria-hidden="true"
              />
            )}
            <div
              ref={dropdownRef}
              className={`menu-dropdown upgraded ${isTabletMode ? "tablet-popover" : "desktop-popover"}`}
              role="menu"
              aria-label={menuLabels[openMenu]}
              style={dropdownStyle}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={handleDropdownKeyDown}
            >
              {isTabletMode && (
                <div className="menubar-tablet-pop-head">
                  <div className="menubar-tablet-pills">
                    {MENU_ORDER.map((key, idx) => (
                      <button
                        key={key}
                        type="button"
                        className={openMenu === key ? "active" : ""}
                        onClick={() => {
                          setRovingIdx(idx);
                          setOpenMenu(key);
                        }}
                      >
                        {menuLabels[key]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="menubar-sheet-close"
                    onClick={() => setOpenMenu(null)}
                    aria-label="Close Menu"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
              {renderMenuItems(openMenu)}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
