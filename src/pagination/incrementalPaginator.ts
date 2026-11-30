/* Incremental Pagination & Document Virtualization Engine (500–1,000 Page Ready)
 *
 * Key optimizations over full-document DOM reflow pagination:
 * 1. Immutable ProseMirror Node WeakMap Cache: unchanged blocks skip getComputedStyle/offsetHeight completely (O(1) lookup).
 * 2. Viewport-Scoped DOM Measurement + Analytical Estimator: for 500–1,000 page books, off-screen unmeasured blocks
 *    use fast analytical height estimation while visible & edited blocks use exact DOM measurements.
 * 3. Prefix Checkpoint Incremental Layout: editing on page 420 of a 500-page book reuses pages 1..419 without recomputing them.
 * 4. Native Browser Virtualization (`content-visibility: auto`): skips paint/layout on off-screen blocks while keeping Ctrl+F & scrolling 60 FPS.
 */
import {
  computePageGeometry,
  computePaginationLayout,
  resolveActivePageAtPos,
  type ComputedPageBreak,
  type LivePageSummary,
  type MeasurableBlock,
  type PaginationComputationResult,
} from "../services/livePagination";
import type { PageLayoutConfig } from "../types/studio";

export interface CachedBlockMetrics {
  heightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  wordCount: number;
  previewText: string;
  headingText?: string;
  children?: MeasurableBlock[];
  lineSlices?: { pos: number; heightPx: number }[];
  measuredFromDom: boolean;
}

export interface PaginationTelemetry {
  totalBlocks: number;
  totalPages: number;
  cacheHits: number;
  domMeasures: number;
  analyticalEstimates: number;
  reusedPrefixBlocks: number;
  computeMs: number;
  virtualizationActive: boolean;
}

export interface IncrementalPaginationOutput {
  result: PaginationComputationResult;
  telemetry: PaginationTelemetry;
}

interface PageCheckpoint {
  blockIndex: number;
  pageNumber: number;
  startPos: number;
  breakCount: number;
}

export interface DocBlockSnapshot {
  /** Immutable ProseMirror node reference (or stable block object in tests) */
  nodeRef: object;
  pos: number;
  endPos: number;
  nodeType: string;
  textContent: string;
  attrs: Record<string, unknown>;
  childCount: number;
}

/**
 * Fast analytical height estimator for unmeasured off-screen blocks in 500–1,000 page manuscripts.
 * Avoids triggering thousands of synchronous DOM layout reads for paragraphs far outside the viewport.
 */
export function estimateBlockHeightPx(
  nodeType: string,
  textLen: number,
  contentWidthPx: number,
  fontSizePx: number,
  lineHeight: number,
  paragraphSpacingPx: number
): { heightPx: number; marginTopPx: number; marginBottomPx: number } {
  const effectiveLineH = Math.max(18, Math.round(fontSizePx * lineHeight));
  if (nodeType === "horizontalRule" || nodeType === "sectionBreak") {
    return { heightPx: 0, marginTopPx: 0, marginBottomPx: 0 };
  }
  const avgCharWidth = Math.max(6.2, fontSizePx * 0.54);
  const charsPerLine = Math.max(20, Math.floor(contentWidthPx / avgCharWidth));
  const lines = Math.max(1, Math.ceil(Math.max(1, textLen) / charsPerLine));

  if (nodeType === "heading") {
    const hLine = Math.round(effectiveLineH * 1.45);
    return {
      heightPx: Math.max(hLine, lines * hLine),
      marginTopPx: 14,
      marginBottomPx: 8,
    };
  }
  if (nodeType === "blockquote") {
    return {
      heightPx: Math.max(effectiveLineH + 16, lines * effectiveLineH + 16),
      marginTopPx: 8,
      marginBottomPx: Math.max(8, paragraphSpacingPx),
    };
  }
  if (nodeType === "codeBlock") {
    const codeLines = Math.max(2, Math.ceil(textLen / Math.max(30, charsPerLine - 4)));
    return {
      heightPx: codeLines * Math.round(fontSizePx * 1.45) + 20,
      marginTopPx: 8,
      marginBottomPx: 10,
    };
  }
  if (nodeType === "table") {
    return {
      heightPx: Math.max(96, Math.min(480, Math.ceil(textLen / 45) * 28 + 36)),
      marginTopPx: 10,
      marginBottomPx: 12,
    };
  }
  return {
    heightPx: Math.max(effectiveLineH, lines * effectiveLineH),
    marginTopPx: 0,
    marginBottomPx: Math.max(6, paragraphSpacingPx),
  };
}

