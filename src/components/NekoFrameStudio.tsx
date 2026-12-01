import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Play,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Save,
  Square,
  Trash2,
  Type,
  Undo2,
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
import { detectMyanmarEncoding, zawgyiToUnicode } from "../services/myanmarEncoding";
import { emitCuteToast } from "./CuteFeedback";

type SlideThemeId =
  | "lacquer-gold"
  | "editorial-ivory"
  | "transgirl-blossom"
  | "midnight-pitch"
  | "emerald-academic"
  | "bagan-sand";

type SlideLayoutPreset = "title" | "two-col" | "quote" | "kpi" | "blank";

interface SlideElement {
  id: string;
  kind: "heading" | "text" | "shape" | "image";
  x: number; // % 0-100
  y: number; // % 0-100
  w: number; // % 10-96
  h: number; // % 8-90
  content: string;
  fontSize?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  color?: string;
  bg?: string;
}

interface FrameSlide {
  id: string;
  title: string;
  notes: string;
  elements: SlideElement[];
}

interface NekoFrameDeck {
  id: string;
  title: string;
  theme: SlideThemeId;
  slides: FrameSlide[];
}

const SLIDE_THEMES: Record<
  SlideThemeId,
  { name: string; bg: string; fg: string; accent: string; cardBg: string; pptxBgHex: string; pptxFgHex: string }
> = {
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

function makeSlideFromPreset(preset: SlideLayoutPreset, index: number): FrameSlide {
  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  if (preset === "title") {
    return {
      id: `slide-${uid}`,
      title: `Title Slide ${index}`,
      notes: "",
      elements: [
        {
          id: `el-${uid}-1`,
          kind: "heading",
          x: 8,
          y: 26,
          w: 84,
          h: 22,
          content: "Presentation Title · ခေါင်းစဉ်ကြီး",
          fontSize: 36,
          bold: true,
          align: "center",
        },
        {
          id: `el-${uid}-2`,
          kind: "text",
          x: 14,
          y: 52,
          w: 72,
          h: 20,
          content: "Subtitle, Presenter Name & Date · တင်ဆက်သူအမည်နှင့် ရက်စွဲ",
          fontSize: 18,
          align: "center",
        },
      ],
    };
  }
  if (preset === "quote") {
    return {
      id: `slide-${uid}`,
      title: `Quote Slide ${index}`,
      notes: "",
      elements: [
        {
          id: `el-${uid}-1`,
          kind: "shape",
          x: 10,
          y: 20,
          w: 80,
          h: 56,
          content: "“ကောင်းမွန်သော ဒီဇိုင်းသည် ဘာသာစကားတိုင်းကို လှပရှင်းလင်းစွာ ဖော်ပြနိုင်စွမ်း ရှိပါသည်။”\n\n— Speaker Name",
          fontSize: 24,
          align: "center",
        },
      ],
    };
  }
  if (preset === "kpi") {
    return {
      id: `slide-${uid}`,
      title: `KPI Metrics ${index}`,
      notes: "",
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
        },
      ],
    };
  }
  if (preset === "blank") {
    return {
      id: `slide-${uid}`,
      title: `Blank Slide ${index}`,
      notes: "",
      elements: [],
    };
  }
  // two-col default
  return {
    id: `slide-${uid}`,
    title: `Slide ${index}`,
    notes: "",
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
        content: "• အချက် (၁)\n• အချက် (၂)\n• အချက် (၃)",
        fontSize: 17,
      },
    ],
  };
}

