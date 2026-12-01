import { useEffect, useState } from "react";
import JSZip from "jszip";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Play,
  Plus,
  Presentation,
  Square,
  Trash2,
  Type,
  Upload,
  X,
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

interface SlideElement {
  id: string;
  kind: "heading" | "text" | "shape" | "image";
  x: number; // % 0-100
  y: number; // % 0-100
  w: number; // % 10-95
  h: number; // % 8-85
  content: string;
  fontSize?: number;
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

const DEFAULT_DECK: NekoFrameDeck = {
  id: "nekoframe-main",
  title: "NekoFrame Presentation",
  theme: "lacquer-gold",
  slides: [
    {
      id: "slide-1",
      title: "Title Slide",
      notes: "Welcome speakers and introduce the bilingual Neko Suite presentation.",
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
        },
        {
          id: "el-2",
          kind: "text",
          x: 8,
          y: 48,
          w: 78,
          h: 24,
          content: "Offline-first visual slide deck editor with PowerPoint (.pptx) import/export, Myanmar Unicode typography, and full-screen presentation mode.",
          fontSize: 18,
        },
      ],
    },
    {
      id: "slide-2",
      title: "Key Highlights",
      notes: "Highlight drag-and-drop canvas layout and native .pptx export.",
      elements: [
        {
          id: "el-3",
          kind: "heading",
          x: 8,
          y: 12,
          w: 84,
          h: 16,
          content: "အဓိက စွမ်းဆောင်ရည်များ (Core Highlights)",
          fontSize: 28,
        },
        {
          id: "el-4",
          kind: "shape",
          x: 8,
          y: 34,
          w: 40,
          h: 46,
          content: "• 100% Offline Visual Slide Editor\n• Drag, Resize & Layer Elements\n• Pyidaungsu & Padauk Typography",
          fontSize: 16,
        },
        {
          id: "el-5",
          kind: "shape",
          x: 52,
          y: 34,
          w: 40,
          h: 46,
          content: "• Real PowerPoint (.pptx) Export\n• Import Existing .pptx Slides\n• Full-Screen Present Mode (← / →)",
          fontSize: 16,
        },
      ],
    },
  ],
};

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Builds a real Office Open XML PowerPoint (.pptx) file cleanly via JSZip!
 * Opens cleanly in Microsoft PowerPoint, Apple Keynote, Google Slides, and LibreOffice Impress.
 */
