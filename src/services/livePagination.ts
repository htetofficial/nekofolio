import { formatPageNumberLabel, getPaperMetric, resolveSectionLayout } from "./pagination";
import type { PageLayoutConfig, PageMargins } from "../types/studio";

export interface PageGeometry {
  paperLabel: string;
  pageWidthPx: number;
  pageHeightPx: number;
  padTopPx: number;
  padBottomPx: number;
  padLeftPx: number;
  padRightPx: number;
  headerHeightPx: number;
  footerHeightPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
}

export interface MeasurableBlock {
  /** ProseMirror position before this block (or inline char pos for line-split) */
  pos: number;
  /** ProseMirror position right after this block */
  endPos: number;
  /** Unscaled layout height in CSS px */
  heightPx: number;
  /** Unscaled CSS margin-top in px */
  marginTopPx: number;
  /** Unscaled CSS margin-bottom in px */
  marginBottomPx: number;
  /** Node type name (paragraph, heading, bulletList, orderedList, horizontalRule, sectionBreak, table, etc.) */
  nodeType: string;
  /** Heading text when nodeType === 'heading' */
  headingText?: string;
  /** Short plain text snippet for page thumbnail previews */
  previewText?: string;
  /** Word count of this block */
  wordCount?: number;
  /** Whether this block is an explicit manual page break (<hr>) */
  isExplicitPageBreak?: boolean;
  /** Section break attributes if nodeType === 'sectionBreak' */
  sectionBreak?: {
    sectionType?: string;
    orientation?: "portrait" | "landscape";
    paperSize?: string;
    columns?: 1 | 2 | 3;
    headerText?: string | null;
    footerText?: string | null;
  };
  /** Optional inner child blocks (e.g. listItem rows inside bulletList/orderedList) for clean mid-list pagination */
  children?: MeasurableBlock[];
  /** Optional pre-measured line break points inside a single mega-paragraph taller than one page */
  lineSlices?: { pos: number; heightPx: number }[];
}

export interface ComputedPageBreak {
  /** ProseMirror position where the page-break widget should be anchored */
  pos: number;
  /** 1-based page number that is ENDING right above this break */
  pageNum: number;
  /** 1-based page number that is STARTING right below this break */
  nextPageNum: number;
  /** Total pages in the document */
  totalPages: number;
  /** Exact blank vertical space needed at the bottom of pageNum so pageNum matches exact physical paper height */
  spacerHeightPx: number;
  /** Footer text for pageNum */
  footerLabel: string;
  /** Page number text for pageNum (e.g. "Page 1 of 3" or Burmese numeral) */
  pageLabel: string;
  /** Header text for nextPageNum */
  nextHeaderLabel: string;
  /** Page number text for nextPageNum */
  nextPageLabel: string;
  /** Show footer on ending page */
  showFooter: boolean;
  /** Show header on starting page */
  showHeader: boolean;
  /** Whether this break sits inside a list or paragraph (inline span widget vs block div widget) */
  nestedMode?: "top" | "list" | "inline";
  /** True when caused by manual Page Break / Section Break */
  isManual?: boolean;
  /** Active padding metrics of ending & starting pages */
  padTopPx: number;
  padBottomPx: number;
  padLeftPx: number;
  padRightPx: number;
}

export interface LivePageSummary {
  pageNumber: number;
  totalPages: number;
  startPos: number;
  previewText: string;
  wordCount: number;
  headerLabel: string;
  footerLabel: string;
  pageLabel: string;
  showHeader: boolean;
  showFooter: boolean;
  isManualStart: boolean;
}

export interface PaginationComputationResult {
  totalPages: number;
  breaks: ComputedPageBreak[];
  pages: LivePageSummary[];
  /** Exact blank height to append at bottom of final page so final sheet matches physical paper height */
  lastPageSpacerPx: number;
  /** Exact geometry of section 1 (for paper-sheet CSS variables) */
  firstPageGeometry: PageGeometry;
}

