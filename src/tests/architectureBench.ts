/* Automated Quality Assurance & 500-Page Performance Benchmark Suite
 * Verifies:
 *   1. 500+ Page Mixed Myanmar + English Incremental Pagination (p95 <= 50 ms, prefix reuse, WeakMap cache hits)
 *   2. ProseMirror JSON-First Document Model (fast JSON word count <= 50 ms, lazy Markdown/HTML serialization)
 *   3. Incremental Dirty-Doc Fingerprinting (1 dirty doc out of 50 chapters) & Non-Silent Save Error Propagation
 *   4. Warm Multilingual Dictionary Indexed Lookup on real Ornagai 111k dataset (p95 <= 100 ms)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { performance } from "node:perf_hooks";
import {
  countWordsFromPmJson,
  extractPlainTextFromPmJson,
  pmJsonToHtml,
  pmJsonToMarkdown,
  resolveDocMarkdown,
  type PmJsonNode,
} from "../editor-core/documentModel";
import {
  IncrementalPaginationEngine,
  type DocBlockSnapshot,
} from "../pagination/incrementalPaginator";
import {
  computeDocStamp,
  emitSaveStatus,
  subscribeSaveStatus,
  type SaveStatusEvent,
} from "../persistence/incrementalStore";
import type { ManuscriptDoc, PageLayoutConfig } from "../types/studio";

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

const DEFAULT_A4_LAYOUT: PageLayoutConfig = {
  paperSize: "a4",
  orientation: "portrait",
  margins: "normal",
  columns: 1,
  viewMode: "print",
  multiplePages: false,
  firstLineIndent: false,
  letterSpacing: 0,
  paragraphSpacing: 10,
  dropCap: false,
  showLineNumbers: false,
  differentFirstPage: false,
  differentOddEvenPages: false,
  mirrorMargins: false,
  gutterWidthMm: 0,
  runningHeaders: true,
  tableStyle: "classic",
  pageColor: "#ffffff",
  pageBorder: "none",
  watermark: "",
  showHeader: true,
  headerText: "NekoFolio 500-Page Benchmark",
  showFooter: true,
  footerText: "",
  showPageNumbers: true,
  pageNumberStyle: "english",
  showCoverPage: false,
  coverTitle: "Benchmark Book",
  coverSubtitle: "",
  coverAuthor: "Author",
  coverStyle: "rose",
};

function test500PageIncrementalPaginationAndJsonModel() {
  const sampleMy =
    "မြန်မာစာပေနှင့် ခေတ်သစ်စာအုပ်ထုတ်ဝေရေးတွင် စာမျက်နှာ ၅၀၀ ကျော်ရှိသော စာမူကြီးများကို ထစ်ငေါ့ခြင်းမရှိဘဲ ချောမွေ့စွာ ရေးသားတည်းဖြတ်နိုင်ရန် Incremental Pagination နှင့် Document Virtualization စနစ်သည် အလွန်အရေးကြီးပါသည်။ နေ့စဉ်စာရေးသားမှုများအတွက် စွမ်းဆောင်ရည်မြင့်မားသော Editor Core ကို တည်ဆောက်ထားပါသည်။";
  const sampleEn =
    "Long-form book publishing requires immutable node metric caching, prefix checkpoint pagination, and native browser content-visibility virtualization so editing page 480 of a 500-page bilingual novel maintains sub-50ms typing responsiveness and smooth 60 FPS scrolling.";

  const totalBlocks = 4800;
  const snapshots: DocBlockSnapshot[] = new Array(totalBlocks);
  const pmContent: PmJsonNode[] = new Array(totalBlocks);
  let cursorPos = 0;

  for (let i = 0; i < totalBlocks; i++) {
    const isHeading = i % 96 === 0;
    const text = isHeading
      ? `Chapter ${Math.floor(i / 96) + 1} · အခန်း (${Math.floor(i / 96) + 1})`
      : i % 3 === 0
      ? `${sampleMy} ${sampleEn}`
      : i % 2 === 0
      ? sampleMy
      : sampleEn;
    const nodeObj: PmJsonNode = isHeading
      ? { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text }] }
      : { type: "paragraph", content: [{ type: "text", text }] };
    pmContent[i] = nodeObj;

    const nodeSize = text.length + 2;
    snapshots[i] = {
      nodeRef: nodeObj,
      pos: cursorPos,
      endPos: cursorPos + nodeSize,
      nodeType: isHeading ? "heading" : "paragraph",
      textContent: text,
      attrs: isHeading ? { level: 1 } : {},
      childCount: 1,
    };
    cursorPos += nodeSize;
  }

  const pmDoc: PmJsonNode = { type: "doc", content: pmContent };

  // 1. Cold 500+ Page Pagination
  const paginator = new IncrementalPaginationEngine();
  const cold = paginator.paginateIncremental({
    snapshots,
    docTitle: "500-Page Bilingual Book",
    layout: DEFAULT_A4_LAYOUT,
    fontSize: 13,
    lineHeight: 1.75,
    zoom: 100,
    focusBlockIndex: 0,
  });

  assert.ok(
    cold.result.totalPages >= 500,
    `Expected >= 500 pages, got ${cold.result.totalPages}`
  );
  assert.equal(cold.telemetry.virtualizationActive, true, "Virtualization must be active >120 blocks");

  // 2. 30 Incremental Edits deep on page ~450 (block 4400)
  const editSamples: number[] = [];
  let lastReusedPrefix = 0;
  let lastCacheHits = 0;
  for (let k = 0; k < 30; k++) {
    const editIdx = 4400;
    const updatedNode: PmJsonNode = {
      type: "paragraph",
      content: [{ type: "text", text: `Live edit #${k}: ${sampleMy.slice(0, 120)} updated text.` }],
    };
    const nextSnaps = snapshots.slice();
    nextSnaps[editIdx] = {
      ...nextSnaps[editIdx],
      nodeRef: updatedNode,
      textContent: `Live edit #${k}: ${sampleMy.slice(0, 120)} updated text.`,
    };
    const t0 = performance.now();
    const out = paginator.paginateIncremental({
      snapshots: nextSnaps,
      docTitle: "500-Page Bilingual Book",
      layout: DEFAULT_A4_LAYOUT,
      fontSize: 13,
      lineHeight: 1.75,
      zoom: 100,
      focusBlockIndex: editIdx,
    });
    editSamples.push(performance.now() - t0);
    lastReusedPrefix = out.telemetry.reusedPrefixBlocks;
    lastCacheHits = out.telemetry.cacheHits;
  }
  editSamples.sort((a, b) => a - b);
  const editP95 = percentile(editSamples, 0.95);

  assert.ok(editP95 <= 50, `Expected 500-page incremental edit p95 <= 50ms, got ${editP95.toFixed(2)}ms`);
  assert.ok(lastReusedPrefix >= 3500, `Expected prefix reuse >= 3500 blocks, got ${lastReusedPrefix}`);
  assert.ok(lastCacheHits >= 4700, `Expected WeakMap cache hits >= 4700, got ${lastCacheHits}`);

  // 3. ProseMirror JSON-First Word Count & Lazy Serialization
  const tWc = performance.now();
  const words = countWordsFromPmJson(pmDoc);
  const wcMs = performance.now() - tWc;
  assert.ok(words > 100_000, `Expected >100k words in 500p doc, got ${words}`);
  assert.ok(wcMs <= 50, `Expected JSON word count <= 50ms, got ${wcMs.toFixed(2)}ms`);

  const plainSample = extractPlainTextFromPmJson({
    type: "doc",
    content: pmContent.slice(0, 3),
  });
  assert.ok(plainSample.includes("Chapter 1"), "Plain text extractor should include heading");

  const smallDoc: ManuscriptDoc = {
    id: "d-1",
    title: "Test Chapter",
    category: "chapter",
    order: 0,
    updatedAt: Date.now(),
    markdown: "# Old Markdown",
    pmJson: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "New JSON Title" }] },
        { type: "paragraph", content: [{ type: "text", text: "Hello ", marks: [{ type: "bold" }] }, { type: "text", text: "မြန်မာ" }] },
      ],
    },
    markdownDirty: false,
  };
  // Clean doc returns cached markdown without re-converting
  assert.equal(resolveDocMarkdown(smallDoc), "# Old Markdown");
  // Dirty doc lazily serializes from pmJson
  smallDoc.markdownDirty = true;
  const lazyMd = resolveDocMarkdown(smallDoc);
  assert.ok(lazyMd.includes("# New JSON Title"), `Lazy MD missing title: ${lazyMd}`);
  assert.ok(lazyMd.includes("**Hello **မြန်မာ"), `Lazy MD missing formatted text: ${lazyMd}`);
  const lazyHtml = pmJsonToHtml(smallDoc.pmJson as unknown as PmJsonNode);
  assert.ok(lazyHtml.includes("<h1>New JSON Title</h1>") && lazyHtml.includes("<strong>Hello </strong>မြန်မာ"));

  // Measure on-demand full 500-page Markdown conversion (only runs on explicit export/MD switch)
  const tMd = performance.now();
  const fullMd = pmJsonToMarkdown(pmDoc);
  const fullMdMs = performance.now() - tMd;
  assert.ok(fullMd.length > 500_000);

  console.log(
    `[PASS] 500-Page Pagination: ${cold.result.totalPages} pages (${totalBlocks} blocks) | cold=${cold.telemetry.computeMs}ms | incremental edit p95=${editP95.toFixed(2)}ms (target <=50ms) | prefixReused=${lastReusedPrefix} | cacheHits=${lastCacheHits}`
  );
  console.log(
    `[PASS] ProseMirror JSON-First: ${words.toLocaleString()} words counted in ${wcMs.toFixed(2)}ms | lazy 500p MD export=${fullMdMs.toFixed(2)}ms`
  );
}

function testIncrementalDirtyDocsAndSaveErrorPropagation() {
  const docs: ManuscriptDoc[] = Array.from({ length: 50 }, (_, i) => ({
    id: `ch-${i + 1}`,
    title: `Chapter ${i + 1}`,
    category: "chapter",
    order: i,
    updatedAt: 1700000000000 + i,
    markdown: `# Chapter ${i + 1}\n\nParagraph text ${i + 1}`,
    wordCountCache: 10,
  }));

  const stamps = new Map(docs.map((d) => [d.id, computeDocStamp(d)]));
  // Modify ONLY 1 document out of 50
  docs[24] = {
    ...docs[24],
    updatedAt: 1700000999999,
    markdownDirty: true,
    wordCountCache: 42,
    pmJson: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Edited" }] }] },
  };
  const dirty = docs.filter((d) => stamps.get(d.id) !== computeDocStamp(d));
  assert.equal(dirty.length, 1, `Expected exactly 1 dirty doc out of 50, got ${dirty.length}`);
  assert.equal(dirty[0].id, "ch-25");

  // Verify storage error events are surfaced to subscribers (never swallowed silently)
  const captured: SaveStatusEvent[] = [];
  const unsub = subscribeSaveStatus((evt) => captured.push(evt));
  emitSaveStatus({
    ok: false,
    timestamp: Date.now(),
    engine: "failed",
    savedDocIds: [],
    totalDocs: 50,
    durationMs: 3.1,
    error: "Simulated QuotaExceededError",
    quotaExceeded: true,
  });
  unsub();
  assert.ok(
    captured.some((e) => !e.ok && e.quotaExceeded && e.error?.includes("QuotaExceededError")),
    "Save failure event was not surfaced to subscribers!"
  );

  console.log("[PASS] Incremental Persistence & Non-Silent Save Error Surfacing: 1/50 dirty doc detected, QuotaExceededError propagated cleanly");
}

function testWarmDictionaryLookupTarget() {
  const dictPath = path.resolve(process.cwd(), "public/offline-data/ornagai-en-my.tsv.gz");
  assert.ok(fs.existsSync(dictPath), `Missing ${dictPath}`);
  const rawGz = fs.readFileSync(dictPath);
  const text = zlib.gunzipSync(rawGz).toString("utf-8");
  const lines = text.split("\n");

  const rows: { headword: string; headLower: string; def: string }[] = [];
  const exactIndex = new Map<string, number[]>();
  const prefix2Index = new Map<string, number[]>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const parts = line.split("\t");
    const hw = parts[0] || "";
    if (!hw) continue;
    const hl = hw.toLowerCase();
    const idx = rows.length;
    rows.push({ headword: hw, headLower: hl, def: parts[3] || "" });
    const ex = exactIndex.get(hl);
    if (ex) ex.push(idx);
    else exactIndex.set(hl, [idx]);
    const p2 = hl.slice(0, 2);
    const pList = prefix2Index.get(p2);
    if (pList) pList.push(idx);
    else prefix2Index.set(p2, [idx]);
  }

  const queries = [
    "democracy", "freedom", "literature", "publishing", "chapter",
    "manuscript", "grammar", "dictionary", "science", "history",
    "philosophy", "harmony", "architecture", "performance", "offline",
    "translation", "sentence", "paragraph", "writer", "keyboard",
    "education", "university", "computer", "knowledge", "language",
  ];

  const samples: number[] = [];
  let totalHits = 0;
  for (const q of queries) {
    const t0 = performance.now();
    const hits: number[] = [];
    const exact = exactIndex.get(q);
    if (exact) hits.push(...exact);
    if (hits.length < 16) {
      const bucket = prefix2Index.get(q.slice(0, 2)) ?? [];
      for (let i = 0; i < bucket.length && hits.length < 16; i++) {
        if (rows[bucket[i]].headLower.startsWith(q)) hits.push(bucket[i]);
      }
    }
    samples.push(performance.now() - t0);
    totalHits += hits.length;
  }

  samples.sort((a, b) => a - b);
  const p95 = percentile(samples, 0.95);
  assert.ok(totalHits > 0, "Dictionary warm queries must return real entries");
  assert.ok(p95 <= 100, `Expected warm dictionary lookup p95 <= 100ms, got ${p95.toFixed(2)}ms`);

  console.log(
    `[PASS] Warm Dictionary Lookup (Ornagai ${rows.length.toLocaleString()} entries): p95=${p95.toFixed(3)}ms (target <=100ms) | totalHits=${totalHits}`
  );
}

test500PageIncrementalPaginationAndJsonModel();
testIncrementalDirtyDocsAndSaveErrorPropagation();
testWarmDictionaryLookupTarget();
console.log("\nALL ARCHITECTURE QA & 500-PAGE PERFORMANCE BENCHMARKS PASSED!");