function fastCountWords(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  let words = 0;
  let inWord = false;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    const ws = c === 32 || c === 9 || c === 10 || c === 13;
    if (ws) {
      inWord = false;
    } else if (!inWord) {
      inWord = true;
      words++;
    }
  }
  return words;
}

/**
 * Stateful Incremental Paginator bound to an editor instance (or benchmark runner).
 * Caches per-node measured dimensions via WeakMap<object, CachedBlockMetrics> and
 * tracks unchanged block prefixes to avoid recomputing unaffected pages.
 */
export class IncrementalPaginationEngine {
  private geometryKey = "";
  private nodeCache = new WeakMap<object, CachedBlockMetrics>();
  private lastBlockRefs: object[] = [];
  private lastBlocks: MeasurableBlock[] = [];
  private lastResult: PaginationComputationResult | null = null;
  private checkpoints: PageCheckpoint[] = [];
  private lastLayoutSig = "";

  public lastTelemetry: PaginationTelemetry = {
    totalBlocks: 0,
    totalPages: 1,
    cacheHits: 0,
    domMeasures: 0,
    analyticalEstimates: 0,
    reusedPrefixBlocks: 0,
    computeMs: 0,
    virtualizationActive: false,
  };

  public reset(): void {
    this.geometryKey = "";
    this.nodeCache = new WeakMap<object, CachedBlockMetrics>();
    this.lastBlockRefs = [];
    this.lastBlocks = [];
    this.lastResult = null;
    this.checkpoints = [];
  }

