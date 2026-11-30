/* Extracted ProseMirror & Tiptap Custom Extensions for NekoFolio Editor Core */
import { Extension, Node as TiptapNode, Mark as TiptapMark, ReactNodeViewRenderer } from "@tiptap/react";
import TextStyle from "@tiptap/extension-text-style";
import Superscript from "@tiptap/extension-superscript";
import Image from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { ComputedPageBreak } from "../services/livePagination";
import type { InlineLintMatch } from "../services/inlineEnglishGrammar";
import { CanvasObjectNodeView } from "../components/CanvasObjectNodeView";

export interface LivePageBreakMeta {
  breaks: ComputedPageBreak[];
  lastPageSpacerPx: number;
}

export const livePaginationKey = new PluginKey<DecorationSet>("livePagination");
export const styleHighlightKey = new PluginKey<DecorationSet>("styleHighlight");
export const findHighlightKey = new PluginKey<DecorationSet>("findHighlight");
export const readingFocusKey = new PluginKey("readingFocus");
export const inlineGrammarKey = new PluginKey<DecorationSet>("inlineGrammar");

export const ExtendedTextStyle = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontFamily: {
        default: null,
        parseHTML: (el) => el.style.fontFamily?.replace(/["']/g, "") || null,
        renderHTML: (attrs) =>
          attrs.fontFamily ? { style: `font-family: "${attrs.fontFamily}"` } : {},
      },
      fontSize: {
        default: null,
        parseHTML: (el) => el.style.fontSize || null,
        renderHTML: (attrs) =>
          attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {},
      },
      fontVariant: {
        default: null,
        parseHTML: (el) => el.style.fontVariant || null,
        renderHTML: (attrs) =>
          attrs.fontVariant ? { style: `font-variant: ${attrs.fontVariant}` } : {},
      },
      textTransform: {
        default: null,
        parseHTML: (el) => el.style.textTransform || null,
        renderHTML: (attrs) =>
          attrs.textTransform ? { style: `text-transform: ${attrs.textTransform}` } : {},
      },
      letterSpacing: {
        default: null,
        parseHTML: (el) => el.style.letterSpacing || null,
        renderHTML: (attrs) =>
          attrs.letterSpacing ? { style: `letter-spacing: ${attrs.letterSpacing}` } : {},
      },
    };
  },
});

export const InlineCitationMark = TiptapMark.create({
  name: "inlineCite",
  inclusive: false,
  addAttributes() {
    return {
      citeIds: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-cite-ids"),
        renderHTML: (attrs) => (attrs.citeIds ? { "data-cite-ids": attrs.citeIds } : {}),
      },
      citeRaw: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-cite-raw"),
        renderHTML: (attrs) => (attrs.citeRaw ? { "data-cite-raw": attrs.citeRaw } : {}),
      },
      className: {
        default: "inline-cite-link",
        parseHTML: (el) =>
          el.classList.contains("inline-cite-pending") ? "inline-cite-pending" : "inline-cite-link",
        renderHTML: (attrs) => ({ class: attrs.className || "inline-cite-link" }),
      },
    };
  },
  parseHTML() {
    return [
      { tag: "span.inline-cite-link" },
      { tag: "span.inline-cite-pending" },
      { tag: "span[data-cite-ids]" },
      { tag: "span[data-cite-raw]" },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", HTMLAttributes, 0];
  },
});

export const SectionBreakNode = TiptapNode.create({
  name: "sectionBreak",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      sectionType: {
        default: "nextPage",
        parseHTML: (el) => el.getAttribute("data-section-break") || "nextPage",
        renderHTML: (attrs) => ({ "data-section-break": attrs.sectionType || "nextPage" }),
      },
      orientation: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-orientation"),
        renderHTML: (attrs) => (attrs.orientation ? { "data-orientation": attrs.orientation } : {}),
      },
      paperSize: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-paper-size"),
        renderHTML: (attrs) => (attrs.paperSize ? { "data-paper-size": attrs.paperSize } : {}),
      },
      columns: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-columns"),
        renderHTML: (attrs) => (attrs.columns ? { "data-columns": String(attrs.columns) } : {}),
      },
      headerText: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-header-text"),
        renderHTML: (attrs) => (attrs.headerText ? { "data-header-text": attrs.headerText } : {}),
      },
      footerText: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-footer-text"),
        renderHTML: (attrs) => (attrs.footerText ? { "data-footer-text": attrs.footerText } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-section-break]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const kind = node.attrs.sectionType === "continuous" ? "Continuous" : "Next Page";
    const extras = [
      node.attrs.orientation ? String(node.attrs.orientation).toUpperCase() : "",
      node.attrs.paperSize ? String(node.attrs.paperSize).toUpperCase() : "",
      node.attrs.columns ? `${node.attrs.columns} Cols` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const label = extras ? `Section Break (${kind} · ${extras})` : `Section Break (${kind})`;
    return ["div", { ...HTMLAttributes, class: "doc-section-break-bar", contenteditable: "false" }, label];
  },
});

