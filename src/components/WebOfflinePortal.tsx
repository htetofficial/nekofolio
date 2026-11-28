import { useEffect, useRef, useState } from "react";
import {
  downloadAndCacheOfflineBundle,
  formatBytes,
  getStoredOfflineReady,
  withBase,
  type OfflineDownloadProgress,
  type OfflineGroupKey,
} from "../services/offlineWebPack";
import "./WebOfflinePortal.css";

export interface WebOfflinePortalProps {
  onLaunchStudio: () => void;
  launchedBefore?: boolean;
  onReturnToStudio?: () => void;
}

type PortalLang = "bi" | "my" | "en";
type PortalPalette = "sakura" | "midnight" | "transgirl" | "lesbian";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const GITHUB_REPO_URL = "https://github.com/htetofficial/inkwell-studio";
const GITHUB_RELEASE_URL = "https://github.com/htetofficial/inkwell-studio/releases/latest";

const GROUP_META: {
  key: OfflineGroupKey;
  icon: string;
  en: string;
  my: string;
  descEn: string;
  descMy: string;
}[] = [
  {
    key: "core",
    icon: "✨",
    en: "Core Studio & Word/MD Editor",
    my: "အဓိက စာစီစာရိုက် Studio နှင့် Word/MD စနစ်",
    descEn: "Paginated A4/Book canvas, Tiptap + CodeMirror, DOCX/HTML/PDF export, 28 Styles, 20 Themes",
    descMy: "A4/စာအုပ် စာမျက်နှာစနစ်၊ Word/MD Editor၊ DOCX/PDF ထုတ်ယူမှု၊ Style ၂၈ မျိုးနှင့် Theme ၂၀ မျိုး",
  },
  {
    key: "fonts",
    icon: "🔤",
    en: "11 Myanmar Unicode & Math Fonts",
    my: "မြန်မာ Unicode ဖောင့် ၁၁ မျိုးနှင့် သင်္ချာဖောင့်များ",
    descEn: "Pyidaungsu, Padauk, Noto Sans/Serif Myanmar, Myanmar3 + KaTeX typography",
    descMy: "Pyidaungsu, Padauk, Noto Sans/Serif Myanmar, Myanmar3 နှင့် KaTeX သင်္ချာဖောင့်များ",
  },
  {
    key: "neko",
    icon: "🐱",
    en: "14 Live Neko Voices & PWA Assets",
    my: "Neko အသံဖိုင် ၁၄ မျိုးနှင့် Cute Assets များ",
    descEn: "Interactive desk companion cat voice clips, icons & offline splash assets",
    descMy: "စားပွဲတင် ကြောင်လေး၏ Neko အသံ ၁၄ မျိုး၊ Icon များနှင့် Offline App ဖိုင်များ",
  },
  {
    key: "dictionary",
    icon: "📚",
    en: "111,232-Entry Offline EN↔MY Dictionary",
    my: "စကားလုံး ၁၁၁,၂၃၂ လုံးပါ Offline အဘိဓာန်",
    descEn: "Full Ornagai English-Myanmar dictionary with IPA, pronunciation & examples",
    descMy: "အသံထွက်နှင့် ဥပမာစာကြောင်းများ အစုံအလင်ပါဝင်သော Ornagai အင်္ဂလိပ်-မြန်မာ အဘိဓာန်",
  },
  {
    key: "nlp",
    icon: "🛡️",
    en: "Myanmar Spellchecker & Harper WASM AI",
    my: "မြန်မာစာလုံးပေါင်းစစ်စနစ်နှင့် Grammar Engine",
    descEn: "68,506-word Myanmar lexicon, Zawgyi auto-fix, English Paraphraser & Harper WASM",
    descMy: "စကားလုံး ၆၈,၅၀၆ လုံးပါ မြန်မာစာလုံးပေါင်းစစ်၊ ဇော်ဂျီပြောင်းစနစ်၊ Paraphraser နှင့် Grammar",
  },
];

