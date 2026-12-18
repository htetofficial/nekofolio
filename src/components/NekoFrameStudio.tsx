import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Group,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  MonitorPlay,
  Palette,
  Pause,
  Play,
  Plus,
  Presentation,
  Printer,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  Upload,
  X,
  Crosshair,
  Scale,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  Magnet,
} from "lucide-react";
import { studioDb } from "../persistence/incrementalStore";
import { emitCuteToast } from "./CuteFeedback";
import {
  CHART_PALETTES,
  NekoChartPreview,
  buildNekoChartSvgString,
  svgStringToDataUrl,
  type NekoChartKind,
} from "./NekoChartSvg";
import {
  exportNekoFrameDeckToPptx,
  importPptxToNekoFrameSlides,
  parseChartContentData,
  type ElementAnimationType,
  type FrameSlide,
  type NekoFrameDeck,
  type SlideElement,
  type SlideMasterConfig,
  type SlideThemeSpec,
  type SlideTransitionType,
} from "../services/nekoFramePptx";

type SlideThemeId =
  | "lacquer-gold"
  | "editorial-ivory"
  | "transgirl-blossom"
  | "midnight-pitch"
  | "emerald-academic"
  | "bagan-sand";

type SlideLayoutPreset = "title" | "two-col" | "quote" | "kpi" | "blank";

const SLIDE_THEMES: Record<SlideThemeId, SlideThemeSpec> = {
  "lacquer-gold": {
    name: "Myanmar Lacquer & Gold",
    bg: "linear-gradient(135deg, #1c100b 0%, #3b1410 55%, #180c08 100%)",
    fg: "#fef3c7",
    accent: "#f59e0b",
    cardBg: "rgba(245, 158, 11, 0.14)",
    pptxBgHex: "2A120D",
    pptxFgHex: "FEF3C7",
  },
  "editorial-ivory": {
    name: "Editorial Ivory",
    bg: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    fg: "#0f172a",
    accent: "#2563eb",
    cardBg: "rgba(37, 99, 235, 0.08)",
    pptxBgHex: "FFFFFF",
    pptxFgHex: "0F172A",
  },
  "transgirl-blossom": {
    name: "Transgirl Blossom 🌸",
    bg: "linear-gradient(145deg, #e0f2fe 0%, #fce7f3 50%, #ffffff 100%)",
    fg: "#3b1d36",
    accent: "#ec4899",
    cardBg: "rgba(236, 72, 153, 0.12)",
    pptxBgHex: "FCE7F3",
    pptxFgHex: "3B1D36",
  },
  "midnight-pitch": {
    name: "Midnight Pitch",
    bg: "linear-gradient(145deg, #0f172a 0%, #1e1b4b 60%, #312e81 100%)",
    fg: "#f8fafc",
    accent: "#38bdf8",
    cardBg: "rgba(56, 189, 248, 0.14)",
    pptxBgHex: "0F172A",
    pptxFgHex: "F8FAFC",
  },
  "emerald-academic": {
    name: "Emerald Academic",
    bg: "linear-gradient(155deg, #064e3b 0%, #065f46 60%, #022c22 100%)",
    fg: "#ecfdf5",
    accent: "#34d399",
    cardBg: "rgba(52, 211, 153, 0.15)",
    pptxBgHex: "064E3B",
    pptxFgHex: "ECFDF5",
  },
  "bagan-sand": {
    name: "Bagan Sandstone",
    bg: "linear-gradient(160deg, #fff7ed 0%, #ffedd5 60%, #fed7aa 100%)",
    fg: "#7c2d12",
    accent: "#c2410c",
    cardBg: "rgba(194, 65, 12, 0.1)",
    pptxBgHex: "FFEDD5",
    pptxFgHex: "7C2D12",
  },
};

const GRADIENT_PRESETS: Array<{ name: string; hex1: string; hex2: string; css: string }> = [
  { name: "Sunset Gold", hex1: "#451a03", hex2: "#b45309", css: "linear-gradient(135deg, #451a03 0%, #b45309 100%)" },
  { name: "Royal Indigo", hex1: "#0f172a", hex2: "#4338ca", css: "linear-gradient(135deg, #0f172a 0%, #4338ca 100%)" },
  { name: "Yangon Jade", hex1: "#064e3b", hex2: "#0d9488", css: "linear-gradient(135deg, #064e3b 0%, #0d9488 100%)" },
  { name: "Sakura Sky", hex1: "#e0f2fe", hex2: "#fbcfe8", css: "linear-gradient(135deg, #e0f2fe 0%, #fbcfe8 100%)" },
  { name: "Obsidian Rose", hex1: "#18181b", hex2: "#881337", css: "linear-gradient(135deg, #18181b 0%, #881337 100%)" },
  { name: "Warm Ivory", hex1: "#ffffff", hex2: "#fef3c7", css: "linear-gradient(135deg, #ffffff 0%, #fef3c7 100%)" },
];

const QUICK_ICONS = [
  "⭐", "🚀", "💡", "📊", "🎯", "🏆",
  "📌", "🔒", "🌍", "📚", "🧠", "⚡",
  "💎", "🔥", "✨", "📈", "💬", "✅",
  "❤️", "🎓", "🏛️", "🌸", "🧭", "🎬",
];

const DEFAULT_MASTER: SlideMasterConfig = {
  footerText: "",
  showSlideNumbers: true,
  fontFamily: "Pyidaungsu",
  accentOverride: "",
};

function makeSlideFromPreset(preset: SlideLayoutPreset, index: number): FrameSlide {
  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  if (preset === "title") {
    return {
      id: `slide-${uid}`,
      title: `Title Slide ${index}`,
      notes: "",
      transition: "fade",
      elements: [
        {
          id: `el-${uid}-1`,
          kind: "heading",
          x: 8,
          y: 26,
          w: 84,
          h: 22,
          content: "Presentation Title",
          fontSize: 36,
          bold: true,
          align: "center",
          animation: "fade-in",
        },
        {
          id: `el-${uid}-2`,
          kind: "text",
          x: 14,
          y: 52,
          w: 72,
          h: 20,
          content: "Subtitle, Presenter Name & Date",
          fontSize: 18,
          align: "center",
          animation: "slide-up",
        },
      ],
    };
  }
  if (preset === "quote") {
    return {
      id: `slide-${uid}`,
      title: `Quote Slide ${index}`,
      notes: "",
      transition: "fade",
      elements: [
        {
          id: `el-${uid}-1`,
          kind: "shape",
          x: 10,
          y: 20,
          w: 80,
          h: 56,
          content: "“Great design communicates clearly across every language and culture.”\n\n— Speaker Name",
          fontSize: 24,
          align: "center",
          animation: "zoom-in",
        },
      ],
    };
  }
  if (preset === "kpi") {
    return {
      id: `slide-${uid}`,
      title: `KPI Metrics ${index}`,
      notes: "",
      transition: "slide",
      elements: [
        {
          id: `el-${uid}-1`,
          kind: "heading",
          x: 6,
          y: 10,
          w: 88,
          h: 15,
          content: "Key Metrics · အဓိက ကိန်းဂဏန်းများ",
          fontSize: 28,
          bold: true,
        },
        {
          id: `el-${uid}-2`,
          kind: "shape",
          x: 6,
          y: 32,
          w: 27,
          h: 48,
          content: "99.4%\n\nUnicode Accuracy",
          fontSize: 22,
          bold: true,
          align: "center",
          animation: "slide-up",
        },
        {
          id: `el-${uid}-3`,
          kind: "shape",
          x: 36.5,
          y: 32,
          w: 27,
          h: 48,
          content: "41+\n\nOffline Fonts",
          fontSize: 22,
          bold: true,
          align: "center",
          animation: "slide-up",
        },
        {
          id: `el-${uid}-4`,
          kind: "shape",
          x: 67,
          y: 32,
          w: 27,
          h: 48,
          content: "100%\n\nOffline Ready",
          fontSize: 22,
          bold: true,
          align: "center",
          animation: "slide-up",
        },
      ],
    };
  }
  if (preset === "blank") {
    return {
      id: `slide-${uid}`,
      title: `Blank Slide ${index}`,
      notes: "",
      transition: "none",
      elements: [],
    };
  }
  return {
    id: `slide-${uid}`,
    title: `Slide ${index}`,
    notes: "",
    transition: "slide",
    elements: [
      {
        id: `el-${uid}-1`,
        kind: "heading",
        x: 6,
        y: 10,
        w: 88,
        h: 16,
        content: `Slide ${index} · ခေါင်းစဉ်`,
        fontSize: 28,
        bold: true,
      },
      {
        id: `el-${uid}-2`,
        kind: "shape",
        x: 6,
        y: 30,
        w: 42,
        h: 54,
        content: "• Point One\n• Point Two\n• Point Three",
        fontSize: 17,
      },
      {
        id: `el-${uid}-3`,
        kind: "shape",
        x: 52,
        y: 30,
        w: 42,
        h: 54,
        content: "• Key Metric 1\n• Key Metric 2\n• Next Milestone",
        fontSize: 17,
      },
    ],
  };
}

const DEFAULT_DECK: NekoFrameDeck = {
  id: "nekoframe-main",
  title: "NekoFrame Presentation",
  theme: "lacquer-gold",
  master: { ...DEFAULT_MASTER },
  slides: [
    {
      id: "slide-1",
      title: "Title Slide",
      notes: "Welcome audience and introduce NekoFrame bilingual presentations with lossless PPTX export.",
      transition: "fade",
      elements: [
        {
          id: "el-1",
          kind: "heading",
          x: 8,
          y: 22,
          w: 84,
          h: 22,
          content: "NekoFrame — Modern Presentation Studio",
          fontSize: 34,
          bold: true,
          animation: "fade-in",
        },
        {
          id: "el-2",
          kind: "text",
          x: 8,
          y: 48,
          w: 78,
          h: 24,
          content:
            "Drag any box, group objects, rotate, embed live charts & icons, configure Slide Master & transitions, present with Presenter View, or save lossless .pptx!",
          fontSize: 18,
          animation: "slide-up",
        },
      ],
    },
    makeSlideFromPreset("two-col", 2),
  ],
};

function escapeXml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface NekoFrameStudioProps {
  onExit: () => void;
  uiLanguage?: import("../services/localization").UiLang;
  incomingSlides?: {
    title: string;
    slides: Array<{ title: string; body: string }>;
    nonce: number;
  } | null;
}

interface ActiveGuideLine {
  axis: "v" | "h";
  pos: number;
  kind: "center" | "symmetry" | "sibling";
  label?: string;
}

const SNAP_TOL = 1.25;
const roundHalf = (v: number) => Math.round(v * 2) / 2;

