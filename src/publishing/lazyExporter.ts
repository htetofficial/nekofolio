/* Lazy On-Demand Publishing Facade
 * Converts canonical ProseMirror JSON documents into Markdown, HTML, DOCX, EPUB, or PDF
 * strictly ON DEMAND (at export or view switch time), never during active typing.
 */
import { resolveDocHtml, resolveDocMarkdown } from "../editor-core/documentModel";
import { exportInBrowserAllFormats } from "../services/webExportEngine";
import type { ExportFormat } from "../services/bridge";
import type { ExportPdfOptions } from "../services/exportCompiler";
import type { ManuscriptDoc } from "../types/studio";

export function materializeDocForExport(doc: ManuscriptDoc): {
  markdown: string;
  html: string;
} {
  return {
    markdown: resolveDocMarkdown(doc),
    html: resolveDocHtml(doc),
  };
}

export async function exportDocumentLazy(
  doc: ManuscriptDoc,
  outputFilename: string,
  format: ExportFormat,
  options?: ExportPdfOptions
): Promise<string> {
  const { markdown } = materializeDocForExport(doc);
  return await exportInBrowserAllFormats(markdown, outputFilename, format, options);
}