function createPageBreakWidgetDom(b: ComputedPageBreak): HTMLElement {
  const isInline = b.nestedMode === "inline";
  const wrap = document.createElement(isInline ? "span" : "div");
  wrap.className = [
    "pm-page-break-band",
    b.nestedMode === "list" ? "pm-pb-in-list" : "",
    isInline ? "pm-pb-inline" : "",
    b.isManual ? "pm-pb-manual" : "",
  ]
    .filter(Boolean)
    .join(" ");
  wrap.contentEditable = "false";
  wrap.setAttribute("data-page-end", String(b.pageNum));
  wrap.setAttribute("data-page-start", String(b.nextPageNum));
  wrap.style.setProperty("--pb-pad-top", `${b.padTopPx}px`);
  wrap.style.setProperty("--pb-pad-bottom", `${b.padBottomPx}px`);
  wrap.style.setProperty("--pb-pad-left", `${b.padLeftPx}px`);
  wrap.style.setProperty("--pb-pad-right", `${b.padRightPx}px`);

  if (b.spacerHeightPx > 0) {
    const spacer = document.createElement(isInline ? "span" : "div");
    spacer.className = "pm-pb-spacer";
    spacer.style.height = `${b.spacerHeightPx}px`;
    wrap.appendChild(spacer);
  }

  const footerZone = document.createElement(isInline ? "span" : "div");
  footerZone.className = "pm-pb-footer-zone";
  if (b.showFooter) {
    const f = document.createElement(isInline ? "span" : "div");
    f.className = "pm-pb-footer";
    const fl = document.createElement("span");
    fl.className = "pm-pb-text";
    fl.textContent = b.footerLabel;
    const pl = document.createElement("span");
    pl.className = "pm-pb-num";
    pl.textContent = b.pageLabel;
    f.appendChild(fl);
    f.appendChild(pl);
    footerZone.appendChild(f);
  }
  wrap.appendChild(footerZone);

  const gap = document.createElement(isInline ? "span" : "div");
  gap.className = "pm-pb-gap";
  const pageTag = document.createElement("span");
  pageTag.className = "pm-pb-gap-pill";
  pageTag.textContent = b.isManual
    ? `Page Break · Page ${b.nextPageNum} of ${b.totalPages}`
    : `Page ${b.nextPageNum} of ${b.totalPages}`;
  gap.appendChild(pageTag);
  wrap.appendChild(gap);

  const headerZone = document.createElement(isInline ? "span" : "div");
  headerZone.className = "pm-pb-header-zone";
  if (b.showHeader) {
    const h = document.createElement(isInline ? "span" : "div");
    h.className = "pm-pb-header";
    const hl = document.createElement("span");
    hl.className = "pm-pb-text";
    hl.textContent = b.nextHeaderLabel;
    const badge = document.createElement("span");
    badge.className = "pm-pb-num";
    badge.textContent = b.nextPageLabel;
    h.appendChild(hl);
    h.appendChild(badge);
    headerZone.appendChild(h);
  }
  wrap.appendChild(headerZone);

  return wrap;
}

function createLastPageSpacerDom(heightPx: number): HTMLElement {
  const el = document.createElement("div");
  el.className = "pm-pb-last-spacer";
  el.contentEditable = "false";
  el.style.height = `${Math.max(0, Math.round(heightPx))}px`;
  return el;
}

export interface FindHighlightMeta {
  matches: Array<{ from: number; to: number }>;
  activeIndex: number;
}

export const FindHighlightExtension = Extension.create({
  name: "findHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: findHighlightKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, prev) {
            const meta = tr.getMeta(findHighlightKey) as FindHighlightMeta | null | undefined;
            if (meta !== undefined) {
              if (!meta || meta.matches.length === 0) return DecorationSet.empty;
              const docSize = tr.doc.content.size;
              const decos: Decoration[] = [];
              // Cap decorations at 600 so 500-page books stay 60fps even on "e" searches
              const limit = Math.min(meta.matches.length, 600);
              for (let i = 0; i < limit; i++) {
                const m = meta.matches[i];
                const a = Math.max(0, Math.min(docSize, m.from));
                const b = Math.max(a, Math.min(docSize, m.to));
                if (b > a) {
                  decos.push(
                    Decoration.inline(a, b, {
                      class: i === meta.activeIndex ? "pm-find-match pm-find-match-active" : "pm-find-match",
                    })
                  );
                }
              }
              return DecorationSet.create(tr.doc, decos);
            }
            return tr.docChanged ? prev.map(tr.mapping, tr.doc) : prev;
          },
        },
        props: {
          decorations(state) {
            return findHighlightKey.getState(state);
          },
        },
      }),
    ];
  },
});

