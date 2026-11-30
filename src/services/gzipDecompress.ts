/**
 * Capability-Based Gzip Decompression Helper (Safari 15+ / iPadOS 15+ Compatible)
 *
 * - Primary path (Safari 16.4+, Chrome 80+, Firefox 113+): Native `DecompressionStream("gzip")`.
 * - Fallback path (Safari 15.x / 16.0–16.3 lacking `DecompressionStream`):
 *   Parses RFC 1952 gzip header/trailer and lazily inflates the raw DEFLATE stream via JSZip
 *   (already bundled on demand — zero extra dependencies, zero startup cost).
 */

function wrapRawDeflateAsSingleEntryZip(
  deflatePayload: Uint8Array,
  crc32Bytes: Uint8Array,
  isizeBytes: Uint8Array
): Uint8Array {
  const nameBytes = new Uint8Array([0x64]); // "d"
  const compSize = deflatePayload.byteLength;
  const localHeaderSize = 30 + nameBytes.length;
  const cdHeaderSize = 46 + nameBytes.length;
  const eocdSize = 22;
  const totalSize = localHeaderSize + compSize + cdHeaderSize + eocdSize;

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  // Local file header (PK\x03\x04)
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true); // version needed
  view.setUint16(6, 0, true); // flags
  view.setUint16(8, 8, true); // method = DEFLATE
  view.setUint16(10, 0, true); // mod time
  view.setUint16(12, 0, true); // mod date
  out.set(crc32Bytes, 14);
  view.setUint32(18, compSize, true);
  out.set(isizeBytes, 22);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true);
  out.set(nameBytes, 30);

  // Raw DEFLATE stream
  out.set(deflatePayload, localHeaderSize);

  // Central directory header (PK\x01\x02)
  const cdOffset = localHeaderSize + compSize;
  view.setUint32(cdOffset, 0x02014b50, true);
  view.setUint16(cdOffset + 4, 20, true);
  view.setUint16(cdOffset + 6, 20, true);
  view.setUint16(cdOffset + 8, 0, true);
  view.setUint16(cdOffset + 10, 8, true); // DEFLATE
  view.setUint16(cdOffset + 12, 0, true);
  view.setUint16(cdOffset + 14, 0, true);
  out.set(crc32Bytes, cdOffset + 16);
  view.setUint32(cdOffset + 20, compSize, true);
  out.set(isizeBytes, cdOffset + 24);
  view.setUint16(cdOffset + 28, nameBytes.length, true);
  view.setUint16(cdOffset + 30, 0, true);
  view.setUint16(cdOffset + 32, 0, true);
  view.setUint16(cdOffset + 34, 0, true);
  view.setUint16(cdOffset + 36, 0, true);
  view.setUint32(cdOffset + 38, 0, true);
  view.setUint32(cdOffset + 42, 0, true); // local header offset
  out.set(nameBytes, cdOffset + 46);

  // End of Central Directory (PK\x05\x06)
  const eocdOffset = cdOffset + cdHeaderSize;
  view.setUint32(eocdOffset, 0x06054b50, true);
  view.setUint16(eocdOffset + 4, 0, true);
  view.setUint16(eocdOffset + 6, 0, true);
  view.setUint16(eocdOffset + 8, 1, true);
  view.setUint16(eocdOffset + 10, 1, true);
  view.setUint32(eocdOffset + 12, cdHeaderSize, true);
  view.setUint32(eocdOffset + 16, cdOffset, true);
  view.setUint16(eocdOffset + 20, 0, true);

  return out;
}

async function gunzipViaJsZipFallback(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf);
  if (bytes.byteLength < 18 || bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 0x08) {
    return new TextDecoder("utf-8").decode(buf);
  }
  const flg = bytes[3];
  let offset = 10;
  if (flg & 0x04) {
    const xlen = bytes[offset] | (bytes[offset + 1] << 8);
    offset += 2 + xlen;
  }
  if (flg & 0x08) {
    while (offset < bytes.byteLength && bytes[offset] !== 0) offset++;
    offset++;
  }
  if (flg & 0x10) {
    while (offset < bytes.byteLength && bytes[offset] !== 0) offset++;
    offset++;
  }
  if (flg & 0x02) {
    offset += 2;
  }
  if (offset >= bytes.byteLength - 8) {
    return "";
  }
  const deflatePayload = bytes.subarray(offset, bytes.byteLength - 8);
  const crc32Bytes = bytes.subarray(bytes.byteLength - 8, bytes.byteLength - 4);
  const isizeBytes = bytes.subarray(bytes.byteLength - 4);
  const zipBytes = wrapRawDeflateAsSingleEntryZip(deflatePayload, crc32Bytes, isizeBytes);
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(zipBytes);
  const entry = zip.file("d");
  return entry ? await entry.async("string") : "";
}

export async function decompressGzipToUtf8(buf: ArrayBuffer): Promise<string> {
  const head = new Uint8Array(buf.slice(0, 2));
  const isGzip = head[0] === 0x1f && head[1] === 0x8b;
  if (!isGzip) {
    return new TextDecoder("utf-8").decode(buf);
  }
  if (typeof DecompressionStream === "function") {
    try {
      const ds = new DecompressionStream("gzip");
      const stream = new Blob([buf]).stream().pipeThrough(ds);
      return await new Response(stream).text();
    } catch {
      // Fall through to pure-JS fallback if WebKit DecompressionStream fails
    }
  }
  return await gunzipViaJsZipFallback(buf);
}