const FEATURE_CARDS = [
  {
    emoji: "🇲🇲",
    titleEn: "True Myanmar Unicode Studio",
    titleMy: "မြန်မာစာအတွက် အထူးတည်ဆောက်ထားမှု",
    bodyEn:
      "68,506-word offline Myanmar spellchecker, Zawgyi→Unicode auto-repair, Pyidaungsu/Padauk/Noto font pairing, and clean syllable wrapping.",
    bodyMy:
      "စကားလုံး ၆၈,၅၀၆ လုံးပါ Offline မြန်မာစာလုံးပေါင်းစစ်၊ ဇော်ဂျီ→ယူနီကုဒ် အလိုအလျောက်ပြင်ဆင်မှုနှင့် Pyidaungsu/Padauk ဖောင့်စနစ်များ။",
  },
  {
    emoji: "📖",
    titleEn: "111,232-Word Offline Dictionary",
    titleMy: "Offline အင်္ဂလိပ်-မြန်မာ အဘိဓာန်",
    bodyEn:
      "Instant English ↔ Myanmar lookups with phonetic readings, part-of-speech badges, and examples — zero internet required after initial download.",
    bodyMy:
      "တစ်ကြိမ်ဒေါင်းပြီးသည်နှင့် အင်တာနက်လုံးဝမလိုဘဲ အင်္ဂလိပ်-မြန်မာ စကားလုံး ၁.၁ သိန်းကျော်ကို အသံထွက်ပါ တိုက်ရိုက်ရှာဖွေနိုင်သည်။",
  },
  {
    emoji: "✍️",
    titleEn: "Word + Markdown + Book Layout",
    titleMy: "MS Word + Markdown + စာအုပ်ဒီဇိုင်း",
    bodyEn:
      "Full 14-tab Ribbon, 28 Built-in Styles, 22 Cover Pages, 24 Table Themes, Footnotes/Endnotes Studio, 3-Zone Header & Footer, and DOCX/PDF Export.",
    bodyMy:
      "Ribbon Tab ၁၄ ခု၊ Style ၂၈ မျိုး၊ စာအုပ်အဖုံး ၂၂ မျိုး၊ ဇယားဒီဇိုင်း ၂၄ မျိုး၊ Footnote/Endnote နှင့် DOCX/PDF ထုတ်ယူမှုစနစ်။",
  },
  {
    emoji: "🧠",
    titleEn: "Offline Grammar & Paraphraser",
    titleMy: "Offline Grammar နှင့် စာကြောင်းပြန်ရေးစနစ်",
    bodyEn:
      "Harper WebAssembly English grammar engine + multi-mode Offline English Paraphraser running 100% locally inside your browser.",
    bodyMy:
      "Browser အတွင်းမှာပင် အင်တာနက်မလိုဘဲ အလုပ်လုပ်သော Harper Grammar Engine နှင့် English Paraphraser စနစ်။",
  },
  {
    emoji: "🌈",
    titleEn: "20 Themes · Cute & Inclusive",
    titleMy: "Theme ၂၀ မျိုး — ချစ်စရာနှင့် လွတ်လပ်မှု",
    bodyEn:
      "Includes Sakura Milk, Matcha Latte, Midnight Aurora, Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷, and Pride 🏳️‍🌈 with WCAG readability guard.",
    bodyMy:
      "Sakura Milk, Matcha Latte, Midnight Aurora, Transgirl Blossom 🏳️‍⚧️🎀, Lesbian Sunset 🧡🩷 နှင့် Pride 🏳️‍🌈 Theme များ အစုံအလင်ပါဝင်သည်။",
  },
  {
    emoji: "🐱",
    titleEn: "Live Desk Cat & 14 Neko Voices",
    titleMy: "အသက်ဝင်သော ကြောင်လေးနှင့် Neko အသံ ၁၄ မျိုး",
    bodyEn:
      "An interactive animated writing companion that purrs, cheers your daily word goal, and greets you with 14 studio-normalized Neko voice clips.",
    bodyMy:
      "စာရေးနေစဉ် အဖော်ပြုပေးပြီး နေ့စဉ်ပန်းတိုင်ပြည့်တိုင်း ဂုဏ်ပြုပေးမည့် ချစ်စရာ Live Animation ကြောင်လေးနှင့် Neko အသံ ၁၄ မျိုး။",
  },
];

const COMPARE_ROWS = [
  {
    featureEn: "Works 100% Offline in Browser (Zero Wi-Fi)",
    featureMy: "တစ်ကြိမ်ဒေါင်းပြီး Browser မှာ 100% Offline သုံးနိုင်မှု",
    inkwell: "✓ Built-in (PWA)",
    wordWeb: "✕ Online Only",
    gdocs: "△ Chrome Ext Only",
    notion: "✕ Online Only",
  },
  {
    featureEn: "Myanmar 68,506-Word Spellcheck + Zawgyi Fix",
    featureMy: "မြန်မာစာလုံးပေါင်းစစ် ၆၈,၅၀၆ လုံး + ဇော်ဂျီပြင်စနစ်",
    inkwell: "✓ Native Built-in",
    wordWeb: "✕ Not Included",
    gdocs: "✕ Not Included",
    notion: "✕ Not Included",
  },
  {
    featureEn: "111,232-Entry Offline EN↔MY Dictionary",
    featureMy: "Offline အင်္ဂလိပ်-မြန်မာ အဘိဓာန် (၁၁၁,၂၃၂ လုံး)",
    inkwell: "✓ Cached Offline",
    wordWeb: "✕ None",
    gdocs: "✕ None",
    notion: "✕ None",
  },
  {
    featureEn: "Account / Subscription Required",
    featureMy: "အကောင့်ဖွင့်ရန် / လစဉ်ကြေးပေးရန် လိုအပ်မှု",
    inkwell: "✓ Free · Zero Login",
    wordWeb: "Paid Microsoft 365",
    gdocs: "Google Account",
    notion: "Account + Paid AI",
  },
  {
    featureEn: "Privacy — Documents Stay on Your Device",
    featureMy: "ကိုယ်ရေးလုံခြုံမှု (စာဖိုင်များ စက်ထဲမှာသာ သိမ်းမှု)",
    inkwell: "✓ 100% Local DB",
    wordWeb: "OneDrive Cloud",
    gdocs: "Google Cloud",
    notion: "Notion Cloud",
  },
  {
    featureEn: "20 Cute & Pride Themes + Live Neko Companion",
    featureMy: "Theme ၂၀ မျိုး + ချစ်စရာ Live Neko အဖော်",
    inkwell: "✓ 20 Themes + 14 SFX",
    wordWeb: "Light / Dark",
    gdocs: "Basic Light",
    notion: "Light / Dark",
  },
];

const NEKO_PREVIEW_CLIPS = [
  withBase("sounds/neko/neko-greet.mp3"),
  withBase("sounds/neko/neko-happy.mp3"),
  withBase("sounds/neko/neko-sweet.mp3"),
  withBase("sounds/neko/neko-celebrate.mp3"),
];

