/* 100% Offline Browser Export Engine — Real EPUB3, ODT, RTF, LaTeX, DocBook XML, HTML5, PDF, MD, TXT */
import JSZip from "jszip";
import { markdownToHtml } from "./markdown";
import { validateEpubPackage } from "../publishing/epubValidator";
import type { ExportFormat } from "./bridge";
import type { ExportPdfOptions } from "./exportCompiler";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeLatex(str: string): string {
  return str
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([#$%&_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}

function encodeRtfUnicode(str: string): string {
  let out = "";
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (str[i] === "\\" || str[i] === "{" || str[i] === "}") {
      out += `\\${str[i]}`;
    } else if (code === 10) {
      out += "\\par\n";
    } else if (code < 128) {
      out += str[i];
    } else {
      const signed = code > 32767 ? code - 65536 : code;
      out += `\\u${signed}?`;
    }
  }
  return out;
}

function stripMarkdownToPlainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```[^\n]*\n?/g, ""))
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|__|\*|_|~~|`)/g, "")
    .replace(/^>\s?/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function htmlToXhtmlSafe(html: string): string {
  return html
    .replace(/<br\s*>/gi, "<br/>")
    .replace(/<hr\s*>/gi, "<hr/>")
    .replace(/<img([^>]*?)>/gi, (m, attrs: string) =>
      attrs.trimEnd().endsWith("/") ? m : `<img${attrs}/>`
    )
    .replace(/&nbsp;/g, "&#160;");
}

export async function buildWebEpubBytes(
  markdownContent: string,
  title: string,
  author = "NekoFolio Author"
): Promise<Uint8Array> {
  const zip = new JSZip();
  const safeTitle = escapeXml(title || "Untitled Book");
  const safeAuthor = escapeXml(author || "Author");
  const uid = `urn:uuid:nekofolio-${Date.now()}`;
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent);
  const docLang = hasMy ? "my" : "en";
  const epubFontStack = hasMy
    ? '"Pyidaungsu", "Padauk", "Noto Sans Myanmar", Georgia, serif'
    : 'Charter, Georgia, "Times New Roman", serif';
  const bodyXhtml = htmlToXhtmlSafe(markdownToHtml(markdownContent));

  // EPUB spec requires mimetype to be uncompressed (STORE)
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    "OEBPS/styles.css",
    `body { font-family: ${epubFontStack}; line-height: 1.75; margin: 1.2em; color: #1f2937; }
h1, h2, h3 { line-height: 1.35; color: #111827; margin-top: 1.3em; }
blockquote { border-left: 3px solid #2563eb; padding-left: 1em; color: #4b5563; margin: 1em 0; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; }
th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
img { max-width: 100%; height: auto; }`
  );

  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${docLang}">
<head><title>Table of Contents</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol><li><a href="chapter1.xhtml">${safeTitle}</a></li></ol>
  </nav>
</body>
</html>`
  );

  zip.file(
    "OEBPS/chapter1.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="${docLang}">
<head>
  <meta charset="utf-8"/>
  <title>${safeTitle}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
${bodyXhtml}
</body>
</html>`
  );

  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${uid}</dc:identifier>
    <dc:title>${safeTitle}</dc:title>
    <dc:creator>${safeAuthor}</dc:creator>
    <dc:language>${docLang}</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="styles.css" media-type="text/css"/>
    <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="ch1"/>
  </spine>
