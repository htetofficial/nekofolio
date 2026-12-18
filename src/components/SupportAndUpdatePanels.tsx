import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Mail,
  Megaphone,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  WifiOff,
  X,
} from "lucide-react";
import "./SupportAndUpdatePanels.css";
import {
  CURRENT_APP_LABEL,
  GITHUB_RELEASES_PAGE,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO_URL,
  checkForDmgUpdate,
  getCachedDmgUpdateCheck,
  type DmgUpdateCheckResult,
} from "../services/updateChecker";
import { isTauriRuntime } from "../services/runtime";

import type { UiLang } from "../services/localization";

export type PanelLang = UiLang;

/* ============================================================================
   1. macOS .dmg VERSION UPDATE CHECKER CARD
   ============================================================================ */
export interface DmgUpdateCheckerCardProps {
  lang?: PanelLang;
  autoCheckOnMount?: boolean;
  compact?: boolean;
}

export function DmgUpdateCheckerCard({
  lang = "bilingual",
  autoCheckOnMount = false,
  compact = false,
}: DmgUpdateCheckerCardProps) {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<DmgUpdateCheckResult | null>(() =>
    getCachedDmgUpdateCheck()
  );

  const runCheck = async (force: boolean) => {
    setChecking(true);
    try {
      const res = await checkForDmgUpdate({ force });
      setResult(res);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (autoCheckOnMount) {
      void runCheck(false);
    }
  }, [autoCheckOnMount]);

  const showMy = lang === "my" || lang === "bilingual";
  const showEn = lang === "en" || lang === "bilingual";
  const isDesktop = isTauriRuntime();

  const statusTone =
    checking
      ? "checking"
      : result?.status === "update-available"
      ? "update"
      : result?.status === "up-to-date"
      ? "ok"
      : result?.status === "offline"
      ? "offline"
      : result?.status === "error"
      ? "error"
      : "idle";

  return (
    <div className={`nf-update-card tone-${statusTone} ${compact ? "compact" : ""}`}>
      <div className="nf-update-head">
        <div className="nf-update-title-group">
          <div className="nf-update-kicker">
            🍎 {isDesktop ? "macOS Desktop Updater" : "macOS .dmg Version Checker"}
          </div>
          <h4>
            {lang === "my"
              ? "macOS .dmg ဗားရှင်းအသစ် စစ်ဆေးရန်"
              : "Check for New macOS .dmg Version"}
          </h4>
        </div>
        <button
          type="button"
          className="nf-update-check-btn"
          onClick={() => void runCheck(true)}
          disabled={checking}
        >
          <RefreshCw size={13} className={checking ? "nf-spin" : ""} />
          <span>
            {checking
              ? lang === "my"
                ? "စစ်ဆေးနေသည်..."
                : "Checking..."
              : lang === "my"
              ? "ဗားရှင်းသစ် စစ်မည်"
              : "Check .dmg Update"}
          </span>
        </button>
      </div>

      <div className="nf-update-meta-row">
        <span>
          {lang === "my" ? "လက်ရှိဗားရှင်း:" : "Installed / Current:"}{" "}
          <strong>{CURRENT_APP_LABEL}</strong>
        </span>
        {result?.latestTag && (
          <span>
            {lang === "my" ? "နောက်ဆုံးထွက် .dmg:" : "Latest GitHub .dmg:"}{" "}
            <strong>
              {result.latestTag}
              {result.isPrerelease ? " (Alpha)" : ""}
            </strong>
            {result.dmgSizeLabel ? ` · ${result.dmgSizeLabel}` : ""}
          </span>
        )}
      </div>

      {result && !checking && (
        <div className="nf-update-status-box">
          {result.status === "update-available" && (
            <>
              <div className="nf-update-badge update">
                🎉{" "}
                {lang === "my"
                  ? `ဗားရှင်းအသစ် (${result.latestTag}) ထွက်ရှိနေပါပြီ!`
                  : `New .dmg Update Available: ${result.latestTag}!`}
              </div>
              {showMy && (
                <p className="nf-update-msg">
                  NekoFolio ဗားရှင်းအသစ် <strong>{result.dmgName || result.latestTag}</strong>{" "}
                  {result.dmgSizeLabel ? `(${result.dmgSizeLabel})` : ""} ကို အောက်ပါခလုတ်မှ တိုက်ရိုက်ဒေါင်းလုဒ်ရယူနိုင်ပါသည်။
                </p>
              )}
              {showEn && (
                <p className="nf-update-msg en">
                  A newer macOS installer ({result.dmgName || result.latestTag}) is ready on GitHub Releases.
                </p>
              )}
              {result.notesSnippet && (
                <p className="nf-update-notes">{result.notesSnippet}</p>
              )}
              <div className="nf-update-trust-row">
                <span className={`nf-trust-pill ${result.trustedOrigin ? "ok" : "warn"}`}>
                  {result.trustedOrigin
                    ? "🔒 Verified GitHub HTTPS Release"
                    : "⚠️ Unverified Download Origin"}
                </span>
                {result.dmgSha256 && (
                  <span className="nf-trust-pill ok" title={`SHA-256: ${result.dmgSha256}`}>
                    SHA-256: {result.dmgSha256.slice(0, 14)}…
                  </span>
                )}
              </div>
              <div className="nf-update-actions">
                {result.trustedOrigin !== false && result.dmgUrl && (
                  <a
                    href={result.dmgUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="nf-update-dl-btn"
                  >
                    <Download size={14} />{" "}
                    {lang === "my"
                      ? `အသစ်ဒေါင်းမည် (${result.dmgSizeLabel || ".dmg"})`
                      : `Download ${result.dmgName || "New .dmg"}`}
                  </a>
                )}
                {result.checksumAssetUrl && (
                  <a
                    href={result.checksumAssetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="nf-update-link-btn"
                  >
                    🔒 SHA256SUMS.txt
                  </a>
                )}
                <a
                  href={result.releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="nf-update-link-btn"
                >
                  <ExternalLink size={13} />{" "}
                  {lang === "my" ? "Release Notes ကြည့်မည်" : "Release Notes"}
                </a>
              </div>
            </>
          )}

          {result.status === "up-to-date" && (
            <>
              <div className="nf-update-badge ok">
                <Check size={13} />{" "}
                {lang === "my"
                  ? `နောက်ဆုံးဗားရှင်း (${result.latestTag}) ဖြစ်နေပါပြီ`
                  : `You're up to date (${result.latestTag})`}
              </div>
              <div className="nf-update-trust-row">
                <span className="nf-trust-pill ok">🔒 Verified GitHub HTTPS Release</span>
                {result.dmgSha256 && (
                  <span className="nf-trust-pill ok" title={`SHA-256: ${result.dmgSha256}`}>
                    SHA-256: {result.dmgSha256.slice(0, 14)}…
                  </span>
                )}
              </div>
              <div className="nf-update-actions">
                {result.dmgUrl && result.trustedOrigin !== false && (
                  <a
                    href={result.dmgUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="nf-update-link-btn"
                  >
                    <Download size={13} />{" "}
                    {result.dmgName || "Download .dmg"}{" "}
                    {result.dmgSizeLabel ? `(${result.dmgSizeLabel})` : ""}
                  </a>
                )}
                {result.checksumAssetUrl && (
                  <a
                    href={result.checksumAssetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="nf-update-link-btn"
                  >
                    🔒 SHA256SUMS.txt
                  </a>
                )}
                <a
                  href={result.releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="nf-update-link-btn"
                >
                  <ExternalLink size={13} /> GitHub Releases
                </a>
              </div>
            </>
          )}

          {result.status === "offline" && (
            <div className="nf-update-badge offline">
              <WifiOff size={13} />{" "}
              {lang === "my"
                ? "Offline ဖြစ်နေပါသည် — အင်တာနက်ချိတ်ဆက်ပြီးမှ .dmg ဗားရှင်းအသစ် စစ်ဆေးနိုင်ပါသည်"
                : "Offline mode — connect to the internet to check for new .dmg releases"}
            </div>
          )}

          {result.status === "error" && (
            <>
              <div className="nf-update-badge error">
                ⚠️{" "}
                {lang === "my"
                  ? "GitHub နှင့် ချိတ်ဆက်မရနိုင်သေးပါ (VPN လိုအပ်နိုင်သည်)"
                  : `Could not check right now (${result.errorMessage || "Network error"})`}
              </div>
              <div className="nf-update-actions">
                <a
                  href={GITHUB_RELEASES_PAGE}
                  target="_blank"
                  rel="noreferrer"
                  className="nf-update-link-btn"
                >
                  <ExternalLink size={13} />{" "}
                  {lang === "my" ? "GitHub Releases ကိုယ်တိုင်ဖွင့်ကြည့်မည်" : "Open GitHub Releases"}
                </a>
              </div>
            </>
          )}
        </div>
      )}

      {!result && !checking && (
        <p className="nf-update-hint">
          {lang === "my"
            ? "GitHub Releases တွင် macOS Apple Silicon (.dmg) ဗားရှင်းအသစ် ရှိမရှိ တစ်ချက်နှိပ် စစ်ဆေးနိုင်ပါသည်။"
            : "Checks GitHub Releases (htetofficial/nekofolio) for newer macOS Apple Silicon .dmg installers."}
        </p>
      )}
    </div>
  );
}

/* ============================================================================
   2. SUPPORT, DONATE (WITH TRANSPARENT NEEDS) & SHARE / PROMOTE CARD
   ============================================================================ */
const SHARE_URL_PRIMARY = "https://inkwell-studio-ten.vercel.app";
const GITHUB_REPO_URL = "https://github.com/htetofficial/nekofolio";

const SHARE_TEXT_BILINGUAL = `✨ NekoFolio — အခမဲ့ 100% Offline မြန်မာ-အင်္ဂလိပ် စာစီစာရိုက် & စာအုပ်ထုတ်ဝေရေး App!
• VPN မလိုဘဲ တိုက်ရိုက်သုံးနိုင်: ${SHARE_URL_PRIMARY}
• Pyidaungsu/Padauk ဖောင့် ၁၇ မျိုး၊ ဘာသာ ၅ မျိုး Offline အဘိဓာန် (၉၅၇,၇၁၀ လုံး)၊ မြန်မာစာလုံးပေါင်းစစ်၊ Offline OCR & Local AI၊ .docx/PDF/EPUB ထုတ်ယူမှု အစုံပါဝင်ပြီး လစဉ်ကြေး/ကြော်ငြာ လုံးဝမရှိပါ!
Free, ad-free, 100% offline bilingual Word & Book Studio for Myanmar & global writers. Try & share with friends! 🐱🎀`;

let lastCopyAnnouncement = "";

export interface SupportDonateCardProps {
  lang?: PanelLang;
  compact?: boolean;
}

export function SupportDonateCard({
  lang = "bilingual",
  compact = false,
}: SupportDonateCardProps) {
  const [emailCopyState, setEmailCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [emailStatusMsg, setEmailStatusMsg] = useState("");
  const [shareCopyState, setShareCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [shareStatusMsg, setShareStatusMsg] = useState("");
  const emailTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const showMy = lang === "my" || lang === "bilingual";
  const showEn = lang === "en" || lang === "bilingual";

  useEffect(() => {
    return () => {
      if (emailTimerRef.current) window.clearTimeout(emailTimerRef.current);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const announceText = (base: string) => {
    // VoiceOver skips identical repeated announcements; append \u00A0 when repeated
    let msg = base;
    if (msg === lastCopyAnnouncement) msg += "\u00A0";
    lastCopyAnnouncement = msg;
    return msg;
  };

  const writeClipboardWithFallback = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const prev = document.activeElement as HTMLElement | null;
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
      document.body.append(ta);
      ta.select();
      try {
        return document.execCommand("copy");
      } finally {
        ta.remove();
        prev?.focus({ preventScroll: true });
      }
    }
  };

  const handleCopyEmail = async () => {
    if (emailTimerRef.current) window.clearTimeout(emailTimerRef.current);
    const ok = await writeClipboardWithFallback(SUPPORT_EMAIL);
    setEmailCopyState(ok ? "copied" : "failed");
    setEmailStatusMsg(
      announceText(
        ok
          ? lang === "my"
            ? "ကူးယူပြီး"
            : "Copied"
          : lang === "my"
          ? "ကူးယူမရပါ"
          : "Copy failed"
      )
    );
    emailTimerRef.current = window.setTimeout(() => {
      setEmailCopyState("idle");
      setEmailStatusMsg("");
    }, 2200);
  };

  const handleCopySharePost = async () => {
    if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    const ok = await writeClipboardWithFallback(SHARE_TEXT_BILINGUAL);
    setShareCopyState(ok ? "copied" : "failed");
    setShareStatusMsg(
      announceText(
        ok
          ? lang === "my"
            ? "Share စာသား ကူးယူပြီးပါပြီ"
            : "Share post copied"
          : lang === "my"
          ? "ကူးယူမရပါ"
          : "Copy failed"
      )
    );
    shareTimerRef.current = window.setTimeout(() => {
      setShareCopyState("idle");
      setShareStatusMsg("");
    }, 2400);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "NekoFolio — Free 100% Offline Myanmar & English Word Studio",
          text: SHARE_TEXT_BILINGUAL,
          url: SHARE_URL_PRIMARY,
        });
        return;
      } catch {
        // User canceled or unsupported — fall back silently if AbortError, else copy
      }
    }
    await handleCopySharePost();
  };

  const needsList = [
    {
      ico: "🌐",
      titleMy: "Website Server & Bandwidth စရိတ်",
      titleEn: "Web Hosting & Bandwidth Costs",
      descMy:
        "မြန်မာနိုင်ငံမှ VPN မလိုဘဲ အခမဲ့သုံးနိုင်သော Web Hosting (Vercel / Cloudflare) နှင့် Offline AI/OCR/Font ဖိုင်ကြီးများ Bandwidth ထိန်းသိမ်းရန်",
      descEn:
        "Keeping Myanmar No-VPN web mirrors online and serving offline fonts, dictionaries, OCR & AI assets for free.",
    },
    {
      ico: "🍎",
      titleMy: "Apple Developer ($99/နှစ်) & App Signing",
      titleEn: "Apple Developer ($99/yr) & Code Signing",
      descMy:
        "macOS .dmg App ကို Apple တရားဝင် Sign & Notarize လုပ်ပြီး သတိပေးချက်မတက်ဘဲ ချောမွေ့စွာ Install လုပ်နိုင်ရန် (နှင့် Windows Signing)",
      descEn:
        "Official macOS notarization & Windows code signing so desktop apps install smoothly with zero Gatekeeper warnings.",
    },
    {
      ico: "💻",
      titleMy: "စက်ပစ္စည်းနှင့် စမ်းသပ်ရေး လိုအပ်ချက်များ",
      titleEn: "Hardware & Cross-Device Testing",
      descMy:
        "macOS, Windows, Android ဖုန်း/Tablet များတွင် စာမျက်နှာ ၅၀၀+ Performance နှင့် Offline AI/Speech များ စမ်းသပ်တိုးတက်စေရန်",
      descEn:
        "Testing 500-page performance, dictation, and responsive layouts across macOS, Windows, Android & tablets.",
    },
    {
      ico: "📚",
      titleMy: "မြန်မာစာ NLP၊ အဘိဓာန်နှင့် စာအုပ်ထုတ်ဝေရေး",
      titleEn: "Myanmar NLP, Dictionaries & Book Tools",
      descMy:
        "မြန်မာစာလုံးပေါင်းစစ်၊ ဘာသာ ၅ မျိုး အဘိဓာန် (၉၅၇,၇၁၀ လုံး) နှင့် DOCX/PDF/EPUB စာအုပ်ထုတ်ဝေရေး Feature အသစ်များ ဆက်လက်ပြုစုရန်",
      descEn:
        "Expanding Myanmar spellcheck, 5-language offline dictionaries, and book publishing templates.",
    },
  ];

  const fbShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    SHARE_URL_PRIMARY
  )}&quote=${encodeURIComponent(SHARE_TEXT_BILINGUAL)}`;
  const tgShareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    SHARE_URL_PRIMARY
  )}&text=${encodeURIComponent(SHARE_TEXT_BILINGUAL)}`;

  return (
    <div className={`nf-donate-card ${compact ? "compact" : ""}`}>
      <div className="nf-donate-head">
        <div className="nf-donate-icon-badge" aria-hidden="true">
          <Heart size={18} />
        </div>
        <div>
          <span className="nf-donate-kicker">
            💝 SUPPORT, DONATE &amp; SHARE · အလှူခံနှင့် မျှဝေပေးရန်
          </span>
          <h4>
            {lang === "my"
              ? "NekoFolio ကို အခမဲ့ ဆက်လက်ရပ်တည်နိုင်စေရန် ပံ့ပိုးကူညီပေးပါ"
              : lang === "en"
              ? "Help Keep NekoFolio Free, Independent & Ad-Free"
              : "Support NekoFolio · အခမဲ့ ဆက်လက်ဖန်တီးနိုင်ရန် ပံ့ပိုးပေးပါ"}
          </h4>
        </div>
      </div>

      {/* Why we ask for support */}
      {showMy && (
        <p className="nf-donate-copy my">
          <strong>ဘာကြောင့် အလှူငွေ ပံ့ပိုးမှု လိုအပ်သလဲ?</strong> —{" "}
          <strong>NekoFolio</strong> ကို ကျောင်းသား/သူများ၊ စာရေးဆရာများနှင့် သုတေသီများ
          လစဉ်ကြေးမပေးရဘဲ၊ ကြော်ငြာမပါဘဲ၊ အင်တာနက်မရှိချိန်မှာပါ အခမဲ့ စာရေးနိုင်စေရန်{" "}
          <strong>Independent Developer တစ်ဦးတည်း (Htet)</strong> က ကိုယ်ပိုင်အချိန်နှင့်
          ကုန်ကျစရိတ်ဖြင့် တည်ဆောက်ပေးနေခြင်းဖြစ်ပါသည်။ စေတနာအလျောက် ပံ့ပိုးလိုပါက{" "}
          <strong>အောက်ပါ Email မှတစ်ဆင့် လှမ်းမေးမြန်းနိုင်ပါသည်</strong>{" "}
          (ပြည်တွင်း KPay / WavePay / Bank သို့မဟုတ် နိုင်ငံတကာ လွှဲနိုင်မည့် အချက်အလက်ကို
          Email မှ ပြန်လည်ပေးပို့ပေးပါမည်)။
        </p>
      )}

      {showEn && (
        <p className="nf-donate-copy en">
          <strong>Why we ask for voluntary support:</strong> NekoFolio is built independently in
          Myanmar and stays <strong>100% free with zero ads, zero subscriptions, and zero login</strong>.
          Voluntary donations directly fund hosting bandwidth, Apple/Windows code signing, test
          devices, and Myanmar NLP/publishing tools. Reach out via Email below to ask for donation
          details.
        </p>
      )}

      {/* Transparent Needs Grid */}
      {!compact && (
        <>
          <div className="nf-donate-why-title">
            <span>📌</span>
            <span>
              {lang === "my"
                ? "လက်ရှိ လိုအပ်ချက်များနှင့် ပံ့ပိုးငွေ အသုံးပြုမည့်နေရာများ"
                : lang === "en"
                ? "What Your Support Directly Funds"
                : "What Your Support Funds · လိုအပ်ချက်များနှင့် ကုန်ကျစရိတ်များ"}
            </span>
          </div>
          <div className="nf-donate-needs-grid">
            {needsList.map((n) => (
              <div key={n.titleEn} className="nf-donate-need-item">
                <span className="nf-donate-need-ico" aria-hidden="true">
                  {n.ico}
                </span>
                <div>
                  <strong>{lang === "my" ? n.titleMy : lang === "en" ? n.titleEn : `${n.titleMy} · ${n.titleEn}`}</strong>
                  <span>{lang === "en" ? n.descEn : n.descMy}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Developer Temporary Pause, Email Error Report & Ongoing Community Box */}
      <div className="nf-dev-status-note">
        <strong>⏸️ Developer Notice · ခဏယာယီရပ်နားမှုနှင့် Community အသိပေးချက်</strong>
        {showMy && (
          <p className="my">
            Developer အနေဖြင့် <strong>ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများ</strong> ကြောင့်
            Feature အသစ်တည်ဆောက်မှုများကို <strong>ခဏယာယီရပ်နား</strong> ထားပါမည်။{" "}
            Error များတွေ့ရှိပါက အောက်ပါ <strong>Email (`{SUPPORT_EMAIL}`)</strong> သို့ လာပြောနိုင်ပြီး{" "}
            <strong>App Community တည်ဆောက်ခြင်းနှင့် သုံးစွဲသူရှာခြင်း</strong> ကို ဆက်လက်လုပ်ဆောင်နေမည် ဖြစ်ပါသည်။
          </p>
        )}
        {showEn && (
          <p className="en">
            Active feature development is temporarily paused for{" "}
            <strong>article writing and education preparation</strong> (all released apps stay live &amp; free).
            Please report any errors via Email below — growing our{" "}
            <strong>App Community and user outreach</strong> remains active.
          </p>
        )}
      </div>

      {/* Email Donation Bar */}
      <div className="nf-donate-email-bar">
        <span className="nf-donate-email-text">
          <Mail size={14} aria-hidden="true" /> <code>{SUPPORT_EMAIL}</code>
        </span>
        <div className="nf-donate-actions">
          <a href={SUPPORT_MAILTO_URL} className="nf-donate-primary-btn">
            <Mail size={14} aria-hidden="true" />{" "}
            {lang === "my"
              ? "Email ဖြင့် လှမ်းမေးမည်"
              : lang === "en"
              ? "Email to Ask & Donate"
              : "Email ဖြင့် လှမ်းမေးမည် · Email to Donate"}
          </a>
          <span className="nf-copy-wrap">
            <button
              type="button"
              className="nf-donate-copy-btn"
              data-copied={emailCopyState === "copied" ? "" : undefined}
              data-failed={emailCopyState === "failed" ? "" : undefined}
              onClick={() => void handleCopyEmail()}
            >
              {emailCopyState === "copied" ? (
                <Check size={13} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              <span>{lang === "my" ? "Email ကူးယူမည်" : "Copy Email"}</span>
            </button>
            <span
              className={`nf-copy-status ${emailStatusMsg ? "visible" : ""} ${
                emailCopyState === "failed" ? "failed" : ""
              }`}
              role="status"
            >
              {emailStatusMsg}
            </span>
          </span>
        </div>
      </div>

      {/* Free Way to Support: Share & Spread the Word! */}
      <div className="nf-share-box">
        <div className="nf-share-head">
          <Megaphone size={15} aria-hidden="true" />
          <span>
            {lang === "my"
              ? "ငွေကြေးမပံ့ပိုးနိုင်လည်း မျှဝေ/ကြော်ငြာပေးခြင်းဖြင့် အများကြီးကူညီနိုင်ပါတယ်! 📣"
              : lang === "en"
              ? "Can't donate? Sharing & spreading the word helps enormously! 📣"
              : "Share & Spread the Word · ကြော်ငြာမျှဝေပေးခြင်းဖြင့်လည်း ကူညီနိုင်ပါသည်! 📣"}
          </span>
        </div>
        <p className="nf-share-desc">
          {showMy && (
            <>
              NekoFolio ကို သဘောကျနှစ်သက်ပါက မိတ်ဆွေသူငယ်ချင်းများ၊ ကျောင်းသား/သူများနှင့်
              စာရေးဆရာများ သိရှိအသုံးပြုနိုင်စေရန် <strong>Facebook, Telegram, Messenger</strong>{" "}
              တို့တွင် <strong>Share ပေး / ကြော်ငြာမျှဝေပေး</strong> နိုင်ပါသည်။ သင့်ရဲ့ Share တစ်ခုဟာ
              အခမဲ့ Project လေး ဆက်လက်ရှင်သန်ဖို့ အကြီးမားဆုံးအားပေးမှုပါပဲ! 🐾💜
            </>
          )}
          {showMy && showEn && " "}
          {showEn && (
            <>
              Love NekoFolio? Tell fellow writers, students &amp; book lovers, share a post on social
              media, or star us on GitHub — every share helps this free offline project grow!
            </>
          )}
        </p>

        <div className="nf-share-actions">
          <button
            type="button"
            className="nf-share-btn primary"
            onClick={() => void handleNativeShare()}
          >
            <Share2 size={13} aria-hidden="true" />{" "}
            {lang === "my" ? "NekoFolio ကို Share မည်" : "Share NekoFolio"}
          </button>

          <span className="nf-copy-wrap">
            <button
              type="button"
              className="nf-share-btn"
              data-copied={shareCopyState === "copied" ? "" : undefined}
              data-failed={shareCopyState === "failed" ? "" : undefined}
              onClick={() => void handleCopySharePost()}
            >
              {shareCopyState === "copied" ? (
                <Check size={13} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              <span>
                {lang === "my" ? "Share စာသား ကူးယူမည်" : "Copy Share Post"}
              </span>
            </button>
            <span
              className={`nf-copy-status ${shareStatusMsg ? "visible" : ""} ${
                shareCopyState === "failed" ? "failed" : ""
              }`}
              role="status"
            >
              {shareStatusMsg}
            </span>
          </span>

          <a
            href={fbShareUrl}
            target="_blank"
            rel="noreferrer"
            className="nf-share-btn"
          >
            📘 Facebook Share
          </a>
          <a
            href={tgShareUrl}
            target="_blank"
            rel="noreferrer"
            className="nf-share-btn"
          >
            ✈️ Telegram Share
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="nf-share-btn"
          >
            <Star size={13} aria-hidden="true" /> GitHub Star
          </a>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. DISMISSIBLE START-SCREEN NEW .dmg UPDATE BANNER
   ============================================================================ */
export function DmgUpdateAvailableBanner({
  update,
  lang = "bilingual",
  onDismiss,
}: {
  update: DmgUpdateCheckResult;
  lang?: PanelLang;
  onDismiss: () => void;
}) {
  if (update.status !== "update-available") return null;
  return (
    <div className="nf-update-top-banner" role="status" aria-live="polite">
      <div className="nf-update-top-banner-left">
        <span className="nf-update-top-pill">🎉 NEW .DMG</span>
        <span>
          {lang === "my"
            ? `NekoFolio macOS ဗားရှင်းအသစ် (${update.latestTag}${update.dmgSizeLabel ? ` · ${update.dmgSizeLabel}` : ""}) ထွက်ရှိနေပါပြီ!`
            : `New NekoFolio macOS .dmg (${update.latestTag}${update.dmgSizeLabel ? ` · ${update.dmgSizeLabel}` : ""}) is available!`}
        </span>
      </div>
      <div className="nf-update-top-banner-actions">
        <a
          href={update.dmgUrl}
          target="_blank"
          rel="noreferrer"
          className="nf-update-dl-btn sm"
        >
          <Download size={13} /> {lang === "my" ? "ဒေါင်းလုဒ်ဆွဲမည်" : "Download .dmg"}
        </a>
        <a
          href={update.releaseUrl}
          target="_blank"
          rel="noreferrer"
          className="nf-update-link-btn sm"
        >
          {lang === "my" ? "အသေးစိတ်" : "Notes"}
        </a>
        <button
          type="button"
          className="icon-btn"
          onClick={onDismiss}
          aria-label="Dismiss update banner"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   4. COMBINED MODAL: .dmg VERSION UPDATE CHECKER + SUPPORT / DONATE
   ============================================================================ */
export interface DmgUpdateAndSupportModalProps {
  open: boolean;
  initialTab?: "update" | "donate";
  lang?: PanelLang;
  onClose: () => void;
}

export function DmgUpdateAndSupportModal({
  open,
  initialTab = "update",
  lang = "bilingual",
  onClose,
}: DmgUpdateAndSupportModalProps) {
  const [tab, setTab] = useState<"update" | "donate">(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card nf-update-support-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="NekoFolio Updates and Support"
      >
        <div className="modal-header">
          <div className="ai-title">
            <Sparkles size={16} />
            <span>
              {tab === "update"
                ? lang === "my"
                  ? "NekoFolio · .dmg ဗားရှင်းသစ် စစ်ဆေးရန်"
                  : "NekoFolio · macOS .dmg Update Checker"
                : lang === "my"
                ? "NekoFolio ကို Support / အလှူငွေပံ့ပိုးရန် 💝"
                : "Support & Donate to NekoFolio 💝"}
            </span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="nf-modal-tab-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "update"}
            className={`nf-modal-tab ${tab === "update" ? "active" : ""}`}
            onClick={() => setTab("update")}
          >
            <RefreshCw size={13} />{" "}
            {lang === "my" ? ".dmg ဗားရှင်းသစ်စစ်မည်" : "Check .dmg Update"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "donate"}
            className={`nf-modal-tab ${tab === "donate" ? "active" : ""}`}
            onClick={() => setTab("donate")}
          >
            <Heart size={13} />{" "}
            {lang === "my" ? "💝 Support / ငွေအလှူခံ" : "💝 Support & Donate"}
          </button>
        </div>

        <div className="nf-modal-body">
          {tab === "update" ? (
            <>
              <DmgUpdateCheckerCard lang={lang} autoCheckOnMount />
              <div style={{ marginTop: 14 }}>
                <SupportDonateCard lang={lang} compact />
              </div>
            </>
          ) : (
            <>
              <SupportDonateCard lang={lang} />
              <div style={{ marginTop: 14 }}>
                <DmgUpdateCheckerCard lang={lang} compact />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
