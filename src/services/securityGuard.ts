/**
 * NekoFolio Security & Integrity Guard (v0.3.0)
 *
 * Centralizes:
 * 1. DOMPurify HTML Sanitization for all imported/pasted/rendered documents (blocks XSS, scripts, event handlers, javascript: URIs).
 * 2. ZIP Safety & Zip-Slip / Zip-Bomb protection for .docx, .xlsx, .pptx, .epub, .odt archives.
 * 3. Web Crypto AES-256-GCM + PBKDF2-SHA256 (120,000 iterations) local encryption for sensitive Autofill passwords.
 * 4. Strict GitHub Release download URL allowlist & SHA-256 checksum helpers.
 */
import DOMPurify from "dompurify";
import JSZip from "jszip";

// --- 1. DOMPurify Document HTML Sanitization ---
const ALLOWED_HTML_TAGS = [
  "p", "br", "hr", "div", "span", "section", "article", "header", "footer", "aside", "nav", "main",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "strong", "b", "em", "i", "u", "s", "strike", "del", "ins", "mark", "sub", "sup", "small", "code", "pre", "blockquote", "q", "cite", "abbr",
  "ul", "ol", "li", "dl", "dt", "dd",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col", "caption",
  "a", "img", "figure", "figcaption",
];

const ALLOWED_HTML_ATTR = [
  "href", "title", "alt", "src", "width", "height", "style", "class", "id",
  "colspan", "rowspan", "align", "valign", "dir", "lang", "target", "rel",
  "data-track-id", "data-author", "data-timestamp", "data-change-type", "data-footnote-id",
  "data-comment-id", "data-cols", "data-type", "data-checked",
];

export function sanitizeDocumentHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return "";
  try {
    return DOMPurify.sanitize(dirtyHtml, {
      ALLOWED_TAGS: ALLOWED_HTML_TAGS,
      ALLOWED_ATTR: ALLOWED_HTML_ATTR,
      ALLOW_DATA_ATTR: true,
      FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "applet", "form", "input", "button", "meta", "link", "base"],
      FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur", "formaction"],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|blob):|data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,|#|\/)/i,
    });
  } catch {
    // Fallback regex strip if DOMPurify ever fails in a non-DOM worker context
    return dirtyHtml
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<(?:iframe|object|embed|applet|base|meta)[^>]*>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/javascript:/gi, "blocked:");
  }
}

// --- 2. Safe ZIP Archive Loader (Zip-Slip + Zip-Bomb Protection) ---
export interface SafeZipOptions {
  maxArchiveBytes?: number; // compressed input size limit
  maxEntries?: number;
  maxTotalUncompressedBytes?: number;
}

const DEFAULT_ZIP_OPTS: Required<SafeZipOptions> = {
  maxArchiveBytes: 85 * 1024 * 1024, // 85 MB
  maxEntries: 3000,
  maxTotalUncompressedBytes: 220 * 1024 * 1024, // 220 MB uncompressed cap
};

export function isSafeZipEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.includes("\0")) return false;
  const normalized = entryPath.replace(/\\/g, "/");
  if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) return false;
  const segments = normalized.split("/");
  return !segments.some((seg) => seg === "..");
}

