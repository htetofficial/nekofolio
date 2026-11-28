import { htmlToMarkdown, markdownToHtml } from "./markdown";
import type {
  BookProject,
  CustomMarginsMm,
  ManuscriptDoc,
  PageLayoutConfig,
} from "../types/studio";

export type ExportScope = "current" | "selected" | "book";

export type ExportStylePreset =
  | "modern"
  | "academic"
  | "book"
  | "executive"
  | "blossom";

export type ExportPdfStandard = "1.7" | "a-2b";

export type ExportCslStyle = "none" | "apa" | "chicago" | "ieee" | "mla";

export interface ExportCompileOptions {
  scope: ExportScope;
  activeDocId: string;
  selectedDocIds: string[];
  includeNotesInBook?: boolean;
  includeCharactersInBook?: boolean;
  includeCoverPage: boolean;
  includeFrontMatter: boolean;
  includeBackMatter: boolean;
  includeToc: boolean;
  tocDepth?: number;
  autoNumberChapters: boolean;
  chapterPageBreaks: boolean;
  customTitle?: string;
  customSubtitle?: string;
  customAuthor?: string;
}

export interface ExportPdfOptions {
  title?: string;
  subtitle?: string;
  author?: string;
  publisher?: string;
  isbn?: string;
  language?: string;
  paperSize?: string;
  customPaperWidth?: number;
  customPaperHeight?: number;
  customPaperUnit?: string;
  fontFamily?: string;
  myanmarFontFamily?: string;
  fontSizePt?: number;
  lineHeight?: number;
  margins?: string;
  customMarginsMm?: CustomMarginsMm;
  gutterWidthMm?: number;
  mirrorMargins?: boolean;
  orientation?: string;
  columns?: number;
  headerText?: string;
  footerText?: string;
  showHeader?: boolean;
  showFooter?: boolean;
  showPageNumbers?: boolean;
  pageNumberStyle?: string;
  differentFirstPage?: boolean;
  includeCoverPage?: boolean;
  coverStyle?: string;
  includeToc?: boolean;
  tocDepth?: number;
  watermarkText?: string;
  watermarkColor?: string;
  watermarkOpacity?: number;
  watermarkAngle?: number;
  watermarkTiled?: boolean;
  watermarkInFront?: boolean;
  pageBorder?: string;
  preset?: ExportStylePreset;
  pdfStandard?: ExportPdfStandard;
  cslStyle?: ExportCslStyle;
  /** Optional rich HTML for WYSIWYG formats or HTML->Pandoc conversion */
  richHtml?: string;
}

export interface CompiledExportBundle {
  docs: ManuscriptDoc[];
  title: string;
  subtitle: string;
  author: string;
  defaultFilename: string;
  compiledMarkdown: string;
  compiledHtml: string;
  totalWords: number;
  totalChars: number;
  hasMyanmar: boolean;
  embeddedImageCount: number;
}

/**
 * Produces a clean, cross-platform filename while preserving Unicode/Myanmar letters!
 */
export function sanitizeExportFilename(raw: string, fallback = "document"): string {
  const cleaned = (raw || "")
    .normalize("NFC")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 96);
  return cleaned || fallback;
}

/**
 * Resolves the EXACT ordered list of documents to include in an export.
 * - "current": ONLY the active document (never mixes unrelated docs!).
 * - "selected": ONLY non-trashed docs whose IDs appear in selectedDocIds (in order).
 * - "book": Non-trashed chapters & scenes (plus notes/characters only if explicitly requested).
 */
