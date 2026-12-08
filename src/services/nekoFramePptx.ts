/**
 * NekoFrame Lossless OOXML PowerPoint (.pptx) Exporter & Importer
 *
 * Prioritizes 100% preservation of:
 *  - Embedded Images (`<p:pic>` + `ppt/media/imageN.*` + `slideN.xml.rels` `r:embed`)
 *  - Rasterized Slide Charts (converted to crisp PNGs & embedded directly in `ppt/media/`)
 *  - Formatted Text, Headings, Shapes, Icons, Exact Coordinates `(x,y,w,h)` & Rotation (`rot`)
 *  - Speaker Notes (`ppt/notesSlides/notesSlideN.xml` linked via `notesSlide` relationship)
 *  - Slide Transitions (`<p:transition>`) & Slide Master Footer / Slide Number
 *  - ZIP-Bomb & Zip-Slip safety via `safeLoadZipArchive` on import!
 */
import JSZip from "jszip";
import { safeLoadZipArchive } from "./securityGuard";
import { detectMyanmarEncoding, zawgyiToUnicode } from "./myanmarEncoding";
import {
  CHART_PALETTES,
  buildNekoChartSvgString,
  svgStringToPngDataUrl,
  type NekoChartKind,
} from "../components/NekoChartSvg";

export type SlideTransitionType = "none" | "fade" | "slide" | "zoom" | "push";
export type ElementAnimationType = "none" | "fade-in" | "slide-up" | "zoom-in" | "pop";

export interface SlideElement {
  id: string;
  kind: "heading" | "text" | "shape" | "image" | "chart" | "icon";
  x: number; // % 0-100
  y: number; // % 0-100
  w: number; // % 6-96
  h: number; // % 6-92
  content: string;
  fontSize?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  color?: string;
  bg?: string;
  rotation?: number; // degrees -180..180
  animation?: ElementAnimationType;
  groupId?: string;
  hidden?: boolean;
  locked?: boolean;
  chartKind?: NekoChartKind;
  chartTitle?: string;
  chartPalette?: string;
}

export interface FrameSlide {
  id: string;
  title: string;
  notes: string;
  transition?: SlideTransitionType;
  customBg?: string; // CSS gradient or solid color override
  customBgHex?: string; // primary hex for PPTX solid/gradient stop 1
  customBgHex2?: string; // secondary hex for PPTX gradient stop 2
  elements: SlideElement[];
}

export interface SlideMasterConfig {
  footerText: string;
  showSlideNumbers: boolean;
  fontFamily: string;
  accentOverride?: string;
}

export interface NekoFrameDeck {
  id: string;
  title: string;
  theme: string;
  master?: SlideMasterConfig;
  slides: FrameSlide[];
}

export interface SlideThemeSpec {
  name: string;
  bg: string;
  fg: string;
  accent: string;
  cardBg: string;
  pptxBgHex: string;
  pptxFgHex: string;
}