export const StyleHighlightExtension = Extension.create({
  name: "styleHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: styleHighlightKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, prev) {
            const ranges = tr.getMeta(styleHighlightKey) as
              | { from: number; to: number }[]
              | undefined;
            if (ranges) {
              if (ranges.length === 0) return DecorationSet.empty;
              const docSize = tr.doc.content.size;
              const decos: Decoration[] = [];
              for (const r of ranges) {
                const a = Math.max(0, Math.min(docSize, r.from));
                const b = Math.max(a, Math.min(docSize, r.to));
                if (b > a) {
                  decos.push(Decoration.inline(a, b, { class: "pm-style-sel-glow" }));
                }
              }
              return DecorationSet.create(tr.doc, decos);
            }
            return tr.docChanged ? prev.map(tr.mapping, tr.doc) : prev;
          },
        },
        props: {
          decorations(state) {
            return styleHighlightKey.getState(state);
          },
        },
      }),
    ];
  },
});

export const LivePaginationExtension = Extension.create({
  name: "livePagination",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: livePaginationKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, prev) {
            const meta = tr.getMeta(livePaginationKey) as LivePageBreakMeta | undefined;
            if (meta) {
              const docSize = tr.doc.content.size;
              const decos: Decoration[] = [];
              for (const b of meta.breaks) {
                const safePos = Math.max(0, Math.min(docSize, b.pos));
                decos.push(
                  Decoration.widget(safePos, () => createPageBreakWidgetDom(b), {
                    side: -1,
                    ignoreSelection: true,
                    stopEvent: () => false,
                    key: `pg-${b.pageNum}-${b.totalPages}-${safePos}-${b.spacerHeightPx}-${b.nestedMode || "top"}-${b.showHeader ? 1 : 0}-${b.showFooter ? 1 : 0}`,
                  })
                );
              }
              if (meta.lastPageSpacerPx > 4) {
                decos.push(
                  Decoration.widget(docSize, () => createLastPageSpacerDom(meta.lastPageSpacerPx), {
                    side: 1,
                    ignoreSelection: true,
                    stopEvent: () => false,
                    key: `pg-tail-${meta.lastPageSpacerPx}-${meta.breaks.length}`,
                  })
                );
              }
              return DecorationSet.create(tr.doc, decos);
            }
            return tr.docChanged ? prev.map(tr.mapping, tr.doc) : prev;
          },
        },
        props: {
          decorations(state) {
            return livePaginationKey.getState(state);
          },
        },
      }),
    ];
  },
});

export const ReadingFocusExtension = Extension.create({
  name: "readingFocus",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: readingFocusKey,
        props: {
          decorations(state) {
            const { $from } = state.selection;
            if ($from.depth < 1) return DecorationSet.empty;
            const start = $from.before(1);
            const node = $from.node(1);
            if (!node) return DecorationSet.empty;
            return DecorationSet.create(state.doc, [
              Decoration.node(start, start + node.nodeSize, {
                class: "pm-active-paragraph",
              }),
            ]);
          },
        },
      }),
    ];
  },
});

export const InlineGrammarExtension = Extension.create({
  name: "inlineGrammar",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: inlineGrammarKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, prev) {
            const meta = tr.getMeta(inlineGrammarKey) as InlineLintMatch[] | undefined;
            if (meta) {
              const docSize = tr.doc.content.size;
              const decos: Decoration[] = [];
              for (const m of meta) {
                const from = Math.max(1, Math.min(docSize, m.from));
                const to = Math.max(from, Math.min(docSize, m.to));
                if (to > from) {
                  decos.push(
                    Decoration.inline(from, to, {
                      class: `pm-lint pm-lint-${m.severity}`,
                      "data-lint-id": m.id,
                      title: `${m.kindLabel}: ${m.message}`,
                    })
                  );
                }
              }
              return DecorationSet.create(tr.doc, decos);
            }
            return tr.docChanged ? prev.map(tr.mapping, tr.doc) : prev;
          },
        },
        props: {
          decorations(state) {
            return inlineGrammarKey.getState(state);
          },
        },
      }),
    ];
  },
});

