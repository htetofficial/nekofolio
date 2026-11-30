import { convertDigitsToBurmese } from "./myanmarSegmenter";
import {
  formatPaperDims,
  getPaperScreenPx,
  resolvePaperSizeDef,
} from "./paperSizes";
import type { PageLayoutConfig, PageOrientation } from "../types/studio";

export interface PaginatedPage {
  pageNumber: number;
  totalPages: number;
  sectionIndex: number;
  paperSize: string;
  orientation: PageOrientation;
  columns: 1 | 2 | 3 | 4;
  widthPx: number;
  minHeightPx: number;
  markdown: string;
  htmlContent?: string;
  previewText: string;
  wordCount: number;
  hasExplicitBreak: boolean;
  showHeader: boolean;
  showFooter: boolean;
  headerLabel: string;
  footerLabel: string;
  pageLabel: string;
}

export interface PaperMetric {
  label: string;
  widthPx: number;
  minHeightPx: number;
  wordsPerPage: number;
}

export function resolveSectionLayout(
  base: PageLayoutConfig,
  sectionIndex: number
): PageLayoutConfig {
  const ov = base.sectionOverrides?.[sectionIndex];
  if (!ov) return base;
  return { ...base, ...ov };
}

export function getPaperMetric(layout: PageLayoutConfig): PaperMetric {
  const def = resolvePaperSizeDef(layout.paperSize, {
    width: layout.customPaperWidth,
    height: layout.customPaperHeight,
    unit: layout.customPaperUnit,
    orientation: layout.orientation,
  });
  const px = getPaperScreenPx(def, layout.orientation);
  const colMult = layout.columns === 3 ? 1.18 : layout.columns === 2 ? 1.1 : 1;
  return {
    label: `${def.name} (${formatPaperDims(def)})`,
    widthPx: px.widthPx,
    minHeightPx: px.heightPx,
    wordsPerPage: Math.round(px.wordsPerPage * colMult),
  };
}

export function formatPageNumberLabel(
  page: number,
  total: number,
  style: PageLayoutConfig["pageNumberStyle"]
): string {
  if (style === "burmese") {
    return `စာမျက်နှာ ${convertDigitsToBurmese(String(page))} / ${convertDigitsToBurmese(
      String(total)
    )}`;
  }
  if (style === "numeric") {
    return `${page} / ${total}`;
  }
  return `Page ${page} of ${total}`;
}