export function getMarginPaddingPx(
  margins: PageMargins,
  gutterWidthMm = 0,
  mirrorMargins = false,
  customMarginsMm?: { top: number; bottom: number; left: number; right: number }
): { padTopPx: number; padBottomPx: number; padLeftPx: number; padRightPx: number } {
  const gutterPx = Math.max(0, Math.round(gutterWidthMm * 2.5));
  const mmToPx = (mm: number) => Math.max(12, Math.min(220, Math.round((mm / 25.4) * 72)));

  if (margins === "custom" && customMarginsMm) {
    return {
      padTopPx: mmToPx(customMarginsMm.top),
      padBottomPx: mmToPx(customMarginsMm.bottom),
      padLeftPx: mmToPx(customMarginsMm.left) + gutterPx,
      padRightPx: mmToPx(customMarginsMm.right) + (mirrorMargins ? Math.round(gutterPx * 0.4) : 0),
    };
  }
  if (margins === "narrow") {
    return {
      padTopPx: 36,
      padBottomPx: 36,
      padLeftPx: 42 + gutterPx,
      padRightPx: 42 + (mirrorMargins ? Math.round(gutterPx * 0.4) : 0),
    };
  }
  if (margins === "moderate") {
    return {
      padTopPx: 56,
      padBottomPx: 56,
      padLeftPx: 54 + gutterPx,
      padRightPx: 54 + (mirrorMargins ? Math.round(gutterPx * 0.4) : 0),
    };
  }
  if (margins === "apa") {
    return {
      padTopPx: 58,
      padBottomPx: 58,
      padLeftPx: 86 + gutterPx,
      padRightPx: 58 + (mirrorMargins ? Math.round(gutterPx * 0.4) : 0),
    };
  }
  if (margins === "book-mirror") {
    return {
      padTopPx: 54,
      padBottomPx: 60,
      padLeftPx: 78 + gutterPx,
      padRightPx: 52 + (mirrorMargins ? Math.round(gutterPx * 0.5) : 0),
    };
  }
  if (margins === "wide") {
    return {
      padTopPx: 68,
      padBottomPx: 68,
      padLeftPx: 92 + gutterPx,
      padRightPx: 92 + (mirrorMargins ? Math.round(gutterPx * 0.4) : 0),
    };
  }
  return {
    padTopPx: 56,
    padBottomPx: 56,
    padLeftPx: 72 + gutterPx,
    padRightPx: 72 + (mirrorMargins ? Math.round(gutterPx * 0.4) : 0),
  };
}

export function computePageGeometry(layout: PageLayoutConfig): PageGeometry {
  const metric = getPaperMetric(layout);
  const { padTopPx, padBottomPx, padLeftPx, padRightPx } = getMarginPaddingPx(
    layout.margins,
    layout.gutterWidthMm ?? 0,
    Boolean(layout.mirrorMargins),
    layout.customMarginsMm
  );
  const headerHeightPx = layout.showHeader ? 34 : 0;
  const footerHeightPx = layout.showFooter || layout.showPageNumbers ? 34 : 0;
  // ProseMirror internal padding (14px top + 14px bottom) accounted for inside contentHeightPx
  const chromeOverhead = padTopPx + padBottomPx + headerHeightPx + footerHeightPx + 28;
  const contentHeightPx = Math.max(180, metric.minHeightPx - chromeOverhead);
  const contentWidthPx = Math.max(160, metric.widthPx - padLeftPx - padRightPx);

  return {
    paperLabel: metric.label,
    pageWidthPx: metric.widthPx,
    pageHeightPx: metric.minHeightPx,
    padTopPx,
    padBottomPx,
    padLeftPx,
    padRightPx,
    headerHeightPx,
    footerHeightPx,
    contentWidthPx,
    contentHeightPx,
  };
}