export function NekoFrameStudio({
  onExit,
  uiLanguage = "en",
  incomingSlides,
}: NekoFrameStudioProps) {
  const isMy = uiLanguage === "my";
  const [deck, setDeck] = useState<NekoFrameDeck>(DEFAULT_DECK);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedElIds, setSelectedElIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [presentMode, setPresentMode] = useState<"off" | "fullscreen" | "presenter">("off");
  const [showSaveMenu, setShowSaveMenu] = useState(false);
  const [warnDismissed, setWarnDismissed] = useState(false);
  const [showPresenterNotes, setShowPresenterNotes] = useState(false);
  const [showGuidesOverlay, setShowGuidesOverlay] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [activeGuides, setActiveGuides] = useState<ActiveGuideLine[]>([]);
  const lastSlidesNonceRef = useRef<number>(0);

  useEffect(() => {
    if (!incomingSlides || incomingSlides.nonce === lastSlidesNonceRef.current) return;
    lastSlidesNonceRef.current = incomingSlides.nonce;
    if (incomingSlides.slides.length === 0) return;
    const builtSlides: FrameSlide[] = incomingSlides.slides.map((draft, idx) => {
      const uid = `${Date.now().toString(36)}-${idx}`;
      return {
        id: `slide-doc-${uid}`,
        title: draft.title || `Slide ${idx + 1}`,
        notes: "",
        transition: idx === 0 ? "fade" : "slide",
        elements: [
          {
            id: `el-h-${uid}`,
            kind: "heading",
            x: 8,
            y: idx === 0 ? 22 : 10,
            w: 84,
            h: idx === 0 ? 22 : 16,
            content: draft.title,
            fontSize: idx === 0 ? 34 : 26,
            bold: true,
            align: idx === 0 ? "center" : "left",
            animation: "fade-in",
          },
          {
            id: `el-b-${uid}`,
            kind: "text",
            x: 8,
            y: idx === 0 ? 48 : 30,
            w: 84,
            h: idx === 0 ? 32 : 56,
            content: draft.body,
            fontSize: 17,
            align: idx === 0 ? "center" : "left",
            animation: "slide-up",
          },
        ],
      };
    });
    setDeck((prev) => ({
      ...prev,
      title: incomingSlides.title || prev.title,
      slides: builtSlides,
    }));
    setActiveSlideIdx(0);
    setSelectedElIds([]);
    emitCuteToast("success", `Generated ${builtSlides.length} slides from Word document ✓`);
  }, [incomingSlides]);

  // Pro Studio Drawers & Panels
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [showMasterDrawer, setShowMasterDrawer] = useState(false);
  const [showBgDrawer, setShowBgDrawer] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);

  // Presenter View Live Timer
  const [presenterSeconds, setPresenterSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);

  const presenting = presentMode !== "off";
  const selectedElId = selectedElIds.length > 0 ? selectedElIds[selectedElIds.length - 1] : null;
  const setSelectedElId = useCallback((id: string | null) => {
    setSelectedElIds(id ? [id] : []);
    if (!id) setEditingTextId(null);
  }, []);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const deckRef = useRef<NekoFrameDeck>(deck);
  deckRef.current = deck;
  const hydratedRef = useRef(false);
  const didDragRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const editingTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preEditSnapRef = useRef<NekoFrameDeck | null>(null);
  const undoStackRef = useRef<NekoFrameDeck[]>([]);
  const redoStackRef = useRef<NekoFrameDeck[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  useEffect(() => {
    if (editingTextId && editingTextareaRef.current) {
      editingTextareaRef.current.focus();
    }
  }, [editingTextId]);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  useEffect(() => {
    void studioDb.slideDecks
      .get("nekoframe-main")
      .then((rec) => {
        const data = rec?.data as NekoFrameDeck | undefined;
        if (data?.slides?.length) {
          setDeck({
            ...data,
            master: { ...DEFAULT_MASTER, ...(data.master || {}) },
          });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        hydratedRef.current = true;
      });
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const t = window.setTimeout(() => {
      void studioDb.slideDecks
        .put({
          id: deck.id,
          title: deck.title,
          data: deck,
          updatedAt: Date.now(),
        })
        .catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(t);
  }, [deck]);

  // Presenter view live timer
  useEffect(() => {
    if (presentMode !== "presenter" || !timerRunning) return;
    const id = window.setInterval(() => setPresenterSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [presentMode, timerRunning]);

  const pushUndoSnapshot = useCallback((snap: NekoFrameDeck) => {
    undoStackRef.current = [...undoStackRef.current.slice(-29), snap];
    redoStackRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(0);
  }, []);

  const commitDeck = useCallback(
    (updater: (prev: NekoFrameDeck) => NekoFrameDeck) => {
      const cur = deckRef.current;
      pushUndoSnapshot(cur);
      setDeck((prev) => updater(prev));
    },
    [pushUndoSnapshot]
  );

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    const cur = deckRef.current;
    redoStackRef.current.push(cur);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setDeck(prev);
    setActiveSlideIdx((i) => Math.max(0, Math.min(prev.slides.length - 1, i)));
    setSelectedElIds([]);
    setEditingTextId(null);
  }, []);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    const cur = deckRef.current;
    undoStackRef.current.push(cur);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setDeck(next);
    setActiveSlideIdx((i) => Math.max(0, Math.min(next.slides.length - 1, i)));
    setSelectedElIds([]);
    setEditingTextId(null);
  }, []);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) {
        if (e.key === "Escape") target.blur();
        return;
      }
      if (e.key === "Escape") setPresentMode("off");
      else if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        setActiveSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setActiveSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, deck.slides.length]);

  const currentSlide = deck.slides[activeSlideIdx] || deck.slides[0];
  const baseTheme = SLIDE_THEMES[deck.theme as SlideThemeId] || SLIDE_THEMES["lacquer-gold"];
  const master: SlideMasterConfig = { ...DEFAULT_MASTER, ...(deck.master || {}) };
  const theme: SlideThemeSpec = {
    ...baseTheme,
    accent: master.accentOverride?.trim() ? master.accentOverride.trim() : baseTheme.accent,
  };
  const slideBgStyle = currentSlide.customBg || theme.bg;
  const masterFontStack = `"${master.fontFamily || "Pyidaungsu"}", "Noto Sans Myanmar", "Inter", system-ui, sans-serif`;

  const selectedEl = currentSlide?.elements.find((e) => e.id === selectedElId) || null;
  const selectedElements = currentSlide?.elements.filter((e) => selectedElIds.includes(e.id)) || [];

  const updateCurrentSlide = useCallback(
    (updater: (s: FrameSlide) => FrameSlide, pushUndo = true) => {
      const fn = pushUndo ? commitDeck : setDeck;
      fn((prev) => ({
        ...prev,
        slides: prev.slides.map((s, idx) => (idx === activeSlideIdx ? updater(s) : s)),
      }));
    },
    [activeSlideIdx, commitDeck]
  );

  const updateElement = useCallback(
    (elId: string, patch: Partial<SlideElement>, pushUndo = true) => {
      updateCurrentSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((x) => (x.id === elId ? { ...x, ...patch } : x)),
        }),
        pushUndo
      );
    },
    [updateCurrentSlide]
  );

  const updateMaster = useCallback(
    (patch: Partial<SlideMasterConfig>) => {
      commitDeck((d) => ({
        ...d,
        master: { ...DEFAULT_MASTER, ...(d.master || {}), ...patch },
      }));
    },
    [commitDeck]
  );

  // Expand a clicked element ID to include all unlocked siblings sharing the same groupId
  const expandWithGroup = useCallback(
    (el: SlideElement): string[] => {
      if (!el.groupId) return [el.id];
      return currentSlide.elements
        .filter((item) => item.groupId === el.groupId && !item.hidden && !item.locked)
        .map((item) => item.id);
    },
    [currentSlide.elements]
  );

  // Group / Ungroup actions
  const handleGroupSelected = () => {
    if (selectedElIds.length < 2) return;
    const gid = `grp-${Date.now().toString(36)}`;
    const selSet = new Set(selectedElIds);
    updateCurrentSlide((s) => ({
      ...s,
      elements: s.elements.map((el) => (selSet.has(el.id) ? { ...el, groupId: gid } : el)),
    }));
    emitCuteToast("success", `Grouped ${selectedElIds.length} objects ✓`);
  };

  const handleUngroupSelected = () => {
    const groupIds = new Set(selectedElements.map((e) => e.groupId).filter(Boolean));
    if (groupIds.size === 0) return;
    updateCurrentSlide((s) => ({
      ...s,
      elements: s.elements.map((el) => (el.groupId && groupIds.has(el.groupId) ? { ...el, groupId: undefined } : el)),
    }));
    emitCuteToast("info", "Objects ungrouped ✓");
  };

  // Layer Z-order reorder
  const moveLayerOrder = (elId: string, direction: "forward" | "backward") => {
    updateCurrentSlide((s) => {
      const idx = s.elements.findIndex((e) => e.id === elId);
      if (idx < 0) return s;
      const target = direction === "forward" ? idx + 1 : idx - 1;
      if (target < 0 || target >= s.elements.length) return s;
      const next = [...s.elements];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...s, elements: next };
    });
  };

  // Precision keyboard nudging, Undo/Redo, & Delete/Esc (respects locked elements!)
  useEffect(() => {
    if (presenting) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)
      );
      if ((e.metaKey || e.ctrlKey) && !isEditable && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !isEditable && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (isEditable && target) {
        if (e.key === "Escape") {
          target.blur();
          setEditingTextId(null);
        }
        return;
      }
      if (selectedElIds.length === 0) return;

      if (e.key === "Escape") {
        setSelectedElIds([]);
        setEditingTextId(null);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        const delSet = new Set(selectedElIds);
        updateCurrentSlide((s) => ({
          ...s,
          elements: s.elements.filter((x) => !(delSet.has(x.id) && !x.locked)),
        }));
        setSelectedElIds([]);
        return;
      }
      const step = e.shiftKey ? 5 : e.altKey ? 0.5 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowLeft") dx = -step;
      else if (e.key === "ArrowRight") dx = step;
      else if (e.key === "ArrowUp") dy = -step;
      else if (e.key === "ArrowDown") dy = step;
      else return;

      e.preventDefault();
      const selSet = new Set(selectedElIds);
      updateCurrentSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((x) =>
            selSet.has(x.id) && !x.locked
              ? {
                  ...x,
                  x: roundHalf(Math.max(0, Math.min(100 - x.w, x.x + dx))),
                  y: roundHalf(Math.max(0, Math.min(100 - x.h, x.y + dy))),
                }
              : x
          ),
        }),
        false
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleRedo, handleUndo, presenting, selectedElIds, updateCurrentSlide]);

  // Smart Magnetic Snap & 2-Sided Symmetry Calculation
  const computeSnappedPosition = useCallback(
    (
      rawX: number,
      rawY: number,
      w: number,
      h: number,
      movingIds: Set<string>,
      siblings: SlideElement[]
    ): { x: number; y: number; guides: ActiveGuideLine[] } => {
      let x = roundHalf(Math.max(0, Math.min(100 - w, rawX)));
      let y = roundHalf(Math.max(0, Math.min(100 - h, rawY)));
      const guides: ActiveGuideLine[] = [];
      if (!snapEnabled) return { x, y, guides };

      const others = siblings.filter((s) => !movingIds.has(s.id) && !s.hidden);

      const cx = x + w / 2;
      const right = x + w;
      let snappedX = false;

      if (Math.abs(cx - 50) <= SNAP_TOL) {
        x = roundHalf(50 - w / 2);
        guides.push({ axis: "v", pos: 50, kind: "center", label: "50% Center · ၂ ဖက်ညီ" });
        snappedX = true;
      }
      if (!snappedX && Math.abs(x - 6) <= SNAP_TOL) {
        x = 6;
        guides.push({ axis: "v", pos: 6, kind: "symmetry", label: "L 6%" });
        snappedX = true;
      } else if (!snappedX && Math.abs(right - 94) <= SNAP_TOL) {
        x = roundHalf(94 - w);
        guides.push({ axis: "v", pos: 94, kind: "symmetry", label: "R 6%" });
        snappedX = true;
      }
      if (!snappedX) {
        for (const sib of others) {
          const sibLeft = sib.x;
          const sibRightMargin = 100 - (sib.x + sib.w);
          const myMirrorRightX = 100 - sibLeft - w;
          if (Math.abs(x - myMirrorRightX) <= SNAP_TOL && myMirrorRightX >= 0 && myMirrorRightX + w <= 100) {
            x = roundHalf(myMirrorRightX);
            guides.push({ axis: "v", pos: 50, kind: "symmetry", label: `Mirror ${sibLeft}% | ${sibLeft}%` });
            guides.push({ axis: "v", pos: roundHalf(x + w), kind: "symmetry" });
            snappedX = true;
            break;
          }
          if (Math.abs(x - sibRightMargin) <= SNAP_TOL && sibRightMargin >= 0 && sibRightMargin + w <= 100) {
            x = roundHalf(sibRightMargin);
            guides.push({ axis: "v", pos: 50, kind: "symmetry", label: `Mirror ${sibRightMargin}% | ${sibRightMargin}%` });
            guides.push({ axis: "v", pos: x, kind: "symmetry" });
            snappedX = true;
            break;
          }
        }
      }
      if (!snappedX) {
        for (const sib of others) {
          const sibCx = sib.x + sib.w / 2;
          const sibRight = sib.x + sib.w;
          if (Math.abs(x - sib.x) <= SNAP_TOL) {
            x = sib.x;
            guides.push({ axis: "v", pos: sib.x, kind: "sibling" });
            break;
          }
          if (Math.abs(cx - sibCx) <= SNAP_TOL) {
            x = roundHalf(sibCx - w / 2);
            guides.push({ axis: "v", pos: sibCx, kind: "sibling" });
            break;
          }
          if (Math.abs(right - sibRight) <= SNAP_TOL) {
            x = roundHalf(sibRight - w);
            guides.push({ axis: "v", pos: sibRight, kind: "sibling" });
            break;
          }
        }
      }

      const cy = y + h / 2;
      const bottom = y + h;
      let snappedY = false;

      if (Math.abs(cy - 50) <= SNAP_TOL) {
        y = roundHalf(50 - h / 2);
        guides.push({ axis: "h", pos: 50, kind: "center", label: "50% Middle · အပေါ်အောက်ညီ" });
        snappedY = true;
      }
      if (!snappedY && Math.abs(y - 8) <= SNAP_TOL) {
        y = 8;
        guides.push({ axis: "h", pos: 8, kind: "symmetry", label: "T 8%" });
        snappedY = true;
      } else if (!snappedY && Math.abs(bottom - 92) <= SNAP_TOL) {
        y = roundHalf(92 - h);
        guides.push({ axis: "h", pos: 92, kind: "symmetry", label: "B 8%" });
        snappedY = true;
      }
      if (!snappedY) {
        for (const sib of others) {
          const sibCy = sib.y + sib.h / 2;
          const sibBottom = sib.y + sib.h;
          if (Math.abs(y - sib.y) <= SNAP_TOL) {
            y = sib.y;
            guides.push({ axis: "h", pos: sib.y, kind: "sibling" });
            break;
          }
          if (Math.abs(cy - sibCy) <= SNAP_TOL) {
            y = roundHalf(sibCy - h / 2);
            guides.push({ axis: "h", pos: sibCy, kind: "sibling" });
            break;
          }
          if (Math.abs(bottom - sibBottom) <= SNAP_TOL) {
            y = roundHalf(sibBottom - h);
            guides.push({ axis: "h", pos: sibBottom, kind: "sibling" });
            break;
          }
        }
      }

      return {
        x: Math.max(0, Math.min(100 - w, x)),
        y: Math.max(0, Math.min(100 - h, y)),
        guides,
      };
    },
    [snapEnabled]
  );

  // Direct Drag-to-Move on 16:9 Canvas (respects Lock, Groups, Multi-Select, Undo & Smart Snap!)
  const startDragElement = (e: React.PointerEvent<HTMLElement>, el: SlideElement) => {
    if ((e.target as HTMLElement).tagName === "TEXTAREA" && editingTextId === el.id) return;
    e.preventDefault();
    e.stopPropagation();

    const groupMembers = expandWithGroup(el);
    const isMulti = e.shiftKey;
    let movingIds: string[];
    if (isMulti) {
      const already = selectedElIds.includes(el.id);
      movingIds = already
        ? selectedElIds.filter((id) => !groupMembers.includes(id))
        : Array.from(new Set([...selectedElIds, ...groupMembers]));
      setSelectedElIds(movingIds);
      return;
    } else if (selectedElIds.includes(el.id) && selectedElIds.length > 1) {
      movingIds = selectedElIds;
    } else {
      movingIds = groupMembers;
      setSelectedElIds(groupMembers);
    }

    if (el.locked) return;

    const unlockedMovingIds = movingIds.filter(
      (id) => !currentSlide.elements.find((item) => item.id === id)?.locked
    );
    if (unlockedMovingIds.length === 0) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const movingSet = new Set(unlockedMovingIds);
    const snapshot = currentSlide.elements.map((item) => ({ ...item }));
    const origMap = new Map(snapshot.map((item) => [item.id, { x: item.x, y: item.y, w: item.w, h: item.h }]));
    const deckBefore = deckRef.current;
    let moved = false;
    didDragRef.current = false;

    const minDx = Math.max(...unlockedMovingIds.map((id) => -(origMap.get(id)?.x ?? 0)));
    const maxDx = Math.min(...unlockedMovingIds.map((id) => 100 - (origMap.get(id)?.x ?? 0) - (origMap.get(id)?.w ?? 0)));
    const minDy = Math.max(...unlockedMovingIds.map((id) => -(origMap.get(id)?.y ?? 0)));
    const maxDy = Math.min(...unlockedMovingIds.map((id) => 100 - (origMap.get(id)?.y ?? 0) - (origMap.get(id)?.h ?? 0)));

    const onMove = (ev: PointerEvent) => {
      const dxPx = ev.clientX - startX;
      const dyPx = ev.clientY - startY;
      if (!moved && Math.hypot(dxPx, dyPx) < 3) return;
      moved = true;
      didDragRef.current = true;
      const dxPct = (dxPx / rect.width) * 100;
      const dyPct = (dyPx / rect.height) * 100;

      if (unlockedMovingIds.length === 1) {
        const snapped = computeSnappedPosition(
          el.x + dxPct,
          el.y + dyPct,
          el.w,
          el.h,
          movingSet,
          snapshot
        );
        setActiveGuides(snapped.guides);
        updateElement(el.id, { x: snapped.x, y: snapped.y }, false);
      } else {
        const clampedDx = Math.max(minDx, Math.min(maxDx, dxPct));
        const clampedDy = Math.max(minDy, Math.min(maxDy, dyPct));
        setActiveGuides([]);
        updateCurrentSlide(
          (s) => ({
            ...s,
            elements: s.elements.map((item) => {
              const orig = origMap.get(item.id);
              if (!orig || !movingSet.has(item.id)) return item;
              return {
                ...item,
                x: roundHalf(orig.x + clampedDx),
                y: roundHalf(orig.y + clampedDy),
              };
            }),
          }),
          false
        );
      }
    };
    const cleanup = () => {
      setActiveGuides([]);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      dragCleanupRef.current = null;
    };
    const onUp = () => {
      cleanup();
      if (moved) pushUndoSnapshot(deckBefore);
    };
    dragCleanupRef.current?.();
    dragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Direct Resize with Edge/Corner support & Symmetry Snapping + Undo commit
  const startResizeElement = (
    e: React.PointerEvent<HTMLDivElement>,
    el: SlideElement,
    mode: "se" | "e" | "s" = "se"
  ) => {
    if (el.locked) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = el.w;
    const origH = el.h;
    const deckBefore = deckRef.current;
    let resized = false;
    const onMove = (ev: PointerEvent) => {
      const dwPct = mode === "s" ? 0 : ((ev.clientX - startX) / rect.width) * 100;
      const dhPct = mode === "e" ? 0 : ((ev.clientY - startY) / rect.height) * 100;
      if (!resized && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
      resized = true;
      let nextW = roundHalf(Math.max(6, Math.min(100 - el.x, origW + dwPct)));
      let nextH = roundHalf(Math.max(6, Math.min(100 - el.y, origH + dhPct)));
      const guides: ActiveGuideLine[] = [];

      if (snapEnabled) {
        const targetBalancedW = 100 - el.x * 2;
        if (mode !== "s" && targetBalancedW >= 10 && Math.abs(nextW - targetBalancedW) <= SNAP_TOL) {
          nextW = roundHalf(targetBalancedW);
          guides.push({ axis: "v", pos: 50, kind: "center", label: `Balanced ${el.x}% | ${el.x}%` });
        }
        const targetBalancedH = 100 - el.y * 2;
        if (mode !== "e" && targetBalancedH >= 8 && Math.abs(nextH - targetBalancedH) <= SNAP_TOL) {
          nextH = roundHalf(targetBalancedH);
          guides.push({ axis: "h", pos: 50, kind: "center", label: `Balanced T/B ${el.y}%` });
        }
      }

      setActiveGuides(guides);
      updateElement(el.id, { w: nextW, h: nextH }, false);
    };
    const cleanup = () => {
      setActiveGuides([]);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      dragCleanupRef.current = null;
    };
    const onUp = () => {
      cleanup();
      if (resized) pushUndoSnapshot(deckBefore);
    };
    dragCleanupRef.current?.();
    dragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // 1-Click Precision Alignment & 2-Sided Symmetry Helpers
  const applyAlignment = (
    action: "left" | "center-h" | "right" | "top" | "center-v" | "bottom" | "mirror-pair" | "same-size"
  ) => {
    if (selectedElements.length === 0) return;
    const selSet = new Set(selectedElIds);
    updateCurrentSlide((s) => {
      if (action === "mirror-pair" && selectedElements.length >= 2) {
        const sorted = [...selectedElements].sort((a, b) => a.x - b.x);
        const count = sorted.length;
        const margin = 6;
        const gap = 4;
        const equalW = roundHalf((100 - margin * 2 - gap * (count - 1)) / count);
        const avgY = roundHalf(sorted.reduce((sum, item) => sum + item.y, 0) / count);
        const maxH = Math.max(...sorted.map((item) => item.h));
        const posById = new Map<string, Partial<SlideElement>>();
        sorted.forEach((item, i) => {
          posById.set(item.id, {
            x: roundHalf(margin + i * (equalW + gap)),
            y: avgY,
            w: equalW,
            h: maxH,
          });
        });
        return {
          ...s,
          elements: s.elements.map((item) =>
            !item.locked && posById.has(item.id) ? { ...item, ...posById.get(item.id) } : item
          ),
        };
      }
      if (action === "same-size" && selectedEl) {
        return {
          ...s,
          elements: s.elements.map((item) =>
            selSet.has(item.id) && !item.locked ? { ...item, w: selectedEl.w, h: selectedEl.h } : item
          ),
        };
      }
      return {
        ...s,
        elements: s.elements.map((item) => {
          if (!selSet.has(item.id) || item.locked) return item;
          if (action === "left") return { ...item, x: 6 };
          if (action === "center-h") return { ...item, x: roundHalf((100 - item.w) / 2) };
          if (action === "right") return { ...item, x: roundHalf(94 - item.w) };
          if (action === "top") return { ...item, y: 8 };
          if (action === "center-v") return { ...item, y: roundHalf((100 - item.h) / 2) };
          if (action === "bottom") return { ...item, y: roundHalf(92 - item.h) };
          return item;
        }),
      };
    });
    if (action === "center-h") emitCuteToast("success", "Centered horizontally — ၂ ဖက်ညီပြီ ✓");
    else if (action === "center-v") emitCuteToast("success", "Centered vertically — အပေါ်အောက်ညီပြီ ✓");
    else if (action === "mirror-pair") emitCuteToast("success", "Balanced columns symmetrically (L = R) ✓");
  };

  // Compute live 2-sided symmetry metrics
  const symmetryInfo = (() => {
    if (selectedElements.length === 2) {
      const [a, b] = [...selectedElements].sort((p, q) => p.x - q.x);
      const leftMargin = roundHalf(a.x);
      const rightMargin = roundHalf(100 - (b.x + b.w));
      const gap = roundHalf(b.x - (a.x + a.w));
      const lrBalanced = Math.abs(leftMargin - rightMargin) <= 0.6;
      const topAligned = Math.abs(a.y - b.y) <= 0.6;
      return {
        mode: "pair" as const,
        leftMargin,
        rightMargin,
        gap,
        lrBalanced,
        topAligned,
        topMargin: roundHalf(a.y),
        bottomMargin: roundHalf(100 - (a.y + a.h)),
        tbBalanced: topAligned,
      };
    }
    if (!selectedEl) return null;
    const leftMargin = roundHalf(selectedEl.x);
    const rightMargin = roundHalf(100 - (selectedEl.x + selectedEl.w));
    const topMargin = roundHalf(selectedEl.y);
    const bottomMargin = roundHalf(100 - (selectedEl.y + selectedEl.h));
    return {
      mode: "single" as const,
      leftMargin,
      rightMargin,
      topMargin,
      bottomMargin,
      lrBalanced: Math.abs(leftMargin - rightMargin) <= 0.6,
      tbBalanced: Math.abs(topMargin - bottomMargin) <= 0.6,
    };
  })();

  const addElement = (kind: SlideElement["kind"], content?: string) => {
    const el: SlideElement = {
      id: `el-${Date.now().toString(36)}`,
      kind,
      x: kind === "icon" ? 44 : kind === "chart" ? 18 : 12,
      y: kind === "heading" ? 12 : kind === "chart" ? 26 : 34,
      w: kind === "icon" ? 12 : kind === "chart" ? 64 : kind === "image" ? 42 : 76,
      h: kind === "icon" ? 18 : kind === "chart" ? 54 : kind === "heading" ? 16 : 32,
      content:
        content ??
        (kind === "heading"
          ? "Slide Heading · ခေါင်းစဉ်"
          : kind === "shape"
          ? "Highlight Card Content"
          : kind === "chart"
          ? "Q1:42, Q2:68, Q3:54, Q4:91"
          : kind === "icon"
          ? "⭐"
          : "Edit slide text here…"),
      fontSize: kind === "icon" ? 54 : kind === "heading" ? 28 : 17,
      bold: kind === "heading",
      align: kind === "icon" ? "center" : "left",
      chartKind: kind === "chart" ? "bar" : undefined,
      chartTitle: kind === "chart" ? "Quarterly Growth · တိုးတက်မှု" : undefined,
      chartPalette: kind === "chart" ? "myanmarGold" : undefined,
    };
    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
    setSelectedElId(el.id);
    setShowIconPicker(false);
  };

  // Lossless Import (.nekoframe.json OR Safe ZIP-guarded .pptx preserving images, notes, transitions & layout!)
  const handleImportFile = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(await file.text()) as NekoFrameDeck;
        if (!parsed?.slides?.length) {
          emitCuteToast("error", "Invalid .nekoframe.json deck (no slides found)");
          return;
        }
        commitDeck(() => ({
          ...parsed,
          id: "nekoframe-main",
          master: { ...DEFAULT_MASTER, ...(parsed.master || {}) },
        }));
        setActiveSlideIdx(0);
        setSelectedElIds([]);
        setEditingTextId(null);
        emitCuteToast("success", `Opened NekoFrame project "${parsed.title || file.name}" ✓`);
        return;
      }
      const res = await importPptxToNekoFrameSlides(file);
      if (res.slides.length === 0) {
        emitCuteToast("info", "No slides found inside .pptx file");
        return;
      }
      commitDeck((prev) => ({
        ...prev,
        title: res.title,
        slides: res.slides,
      }));
      setActiveSlideIdx(0);
      emitCuteToast(
        "success",
        res.convertedZawgyi
          ? `Imported ${res.slides.length} slides (images, notes & layout preserved + Zawgyi → Unicode) ✓`
          : `Imported ${res.slides.length} slides from "${file.name}" (images, notes & layout preserved) ✓`
      );
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Could not read presentation");
    }
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleExportPptx = useCallback(async () => {
    try {
      const blob = await exportNekoFrameDeckToPptx(deck, theme);
      triggerDownload(blob, `${(deck.title || "nekoframe").replace(/\s+/g, "-")}.pptx`);
      emitCuteToast(
        "success",
        "Saved Lossless PowerPoint (.pptx) with Images, Charts, Notes & Layout ✓"
      );
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "PPTX export failed");
    }
  }, [deck, theme]);

  const handleExportNekoFrameJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(deck, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    triggerDownload(blob, `${(deck.title || "nekoframe").replace(/\s+/g, "-")}.nekoframe.json`);
    emitCuteToast("success", "Saved lossless .nekoframe.json deck to Local ✓");
  }, [deck]);

  const handleExportSlidesPdf = useCallback(() => {
    const w = window.open("", "_blank");
    if (!w) {
      emitCuteToast("info", "Please allow pop-ups to print/save Slides as PDF");
      return;
    }
    const slidesHtml = deck.slides
      .map((sl, sIdx) => {
        const bg = sl.customBg || theme.bg;
        const elsHtml = sl.elements
          .filter((el) => !el.hidden)
          .map((el) => {
            const rot = el.rotation ? `transform:rotate(${el.rotation}deg);` : "";
            const elBg = el.bg || (el.kind === "shape" ? theme.cardBg : "transparent");
            const elColor = el.color ? `color:${escapeXml(el.color)};` : "";
            const isBold = el.bold ?? el.kind === "heading";
            const style = `left:${el.x}%;top:${el.y}%;width:${el.w}%;height:${el.h}%;font-size:${el.fontSize || 18}px;font-weight:${isBold ? 700 : 400};text-align:${el.align || "left"};background:${elBg};${elColor}${rot}`;
            if (el.kind === "image") {
              return `<div class="el" style="${style}"><img src="${escapeXml(el.content)}" /></div>`;
            }
            if (el.kind === "chart") {
              const pal = (CHART_PALETTES[el.chartPalette || "myanmarGold"] || CHART_PALETTES.myanmarGold).colors;
              const svg = buildNekoChartSvgString(
                {
                  kind: el.chartKind || "bar",
                  title: el.chartTitle || "Chart",
                  data: parseChartContentData(el.content),
                  palette: pal,
                  darkText: true,
                },
                720,
                400
              );
              return `<div class="el" style="${style}"><img src="${svgStringToDataUrl(svg)}" /></div>`;
            }
            return `<div class="el" style="${style}">${escapeXml(el.content).replace(/\n/g, "<br/>")}</div>`;
          })
          .join("");
        const footerHtml =
          master.footerText || master.showSlideNumbers
            ? `<div class="master-footer"><span>${escapeXml(master.footerText || "")}</span><span>${master.showSlideNumbers ? `${sIdx + 1} / ${deck.slides.length}` : ""}</span></div>`
            : "";
        return `<section class="print-slide" style='background:${bg};color:${theme.fg};font-family:${masterFontStack}'>${elsHtml}${footerHtml}</section>`;
      })
      .join("");
    w.document.write(`<!doctype html><html><head><title>${escapeXml(deck.title)}</title>
      <style>
        @page { size: landscape; margin: 0; }
        body { margin: 0; font-family: ${masterFontStack}; background:#111; }
        .print-slide { position:relative; width:100vw; height:100vh; page-break-after:always; overflow:hidden; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .el { position:absolute; padding:12px; box-sizing:border-box; border-radius:10px; line-height:1.45; }
        .el img { width:100%; height:100%; object-fit:contain; }
        .master-footer { position:absolute; left:4%; right:4%; bottom:2.5%; display:flex; justify-content:space-between; font-size:12px; opacity:0.7; }
      </style></head><body>${slidesHtml}<script>setTimeout(()=>window.print(),350);</script></body></html>`);
    w.document.close();
  }, [deck, theme, master, masterFontStack]);

  // Listen for Topbar Save / ⌘S / File → Save & Save As from App.tsx!
  useEffect(() => {
    const onSave = () => void handleExportPptx();
    const onSaveAs = () => setShowSaveMenu(true);
    window.addEventListener("inkwell:frame-save", onSave);
    window.addEventListener("inkwell:frame-save-as", onSaveAs);
    return () => {
      window.removeEventListener("inkwell:frame-save", onSave);
      window.removeEventListener("inkwell:frame-save-as", onSaveAs);
    };
  }, [handleExportPptx]);

  const moveSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= deck.slides.length) return;
    commitDeck((d) => {
      const next = [...d.slides];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...d, slides: next };
    });
    setActiveSlideIdx(target);
  };

  // Shared non-interactive slide renderer (used in Fullscreen Present, Presenter Current Slide, and Next Slide Preview)
  const renderStaticSlide = (
    slide: FrameSlide,
    slideIndex: number,
    scaleFontFactor: number,
    animate: boolean
  ) => {
    const bg = slide.customBg || theme.bg;
    return (
      <div
        key={animate ? `${slide.id}-${slideIndex}` : slide.id}
        className={`nf-frame-present-slide ${animate ? `nf-slide-trans-${slide.transition || "none"}` : ""}`}
        style={{ background: bg, color: theme.fg, fontFamily: masterFontStack }}
      >
        {slide.elements
          .filter((el) => !el.hidden)
          .map((el, eIdx) => {
            const animClass = animate && el.animation && el.animation !== "none" ? `nf-el-anim-${el.animation}` : "";
            const rot = el.rotation ? `rotate(${el.rotation}deg)` : undefined;
            return (
              <div
                key={el.id}
                className={`nf-frame-el kind-${el.kind} present-only ${animClass}`}
                style={{
                  left: `${el.x}%`,
                  top: `${el.y}%`,
                  width: `${el.w}%`,
                  height: `${el.h}%`,
                  fontSize: `${(el.fontSize || 18) * scaleFontFactor}px`,
                  fontWeight: (el.bold ?? el.kind === "heading") ? 700 : 400,
                  textAlign: el.align || "left",
                  color: el.color || theme.fg,
                  background: el.bg || (el.kind === "shape" ? theme.cardBg : "transparent"),
                  transform: rot,
                  animationDelay: animate && el.animation && el.animation !== "none" ? `${eIdx * 110}ms` : undefined,
                }}
              >
                {el.kind === "image" ? (
                  <img src={el.content} alt="Slide visual" className="nf-frame-el-img" />
                ) : el.kind === "chart" ? (
                  <NekoChartPreview
                    config={{
                      kind: el.chartKind || "bar",
                      title: el.chartTitle || "Chart",
                      data: parseChartContentData(el.content),
                      palette: (CHART_PALETTES[el.chartPalette || "myanmarGold"] || CHART_PALETTES.myanmarGold).colors,
                      darkText: true,
                    }}
                    width={640}
                    height={360}
                  />
                ) : (
                  <div
                    style={{
                      whiteSpace: "pre-wrap",
                      lineHeight: el.kind === "icon" ? 1.1 : 1.45,
                      width: "100%",
                      display: el.kind === "icon" ? "grid" : "block",
                      placeItems: el.kind === "icon" ? "center" : undefined,
                      height: el.kind === "icon" ? "100%" : undefined,
                    }}
                  >
                    {el.content}
                  </div>
                )}
              </div>
            );
          })}
        {(master.footerText || master.showSlideNumbers) && (
          <div className="nf-frame-master-footer">
            <span>{master.footerText}</span>
            <span>{master.showSlideNumbers ? `${slideIndex + 1} / ${deck.slides.length}` : ""}</span>
          </div>
        )}
      </div>
    );
  };

  const hasGroupedSelection = selectedElements.some((e) => Boolean(e.groupId));
  const nextSlide = deck.slides[activeSlideIdx + 1] || null;

  return (
    <section className="nf-frame-studio" aria-label="NekoFrame Presentation Studio">
      {!warnDismissed && (
        <div className="nf-exp-warning-bar" role="note">
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            {isMy ? (
              <>
                <strong>🧪 NekoFrame Pro:</strong> Lossless <strong>.PPTX</strong>, Slide Master, Layers &amp; Presenter View ပါဝင်ပါသည် — အရေးကြီး Slide များကို{" "}
                <strong>Save .PPTX</strong> ဖြင့် ပုံမှန်သိမ်းထားပေးပါ။
              </>
            ) : (
              <>
                <strong>NekoFrame Slides:</strong> Lossless <strong>.PPTX</strong> export with images, charts, speaker notes, Slide Master, and Presenter View.
              </>
            )}
          </span>
          <button type="button" className="icon-btn" onClick={() => setWarnDismissed(true)} aria-label="Dismiss notice">
            <X size={13} />
          </button>
        </div>
      )}

      <header className="nf-dd-toolbar">
        <div className="nf-dd-title">
          <Presentation size={16} style={{ color: "#d97706" }} />
          <strong>NekoFrame</strong>
          <input
            className="nf-suite-title-input"
            value={deck.title}
            onChange={(e) => setDeck((d) => ({ ...d, title: e.target.value }))}
            aria-label="Presentation Title"
          />
          <span className="nf-suite-badge exp">Pro Beta</span>
        </div>

        <div className="nf-dd-controls">
          <button type="button" className="nf-dd-btn" disabled={undoCount === 0} onClick={handleUndo} title="Undo (Ctrl/Cmd+Z)">
            <Undo2 size={13} />
          </button>
          <button type="button" className="nf-dd-btn" disabled={redoCount === 0} onClick={handleRedo} title="Redo (Ctrl/Cmd+Shift+Z)">
            <Redo2 size={13} />
          </button>

          <select
            className="ribbon-select"
            value={deck.theme}
            onChange={(e) => commitDeck((d) => ({ ...d, theme: e.target.value as SlideThemeId }))}
            title="Slide Deck Theme"
          >
            {(Object.entries(SLIDE_THEMES) as [SlideThemeId, SlideThemeSpec][]).map(([id, t]) => (
              <option key={id} value={id}>
                Theme: {t.name}
              </option>
            ))}
          </select>

          <select
            className="ribbon-select"
            value={currentSlide.transition || "none"}
            onChange={(e) =>
              updateCurrentSlide((s) => ({ ...s, transition: e.target.value as SlideTransitionType }))
            }
            title="Slide Transition Effect"
          >
            <option value="none">Trans: None</option>
            <option value="fade">Trans: Fade</option>
            <option value="slide">Trans: Slide</option>
            <option value="push">Trans: Push</option>
            <option value="zoom">Trans: Zoom</option>
          </select>

          <button
            type="button"
            className={`nf-dd-btn ${showBgDrawer ? "active" : ""}`}
            onClick={() => {
              setShowBgDrawer((v) => !v);
              setShowMasterDrawer(false);
              setShowIconPicker(false);
            }}
            title="Custom Gradient Background for this Slide"
          >
            <Palette size={13} /> Bg
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${showMasterDrawer ? "active" : ""}`}
            onClick={() => {
              setShowMasterDrawer((v) => !v);
              setShowBgDrawer(false);
              setShowIconPicker(false);
            }}
            title="Slide Master (Footer, Slide Numbers, Font & Accent)"
          >
            <LayoutTemplate size={13} /> Master
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${showLayersPanel ? "active" : ""}`}
            onClick={() => setShowLayersPanel((v) => !v)}
            title="Toggle Layers Panel (Z-Order, Hide, Lock)"
          >
            <Layers size={13} /> Layers
          </button>

          <button
            type="button"
            className={`nf-dd-btn ${showGuidesOverlay ? "active" : ""}`}
            onClick={() => setShowGuidesOverlay((v) => !v)}
            title="Toggle 2-Sided Symmetry Crosshair"
          >
            <Crosshair size={13} />
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${snapEnabled ? "active" : ""}`}
            onClick={() => setSnapEnabled((v) => !v)}
            title="Magnetic Smart Snap"
          >
            <Magnet size={13} />
          </button>

          <button type="button" className="nf-dd-btn" onClick={() => addElement("heading")}>
            <Type size={13} /> +Heading
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => addElement("text")}>
            +Text
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => addElement("shape")}>
            <Square size={12} /> +Card
          </button>
          <button type="button" className="nf-dd-btn" onClick={() => addElement("chart")}>
            <BarChart3 size={13} /> +Chart
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${showIconPicker ? "active" : ""}`}
            onClick={() => {
              setShowIconPicker((v) => !v);
              setShowBgDrawer(false);
              setShowMasterDrawer(false);
            }}
          >
            <Smile size={13} /> +Icon
          </button>
          <label className="nf-dd-btn" style={{ cursor: "pointer" }}>
            <ImageIcon size={13} /> +Image
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") addElement("image", reader.result);
                };
                reader.readAsDataURL(f);
                e.currentTarget.value = "";
              }}
            />
          </label>

          <label className="nf-dd-btn" style={{ cursor: "pointer" }} title="Open .pptx or .nekoframe.json">
            <Upload size={13} /> Open
            <input
              type="file"
              accept=".pptx,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
                e.currentTarget.value = "";
              }}
            />
          </label>

          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => setShowSaveMenu((v) => !v)}
            title="Save NekoFrame Presentation (.pptx, PDF, .nekoframe.json)"
          >
            <Save size={13} /> Save ▾
          </button>

          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              setPresenterSeconds(0);
              setTimerRunning(true);
              setPresentMode("presenter");
            }}
            title="Open Presenter View (Current + Next Slide + Speaker Notes + Timer)"
          >
            <MonitorPlay size={13} /> Presenter
          </button>
          <button
            type="button"
            className="nf-dd-btn primary"
            onClick={() => setPresentMode("fullscreen")}
          >
            <Play size={13} /> Present
          </button>
          <button type="button" className="nf-dd-btn" onClick={onExit}>
            Word
          </button>
        </div>
      </header>

      {/* Slide Master Drawer */}
      {showMasterDrawer && (
        <div className="nf-frame-pro-drawer">
          <strong>
            <LayoutTemplate size={13} /> Slide Master (Applies to All Slides &amp; PPTX):
          </strong>
          <label className="nf-frame-inline-field">
            Footer:
            <input
              type="text"
              value={master.footerText}
              placeholder="e.g. NekoFolio · Yangon 2026"
              onChange={(e) => updateMaster({ footerText: e.target.value })}
            />
          </label>
          <label className="nf-frame-inline-field">
            Font:
            <select
              className="ribbon-select"
              value={master.fontFamily}
              onChange={(e) => updateMaster({ fontFamily: e.target.value })}
            >
              <option value="Pyidaungsu">Pyidaungsu (Myanmar + EN)</option>
              <option value="Noto Sans Myanmar">Noto Sans Myanmar</option>
              <option value="Padauk">Padauk</option>
              <option value="Inter">Inter</option>
              <option value="Georgia">Georgia Serif</option>
            </select>
          </label>
          <label className="nf-frame-inline-field">
            <input
              type="checkbox"
              checked={master.showSlideNumbers}
              onChange={(e) => updateMaster({ showSlideNumbers: e.target.checked })}
            />
            Slide Numbers
          </label>
          <label className="nf-frame-inline-field">
            Accent:
            <input
              type="color"
              value={master.accentOverride || baseTheme.accent}
              onChange={(e) => updateMaster({ accentOverride: e.target.value })}
            />
          </label>
          {master.accentOverride && (
            <button type="button" className="nf-dd-btn" onClick={() => updateMaster({ accentOverride: "" })}>
              Reset Accent
            </button>
          )}
          <button type="button" className="icon-btn" onClick={() => setShowMasterDrawer(false)}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Custom Gradient Background Drawer */}
      {showBgDrawer && (
        <div className="nf-frame-pro-drawer">
          <strong>
            <Palette size={13} /> Slide Gradient Background:
          </strong>
          {GRADIENT_PRESETS.map((gp) => (
            <button
              key={gp.name}
              type="button"
              className="nf-frame-grad-swatch"
              style={{ background: gp.css }}
              title={gp.name}
              onClick={() =>
                updateCurrentSlide((s) => ({
                  ...s,
                  customBg: gp.css,
                  customBgHex: gp.hex1.replace("#", ""),
                  customBgHex2: gp.hex2.replace("#", ""),
                }))
              }
            >
              {gp.name}
            </button>
          ))}
          <label className="nf-frame-inline-field">
            Stop 1:
            <input
              type="color"
              value={`#${currentSlide.customBgHex || theme.pptxBgHex}`}
              onChange={(e) => {
                const c1 = e.target.value;
                const c2 = `#${currentSlide.customBgHex2 || theme.pptxBgHex}`;
                updateCurrentSlide((s) => ({
                  ...s,
                  customBg: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`,
                  customBgHex: c1.replace("#", ""),
                  customBgHex2: c2.replace("#", ""),
                }));
              }}
            />
          </label>
          <label className="nf-frame-inline-field">
            Stop 2:
            <input
              type="color"
              value={`#${currentSlide.customBgHex2 || theme.pptxBgHex}`}
              onChange={(e) => {
                const c1 = `#${currentSlide.customBgHex || theme.pptxBgHex}`;
                const c2 = e.target.value;
                updateCurrentSlide((s) => ({
                  ...s,
                  customBg: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`,
                  customBgHex: c1.replace("#", ""),
                  customBgHex2: c2.replace("#", ""),
                }));
              }}
            />
          </label>
          {currentSlide.customBg && (
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() =>
                updateCurrentSlide((s) => ({
                  ...s,
                  customBg: undefined,
                  customBgHex: undefined,
                  customBgHex2: undefined,
                }))
              }
            >
              Reset to Theme
            </button>
          )}
          <button type="button" className="icon-btn" onClick={() => setShowBgDrawer(false)}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Icon Picker Drawer */}
      {showIconPicker && (
        <div className="nf-frame-pro-drawer">
          <strong>
            <Smile size={13} /> Insert Slide Icon:
          </strong>
          <div className="nf-frame-icon-grid">
            {QUICK_ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                className="nf-frame-icon-btn"
                onClick={() => addElement("icon", ic)}
              >
                {ic}
              </button>
            ))}
          </div>
          <button type="button" className="icon-btn" onClick={() => setShowIconPicker(false)}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Save Format Picker Bar */}
      {showSaveMenu && (
        <div className="nf-suite-save-drawer">
          <strong>Save NekoFrame Presentation to Local:</strong>
          <button
            type="button"
            className="nf-dd-btn primary"
            onClick={() => {
              void handleExportPptx();
              setShowSaveMenu(false);
            }}
          >
            <Download size={13} /> Lossless PowerPoint (.pptx) — Images, Charts, Notes &amp; Layout
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              handleExportSlidesPdf();
              setShowSaveMenu(false);
            }}
          >
            <Printer size={13} /> Print / Save Slides PDF
          </button>
          <button
            type="button"
            className="nf-dd-btn"
            onClick={() => {
              handleExportNekoFrameJson();
              setShowSaveMenu(false);
            }}
          >
            NekoFrame Project (.nekoframe.json)
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowSaveMenu(false)}>
            <X size={13} />
          </button>
        </div>
      )}

      <div className="nf-frame-body">
        {/* Slide Filmstrip with Layouts & Reordering */}
        <aside className="nf-frame-filmstrip">
          <div className="nf-frame-strip-head">
            <span>
              <Layers size={13} /> Slides ({deck.slides.length})
            </span>
            <select
              className="ribbon-select"
              style={{ maxWidth: 108, fontSize: 11.5 }}
              value=""
              onChange={(e) => {
                const preset = e.target.value as SlideLayoutPreset;
                if (!preset) return;
                const nextSlide = makeSlideFromPreset(preset, deck.slides.length + 1);
                commitDeck((d) => ({ ...d, slides: [...d.slides, nextSlide] }));
                setActiveSlideIdx(deck.slides.length);
              }}
              title="Add New Slide with Layout Preset"
            >
              <option value="">+ Slide ▾</option>
              <option value="title">Title Slide</option>
              <option value="two-col">Two Columns</option>
              <option value="quote">Big Quote</option>
              <option value="kpi">KPI Metrics (3 Cards)</option>
              <option value="blank">Blank Canvas</option>
            </select>
          </div>
          <div className="nf-frame-thumbs">
            {deck.slides.map((sl, idx) => (
              <div
                key={sl.id}
                className={`nf-frame-thumb ${idx === activeSlideIdx ? "active" : ""}`}
                onClick={() => {
                  setActiveSlideIdx(idx);
                  setSelectedElId(null);
                }}
              >
                <div className="nf-frame-thumb-num">
                  Slide {idx + 1} {sl.transition && sl.transition !== "none" ? `· ✨${sl.transition}` : ""}
                </div>
                <div
                  className="nf-frame-thumb-preview"
                  style={{ background: sl.customBg || theme.bg, color: theme.fg }}
                >
                  <strong>
                    {sl.elements.find((e) => e.kind === "heading" || e.kind === "text")?.content?.slice(0, 36) ||
                      sl.title}
                  </strong>
                </div>
                <div className="nf-frame-thumb-acts">
                  <button
                    type="button"
                    className="icon-btn"
                    title="Move Up"
                    disabled={idx === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveSlide(idx, -1);
                    }}
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Move Down"
                    disabled={idx >= deck.slides.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveSlide(idx, 1);
                    }}
                  >
                    <ArrowDown size={11} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Duplicate Slide"
                    onClick={(e) => {
                      e.stopPropagation();
                      const copy: FrameSlide = {
                        ...sl,
                        id: `slide-${Date.now().toString(36)}`,
                        elements: sl.elements.map((el, j) => ({ ...el, id: `${el.id}-c${j}-${Date.now()}` })),
                      };
                      commitDeck((d) => {
                        const next = [...d.slides];
                        next.splice(idx + 1, 0, copy);
                        return { ...d, slides: next };
                      });
                      setActiveSlideIdx(idx + 1);
                    }}
                  >
                    <Copy size={11} />
                  </button>
                  {deck.slides.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Delete Slide"
                      onClick={(e) => {
                        e.stopPropagation();
                        commitDeck((d) => ({
                          ...d,
                          slides: d.slides.filter((_, i) => i !== idx),
                        }));
                        setActiveSlideIdx((cur) => {
                          if (idx < cur) return Math.max(0, cur - 1);
                          return Math.min(cur, Math.max(0, deck.slides.length - 2));
                        });
                        setSelectedElIds([]);
                        setEditingTextId(null);
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Direct-Manipulation Visual Slide Stage */}
        <div className="nf-frame-stage-col">
          {/* Live 2-Sided Symmetry & Selection HUD Bar */}
          <div className="nf-frame-sym-hud">
            <div className="nf-frame-sym-left">
              <Scale size={13} />
              {symmetryInfo ? (
                symmetryInfo.mode === "pair" ? (
                  <>
                    <span className={`nf-frame-sym-badge ${symmetryInfo.lrBalanced ? "balanced" : ""}`}>
                      L: {symmetryInfo.leftMargin}% ⇄ R: {symmetryInfo.rightMargin}% · Gap {symmetryInfo.gap}%{" "}
                      {symmetryInfo.lrBalanced ? "✓ ၂ ဖက်ညီ" : "(မညီသေး)"}
                    </span>
                    <span className={`nf-frame-sym-badge ${symmetryInfo.topAligned ? "balanced" : ""}`}>
                      {symmetryInfo.topAligned ? "✓ Top Aligned" : "Tops Offset"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className={`nf-frame-sym-badge ${symmetryInfo.lrBalanced ? "balanced" : ""}`}>
                      L: {symmetryInfo.leftMargin}% ⇄ R: {symmetryInfo.rightMargin}%{" "}
                      {symmetryInfo.lrBalanced
                        ? "✓ ၂ ဖက်ညီ"
                        : `(Diff ${roundHalf(Math.abs(symmetryInfo.leftMargin - symmetryInfo.rightMargin))}%)`}
                    </span>
                    <span className={`nf-frame-sym-badge ${symmetryInfo.tbBalanced ? "balanced" : ""}`}>
                      T: {symmetryInfo.topMargin}% ⇅ B: {symmetryInfo.bottomMargin}%{" "}
                      {symmetryInfo.tbBalanced ? "✓ အလယ်ညီ" : ""}
                    </span>
                  </>
                )
              ) : (
                <span className="nf-frame-sym-hint">
                  Click to select · <strong>Shift+Click</strong> multi-select / Group ·{" "}
                  <strong>Double-click</strong> to edit text · Arrow keys nudge 1%
                </span>
              )}
            </div>

            {selectedElements.length > 0 && (
              <div className="nf-frame-sym-quick">
                {selectedElements.length >= 2 && (
                  <button type="button" className="nf-dd-btn" onClick={handleGroupSelected} title="Group Selected Objects">
                    <Group size={12} /> Group
                  </button>
                )}
                {hasGroupedSelection && (
                  <button type="button" className="nf-dd-btn" onClick={handleUngroupSelected} title="Ungroup Objects">
                    <Ungroup size={12} /> Ungroup
                  </button>
                )}
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => applyAlignment("center-h")}
                  title="Balance Left & Right margins equally"
                >
                  ⚖️ ၂ ဖက်ညီ (L/R)
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => applyAlignment("center-v")}
                  title="Balance Top & Bottom margins equally"
                >
                  ⇅ အလယ် (T/B)
                </button>
                {selectedElements.length >= 2 && (
                  <button
                    type="button"
                    className="nf-dd-btn primary"
                    onClick={() => applyAlignment("mirror-pair")}
                    title="Auto-arrange selected boxes symmetrically"
                  >
                    ⚖️ Mirror Columns
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="nf-frame-stage-scroll">
            <div
              ref={canvasRef}
              className="nf-frame-canvas-16x9"
              style={{ background: slideBgStyle, color: theme.fg, fontFamily: masterFontStack }}
              onClick={() => {
                setSelectedElIds([]);
                setEditingTextId(null);
              }}
            >
              {/* Symmetry Center Crosshair & Safe Margins */}
              {showGuidesOverlay && (
                <div className="nf-frame-grid-overlay" aria-hidden="true">
                  <div className="nf-frame-grid-safe" />
                  <div className="nf-frame-grid-axis-v" />
                  <div className="nf-frame-grid-axis-h" />
                  <div className="nf-frame-grid-quarter-v" style={{ left: "25%" }} />
                  <div className="nf-frame-grid-quarter-v" style={{ left: "75%" }} />
                </div>
              )}

              {/* Live Visual Left vs Right Margin Bridge */}
              {selectedEl && selectedElements.length === 1 && (
                <>
                  {selectedEl.x > 1 && (
                    <div
                      className={`nf-frame-margin-bridge h ${symmetryInfo?.lrBalanced ? "balanced" : ""}`}
                      style={{
                        left: 0,
                        width: `${selectedEl.x}%`,
                        top: `${selectedEl.y + selectedEl.h / 2}%`,
                      }}
                    >
                      <span>L {roundHalf(selectedEl.x)}%</span>
                    </div>
                  )}
                  {100 - (selectedEl.x + selectedEl.w) > 1 && (
                    <div
                      className={`nf-frame-margin-bridge h ${symmetryInfo?.lrBalanced ? "balanced" : ""}`}
                      style={{
                        left: `${selectedEl.x + selectedEl.w}%`,
                        width: `${Math.max(0, 100 - (selectedEl.x + selectedEl.w))}%`,
                        top: `${selectedEl.y + selectedEl.h / 2}%`,
                      }}
                    >
                      <span>R {roundHalf(100 - (selectedEl.x + selectedEl.w))}%</span>
                    </div>
                  )}
                </>
              )}

              {/* Glowing Magnetic Snap Guide Lines */}
              {activeGuides.map((g, i) =>
                g.axis === "v" ? (
                  <div
                    key={`gv-${i}`}
                    className={`nf-frame-guide-v kind-${g.kind}`}
                    style={{ left: `${g.pos}%` }}
                  >
                    {g.label && <span className="nf-frame-guide-tag">{g.label}</span>}
                  </div>
                ) : (
                  <div
                    key={`gh-${i}`}
                    className={`nf-frame-guide-h kind-${g.kind}`}
                    style={{ top: `${g.pos}%` }}
                  >
                    {g.label && <span className="nf-frame-guide-tag">{g.label}</span>}
                  </div>
                )
              )}

              {currentSlide.elements
                .filter((el) => !el.hidden)
                .map((el) => {
                  const isSel = selectedElIds.includes(el.id);
                  const isPrimarySel = selectedElId === el.id;
                  const isEditingText = editingTextId === el.id;
                  const isTextEditable = el.kind === "heading" || el.kind === "text" || el.kind === "shape";
                  return (
                    <div
                      key={el.id}
                      className={`nf-frame-el kind-${el.kind} ${isSel ? "selected" : ""} ${
                        isSel && selectedElIds.length > 1 ? "multi-selected" : ""
                      } ${el.locked ? "locked" : ""}`}
                      style={{
                        left: `${el.x}%`,
                        top: `${el.y}%`,
                        width: `${el.w}%`,
                        height: `${el.h}%`,
                        fontSize: `${el.fontSize || 18}px`,
                        background: el.bg || (el.kind === "shape" ? theme.cardBg : "transparent"),
                        transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                        borderColor: isSel
                          ? symmetryInfo?.lrBalanced && isPrimarySel
                            ? "#10b981"
                            : theme.accent
                          : el.kind === "shape"
                          ? `${theme.accent}55`
                          : "transparent",
                      }}
                      onPointerDown={(e) => {
                        if (!isEditingText) startDragElement(e, el);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (didDragRef.current) {
                          didDragRef.current = false;
                          return;
                        }
                        if (e.shiftKey) return;
                        if (isPrimarySel && isTextEditable && !el.locked && !isEditingText) {
                          setEditingTextId(el.id);
                        } else if (!isSel) {
                          setSelectedElIds(expandWithGroup(el));
                          setEditingTextId(null);
                        }
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (isTextEditable && !el.locked) {
                          setSelectedElIds([el.id]);
                          setEditingTextId(el.id);
                        }
                      }}
                    >
                      {isSel && (
                        <div
                          className="nf-frame-drag-grip"
                          onPointerDown={(e) => {
                            setEditingTextId(null);
                            startDragElement(e, el);
                          }}
                          title={el.locked ? "Locked layer (unlock in Layers panel)" : "Drag to move"}
                        >
                          {el.locked ? "🔒 Locked" : "⠿ Move"}
                          {el.groupId ? " · Grouped" : ""}
                          {el.rotation ? ` · ${el.rotation}°` : ""}
                        </div>
                      )}

                      {el.kind === "image" ? (
                        <img
                          src={el.content}
                          alt="Slide visual"
                          className="nf-frame-el-img"
                          draggable={false}
                        />
                      ) : el.kind === "chart" ? (
                        <NekoChartPreview
                          config={{
                            kind: el.chartKind || "bar",
                            title: el.chartTitle || "Chart",
                            data: parseChartContentData(el.content),
                            palette: (CHART_PALETTES[el.chartPalette || "myanmarGold"] || CHART_PALETTES.myanmarGold)
                              .colors,
                            darkText: true,
                          }}
                          width={580}
                          height={330}
                        />
                      ) : el.kind === "icon" ? (
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            display: "grid",
                            placeItems: "center",
                            fontSize: `${el.fontSize || 54}px`,
                            lineHeight: 1,
                            userSelect: "none",
                          }}
                        >
                          {el.content}
                        </div>
                      ) : (
                        <textarea
                          ref={isEditingText ? editingTextareaRef : undefined}
                          className="nf-frame-el-textarea"
                          value={el.content}
                          style={{
                            color: el.color || theme.fg,
                            fontSize: `${el.fontSize || 18}px`,
                            fontWeight: (el.bold ?? el.kind === "heading") ? 700 : 400,
                            textAlign: el.align || "left",
                            pointerEvents: isEditingText ? "auto" : "none",
                            userSelect: isEditingText ? "text" : "none",
                          }}
                          onFocus={() => {
                            if (!preEditSnapRef.current) preEditSnapRef.current = deckRef.current;
                          }}
                          onBlur={() => {
                            if (preEditSnapRef.current) {
                              if (preEditSnapRef.current !== deckRef.current) {
                                pushUndoSnapshot(preEditSnapRef.current);
                              }
                              preEditSnapRef.current = null;
                            }
                            if (editingTextId === el.id) setEditingTextId(null);
                          }}
                          onChange={(e) => updateElement(el.id, { content: e.target.value }, false)}
                        />
                      )}

                      {isPrimarySel && !el.locked && (
                        <>
                          <div
                            className="nf-frame-resize-edge-e"
                            onPointerDown={(e) => startResizeElement(e, el, "e")}
                            title="Drag right edge to resize width"
                          />
                          <div
                            className="nf-frame-resize-edge-s"
                            onPointerDown={(e) => startResizeElement(e, el, "s")}
                            title="Drag bottom edge to resize height"
                          />
                          <div
                            className="nf-frame-resize-corner"
                            onPointerDown={(e) => startResizeElement(e, el, "se")}
                            title="Drag corner to resize box"
                          />
                        </>
                      )}
                    </div>
                  );
                })}

              {/* Slide Master Live Footer & Slide Number */}
              {(master.footerText || master.showSlideNumbers) && (
                <div className="nf-frame-master-footer">
                  <span>{master.footerText}</span>
                  <span>{master.showSlideNumbers ? `${activeSlideIdx + 1} / ${deck.slides.length}` : ""}</span>
                </div>
              )}
            </div>
          </div>

          {/* Selected Element Styling, Rotation, Animation, Chart & Symmetry Bar */}
          <div className="nf-frame-bottom-bar">
            {selectedEl ? (
              <div className="nf-frame-el-controls">
                <strong>
                  {selectedElIds.length > 1 ? `${selectedElIds.length} Boxes:` : `${selectedEl.kind.toUpperCase()}:`}
                </strong>

                <div className="nf-frame-align-group" role="group" aria-label="Slide Alignment">
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("left")} title="Align Left">
                    <AlignHorizontalJustifyStart size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("center-h")} title="Center H">
                    <AlignHorizontalJustifyCenter size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("right")} title="Align Right">
                    <AlignHorizontalJustifyEnd size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("top")} title="Align Top">
                    <AlignVerticalJustifyStart size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("center-v")} title="Center V">
                    <AlignVerticalJustifyCenter size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("bottom")} title="Align Bottom">
                    <AlignVerticalJustifyEnd size={12} />
                  </button>
                  {selectedElIds.length >= 2 && (
                    <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("same-size")}>
                      Same Size
                    </button>
                  )}
                </div>

                {/* Rotation Controls */}
                <button
                  type="button"
                  className="nf-dd-btn"
                  disabled={selectedEl.locked}
                  title="Rotate -15°"
                  onClick={() =>
                    updateElement(selectedEl.id, { rotation: ((selectedEl.rotation || 0) - 15 + 360) % 360 })
                  }
                >
                  <RotateCcw size={12} />
                </button>
                <label title="Rotation Angle (degrees)">
                  °
                  <input
                    type="number"
                    min={-180}
                    max={360}
                    step={5}
                    disabled={selectedEl.locked}
                    value={selectedEl.rotation || 0}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      updateElement(selectedEl.id, { rotation: Number.isFinite(v) ? Math.max(-180, Math.min(360, v)) : 0 });
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="nf-dd-btn"
                  disabled={selectedEl.locked}
                  title="Rotate +15°"
                  onClick={() =>
                    updateElement(selectedEl.id, { rotation: ((selectedEl.rotation || 0) + 15) % 360 })
                  }
                >
                  <RotateCw size={12} />
                </button>

                {/* Object Entrance Animation */}
                <label title="Object Entrance Animation">
                  <Sparkles size={11} />
                  <select
                    className="ribbon-select"
                    disabled={selectedEl.locked}
                    value={selectedEl.animation || "none"}
                    onChange={(e) =>
                      updateElement(selectedEl.id, { animation: e.target.value as ElementAnimationType })
                    }
                  >
                    <option value="none">Anim: None</option>
                    <option value="fade-in">Fade In</option>
                    <option value="slide-up">Slide Up</option>
                    <option value="zoom-in">Zoom In</option>
                    <option value="pop">Pop</option>
                  </select>
                </label>

                {/* Chart-Specific Live Data & Type Editor */}
                {selectedEl.kind === "chart" && (
                  <>
                    <select
                      className="ribbon-select"
                      disabled={selectedEl.locked}
                      value={selectedEl.chartKind || "bar"}
                      onChange={(e) =>
                        updateElement(selectedEl.id, { chartKind: e.target.value as NekoChartKind })
                      }
                    >
                      <option value="bar">Bar Chart</option>
                      <option value="line">Line Chart</option>
                      <option value="area">Area Chart</option>
                      <option value="pie">Pie Chart</option>
                      <option value="donut">Donut Chart</option>
                    </select>
                    <select
                      className="ribbon-select"
                      disabled={selectedEl.locked}
                      value={selectedEl.chartPalette || "myanmarGold"}
                      onChange={(e) => updateElement(selectedEl.id, { chartPalette: e.target.value })}
                    >
                      {Object.entries(CHART_PALETTES).map(([k, p]) => (
                        <option key={k} value={k}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="nf-frame-chart-data-input"
                      disabled={selectedEl.locked}
                      value={selectedEl.chartTitle || ""}
                      placeholder="Chart Title"
                      onChange={(e) => updateElement(selectedEl.id, { chartTitle: e.target.value })}
                    />
                    <input
                      className="nf-frame-chart-data-input wide"
                      disabled={selectedEl.locked}
                      value={selectedEl.content}
                      placeholder="Label:Val, Label:Val"
                      title="Edit chart data pairs (Label:Number, Label:Number)"
                      onChange={(e) => updateElement(selectedEl.id, { content: e.target.value })}
                    />
                  </>
                )}

                {/* Text & Icon Formatting + Color/Fill Pickers */}
                {(selectedEl.kind === "heading" || selectedEl.kind === "text" || selectedEl.kind === "shape") && (
                  <>
                    <button
                      type="button"
                      disabled={selectedEl.locked}
                      className={`nf-dd-btn ${editingTextId === selectedEl.id ? "active" : ""}`}
                      onClick={() => setEditingTextId(editingTextId === selectedEl.id ? null : selectedEl.id)}
                    >
                      <Type size={12} /> Text
                    </button>
                    <button
                      type="button"
                      disabled={selectedEl.locked}
                      className={`nf-dd-btn ${(selectedEl.bold ?? selectedEl.kind === "heading") ? "active" : ""}`}
                      onClick={() =>
                        updateElement(selectedEl.id, { bold: !(selectedEl.bold ?? selectedEl.kind === "heading") })
                      }
                    >
                      <Bold size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={selectedEl.locked}
                      className={`nf-dd-btn ${selectedEl.align === "left" ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { align: "left" })}
                    >
                      <AlignLeft size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={selectedEl.locked}
                      className={`nf-dd-btn ${selectedEl.align === "center" ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { align: "center" })}
                    >
                      <AlignCenter size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={selectedEl.locked}
                      className={`nf-dd-btn ${selectedEl.align === "right" ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { align: "right" })}
                    >
                      <AlignRight size={12} />
                    </button>
                    <label title="Text Color">
                      A
                      <input
                        type="color"
                        disabled={selectedEl.locked}
                        value={selectedEl.color || "#0f172a"}
                        onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })}
                        style={{ width: 22, height: 22, padding: 0, border: "none", cursor: "pointer" }}
                      />
                    </label>
                    <label title="Box Fill Color">
                      Bg
                      <input
                        type="color"
                        disabled={selectedEl.locked}
                        value={selectedEl.bg || "#ffffff"}
                        onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value })}
                        style={{ width: 22, height: 22, padding: 0, border: "none", cursor: "pointer" }}
                      />
                    </label>
                  </>
                )}

                {selectedEl.kind !== "image" && selectedEl.kind !== "chart" && (
                  <label>
                    Size
                    <input
                      type="number"
                      min={12}
                      max={110}
                      disabled={selectedEl.locked}
                      value={selectedEl.fontSize || 18}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 8) {
                          updateElement(selectedEl.id, { fontSize: Math.max(10, Math.min(110, v)) });
                        }
                      }}
                    />
                  </label>
                )}

                <label>
                  X%
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={94}
                    disabled={selectedEl.locked}
                    value={selectedEl.x}
                    onChange={(e) => {
                      if (e.target.value.trim() === "") return;
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) {
                        updateElement(selectedEl.id, { x: roundHalf(Math.max(0, Math.min(94, v))) });
                      }
                    }}
                  />
                </label>
                <label>
                  Y%
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={94}
                    disabled={selectedEl.locked}
                    value={selectedEl.y}
                    onChange={(e) => {
                      if (e.target.value.trim() === "") return;
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) {
                        updateElement(selectedEl.id, { y: roundHalf(Math.max(0, Math.min(94, v))) });
                      }
                    }}
                  />
                </label>
                <label>
                  W%
                  <input
                    type="number"
                    step={0.5}
                    min={6}
                    max={100}
                    disabled={selectedEl.locked}
                    value={selectedEl.w}
                    onChange={(e) => {
                      if (e.target.value.trim() === "") return;
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) {
                        updateElement(selectedEl.id, { w: roundHalf(Math.max(6, Math.min(100 - selectedEl.x, v))) });
                      }
                    }}
                  />
                </label>
                <label>
                  H%
                  <input
                    type="number"
                    step={0.5}
                    min={6}
                    max={100}
                    disabled={selectedEl.locked}
                    value={selectedEl.h}
                    onChange={(e) => {
                      if (e.target.value.trim() === "") return;
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) {
                        updateElement(selectedEl.id, { h: roundHalf(Math.max(6, Math.min(100 - selectedEl.y, v))) });
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    const dup: SlideElement = {
                      ...selectedEl,
                      id: `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
                      groupId: undefined,
                      locked: false,
                      x: Math.min(80, selectedEl.x + 4),
                      y: Math.min(80, selectedEl.y + 4),
                    };
                    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, dup] }));
                    setSelectedElId(dup.id);
                  }}
                >
                  <Plus size={12} /> Dup
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  disabled={selectedEl.locked}
                  onClick={() => {
                    const delSet = new Set(selectedElIds);
                    updateCurrentSlide((s) => ({
                      ...s,
                      elements: s.elements.filter((x) => !(delSet.has(x.id) && !x.locked)),
                    }));
                    setSelectedElId(null);
                  }}
                >
                  <Trash2 size={12} /> Remove
                </button>
              </div>
            ) : (
              <div className="nf-frame-notes-row">
                <span>Speaker Notes (exported to PPTX):</span>
                <input
                  value={currentSlide.notes}
                  onFocus={() => {
                    if (!preEditSnapRef.current) preEditSnapRef.current = deckRef.current;
                  }}
                  onBlur={() => {
                    if (preEditSnapRef.current) {
                      if (preEditSnapRef.current !== deckRef.current) {
                        pushUndoSnapshot(preEditSnapRef.current);
                      }
                      preEditSnapRef.current = null;
                    }
                  }}
                  onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }), false)}
                  placeholder="Add presenter notes for this slide… (Visible in Presenter View & saved inside .pptx)"
                />
              </div>
            )}
          </div>
        </div>

        {/* Layers Sidebar Panel (Z-order, Visibility, Lock, Group Badges) */}
        {showLayersPanel && (
          <aside className="nf-frame-layers-panel" aria-label="Slide Layers">
            <div className="nf-frame-strip-head">
              <span>
                <Layers size={13} /> Layers ({currentSlide.elements.length})
              </span>
              <button type="button" className="icon-btn" onClick={() => setShowLayersPanel(false)}>
                <X size={12} />
              </button>
            </div>
            <div className="nf-frame-layers-list">
              {[...currentSlide.elements].reverse().map((el, revIdx) => {
                const realIdx = currentSlide.elements.length - 1 - revIdx;
                const isSel = selectedElIds.includes(el.id);
                const label =
                  el.kind === "image"
                    ? "Image"
                    : el.kind === "chart"
                    ? `Chart · ${el.chartTitle || el.chartKind || "bar"}`
                    : el.kind === "icon"
                    ? `Icon ${el.content}`
                    : (el.content || el.kind).slice(0, 22);
                return (
                  <div
                    key={el.id}
                    className={`nf-frame-layer-row ${isSel ? "active" : ""} ${el.hidden ? "is-hidden" : ""}`}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        setSelectedElIds((prev) =>
                          prev.includes(el.id) ? prev.filter((id) => id !== el.id) : [...prev, el.id]
                        );
                      } else {
                        setSelectedElIds(expandWithGroup(el));
                      }
                    }}
                  >
                    <div className="nf-frame-layer-name">
                      <span className="nf-frame-layer-kind">{el.kind}</span>
                      <span className="nf-frame-layer-title">{label}</span>
                      {el.groupId && <span className="nf-frame-layer-grp">GRP</span>}
                    </div>
                    <div className="nf-frame-layer-acts" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Bring Forward"
                        disabled={realIdx === currentSlide.elements.length - 1}
                        onClick={() => moveLayerOrder(el.id, "forward")}
                      >
                        <ArrowUp size={11} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Send Backward"
                        disabled={realIdx === 0}
                        onClick={() => moveLayerOrder(el.id, "backward")}
                      >
                        <ArrowDown size={11} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title={el.hidden ? "Show Layer" : "Hide Layer"}
                        onClick={() => updateElement(el.id, { hidden: !el.hidden })}
                      >
                        {el.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title={el.locked ? "Unlock Layer" : "Lock Layer"}
                        onClick={() => updateElement(el.id, { locked: !el.locked })}
                      >
                        {el.locked ? <Lock size={11} /> : <Unlock size={11} />}
                      </button>
                    </div>
                  </div>
                );
              })}
              {currentSlide.elements.length === 0 && (
                <p className="muted" style={{ fontSize: 12, padding: 10 }}>
                  No objects on this slide yet.
                </p>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Full-Screen Live Audience Presentation Overlay */}
      {presentMode === "fullscreen" && (
        <div
          className="nf-frame-present-overlay"
          onClick={() => setActiveSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1))}
        >
          {renderStaticSlide(currentSlide, activeSlideIdx, 1.2, true)}

          {showPresenterNotes && currentSlide.notes && (
            <div className="nf-frame-present-notes" onClick={(e) => e.stopPropagation()}>
              <strong>Notes:</strong> {currentSlide.notes}
            </div>
          )}

          <div className="nf-frame-present-hud" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
              disabled={activeSlideIdx === 0}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              Slide {activeSlideIdx + 1} / {deck.slides.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1))}
              disabled={activeSlideIdx >= deck.slides.length - 1}
            >
              <ChevronRight size={16} />
            </button>
            <button type="button" onClick={() => setShowPresenterNotes((v) => !v)}>
              Notes {showPresenterNotes ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPresentMode("presenter");
                setTimerRunning(true);
              }}
            >
              <MonitorPlay size={14} /> Presenter View
            </button>
            <button type="button" onClick={() => setPresentMode("off")} title="Exit Presentation (Esc)">
              <X size={16} /> Exit
            </button>
          </div>
        </div>
      )}

      {/* Split Presenter View Overlay (Current Slide + Next Slide + Speaker Notes + Live Timer) */}
      {presentMode === "presenter" && (
        <div className="nf-presenter-overlay" role="dialog" aria-label="NekoFrame Presenter View">
          <header className="nf-presenter-topbar">
            <div className="nf-presenter-left">
              <MonitorPlay size={16} />
              <strong>Presenter View · {deck.title}</strong>
              <span className="nf-presenter-pill">
                Slide {activeSlideIdx + 1} / {deck.slides.length}
              </span>
            </div>

            <div className="nf-presenter-timer">
              <span className="nf-presenter-clock">{formatTimer(presenterSeconds)}</span>
              <button type="button" className="nf-dd-btn" onClick={() => setTimerRunning((v) => !v)}>
                {timerRunning ? <Pause size={13} /> : <Play size={13} />} {timerRunning ? "Pause" : "Resume"}
              </button>
              <button type="button" className="nf-dd-btn" onClick={() => setPresenterSeconds(0)}>
                Reset
              </button>
            </div>

            <div className="nf-presenter-right">
              <button
                type="button"
                className="nf-dd-btn"
                disabled={activeSlideIdx === 0}
                onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                className="nf-dd-btn primary"
                disabled={activeSlideIdx >= deck.slides.length - 1}
                onClick={() => setActiveSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1))}
              >
                Next <ChevronRight size={14} />
              </button>
              <button type="button" className="nf-dd-btn" onClick={() => setPresentMode("fullscreen")}>
                <Play size={13} /> Audience Fullscreen
              </button>
              <button type="button" className="nf-dd-btn" onClick={() => setPresentMode("off")}>
                <X size={14} /> Exit
              </button>
            </div>
          </header>

          <div className="nf-presenter-grid">
            <div className="nf-presenter-current">
              <div className="nf-presenter-pane-label">Current Slide ({activeSlideIdx + 1})</div>
              <div className="nf-presenter-slide-frame">
                {renderStaticSlide(currentSlide, activeSlideIdx, 0.95, true)}
              </div>
            </div>

            <div className="nf-presenter-side">
              <div className="nf-presenter-next">
                <div className="nf-presenter-pane-label">
                  {nextSlide ? `Next Slide (${activeSlideIdx + 2})` : "End of Deck"}
                </div>
                <div className="nf-presenter-next-frame">
                  {nextSlide ? (
                    renderStaticSlide(nextSlide, activeSlideIdx + 1, 0.55, false)
                  ) : (
                    <div className="nf-presenter-end">🎉 End of Presentation</div>
                  )}
                </div>
              </div>

              <div className="nf-presenter-notes-card">
                <div className="nf-presenter-pane-label">Speaker Notes · တင်ဆက်သူ မှတ်စု</div>
                <textarea
                  className="nf-presenter-notes-editor"
                  value={currentSlide.notes}
                  onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }), false)}
                  placeholder="Write or read your speaker cues here… (Automatically saved to .pptx speaker notes)"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
