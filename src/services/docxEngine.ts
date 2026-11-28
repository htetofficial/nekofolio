import { renderAsync } from "docx-preview";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertInchesToTwip,
} from "docx";
import type { PageLayoutConfig } from "../types/studio";

export async function renderDocxWithPreview(
  bytes: Uint8Array,
  container: HTMLElement
): Promise<void> {
  container.innerHTML = "";
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  await renderAsync(blob, container, undefined, {
    className: "docx-preview-sheet",
    inWrapper: true,
    ignoreWidth: false,
    ignoreHeight: false,
    ignoreFonts: false,
    breakPages: true,
    ignoreLastRenderedPageBreak: false,
    renderHeaders: true,
    renderFooters: true,
    renderFootnotes: true,
    renderEndnotes: true,
    useBase64URL: true,
  });
}

function parseInlineRuns(line: string, fontFamily: string): TextRun[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  if (tokens.length === 0) {
    return [new TextRun({ text: line, font: fontFamily })];
  }
  return tokens.map((tok) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return new TextRun({ text: tok.slice(2, -2), bold: true, font: fontFamily });
    }
    if (tok.startsWith("*") && tok.endsWith("*")) {
      return new TextRun({ text: tok.slice(1, -1), italics: true, font: fontFamily });
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return new TextRun({ text: tok.slice(1, -1), font: "Menlo" });
    }
    return new TextRun({ text: tok, font: fontFamily });
  });
}

function paperDimensionsTwip(layout: PageLayoutConfig): {
  width: number;
  height: number;
} {
  switch (layout.paperSize) {
    case "letter":
      return {
        width: convertInchesToTwip(8.5),
        height: convertInchesToTwip(11),
      };
    case "a5":
      return {
        width: convertInchesToTwip(5.83),
        height: convertInchesToTwip(8.27),
      };
    case "book6x9":
      return {
        width: convertInchesToTwip(6),
        height: convertInchesToTwip(9),
      };
    default:
      // A4: 210mm x 297mm = 8.27in x 11.69in
      return {
        width: convertInchesToTwip(8.27),
        height: convertInchesToTwip(11.69),
      };
  }
}

export async function buildDocxBytesFromMarkdown(
  markdown: string,
  title: string,
  author: string,
  layout: PageLayoutConfig,
  fontFamily = "Padauk"
): Promise<Uint8Array> {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const children: (Paragraph | Table)[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      children.push(new Paragraph({ text: "" }));
      continue;
    }

    if (trimmed === "---" || trimmed === "***" || trimmed === "\\pagebreak") {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    if (trimmed.startsWith("# ")) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          children: parseInlineRuns(trimmed.slice(2), fontFamily),
        })
      );
      continue;
    }
    if (trimmed.startsWith("## ")) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: parseInlineRuns(trimmed.slice(3), fontFamily),
        })
      );
      continue;
    }
    if (trimmed.startsWith("### ")) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          children: parseInlineRuns(trimmed.slice(4), fontFamily),
        })
      );
      continue;
    }

    if (trimmed.startsWith("|")) {
      const tblLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tblLines.push(lines[i].trim());
        i++;
      }
      i--;
      const dataRows = tblLines
        .filter((l) => !/^\|[\s:-|]+\|$/.test(l))
        .map((l) =>
          l
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim())
        );
      if (dataRows.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: dataRows.map(
              (row, rIdx) =>
                new TableRow({
                  tableHeader: rIdx === 0,
                  children: row.map(
                    (cell) =>
                      new TableCell({
                        borders: {
                          top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                          bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                          left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                          right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                        },
                        children: [
                          new Paragraph({
                            children: parseInlineRuns(cell, fontFamily),
                          }),
                        ],
                      })
                  ),
                })
            ),
          })
        );
        continue;
      }
    }

    if (trimmed.startsWith("> ")) {
      children.push(
        new Paragraph({
          indent: { left: convertInchesToTwip(0.4) },
          children: [
            new TextRun({
              text: trimmed.slice(2),
              italics: true,
              font: fontFamily,
            }),
          ],
        })
      );
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          children: parseInlineRuns(trimmed.slice(2), fontFamily),
        })
      );
      continue;
    }

    children.push(
      new Paragraph({
        children: parseInlineRuns(trimmed, fontFamily),
      })
    );
  }

  const size = paperDimensionsTwip(layout);
  const marginInches =
    layout.margins === "narrow" ? 0.5 : layout.margins === "wide" ? 1.25 : 1.0;
  const marginTwip = convertInchesToTwip(marginInches);

  const doc = new Document({
    title,
    creator: author,
    sections: [
      {
        properties: {
          titlePage: layout.differentFirstPage,
          page: {
            size: {
              width: size.width,
              height: size.height,
              orientation:
                layout.orientation === "landscape"
                  ? PageOrientation.LANDSCAPE
                  : PageOrientation.PORTRAIT,
            },
            margin: {
              top: marginTwip,
              bottom: marginTwip,
              left: marginTwip,
              right: marginTwip,
            },
          },
          column:
            layout.columns > 1
              ? { count: layout.columns, space: convertInchesToTwip(0.3) }
              : undefined,
        },
        headers: layout.showHeader
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: layout.headerText || title,
                        size: 18,
                        color: "64748B",
                        font: fontFamily,
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        footers:
          layout.showFooter || layout.showPageNumbers
            ? {
                default: new Footer({
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        ...(layout.footerText
                          ? [
                              new TextRun({
                                text: `${layout.footerText}   ·   `,
                                size: 18,
                                color: "64748B",
                                font: fontFamily,
                              }),
                            ]
                          : []),
                        ...(layout.showPageNumbers
                          ? [
                              new TextRun({
                                children: [
                                  "Page ",
                                  PageNumber.CURRENT,
                                  " of ",
                                  PageNumber.TOTAL_PAGES,
                                ],
                                size: 18,
                                color: "64748B",
                                font: fontFamily,
                              }),
                            ]
                          : []),
                      ],
                    }),
                  ],
                }),
              }
            : undefined,
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}
