/**
 * Neko Ecosystem Registry & Shared Cross-App Helpers
 * Connects all 6 standalone apps in one cohesive offline-first bilingual ecosystem:
 *  - NekoFolio  (Word & Book Writer)
 *  - NekoGrid   (Myanmar Spreadsheets & Charts)
 *  - NekoFrame  (Presentations & Lossless PPTX)
 *  - NekoPress  (Book Typesetting, Paged.js Print Proofs & EPUB/PDF Publishing)
 *  - NekoReader (Offline E-Book Library & Reader — Foliate-js + Native Engine)
 *  - NekoNote   (Fast Bilingual Notes, Checklists & Reading Quotes Vault)
 */
import JSZip from "jszip";
import { sanitizeDocumentHtml } from "./securityGuard";

export type NekoAppId =
  | "nekofolio"
  | "nekogrid"
  | "nekoframe"
  | "nekopress"
  | "nekoreader"
  | "nekonote";

export interface NekoAppMeta {
  id: NekoAppId;
  name: string;
  taglineEn: string;
  taglineMy: string;
  extBadge: string;
  color: string;
  emoji: string;
  experimental?: boolean;
}

export const NEKO_ECOSYSTEM_APPS: NekoAppMeta[] = [
  {
    id: "nekofolio",
    name: "NekoFolio",
    taglineEn: "Word Processor & Manuscript Studio",
    taglineMy: "မြန်မာ-အင်္ဂလိပ် စာစီစာရိုက်",
    extBadge: ".docx",
    color: "#2563eb",
    emoji: "✍️",
  },
  {
    id: "nekogrid",
    name: "NekoGrid",
    taglineEn: "Spreadsheets, Charts & 35+ Formulas",
    taglineMy: "ဇယားတွက်ချက်မှုနှင့် Charts",
    extBadge: ".xlsx",
    color: "#059669",
    emoji: "📊",
    experimental: true,
  },
  {
    id: "nekoframe",
    name: "NekoFrame",
    taglineEn: "Slides, Presenter View & Lossless PPTX",
    taglineMy: "တင်ဆက်မှု Slide နှင့် PPTX",
    extBadge: ".pptx",
    color: "#d97706",
    emoji: "🎞️",
    experimental: true,
  },
  {
    id: "nekopress",
    name: "NekoPress",
    taglineEn: "Book Typesetting & Paged.js Print Proof",
    taglineMy: "စာအုပ်စာမျက်နှာခွဲ ပုံနှိပ်စတူဒီယို",
    extBadge: "Book",
    color: "#7c3aed",
    emoji: "📖",
  },
  {
    id: "nekoreader",
    name: "NekoReader",
    taglineEn: "Offline E-Book Library (EPUB · CBZ · FB2)",
    taglineMy: "E-Book စာအုပ်စင်နှင့် စာဖတ်အက်ပ်",
    extBadge: ".epub",
    color: "#0891b2",
    emoji: "📚",
  },
  {
    id: "nekonote",
    name: "NekoNote",
    taglineEn: "Quick Notes, Checklists & Reading Quotes",
    taglineMy: "မှတ်စုတိုများနှင့် စာရင်းမှတ်အက်ပ်",
    extBadge: ".md",
    color: "#ec4899",
    emoji: "📝",
  },
];

export interface NekoCompanionAppMeta {
  id: "hub" | "wiki" | "type" | "keyboard" | "connect";
  name: string;
  taglineEn: string;
  taglineMy: string;
  emoji: string;
  color: string;
  path: string;
}