function escapeXml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanHex(hex?: string, fallback = "FFFFFF"): string {
  const c = (hex || "").replace(/^#/, "").trim();
  return /^[0-9a-fA-F]{6}$/.test(c) ? c.toUpperCase() : fallback;
}

export function parseChartContentData(raw: string): Array<{ label: string; value: number }> {
  return String(raw || "")
    .split(/[\n,]+/)
    .map((pair) => {
      const [lbl, val] = pair.split(":");
      const n = Number((val || "").trim());
      return { label: (lbl || "").trim(), value: Number.isFinite(n) ? n : 0 };
    })
    .filter((d) => d.label !== "");
}

async function parseDataUrlToBytes(
  dataUrl: string
): Promise<{ ext: string; mime: string; bytes: Uint8Array } | null> {
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/i.exec(dataUrl.trim());
  if (!m) return null;
  const rawMime = m[1].toLowerCase();
  const sub = rawMime.split("/")[1] || "";

  if (sub === "png" || sub === "jpeg" || sub === "jpg" || sub === "gif") {
    const ext = sub === "jpeg" ? "jpg" : sub;
    try {
      const bin = atob(m[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { ext, mime: ext === "jpg" ? "image/jpeg" : rawMime, bytes };
    } catch {
      return null;
    }
  }

  // Convert SVG, WebP, AVIF, BMP, etc. cleanly into PNG bytes for broad PowerPoint/Keynote compatibility
  if (typeof document !== "undefined" && typeof Image !== "undefined") {
    try {
      const pngDataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const w = Math.max(120, Math.min(1600, img.naturalWidth || 840));
            const h = Math.max(80, Math.min(1200, img.naturalHeight || 480));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/png"));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      });
      if (pngDataUrl) return await parseDataUrlToBytes(pngDataUrl);
    } catch {
      return null;
    }
  }
  return null;
}

function buildTransitionXml(t?: SlideTransitionType): string {
  if (!t || t === "none") return "";
  if (t === "fade") return '<p:transition spd="med"><p:fade/></p:transition>';
  if (t === "slide") return '<p:transition spd="med"><p:cover dir="l"/></p:transition>';
  if (t === "push") return '<p:transition spd="med"><p:push dir="l"/></p:transition>';
  if (t === "zoom") return '<p:transition spd="med"><p:zoom dir="in"/></p:transition>';
  return "";
}

/**
 * Lossless PowerPoint (.pptx) Exporter:
 * Preserves images, charts (as high-res PNGs), speaker notes, transitions, rotation,
 * custom gradient backgrounds, slide master footer/slide numbers & exact coordinates!
 */
export async function exportNekoFrameDeckToPptx(
  deck: NekoFrameDeck,
  theme: SlideThemeSpec
): Promise<Blob> {
  const zip = new JSZip();
  const slides = deck.slides.length ? deck.slides : [];
  const SLIDE_W_EMU = 9144000; // 10 in (16:9 standard widescreen)
  const SLIDE_H_EMU = 5143500; // 5.625 in

  const usedImageExts = new Set<string>();
  const notesOverrides: string[] = [];
  let mediaCounter = 0;

  // Build every slide + its embedded media + its speaker notes part
  for (let sIdx = 0; sIdx < slides.length; sIdx++) {
    const slide = slides[sIdx];
    const slideNum = sIdx + 1;
    const relsEntries: string[] = [];
    const shapesXmlList: string[] = [];
    let shapeIdCounter = 2;

    const visibleEls = slide.elements.filter((el) => !el.hidden);

    for (const el of visibleEls) {
      const x = Math.round((el.x / 100) * SLIDE_W_EMU);
      const y = Math.round((el.y / 100) * SLIDE_H_EMU);
      const cx = Math.max(100000, Math.round((el.w / 100) * SLIDE_W_EMU));
      const cy = Math.max(100000, Math.round((el.h / 100) * SLIDE_H_EMU));
      const rotAttr = el.rotation ? ` rot="${Math.round(el.rotation * 60000)}"` : "";

      if (el.kind === "image" || el.kind === "chart") {
        let imgDataUrl = el.content;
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
            840,
            480
          );
          imgDataUrl = await svgStringToPngDataUrl(svg, 840, 480);
        }
        const parsedImg = await parseDataUrlToBytes(imgDataUrl);
        if (parsedImg) {
          mediaCounter += 1;
          const fileName = `image${mediaCounter}.${parsedImg.ext}`;
          const rId = `rIdImg${mediaCounter}`;
          usedImageExts.add(parsedImg.ext);
          zip.file(`ppt/media/${fileName}`, parsedImg.bytes);
          relsEntries.push(
            `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${fileName}"/>`
          );
          const picId = shapeIdCounter++;
          shapesXmlList.push(`<p:pic>
            <p:nvPicPr>
              <p:cNvPr id="${picId}" name="Picture ${picId}"/>
              <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
              <p:nvPr/>
            </p:nvPicPr>
            <p:blipFill>
              <a:blip r:embed="${rId}"/>
              <a:stretch><a:fillRect/></a:stretch>
            </p:blipFill>
            <p:spPr>
              <a:xfrm${rotAttr}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
              <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
            </p:spPr>
          </p:pic>`);
        }
        continue;
      }

      // Text / Heading / Shape / Icon element
      const spId = shapeIdCounter++;
      const sz = Math.round(
        (el.fontSize || (el.kind === "heading" ? 30 : el.kind === "icon" ? 44 : 18)) * 100
      );
      const boldAttr = el.bold || el.kind === "heading" ? ' b="1"' : "";
      const algnAttr =
        el.align === "center" || el.kind === "icon"
          ? ' algn="ctr"'
          : el.align === "right"
          ? ' algn="r"'
          : "";
      const textHex = cleanHex(el.color, theme.pptxFgHex);
      const fontName = escapeXml(deck.master?.fontFamily || "Pyidaungsu");
      const fillXml =
        el.bg && /^#[0-9a-fA-F]{6}$/.test(el.bg)
          ? `<a:solidFill><a:srgbClr val="${cleanHex(el.bg)}"/></a:solidFill>`
          : el.kind === "shape"
          ? `<a:solidFill><a:srgbClr val="${theme.pptxFgHex}"><a:alpha val="15000"/></a:srgbClr></a:solidFill>`
          : "<a:noFill/>";

      const parasXml = (el.content || "")
        .split("\n")
        .map(
          (line) =>
            `<a:p><a:pPr${algnAttr}/><a:r><a:rPr lang="en-US" sz="${sz}"${boldAttr}><a:solidFill><a:srgbClr val="${textHex}"/></a:solidFill><a:latin typeface="${fontName}"/><a:cs typeface="${fontName}"/></a:rPr><a:t>${escapeXml(
              line
            )}</a:t></a:r></a:p>`
        )
        .join("");

      shapesXmlList.push(`<p:sp>
        <p:nvSpPr><p:cNvPr id="${spId}" name="Box ${spId}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm${rotAttr}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
          <a:prstGeom prst="${el.kind === "shape" ? "roundRect" : "rect"}"><a:avLst/></a:prstGeom>
          ${fillXml}
        </p:spPr>
        <p:txBody><a:bodyPr wrap="square" anchor="${el.kind === "icon" ? "ctr" : "t"}"/><a:lstStyle/>${parasXml}</p:txBody>
      </p:sp>`);
    }

      // Slide Master Footer + Slide Number (when enabled!)
    if (deck.master?.footerText || deck.master?.showSlideNumbers) {
      const footerParts: string[] = [];
      if (deck.master.footerText) footerParts.push(deck.master.footerText);
      if (deck.master.showSlideNumbers) footerParts.push(`${slideNum} / ${slides.length}`);
      const footerStr = footerParts.join("   ·   ");
      const footerFont = escapeXml(deck.master?.fontFamily || "Pyidaungsu");
      const spId = shapeIdCounter++;
      shapesXmlList.push(`<p:sp>
        <p:nvSpPr><p:cNvPr id="${spId}" name="MasterFooter"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${Math.round(0.05 * SLIDE_W_EMU)}" y="${Math.round(0.92 * SLIDE_H_EMU)}"/><a:ext cx="${Math.round(0.9 * SLIDE_W_EMU)}" cy="${Math.round(0.06 * SLIDE_H_EMU)}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>
        </p:spPr>
        <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:pPr algn="r"/><a:r><a:rPr lang="en-US" sz="1100"><a:solidFill><a:srgbClr val="${theme.pptxFgHex}"><a:alpha val="65000"/></a:srgbClr></a:solidFill><a:latin typeface="${footerFont}"/><a:cs typeface="${footerFont}"/></a:rPr><a:t>${escapeXml(footerStr)}</a:t></a:r></a:p></p:txBody>
      </p:sp>`);
    }

    // Link every slide to slideLayout1 so PowerPoint / Keynote validate cleanly without repair dialogs
    relsEntries.unshift(
      `<Relationship Id="rIdLayout" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`
    );

    // Real OOXML Speaker Notes (`ppt/notesSlides/notesSlideN.xml`)
    if (slide.notes && slide.notes.trim()) {
      relsEntries.push(
        `<Relationship Id="rIdNotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${slideNum}.xml"/>`
      );
      notesOverrides.push(
        `<Override PartName="/ppt/notesSlides/notesSlide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
      );
      const notesParas = slide.notes
        .split("\n")
        .map(
          (line) =>
            `<a:p><a:r><a:rPr lang="en-US" sz="1200"/><a:t>${escapeXml(line)}</a:t></a:r></a:p>`
        )
        .join("");
      zip.file(
        `ppt/notesSlides/notesSlide${slideNum}.xml`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/>${notesParas}</p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`
      );
      zip.file(
        `ppt/notesSlides/_rels/notesSlide${slideNum}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${slideNum}.xml"/>
</Relationships>`
      );
    }

    // Slide Background (supports custom 2-stop Gradient OR solid Theme background!)
    const bgXml =
      slide.customBgHex && slide.customBgHex2
        ? `<p:bg><p:bgPr><a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="${cleanHex(slide.customBgHex, theme.pptxBgHex)}"/></a:gs><a:gs pos="100000"><a:srgbClr val="${cleanHex(slide.customBgHex2, theme.pptxBgHex)}"/></a:gs></a:gsLst><a:lin ang="8100000" scaled="1"/></a:gradFill><a:effectLst/></p:bgPr></p:bg>`
        : `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${cleanHex(slide.customBgHex, theme.pptxBgHex)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`;

    zip.file(
      `ppt/slides/slide${slideNum}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    ${bgXml}
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      ${shapesXmlList.join("\n      ")}
    </p:spTree>
  </p:cSld>
  ${buildTransitionXml(slide.transition)}
</p:sld>`
    );

    if (relsEntries.length > 0) {
      zip.file(
        `ppt/slides/_rels/slide${slideNum}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relsEntries.join("\n  ")}
</Relationships>`
      );
    }
  }

  // Minimal valid SlideMaster + SlideLayout + Theme for strict PowerPoint/Keynote compatibility
  zip.file(
    "ppt/theme/theme1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="NekoFrame Theme">
  <a:themeElements>
    <a:clrScheme name="NekoFrame">
      <a:dk1><a:srgbClr val="${theme.pptxFgHex}"/></a:dk1><a:lt1><a:srgbClr val="${theme.pptxBgHex}"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2><a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="D97706"/></a:accent1><a:accent2><a:srgbClr val="0891B2"/></a:accent2>
      <a:accent3><a:srgbClr val="059669"/></a:accent3><a:accent4><a:srgbClr val="7C3AED"/></a:accent4>
      <a:accent5><a:srgbClr val="DB2777"/></a:accent5><a:accent6><a:srgbClr val="2563EB"/></a:accent6>
      <a:hlink><a:srgbClr val="0891B2"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="NekoFrame"><a:majorFont><a:latin typeface="Pyidaungsu"/><a:ea typeface=""/><a:cs typeface="Pyidaungsu"/></a:majorFont><a:minorFont><a:latin typeface="Pyidaungsu"/><a:ea typeface=""/><a:cs typeface="Pyidaungsu"/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="NekoFrame"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  zip.file(
    "ppt/slideMasters/slideMaster1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${theme.pptxBgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  zip.file(
    "ppt/slideMasters/_rels/slideMaster1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  zip.file(
    "ppt/slideLayouts/slideLayout1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`
  );

  zip.file(
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  const imageDefaults = Array.from(usedImageExts)
    .map((ext) => {
      const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      return `<Default Extension="${ext}" ContentType="${mime}"/>`;
    })
    .join("\n  ");

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${imageDefaults}
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join("\n  ")}
  ${notesOverrides.join("\n  ")}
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
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster1"/></p:sldMasterIdLst>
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
  <Relationship Id="rIdMaster1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${slides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join("\n  ")}
</Relationships>`
  );

  return await zip.generateAsync({ type: "blob" });
}

function elsLocal(parent: Document | Element, local: string): Element[] {
  return Array.from(parent.getElementsByTagName("*")).filter((el) => el.localName === local);
}

function firstLocal(parent: Document | Element, local: string): Element | null {
  return elsLocal(parent, local)[0] || null;
}

function resolvePptRelTarget(baseDir: string, target: string): string {
  const clean = target.replace(/^\/+/, "");
  if (target.startsWith("/")) return clean;
  const out: string[] = baseDir ? baseDir.split("/").filter(Boolean) : [];
  for (const seg of clean.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") out.pop();
    else out.push(seg);
  }
  return out.join("/");
}

/**
 * Lossless PowerPoint (.pptx) Importer (ZIP-bomb & Zip-Slip protected):
 * Uses sldIdLst order, namespace-agnostic lookup, color/background extraction,
 * speaker notes paragraph preservation, embedded images & transitions!
 */
export async function importPptxToNekoFrameSlides(file: File): Promise<{
  title: string;
  slides: FrameSlide[];
  convertedZawgyi: boolean;
}> {
  const zip = await safeLoadZipArchive(file);
  const parser = new DOMParser();

  let slideW = 9144000;
  let slideH = 5143500;
  let slidePaths: string[] = [];

  const presXml = await zip.file("ppt/presentation.xml")?.async("string");
  const presRelsXml = await zip.file("ppt/_rels/presentation.xml.rels")?.async("string");
  if (presXml) {
    const pDoc = parser.parseFromString(presXml, "application/xml");
    const szEl = firstLocal(pDoc, "sldSz");
    if (szEl) {
      slideW = Number(szEl.getAttribute("cx")) || slideW;
      slideH = Number(szEl.getAttribute("cy")) || slideH;
    }
    if (presRelsXml) {
      const prDoc = parser.parseFromString(presRelsXml, "application/xml");
      const presRelMap = new Map<string, string>();
      for (const rel of elsLocal(prDoc, "Relationship")) {
        const id = rel.getAttribute("Id") || "";
        const target = rel.getAttribute("Target") || "";
        if (id && target) presRelMap.set(id, resolvePptRelTarget("ppt", target));
      }
      for (const sldId of elsLocal(pDoc, "sldId")) {
        const rid = sldId.getAttribute("r:id") || sldId.getAttribute("id") || "";
        const targetPath = presRelMap.get(rid);
        if (targetPath && zip.file(targetPath)) slidePaths.push(targetPath);
      }
    }
  }

  if (slidePaths.length === 0) {
    slidePaths = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => Number(/\d+/.exec(a)?.[0] || 0) - Number(/\d+/.exec(b)?.[0] || 0));
  }

  const importedSlides: FrameSlide[] = [];
  let convertedZawgyi = false;

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const slideDir = slidePath.includes("/") ? slidePath.slice(0, slidePath.lastIndexOf("/") + 1) : "ppt/slides/";
    const slideFileName = slidePath.split("/").pop() || `slide${i + 1}.xml`;
    const relsPath = `${slideDir}_rels/${slideFileName}.rels`;

    const relMap = new Map<string, { type: string; target: string }>();
    const relsXml = await zip.file(relsPath)?.async("string");
    if (relsXml) {
      const rDoc = parser.parseFromString(relsXml, "application/xml");
      for (const rel of elsLocal(rDoc, "Relationship")) {
        const id = rel.getAttribute("Id") || "";
        const target = rel.getAttribute("Target") || "";
        const type = rel.getAttribute("Type") || "";
        if (id && target) relMap.set(id, { type, target: resolvePptRelTarget(slideDir, target) });
      }
    }

    // Extract Speaker Notes preserving paragraph breaks and excluding sldNum placeholder
    let notes = "";
    for (const rel of relMap.values()) {
      if (rel.type.includes("notesSlide")) {
        const notesXml = await zip.file(rel.target)?.async("string");
        if (notesXml) {
          const nDoc = parser.parseFromString(notesXml, "application/xml");
          const bodySp = elsLocal(nDoc, "sp").find((sp) => {
            const ph = firstLocal(sp, "ph");
            return !ph || ph.getAttribute("type") !== "sldNum";
          });
          const paras = bodySp ? elsLocal(bodySp, "p") : elsLocal(nDoc, "p");
          notes = paras
            .map((p) => elsLocal(p, "t").map((t) => t.textContent || "").join(""))
            .filter(Boolean)
            .join("\n")
            .trim();
        }
      }
    }

    const xml = await zip.files[slidePath].async("string");
    const doc = parser.parseFromString(xml, "application/xml");

    // Extract Slide Background solid or 2-stop gradient if specified
    let customBg: string | undefined;
    let customBgHex: string | undefined;
    let customBgHex2: string | undefined;
    const bgEl = firstLocal(doc, "bg");
    if (bgEl) {
      const gsList = elsLocal(bgEl, "srgbClr")
        .map((c) => c.getAttribute("val"))
        .filter((v): v is string => Boolean(v && /^[0-9a-fA-F]{6}$/.test(v)));
      if (gsList.length >= 2) {
        customBgHex = `#${gsList[0]}`;
        customBgHex2 = `#${gsList[gsList.length - 1]}`;
        customBg = `linear-gradient(135deg, ${customBgHex} 0%, ${customBgHex2} 100%)`;
      } else if (gsList.length === 1) {
        customBgHex = `#${gsList[0]}`;
        customBg = customBgHex;
      }
    }

    let transition: SlideTransitionType = "none";
    const transEl = firstLocal(doc, "transition");
    if (transEl) {
      if (firstLocal(transEl, "fade")) transition = "fade";
      else if (firstLocal(transEl, "push")) transition = "push";
      else if (firstLocal(transEl, "zoom")) transition = "zoom";
      else if (firstLocal(transEl, "cover")) transition = "slide";
    }

    const elements: SlideElement[] = [];

    // 1. Parse Pictures (pic)
    const pics = elsLocal(doc, "pic");
    for (let pIdx = 0; pIdx < pics.length; pIdx++) {
      const pic = pics[pIdx];
      const blip = firstLocal(pic, "blip");
      const rId = blip?.getAttribute("r:embed") || "";
      const rel = relMap.get(rId);
      if (!rel) continue;
      const mediaFile = zip.file(rel.target);
      if (!mediaFile) continue;
      const b64 = await mediaFile.async("base64");
      const ext = (rel.target.split(".").pop() || "png").toLowerCase();
      const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
      const xfrm = firstLocal(pic, "xfrm");
      const off = xfrm ? firstLocal(xfrm, "off") : null;
      const extEl = xfrm ? firstLocal(xfrm, "ext") : null;
      const x = Math.max(0, Math.min(96, Math.round((Number(off?.getAttribute("x") || 0) / slideW) * 100)));
      const y = Math.max(0, Math.min(96, Math.round((Number(off?.getAttribute("y") || 0) / slideH) * 100)));
      const w = Math.max(6, Math.min(100 - x, Math.round((Number(extEl?.getAttribute("cx") || slideW * 0.4) / slideW) * 100)));
      const h = Math.max(6, Math.min(100 - y, Math.round((Number(extEl?.getAttribute("cy") || slideH * 0.4) / slideH) * 100)));
      const rotRaw = Number(xfrm?.getAttribute("rot") || 0);
      elements.push({
        id: `imp-img-${i}-${pIdx}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        kind: "image",
        x,
        y,
        w,
        h,
        rotation: rotRaw ? Math.round(rotRaw / 60000) : undefined,
        content: `data:${mime};base64,${b64}`,
      });
    }

    // 2. Parse Shapes / Text boxes (sp)
    const shapes = elsLocal(doc, "sp");
    shapes.forEach((sp, sOrder) => {
      const cNvPr = firstLocal(sp, "cNvPr");
      if (cNvPr?.getAttribute("name") === "MasterFooter") return;

      const paras = elsLocal(sp, "p");
      const lines = paras
        .map((p) => elsLocal(p, "t").map((t) => t.textContent || "").join(""))
        .filter((l) => l.length > 0);
      let text = lines.join("\n").trim();
      if (!text) return;
      if (detectMyanmarEncoding(text).encoding === "zawgyi") {
        text = zawgyiToUnicode(text);
        convertedZawgyi = true;
      }

      const xfrm = firstLocal(sp, "xfrm");
      const off = xfrm ? firstLocal(xfrm, "off") : null;
      const extEl = xfrm ? firstLocal(xfrm, "ext") : null;
      const rPr = firstLocal(sp, "rPr");
      const pPr = firstLocal(sp, "pPr");
      const prstGeom = firstLocal(sp, "prstGeom")?.getAttribute("prst");
      const spPr = firstLocal(sp, "spPr");
      const spSolidFill = spPr ? firstLocal(spPr, "solidFill") : null;
      const spBgHex = spSolidFill ? firstLocal(spSolidFill, "srgbClr")?.getAttribute("val") : null;
      const txtClrHex = rPr ? firstLocal(rPr, "srgbClr")?.getAttribute("val") : null;

      const x = off ? Math.max(0, Math.min(96, Math.round((Number(off.getAttribute("x") || 0) / slideW) * 100))) : 8;
      const y = off ? Math.max(0, Math.min(96, Math.round((Number(off.getAttribute("y") || 0) / slideH) * 100))) : sOrder === 0 ? 12 : 34;
      const w = extEl ? Math.max(8, Math.min(100 - x, Math.round((Number(extEl.getAttribute("cx") || slideW * 0.8) / slideW) * 100))) : 84;
      const h = extEl ? Math.max(6, Math.min(100 - y, Math.round((Number(extEl.getAttribute("cy") || slideH * 0.25) / slideH) * 100))) : sOrder === 0 ? 18 : 48;
      const sz = rPr?.getAttribute("sz") ? Math.max(12, Math.min(96, Math.round(Number(rPr.getAttribute("sz")) / 100))) : sOrder === 0 ? 28 : 18;
      const bAttr = rPr?.getAttribute("b");
      const bold = bAttr !== null && bAttr !== undefined ? bAttr === "1" : sz >= 24;
      const algn = pPr?.getAttribute("algn");
      const align = algn === "ctr" ? "center" : algn === "r" ? "right" : "left";
      const rotRaw = Number(xfrm?.getAttribute("rot") || 0);

      elements.push({
        id: `imp-sp-${i}-${sOrder}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        kind: prstGeom === "roundRect" || Boolean(spSolidFill) ? "shape" : sz >= 24 ? "heading" : "text",
        x,
        y,
        w,
        h,
        content: text,
        fontSize: sz,
        bold,
        align,
        color: txtClrHex && /^[0-9a-fA-F]{6}$/.test(txtClrHex) ? `#${txtClrHex}` : undefined,
        bg: spBgHex && /^[0-9a-fA-F]{6}$/.test(spBgHex) ? `#${spBgHex}` : undefined,
        rotation: rotRaw ? Math.round(rotRaw / 60000) : undefined,
      });
    });

    importedSlides.push({
      id: `imp-${Date.now()}-${i}`,
      title: elements.find((e) => e.kind !== "image")?.content.slice(0, 32) || `Slide ${i + 1}`,
      notes,
      transition,
      customBg,
      customBgHex,
      customBgHex2,
      elements,
    });
  }

  return {
    title: file.name.replace(/\.pptx$/i, ""),
    slides: importedSlides,
    convertedZawgyi,
  };
}