</package>`
  );

  return await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export async function buildWebOdtBytes(
  markdownContent: string,
  title: string
): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file("mimetype", "application/vnd.oasis.opendocument.text", { compression: "STORE" });

  zip.file(
    "META-INF/manifest.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );

  const odtFont = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent) ? "Pyidaungsu" : "Liberation Serif";
  zip.file(
    "styles.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
  <office:styles>
    <style:default-style style:family="paragraph">
      <style:text-properties fo:font-family="${odtFont}" fo:font-size="12pt"/>
    </style:default-style>
  </office:styles>
</office:document-styles>`
  );

  const lines = markdownContent.split(/\r?\n/);
  const xmlBlocks: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const hMatch = /^(#{1,6})\s+(.*)$/.exec(line);
    if (hMatch) {
      const level = hMatch[1].length;
      xmlBlocks.push(
        `<text:h text:outline-level="${level}">${escapeXml(hMatch[2].replace(/[*_`]/g, ""))}</text:h>`
      );
    } else {
      xmlBlocks.push(
        `<text:p>${escapeXml(line.replace(/^[-*+]\s+/, "• ").replace(/[*_`]/g, ""))}</text:p>`
      );
    }
  }
  if (xmlBlocks.length === 0) {
    xmlBlocks.push(`<text:p>${escapeXml(title || "Untitled Document")}</text:p>`);
  }

  zip.file(
    "content.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">
  <office:body>
    <office:text>
      ${xmlBlocks.join("\n      ")}
    </office:text>
  </office:body>
</office:document-content>`
  );

  return await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export function buildWebRtfString(markdownContent: string): string {
  const lines = markdownContent.split(/\r?\n/);
  const body: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      body.push("\\par");
      continue;
    }
    const h1 = /^#\s+(.*)$/.exec(line);
    const h2 = /^##\s+(.*)$/.exec(line);
    const h3 = /^###\s+(.*)$/.exec(line);
    if (h1) {
      body.push(`{\\pard\\sa180\\b\\fs36 ${encodeRtfUnicode(h1[1])}\\par}`);
    } else if (h2) {
      body.push(`{\\pard\\sa140\\b\\fs28 ${encodeRtfUnicode(h2[1])}\\par}`);
    } else if (h3) {
      body.push(`{\\pard\\sa120\\b\\fs24 ${encodeRtfUnicode(h3[1])}\\par}`);
    } else {
      const clean = line.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`(.+?)`/g, "$1");
      body.push(`{\\pard\\sa120\\fs22 ${encodeRtfUnicode(clean)}\\par}`);
    }
  }
  const rtfHasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent);
  const rtfPrimary = rtfHasMy ? "Pyidaungsu" : "Calibri";
  return `{\\rtf1\\ansi\\ansicpg65001\\deff0{\\fonttbl{\\f0 ${rtfPrimary};}{\\f1 Georgia;}}\\f0\\fs22\n${body.join("\n")}\n}`;
}

export function buildWebLatexString(markdownContent: string, title: string): string {
  const texHasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent);
  const lines = markdownContent.split(/\r?\n/);
  const body: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      body.push("");
      continue;
    }
    if (line.startsWith("# ")) body.push(`\\section{${escapeLatex(line.slice(2))}}`);
    else if (line.startsWith("## ")) body.push(`\\subsection{${escapeLatex(line.slice(3))}}`);
    else if (line.startsWith("### ")) body.push(`\\subsubsection{${escapeLatex(line.slice(4))}}`);
    else if (line.startsWith("> ")) body.push(`\\begin{quote}${escapeLatex(line.slice(2))}\\end{quote}`);
    else body.push(escapeLatex(line));
  }
  return `\\documentclass[12pt,a4paper]{article}
\\usepackage{fontspec}
\\usepackage[margin=25mm]{geometry}
\\setmainfont{${texHasMy ? "Pyidaungsu" : "Georgia"}}
\\title{${escapeLatex(title || "NekoOffice Document")}}
\\date{\\today}
\\begin{document}
\\maketitle
${body.join("\n")}
\\end{document}
`;
}

export function buildWebDocBookXml(markdownContent: string, title: string): string {
  const dbLang = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent) ? "my" : "en";
  const lines = markdownContent.split(/\r?\n/);
  const paras: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const clean = line.replace(/^#{1,6}\s+/, "");
    paras.push(`    <para>${escapeXml(clean)}</para>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<article xmlns="http://docbook.org/ns/docbook" version="5.0" xml:lang="${dbLang}">
  <info>
    <title>${escapeXml(title || "NekoOffice Document")}</title>
  </info>
  <section>
    <title>${escapeXml(title || "Content")}</title>
${paras.join("\n")}
  </section>
</article>
`;
}

export function buildStandaloneWebHtml(
  markdownContent: string,
  title: string,
  options?: ExportPdfOptions
): string {
  const safeTitle = escapeXml(title || "NekoOffice Document");
  const htmlHasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent);
  const htmlLang = htmlHasMy ? "my" : "en";
  const htmlBody = markdownToHtml(markdownContent);
  const pageSize = options?.paperSize === "us-letter" ? "letter" : "A4";
  const orient = options?.orientation === "landscape" ? "landscape" : "portrait";
  const fontStack = htmlHasMy
    ? '"Pyidaungsu", "Padauk", "Noto Sans Myanmar", Georgia, serif'
    : 'Charter, Georgia, "Segoe UI", system-ui, serif';
  return `<!doctype html>
<html lang="${htmlLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    @page { size: ${pageSize} ${orient}; margin: 22mm; }
    :root { color-scheme: light dark; }
    body {
      font-family: ${fontStack};
      line-height: 1.78;
      max-width: 780px;
      margin: 0 auto;
      padding: 32px 24px 64px;
      color: #111827;
      background: #ffffff;
    }
    @media (prefers-color-scheme: dark) {
      body { color: #f1f5f9; background: #0f172a; }
      blockquote { color: #cbd5e1; }
      th, td { border-color: #334155; }
    }
    @media print {
      body { color: #111827 !important; background: #ffffff !important; padding: 0; max-width: none; }
    }
    h1, h2, h3 { line-height: 1.35; margin-top: 1.4em; }
    blockquote { border-left: 3px solid #ec4899; padding-left: 14px; color: #475569; margin: 14px 0; }
    table { border-collapse: collapse; width: 100%; margin: 14px 0; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
    img { max-width: 100%; height: auto; border-radius: 6px; }
    code { font-family: ui-monospace, Menlo, monospace; font-size: 0.9em; }
  </style>
</head>
<body>
  <article>${htmlBody}</article>
</body>
</html>`;
}

function buildWebRstString(markdownContent: string, title: string): string {
  const underline = (ch: string, s: string) => ch.repeat(Math.max(4, s.length));
  const out: string[] = [underline("=", title), title, underline("=", title), ""];
  for (const line of markdownContent.split("\n")) {
    const h1 = line.match(/^#\s+(.*)$/);
    const h2 = line.match(/^##\s+(.*)$/);
    const h3 = line.match(/^###\s+(.*)$/);
    if (h1) out.push(h1[1], underline("=", h1[1]), "");
    else if (h2) out.push(h2[1], underline("-", h2[1]), "");
    else if (h3) out.push(h3[1], underline("~", h3[1]), "");
    else out.push(line.replace(/\*\*(.+?)\*\*/g, "**$1**").replace(/`([^`]+)`/g, "``$1``"));
  }
  return out.join("\n");
}

function buildWebAsciidocString(markdownContent: string, title: string): string {
  const out: string[] = [`= ${title}`, ":toc:", ":icons: font", ""];
  for (const line of markdownContent.split("\n")) {
    const h = line.match(/^(#{1,5})\s+(.*)$/);
    if (h) out.push(`${"=".repeat(h[1].length + 1)} ${h[2]}`);
    else out.push(line.replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^\s*[-*]\s+/, "* "));
  }
  return out.join("\n");
}

function buildWebOrgString(markdownContent: string, title: string): string {
  const out: string[] = [`#+TITLE: ${title}`, `#+DATE: ${new Date().toISOString().slice(0, 10)}`, ""];
  for (const line of markdownContent.split("\n")) {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) out.push(`${"*".repeat(h[1].length)} ${h[2]}`);
    else out.push(line.replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/`([^`]+)`/g, "~$1~"));
  }
  return out.join("\n");
}

function buildWebTypstString(markdownContent: string, title: string, options?: ExportPdfOptions): string {
  const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent);
  const font = options?.fontFamily || (hasMy ? "Pyidaungsu" : "Charter");
  const paper = options?.paperSize === "us-letter" ? "us-letter" : "a4";
  const out: string[] = [
    `#set document(title: "${title.replace(/"/g, '\\"')}")`,
    `#set page(paper: "${paper}", margin: 2.2cm)`,
    `#set text(font: ("${font.replace(/"/g, "")}", "Pyidaungsu", "Padauk"), size: 11pt, lang: "${hasMy ? "my" : "en"}")`,
    `#set par(leading: 0.8em, justify: true)`,
    "",
  ];
  for (const line of markdownContent.split("\n")) {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) out.push(`${"=".repeat(h[1].length)} ${h[2]}`);
    else out.push(line.replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^\s*>\s?/, "#quote[") );
  }
  return out.join("\n");
}

function buildWebFountainString(markdownContent: string, title: string, author?: string): string {
  const out: string[] = [
    `Title: ${title}`,
    `Credit: Written by`,
    `Author: ${author || "Author"}`,
    `Draft date: ${new Date().toISOString().slice(0, 10)}`,
    "",
  ];
  for (const line of markdownContent.split("\n")) {
    const h = line.match(/^#{1,3}\s+(.*)$/);
    if (h) out.push(`.${h[1].toUpperCase()}`, "");
    else out.push(line.replace(/^>\s*/, ""));
  }
  return out.join("\n");
}

function buildWebJsonManuscript(markdownContent: string, title: string, options?: ExportPdfOptions): string {
  const paragraphs = markdownContent
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  return JSON.stringify(
    {
      format: "nekofolio-manuscript-json-v1",
      title,
      author: options?.author || "Author",
      exportedAt: new Date().toISOString(),
      wordCount: stripMarkdownToPlainText(markdownContent).split(/\s+/).filter(Boolean).length,
      paragraphs,
      markdown: markdownContent,
    },
    null,
    2
  );
}

function buildWebCsvOrTsvString(markdownContent: string, delimiter: "," | "\t"): string {
  const escapeCell = (s: string) => {
    const clean = s.replace(/\r?\n/g, " ").trim();
    if (delimiter === "," && /[",]/.test(clean)) return `"${clean.replace(/"/g, '""')}"`;
    return clean;
  };
  const lines = markdownContent.split("\n").map((l) => l.trim()).filter(Boolean);
  const tableRows = lines.filter((l) => l.startsWith("|") && l.endsWith("|") && !/^\|[\s:|-]+\|$/.test(l));
  if (tableRows.length > 0) {
    return tableRows
      .map((row) =>
        row
          .slice(1, -1)
          .split("|")
          .map((c) => escapeCell(c))
          .join(delimiter)
      )
      .join("\n");
  }
  const rows = [["Block", "Type", "Content"].join(delimiter)];
  lines.forEach((l, idx) => {
    const type = l.startsWith("#") ? "Heading" : l.startsWith(">") ? "Quote" : l.startsWith("-") ? "List" : "Paragraph";
    rows.push([String(idx + 1), type, escapeCell(l.replace(/^#+\s*|^>\s*|^[-*]\s*/, ""))].join(delimiter));
  });
  return rows.join("\n");
}

function buildWebFictionBook2Xml(markdownContent: string, title: string, author?: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const paras = markdownContent
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) =>
      p.startsWith("#")
        ? `      <subtitle>${esc(p.replace(/^#+\s*/, ""))}</subtitle>`
        : `      <p>${esc(p.replace(/[*_`]/g, ""))}</p>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
  <description>
    <title-info>
      <author><first-name>${esc(author || "Author")}</first-name></author>
      <book-title>${esc(title)}</book-title>
      <lang>my</lang>
    </title-info>
  </description>
  <body>
    <section>
      <title><p>${esc(title)}</p></title>
${paras}
    </section>
  </body>
</FictionBook>`;
}

function buildWebMediaWikiString(markdownContent: string, title: string): string {
  const out: string[] = [`= ${title} =`, ""];
  for (const line of markdownContent.split("\n")) {
    const h = line.match(/^(#{1,5})\s+(.*)$/);
    if (h) {
      const eq = "=".repeat(h[1].length + 1);
      out.push(`${eq} ${h[2]} ${eq}`);
    } else {
      out.push(
        line
          .replace(/\*\*(.+?)\*\*/g, "'''$1'''")
          .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1''$2''")
          .replace(/^\s*[-*]\s+/, "* ")
      );
    }
  }
  return out.join("\n");
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Builds the exported Blob + filename for any file-based browser export format (shared by download & Chrome File System Access).
 */
export async function buildBrowserExportFileBlob(
  markdownContent: string,
  outputFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<{ blob: Blob; filename: string; summary: string; mime: string }> {
  const safeBase = (outputFilename || "NekoFolio_Document").replace(/[<>:"/\\|?*]+/g, "_");

  if (format === "docx") {
    const { buildDocxBytesFromMarkdown } = await import("./docxEngine");
    const defaultLayout: Partial<import("../types/studio").PageLayoutConfig> = {
      paperSize: (options?.paperSize as import("../types/studio").PaperSize) || "a4",
      orientation: (options?.orientation as import("../types/studio").PageOrientation) || "portrait",
      margins: (options?.margins as import("../types/studio").PageMargins) || "normal",
      customMarginsMm: options?.customMarginsMm,
      columns: 1,
      showHeader: Boolean(options?.headerText),
      showFooter: Boolean(options?.footerText || options?.showPageNumbers),
      headerText: options?.headerText || "",
      footerText: options?.footerText || "",
      showPageNumbers: options?.showPageNumbers ?? true,
      differentFirstPage: false,
      pageBorder: "none",
    };
    const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(markdownContent);
    const bytes = await buildDocxBytesFromMarkdown(
      markdownContent,
      safeBase,
      options?.author || "NekoOffice Author",
      defaultLayout,
      hasMy
        ? options?.myanmarFontFamily || options?.fontFamily || "Pyidaungsu"
        : options?.fontFamily || "Calibri"
    );
    const mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    return {
      blob: new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime }),
      mime,
      filename: `${safeBase}.docx`,
      summary: `Saved Word OOXML (.docx): ${safeBase}.docx`,
    };
  }

  if (format === "doc") {
    const { buildWordCompatibleDocRtf } = await import("./legacyDocParser");
    const bytes = buildWordCompatibleDocRtf(markdownContent, safeBase, options?.author || "NekoFolio Author");
    const mime = "application/msword";
    return {
      blob: new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime }),
      mime,
      filename: `${safeBase}.doc`,
      summary: `Saved Word 97-2003 compatible (.doc): ${safeBase}.doc`,
    };
  }

  if (format === "epub") {
    const bytes = await buildWebEpubBytes(markdownContent, safeBase, options?.author);
    const report = await validateEpubPackage(bytes);
    const mime = "application/epub+zip";
    const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime });
    return {
      blob,
      mime,
      filename: `${safeBase}.epub`,
      summary: report.valid
        ? `Saved valid EPUB 3 E-Book: ${safeBase}.epub (${report.checksPassed}/${report.totalChecks} checks ✓)`
        : `Saved EPUB 3: ${safeBase}.epub (${report.checksPassed}/${report.totalChecks}: ${report.errors[0] || "review metadata"})`,
    };
  }

  if (format === "odt") {
    const bytes = await buildWebOdtBytes(markdownContent, safeBase);
    const mime = "application/vnd.oasis.opendocument.text";
    return {
      blob: new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime }),
      mime,
      filename: `${safeBase}.odt`,
      summary: `Saved OpenDocument: ${safeBase}.odt`,
    };
  }

  const textEntries: Partial<Record<ExportFormat, { content: string; mime: string; label: string }>> = {
    rtf: { content: buildWebRtfString(markdownContent), mime: "application/rtf;charset=utf-8", label: "Rich Text" },
    tex: { content: buildWebLatexString(markdownContent, safeBase), mime: "application/x-tex;charset=utf-8", label: "LaTeX source" },
    xml: { content: buildWebDocBookXml(markdownContent, safeBase), mime: "application/xml;charset=utf-8", label: "DocBook XML" },
    html: { content: buildStandaloneWebHtml(markdownContent, safeBase, options), mime: "text/html;charset=utf-8", label: "standalone webpage" },
    txt: { content: stripMarkdownToPlainText(markdownContent), mime: "text/plain;charset=utf-8", label: "Plain Text" },
    rst: { content: buildWebRstString(markdownContent, safeBase), mime: "text/x-rst;charset=utf-8", label: "reStructuredText" },
    adoc: { content: buildWebAsciidocString(markdownContent, safeBase), mime: "text/asciidoc;charset=utf-8", label: "AsciiDoc" },
    org: { content: buildWebOrgString(markdownContent, safeBase), mime: "text/org;charset=utf-8", label: "Org-Mode" },
    typ: { content: buildWebTypstString(markdownContent, safeBase, options), mime: "text/plain;charset=utf-8", label: "Typst Source" },
    fountain: { content: buildWebFountainString(markdownContent, safeBase, options?.author), mime: "text/plain;charset=utf-8", label: "Screenplay" },
    json: { content: buildWebJsonManuscript(markdownContent, safeBase, options), mime: "application/json;charset=utf-8", label: "Structured JSON" },
    csv: { content: buildWebCsvOrTsvString(markdownContent, ","), mime: "text/csv;charset=utf-8", label: "CSV Data" },
    tsv: { content: buildWebCsvOrTsvString(markdownContent, "\t"), mime: "text/tab-separated-values;charset=utf-8", label: "TSV Data" },
    fb2: { content: buildWebFictionBook2Xml(markdownContent, safeBase, options?.author), mime: "application/x-fictionbook+xml;charset=utf-8", label: "FictionBook 2.0 E-Book" },
    wiki: { content: buildWebMediaWikiString(markdownContent, safeBase), mime: "text/plain;charset=utf-8", label: "MediaWiki Markup" },
  };
  const chosen = textEntries[format] ?? {
    content: markdownContent,
    mime: "text/markdown;charset=utf-8",
    label: "Markdown",
  };
  const ext = format in textEntries ? format : "md";
  return {
    blob: new Blob([chosen.content], { type: chosen.mime }),
    mime: chosen.mime,
    filename: `${safeBase}.${ext}`,
    summary: `Saved ${chosen.label}: ${safeBase}.${ext}`,
  };
}

/**
 * Full 10-format 100% Offline Browser Exporter (PDF, EPUB3, ODT, RTF, HTML5, LaTeX, DocBook XML, MD, TXT).
 */
export async function exportInBrowserAllFormats(
  markdownContent: string,
  outputFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<string> {
  const safeBase = (outputFilename || "NekoFolio_Document").replace(/[<>:"/\\|?*]+/g, "_");

  if (format === "pdf") {
    const htmlDoc = buildStandaloneWebHtml(markdownContent, safeBase, options);
    const printWin = window.open("", "_blank", "width=920,height=740");
    if (printWin) {
      printWin.document.open();
      printWin.document.write(htmlDoc);
      printWin.document.close();
      setTimeout(() => {
        printWin.focus();
        printWin.print();
      }, 320);
      return `Opened Print-to-PDF dialog for ${safeBase}.pdf`;
    }
    triggerBlobDownload(new Blob([htmlDoc], { type: "text/html;charset=utf-8" }), `${safeBase}.print.html`);
    return `Downloaded print-ready ${safeBase}.print.html (open & Print → Save as PDF)`;
  }

  const built = await buildBrowserExportFileBlob(markdownContent, outputFilename, format, options);
  triggerBlobDownload(built.blob, built.filename);
  return built.summary;
}