export const NEKO_COMPANION_WEB_APPS: NekoCompanionAppMeta[] = [
  {
    id: "hub",
    name: "Neko Hub",
    taglineEn: "App Store, Desktop & Mobile Downloads",
    taglineMy: "App Store နှင့် Desktop/Mobile ဒေါင်းလုဒ်များ",
    emoji: "🐱",
    color: "#6366f1",
    path: "hub/",
  },
  {
    id: "wiki",
    name: "NekoWiki",
    taglineEn: "Offline Encyclopedia, Glossary & Study Packs",
    taglineMy: "Offline စွယ်စုံကျမ်းနှင့် ဝေါဟာရအဘိဓာန်",
    emoji: "🌐",
    color: "#0ea5e9",
    path: "wiki/",
  },
  {
    id: "type",
    name: "NekoType",
    taglineEn: "Touch Typing Trainer, Pronunciation & Dict",
    taglineMy: "လက်ကွက်လေ့ကျင့်ခန်းနှင့် အင်္ဂလိပ်အသံထွက်",
    emoji: "⌨️",
    color: "#10b981",
    path: "type/",
  },
  {
    id: "keyboard",
    name: "Neko Keyboard",
    taglineEn: "Multilingual Web & Mobile Keyboard Studio",
    taglineMy: "မြန်မာ-အင်္ဂလိပ်-ပါဠိ ကီးဘုတ်စတူဒီယို",
    emoji: "✨",
    color: "#ec4899",
    path: "keyboard/",
  },
  {
    id: "connect",
    name: "Neko Connect",
    taglineEn: "P2P Cross-Device File Share & Handoff",
    taglineMy: "စက်တစ်ခုမှတစ်ခု ဖိုင်လွှဲပြောင်းချိတ်ဆက်မှု",
    emoji: "🔗",
    color: "#0f766e",
    path: "connect/",
  },
];

export interface SlideDraftItem {
  title: string;
  body: string;
}

/**
 * Converts a NekoFolio Word/Markdown document into structured slide drafts for NekoFrame.
 */
export function markdownToNekoFrameSlides(docTitle: string, markdown: string): SlideDraftItem[] {
  const lines = (markdown || "").replace(/\r\n/g, "\n").split("\n");
  const slides: SlideDraftItem[] = [];
  let curTitle = docTitle || "Presentation";
  let curBody: string[] = [];

  const flush = () => {
    const bodyText = curBody.join("\n").trim();
    if (curTitle.trim() || bodyText) {
      slides.push({
        title: curTitle.trim() || `Slide ${slides.length + 1}`,
        body: bodyText || "Key highlights & talking points",
      });
    }
    curBody = [];
  };

  for (const raw of lines) {
    const t = raw.trim();
    const hMatch = /^#{1,3}\s+(.+)$/.exec(t);
    if (hMatch) {
      if (curBody.length > 0 || slides.length > 0) flush();
      curTitle = hMatch[1].replace(/\*\*/g, "").trim();
    } else if (t && !/^\|[\s:-|]+\|$/.test(t) && t !== "---") {
      curBody.push(t.replace(/^[-*]\s+/, "• ").replace(/\*\*(.*?)\*\*/g, "$1"));
    }
  }
  flush();
  return slides.slice(0, 24);
}

/**
 * Parses the first HTML <table> from a Word document into a 2D cell matrix for NekoGrid.
 */
export function extractFirstHtmlTableMatrix(richHtml: string): string[][] | null {
  if (!richHtml || !/<table[\s>]/i.test(richHtml)) return null;
  try {
    const dom = new DOMParser().parseFromString(richHtml, "text/html");
    const tbl = dom.querySelector("table");
    if (!tbl) return null;
    const rows = Array.from(tbl.querySelectorAll("tr"));
    if (rows.length === 0) return null;
    return rows.map((tr) =>
      Array.from(tr.children)
        .filter((c) => c.tagName === "TH" || c.tagName === "TD")
        .map((c) => (c.textContent || "").trim())
    );
  } catch {
    return null;
  }
}

export function getNekoAppMeta(id: NekoAppId): NekoAppMeta {
  return NEKO_ECOSYSTEM_APPS.find((a) => a.id === id) || NEKO_ECOSYSTEM_APPS[0];
}