export const NoteSuperscript = Superscript.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      noteRef: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-note-ref"),
        renderHTML: (attrs) =>
          attrs.noteRef
            ? {
                "data-note-ref": attrs.noteRef,
                class: `doc-note-ref kind-${attrs.noteKind || "footnote"}`,
              }
            : {},
      },
      noteKind: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-note-kind"),
        renderHTML: (attrs) =>
          attrs.noteKind ? { "data-note-kind": attrs.noteKind } : {},
      },
    };
  },
});

export const DocStyleAttributes = Extension.create({
  name: "docStyleAttrs",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading", "blockquote", "codeBlock"],
        attributes: {
          noteItem: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-note-item"),
            renderHTML: (attrs) =>
              attrs.noteItem
                ? {
                    "data-note-item": attrs.noteItem,
                    class: `doc-note-item kind-${attrs.noteItem}`,
                  }
                : {},
          },
          noteId: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-note-id"),
            renderHTML: (attrs) =>
              attrs.noteId ? { "data-note-id": attrs.noteId } : {},
          },
          styleId: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-style-id"),
            renderHTML: (attrs) =>
              attrs.styleId ? { "data-style-id": attrs.styleId } : {},
          },
          outlineLevel: {
            default: null,
            parseHTML: (el) => {
              const v = el.getAttribute("data-outline-level");
              return v !== null && v !== "" ? Number(v) : null;
            },
            renderHTML: (attrs) =>
              attrs.outlineLevel !== null && attrs.outlineLevel !== undefined
                ? { "data-outline-level": String(attrs.outlineLevel) }
                : {},
          },
          indent: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute("data-indent") || 0),
            renderHTML: (attrs) =>
              attrs.indent ? { "data-indent": String(attrs.indent) } : {},
          },
          paraBorder: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-para-border"),
            renderHTML: (attrs) =>
              attrs.paraBorder ? { "data-para-border": attrs.paraBorder } : {},
          },
          paraBg: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-para-bg"),
            renderHTML: (attrs) =>
              attrs.paraBg ? { "data-para-bg": attrs.paraBg } : {},
          },
          textEffect: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-text-effect"),
            renderHTML: (attrs) =>
              attrs.textEffect ? { "data-text-effect": attrs.textEffect } : {},
          },
          lineHeight: {
            default: null,
            parseHTML: (el) =>
              el.getAttribute("data-line-height") || el.style.lineHeight || null,
            renderHTML: (attrs) =>
              attrs.lineHeight
                ? {
                    "data-line-height": String(attrs.lineHeight),
                    style: `line-height: ${attrs.lineHeight}`,
                  }
                : {},
          },
          spaceBefore: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-space-before") || null,
            renderHTML: (attrs) =>
              attrs.spaceBefore
                ? {
                    "data-space-before": String(attrs.spaceBefore),
                    style: `margin-top: ${attrs.spaceBefore}pt`,
                  }
                : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-space-after") || null,
            renderHTML: (attrs) =>
              attrs.spaceAfter
                ? {
                    "data-space-after": String(attrs.spaceAfter),
                    style: `margin-bottom: ${attrs.spaceAfter}pt`,
                  }
                : {},
          },
          firstIndent: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-first-indent") || null,
            renderHTML: (attrs) =>
              attrs.firstIndent
                ? {
                    "data-first-indent": String(attrs.firstIndent),
                    style: `text-indent: ${attrs.firstIndent}mm`,
                  }
                : {},
          },
          hangingIndent: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-hanging-indent") || null,
            renderHTML: (attrs) =>
              attrs.hangingIndent
                ? {
                    "data-hanging-indent": String(attrs.hangingIndent),
                    style: `padding-left: ${attrs.hangingIndent}mm; text-indent: -${attrs.hangingIndent}mm`,
                  }
                : {},
          },
          rightIndent: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-right-indent") || null,
            renderHTML: (attrs) =>
              attrs.rightIndent
                ? {
                    "data-right-indent": String(attrs.rightIndent),
                    style: `padding-right: ${attrs.rightIndent}mm`,
                  }
                : {},
          },
          tocBlock: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-toc-block"),
            renderHTML: (attrs) =>
              attrs.tocBlock ? { "data-toc-block": String(attrs.tocBlock) } : {},
          },
          tocStyle: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-toc-style"),
            renderHTML: (attrs) =>
              attrs.tocStyle ? { "data-toc-style": String(attrs.tocStyle) } : {},
          },
          tocJump: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-toc-jump"),
            renderHTML: (attrs) =>
              attrs.tocJump ? { "data-toc-jump": String(attrs.tocJump) } : {},
          },
        },
      },
    ];
  },
});