  /**
   * Computes pagination incrementally given a list of top-level doc block snapshots
   * and an optional DOM measurer invoked ONLY for uncached visible/dirty blocks.
   */
  public paginateIncremental(params: {
    snapshots: DocBlockSnapshot[];
    docTitle: string;
    layout: PageLayoutConfig;
    fontSize: number;
    lineHeight: number;
    zoom: number;
    /** Active cursor block index so we prioritize exact DOM measurement around cursor */
    focusBlockIndex?: number;
    /** Optional DOM measurement callback (only invoked on cache misses inside active window) */
    measureDomBlock?: (
      snap: DocBlockSnapshot,
      index: number
    ) => {
      heightPx: number;
      marginTopPx: number;
      marginBottomPx: number;
      children?: MeasurableBlock[];
      lineSlices?: { pos: number; heightPx: number }[];
    } | null;
  }): IncrementalPaginationOutput {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const {
      snapshots,
      docTitle,
      layout,
      fontSize,
      lineHeight,
      zoom,
      focusBlockIndex = 0,
      measureDomBlock,
    } = params;

    const geom = computePageGeometry(layout);
    const nextGeomKey = `${geom.contentWidthPx}|${geom.contentHeightPx}|${fontSize}|${lineHeight}|${Math.round(zoom)}|${layout.paragraphSpacing}`;
    const nextLayoutSig = `${nextGeomKey}|${layout.paperSize}|${layout.orientation}|${layout.margins}|${layout.columns}|${layout.headerText}|${layout.footerText}|${layout.showHeader}|${layout.showFooter}|${layout.showPageNumbers}|${layout.differentFirstPage}|${layout.differentOddEvenPages}|${layout.pageNumberStyle}|${docTitle}`;

    const geomChanged = nextGeomKey !== this.geometryKey;
    if (geomChanged) {
      this.geometryKey = nextGeomKey;
      this.nodeCache = new WeakMap<object, CachedBlockMetrics>();
      this.lastBlockRefs = [];
      this.lastBlocks = [];
      this.lastResult = null;
      this.checkpoints = [];
    }

    const totalBlocks = snapshots.length;
    const isHugeDoc = totalBlocks > 120;

    // 1. Identify first dirty block index by comparing immutable ProseMirror node references
    let firstDirtyIdx = 0;
    if (!geomChanged && nextLayoutSig === this.lastLayoutSig && this.lastBlockRefs.length > 0) {
      const minLen = Math.min(totalBlocks, this.lastBlockRefs.length);
      while (
        firstDirtyIdx < minLen &&
        this.lastBlockRefs[firstDirtyIdx] === snapshots[firstDirtyIdx].nodeRef &&
        this.lastBlocks[firstDirtyIdx]?.pos === snapshots[firstDirtyIdx].pos
      ) {
        firstDirtyIdx++;
      }
      // Zero structural or content changes at all — instant O(1) return!
      if (firstDirtyIdx === totalBlocks && totalBlocks === this.lastBlockRefs.length && this.lastResult) {
        const dt = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
        const telemetry: PaginationTelemetry = {
          totalBlocks,
          totalPages: this.lastResult.totalPages,
          cacheHits: totalBlocks,
          domMeasures: 0,
          analyticalEstimates: 0,
          reusedPrefixBlocks: totalBlocks,
          computeMs: Number(dt.toFixed(2)),
          virtualizationActive: isHugeDoc,
        };
        this.lastTelemetry = telemetry;
        return { result: this.lastResult, telemetry };
      }
    }

    // 2. Build MeasurableBlock array reusing O(1) WeakMap entries for every unchanged node
    let cacheHits = 0;
    let domMeasures = 0;
    let analyticalEstimates = 0;

    // For huge books (>120 blocks), only force synchronous DOM measurement within ±45 blocks of cursor
    // or the first 40 blocks; everything else uses cached DOM metrics or fast analytical estimation.
    const domWindowStart = Math.max(0, focusBlockIndex - 45);
    const domWindowEnd = Math.min(totalBlocks - 1, focusBlockIndex + 45);

    const blocks: MeasurableBlock[] = new Array(totalBlocks);
    const nextRefs: object[] = new Array(totalBlocks);

    for (let i = 0; i < totalBlocks; i++) {
      const snap = snapshots[i];
      nextRefs[i] = snap.nodeRef;

      if (snap.nodeType === "sectionBreak") {
        blocks[i] = {
          pos: snap.pos,
          endPos: snap.endPos,
          heightPx: 0,
          marginTopPx: 0,
          marginBottomPx: 0,
          nodeType: snap.nodeType,
          sectionBreak: {
            sectionType: String(snap.attrs.sectionType || "nextPage"),
            orientation:
              snap.attrs.orientation === "portrait" || snap.attrs.orientation === "landscape"
                ? snap.attrs.orientation
                : undefined,
            paperSize: snap.attrs.paperSize ? String(snap.attrs.paperSize) : undefined,
            columns: snap.attrs.columns ? (Number(snap.attrs.columns) as 1 | 2 | 3) : undefined,
            headerText: (snap.attrs.headerText as string | null | undefined) ?? null,
            footerText: (snap.attrs.footerText as string | null | undefined) ?? null,
          },
        };
        continue;
      }

      if (snap.nodeType === "horizontalRule") {
        blocks[i] = {
          pos: snap.pos,
          endPos: snap.endPos,
          heightPx: 0,
          marginTopPx: 0,
          marginBottomPx: 0,
          nodeType: snap.nodeType,
          isExplicitPageBreak: true,
        };
        continue;
      }

      const cached = this.nodeCache.get(snap.nodeRef);
      const inFocusWindow = !isHugeDoc || i < 40 || (i >= domWindowStart && i <= domWindowEnd);

      // Reuse cached metrics if already DOM-measured, outside focus window, or no DOM measurer is supplied
      if (cached && (cached.measuredFromDom || !inFocusWindow || !measureDomBlock)) {
        cacheHits++;
        blocks[i] = {
          pos: snap.pos,
          endPos: snap.endPos,
          heightPx: cached.heightPx,
          marginTopPx: cached.marginTopPx,
          marginBottomPx: cached.marginBottomPx,
          nodeType: snap.nodeType,
          headingText: cached.headingText,
          previewText: cached.previewText,
          wordCount: cached.wordCount,
          children: cached.children,
          lineSlices: cached.lineSlices,
        };
        continue;
      }

      const plain = snap.textContent.trim();
      const wc = fastCountWords(plain);
      const previewText = plain.slice(0, 110);
      const headingText = snap.nodeType === "heading" ? plain : undefined;

      let heightPx: number;
      let marginTopPx: number;
      let marginBottomPx: number;
      let children: MeasurableBlock[] | undefined;
      let lineSlices: { pos: number; heightPx: number }[] | undefined;
      let measuredFromDom = false;

      if (measureDomBlock && inFocusWindow) {
        const measured = measureDomBlock(snap, i);
        if (measured) {
          heightPx = measured.heightPx;
          marginTopPx = measured.marginTopPx;
          marginBottomPx = measured.marginBottomPx;
          children = measured.children;
          lineSlices = measured.lineSlices;
          measuredFromDom = true;
          domMeasures++;
        } else {
          const est = estimateBlockHeightPx(
            snap.nodeType,
            plain.length,
            geom.contentWidthPx,
            fontSize,
            lineHeight,
            layout.paragraphSpacing
          );
          heightPx = est.heightPx;
          marginTopPx = est.marginTopPx;
          marginBottomPx = est.marginBottomPx;
          analyticalEstimates++;
        }
      } else {
        const est = estimateBlockHeightPx(
          snap.nodeType,
          plain.length,
          geom.contentWidthPx,
          fontSize,
          lineHeight,
          layout.paragraphSpacing
        );
        heightPx = est.heightPx;
        marginTopPx = est.marginTopPx;
        marginBottomPx = est.marginBottomPx;
        analyticalEstimates++;
      }

      const entry: CachedBlockMetrics = {
        heightPx,
        marginTopPx,
        marginBottomPx,
        wordCount: wc,
        previewText,
        headingText,
        children,
        lineSlices,
        measuredFromDom,
      };
      this.nodeCache.set(snap.nodeRef, entry);

      blocks[i] = {
        pos: snap.pos,
        endPos: snap.endPos,
        heightPx,
        marginTopPx,
        marginBottomPx,
        nodeType: snap.nodeType,
        headingText,
        previewText,
        wordCount: wc,
        children,
        lineSlices,
      };
    }

    // 3. Incremental prefix reuse for page breaks when editing deep inside a 500–1,000 page book
    let result: PaginationComputationResult;
    let reusedPrefixBlocks = 0;

    const canReusePrefix =
      !geomChanged &&
      nextLayoutSig === this.lastLayoutSig &&
      this.lastResult !== null &&
      this.checkpoints.length > 0 &&
      firstDirtyIdx > 30;

    if (canReusePrefix && this.lastResult) {
      // Find the latest page-start checkpoint strictly before firstDirtyIdx
      let cp: PageCheckpoint | null = null;
      for (let c = this.checkpoints.length - 1; c >= 0; c--) {
        if (this.checkpoints[c].blockIndex <= firstDirtyIdx) {
          cp = this.checkpoints[c];
          break;
        }
      }

      if (cp && cp.blockIndex > 0 && cp.breakCount > 0) {
        reusedPrefixBlocks = cp.blockIndex;
        const tailBlocks = blocks.slice(cp.blockIndex);
        const tailResult = computePaginationLayout(tailBlocks, docTitle, layout);

        const prefixBreaks = this.lastResult.breaks.slice(0, cp.breakCount);
        const prefixPages = this.lastResult.pages.slice(0, cp.pageNumber - 1);
        const pageOffset = cp.pageNumber - 1;
        const newTotalPages = Math.max(1, pageOffset + tailResult.totalPages);

        const mergedBreaks: ComputedPageBreak[] = [
          ...prefixBreaks.map((b) =>
            b.totalPages === newTotalPages ? b : { ...b, totalPages: newTotalPages }
          ),
          ...tailResult.breaks.map((b) => ({
            ...b,
            pageNum: b.pageNum + pageOffset,
            nextPageNum: b.nextPageNum + pageOffset,
            totalPages: newTotalPages,
          })),
        ];

        const mergedPages: LivePageSummary[] = [
          ...prefixPages.map((p) =>
            p.totalPages === newTotalPages ? p : { ...p, totalPages: newTotalPages }
          ),
          ...tailResult.pages.map((p) => ({
            ...p,
            pageNumber: p.pageNumber + pageOffset,
            totalPages: newTotalPages,
          })),
        ];

        result = {
          totalPages: newTotalPages,
          breaks: mergedBreaks,
          pages: mergedPages,
          lastPageSpacerPx: tailResult.lastPageSpacerPx,
          firstPageGeometry: this.lastResult.firstPageGeometry,
        };
      } else {
        result = computePaginationLayout(blocks, docTitle, layout);
      }
    } else {
      result = computePaginationLayout(blocks, docTitle, layout);
    }

    // 4. Rebuild page checkpoints (binary-searchable blockIndex for each page start)
    const nextCheckpoints: PageCheckpoint[] = [];
    let bIdx = 0;
    for (let p = 0; p < result.breaks.length; p++) {
      const brk = result.breaks[p];
      if (brk.nestedMode && brk.nestedMode !== "top") continue;
      while (bIdx < blocks.length && blocks[bIdx].pos < brk.pos) {
        bIdx++;
      }
      if (bIdx < blocks.length && blocks[bIdx].pos === brk.pos) {
        nextCheckpoints.push({
          blockIndex: bIdx,
          pageNumber: brk.nextPageNum,
          startPos: brk.pos,
          breakCount: p + 1,
        });
      }
    }

    this.lastBlockRefs = nextRefs;
    this.lastBlocks = blocks;
    this.lastResult = result;
    this.checkpoints = nextCheckpoints;
    this.lastLayoutSig = nextLayoutSig;

    const dt = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
    const telemetry: PaginationTelemetry = {
      totalBlocks,
      totalPages: result.totalPages,
      cacheHits,
      domMeasures,
      analyticalEstimates,
      reusedPrefixBlocks,
      computeMs: Number(dt.toFixed(2)),
      virtualizationActive: isHugeDoc,
    };
    this.lastTelemetry = telemetry;

    return { result, telemetry };
  }

  public resolvePageAtPos(selPos: number): number {
    if (!this.lastResult) return 1;
    return resolveActivePageAtPos(selPos, this.lastResult.breaks);
  }
}

/**
 * Toggles CSS native document virtualization (`content-visibility: auto`) on large
 * ProseMirror containers (> 120 blocks) so 500–1,000 page books scroll at 60 FPS
 * while off-screen paragraphs skip paint/layout passes.
 */
export function applyDocumentVirtualization(
  paperEl: HTMLElement | null,
  blockCount: number
): boolean {
  if (!paperEl) return false;
  const active = blockCount > 120;
  const nextVal = active ? "on" : "off";
  if (paperEl.dataset.virtualizedDoc !== nextVal) {
    paperEl.dataset.virtualizedDoc = nextVal;
  }
  return active;
}