const DEFAULT_DECK: NekoFrameDeck = {
  id: "nekoframe-main",
  title: "NekoFrame Presentation",
  theme: "lacquer-gold",
  slides: [
    {
      id: "slide-1",
      title: "Title Slide",
      notes: "Welcome audience and introduce NekoFrame bilingual presentations.",
      elements: [
        {
          id: "el-1",
          kind: "heading",
          x: 8,
          y: 22,
          w: 84,
          h: 22,
          content: "NekoFrame · မြန်မာ-အင်္ဂလိပ် တင်ဆက်မှုစတူဒီယို",
          fontSize: 34,
          bold: true,
        },
        {
          id: "el-2",
          kind: "text",
          x: 8,
          y: 48,
          w: 78,
          h: 24,
          content: "Drag any box directly to reposition, pull its corner to resize, present full-screen, or save as .pptx / PDF / .nekoframe.json.",
          fontSize: 18,
        },
      ],
    },
    makeSlideFromPreset("two-col", 2),
  ],
};

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function exportDeckToPptx(deck: NekoFrameDeck): Promise<Blob> {
  const zip = new JSZip();
  const theme = SLIDE_THEMES[deck.theme] || SLIDE_THEMES["editorial-ivory"];
  const slides = deck.slides.length ? deck.slides : DEFAULT_DECK.slides;
  const SLIDE_W_EMU = 9144000;
  const SLIDE_H_EMU = 5143500;

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join("\n  ")}
</Types>`
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  zip.file(
    "ppt/presentation.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>
    ${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join("\n    ")}
  </p:sldIdLst>
  <p:sldSz cx="${SLIDE_W_EMU}" cy="${SLIDE_H_EMU}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    "ppt/_rels/presentation.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join("\n  ")}
</Relationships>`
  );

  slides.forEach((slide, sIdx) => {
    const shapesXml = slide.elements
      .filter((el) => el.kind !== "image")
      .map((el, eIdx) => {
        const x = Math.round((el.x / 100) * SLIDE_W_EMU);
        const y = Math.round((el.y / 100) * SLIDE_H_EMU);
        const cx = Math.round((el.w / 100) * SLIDE_W_EMU);
        const cy = Math.round((el.h / 100) * SLIDE_H_EMU);
        const sz = Math.round((el.fontSize || (el.kind === "heading" ? 30 : 18)) * 100);
        const boldAttr = el.bold || el.kind === "heading" ? ' b="1"' : "";
        const algnAttr =
          el.align === "center" ? ' algn="ctr"' : el.align === "right" ? ' algn="r"' : "";
        const fillXml =
          el.kind === "shape"
            ? `<a:solidFill><a:srgbClr val="${theme.pptxFgHex}"><a:alpha val="14000"/></a:srgbClr></a:solidFill>`
            : "<a:noFill/>";
        const parasXml = (el.content || "")
          .split("\n")
          .map(
            (line) => `<a:p><a:pPr${algnAttr}/><a:r><a:rPr lang="en-US" sz="${sz}"${boldAttr}><a:solidFill><a:srgbClr val="${theme.pptxFgHex}"/></a:solidFill><a:latin typeface="Pyidaungsu"/><a:cs typeface="Pyidaungsu"/></a:rPr><a:t>${escapeXml(line)}</a:t></a:r></a:p>`
          )
          .join("");
        return `<p:sp>
          <p:nvSpPr><p:cNvPr id="${eIdx + 2}" name="Box ${eIdx + 1}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
            <a:prstGeom prst="${el.kind === "shape" ? "roundRect" : "rect"}"><a:avLst/></a:prstGeom>
            ${fillXml}
          </p:spPr>
          <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${parasXml}</p:txBody>
        </p:sp>`;
      })
      .join("\n");

    zip.file(
      `ppt/slides/slide${sIdx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${theme.pptxBgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
</p:sld>`
    );
  });

  return await zip.generateAsync({ type: "blob" });
}

interface NekoFrameStudioProps {
  onExit: () => void;
}

interface ActiveGuideLine {
  axis: "v" | "h";
  pos: number; // % 0-100
  kind: "center" | "symmetry" | "sibling";
  label?: string;
}

const SNAP_TOL = 1.25;
const roundHalf = (v: number) => Math.round(v * 2) / 2;