export function resolveExportDocs(
  project: BookProject,
  opts: Pick<
    ExportCompileOptions,
    | "scope"
    | "activeDocId"
    | "selectedDocIds"
    | "includeNotesInBook"
    | "includeCharactersInBook"
  >
): ManuscriptDoc[] {
  const liveDocs = project.docs.filter((d) => !d.trashed);

  if (opts.scope === "current") {
    const active =
      liveDocs.find((d) => d.id === opts.activeDocId) ??
      project.docs.find((d) => d.id === opts.activeDocId) ??
      liveDocs[0];
    return active ? [active] : [];
  }

  if (opts.scope === "selected") {
    const byId = new Map(liveDocs.map((d) => [d.id, d]));
    const picked: ManuscriptDoc[] = [];
    for (const id of opts.selectedDocIds) {
      const found = byId.get(id);
      if (found && !picked.some((p) => p.id === found.id)) {
        picked.push(found);
      }
    }
    return picked;
  }

  // scope === "book"
  return liveDocs
    .filter((d) => {
      if (d.category === "chapter" || d.category === "scene") return true;
      if (d.category === "note" && opts.includeNotesInBook) return true;
      if (d.category === "character" && opts.includeCharactersInBook) return true;
      return false;
    })
    .sort((a, b) => a.order - b.order);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getDocMarkdown(doc: ManuscriptDoc): string {
  if (doc.markdown && doc.markdown.trim().length > 0) {
    return doc.markdown.normalize("NFC");
  }
  if (doc.richHtml && doc.richHtml.trim().length > 0) {
    return htmlToMarkdown(doc.richHtml).normalize("NFC");
  }
  return "";
}

function getDocHtml(doc: ManuscriptDoc): string {
  if (doc.richHtml && doc.richHtml.trim().length > 0) {
    return doc.richHtml.normalize("NFC");
  }
  return markdownToHtml(doc.markdown || "").normalize("NFC");
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Compiles ONLY the resolved export documents into both clean Markdown and Rich HTML,
 * with optional cover metadata, front matter, chapter numbering, page breaks, and back matter.
 */
export function compileExportBundle(
  project: BookProject,
  layout: PageLayoutConfig | undefined,
  opts: ExportCompileOptions
): CompiledExportBundle {
  const docs = resolveExportDocs(project, opts);
  const isSingle = opts.scope === "current" || docs.length === 1;

  const title = (
    opts.customTitle?.trim() ||
    (isSingle
      ? docs[0]?.title || project.title
      : layout?.coverTitle || project.title) ||
    "Untitled Document"
  ).normalize("NFC");

  const subtitle = (
    opts.customSubtitle !== undefined
      ? opts.customSubtitle
      : isSingle
      ? ""
      : layout?.coverSubtitle || ""
  )
    .trim()
    .normalize("NFC");

  const author = (
    opts.customAuthor?.trim() ||
    layout?.coverAuthor ||
    project.author ||
    "Author"
  ).normalize("NFC");

  const safeTitleEsc = title.replace(/"/g, '\\"');
  const safeSubEsc = subtitle.replace(/"/g, '\\"');
  const safeAuthEsc = author.replace(/"/g, '\\"');

  const yamlLines: string[] = [];
  if (opts.includeCoverPage || opts.scope === "book") {
    yamlLines.push("---");
    yamlLines.push(`title: "${safeTitleEsc}"`);
    if (subtitle) yamlLines.push(`subtitle: "${safeSubEsc}"`);
    if (author) yamlLines.push(`author: "${safeAuthEsc}"`);
    if (project.isbn?.trim()) {
      yamlLines.push(`identifier: "ISBN ${project.isbn.trim().replace(/"/g, '\\"')}"`);
    }
    if (project.publisher?.trim()) {
      yamlLines.push(`publisher: "${project.publisher.trim().replace(/"/g, '\\"')}"`);
    }
    yamlLines.push("---", "");
  }

  const mdParts: string[] = [];
  const htmlParts: string[] = [];

  if (opts.includeFrontMatter && project.frontMatter?.trim()) {
    const fm = project.frontMatter.trim().normalize("NFC");
    mdParts.push(fm);
    htmlParts.push(`<section class="export-front-matter">${markdownToHtml(fm)}</section>`);
  }

  docs.forEach((d, idx) => {
    const mdBody = getDocMarkdown(d);
    const htmlBody = getDocHtml(d);
    if (opts.autoNumberChapters && docs.length > 1) {
      mdParts.push(`# Chapter ${idx + 1}: ${d.title}\n\n${mdBody}`);
      htmlParts.push(
        `<section class="export-chapter"><h1>Chapter ${idx + 1}: ${escapeHtml(d.title)}</h1>${htmlBody}</section>`
      );
    } else {
      mdParts.push(mdBody);
      htmlParts.push(`<section class="export-doc">${htmlBody}</section>`);
    }
  });

  if (opts.includeBackMatter && project.backMatter?.trim()) {
    const bm = project.backMatter.trim().normalize("NFC");
    mdParts.push(`## Back Matter & Glossary\n\n${bm}`);
    htmlParts.push(
      `<section class="export-back-matter"><h2>Back Matter &amp; Glossary</h2>${markdownToHtml(bm)}</section>`
    );
  }

  const mdJoiner =
    opts.chapterPageBreaks && mdParts.length > 1
      ? "\n\n```{=typst}\n#pagebreak(weak: true)\n```\n\n"
      : "\n\n";
  const htmlJoiner =
    opts.chapterPageBreaks && htmlParts.length > 1
      ? `\n<hr class="page-break" style="page-break-before: always;" />\n`
      : "\n";

  const compiledMarkdown =
    (yamlLines.length > 0 ? `${yamlLines.join("\n")}\n` : "") +
    mdParts.join(mdJoiner);
  const compiledHtml = htmlParts.join(htmlJoiner);

  const plainCombined = docs.map((d) => getDocMarkdown(d)).join("\n");
  const totalWords = countWords(plainCombined);
  const totalChars = plainCombined.length;
  const hasMyanmar = /[\u1000-\u109F]/.test(plainCombined + title);
  const imgMatches = compiledHtml.match(/<img\b[^>]*src="data:image\//gi);
  const embeddedImageCount = imgMatches ? imgMatches.length : 0;

  return {
    docs,
    title,
    subtitle,
    author,
    defaultFilename: sanitizeExportFilename(title, isSingle ? "document" : "book"),
    compiledMarkdown,
    compiledHtml,
    totalWords,
    totalChars,
    hasMyanmar,
    embeddedImageCount,
  };
}
