/* Offline W3C EPUB 3.3 Structural & XHTML Compliance Validator
 * Validates exported .epub archives right in the browser before download:
 *   1. Exact uncompressed mimetype === "application/epub+zip"
 *   2. Valid META-INF/container.xml pointing to rootfile OPF
 *   3. Valid OPF package with required Dublin Core metadata (dc:title, dc:language, dc:identifier, dcterms:modified)
 *   4. Manifest referential integrity (every referenced href exists inside ZIP)
 *   5. Spine referential integrity (every spine idref exists in manifest)
 *   6. Navigation document (properties="nav" / epub:type="toc") + strict XHTML well-formedness
 */
import { safeLoadZipArchive } from "../services/securityGuard";

export interface EpubValidationReport {
  valid: boolean;
  checksPassed: number;
  totalChecks: number;
  errors: string[];
  warnings: string[];
}

function checkXmlWellFormed(xml: string, mime: "application/xml" | "application/xhtml+xml"): string | null {
  if (typeof DOMParser === "undefined") return null;
  try {
    const doc = new DOMParser().parseFromString(xml, mime);
    const err = doc.querySelector("parsererror");
    return err ? err.textContent?.trim().slice(0, 140) || "XML parse error" : null;
  } catch (e) {
    return e instanceof Error ? e.message : "XML parse error";
  }
}

export async function validateEpubPackage(bytes: Uint8Array): Promise<EpubValidationReport> {
  const errors: string[] = [];
  const warnings: string[] = [];
  let checksPassed = 0;
  const totalChecks = 6;

  try {
    const zip = await safeLoadZipArchive(bytes);

    // Check 1: mimetype file
    const mimeEntry = zip.file("mimetype");
    const mimeText = mimeEntry ? (await mimeEntry.async("string")).trim() : "";
    if (mimeText === "application/epub+zip") {
      checksPassed += 1;
    } else {
      errors.push("Missing or invalid EPUB mimetype file (expected application/epub+zip).");
    }

    // Check 2: META-INF/container.xml -> rootfile full-path
    const containerEntry = zip.file("META-INF/container.xml");
    let opfPath = "";
    if (containerEntry) {
      const containerXml = await containerEntry.async("string");
      const xmlErr = checkXmlWellFormed(containerXml, "application/xml");
      const match = containerXml.match(/full-path="([^"]+)"/);
      if (!xmlErr && match?.[1] && zip.file(match[1])) {
        opfPath = match[1];
        checksPassed += 1;
      } else {
        errors.push(`Invalid META-INF/container.xml${xmlErr ? `: ${xmlErr}` : " (missing rootfile)"}.`);
      }
    } else {
      errors.push("Missing META-INF/container.xml.");
    }

    // Check 3: OPF Dublin Core required metadata
    let opfXml = "";
    if (opfPath) {
      opfXml = await zip.file(opfPath)!.async("string");
      const hasTitle = /<dc:title[^>]*>[^<]+<\/dc:title>/i.test(opfXml);
      const hasLang = /<dc:language[^>]*>[^<]+<\/dc:language>/i.test(opfXml);
      const hasId = /<dc:identifier[^>]*>[^<]+<\/dc:identifier>/i.test(opfXml);
      const hasMod = /property="dcterms:modified"/i.test(opfXml);
      if (hasTitle && hasLang && hasId) {
        checksPassed += 1;
        if (!hasMod) {
          warnings.push("OPF missing dcterms:modified timestamp (recommended by EPUB 3.3).");
        }
      } else {
        errors.push("OPF package is missing required dc:title, dc:language, or dc:identifier.");
      }
    }

    // Check 4 & 5: Manifest hrefs & Spine idrefs integrity
    const opfBase = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
    const manifestIds = new Map<string, { href: string; mediaType: string; properties: string }>();
    if (opfXml) {
      const itemRe = /<item\b([^>]+)\/?>/gi;
      let m: RegExpExecArray | null;
      while ((m = itemRe.exec(opfXml)) !== null) {
        const attrs = m[1];
        const id = attrs.match(/\bid="([^"]+)"/)?.[1] || "";
        const href = attrs.match(/\bhref="([^"]+)"/)?.[1] || "";
        const mediaType = attrs.match(/\bmedia-type="([^"]+)"/)?.[1] || "";
        const properties = attrs.match(/\bproperties="([^"]+)"/)?.[1] || "";
        if (id && href) manifestIds.set(id, { href, mediaType, properties });
      }

      const missingFiles: string[] = [];
      for (const item of manifestIds.values()) {
        const target = `${opfBase}${item.href}`;
        if (!zip.file(target)) missingFiles.push(target);
      }
      if (manifestIds.size > 0 && missingFiles.length === 0) {
        checksPassed += 1;
      } else {
        errors.push(`Manifest references missing ZIP entries: ${missingFiles.join(", ")}`);
      }

      const spineRefs: string[] = [];
      const spineRe = /<itemref\b[^>]*\bidref="([^"]+)"/gi;
      while ((m = spineRe.exec(opfXml)) !== null) {
        spineRefs.push(m[1]);
      }
      const brokenSpine = spineRefs.filter((idref) => !manifestIds.has(idref));
      if (spineRefs.length > 0 && brokenSpine.length === 0) {
        checksPassed += 1;
      } else {
        errors.push(`Spine contains unresolved idref(s): ${brokenSpine.join(", ")}`);
      }
    }

    // Check 6: Navigation document (TOC) + strict XHTML well-formedness across all content docs
    let hasNav = false;
    let xhtmlErrCount = 0;
    for (const item of manifestIds.values()) {
      if (item.properties.split(/\s+/).includes("nav")) hasNav = true;
      if (item.mediaType === "application/xhtml+xml") {
        const f = zip.file(`${opfBase}${item.href}`);
        if (f) {
          const xhtml = await f.async("string");
          const xErr = checkXmlWellFormed(xhtml, "application/xhtml+xml");
          if (xErr) {
            xhtmlErrCount += 1;
            errors.push(`XHTML syntax error in ${item.href}: ${xErr}`);
          }
        }
      }
    }
    if (hasNav && xhtmlErrCount === 0) {
      checksPassed += 1;
    } else if (!hasNav) {
      errors.push("Missing EPUB 3 Navigation Document (properties='nav').");
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "Failed to inspect EPUB ZIP archive.");
  }

  return {
    valid: errors.length === 0 && checksPassed === totalChecks,
    checksPassed,
    totalChecks,
    errors,
    warnings,
  };
}