export function NekoFrameStudio({ onExit }: NekoFrameStudioProps) {
  const [deck, setDeck] = useState<NekoFrameDeck>(DEFAULT_DECK);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedElIds, setSelectedElIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);
  const [warnDismissed, setWarnDismissed] = useState(false);
  const [showPresenterNotes, setShowPresenterNotes] = useState(false);
  const [showGuidesOverlay, setShowGuidesOverlay] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [activeGuides, setActiveGuides] = useState<ActiveGuideLine[]>([]);

  const selectedElId = selectedElIds.length > 0 ? selectedElIds[selectedElIds.length - 1] : null;
  const setSelectedElId = useCallback((id: string | null) => {
    setSelectedElIds(id ? [id] : []);
    if (!id) setEditingTextId(null);
  }, []);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const undoStackRef = useRef<NekoFrameDeck[]>([]);
  const redoStackRef = useRef<NekoFrameDeck[]>([]);

  useEffect(() => {
    void studioDb.slideDecks
      .get("nekoframe-main")
      .then((rec) => {
        const data = rec?.data as NekoFrameDeck | undefined;
        if (data?.slides?.length) {
          setDeck(data);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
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

  const commitDeck = useCallback((updater: (prev: NekoFrameDeck) => NekoFrameDeck) => {
    setDeck((prev) => {
      undoStackRef.current = [...undoStackRef.current.slice(-24), prev];
      redoStackRef.current = [];
      return updater(prev);
    });
  }, []);

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    setDeck((cur) => {
      redoStackRef.current.push(cur);
      return prev;
    });
  }, []);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    setDeck((cur) => {
      undoStackRef.current.push(cur);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPresenting(false);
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
  const theme = SLIDE_THEMES[deck.theme] || SLIDE_THEMES["lacquer-gold"];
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

  // Precision keyboard nudging (Arrow = 1%, Shift+Arrow = 5%, Alt+Arrow = 0.5%) & Delete/Esc
  useEffect(() => {
    if (presenting) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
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
          elements: s.elements.filter((x) => !delSet.has(x.id)),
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
            selSet.has(x.id)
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
  }, [presenting, selectedElIds, updateCurrentSlide]);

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

      const others = siblings.filter((s) => !movingIds.has(s.id));

      // --- X Axis Snapping ---
      const cx = x + w / 2;
      const right = x + w;
      let snappedX = false;

      // 1. Canvas Center X (50% — Perfect Left/Right Symmetry!)
      if (Math.abs(cx - 50) <= SNAP_TOL) {
        x = roundHalf(50 - w / 2);
        guides.push({ axis: "v", pos: 50, kind: "center", label: "50% Center · ၂ ဖက်ညီ" });
        snappedX = true;
      }

      // 2. Canvas Safe Margins (6% / 94%)
      if (!snappedX && Math.abs(x - 6) <= SNAP_TOL) {
        x = 6;
        guides.push({ axis: "v", pos: 6, kind: "symmetry", label: "L 6%" });
        snappedX = true;
      } else if (!snappedX && Math.abs(right - 94) <= SNAP_TOL) {
        x = roundHalf(94 - w);
        guides.push({ axis: "v", pos: 94, kind: "symmetry", label: "R 6%" });
        snappedX = true;
      }

      // 3. Mirror Symmetry against any sibling (Left margin === Sibling Right margin, or Right margin === Sibling Left margin)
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

      // 4. Sibling Edge/Center X alignment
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

      // --- Y Axis Snapping ---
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

  // Direct Drag-to-Move on the 16:9 Canvas (supports Multi-Select & Smart Snap Guides!)
  const startDragElement = (e: React.PointerEvent<HTMLElement>, el: SlideElement) => {
    if ((e.target as HTMLElement).tagName === "TEXTAREA" && editingTextId === el.id) return;
    e.preventDefault();
    e.stopPropagation();

    const isMulti = e.shiftKey;
    let movingIds: string[];
    if (isMulti) {
      movingIds = selectedElIds.includes(el.id)
        ? selectedElIds.filter((id) => id !== el.id)
        : [...selectedElIds, el.id];
      setSelectedElIds(movingIds);
      return;
    } else if (selectedElIds.includes(el.id) && selectedElIds.length > 1) {
      movingIds = selectedElIds;
    } else {
      movingIds = [el.id];
      setSelectedElIds([el.id]);
    }

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const movingSet = new Set(movingIds);
    const snapshot = currentSlide.elements.map((item) => ({ ...item }));
    const origMap = new Map(snapshot.map((item) => [item.id, { x: item.x, y: item.y }]));
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dxPx = ev.clientX - startX;
      const dyPx = ev.clientY - startY;
      if (!moved && Math.hypot(dxPx, dyPx) < 3) return;
      moved = true;
      const dxPct = (dxPx / rect.width) * 100;
      const dyPct = (dyPx / rect.height) * 100;

      if (movingIds.length === 1) {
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
        setActiveGuides([]);
        updateCurrentSlide(
          (s) => ({
            ...s,
            elements: s.elements.map((item) => {
              const orig = origMap.get(item.id);
              if (!orig || !movingSet.has(item.id)) return item;
              return {
                ...item,
                x: roundHalf(Math.max(0, Math.min(100 - item.w, orig.x + dxPct))),
                y: roundHalf(Math.max(0, Math.min(100 - item.h, orig.y + dyPct))),
              };
            }),
          }),
          false
        );
      }
    };
    const onUp = () => {
      setActiveGuides([]);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // Direct Resize with Edge/Corner support & Symmetry Snapping
  const startResizeElement = (
    e: React.PointerEvent<HTMLDivElement>,
    el: SlideElement,
    mode: "se" | "e" | "s" = "se"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = el.w;
    const origH = el.h;
    const onMove = (ev: PointerEvent) => {
      const dwPct = mode === "s" ? 0 : ((ev.clientX - startX) / rect.width) * 100;
      const dhPct = mode === "e" ? 0 : ((ev.clientY - startY) / rect.height) * 100;
      let nextW = roundHalf(Math.max(10, Math.min(100 - el.x, origW + dwPct)));
      let nextH = roundHalf(Math.max(8, Math.min(100 - el.y, origH + dhPct)));
      const guides: ActiveGuideLine[] = [];

      if (snapEnabled) {
        // Snap right margin equal to left margin (2-sided balance while resizing!)
        const targetBalancedW = 100 - el.x * 2;
        if (mode !== "s" && targetBalancedW >= 10 && Math.abs(nextW - targetBalancedW) <= SNAP_TOL) {
          nextW = roundHalf(targetBalancedW);
          guides.push({ axis: "v", pos: 50, kind: "center", label: `Balanced ${el.x}% | ${el.x}%` });
        }
        // Snap bottom margin equal to top margin
        const targetBalancedH = 100 - el.y * 2;
        if (mode !== "e" && targetBalancedH >= 8 && Math.abs(nextH - targetBalancedH) <= SNAP_TOL) {
          nextH = roundHalf(targetBalancedH);
          guides.push({ axis: "h", pos: 50, kind: "center", label: `Balanced T/B ${el.y}%` });
        }
      }

      setActiveGuides(guides);
      updateElement(el.id, { w: nextW, h: nextH }, false);
    };
    const onUp = () => {
      setActiveGuides([]);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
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
          elements: s.elements.map((item) => (posById.has(item.id) ? { ...item, ...posById.get(item.id) } : item)),
        };
      }
      if (action === "same-size" && selectedEl) {
        return {
          ...s,
          elements: s.elements.map((item) =>
            selSet.has(item.id) ? { ...item, w: selectedEl.w, h: selectedEl.h } : item
          ),
        };
      }
      return {
        ...s,
        elements: s.elements.map((item) => {
          if (!selSet.has(item.id)) return item;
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

  // Compute live 2-sided symmetry metrics for selected box (or pair!)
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
      x: 12,
      y: kind === "heading" ? 12 : 34,
      w: kind === "image" ? 42 : 76,
      h: kind === "heading" ? 16 : 32,
      content:
        content ??
        (kind === "heading"
          ? "Slide Heading · ခေါင်းစဉ်"
          : kind === "shape"
          ? "Highlight Card Content"
          : "Edit slide text here…"),
      fontSize: kind === "heading" ? 28 : 17,
      bold: kind === "heading",
    };
    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
    setSelectedElId(el.id);
  };

  const handleImportFile = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(await file.text()) as NekoFrameDeck;
        if (parsed?.slides?.length) {
          commitDeck(() => ({ ...parsed, id: "nekoframe-main" }));
          setActiveSlideIdx(0);
          emitCuteToast("success", `Opened NekoFrame project "${parsed.title}" ✓`);
          return;
        }
      }
      const zip = await JSZip.loadAsync(file);
      const slidePaths = Object.keys(zip.files)
        .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
        .sort((a, b) => Number(/\d+/.exec(a)?.[0] || 0) - Number(/\d+/.exec(b)?.[0] || 0));
      if (slidePaths.length === 0) {
        emitCuteToast("info", "No slides found inside .pptx file");
        return;
      }
      const importedSlides: FrameSlide[] = [];
      let convertedZawgyi = false;
      for (let i = 0; i < slidePaths.length; i++) {
        const xml = await zip.files[slidePaths[i]].async("string");
        const parser = new DOMParser();
        const doc = parser.parseFromString(xml, "application/xml");
        const texts = Array.from(doc.getElementsByTagName("a:t"))
          .map((n) => n.textContent || "")
          .filter(Boolean);
        let fullText = texts.join("\n").trim();
        if (detectMyanmarEncoding(fullText).encoding === "zawgyi") {
          fullText = zawgyiToUnicode(fullText);
          convertedZawgyi = true;
        }
        const lines = fullText.split("\n").filter(Boolean);
        importedSlides.push({
          id: `imp-${Date.now()}-${i}`,
          title: lines[0]?.slice(0, 32) || `Slide ${i + 1}`,
          notes: "",
          elements: [
            {
              id: `imp-h-${i}`,
              kind: "heading",
              x: 8,
              y: 12,
              w: 84,
              h: 18,
              content: lines[0] || `Slide ${i + 1}`,
              fontSize: 28,
              bold: true,
            },
            ...(lines.length > 1
              ? [
                  {
                    id: `imp-b-${i}`,
                    kind: "text" as const,
                    x: 8,
                    y: 34,
                    w: 84,
                    h: 52,
                    content: lines.slice(1).join("\n"),
                    fontSize: 17,
                  },
                ]
              : []),
          ],
        });
      }
      commitDeck((prev) => ({
        ...prev,
        title: file.name.replace(/\.pptx$/i, ""),
        slides: importedSlides,
      }));
      setActiveSlideIdx(0);
      emitCuteToast(
        "success",
        convertedZawgyi
          ? `Imported ${importedSlides.length} slides + Zawgyi → Unicode ✓`
          : `Imported ${importedSlides.length} slides from "${file.name}" ✓`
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
      const blob = await exportDeckToPptx(deck);
      triggerDownload(blob, `${(deck.title || "nekoframe").replace(/\s+/g, "-")}.pptx`);
      emitCuteToast("success", "Saved PowerPoint (.pptx) presentation to Local ✓");
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "PPTX export failed");
    }
  }, [deck]);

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
      .map(
        (sl) => `<section class="print-slide" style="background:${theme.bg};color:${theme.fg}">
          ${sl.elements
            .map((el) => {
              const style = `left:${el.x}%;top:${el.y}%;width:${el.w}%;height:${el.h}%;font-size:${el.fontSize || 18}px;font-weight:${el.bold || el.kind === "heading" ? 700 : 400};text-align:${el.align || "left"};background:${el.kind === "shape" ? theme.cardBg : "transparent"}`;
              if (el.kind === "image") {
                return `<div class="el" style="${style}"><img src="${el.content}" /></div>`;
              }
              return `<div class="el" style="${style}">${escapeXml(el.content).replace(/\n/g, "<br/>")}</div>`;
            })
            .join("")}
        </section>`
      )
      .join("");
    w.document.write(`<!doctype html><html><head><title>${escapeXml(deck.title)}</title>
      <style>
        @page { size: landscape; margin: 0; }
        body { margin: 0; font-family: "Pyidaungsu","Noto Sans Myanmar",system-ui,sans-serif; background:#111; }
        .print-slide { position:relative; width:100vw; height:100vh; page-break-after:always; overflow:hidden; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .el { position:absolute; padding:12px; box-sizing:border-box; border-radius:10px; line-height:1.45; }
        .el img { width:100%; height:100%; object-fit:contain; }
      </style></head><body>${slidesHtml}<script>setTimeout(()=>window.print(),350);</script></body></html>`);
    w.document.close();
  }, [deck, theme]);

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

  return (
    <section className="nf-frame-studio" aria-label="NekoFrame Presentation Studio">
      {/* Honest Early Experimental Preview Warning Banner */}
      {!warnDismissed && (
        <div className="nf-exp-warning-bar" role="note">
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            <strong>🧪 NekoFrame · စမ်းသပ်အဆင့် (Early Experimental Preview):</strong>{" "}
            NekoFrame သည် ယခုမှ စတင်စမ်းသပ်တည်ဆောက်နေဆဲဖြစ်ပြီး NekoFolio (Word Studio) လောက်တောင် အပြည့်အစုံ အဆင်မပြေသေးပါ — အရေးကြီး Slide များကို{" "}
            <strong>Save .PPTX / .nekoframe.json</strong> ဖြင့် စက်ထဲသို့ ပုံမှန်သိမ်းထားပေးပါ။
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
          <span className="nf-suite-badge exp">Experimental</span>
        </div>

        <div className="nf-dd-controls">
          <button type="button" className="nf-dd-btn" onClick={handleUndo} title="Undo">
            <Undo2 size={13} />
          </button>
          <button type="button" className="nf-dd-btn" onClick={handleRedo} title="Redo">
            <Redo2 size={13} />
          </button>

          <select
            className="ribbon-select"
            value={deck.theme}
            onChange={(e) => commitDeck((d) => ({ ...d, theme: e.target.value as SlideThemeId }))}
            title="Slide Deck Theme"
          >
            {(Object.entries(SLIDE_THEMES) as [SlideThemeId, typeof theme][]).map(([id, t]) => (
              <option key={id} value={id}>
                Theme: {t.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`nf-dd-btn ${showGuidesOverlay ? "active" : ""}`}
            onClick={() => setShowGuidesOverlay((v) => !v)}
            title="Toggle 2-Sided Symmetry Center Crosshair & Rule Grid"
          >
            <Crosshair size={13} /> Guides
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${snapEnabled ? "active" : ""}`}
            onClick={() => setSnapEnabled((v) => !v)}
            title="Magnetic Smart Snap & Symmetry Guides"
          >
            <Magnet size={13} /> Snap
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
            <Save size={13} /> Save As ▾
          </button>

          <button type="button" className="nf-dd-btn primary" onClick={() => setPresenting(true)}>
            <Play size={13} /> Present
          </button>
          <button type="button" className="nf-dd-btn" onClick={onExit}>
            Word
          </button>
        </div>
      </header>

      {/* Context-Aware NekoFrame Save Format Picker Bar */}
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
            <Download size={13} /> PowerPoint (.pptx)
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
                <div className="nf-frame-thumb-num">Slide {idx + 1}</div>
                <div className="nf-frame-thumb-preview" style={{ background: theme.bg, color: theme.fg }}>
                  <strong>{sl.elements[0]?.content?.slice(0, 36) || sl.title}</strong>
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
                        setActiveSlideIdx((cur) => Math.max(0, cur - 1));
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
                      {symmetryInfo.lrBalanced ? "✓ ၂ ဖက်ညီ" : `(Diff ${roundHalf(Math.abs(symmetryInfo.leftMargin - symmetryInfo.rightMargin))}%)`}
                    </span>
                    <span className={`nf-frame-sym-badge ${symmetryInfo.tbBalanced ? "balanced" : ""}`}>
                      T: {symmetryInfo.topMargin}% ⇅ B: {symmetryInfo.bottomMargin}%{" "}
                      {symmetryInfo.tbBalanced ? "✓ အလယ်ညီ" : ""}
                    </span>
                  </>
                )
              ) : (
                <span className="nf-frame-sym-hint">
                  Click any box to select · <strong>Shift+Click</strong> multi-select · <strong>Double-click</strong> to edit text · Arrow keys nudge 1%
                </span>
              )}
            </div>

            {selectedElements.length > 0 && (
              <div className="nf-frame-sym-quick">
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => applyAlignment("center-h")}
                  title="Balance Left & Right margins equally (၂ ဖက်ညီအောင်ချိန်)"
                >
                  ⚖️ ၂ ဖက်ညီ (L/R)
                </button>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => applyAlignment("center-v")}
                  title="Balance Top & Bottom margins equally (အပေါ်အောက်ညီအောင်ချိန်)"
                >
                  ⇅ အလယ် (T/B)
                </button>
                {selectedElements.length >= 2 && (
                  <button
                    type="button"
                    className="nf-dd-btn primary"
                    onClick={() => applyAlignment("mirror-pair")}
                    title="Auto-arrange selected boxes symmetrically across Left & Right"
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
              style={{ background: theme.bg, color: theme.fg }}
              onClick={() => {
                setSelectedElIds([]);
                setEditingTextId(null);
              }}
            >
              {/* Optional Subtle 2-Sided Symmetry Center Crosshair & Rule Grid */}
              {showGuidesOverlay && (
                <div className="nf-frame-grid-overlay" aria-hidden="true">
                  <div className="nf-frame-grid-safe" />
                  <div className="nf-frame-grid-axis-v" />
                  <div className="nf-frame-grid-axis-h" />
                  <div className="nf-frame-grid-quarter-v" style={{ left: "25%" }} />
                  <div className="nf-frame-grid-quarter-v" style={{ left: "75%" }} />
                </div>
              )}

              {/* Live Visual Left vs Right Margin Bridge on Canvas for Selected Element */}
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

              {/* Live Glowing Magnetic Snap Guide Lines */}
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

              {currentSlide.elements.map((el) => {
                const isSel = selectedElIds.includes(el.id);
                const isPrimarySel = selectedElId === el.id;
                const isEditingText = editingTextId === el.id;
                return (
                  <div
                    key={el.id}
                    className={`nf-frame-el kind-${el.kind} ${isSel ? "selected" : ""} ${
                      isSel && selectedElIds.length > 1 ? "multi-selected" : ""
                    }`}
                    style={{
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${el.w}%`,
                      height: `${el.h}%`,
                      fontSize: `${el.fontSize || 18}px`,
                      background: el.kind === "shape" ? theme.cardBg : "transparent",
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
                      if (e.shiftKey) return; // handled in pointerDown
                      if (isPrimarySel && el.kind !== "image" && !isEditingText) {
                        setEditingTextId(el.id);
                      } else if (!isSel) {
                        setSelectedElIds([el.id]);
                        setEditingTextId(null);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (el.kind !== "image") {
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
                        title="Drag to move box · Double-click box to type"
                      >
                        ⠿ Move {isEditingText ? "(Typing)" : ""}
                      </div>
                    )}
                    {el.kind === "image" ? (
                      <img
                        src={el.content}
                        alt="Slide visual"
                        className="nf-frame-el-img"
                        draggable={false}
                      />
                    ) : (
                      <textarea
                        className="nf-frame-el-textarea"
                        value={el.content}
                        autoFocus={isEditingText}
                        style={{
                          color: theme.fg,
                          fontSize: `${el.fontSize || 18}px`,
                          fontWeight: el.bold || el.kind === "heading" ? 700 : 400,
                          textAlign: el.align || "left",
                          pointerEvents: isEditingText ? "auto" : "none",
                          userSelect: isEditingText ? "text" : "none",
                        }}
                        onBlur={() => {
                          if (editingTextId === el.id) setEditingTextId(null);
                        }}
                        onChange={(e) => updateElement(el.id, { content: e.target.value }, false)}
                      />
                    )}
                    {isPrimarySel && (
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
            </div>
          </div>

          {/* Selected Element Styling, Alignment & 2-Sided Symmetry Bar */}
          <div className="nf-frame-bottom-bar">
            {selectedEl ? (
              <div className="nf-frame-el-controls">
                <strong>
                  {selectedElIds.length > 1 ? `${selectedElIds.length} Boxes:` : "Box:"}
                </strong>

                {/* Precision Alignment Buttons */}
                <div className="nf-frame-align-group" role="group" aria-label="Slide Alignment">
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("left")} title="Align Left Margin (6%)">
                    <AlignHorizontalJustifyStart size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("center-h")} title="Center Horizontally (၂ ဖက်ညီ)">
                    <AlignHorizontalJustifyCenter size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("right")} title="Align Right Margin (6%)">
                    <AlignHorizontalJustifyEnd size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("top")} title="Align Top Margin (8%)">
                    <AlignVerticalJustifyStart size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("center-v")} title="Center Vertically (အပေါ်အောက်ညီ)">
                    <AlignVerticalJustifyCenter size={12} />
                  </button>
                  <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("bottom")} title="Align Bottom Margin (8%)">
                    <AlignVerticalJustifyEnd size={12} />
                  </button>
                  {selectedElIds.length >= 2 && (
                    <button type="button" className="nf-dd-btn" onClick={() => applyAlignment("same-size")} title="Match Width & Height of Selected Boxes">
                      Same Size
                    </button>
                  )}
                </div>

                {selectedEl.kind !== "image" && (
                  <>
                    <button
                      type="button"
                      className={`nf-dd-btn ${editingTextId === selectedEl.id ? "active" : ""}`}
                      onClick={() => setEditingTextId(editingTextId === selectedEl.id ? null : selectedEl.id)}
                      title="Edit text inside this box"
                    >
                      <Type size={12} /> Text
                    </button>
                    <button
                      type="button"
                      className={`nf-dd-btn ${selectedEl.bold ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold })}
                      title="Bold"
                    >
                      <Bold size={12} />
                    </button>
                    <button
                      type="button"
                      className={`nf-dd-btn ${selectedEl.align === "left" ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { align: "left" })}
                    >
                      <AlignLeft size={12} />
                    </button>
                    <button
                      type="button"
                      className={`nf-dd-btn ${selectedEl.align === "center" ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { align: "center" })}
                    >
                      <AlignCenter size={12} />
                    </button>
                    <button
                      type="button"
                      className={`nf-dd-btn ${selectedEl.align === "right" ? "active" : ""}`}
                      onClick={() => updateElement(selectedEl.id, { align: "right" })}
                    >
                      <AlignRight size={12} />
                    </button>
                    <label>
                      Size
                      <input
                        type="number"
                        min={12}
                        max={72}
                        value={selectedEl.fontSize || 18}
                        onChange={(e) => updateElement(selectedEl.id, { fontSize: Number(e.target.value) })}
                      />
                    </label>
                  </>
                )}
                <label>
                  X%
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={90}
                    value={selectedEl.x}
                    onChange={(e) => updateElement(selectedEl.id, { x: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Y%
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={90}
                    value={selectedEl.y}
                    onChange={(e) => updateElement(selectedEl.id, { y: Number(e.target.value) })}
                  />
                </label>
                <label>
                  W%
                  <input
                    type="number"
                    step={0.5}
                    min={10}
                    max={96}
                    value={selectedEl.w}
                    onChange={(e) => updateElement(selectedEl.id, { w: Number(e.target.value) })}
                  />
                </label>
                <label>
                  H%
                  <input
                    type="number"
                    step={0.5}
                    min={8}
                    max={90}
                    value={selectedEl.h}
                    onChange={(e) => updateElement(selectedEl.id, { h: Number(e.target.value) })}
                  />
                </label>
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    const dup: SlideElement = {
                      ...selectedEl,
                      id: `el-${Date.now().toString(36)}`,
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
                  onClick={() => {
                    const delSet = new Set(selectedElIds);
                    updateCurrentSlide((s) => ({
                      ...s,
                      elements: s.elements.filter((x) => !delSet.has(x.id)),
                    }));
                    setSelectedElId(null);
                  }}
                >
                  <Trash2 size={12} /> Remove
                </button>
              </div>
            ) : (
              <div className="nf-frame-notes-row">
                <span>Speaker Notes:</span>
                <input
                  value={currentSlide.notes}
                  onChange={(e) => updateCurrentSlide((s) => ({ ...s, notes: e.target.value }), false)}
                  placeholder="Add presenter notes for this slide… (Click any box to select & check 2-sided symmetry)"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen Live Presentation Overlay */}
      {presenting && (
        <div
          className="nf-frame-present-overlay"
          onClick={() => setActiveSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1))}
        >
          <div className="nf-frame-present-slide" style={{ background: theme.bg, color: theme.fg }}>
            {currentSlide.elements.map((el) => (
              <div
                key={el.id}
                className={`nf-frame-el kind-${el.kind} present-only`}
                style={{
                  left: `${el.x}%`,
                  top: `${el.y}%`,
                  width: `${el.w}%`,
                  height: `${el.h}%`,
                  fontSize: `${(el.fontSize || 18) * 1.2}px`,
                  fontWeight: el.bold || el.kind === "heading" ? 700 : 400,
                  textAlign: el.align || "left",
                  background: el.kind === "shape" ? theme.cardBg : "transparent",
                }}
              >
                {el.kind === "image" ? (
                  <img src={el.content} alt="Slide visual" className="nf-frame-el-img" />
                ) : (
                  <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{el.content}</div>
                )}
              </div>
            ))}
          </div>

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
            <button type="button" onClick={() => setPresenting(false)} title="Exit Presentation (Esc)">
              <X size={16} /> Exit
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