export async function safeLoadZipArchive(
  input: File | Blob | ArrayBuffer | Uint8Array,
  opts: SafeZipOptions = {}
): Promise<JSZip> {
  const cfg = { ...DEFAULT_ZIP_OPTS, ...opts };
  const inputSize =
    input instanceof Blob
      ? input.size
      : input instanceof ArrayBuffer
      ? input.byteLength
      : input.byteLength;

  if (inputSize > cfg.maxArchiveBytes) {
    throw new Error(
      `Archive exceeds safe size limit (${Math.round(cfg.maxArchiveBytes / (1024 * 1024))} MB).`
    );
  }

  const zip = await JSZip.loadAsync(input);
  const paths = Object.keys(zip.files);

  if (paths.length > cfg.maxEntries) {
    throw new Error(`Archive contains too many entries (${paths.length} > ${cfg.maxEntries}).`);
  }

  let estimatedUncompressed = 0;
  for (const p of paths) {
    if (!isSafeZipEntryPath(p)) {
      throw new Error(`Blocked unsafe ZIP entry path: "${p}"`);
    }
    const f = zip.files[p] as JSZip.JSZipObject & { _data?: { uncompressedSize?: number } };
    const uSize = Number(f._data?.uncompressedSize || 0);
    if (Number.isFinite(uSize) && uSize > 0) {
      estimatedUncompressed += uSize;
      if (estimatedUncompressed > cfg.maxTotalUncompressedBytes) {
        throw new Error(
          `Blocked potential ZIP bomb (uncompressed size exceeds ${Math.round(
            cfg.maxTotalUncompressedBytes / (1024 * 1024)
          )} MB).`
        );
      }
    }
  }

  return zip;
}

// --- 3. Local AES-256-GCM + PBKDF2-SHA256 Vault Encryption (Web Crypto) ---
export interface EncryptedSecretBlob {
  v: 1;
  alg: "AES-GCM";
  saltB64: string;
  ivB64: string;
  ctB64: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function isWebCryptoAvailable(): boolean {
  return typeof crypto !== "undefined" && Boolean(crypto.subtle);
}

async function deriveVaultKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );
  return await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as BufferSource,
      iterations: 120000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptVaultSecret(
  plaintext: string,
  passphrase: string
): Promise<EncryptedSecretBlob> {
  if (!isWebCryptoAvailable()) {
    throw new Error("Secure Web Crypto API is unavailable in this context.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    encoded
  );
  return {
    v: 1,
    alg: "AES-GCM",
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ctB64: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptVaultSecret(
  blob: EncryptedSecretBlob,
  passphrase: string
): Promise<string> {
  if (!isWebCryptoAvailable()) {
    throw new Error("Secure Web Crypto API is unavailable in this context.");
  }
  const salt = base64ToBytes(blob.saltB64);
  const iv = base64ToBytes(blob.ivB64);
  const ct = base64ToBytes(blob.ctB64);
  const key = await deriveVaultKey(passphrase, salt);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    ct as unknown as BufferSource
  );
  return new TextDecoder().decode(plainBuf);
}

export function isEncryptedSecretString(raw: string): boolean {
  return raw.startsWith("__NEKO_ENC_V1__:");
}

export function serializeEncryptedSecret(blob: EncryptedSecretBlob): string {
  return `__NEKO_ENC_V1__:${JSON.stringify(blob)}`;
}

export function parseEncryptedSecret(raw: string): EncryptedSecretBlob | null {
  if (!isEncryptedSecretString(raw)) return null;
  try {
    const parsed = JSON.parse(raw.slice("__NEKO_ENC_V1__:".length)) as EncryptedSecretBlob;
    if (parsed?.v === 1 && parsed.alg === "AES-GCM" && parsed.saltB64 && parsed.ivB64 && parsed.ctB64) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

// --- 4. SHA-256 Digest & Trusted Release Download URL Verification ---
export async function sha256Hex(input: string | ArrayBuffer | Uint8Array): Promise<string> {
  const bytes =
    typeof input === "string"
      ? new TextEncoder().encode(input)
      : input instanceof Uint8Array
      ? input
      : new Uint8Array(input);
  if (isWebCryptoAvailable()) {
    const hashBuf = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Lightweight FNV-1a fallback when crypto.subtle is restricted on non-HTTPS local IP
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function isTrustedReleaseDownloadUrl(url: string, repoSlug = "htetofficial/nekofolio"): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "github.com") {
      return u.pathname.toLowerCase().startsWith(`/${repoSlug.toLowerCase()}/releases/`);
    }
    if (host === "objects.githubusercontent.com" || host === "release-assets.githubusercontent.com") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
