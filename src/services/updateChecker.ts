/**
 * NekoFolio — macOS .dmg Version Update Checker & Support Constants
 *
 * 100% Offline-Safe:
 * - Never throws or blocks when offline.
 * - Uses GitHub Releases API (supports both Alpha pre-releases & stable releases).
 * - Caches passive background checks for 12 hours to stay gentle on rate limits;
 *   manual "Check for .dmg Update" always bypasses cache.
 */

import { isTrustedReleaseDownloadUrl } from "./securityGuard";

export const CURRENT_APP_VERSION = "0.3.1";
export const CURRENT_APP_IS_ALPHA = false;
export const CURRENT_APP_LABEL = "v0.3.1";

export const GITHUB_REPO_SLUG = "htetofficial/nekofolio";
export const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases?per_page=10`;
export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO_SLUG}/releases`;

export const SUPPORT_EMAIL = "htethtet2025ideahub@gmail.com";
export const SUPPORT_MAILTO_URL =
  `mailto:${SUPPORT_EMAIL}` +
  `?subject=${encodeURIComponent("Support / Donate to NekoFolio 💝")}` +
  `&body=${encodeURIComponent(
    "မင်္ဂလာပါ Htet၊\n" +
      "NekoFolio ကို အလှူငွေဖြင့် Support ပံ့ပိုးချင်ပါတယ်။ ငွေလွှဲလှူဒါန်းရမည့် အချက်အလက်လေး ပေးပို့ပေးပါဦးနော်။\n\n" +
      "Hi Htet,\n" +
      "I would love to support NekoFolio's development with a donation! Could you please share your donation details?\n\n" +
      "Thank you!"
  )}`;

const CACHE_KEY = "nekofolio_dmg_update_cache_v1";
const PASSIVE_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export type DmgUpdateStatus = "idle" | "checking" | "up-to-date" | "update-available" | "offline" | "error";

export interface DmgUpdateCheckResult {
  status: Exclude<DmgUpdateStatus, "idle" | "checking">;
  currentVersion: string;
  currentLabel: string;
  latestTag: string;
  latestVersion: string;
  releaseName: string;
  releaseUrl: string;
  publishedAt: string;
  isPrerelease: boolean;
  notesSnippet: string;
  dmgName: string;
  dmgUrl: string;
  dmgSizeBytes: number;
  dmgSizeLabel: string;
  dmgSha256?: string;
  checksumAssetUrl?: string;
  trustedOrigin?: boolean;
  checkedAt: number;
  errorMessage?: string;
}

interface GitHubReleaseAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleaseItem {
  tag_name?: string;
  name?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  body?: string;
  assets?: GitHubReleaseAsset[];
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  pre: string[];
}

function parseSemver(raw: string): ParsedSemver {
  const cleaned = raw.trim().replace(/^v/i, "");
  const [corePart, ...preParts] = cleaned.split("-");
  const nums = corePart.split(".").map((n) => {
    const parsed = parseInt(n.replace(/[^0-9]/g, ""), 10);
    return Number.isFinite(parsed) ? parsed : 0;
  });
  const preStr = preParts.join("-");
  return {
    major: nums[0] ?? 0,
    minor: nums[1] ?? 0,
    patch: nums[2] ?? 0,
    pre: preStr ? preStr.split(".").filter(Boolean) : [],
  };
}

/**
 * Returns:
 *  > 0 if remote release is NEWER than local app build
 *    0 if same version
 *  < 0 if remote release is older
 */
export function compareReleaseToCurrent(remoteTag: string, remoteIsPrerelease: boolean): number {
  const remote = parseSemver(remoteTag);
  const local = parseSemver(CURRENT_APP_IS_ALPHA ? `${CURRENT_APP_VERSION}-alpha` : CURRENT_APP_VERSION);

  if (remote.major !== local.major) return remote.major - local.major;
  if (remote.minor !== local.minor) return remote.minor - local.minor;
  if (remote.patch !== local.patch) return remote.patch - local.patch;

  // Same major.minor.patch:
  // If remote tag has no prerelease suffix AND GitHub marks it stable (not prerelease),
  // it is newer than our local alpha build.
  const remotePre = remote.pre.length > 0 ? remote.pre : remoteIsPrerelease ? ["alpha"] : [];
  const localPre = local.pre;

  if (remotePre.length === 0 && localPre.length > 0) return 1;
  if (remotePre.length > 0 && localPre.length === 0) return -1;

  const len = Math.max(remotePre.length, localPre.length);
  for (let i = 0; i < len; i++) {
    const r = remotePre[i];
    const l = localPre[i];
    if (r === undefined) return -1;
    if (l === undefined) return 1;
    const rn = /^\d+$/.test(r) ? parseInt(r, 10) : null;
    const ln = /^\d+$/.test(l) ? parseInt(l, 10) : null;
    if (rn !== null && ln !== null) {
      if (rn !== ln) return rn - ln;
    } else if (r !== l) {
      return r.localeCompare(l);
    }
  }
  return 0;
}

function summarizeReleaseBody(body?: string): string {
  if (!body) return "";
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.replace(/^[#>*\-\s]+/, "").trim())
    .filter((l) => l.length > 0 && !l.startsWith("!["));
  const joined = lines.slice(0, 3).join(" · ");
  return joined.length > 210 ? `${joined.slice(0, 207)}…` : joined;
}

export function getCachedDmgUpdateCheck(): DmgUpdateCheckResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DmgUpdateCheckResult;
    if (parsed && typeof parsed.checkedAt === "number" && typeof parsed.status === "string") {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveCachedDmgUpdateCheck(res: DmgUpdateCheckResult): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(res));
  } catch {
    // ignore storage errors
  }
}