function buildInitialProgress(): OfflineDownloadProgress {
  const emptyGroup = (key: OfflineGroupKey) => ({
    key,
    totalBytes: 0,
    downloadedBytes: 0,
    totalFiles: 0,
    completedFiles: 0,
    percent: 0,
    status: "queued" as const,
  });
  return {
    phase: "checking",
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    completedFiles: 0,
    totalFiles: 0,
    speedBytesPerSec: 0,
    currentFileLabel: "Preparing Inkwell Studio offline package...",
    currentGroup: null,
    groups: {
      core: emptyGroup("core"),
      nlp: emptyGroup("nlp"),
      dictionary: emptyGroup("dictionary"),
      fonts: emptyGroup("fonts"),
      neko: emptyGroup("neko"),
    },
    version: "",
  };
}

export function WebOfflinePortal({
  onLaunchStudio,
  launchedBefore = false,
  onReturnToStudio,
}: WebOfflinePortalProps) {
  const [lang, setLang] = useState<PortalLang>("bi");
  const [palette, setPalette] = useState<PortalPalette>("sakura");
  const [motionPaused, setMotionPaused] = useState(false);
  const [progress, setProgress] = useState<OfflineDownloadProgress>(buildInitialProgress);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [nekoMood, setNekoMood] = useState<"idle" | "happy" | "celebrate">("idle");
  const [nekoBubble, setNekoBubble] = useState<string>(
    "Nyaa~ ဒေါင်းနေတုန်း App အကြောင်း ဖတ်ကြည့်လို့ရတယ်နော်! 🐾"
  );
  const [installStatus, setInstallStatus] = useState<string>("");
  const [installBusy, setInstallBusy] = useState<boolean>(false);
  const [canInstallWebApp, setCanInstallWebApp] = useState<boolean>(() =>
    typeof Navigator !== "undefined" &&
    typeof (Navigator.prototype as unknown as { install?: unknown }).install === "function"
  );
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const progressRingRef = useRef<HTMLProgressElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioIdxRef = useRef(0);
  const lastStoredRecord = getStoredOfflineReady();

  const pick = (my: string, en: string) => {
    if (lang === "my") return my;
    if (lang === "en") return en;
    return `${my} · ${en}`;
  };

  // Online/offline live badge
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // PWA Install: capture beforeinstallprompt fallback when navigator.install() is unavailable
  useEffect(() => {
    const supportsNativeInstall =
      typeof (Navigator.prototype as unknown as { install?: unknown }).install === "function";
    const handler = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      if (!supportsNativeInstall) {
        setCanInstallWebApp(true);
      }
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Sync progress ring CSS custom property for browsers without CSS attr(value type(<number>))
  useEffect(() => {
    const el = progressRingRef.current;
    if (el) {
      el.style.setProperty("--value", String(Math.round(progress.percent)));
    }
  }, [progress.percent]);

  // Start automatic offline download & verification immediately on portal mount
  const startDownload = (forceRedownload = false) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    void downloadAndCacheOfflineBundle(
      (next) => {
        setProgress(next);
        if (next.phase === "ready") {
          setNekoMood("celebrate");
          setNekoBubble("Yay! 100% ဒေါင်းပြီးပါပြီ! အခု အင်တာနက်ပိတ်ပြီးတောင် သုံးလို့ရပြီနော် 🎉🐾");
        } else if (next.phase === "error") {
          setNekoMood("idle");
          setNekoBubble("အင်တာနက်လိုင်း ပြတ်သွားပုံရတယ် — Retry နှိပ်ပြီး ဆက်ဒေါင်းနိုင်ပါတယ် 🐱");
        } else if (next.percent >= 70) {
          setNekoMood("happy");
          setNekoBubble("နီးနေပြီနော်! စကားလုံး ၁.၁ သိန်းကျော် အဘိဓာန်နဲ့ Grammar တွေ သိမ်းနေပါပြီ ✨");
        } else if (next.percent >= 25) {
          setNekoBubble("မြန်မာဖောင့် ၁၁ မျိုးနဲ့ Neko အသံလေးတွေကို Browser ထဲ သိမ်းနေတယ် 🎀");
        }
      },
      { forceRedownload, signal: ctrl.signal }
    );
  };

  useEffect(() => {
    startDownload(false);
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const isReady = progress.phase === "ready" && progress.percent >= 100;
  const roundedPct = Math.min(100, Math.max(0, Math.round(progress.percent)));

  const handleInstallWebApp = async () => {
    if (installBusy) return;
    setInstallBusy(true);
    try {
      const navInstall = (navigator as unknown as { install?: () => Promise<void> }).install;
      if (typeof navInstall === "function") {
        await navInstall.call(navigator);
        setInstallStatus(pick("App ကို ထည့်သွင်းပြီးပါပြီ!", "Inkwell Studio was installed or opened."));
        setCanInstallWebApp(false);
      } else if (deferredPromptRef.current) {
        const promptEvent = deferredPromptRef.current;
        deferredPromptRef.current = null;
        await promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        setInstallStatus(
          outcome === "accepted"
            ? pick("App အဖြစ် ထည့်သွင်းပြီးပါပြီ!", "App installed to your device.")
            : pick("ထည့်သွင်းမှုကို ပယ်ဖျက်လိုက်ပါသည်။", "Installation canceled.")
        );
        if (!deferredPromptRef.current) {
          setCanInstallWebApp(false);
        }
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      setInstallStatus(
        name === "AbortError"
          ? pick("ထည့်သွင်းမှုကို ပယ်ဖျက်လိုက်ပါသည်။", "Installation was canceled.")
          : pick("ထည့်သွင်း၍ မရနိုင်သေးပါ။", "Installation could not start.")
      );
    } finally {
      setInstallBusy(false);
    }
  };

  const handlePlayNekoPreview = () => {
    const src = NEKO_PREVIEW_CLIPS[audioIdxRef.current % NEKO_PREVIEW_CLIPS.length];
    audioIdxRef.current += 1;
    setNekoMood("celebrate");
    setNekoBubble("Nyaa~ 🐾 Offline Neko အသံလေး အသင့်ဖြစ်နေပါပြီ!");
    try {
      const audio = new Audio(src);
      audio.volume = 0.65;
      void audio.play().catch(() => undefined);
    } catch {
      // ignore autoplay block
    }
  };

  const statusAnnouncement =
    progress.phase === "ready"
      ? "Inkwell Studio offline download complete: 100 percent ready to use offline."
      : progress.phase === "error"
      ? `Download paused with error: ${progress.errorMessage || "Network error"}`
      : progress.phase === "verifying"
      ? "Verifying cached offline studio files."
      : "";

  return (
    <div
      className={`wop-root wop-palette-${palette} ${motionPaused ? "wop-motion-paused" : ""}`}
      data-ready={isReady ? "true" : "false"}
    >
      {/* Decorative soft ambient blobs */}
      <div className="wop-bg-orb wop-bg-orb-1" aria-hidden="true" />
      <div className="wop-bg-orb wop-bg-orb-2" aria-hidden="true" />
      <div className="wop-bg-orb wop-bg-orb-3" aria-hidden="true" />

      {/* Top Navigation Header */}
      <header className="wop-header">
        <div className="wop-brand">
          <img
            src={withBase("icons/icon-192.png")}
            alt="Inkwell Studio"
            className="wop-brand-icon"
            width={36}
            height={36}
          />
          <div>
            <div className="wop-brand-name">Inkwell Studio</div>
            <div className="wop-brand-sub">
              {pick("100% Offline မြန်မာ-အင်္ဂလိပ် စာစီစာရိုက်စနစ်", "Offline Bilingual Publishing Web App")}
            </div>
          </div>
        </div>

        <nav className="wop-header-controls" aria-label="Portal Controls">
          <span
            className={`wop-net-pill ${isOnline ? "online" : "offline"}`}
            title={isOnline ? "Connected to Internet" : "Running Fully Offline"}
          >
            <span className="wop-net-dot" aria-hidden="true" />
            {isOnline ? "Online" : "Offline Mode ✓"}
          </span>

          <div className="wop-seg" role="group" aria-label="Language">
            {(
              [
                ["bi", "မြန်မာ+EN"],
                ["my", "မြန်မာ"],
                ["en", "EN"],
              ] as const
            ).map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                className={lang === code ? "active" : ""}
                onClick={() => setLang(code)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="wop-palette-dots" role="group" aria-label="Theme Preview">
            {(
              [
                ["sakura", "🌸", "Sakura Milk"],
                ["transgirl", "🏳️‍⚧️", "Transgirl Blossom"],
                ["lesbian", "🧡", "Lesbian Sunset"],
                ["midnight", "🌙", "Midnight Aurora"],
              ] as const
            ).map(([key, icon, title]) => (
              <button
                key={key}
                type="button"
                className={`wop-dot-btn ${palette === key ? "active" : ""}`}
                onClick={() => setPalette(key)}
                title={title}
                aria-label={title}
              >
                {icon}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="wop-ghost-btn"
            onClick={() => setMotionPaused((v) => !v)}
            title={motionPaused ? "Resume ambient animations" : "Pause ambient animations"}
          >
            {motionPaused ? "▶ Play Motion" : "⏸ Pause Motion"}
          </button>

          {launchedBefore && onReturnToStudio && isReady && (
            <button
              type="button"
              className="wop-mini-launch-btn"
              onClick={onReturnToStudio}
            >
              ✨ {pick("Studio သို့ပြန်သွားမည်", "Back to Studio")}
            </button>
          )}
        </nav>
      </header>

      <main className="wop-main">
        {/* HERO + LIVE OFFLINE DOWNLOAD GATE */}
        <section className="wop-hero-grid" aria-label="Offline Download and Launch">
          {/* Left: Story & Overview */}
          <div className="wop-hero-copy">
            <div className="wop-badge-row">
              <span className="wop-pill-badge">✨ {pick("အခမဲ့ · 100% Offline PWA", "Free · 100% Offline Web App")}</span>
              <span className="wop-pill-badge soft">🇲🇲 Pyidaungsu · Ornagai 111k · 68.5k Lexicon</span>
            </div>

            <h1 className="wop-hero-title">
              {lang === "my" ? (
                <>
                  တစ်ကြိမ်ဒေါင်းထားရုံနဲ့
                  <span className="wop-grad-text"> အင်တာနက်မလိုဘဲ အမြဲသုံးနိုင်မယ့်</span>
                  <br />
                  Inkwell Studio Web App
                </>
              ) : lang === "en" ? (
                <>
                  Download Once,
                  <span className="wop-grad-text"> Write 100% Offline Forever</span>
                  <br />
                  in Your Browser
                </>
              ) : (
                <>
                  တစ်ကြိမ်ဒေါင်းရုံနဲ့{" "}
                  <span className="wop-grad-text">100% Offline</span> သုံးနိုင်မယ့်
                  <br />
                  Inkwell Studio{" "}
                  <span className="wop-title-sub">Bilingual Myanmar &amp; English Word Processor</span>
                </>
              )}
            </h1>

            <p className="wop-hero-desc">
              {lang === "en"
                ? "Before entering the editor, Inkwell Studio caches every font, dictionary, Myanmar spellchecker, English grammar engine, and Neko voice clip directly into your browser storage. Once it hits 100%, you can turn off Wi-Fi and keep writing, editing DOCX, looking up 111,232 words, and publishing completely offline."
                : "Web App ထဲမဝင်ခင် မြန်မာဖောင့် ၁၁ မျိုး၊ စကားလုံး ၁၁၁,၂၃၂ လုံးပါ အဘိဓာန်၊ မြန်မာစာလုံးပေါင်းစစ် ၆၈,၅၀၆ လုံး၊ English Grammar / Paraphraser နှင့် Neko အသံ ၁၄ မျိုးအားလုံးကို Browser ထဲ တစ်ခါတည်း အပြည့်အစုံ ဒေါင်းလုဒ်သိမ်းဆည်းပေးနေပါသည်။ 100% ပြည့်ပြီးသည်နှင့် အင်တာနက်ပိတ်ထားလည်း အပြည့်အဝ Offline အသုံးပြုနိုင်ပါပြီ။"}
            </p>

            {/* Cute Interactive Neko Mascot Banner */}
            <div className={`wop-neko-card mood-${nekoMood}`}>
              <button
                type="button"
                className="wop-neko-avatar-btn"
                onClick={handlePlayNekoPreview}
                title="Pet Neko & preview offline voice!"
                aria-label="Pet Inkwell Neko companion"
              >
                <svg viewBox="0 0 96 96" className="wop-neko-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="wopCatFur" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fff8fb" />
                      <stop offset="100%" stopColor="#ffe1ef" />
                    </linearGradient>
                  </defs>
                  {/* Ears */}
                  <path d="M22 44 L18 16 L41 29 Z" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M74 44 L78 16 L55 29 Z" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M24 38 L22 22 L36 30 Z" fill="#f9a8d4" />
                  <path d="M72 38 L74 22 L60 30 Z" fill="#f9a8d4" />
                  {/* Head */}
                  <ellipse cx="48" cy="54" rx="31" ry="27" fill="url(#wopCatFur)" stroke="#ec4899" strokeWidth="2.5" />
                  {/* Ribbon Bow */}
                  <path d="M58 26 L69 20 L66 32 Z M58 26 L48 21 L52 32 Z" fill="#ec4899" />
                  <circle cx="58" cy="27" r="3.5" fill="#fdf2f8" stroke="#ec4899" strokeWidth="1.5" />
                  {/* Eyes */}
                  {nekoMood === "celebrate" ? (
                    <>
                      <path d="M32 51 Q37 45 42 51" fill="none" stroke="#3b1d36" strokeWidth="3" strokeLinecap="round" />
                      <path d="M54 51 Q59 45 64 51" fill="none" stroke="#3b1d36" strokeWidth="3" strokeLinecap="round" />
                    </>
                  ) : (
                    <>
                      <circle cx="37" cy="51" r="4.3" fill="#3b1d36" />
                      <circle cx="59" cy="51" r="4.3" fill="#3b1d36" />
                      <circle cx="38.5" cy="49.5" r="1.5" fill="#ffffff" />
                      <circle cx="60.5" cy="49.5" r="1.5" fill="#ffffff" />
                    </>
                  )}
                  {/* Blush */}
                  <ellipse cx="28" cy="58" rx="5" ry="2.8" fill="#f472b6" opacity="0.55" />
                  <ellipse cx="68" cy="58" rx="5" ry="2.8" fill="#f472b6" opacity="0.55" />
                  {/* Nose & Mouth */}
                  <polygon points="48,55 45.5,58 50.5,58" fill="#ec4899" />
                  <path d="M43 61 Q48 65 53 61" fill="none" stroke="#3b1d36" strokeWidth="2" strokeLinecap="round" />
                  {/* Sparkles when ready */}
                  {isReady && (
                    <>
                      <text x="8" y="24" fontSize="13">✨</text>
                      <text x="76" y="24" fontSize="13">🎀</text>
                    </>
                  )}
                </svg>
              </button>
              <div className="wop-neko-bubble-body">
                <div className="wop-neko-title">
                  <span>🐱 Inkwell Neko Companion</span>
                  <button
                    type="button"
                    className="wop-neko-voice-btn"
                    onClick={handlePlayNekoPreview}
                  >
                    🔊 Nyaa~
                  </button>
                </div>
                <p className="wop-neko-speech">{nekoBubble}</p>
              </div>
            </div>

            {/* External Action Links (GitHub, Desktop macOS DMG, PWA Install) */}
            <div className="wop-secondary-actions">
              <a
                href={GITHUB_RELEASE_URL}
                target="_blank"
                rel="noreferrer"
                className="wop-link-pill"
              >
                🍎 {pick("macOS Desktop (.dmg) ဒေါင်းမည်", "Download macOS Desktop (.dmg)")}
              </a>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="wop-link-pill"
              >
                ⭐ {pick("GitHub (Public Source)", "GitHub Open Source")}
              </a>
              <button
                type="button"
                className="wop-link-pill install-pill"
                hidden={!canInstallWebApp}
                aria-disabled={installBusy ? "true" : undefined}
                onClick={handleInstallWebApp}
              >
                📲 {pick("App အဖြစ် ထည့်သွင်းမည်", "Install Offline App")}
              </button>
            </div>
            {installStatus && (
              <p className="wop-install-status" role="status" aria-live="polite">
                {installStatus}
              </p>
            )}
          </div>

          {/* Right: Live Offline Download Console Card */}
          <div className={`wop-download-card ${isReady ? "is-ready" : ""}`}>
            <div className="wop-dl-card-head">
              <div>
                <span className={`wop-phase-chip phase-${progress.phase}`}>
                  {progress.phase === "ready"
                    ? "✓ 100% OFFLINE READY"
                    : progress.phase === "verifying"
                    ? "🔍 VERIFYING CACHE"
                    : progress.phase === "error"
                    ? "⚠ PAUSED / RETRY"
                    : "⬇ DOWNLOADING OFFLINE PACK"}
                </span>
                <h2 className="wop-dl-title">
                  {isReady
                    ? pick("အားလုံးဒေါင်းပြီးပါပြီ!", "Everything Cached Offline!")
                    : pick("Offline ဖိုင်များ ဒေါင်းလုဒ်ဆွဲနေပါသည်", "Caching Offline Web Studio")}
                </h2>
              </div>

              {/* Native <progress> Progress Ring (modern-web-guidance: progress-ring) */}
              <div className="wop-ring-wrap">
                <progress
                  ref={progressRingRef}
                  className="wop-progress-ring"
                  value={roundedPct}
                  max={100}
                  aria-label="Offline bundle download percentage"
                  aria-valuetext={`${roundedPct}% downloaded (${formatBytes(progress.downloadedBytes)} of ${formatBytes(progress.totalBytes)})`}
                />
                <div className="wop-ring-center" aria-hidden="true">
                  <span className="wop-ring-pct">{roundedPct}%</span>
                  <span className="wop-ring-sub">
                    {isReady ? "OFFLINE ✓" : "CACHING"}
                  </span>
                </div>
              </div>
            </div>

            {/* Native <progress> Horizontal Progress Bar (modern-web-guidance: progress) */}
            <div className="wop-bar-block">
              <div className="wop-bar-meta">
                <label htmlFor="wop-linear-progress" className="wop-bar-label">
                  {progress.currentFileLabel}
                </label>
                <span className="wop-bar-stats">
                  {progress.totalBytes > 0
                    ? `${formatBytes(progress.downloadedBytes)} / ${formatBytes(progress.totalBytes)}`
                    : "Checking..."}
                  {progress.phase === "downloading" && progress.speedBytesPerSec > 0
                    ? ` · ${formatBytes(progress.speedBytesPerSec)}/s`
                    : ""}
                </span>
              </div>
              <progress
                id="wop-linear-progress"
                className="wop-progress-bar"
                value={progress.phase === "checking" ? undefined : progress.percent}
                max={100}
                aria-valuetext={`${progress.percent.toFixed(1)}%`}
              />
              <div className="wop-bar-foot">
                <span>
                  {progress.completedFiles} / {Math.max(1, progress.totalFiles)}{" "}
                  {pick("ဖိုင်များ သိမ်းဆည်းပြီး", "assets cached")}
                </span>
                <span>
                  {progress.version ? `Build ${progress.version}` : "Service Worker Active"}
                </span>
              </div>
            </div>

            {/* Polite SR status announcement */}
            <div className="wop-sr-only" role="status" aria-live="polite">
              {statusAnnouncement}
            </div>

            {/* 5 Per-Pack Progress Rows */}
            <ul className="wop-pack-list" aria-label="Offline package components">
              {GROUP_META.map((item) => {
                const g = progress.groups[item.key];
                const gPct = isReady ? 100 : g?.percent ?? 0;
                const gStatus = isReady ? "done" : g?.status ?? "queued";
                return (
                  <li key={item.key} className={`wop-pack-row status-${gStatus}`}>
                    <span className="wop-pack-ico" aria-hidden="true">
                      {item.icon}
                    </span>
                    <div className="wop-pack-info">
                      <div className="wop-pack-top">
                        <strong>{lang === "en" ? item.en : item.my}</strong>
                        <span className="wop-pack-size">
                          {g && g.totalBytes > 0 ? formatBytes(g.totalBytes) : "—"} ·{" "}
                          {gStatus === "done" ? "✓ 100%" : `${gPct}%`}
                        </span>
                      </div>
                      <p className="wop-pack-desc">
                        {lang === "en" ? item.descEn : item.descMy}
                      </p>
                      <div className="wop-pack-mini-track" aria-hidden="true">
                        <div
                          className="wop-pack-mini-fill"
                          style={{ transform: `scaleX(${Math.min(1, gPct / 100)})` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Error box if interrupted */}
            {progress.phase === "error" && (
              <div className="wop-error-banner" role="alert">
                <div>
                  <strong>{pick("ဒေါင်းလုဒ် ရပ်တန့်သွားပါသည်", "Download Interrupted")}</strong>
                  <p>{progress.errorMessage}</p>
                </div>
                <button
                  type="button"
                  className="wop-retry-btn"
                  onClick={() => startDownload(false)}
                >
                  🔄 {pick("ပြန်ဒေါင်းမည်", "Resume Download")}
                </button>
              </div>
            )}

            {/* PRIMARY LAUNCH GATE BUTTON — Strictly unlocked ONLY at 100% */}
            <div className="wop-launch-gate">
              <button
                type="button"
                className={`wop-launch-btn ${isReady ? "unlocked" : "locked"}`}
                disabled={!isReady}
                onClick={() => {
                  if (isReady) onLaunchStudio();
                }}
              >
                {isReady ? (
                  <>
                    <span className="wop-launch-sparkle" aria-hidden="true">
                      ✨
                    </span>
                    {pick(
                      "Inkwell Studio ကို ဖွင့်မည် (100% Offline Ready)",
                      "Launch Inkwell Studio (100% Offline Ready)"
                    )}
                  </>
                ) : (
                  <>
                    <span aria-hidden="true">🔒</span>
                    {pick(
                      `အကုန်ဒေါင်းပြီးမှ ဖွင့်နိုင်မည် — ${roundedPct}%`,
                      `Unlocks at 100% Offline Ready — ${roundedPct}%`
                    )}
                  </>
                )}
              </button>

              <div className="wop-gate-footnote">
                {isReady ? (
                  <>
                    <span>
                      ✅{" "}
                      {pick(
                        "အခု Wi-Fi / Mobile Data ပိတ်လိုက်လည်း ဒီစာမျက်နှာကို ပြန်ဖွင့်ပြီး စာရေးနိုင်ပါပြီ။",
                        "You can turn off Wi-Fi now — Inkwell Studio boots and works 100% offline."
                      )}
                    </span>
                    <button
                      type="button"
                      className="wop-redownload-link"
                      onClick={() => startDownload(true)}
                      disabled={!isOnline}
                      title="Re-download fresh offline files from Cloudflare"
                    >
                      🔄 {pick("Cache အသစ်ပြန်စစ်မည်", "Refresh Cache")}
                    </button>
                  </>
                ) : (
                  <span>
                    💡{" "}
                    {pick(
                      "ဒေါင်းလုဒ်ဆွဲနေစဉ် အောက်ဘက်ရှိ App ရှင်းလင်းချက်များကို လေ့လာဖတ်ရှုနိုင်ပါသည်။",
                      "Feel free to explore the Inkwell Studio guide below while the offline pack downloads."
                    )}
                    {lastStoredRecord
                      ? ` (${pick("အရင်သိမ်းထားပြီးသားဖိုင်များကို ပြန်သုံးနေသည်", "Reusing cached assets")})`
                      : ""}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* HOW 100% OFFLINE MODE WORKS (3-STEP VISUAL EXPLAINER) */}
        <section className="wop-section" aria-labelledby="wop-how-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">HOW OFFLINE WEB MODE WORKS</span>
            <h2 id="wop-how-heading">
              {pick("ဘယ်လို 100% Offline အလုပ်လုပ်သလဲ?", "How Browser Offline Mode Works")}
            </h2>
          </div>

          <div className="wop-steps-grid">
            <article className="wop-step-card">
              <div className="wop-step-num">01</div>
              <h3>{pick("တစ်ကြိမ်တည်း အစုံအလင် ဒေါင်းလုဒ်ဆွဲခြင်း", "One-Time Complete Caching")}</h3>
              <p>
                {lang === "en"
                  ? "On your first visit, our Service Worker downloads every editor script, 11 Myanmar fonts, 111,232 dictionary entries, spellcheck lexicon, Harper WASM grammar engine, and 14 Neko voices."
                  : "ပထမဆုံးအကြိမ် ဝင်ရောက်ချိန်တွင် Editor စနစ်၊ မြန်မာဖောင့် ၁၁ မျိုး၊ အဘိဓာန် စကားလုံး ၁.၁ သိန်းကျော်၊ စာလုံးပေါင်းစစ်နှင့် Neko အသံများအားလုံးကို တစ်ခါတည်း Browser Cache ထဲ သိမ်းဆည်းပေးသည်။"}
              </p>
            </article>
            <article className="wop-step-card">
              <div className="wop-step-num">02</div>
              <h3>{pick("စက်ထဲတွင် IndexedDB ဖြင့် လုံခြုံစွာ သိမ်းခြင်း", "Saved Locally in Your Device")}</h3>
              <p>
                {lang === "en"
                  ? "Every manuscript, chapter, backup snapshot, custom style, and theme preference stays inside your browser's local IndexedDB storage — zero cloud servers, zero tracking."
                  : "သင်ရေးသားသော စာမူများ၊ Backup များ၊ Style များနှင့် Theme များအားလုံးသည် သင့်စက်၏ IndexedDB ထဲတွင်သာ လုံခြုံစွာ သိမ်းဆည်းထားပြီး မည်သည့် Server သို့မျှ မပို့ပါ။"}
              </p>
            </article>
            <article className="wop-step-card">
              <div className="wop-step-num">03</div>
              <h3>{pick("အင်တာနက်မရှိလည်း အမြဲဖွင့်သုံးနိုင်ခြင်း", "Instant Launch Even in Airplane Mode")}</h3>
              <p>
                {lang === "en"
                  ? "Once 100% cached, open this URL or your installed PWA icon anytime — on flights, in cafes, or offline — and export real .docx, .html, .md, and print-ready PDF."
                  : "100% ပြည့်ပြီးသည်နှင့် လေယာဉ်ပေါ်ဖြစ်စေ၊ အင်တာနက်ပြတ်နေချိန်ဖြစ်စေ ချက်ချင်းပြန်ဖွင့်ပြီး စာရေးခြင်း၊ .docx / .html / PDF ထုတ်ယူခြင်းများ ပြုလုပ်နိုင်ပါသည်။"}
              </p>
            </article>
          </div>
        </section>

        {/* FEATURE HIGHLIGHTS GRID */}
        <section className="wop-section" aria-labelledby="wop-features-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">WHAT IS INSIDE INKWELL STUDIO</span>
            <h2 id="wop-features-heading">
              {pick("Inkwell Studio ထဲမှာ ဘာတွေပါဝင်သလဲ?", "Everything Built Into One Cozy Studio")}
            </h2>
          </div>

          <div className="wop-features-grid">
            {FEATURE_CARDS.map((card) => (
              <article key={card.titleEn} className="wop-feature-card">
                <div className="wop-feature-emoji" aria-hidden="true">
                  {card.emoji}
                </div>
                <h3>{lang === "en" ? card.titleEn : card.titleMy}</h3>
                {lang === "bi" && <div className="wop-feature-sub">{card.titleEn}</div>}
                <p>{lang === "en" ? card.bodyEn : card.bodyMy}</p>
              </article>
            ))}
          </div>
        </section>

        {/* COMPARISON TABLE */}
        <section className="wop-section" aria-labelledby="wop-compare-heading">
          <div className="wop-sec-head">
            <span className="wop-sec-kicker">WHY WRITERS CHOOSE INKWELL STUDIO</span>
            <h2 id="wop-compare-heading">
              {pick("အခြား Web Word Processor များနှင့် နှိုင်းယှဉ်ချက်", "How Inkwell Studio Web Compares")}
            </h2>
          </div>

          <div className="wop-table-wrap">
            <table className="wop-table">
              <thead>
                <tr>
                  <th>{pick("လုပ်ဆောင်ချက်", "Capability")}</th>
                  <th className="wop-winner-col">👑 Inkwell Studio</th>
                  <th>Word Web</th>
                  <th>Google Docs</th>
                  <th>Notion</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.featureEn}>
                    <td className="wop-feat-cell">
                      <strong>{lang === "en" ? row.featureEn : row.featureMy}</strong>
                      {lang === "bi" && <small>{row.featureEn}</small>}
                    </td>
                    <td className="wop-winner-cell">
                      <span className="wop-chip-win">{row.inkwell}</span>
                    </td>
                    <td>{row.wordWeb}</td>
                    <td>{row.gdocs}</td>
                    <td>{row.notion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* WEB OFFLINE vs MACOS DESKTOP BANNER */}
        <section className="wop-section wop-dual-box" aria-label="Web vs macOS Desktop">
          <div className="wop-dual-card">
            <h3>🌐 {pick("Web Offline App (ယခုစာမျက်နှာ)", "Web Offline App (This Browser)")}</h3>
            <ul>
              <li>✓ {pick("မည်သည့်စက် (Mac, Windows, iPad, Android) မဆို ချက်ချင်းသုံးနိုင်", "Works on macOS, Windows, Linux, iPad & Android")}</li>
              <li>✓ {pick("မြန်မာဖောင့် ၁၁ မျိုး + စာလုံးပေါင်းစစ် ၆၈,၅၀၆ လုံး + အဘိဓာန် ၁၁၁,၂၃၂ လုံး", "11 Myanmar fonts + 68,506-word spellcheck + 111,232 EN↔MY dictionary")}</li>
              <li>✓ {pick("Harper WASM Grammar + Offline English Paraphraser + 14 Neko SFX", "Harper WASM Grammar + Offline Paraphraser + 14 Neko Voices")}</li>
              <li>✓ {pick("DOCX, HTML, Markdown နှင့် Print-to-PDF ထုတ်ယူမှု", "Lossless DOCX, HTML, Markdown & Print-to-PDF export")}</li>
            </ul>
          </div>
          <div className="wop-dual-card desktop">
            <h3>🍎 {pick("macOS Desktop App (.dmg)", "macOS Native Desktop App (.dmg)")}</h3>
            <ul>
              <li>✓ {pick("Web App ပါ Feature အားလုံး + Native Finder ဖိုင်စနစ်", "Everything in Web App + native Finder Save / Open With")}</li>
              <li>✓ {pick("Built-in Typst 0.15.1 + Pandoc 3.14 (Book PDF/EPUB/ODT/LaTeX)", "Bundled Typst 0.15.1 + Pandoc 3.14 typesetting engines")}</li>
              <li>✓ {pick("SQLite အဘိဓာန် ၅ မျိုး (EN↔MY, WordNet, TH, ZH, JA)", "5 full SQLite dictionaries (300+ MB: EN-MY, WordNet, TH, ZH, JA)")}</li>
              <li>✓ {pick("Built-in SmolLM2 Offline Neural AI + Local Git Versioning", "Built-in SmolLM2 local GGUF AI + Ollama + Git history")}</li>
            </ul>
            <a
              href={GITHUB_RELEASE_URL}
              target="_blank"
              rel="noreferrer"
              className="wop-desktop-dl-btn"
            >
              ⬇ {pick("macOS Installer (.dmg) ဒေါင်းလုဒ်ဆွဲမည်", "Download macOS .dmg Release")}
            </a>
          </div>
        </section>
      </main>

      <footer className="wop-footer">
        <div>
          <strong>Inkwell Studio</strong> ·{" "}
          {pick(
            "မြန်မာစာရေးဆရာများနှင့် ဖန်တီးသူများအတွက် ချစ်ခင်စွာ ဖန်တီးထားပါသည် 🎀🐱",
            "Crafted with care for Myanmar & bilingual writers 🎀🐱"
          )}
        </div>
        <div className="wop-footer-links">
          <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
            GitHub Public Repo
          </a>
          <span>·</span>
          <a href="https://htetofficial.github.io/inkwell-studio/" target="_blank" rel="noreferrer">
            GitHub Pages
          </a>
          <span>·</span>
          <a href="https://inkwell-studio-7xh.pages.dev" target="_blank" rel="noreferrer">
            Cloudflare Pages
          </a>
          <span>·</span>
          <a href={GITHUB_RELEASE_URL} target="_blank" rel="noreferrer">
            macOS Releases
          </a>
        </div>
      </footer>
    </div>
  );
}
