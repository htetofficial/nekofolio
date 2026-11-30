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
    `body { font-family: "Pyidaungsu", "Padauk", "Noto Sans Myanmar", Georgia, serif; line-height: 1.78; margin: 1.2em; color: #1f2937; }
h1, h2, h3 { line-height: 1.35; color: #111827; margin-top: 1.3em; }
blockquote { border-left: 3px solid #ec4899; padding-left: 1em; color: #4b5563; margin: 1em 0; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; }
th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
img { max-width: 100%; height: auto; }`
  );

  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="my">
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
<html xmlns="http://www.w3.org/1999/xhtml" lang="my">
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
    <dc:language>my</dc:language>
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

  zip.file(
    "styles.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
  <office:styles>
    <style:default-style style:family="paragraph">
      <style:text-properties fo:font-family="Pyidaungsu" fo:font-size="12pt"/>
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
  return `{\\rtf1\\ansi\\ansicpg65001\\deff0{\\fonttbl{\\f0 Pyidaungsu;}{\\f1 Georgia;}}\\f0\\fs22\n${body.join("\n")}\n}`;
}

export function buildWebLatexString(markdownContent: string, title: string): string {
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
\\setmainfont{Pyidaungsu}
\\title{${escapeLatex(title || "NekoFolio Document")}}
\\date{\\today}
\\begin{document}
\\maketitle
${body.join("\n")}
\\end{document}
`;
}

export function buildWebDocBookXml(markdownContent: string, title: string): string {
  const lines = markdownContent.split(/\r?\n/);
  const paras: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const clean = line.replace(/^#{1,6}\s+/, "");
    paras.push(`    <para>${escapeXml(clean)}</para>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<article xmlns="http://docbook.org/ns/docbook" version="5.0" xml:lang="my">
  <info>
    <title>${escapeXml(title || "NekoFolio Document")}</title>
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
  const safeTitle = escapeXml(title || "NekoFolio Document");
  const htmlBody = markdownToHtml(markdownContent);
  const pageSize = options?.paperSize === "us-letter" ? "letter" : "A4";
  const orient = options?.orientation === "landscape" ? "landscape" : "portrait";
  return `<!doctype html>
<html lang="my">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    @page { size: ${pageSize} ${orient}; margin: 22mm; }
    :root { color-scheme: light dark; }
    body {
      font-family: "Pyidaungsu", "Padauk", "Noto Sans Myanmar", Georgia, serif;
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
    // Popup-blocked fallback: download print-ready HTML
    triggerBlobDownload(new Blob([htmlDoc], { type: "text/html;charset=utf-8" }), `${safeBase}.print.html`);
    return `Downloaded print-ready ${safeBase}.print.html (open & Print → Save as PDF)`;
  }

  if (format === "epub") {
    const bytes = await buildWebEpubBytes(markdownContent, safeBase, options?.author);
    const report = await validateEpubPackage(bytes);
    triggerBlobDownload(
      new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
        type: "application/epub+zip",
      }),
      `${safeBase}.epub`
    );
    return report.valid
      ? `Downloaded valid EPUB 3 E-Book: ${safeBase}.epub (EPUB3 Check: ${report.checksPassed}/${report.totalChecks} passed ✓)`
      : `Downloaded EPUB 3: ${safeBase}.epub (Check ${report.checksPassed}/${report.totalChecks}: ${report.errors[0] || "review metadata"})`;
  }

  if (format === "odt") {
    const bytes = await buildWebOdtBytes(markdownContent, safeBase);
    triggerBlobDownload(
      new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
        type: "application/vnd.oasis.opendocument.text",
      }),
      `${safeBase}.odt`
    );
    return `Downloaded OpenDocument: ${safeBase}.odt`;
  }

  if (format === "rtf") {
    const rtf = buildWebRtfString(markdownContent);
    triggerBlobDownload(new Blob([rtf], { type: "application/rtf;charset=utf-8" }), `${safeBase}.rtf`);
    return `Downloaded Rich Text: ${safeBase}.rtf`;
  }

  if (format === "tex") {
    const tex = buildWebLatexString(markdownContent, safeBase);
    triggerBlobDownload(new Blob([tex], { type: "application/x-tex;charset=utf-8" }), `${safeBase}.tex`);
    return `Downloaded LaTeX source: ${safeBase}.tex`;
  }

  if (format === "xml") {
    const xml = buildWebDocBookXml(markdownContent, safeBase);
    triggerBlobDownload(new Blob([xml], { type: "application/xml;charset=utf-8" }), `${safeBase}.xml`);
    return `Downloaded DocBook XML: ${safeBase}.xml`;
  }

  if (format === "html") {
    const html = buildStandaloneWebHtml(markdownContent, safeBase, options);
    triggerBlobDownload(new Blob([html], { type: "text/html;charset=utf-8" }), `${safeBase}.html`);
    return `Downloaded standalone webpage: ${safeBase}.html`;
  }

  if (format === "txt") {
    const txt = stripMarkdownToPlainText(markdownContent);
    triggerBlobDownload(new Blob([txt], { type: "text/plain;charset=utf-8" }), `${safeBase}.txt`);
    return `Downloaded Plain Text: ${safeBase}.txt`;
  }

  // Default: Markdown (.md)
  triggerBlobDownload(new Blob([markdownContent], { type: "text/markdown;charset=utf-8" }), `${safeBase}.md`);
  return `Downloaded Markdown: ${safeBase}.md`;
}