export async function checkForDmgUpdate(options?: {
  force?: boolean;
  timeoutMs?: number;
}): Promise<DmgUpdateCheckResult> {
  const force = Boolean(options?.force);
  const timeoutMs = options?.timeoutMs ?? 10000;

  if (!force) {
    const cached = getCachedDmgUpdateCheck();
    if (
      cached &&
      (cached.status === "up-to-date" || cached.status === "update-available") &&
      Date.now() - cached.checkedAt < PASSIVE_CACHE_TTL_MS
    ) {
      return cached;
    }
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const prev = getCachedDmgUpdateCheck();
    return {
      status: "offline",
      currentVersion: CURRENT_APP_VERSION,
      currentLabel: CURRENT_APP_LABEL,
      latestTag: prev?.latestTag || "",
      latestVersion: prev?.latestVersion || "",
      releaseName: prev?.releaseName || "",
      releaseUrl: prev?.releaseUrl || GITHUB_RELEASES_PAGE,
      publishedAt: prev?.publishedAt || "",
      isPrerelease: prev?.isPrerelease ?? true,
      notesSnippet: prev?.notesSnippet || "",
      dmgName: prev?.dmgName || "",
      dmgUrl: prev?.dmgUrl || GITHUB_RELEASES_PAGE,
      dmgSizeBytes: prev?.dmgSizeBytes || 0,
      dmgSizeLabel: prev?.dmgSizeLabel || "",
      checkedAt: Date.now(),
    };
  }

  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const resp = await fetch(GITHUB_RELEASES_API, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
      },
      cache: "no-store",
      signal: ctrl.signal,
    });

    if (!resp.ok) {
      throw new Error(`GitHub API returned HTTP ${resp.status}`);
    }

    const releases = (await resp.json()) as GitHubReleaseItem[];
    const published = Array.isArray(releases)
      ? releases.filter((r) => !r.draft && typeof r.tag_name === "string")
      : [];

    if (published.length === 0) {
      throw new Error("No published releases found yet.");
    }

    // Pick the newest release that has a .dmg asset (fallback to newest release overall)
    const withDmg = published.find((r) =>
      (r.assets || []).some((a) => (a.name || "").toLowerCase().endsWith(".dmg"))
    );
    const chosen = withDmg || published[0];
    const dmgAsset = (chosen.assets || []).find((a) =>
      (a.name || "").toLowerCase().endsWith(".dmg")
    );
    const checksumAsset = (chosen.assets || []).find((a) =>
      /sha256|checksum/i.test(a.name || "")
    );
    // Extract SHA-256 digest from release notes body if published (64 hex chars)
    const bodyShaMatch = /\b([a-fA-F0-9]{64})\b/.exec(chosen.body || "");
    const rawDmgUrl = dmgAsset?.browser_download_url || chosen.html_url || GITHUB_RELEASES_PAGE;
    const trustedOrigin = isTrustedReleaseDownloadUrl(rawDmgUrl, GITHUB_REPO_SLUG);
    const safeDmgUrl = trustedOrigin ? rawDmgUrl : GITHUB_RELEASES_PAGE;

    const tag = chosen.tag_name || "v0.3.0";
    const isPre = Boolean(chosen.prerelease);
    const cmp = compareReleaseToCurrent(tag, isPre);
    const sizeBytes = dmgAsset?.size || 0;

    const result: DmgUpdateCheckResult = {
      status: cmp > 0 ? "update-available" : "up-to-date",
      currentVersion: CURRENT_APP_VERSION,
      currentLabel: CURRENT_APP_LABEL,
      latestTag: tag,
      latestVersion: tag.replace(/^v/i, ""),
      releaseName: chosen.name || `NekoFolio ${tag}`,
      releaseUrl: chosen.html_url || GITHUB_RELEASES_PAGE,
      publishedAt: chosen.published_at || "",
      isPrerelease: isPre,
      notesSnippet: summarizeReleaseBody(chosen.body),
      dmgName: dmgAsset?.name || "",
      dmgUrl: safeDmgUrl,
      dmgSizeBytes: sizeBytes,
      dmgSizeLabel: formatFileSize(sizeBytes),
      dmgSha256: bodyShaMatch ? bodyShaMatch[1].toLowerCase() : undefined,
      checksumAssetUrl:
        checksumAsset?.browser_download_url &&
        isTrustedReleaseDownloadUrl(checksumAsset.browser_download_url, GITHUB_REPO_SLUG)
          ? checksumAsset.browser_download_url
          : undefined,
      trustedOrigin,
      checkedAt: Date.now(),
    };

    saveCachedDmgUpdateCheck(result);
    return result;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "";
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Request timed out — please check your internet connection."
        : /load failed|failed to fetch|networkerror/i.test(rawMsg)
        ? "Cannot reach GitHub Releases right now (offline or VPN may be required in Myanmar)."
        : rawMsg || "Unable to reach GitHub Releases.";
    return {
      status: "error",
      currentVersion: CURRENT_APP_VERSION,
      currentLabel: CURRENT_APP_LABEL,
      latestTag: "",
      latestVersion: "",
      releaseName: "",
      releaseUrl: GITHUB_RELEASES_PAGE,
      publishedAt: "",
      isPrerelease: true,
      notesSnippet: "",
      dmgName: "",
      dmgUrl: GITHUB_RELEASES_PAGE,
      dmgSizeBytes: 0,
      dmgSizeLabel: "",
      checkedAt: Date.now(),
      errorMessage: msg,
    };
  } finally {
    window.clearTimeout(timer);
  }
}