/**
 * Pure deterministic layout engine that paginates measured ProseMirror blocks
 * into strict physical pages matching the selected Paper Size, Orientation, and Margins.
 * Guarantees:
 *  - Every page breaks before overflowing `contentHeightPx`
 *  - Explicit Page Breaks (`<hr>`) and Section Breaks (`nextPage`) always create a real next page
 *  - Multi-item lists break cleanly between list items
 *  - Single mega-paragraphs taller than a page break cleanly at line boundaries via `lineSlices`
 *  - Every page (including the last page) is padded with exact `spacerHeightPx` to preserve true paper height
 */
export function computePaginationLayout(
  blocks: MeasurableBlock[],
  docTitle: string,
  layout: PageLayoutConfig
): PaginationComputationResult {
  let currentSection = 1;
  let secLayout = resolveSectionLayout(layout, 1);
  let geom = computePageGeometry(secLayout);
  const firstPageGeometry = geom;

  let currentPage = 1;
  let sectionPage = 1;
  let accHeight = 0;
  let prevMarginBottom = 0;
  let runningHeading = docTitle || "Document";

  interface RawBreak {
    pos: number;
    pageNum: number;
    sectionPage: number;
    nextSectionPage: number;
    spacerHeightPx: number;
    heading: string;
    endingLayout: PageLayoutConfig;
    startingLayout: PageLayoutConfig;
    endingGeom: PageGeometry;
    nestedMode: "top" | "list" | "inline";
    isManual: boolean;
  }

  interface RawPageMeta {
    pageNumber: number;
    sectionPage: number;
    startPos: number;
    sl: PageLayoutConfig;
    heading: string;
    snippets: string[];
    wordCount: number;
    isManualStart: boolean;
  }

  const rawBreaks: RawBreak[] = [];
  const rawPages: RawPageMeta[] = [
    {
      pageNumber: 1,
      sectionPage: 1,
      startPos: 1,
      sl: secLayout,
      heading: runningHeading,
      snippets: [],
      wordCount: 0,
      isManualStart: false,
    },
  ];

  const activePageMeta = () => rawPages[rawPages.length - 1];
  const pageFlowLimit = () => geom.contentHeightPx * Math.max(1, secLayout.columns || 1);

  const pushPageBreak = (
    pos: number,
    nestedMode: "top" | "list" | "inline",
    isManual: boolean,
    nextSecLayout: PageLayoutConfig,
    resetSectionPage: boolean
  ) => {
    const colCount = Math.max(1, secLayout.columns || 1);
    const spacerHeightPx = Math.max(0, Math.round((pageFlowLimit() - accHeight) / colCount));
    const nextSecPage = resetSectionPage ? 1 : sectionPage + 1;
    rawBreaks.push({
      pos,
      pageNum: currentPage,
      sectionPage,
      nextSectionPage: nextSecPage,
      spacerHeightPx,
      heading: runningHeading,
      endingLayout: secLayout,
      startingLayout: nextSecLayout,
      endingGeom: geom,
      nestedMode,
      isManual,
    });
    currentPage += 1;
    sectionPage = nextSecPage;
    secLayout = nextSecLayout;
    geom = computePageGeometry(secLayout);
    accHeight = 0;
    prevMarginBottom = 0;
    rawPages.push({
      pageNumber: currentPage,
      sectionPage,
      startPos: pos,
      sl: secLayout,
      heading: runningHeading,
      snippets: [],
      wordCount: 0,
      isManualStart: isManual,
    });
  };

  const recordBlockText = (b: MeasurableBlock) => {
    const pm = activePageMeta();
    if (b.previewText && pm.snippets.join(" ").length < 180) {
      pm.snippets.push(b.previewText);
    }
    pm.wordCount += b.wordCount ?? 0;
  };

  for (const block of blocks) {
    if (block.nodeType === "heading" && block.headingText?.trim()) {
      runningHeading = block.headingText.trim();
    }

    // 1. Explicit Section Break
    if (block.nodeType === "sectionBreak") {
      currentSection += 1;
      const inlinePatch: Partial<PageLayoutConfig> = {};
      if (block.sectionBreak?.orientation) inlinePatch.orientation = block.sectionBreak.orientation;
      if (block.sectionBreak?.paperSize) inlinePatch.paperSize = block.sectionBreak.paperSize;
      if (block.sectionBreak?.columns) inlinePatch.columns = block.sectionBreak.columns;
      if (block.sectionBreak?.headerText !== undefined && block.sectionBreak?.headerText !== null) {
        inlinePatch.headerText = block.sectionBreak.headerText;
      }
      if (block.sectionBreak?.footerText !== undefined && block.sectionBreak?.footerText !== null) {
        inlinePatch.footerText = block.sectionBreak.footerText;
      }
      const nextLayout: PageLayoutConfig = {
        ...resolveSectionLayout(layout, currentSection),
        ...inlinePatch,
      };
      if (block.sectionBreak?.sectionType !== "continuous") {
        pushPageBreak(block.endPos, "top", true, nextLayout, true);
      } else {
        secLayout = nextLayout;
        geom = computePageGeometry(secLayout);
      }
      continue;
    }

    // 2. Explicit Manual Page Break (<hr>)
    if (block.isExplicitPageBreak || block.nodeType === "horizontalRule") {
      pushPageBreak(block.endPos, "top", true, secLayout, false);
      continue;
    }

    const collapsedTop = accHeight === 0 ? 0 : Math.max(prevMarginBottom, block.marginTopPx);
    const blockAdvance = collapsedTop + block.heightPx;

    // 3. Lists with individually measured items: break cleanly between <li> items
    if (
      (block.nodeType === "bulletList" || block.nodeType === "orderedList") &&
      block.children &&
      block.children.length > 0 &&
      accHeight + blockAdvance > pageFlowLimit()
    ) {
      // Account for list top margin before first child
      if (accHeight > 0) {
        accHeight += collapsedTop;
        prevMarginBottom = 0;
      }
      for (let i = 0; i < block.children.length; i++) {
        const li = block.children[i];
        const liTop = accHeight === 0 ? 0 : Math.max(prevMarginBottom, li.marginTopPx);
        const liAdvance = liTop + li.heightPx;
        if (accHeight > 0 && accHeight + liAdvance > pageFlowLimit()) {
          // If it's the very first item in the list, break cleanly before the whole list
          if (i === 0) {
            pushPageBreak(block.pos, "top", false, secLayout, false);
          } else {
            pushPageBreak(li.pos, "list", false, secLayout, false);
          }
          accHeight = li.heightPx;
          prevMarginBottom = li.marginBottomPx;
        } else {
          accHeight += liAdvance;
          prevMarginBottom = li.marginBottomPx;
        }
        recordBlockText(li);
      }
      prevMarginBottom = Math.max(prevMarginBottom, block.marginBottomPx);
      continue;
    }

    // 4. Mega-paragraph taller than a single page (with measured line slices)
    if (
      block.lineSlices &&
      block.lineSlices.length > 1 &&
      accHeight + blockAdvance > pageFlowLimit()
    ) {
      if (accHeight > 0 && accHeight + collapsedTop + block.lineSlices[0].heightPx > pageFlowLimit()) {
        pushPageBreak(block.pos, "top", false, secLayout, false);
      } else if (accHeight > 0) {
        accHeight += collapsedTop;
      }
      for (let i = 0; i < block.lineSlices.length; i++) {
        const slice = block.lineSlices[i];
        if (accHeight > 0 && accHeight + slice.heightPx > pageFlowLimit()) {
          pushPageBreak(i === 0 ? block.pos : slice.pos, i === 0 ? "top" : "inline", false, secLayout, false);
          accHeight = slice.heightPx;
        } else {
          accHeight += slice.heightPx;
        }
      }
      prevMarginBottom = block.marginBottomPx;
      recordBlockText(block);
      continue;
    }

    // 5. Standard block overflow -> move block cleanly onto next page
    if (accHeight > 0 && accHeight + blockAdvance > pageFlowLimit()) {
      pushPageBreak(block.pos, "top", false, secLayout, false);
      accHeight = block.heightPx;
      prevMarginBottom = block.marginBottomPx;
    } else {
      accHeight += blockAdvance;
      prevMarginBottom = block.marginBottomPx;
    }
    recordBlockText(block);
  }

  const totalPages = Math.max(1, currentPage);
  const lastPageSpacerPx = Math.max(
    0,
    Math.round((pageFlowLimit() - accHeight) / Math.max(1, secLayout.columns || 1))
  );

  const formatHf = (
    sl: PageLayoutConfig,
    pageNumber: number,
    secPage: number,
    heading: string
  ) => {
    const isEven = pageNumber % 2 === 0;
    let hdr = sl.headerText || (sl.runningHeaders ? heading : `${docTitle || "Document"}`);
    let ftr = sl.footerText || "";
    if (sl.differentOddEvenPages) {
      hdr = isEven ? sl.evenHeaderText || hdr : sl.oddHeaderText || hdr;
      ftr = isEven ? sl.evenFooterText || ftr : sl.oddFooterText || ftr;
    }
    const suppressFirst = sl.differentFirstPage && secPage === 1;
    const dispNum = sl.sectionPageNumbering ? secPage : pageNumber;
    return {
      headerLabel: hdr,
      footerLabel: ftr,
      pageLabel: formatPageNumberLabel(dispNum, totalPages, sl.pageNumberStyle),
      showHeader: sl.showHeader && !suppressFirst,
      showFooter: (sl.showFooter || sl.showPageNumbers) && !suppressFirst,
    };
  };

  const breaks: ComputedPageBreak[] = rawBreaks.map((b) => {
    const endHf = formatHf(b.endingLayout, b.pageNum, b.sectionPage, b.heading);
    const startHf = formatHf(b.startingLayout, b.pageNum + 1, b.nextSectionPage, b.heading);
    return {
      pos: b.pos,
      pageNum: b.pageNum,
      nextPageNum: b.pageNum + 1,
      totalPages,
      spacerHeightPx: b.spacerHeightPx,
      footerLabel: endHf.footerLabel,
      pageLabel: endHf.pageLabel,
      nextHeaderLabel: startHf.headerLabel,
      nextPageLabel: startHf.pageLabel,
      showFooter: endHf.showFooter,
      showHeader: startHf.showHeader,
      nestedMode: b.nestedMode,
      isManual: b.isManual,
      padTopPx: b.endingGeom.padTopPx,
      padBottomPx: b.endingGeom.padBottomPx,
      padLeftPx: b.endingGeom.padLeftPx,
      padRightPx: b.endingGeom.padRightPx,
    };
  });

  const pages: LivePageSummary[] = rawPages.map((p) => {
    const hf = formatHf(p.sl, p.pageNumber, p.sectionPage, p.heading);
    const preview = p.snippets.join(" ").replace(/\s+/g, " ").trim().slice(0, 140);
    return {
      pageNumber: p.pageNumber,
      totalPages,
      startPos: p.startPos,
      previewText: preview || "(Blank Page)",
      wordCount: p.wordCount,
      headerLabel: hf.headerLabel,
      footerLabel: hf.footerLabel,
      pageLabel: hf.pageLabel,
      showHeader: hf.showHeader,
      showFooter: hf.showFooter,
      isManualStart: p.isManualStart,
    };
  });

  return {
    totalPages,
    breaks,
    pages,
    lastPageSpacerPx,
    firstPageGeometry,
  };
}

/**
 * Given cursor position `selPos` and sorted page breaks, determines the 1-based page number
 * the cursor is currently located on.
 */
export function resolveActivePageAtPos(
  selPos: number,
  breaks: Pick<ComputedPageBreak, "pos" | "nextPageNum">[]
): number {
  let page = 1;
  for (const b of breaks) {
    if (selPos >= b.pos) {
      page = b.nextPageNum;
    } else {
      break;
    }
  }
  return page;
}
