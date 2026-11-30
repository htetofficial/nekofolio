/* Canonical ProseMirror JSON-First Document Model
 * Stores ProseMirror JSON as the primary source of truth during editing,
 * and generates Plain Text, Markdown, or HTML lazily ONLY on demand
 * (export, Markdown view switch, AI analysis, disk sync) — eliminating
 * repeated full-book HTML→Markdown conversion on every keystroke.
 */
import { htmlToMarkdown, markdownToHtml } from "../services/markdown";
import type { ManuscriptDoc } from "../types/studio";

export interface PmJsonMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface PmJsonNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PmJsonNode[];
  marks?: PmJsonMark[];
  text?: string;
}

function escapeHtmlAttr(v: string): string {
  return v
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Ultra-fast recursive plain-text extractor directly over ProseMirror JSON
 * (Zero DOM allocation, zero HTML parsing).
 */
export function extractPlainTextFromPmJson(node: PmJsonNode | null | undefined): string {
  if (!node) return "";
  const chunks: string[] = [];

  const walk = (n: PmJsonNode) => {
    if (typeof n.text === "string") {
      chunks.push(n.text);
      return;
    }
    if (n.type === "hardBreak") {
      chunks.push("\n");
      return;
    }
    if (Array.isArray(n.content)) {
      for (let i = 0; i < n.content.length; i++) {
        walk(n.content[i]);
      }
    }
    if (
      n.type === "paragraph" ||
      n.type === "heading" ||
      n.type === "listItem" ||
      n.type === "blockquote" ||
      n.type === "codeBlock" ||
      n.type === "tableRow"
    ) {
      chunks.push("\n");
    }
  };

  walk(node);
  return chunks.join("").trim();
}

/**
 * Fast word counter operating directly on ProseMirror JSON.
 * Handles both whitespace-delimited languages and Myanmar script syllables/words.
 */
export function countWordsFromPmJson(node: PmJsonNode | null | undefined): number {
  if (!node) return 0;
  let total = 0;

  const walk = (n: PmJsonNode) => {
    if (typeof n.text === "string" && n.text.length > 0) {
      const trimmed = n.text.trim();
      if (trimmed) {
        const tokens = trimmed.split(/\s+/);
        for (let i = 0; i < tokens.length; i++) {
          const tok = tokens[i];
          if (!tok) continue;
          // Myanmar runs often omit spaces between words; approximate syllable groups if long run
          if (/[\u1000-\u109F]/.test(tok) && tok.length > 12) {
            total += Math.max(1, Math.round(tok.length / 4.5));
          } else {
            total += 1;
          }
        }
      }
      return;
    }
    if (Array.isArray(n.content)) {
      for (let i = 0; i < n.content.length; i++) {
        walk(n.content[i]);
      }
    }
  };

  walk(node);
  return total;
}

function renderMarksHtml(text: string, marks?: PmJsonMark[]): string {
  let out = escapeHtmlText(text);
  if (!marks || marks.length === 0) return out;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const attrs = m.attrs ?? {};
    switch (m.type) {
      case "bold":
        out = `<strong>${out}</strong>`;
        break;
      case "italic":
        out = `<em>${out}</em>`;
        break;
      case "underline":
        out = `<u>${out}</u>`;
        break;
      case "strike":
        out = `<s>${out}</s>`;
        break;
      case "code":
        out = `<code>${out}</code>`;
        break;
      case "subscript":
        out = `<sub>${out}</sub>`;
        break;
      case "superscript": {
        const ref = attrs.noteRef ? ` data-note-ref="${escapeHtmlAttr(String(attrs.noteRef))}"` : "";
        const kind = attrs.noteKind ? ` data-note-kind="${escapeHtmlAttr(String(attrs.noteKind))}"` : "";
        out = `<sup${ref}${kind}>${out}</sup>`;
        break;
      }
      case "highlight": {
        const bg = attrs.color ? ` style="background-color:${escapeHtmlAttr(String(attrs.color))}"` : "";
        out = `<mark${bg}>${out}</mark>`;
        break;
      }
      case "link": {
        const href = attrs.href ? escapeHtmlAttr(String(attrs.href)) : "#";
        out = `<a href="${href}">${out}</a>`;
        break;
      }
      case "textStyle": {
        const styles: string[] = [];
        if (attrs.color) styles.push(`color:${String(attrs.color)}`);
        if (attrs.fontFamily) styles.push(`font-family:"${String(attrs.fontFamily)}"`);
        if (attrs.fontSize) styles.push(`font-size:${String(attrs.fontSize)}`);
        if (attrs.letterSpacing) styles.push(`letter-spacing:${String(attrs.letterSpacing)}`);
        if (styles.length > 0) {
          out = `<span style="${escapeHtmlAttr(styles.join(";"))}">${out}</span>`;
        }
        break;
      }
      case "inlineCite": {
        const ids = attrs.citeIds ? ` data-cite-ids="${escapeHtmlAttr(String(attrs.citeIds))}"` : "";
        const raw = attrs.citeRaw ? ` data-cite-raw="${escapeHtmlAttr(String(attrs.citeRaw))}"` : "";
        const cls = attrs.className ? escapeHtmlAttr(String(attrs.className)) : "inline-cite-link";
        out = `<span class="${cls}"${ids}${raw}>${out}</span>`;
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function blockStyleAttrsHtml(attrs?: Record<string, unknown>): string {
  if (!attrs) return "";
  const parts: string[] = [];
  const styles: string[] = [];
  if (attrs.textAlign && attrs.textAlign !== "left") {
    styles.push(`text-align:${String(attrs.textAlign)}`);
  }
  if (attrs.lineHeight) {
    parts.push(`data-line-height="${escapeHtmlAttr(String(attrs.lineHeight))}"`);
    styles.push(`line-height:${String(attrs.lineHeight)}`);
  }
  if (attrs.spaceBefore) {
    parts.push(`data-space-before="${escapeHtmlAttr(String(attrs.spaceBefore))}"`);
    styles.push(`margin-top:${String(attrs.spaceBefore)}pt`);
  }
  if (attrs.spaceAfter) {
    parts.push(`data-space-after="${escapeHtmlAttr(String(attrs.spaceAfter))}"`);
    styles.push(`margin-bottom:${String(attrs.spaceAfter)}pt`);
  }
  if (attrs.firstIndent) {
    parts.push(`data-first-indent="${escapeHtmlAttr(String(attrs.firstIndent))}"`);
    styles.push(`text-indent:${String(attrs.firstIndent)}mm`);
  }
  if (attrs.styleId) parts.push(`data-style-id="${escapeHtmlAttr(String(attrs.styleId))}"`);
  if (attrs.indent) parts.push(`data-indent="${escapeHtmlAttr(String(attrs.indent))}"`);
  if (attrs.paraBg) parts.push(`data-para-bg="${escapeHtmlAttr(String(attrs.paraBg))}"`);
  if (attrs.paraBorder) parts.push(`data-para-border="${escapeHtmlAttr(String(attrs.paraBorder))}"`);
  if (styles.length > 0) parts.push(`style="${escapeHtmlAttr(styles.join(";"))}"`);
  return parts.length > 0 ? " " + parts.join(" ") : "";
}

/**
 * Pure-JS ProseMirror JSON → HTML serializer (works on main thread, Web Workers & Node tests).
 */
export function pmJsonToHtml(node: PmJsonNode | null | undefined): string {
  if (!node) return "";

  const render = (n: PmJsonNode): string => {
    if (n.type === "text") {
      return renderMarksHtml(n.text ?? "", n.marks);
    }
    const inner = Array.isArray(n.content) ? n.content.map(render).join("") : "";
    const attrs = n.attrs ?? {};
    switch (n.type) {
      case "doc":
        return inner;
      case "paragraph":
        return `<p${blockStyleAttrsHtml(attrs)}>${inner}</p>`;
      case "heading": {
        const lvl = Math.min(6, Math.max(1, Number(attrs.level || 1)));
        return `<h${lvl}${blockStyleAttrsHtml(attrs)}>${inner}</h${lvl}>`;
      }
      case "blockquote":
        return `<blockquote${blockStyleAttrsHtml(attrs)}>${inner}</blockquote>`;
      case "codeBlock": {
        const lang = attrs.language ? ` class="language-${escapeHtmlAttr(String(attrs.language))}"` : "";
        return `<pre><code${lang}>${inner}</code></pre>`;
      }
      case "bulletList":
        return `<ul>${inner}</ul>`;
      case "orderedList":
        return `<ol>${inner}</ol>`;
      case "listItem":
        return `<li>${inner}</li>`;
      case "horizontalRule":
        return `<hr />`;
      case "hardBreak":
        return `<br />`;
      case "sectionBreak":
        return `<div data-section-break="${escapeHtmlAttr(String(attrs.sectionType || "nextPage"))}" class="doc-section-break-bar"></div>`;
      case "image": {
        const src = attrs.src ? ` src="${escapeHtmlAttr(String(attrs.src))}"` : "";
        const alt = attrs.alt ? ` alt="${escapeHtmlAttr(String(attrs.alt))}"` : "";
        const st = attrs.style ? ` style="${escapeHtmlAttr(String(attrs.style))}"` : "";
        return `<img${src}${alt}${st} />`;
      }
      case "table": {
        const ts = attrs.tableStyle ? ` data-table-style="${escapeHtmlAttr(String(attrs.tableStyle))}"` : "";
        return `<table${ts}><tbody>${inner}</tbody></table>`;
      }
      case "tableRow":
        return `<tr>${inner}</tr>`;
      case "tableHeader": {
        const bg = attrs.backgroundColor ? ` style="background-color:${escapeHtmlAttr(String(attrs.backgroundColor))}"` : "";
        return `<th${bg}>${inner}</th>`;
      }
      case "tableCell": {
        const bg = attrs.backgroundColor ? ` style="background-color:${escapeHtmlAttr(String(attrs.backgroundColor))}"` : "";
        return `<td${bg}>${inner}</td>`;
      }
      default:
        return inner;
    }
  };

  return render(node);
}

function renderMarksMd(text: string, marks?: PmJsonMark[]): string {
  if (!marks || marks.length === 0) return text;
  let out = text;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    switch (m.type) {
      case "code":
        out = `\`${out}\``;
        break;
      case "bold":
        out = `**${out}**`;
        break;
      case "italic":
        out = `*${out}*`;
        break;
      case "strike":
        out = `~~${out}~~`;
        break;
      case "link": {
        const href = String(m.attrs?.href ?? "");
        out = href ? `[${out}](${href})` : out;
        break;
      }
      default:
        break;
    }
  }
  return out;
}

/**
 * Direct ProseMirror JSON → Markdown serializer (zero DOMParser overhead!).
 * Generated lazily ONLY on demand (Markdown editor toggle, export, AI, disk sync).
 */
export function pmJsonToMarkdown(doc: PmJsonNode | null | undefined): string {
  if (!doc) return "";
  const lines: string[] = [];

  const inlineText = (nodes?: PmJsonNode[]): string => {
    if (!nodes) return "";
    let s = "";
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.type === "text") s += renderMarksMd(n.text ?? "", n.marks);
      else if (n.type === "hardBreak") s += "  \n";
      else if (n.type === "image") s += `![${String(n.attrs?.alt ?? "")}](${String(n.attrs?.src ?? "")})`;
      else if (n.content) s += inlineText(n.content);
    }
    return s;
  };

  const renderBlock = (n: PmJsonNode, indent = "") => {
    switch (n.type) {
      case "doc":
        n.content?.forEach((c) => renderBlock(c, indent));
        break;
      case "heading": {
        const lvl = Math.min(6, Math.max(1, Number(n.attrs?.level || 1)));
        lines.push(`${"#".repeat(lvl)} ${inlineText(n.content)}`);
        lines.push("");
        break;
      }
      case "paragraph": {
        const txt = inlineText(n.content);
        lines.push(`${indent}${txt}`);
        lines.push("");
        break;
      }
      case "blockquote": {
        const inner = pmJsonToMarkdown({ type: "doc", content: n.content ?? [] })
          .split("\n")
          .map((l) => `> ${l}`)
          .join("\n");
        lines.push(inner);
        lines.push("");
        break;
      }
      case "codeBlock": {
        const lang = String(n.attrs?.language ?? "");
        lines.push("```" + lang);
        lines.push(inlineText(n.content));
        lines.push("```");
        lines.push("");
        break;
      }
      case "bulletList": {
        n.content?.forEach((li) => {
          const txt = inlineText(li.content?.[0]?.content ?? li.content);
          lines.push(`${indent}- ${txt}`);
        });
        lines.push("");
        break;
      }
      case "orderedList": {
        n.content?.forEach((li, idx) => {
          const txt = inlineText(li.content?.[0]?.content ?? li.content);
          lines.push(`${indent}${idx + 1}. ${txt}`);
        });
        lines.push("");
        break;
      }
      case "horizontalRule":
      case "sectionBreak":
        lines.push("---");
        lines.push("");
        break;
      case "table": {
        const rows = n.content ?? [];
        rows.forEach((row, rIdx) => {
          const cells = (row.content ?? []).map((cell) =>
            inlineText(cell.content).replace(/\n+/g, " ").replace(/\|/g, "\\|").trim()
          );
          lines.push(`| ${cells.join(" | ")} |`);
          if (rIdx === 0) {
            lines.push(`| ${cells.map(() => "---").join(" | ")} |`);
          }
        });
        lines.push("");
        break;
      }
      default:
        if (n.content) n.content.forEach((c) => renderBlock(c, indent));
        break;
    }
  };

  renderBlock(doc);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Lazily resolve a ManuscriptDoc's Markdown representation ONLY when needed.
 */
export function resolveDocMarkdown(doc: ManuscriptDoc): string {
  if (!doc.markdownDirty && doc.markdown) return doc.markdown;
  if (doc.pmJson) {
    return pmJsonToMarkdown(doc.pmJson as unknown as PmJsonNode);
  }
  if (doc.richHtml) {
    return htmlToMarkdown(doc.richHtml);
  }
  return doc.markdown || "";
}

/**
 * Lazily resolve a ManuscriptDoc's HTML representation ONLY when needed (export, print, DOCX).
 */
export function resolveDocHtml(doc: ManuscriptDoc): string {
  if (!doc.markdownDirty && doc.richHtml) return doc.richHtml;
  if (doc.pmJson) {
    return pmJsonToHtml(doc.pmJson as unknown as PmJsonNode);
  }
  if (doc.richHtml) return doc.richHtml;
  return markdownToHtml(doc.markdown || "");
}