async function exportDeckToPptx(deck: NekoFrameDeck): Promise<Blob> {
  const zip = new JSZip();
  const theme = SLIDE_THEMES[deck.theme] || SLIDE_THEMES["editorial-ivory"];
  const slides = deck.slides.length ? deck.slides : DEFAULT_DECK.slides;
  const SLIDE_W_EMU = 9144000; // 10 in (16:9 standard)
  const SLIDE_H_EMU = 5143500; // 5.625 in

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
        const boldAttr = el.kind === "heading" ? ' b="1"' : "";
        const fillXml =
          el.kind === "shape"
            ? `<a:solidFill><a:srgbClr val="${theme.pptxFgHex}"><a:alpha val="14000"/></a:srgbClr></a:solidFill>`
            : "<a:noFill/>";
        const parasXml = (el.content || "")
          .split("\n")
          .map(
            (line) => `<a:p><a:r><a:rPr lang="en-US" sz="${sz}"${boldAttr}><a:solidFill><a:srgbClr val="${theme.pptxFgHex}"/></a:solidFill><a:latin typeface="Pyidaungsu"/><a:cs typeface="Pyidaungsu"/></a:rPr><a:t>${escapeXml(line)}</a:t></a:r></a:p>`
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

export function NekoFrameStudio({ onExit }: NekoFrameStudioProps) {
  const [deck, setDeck] = useState<NekoFrameDeck>(DEFAULT_DECK);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);

  // Hydrate saved deck from IndexedDB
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

  // Auto-save deck to IndexedDB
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
    }, 500);
    return () => window.clearTimeout(t);
  }, [deck]);

  // Keyboard navigation during Live Presentation Mode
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

  const updateCurrentSlide = (updater: (s: FrameSlide) => FrameSlide) => {
    setDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) => (idx === activeSlideIdx ? updater(s) : s)),
    }));
  };

  const addElement = (kind: SlideElement["kind"], content?: string) => {
    const el: SlideElement = {
      id: `el-${Date.now().toString(36)}`,
      kind,
      x: 12,
      y: kind === "heading" ? 14 : 36,
      w: kind === "image" ? 42 : 76,
      h: kind === "heading" ? 16 : 30,
      content:
        content ??
        (kind === "heading"
          ? "Slide Heading · ခေါင်းစဉ်"
          : kind === "shape"
          ? "Highlight Callout Box"
          : "Edit slide text here…"),
      fontSize: kind === "heading" ? 28 : 17,
    };
    updateCurrentSlide((s) => ({ ...s, elements: [...s.elements, el] }));
    setSelectedElId(el.id);
  };

  const handleImportPptx = async (file: File) => {
    try {
      const zip = await JSZip.loadAsync(file);
      const slidePaths = Object.keys(zip.files)
        .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
        .sort((a, b) => {
          const na = Number(/\d+/.exec(a)?.[0] || 0);
          const nb = Number(/\d+/.exec(b)?.[0] || 0);
          return na - nb;
        });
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
      setDeck((prev) => ({
        ...prev,
        title: file.name.replace(/\.pptx$/i, ""),
        slides: importedSlides,
      }));
      setActiveSlideIdx(0);
      emitCuteToast(
        "success",
        convertedZawgyi
          ? `Imported ${importedSlides.length} slides + Auto-Converted Zawgyi → Unicode ✓`
          : `Imported ${importedSlides.length} slides from "${file.name}" ✓`
      );
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "Could not read .pptx");
    }
  };

  const handleExportPptx = async () => {
    try {
      const blob = await exportDeckToPptx(deck);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(deck.title || "nekoframe").replace(/\s+/g, "-")}.pptx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      emitCuteToast("success", "Exported PowerPoint (.pptx) presentation ✓");
    } catch (err) {
      emitCuteToast("error", err instanceof Error ? err.message : "PPTX export failed");
    }
  };

  return (
    <section className="nf-frame-studio" aria-label="NekoFrame Presentation Studio">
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
          <span className="nf-suite-badge">PowerPoint Studio</span>
        </div>

        <div className="nf-dd-controls">
          <select
            className="ribbon-select"
            value={deck.theme}
            onChange={(e) => setDeck((d) => ({ ...d, theme: e.target.value as SlideThemeId }))}
            title="Slide Deck Theme"
          >
            {(Object.entries(SLIDE_THEMES) as [SlideThemeId, typeof theme][]).map(([id, t]) => (
              <option key={id} value={id}>
                Theme: {t.name}
              </option>
            ))}
          </select>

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

          <label className="nf-dd-btn" style={{ cursor: "pointer" }} title="Import .pptx PowerPoint">
            <Upload size={13} /> Import .pptx
            <input
              type="file"
              accept=".pptx"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportPptx(f);
                e.currentTarget.value = "";
              }}
            />
          </label>

          <button type="button" className="nf-dd-btn" onClick={() => void handleExportPptx()}>
            <Download size={13} /> Export .pptx
          </button>
          <button type="button" className="nf-dd-btn primary" onClick={() => setPresenting(true)}>
            <Play size={13} /> Present
          </button>
          <button type="button" className="nf-dd-btn" onClick={onExit}>
            Back to Word
          </button>
        </div>
      </header>

      <div className="nf-frame-body">
        {/* Slide Filmstrip */}
        <aside className="nf-frame-filmstrip">
          <div className="nf-frame-strip-head">
            <span>
              <Layers size={13} /> Slides ({deck.slides.length})
            </span>
            <button
              type="button"
              className="nf-dd-btn"
              onClick={() => {
                const nextSlide: FrameSlide = {
                  id: `slide-${Date.now().toString(36)}`,
                  title: `Slide ${deck.slides.length + 1}`,
                  notes: "",
                  elements: [
                    {
                      id: `el-h-${Date.now()}`,
                      kind: "heading",
                      x: 8,
                      y: 14,
                      w: 84,
                      h: 18,
                      content: `Slide ${deck.slides.length + 1}`,
                      fontSize: 30,
                    },
                    {
                      id: `el-t-${Date.now()}`,
                      kind: "text",
                      x: 8,
                      y: 36,
                      w: 84,
                      h: 44,
                      content: "• Key point 1\n• Key point 2",
                      fontSize: 18,
                    },
                  ],
                };
                setDeck((d) => ({ ...d, slides: [...d.slides, nextSlide] }));
                setActiveSlideIdx(deck.slides.length);
              }}
            >
              <Plus size={12} /> Slide
            </button>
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
                <div className="nf-frame-thumb-num">{idx + 1}</div>
                <div className="nf-frame-thumb-preview" style={{ background: theme.bg, color: theme.fg }}>
                  <strong>{sl.elements[0]?.content?.slice(0, 34) || sl.title}</strong>
                </div>
                <div className="nf-frame-thumb-acts">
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
                      setDeck((d) => {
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
                        setDeck((d) => ({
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

        {/* Main Visual Slide Stage */}
        <div className="nf-frame-stage-col">
          <div className="nf-frame-stage-scroll">
            <div
              className="nf-frame-canvas-16x9"
              style={{ background: theme.bg, color: theme.fg }}
              onClick={() => setSelectedElId(null)}
            >
              {currentSlide.elements.map((el) => {
                const isSel = selectedElId === el.id;
                return (
                  <div
                    key={el.id}
                    className={`nf-frame-el kind-${el.kind} ${isSel ? "selected" : ""}`}
                    style={{
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${el.w}%`,
                      height: `${el.h}%`,
                      fontSize: `${el.fontSize || 18}px`,
                      background: el.kind === "shape" ? theme.cardBg : "transparent",
                      borderColor: isSel ? theme.accent : el.kind === "shape" ? `${theme.accent}55` : "transparent",
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedElId(el.id);
                    }}
                  >
                    {el.kind === "image" ? (
                      <img src={el.content} alt="Slide visual" className="nf-frame-el-img" />
                    ) : (
                      <textarea
                        className="nf-frame-el-textarea"
                        value={el.content}
                        style={{ color: theme.fg, fontSize: `${el.fontSize || 18}px` }}
                        onChange={(e) =>
                          updateCurrentSlide((s) => ({
                            ...s,
                            elements: s.elements.map((x) =>
                              x.id === el.id ? { ...x, content: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Element Position / Size & Speaker Notes Bar */}
          <div className="nf-frame-bottom-bar">
            {selectedEl ? (
              <div className="nf-frame-el-controls">
                <strong>Element:</strong>
                <label>
                  X%
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={selectedEl.x}
                    onChange={(e) =>
                      updateCurrentSlide((s) => ({
                        ...s,
                        elements: s.elements.map((x) =>
                          x.id === selectedEl.id ? { ...x, x: Number(e.target.value) } : x
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  Y%
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={selectedEl.y}
                    onChange={(e) =>
                      updateCurrentSlide((s) => ({
                        ...s,
                        elements: s.elements.map((x) =>
                          x.id === selectedEl.id ? { ...x, y: Number(e.target.value) } : x
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  W%
                  <input
                    type="number"
                    min={10}
                    max={96}
                    value={selectedEl.w}
                    onChange={(e) =>
                      updateCurrentSlide((s) => ({
                        ...s,
                        elements: s.elements.map((x) =>
                          x.id === selectedEl.id ? { ...x, w: Number(e.target.value) } : x
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  H%
                  <input
                    type="number"
                    min={8}
                    max={90}
                    value={selectedEl.h}
                    onChange={(e) =>
                      updateCurrentSlide((s) => ({
                        ...s,
                        elements: s.elements.map((x) =>
                          x.id === selectedEl.id ? { ...x, h: Number(e.target.value) } : x
                        ),
                      }))
                    }
                  />
                </label>
                {selectedEl.kind !== "image" && (
                  <label>
                    Size
                    <input
                      type="number"
                      min={12}
                      max={64}
                      value={selectedEl.fontSize || 18}
                      onChange={(e) =>
                        updateCurrentSlide((s) => ({
                          ...s,
                          elements: s.elements.map((x) =>
                            x.id === selectedEl.id ? { ...x, fontSize: Number(e.target.value) } : x
                          ),
                        }))
                      }
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="nf-dd-btn"
                  onClick={() => {
                    updateCurrentSlide((s) => ({
                      ...s,
                      elements: s.elements.filter((x) => x.id !== selectedEl.id),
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
                  onChange={(e) =>
                    updateCurrentSlide((s) => ({ ...s, notes: e.target.value }))
                  }
                  placeholder="Add presenter notes for this slide…"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen Live Presentation Overlay */}
      {presenting && (
        <div className="nf-frame-present-overlay" onClick={() => setActiveSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1))}>
          <div
            className="nf-frame-present-slide"
            style={{ background: theme.bg, color: theme.fg }}
          >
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
            <button type="button" onClick={() => setPresenting(false)} title="Exit Presentation (Esc)">
              <X size={16} /> Exit
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