export function escapeXmlText(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Converts arbitrary HTML5 (including Tiptap output with &nbsp;, void tags, etc.)
 * into 100% strictly well-formed XML/XHTML body markup so EPUB 3.3 readers
 * (including foliate-js, Apple Books & Calibre) NEVER throw XML parse errors!
 */
export function htmlToStrictXhtmlFragment(rawHtml: string): string {
  const clean = sanitizeDocumentHtml(rawHtml || "<p></p>");
  try {
    const parser = new DOMParser();
    const htmlDoc = parser.parseFromString(`<div>${clean}</div>`, "text/html");
    const wrapper = htmlDoc.body.firstElementChild;
    if (wrapper) {
      const serializer = new XMLSerializer();
      let out = "";
      for (const node of Array.from(wrapper.childNodes)) {
        out += serializer.serializeToString(node);
      }
      // Strip redundant xmlns injected on direct children & normalize non-breaking spaces
      return out
        .replace(/\s+xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, "")
        .replace(/&nbsp;/g, "&#160;");
    }
  } catch {
    // fallback below
  }
  return clean
    .replace(/&nbsp;/g, "&#160;")
    .replace(/<br\s*>/gi, "<br/>")
    .replace(/<hr\s*>/gi, "<hr/>")
    .replace(/<img\b([^>]*)>/gi, (_m, attrs: string) =>
      attrs.trim().endsWith("/") ? `<img${attrs}>` : `<img${attrs}/>`
    );
}

export interface EpubChapterInput {
  id?: string;
  title: string;
  html: string;
}

/**
 * Builds a strictly valid EPUB 3.3 archive File from one or more chapters
 * (uncompressed `mimetype` first, valid XHTML 1.1/EPUB3 navigation + spine).
 */
export async function buildValidEpub3File(
  bookTitle: string,
  author: string,
  chapters: EpubChapterInput[]
): Promise<File> {
  const safeChapters =
    chapters.length > 0
      ? chapters
      : [{ title: bookTitle || "Chapter 1", html: "<p>Empty manuscript.</p>" }];

  const zip = new JSZip();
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

  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const uid = `urn:uuid:nekofolio-${Date.now()}`;

  const manifestItems = safeChapters
    .map(
      (_, i) =>
        `    <item id="ch${i + 1}" href="chapter${i + 1}.xhtml" media-type="application/xhtml+xml"/>`
    )
    .join("\n");
  const spineItems = safeChapters.map((_, i) => `    <itemref idref="ch${i + 1}"/>`).join("\n");
  const navItems = safeChapters
    .map(
      (ch, i) =>
        `      <li><a href="chapter${i + 1}.xhtml">${escapeXmlText(ch.title || `Chapter ${i + 1}`)}</a></li>`
    )
    .join("\n");

  const joinedText = safeChapters.map((c) => `${c.title} ${c.html}`).join(" ");
  const hasMy = /[\u1000-\u109F\uAA60-\uAA7F]/.test(joinedText);
  const epubLang = hasMy ? "my" : "en";
  const epubFont = hasMy
    ? '"Pyidaungsu","Noto Sans Myanmar",Georgia,serif'
    : 'Charter,Georgia,"Times New Roman",serif';

  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">${uid}</dc:identifier>
    <dc:title>${escapeXmlText(bookTitle || "Untitled Book")}</dc:title>
    <dc:creator>${escapeXmlText(author || "NekoOffice Author")}</dc:creator>
    <dc:language>${epubLang}</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
${manifestItems}
  </manifest>
  <spine>
${spineItems}
  </spine>
</package>`
  );

  zip.file(
    "OEBPS/nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><meta charset="utf-8"/><title>Table of Contents</title></head>
<body>
  <nav epub:type="toc">
    <h1>Contents</h1>
    <ol>
${navItems}
    </ol>
  </nav>
</body>
</html>`
  );

  safeChapters.forEach((ch, i) => {
    const xhtmlBody = htmlToStrictXhtmlFragment(ch.html);
    zip.file(
      `OEBPS/chapter${i + 1}.xhtml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXmlText(ch.title || `Chapter ${i + 1}`)}</title>
  <style>
    body { font-family: ${epubFont}; line-height: 1.75; margin: 1.2em; }
    h1, h2, h3 { line-height: 1.35; }
    p { margin: 0.55em 0; }
    table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    td, th { border: 1px solid #cbd5e1; padding: 6px 8px; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <h1>${escapeXmlText(ch.title || `Chapter ${i + 1}`)}</h1>
  ${xhtmlBody}
</body>
</html>`
    );
  });

  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  const safeFile = (bookTitle || "nekofolio-book").replace(/[^a-zA-Z0-9\u1000-\u109F_-]+/g, "-");
  return new File([blob], `${safeFile || "book"}.epub`, { type: "application/epub+zip" });
}
