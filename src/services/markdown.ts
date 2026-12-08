/**
 * Lightweight, deterministic HTML <-> Markdown converter for Tiptap <-> CodeMirror sync.
 * Keeps standard book-writing elements (headings, bold, italic, code, lists, blockquotes, hr)
 * clean and predictable without heavy runtime dependencies.
 */

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");

  function walk(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent ?? "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return "";
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const styleId = el.getAttribute("data-style-id");
    const outlineAttr = el.getAttribute("data-outline-level");
    const children = Array.from(el.childNodes).map(walk).join("");

    const hasExplicitStyle =
      Boolean(styleId) &&
      !["h1", "h2", "h3", "h4", "h5", "h6", "normal", "quote", "code"].includes(styleId!);

    const wrapStyled = (inner: string) => {
      const attrs = [
        `data-style-id="${styleId}"`,
        outlineAttr !== null ? `data-outline-level="${outlineAttr}"` : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<${tag} ${attrs}>${inner}</${tag}>\n\n`;
    };

    switch (tag) {
      case "head":
      case "style":
      case "script":
      case "meta":
      case "title":
        return "";
      case "h1":
        return hasExplicitStyle
          ? wrapStyled(children.trim())
          : `# ${children.trim()}\n\n`;
      case "h2":
        return hasExplicitStyle
          ? wrapStyled(children.trim())
          : `## ${children.trim()}\n\n`;
      case "h3":
        return hasExplicitStyle
          ? wrapStyled(children.trim())
          : `### ${children.trim()}\n\n`;
      case "h4":
        return hasExplicitStyle
          ? wrapStyled(children.trim())
          : `#### ${children.trim()}\n\n`;
      case "h5":
        return hasExplicitStyle
          ? wrapStyled(children.trim())
          : `##### ${children.trim()}\n\n`;
      case "h6":
        return hasExplicitStyle
          ? wrapStyled(children.trim())
          : `###### ${children.trim()}\n\n`;
      case "p": {
        const trimmed = children.trim();
        if (hasExplicitStyle && trimmed) return wrapStyled(trimmed);
        return trimmed ? `${trimmed}\n\n` : "\n";
      }
      case "br":
        return "\n";
      case "strong":
      case "b":
        return children.trim() ? `**${children.trim()}**` : "";
      case "em":
      case "i":
        return children.trim() ? `*${children.trim()}*` : "";
      case "s":
      case "del":
        return children.trim() ? `~~${children.trim()}~~` : "";
      case "u":
        return children ? `<u>${children}</u>` : "";
      case "sub":
        return children ? `<sub>${children}</sub>` : "";
      case "sup":
        return children ? `<sup>${children}</sup>` : "";
      case "mark": {
        const bg = el.getAttribute("data-color") || el.style.backgroundColor || "";
        return children
          ? `<mark${bg ? ` data-color="${bg}" style="background-color:${bg}"` : ""}>${children}</mark>`
          : "";
      }
      case "span": {
        const st = el.getAttribute("style");
        return st && children ? `<span style="${st}">${children}</span>` : children;
      }
      case "a": {
        const href = el.getAttribute("href");
        return href ? `[${children.trim() || href}](${href})` : children;
      }
      case "img": {
        const src = el.getAttribute("src");
        const alt = el.getAttribute("alt") ?? "";
        return src ? `![${alt}](${src})\n\n` : "";
      }
      case "table": {
        const rows = Array.from(el.querySelectorAll("tr"));
        if (rows.length === 0) return "";
        const colCount = Math.max(
          1,
          ...rows.map((tr) => tr.querySelectorAll("th, td").length)
        );
        const mdRows = rows.map((tr) => {
          const rawCells = Array.from(tr.querySelectorAll("th, td")).map((td) =>
            walk(td)
              .replace(/\r?\n+/g, " ")
              .replace(/\s+/g, " ")
              .replace(/\|/g, "\\|")
              .trim()
          );
          while (rawCells.length < colCount) rawCells.push("");
          return `| ${rawCells.join(" | ")} |`;
        });
        const sep = `| ${Array(colCount).fill("---").join(" | ")} |`;
        return `${mdRows[0]}\n${sep}\n${mdRows.slice(1).join("\n")}\n\n`;
      }
      case "code":
        return el.parentElement?.tagName.toLowerCase() === "pre"
          ? children
          : `\`${children}\``;
      case "pre":
        return `\`\`\`\n${children.trimEnd()}\n\`\`\`\n\n`;
      case "blockquote":
        return (
          children
            .trim()
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n") + "\n\n"
        );
      case "ul":
        return (
          Array.from(el.children)
            .map((li) => {
              if (li.getAttribute("data-type") === "taskItem") {
                const chk = li.getAttribute("data-checked") === "true" ? "x" : " ";
                return `- [${chk}] ${walk(li).trim()}`;
              }
              return `- ${walk(li).trim()}`;
            })
            .join("\n") + "\n\n"
        );
      case "ol":
        return (
          Array.from(el.children)
            .map((li, idx) => `${idx + 1}. ${walk(li).trim()}`)
            .join("\n") + "\n\n"
        );
      case "li":
        return children;
      case "hr":
        return `---\n\n`;
      default:
        return children;
    }
  }

  return walk(doc.body)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatInline(text: string): string {
  // Preserve safe inline HTML formatting tags (<u>, <mark>, <sub>, <sup>, <span style=...>) while escaping plain angle brackets
  const tokens: string[] = [];
  let safe = text.replace(
    /<(\/?(?:u|sub|sup|mark|span))(\s+(?:style|data-color)="[^"]*")?\s*>/gi,
    (_m, tagName: string, attrs?: string) => {
      const idx = tokens.length;
      tokens.push(`<${tagName}${attrs || ""}>`);
      return `__INK_TAG_${idx}__`;
    }
  );
  let out = escapeHtml(safe);
  out = out.replace(/__INK_TAG_(\d+)__/g, (_m, i) => tokens[Number(i)] ?? "");
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a href="$2">$1</a>'
  );
  out = out.replace(/~~([^~]+)~~/g, "<s>$1</s>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (trimmed[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += trimmed[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  const t = line.trim();
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(t);
}

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const htmlParts: string[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let listType: "ul" | "ol" | "task" | null = null;
  let listItems: string[] = [];

  const flushList = () => {
    if (!listType || listItems.length === 0) return;
    if (listType === "task") {
      htmlParts.push(`<ul data-type="taskList">${listItems.join("")}</ul>`);
    } else {
      htmlParts.push(`<${listType}>${listItems.join("")}</${listType}>`);
    }
    listType = null;
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      flushList();
      if (inCodeBlock) {
        htmlParts.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    // Markdown / GFM Table block
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      flushList();
      const headerCells = splitTableRow(trimmed);
      i += 1; // skip separator
      const bodyRows: string[][] = [];
      while (i + 1 < lines.length && lines[i + 1].trim().includes("|")) {
        const nextTrimmed = lines[i + 1].trim();
        if (!nextTrimmed || isTableSeparator(nextTrimmed)) break;
        bodyRows.push(splitTableRow(nextTrimmed));
        i += 1;
      }
      const thead = `<thead><tr>${headerCells
        .map((c) => `<th><p>${formatInline(c)}</p></th>`)
        .join("")}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map(
          (row) =>
            `<tr>${headerCells
              .map((_, idx) => `<td><p>${formatInline(row[idx] ?? "")}</p></td>`)
              .join("")}</tr>`
        )
        .join("")}</tbody>`;
      htmlParts.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgMatch) {
      flushList();
      htmlParts.push(
        `<img src="${escapeHtml(imgMatch[2])}" alt="${escapeHtml(imgMatch[1])}" />`
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      flushList();
      htmlParts.push("<hr>");
      continue;
    }

    const styledBlockMatch = /^<(p|h1|h2|h3|blockquote)\s+([^>]*data-style-id="[^"]+"[^>]*)>([\s\S]*)<\/\1>$/.exec(trimmed);
    if (styledBlockMatch) {
      flushList();
      const [, stTag, stAttrs, stInner] = styledBlockMatch;
      htmlParts.push(`<${stTag} ${stAttrs}>${formatInline(stInner)}</${stTag}>`);
      continue;
    }

    if (trimmed.startsWith("###### ")) {
      flushList();
      htmlParts.push(`<h6>${formatInline(trimmed.slice(7))}</h6>`);
      continue;
    }
    if (trimmed.startsWith("##### ")) {
      flushList();
      htmlParts.push(`<h5>${formatInline(trimmed.slice(6))}</h5>`);
      continue;
    }
    if (trimmed.startsWith("#### ")) {
      flushList();
      htmlParts.push(`<h4>${formatInline(trimmed.slice(5))}</h4>`);
      continue;
    }
    if (trimmed.startsWith("### ")) {
      flushList();
      htmlParts.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
      continue;
    }
    if (trimmed.startsWith("## ")) {
      flushList();
      htmlParts.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
      continue;
    }
    if (trimmed.startsWith("# ")) {
      flushList();
      htmlParts.push(`<h1>${formatInline(trimmed.slice(2))}</h1>`);
      continue;
    }

    if (trimmed.startsWith("> ")) {
      flushList();
      htmlParts.push(`<blockquote><p>${formatInline(trimmed.slice(2))}</p></blockquote>`);
      continue;
    }

    const taskMatch = /^[-*]\s+\[([ xX])\]\s*(.*)$/.exec(trimmed);
    if (taskMatch) {
      if (listType !== "task") {
        flushList();
        listType = "task";
      }
      const isDone = taskMatch[1].toLowerCase() === "x";
      listItems.push(
        `<li data-type="taskItem" data-checked="${isDone ? "true" : "false"}"><p>${formatInline(taskMatch[2])}</p></li>`
      );
      continue;
    }

    const ulMatch = /^[-*]\s+(.*)$/.exec(trimmed);
    if (ulMatch) {
      if (listType !== "ul") {
        flushList();
        listType = "ul";
      }
      listItems.push(`<li><p>${formatInline(ulMatch[1])}</p></li>`);
      continue;
    }

    const olMatch = /^\d+\.\s+(.*)$/.exec(trimmed);
    if (olMatch) {
      if (listType !== "ol") {
        flushList();
        listType = "ol";
      }
      listItems.push(`<li><p>${formatInline(olMatch[1])}</p></li>`);
      continue;
    }

    flushList();
    htmlParts.push(`<p>${formatInline(trimmed)}</p>`);
  }

  flushList();
  return htmlParts.join("") || "<p></p>";
}