export function paginateMarkdown(
  markdown: string,
  docTitle: string,
  layout: PageLayoutConfig
): PaginatedPage[] {
  const metric = getPaperMetric(layout);
  const sections = markdown.split(/\n(?:---|\*\*\*|\\pagebreak)\s*\n/);
  const pagesRaw: { md: string; explicit: boolean }[] = [];

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sec = sections[sIdx].trim();
    const explicitBreak = sIdx > 0;
    if (!sec) {
      if (pagesRaw.length === 0 || explicitBreak) {
        pagesRaw.push({ md: "", explicit: explicitBreak });
      }
      continue;
    }

    const paragraphs = sec.split(/\n{2,}/);
    let buf: string[] = [];
    let wordsAcc = 0;
    let firstInSection = true;

    for (const para of paragraphs) {
      const pWords = para.trim() ? para.trim().split(/\s+/).length : 0;
      const linesCost = para.startsWith("#") ? 22 : para.startsWith("|") ? 55 : 0;
      const effWords = pWords + linesCost;

      if (wordsAcc > 0 && wordsAcc + effWords > metric.wordsPerPage) {
        pagesRaw.push({
          md: buf.join("\n\n"),
          explicit: firstInSection && explicitBreak,
        });
        buf = [para];
        wordsAcc = effWords;
        firstInSection = false;
      } else {
        buf.push(para);
        wordsAcc += effWords;
      }
    }

    if (buf.length > 0) {
      pagesRaw.push({
        md: buf.join("\n\n"),
        explicit: firstInSection && explicitBreak,
      });
    }
  }

  if (pagesRaw.length === 0) {
    pagesRaw.push({ md: "", explicit: false });
  }

  const total = pagesRaw.length;
  let runningChapter = docTitle;
  let sectionPage = 0;

  return pagesRaw.map((p, idx) => {
    const pageNumber = idx + 1;
    if (p.explicit && layout.sectionPageNumbering) {
      sectionPage = 1;
    } else {
      sectionPage += 1;
    }
    const hMatch = /^#\s+(.+)$/m.exec(p.md);
    if (hMatch) {
      runningChapter = hMatch[1].trim();
    }

    const displayPage = layout.sectionPageNumbering ? sectionPage : pageNumber;
    const isFirst = pageNumber === 1;
    const suppressFirst = layout.differentFirstPage && isFirst;
    const wc = p.md.trim() ? p.md.trim().split(/\s+/).length : 0;
    const plain = p.md
      .replace(/^#+\s*/gm, "")
      .replace(/[*_`>#|[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);

    return {
      pageNumber,
      totalPages: total,
      sectionIndex: 1,
      paperSize: layout.paperSize,
      orientation: layout.orientation,
      columns: layout.columns,
      widthPx: metric.widthPx,
      minHeightPx: metric.minHeightPx,
      markdown: p.md,
      previewText: plain || "(Blank Page)",
      wordCount: wc,
      hasExplicitBreak: p.explicit,
      showHeader: layout.showHeader && !suppressFirst,
      showFooter: (layout.showFooter || layout.showPageNumbers) && !suppressFirst,
      headerLabel:
        layout.headerText ||
        (layout.runningHeaders ? runningChapter : `${docTitle} — Header`),
      footerLabel: layout.footerText || "",
      pageLabel: formatPageNumberLabel(displayPage, total, layout.pageNumberStyle),
    };
  });
}

export function paginateRichHtml(
  richHtml: string,
  docTitle: string,
  layout: PageLayoutConfig
): PaginatedPage[] {
  const rawHtml = richHtml || "<p></p>";
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");
  const topNodes = Array.from(doc.body.children);

  let activeSectionIndex = 1;
  let activeSecLayout = resolveSectionLayout(layout, 1);
  let activeMetric = getPaperMetric(activeSecLayout);

  const pagesRaw: {
    html: string;
    text: string;
    explicit: boolean;
    sectionIndex: number;
    secLayout: PageLayoutConfig;
    metric: PaperMetric;
  }[] = [];
  let bufHtml: string[] = [];
  let bufText: string[] = [];
  let wordsAcc = 0;
  let pendingExplicit = false;

  const flushPage = () => {
    pagesRaw.push({
      html: bufHtml.join("") || "<p></p>",
      text: bufText.join(" ").trim(),
      explicit: pendingExplicit,
      sectionIndex: activeSectionIndex,
      secLayout: activeSecLayout,
      metric: activeMetric,
    });
    bufHtml = [];
    bufText = [];
    wordsAcc = 0;
    pendingExplicit = false;
  };

  for (const el of topNodes) {
    const tag = el.tagName.toLowerCase();
    const secBreak = el.getAttribute("data-section-break");
    if (secBreak) {
      if (bufHtml.length > 0 || pagesRaw.length === 0) {
        flushPage();
      }
      activeSectionIndex += 1;
      const inlinePatch: Partial<PageLayoutConfig> = {};
      const attrOrient = el.getAttribute("data-orientation");
      if (attrOrient === "portrait" || attrOrient === "landscape") {
        inlinePatch.orientation = attrOrient;
      }
      const attrPaper = el.getAttribute("data-paper-size");
      if (attrPaper) inlinePatch.paperSize = attrPaper;
      const attrCols = Number(el.getAttribute("data-columns") || 0);
      if (attrCols === 1 || attrCols === 2 || attrCols === 3) inlinePatch.columns = attrCols;
      const attrHdr = el.getAttribute("data-header-text");
      if (attrHdr !== null) inlinePatch.headerText = attrHdr;
      const attrFtr = el.getAttribute("data-footer-text");
      if (attrFtr !== null) inlinePatch.footerText = attrFtr;

      activeSecLayout = {
        ...resolveSectionLayout(layout, activeSectionIndex),
        ...inlinePatch,
      };
      activeMetric = getPaperMetric(activeSecLayout);
      if (secBreak !== "continuous") {
        pendingExplicit = true;
      }
      continue;
    }

    if (tag === "hr") {
      if (bufHtml.length > 0 || pagesRaw.length === 0) {
        flushPage();
      }
      pendingExplicit = true;
      continue;
    }

    const txt = (el.textContent || "").trim();
    const pWords = txt ? txt.split(/\s+/).length : 0;
    const cost =
      /^h[1-6]$/.test(tag)
        ? 20
        : tag === "table"
          ? Math.max(45, el.querySelectorAll("tr").length * 16)
          : el.querySelector("img, svg")
            ? 85
            : 0;
    const effWords = pWords + cost;

    if (wordsAcc > 0 && wordsAcc + effWords > activeMetric.wordsPerPage) {
      flushPage();
    }
    bufHtml.push(el.outerHTML);
    if (txt) bufText.push(txt);
    wordsAcc += effWords;
  }

  if (bufHtml.length > 0 || pagesRaw.length === 0) {
    flushPage();
  }

  const total = pagesRaw.length;
  let runningChapter = docTitle;
  let sectionPage = 0;
  let lastSecIdx = 1;

  return pagesRaw.map((p, idx) => {
    const pageNumber = idx + 1;
    const sl = p.secLayout;
    if (p.sectionIndex !== lastSecIdx || (p.explicit && sl.sectionPageNumbering)) {
      sectionPage = 1;
      lastSecIdx = p.sectionIndex;
    } else {
      sectionPage += 1;
    }
    const hMatch = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(p.html);
    if (hMatch) {
      runningChapter =
        hMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || runningChapter;
    }
    const displayPage = sl.sectionPageNumbering ? sectionPage : pageNumber;
    const isFirstInSec = sectionPage === 1;
    const suppressFirst = sl.differentFirstPage && isFirstInSec;
    const isEvenPage = pageNumber % 2 === 0;
    const wc = p.text ? p.text.split(/\s+/).length : 0;

    let resolvedHeader = sl.headerText || (sl.runningHeaders ? runningChapter : `${docTitle} — Header`);
    let resolvedFooter = sl.footerText || "";
    if (sl.differentOddEvenPages) {
      resolvedHeader = isEvenPage
        ? sl.evenHeaderText || resolvedHeader
        : sl.oddHeaderText || resolvedHeader;
      resolvedFooter = isEvenPage
        ? sl.evenFooterText || resolvedFooter
        : sl.oddFooterText || resolvedFooter;
    }

    return {
      pageNumber,
      totalPages: total,
      sectionIndex: p.sectionIndex,
      paperSize: sl.paperSize,
      orientation: sl.orientation,
      columns: sl.columns,
      widthPx: p.metric.widthPx,
      minHeightPx: p.metric.minHeightPx,
      markdown: p.text,
      htmlContent: p.html,
      previewText: p.text.slice(0, 140) || "(Blank Page)",
      wordCount: wc,
      hasExplicitBreak: p.explicit,
      showHeader: sl.showHeader && !suppressFirst,
      showFooter: (sl.showFooter || sl.showPageNumbers) && !suppressFirst,
      headerLabel: resolvedHeader,
      footerLabel: resolvedFooter,
      pageLabel: formatPageNumberLabel(displayPage, total, sl.pageNumberStyle),
    };
  });
}