export const ExtendedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      style: {
        default: null,
        parseHTML: (el) => el.getAttribute("style"),
        renderHTML: (attrs) => (attrs.style ? { style: attrs.style } : {}),
      },
      "data-rotate": {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-rotate") || 0),
        renderHTML: (attrs) =>
          attrs["data-rotate"] ? { "data-rotate": String(attrs["data-rotate"]) } : {},
      },
      "data-wrap": {
        default: "inline",
        parseHTML: (el) => el.getAttribute("data-wrap") || "inline",
        renderHTML: (attrs) =>
          attrs["data-wrap"] ? { "data-wrap": String(attrs["data-wrap"]) } : {},
      },
      "data-wrap-margin": {
        default: 14,
        parseHTML: (el) => Number(el.getAttribute("data-wrap-margin") || 14),
        renderHTML: (attrs) =>
          attrs["data-wrap-margin"] != null
            ? { "data-wrap-margin": String(attrs["data-wrap-margin"]) }
            : {},
      },
      "data-x": {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-x") || 0),
        renderHTML: (attrs) =>
          attrs["data-x"] ? { "data-x": String(attrs["data-x"]) } : {},
      },
      "data-y": {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-y") || 0),
        renderHTML: (attrs) =>
          attrs["data-y"] ? { "data-y": String(attrs["data-y"]) } : {},
      },
      "data-w": {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-w") || 0),
        renderHTML: (attrs) =>
          attrs["data-w"] ? { "data-w": String(attrs["data-w"]) } : {},
      },
      "data-h": {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-h") || 0),
        renderHTML: (attrs) =>
          attrs["data-h"] ? { "data-h": String(attrs["data-h"]) } : {},
      },
      "data-align": {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-align") || "center",
        renderHTML: (attrs) =>
          attrs["data-align"] ? { "data-align": String(attrs["data-align"]) } : {},
      },
      "data-border": {
        default: null,
        parseHTML: (el) => el.getAttribute("data-border"),
        renderHTML: (attrs) =>
          attrs["data-border"] ? { "data-border": attrs["data-border"] } : {},
      },
      "data-opacity": {
        default: null,
        parseHTML: (el) => el.getAttribute("data-opacity"),
        renderHTML: (attrs) =>
          attrs["data-opacity"]
            ? { "data-opacity": String(attrs["data-opacity"]) }
            : {},
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(CanvasObjectNodeView);
  },
});

export const ExtendedTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tableStyle: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-table-style"),
        renderHTML: (attrs) =>
          attrs.tableStyle ? { "data-table-style": attrs.tableStyle } : {},
      },
      bandedRows: {
        default: true,
        parseHTML: (el) => el.getAttribute("data-banded-rows") !== "false",
        renderHTML: (attrs) =>
          attrs.bandedRows === false
            ? { "data-banded-rows": "false" }
            : { "data-banded-rows": "true" },
      },
      bandedCols: {
        default: false,
        parseHTML: (el) => el.getAttribute("data-banded-cols") === "true",
        renderHTML: (attrs) =>
          attrs.bandedCols ? { "data-banded-cols": "true" } : {},
      },
      firstColBold: {
        default: false,
        parseHTML: (el) => el.getAttribute("data-first-col") === "true",
        renderHTML: (attrs) =>
          attrs.firstColBold ? { "data-first-col": "true" } : {},
      },
      totalRow: {
        default: false,
        parseHTML: (el) => el.getAttribute("data-total-row") === "true",
        renderHTML: (attrs) =>
          attrs.totalRow ? { "data-total-row": "true" } : {},
      },
      tableBorders: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-table-borders"),
        renderHTML: (attrs) =>
          attrs.tableBorders ? { "data-table-borders": attrs.tableBorders } : {},
      },
      autoFit: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-autofit"),
        renderHTML: (attrs) =>
          attrs.autoFit ? { "data-autofit": attrs.autoFit } : {},
      },
      repeatHeader: {
        default: true,
        parseHTML: (el) => el.getAttribute("data-repeat-header") !== "false",
        renderHTML: (attrs) =>
          attrs.repeatHeader === false
            ? { "data-repeat-header": "false" }
            : { "data-repeat-header": "true" },
      },
    };
  },
});

export const ExtendedTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || null,
        renderHTML: (attrs) =>
          attrs.backgroundColor
            ? { style: `background-color: ${attrs.backgroundColor}` }
            : {},
      },
    };
  },
});

export const ExtendedTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || null,
        renderHTML: (attrs) =>
          attrs.backgroundColor
            ? { style: `background-color: ${attrs.backgroundColor}` }
            : {},
      },
    };
  },
});
