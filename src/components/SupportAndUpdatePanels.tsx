import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Mail,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import {
  CURRENT_APP_LABEL,
  GITHUB_RELEASES_PAGE,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO_URL,
  checkForDmgUpdate,
  getCachedDmgUpdateCheck,
  type DmgUpdateCheckResult,
} from "../services/updateChecker";
import { isTauriRuntime } from "../services/bridge";

export type PanelLang = "en" | "my" | "bilingual";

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
              <div className="nf-update-actions">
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
              <div className="nf-update-actions">
                {result.dmgUrl && (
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
   2. SUPPORT & DONATE CARD (ASK VIA EMAIL)
   ============================================================================ */
export interface SupportDonateCardProps {
  lang?: PanelLang;
  compact?: boolean;
}

export function SupportDonateCard({
  lang = "bilingual",
  compact = false,
}: SupportDonateCardProps) {
  const [copied, setCopied] = useState(false);
  const showMy = lang === "my" || lang === "bilingual";
  const showEn = lang === "en" || lang === "bilingual";

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("Copy Support Email:", SUPPORT_EMAIL);
    }
  };

  return (
    <div className={`nf-donate-card ${compact ? "compact" : ""}`}>
      <div className="nf-donate-head">
        <div className="nf-donate-icon-badge" aria-hidden="true">
          <Heart size={18} />
        </div>
        <div>
          <span className="nf-donate-kicker">
            💝 SUPPORT &amp; DONATE · ငွေအလှူခံ / ပံ့ပိုးရန်
          </span>
          <h4>
            {lang === "my"
              ? "NekoFolio ဆက်လက်တိုးတက်စေရန် အလှူငွေဖြင့် ပံ့ပိုးကူညီနိုင်ပါသည်"
              : lang === "en"
              ? "Support NekoFolio Development (Voluntary Donation)"
              : "Support NekoFolio · အလှူငွေဖြင့် ပါဝင်ပံ့ပိုးရန်"}
          </h4>
        </div>
      </div>

      {showMy && (
        <p className="nf-donate-copy my">
          <strong>NekoFolio</strong> ကို လစဉ်ကြေးမရှိ၊ ကြော်ငြာမရှိဘဲ အခမဲ့ ဖန်တီးပေးထားပါသည်။
          Feature အသစ်များ၊ မြန်မာစာ NLP နှင့် macOS App ဆက်လက်တိုးတက်စေရန်{" "}
          <strong>စေတနာအလျောက် ငွေအလှူ (Support)</strong> ပံ့ပိုးလိုပါက{" "}
          <strong>အောက်ပါ Email မှတစ်ဆင့် လှမ်းမေးမြန်းနိုင်ပါသည်</strong>{" "}
          (ပြည်တွင်း KPay / Wave / Bank သို့မဟုတ် နိုင်ငံတကာမှ လွှဲနိုင်မည့် အချက်အလက်ကို Email မှ ပြန်လည်ပေးပို့ပေးပါမည်)။
        </p>
      )}

      {showEn && (
        <p className="nf-donate-copy en">
          <strong>NekoFolio</strong> is built independently and stays 100% free with zero ads or
          subscriptions. If you'd like to support ongoing development (new features, Myanmar NLP,
          offline dictionaries &amp; macOS signing), please{" "}
          <strong>reach out via Email to ask for donation details</strong>.
        </p>
      )}

      <div className="nf-donate-email-bar">
        <span className="nf-donate-email-text">
          <Mail size={14} /> <code>{SUPPORT_EMAIL}</code>
        </span>
        <div className="nf-donate-actions">
          <a href={SUPPORT_MAILTO_URL} className="nf-donate-primary-btn">
            <Mail size={14} />{" "}
            {lang === "my"
              ? "Email ဖြင့် လှမ်းမေးမည်"
              : lang === "en"
              ? "Email to Ask & Donate"
              : "Email ဖြင့် လှမ်းမေးမည် · Email to Donate"}
          </a>
          <button
            type="button"
            className="nf-donate-copy-btn"
            onClick={() => void handleCopyEmail()}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>
              {copied
                ? lang === "my"
                  ? "ကူးယူပြီးပါပြီ ✓"
                  : "Copied ✓"
                : lang === "my"
                ? "Email ကူးယူမည်"
                : "Copy Email"}
            </span>
          </button>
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
