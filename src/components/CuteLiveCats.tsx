import { memo, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { playNekoSound } from "../services/nekoSound";
import { isWebAppRuntime } from "../services/runtime";
import { useWebChristmasPrefs } from "./WebAppChristmasOverlay";
import type { ThemeAccent } from "../types/studio";

/* =========================================================================
   TRANSGIRL & LESBIAN SUNSET AFFIRMING PRIDE VECTOR FLAGS
   ========================================================================= */
export function TransgirlFlagSvg({ width = 22, height = 14 }: { width?: number; height?: number }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 30 20"
      style={{ borderRadius: 3, flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}
      aria-label="Transgender Pride Flag"
    >
      <rect y="0" width="30" height="4" fill="#5BCEFA" />
      <rect y="4" width="30" height="4" fill="#F5A9B8" />
      <rect y="8" width="30" height="4" fill="#FFFFFF" />
      <rect y="12" width="30" height="4" fill="#F5A9B8" />
      <rect y="16" width="30" height="4" fill="#5BCEFA" />
      <rect x="0.3" y="0.3" width="29.4" height="19.4" rx="2.5" fill="none" stroke="rgba(15,23,42,0.12)" strokeWidth="0.6" />
    </svg>
  );
}

export function LesbianSunsetFlagSvg({ width = 22, height = 14 }: { width?: number; height?: number }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 30 20"
      style={{ borderRadius: 3, flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}
      aria-label="Lesbian Sunset Pride Flag"
    >
      <rect y="0" width="30" height="4" fill="#D52D00" />
      <rect y="4" width="30" height="4" fill="#FF9A56" />
      <rect y="8" width="30" height="4" fill="#FFFFFF" />
      <rect y="12" width="30" height="4" fill="#D162A4" />
      <rect y="16" width="30" height="4" fill="#A30262" />
      <rect x="0.3" y="0.3" width="29.4" height="19.4" rx="2.5" fill="none" stroke="rgba(15,23,42,0.12)" strokeWidth="0.6" />
    </svg>
  );
}

function getCatBowColors(accent?: ThemeAccent): { main: string; stroke: string; cheek: string } {
  if (accent === "transgirl-blossom" || accent === "trans-pastel") {
    return { main: "#5BCEFA", stroke: "#F5A9B8", cheek: "#F5A9B8" };
  }
  if (accent === "lesbian-sunset") {
    return { main: "#FF9A56", stroke: "#A30262", cheek: "#D162A4" };
  }
  if (accent === "matcha-milk" || accent === "emerald") {
    return { main: "#84cc16", stroke: "#4d7c0f", cheek: "#fda4af" };
  }
  if (accent === "christmas-hearth") {
    return { main: "#dc2626", stroke: "#991b1b", cheek: "#fb7185" };
  }
  if (accent === "lavender" || accent === "cotton-candy") {
    return { main: "#a855f7", stroke: "#7c3aed", cheek: "#f9a8d4" };
  }
  return { main: "#f472b6", stroke: "#db2777", cheek: "#fda4af" };
}

const PURR_LINES = [
  "Purr~ စာရေးတာ အရမ်းတော်နေပါတယ် ✨",
  "Meow! 🐾 Keep shining on every page 💖",
  "Nyaa~ ခဏနားပြီး ရေသောက်ဦးနော် 🍵",
  "Purr purr~ You’re doing amazing, darling! 🌸",
  "Meow~ 🏳️‍⚧️🧡🩷 Your voice belongs here ✨",
];

const WEB_XMAS_PURR_LINES = [
  "Merry Christmas, Nyaa~ 🎄✨ စာရေးတာ အရမ်းတော်နေပါတယ် 🎁",
  "Purr~ ❄️ ကော်ဖီပူပူလေးသောက်ပြီး ဆက်ရေးမယ်နော် ☕🎄",
  "Nyaa~ 🎅 Your winter stories sparkle so brightly! ✨",
  "Ho ho meow~ 🎁 ပျော်ရွှင်ဖွယ် ခရစ္စမတ်ဖြစ်ပါစေ 🐾🎄",
  "Purr purr~ ❄️ Stay warm, cozy & creative this December! 💖",
];

/* =========================================================================
   1. DESK COMPANION LIVE CAT (Peeking bottom-right in Editor — Toggleable!)
   ========================================================================= */
interface DeskCompanionCatProps {
  visible: boolean;
  themeAccent?: ThemeAccent;
  words: number;
  dailyGoal: number;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onDismiss: () => void;
}

export const DeskCompanionCat = memo(function DeskCompanionCat({
  visible,
  themeAccent,
  words,
  dailyGoal,
  soundEnabled = true,
  onToggleSound,
  onDismiss,
}: DeskCompanionCatProps) {
  const [petCount, setPetCount] = useState(0);
  const [isHappy, setIsHappy] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);
  const [speech, setSpeech] = useState<string | null>(null);
  const [earPerk, setEarPerk] = useState(false);
  const [xmasPrefs] = useWebChristmasPrefs();
  const showSantaHat = isWebAppRuntime() && xmasPrefs.santaCat;
  const prevWordsRef = useRef(words);
  const celebratedGoalRef = useRef(dailyGoal > 0 && words >= dailyGoal);
  const idleTimerRef = useRef<number | null>(null);
  const happyTimerRef = useRef<number | null>(null);

  // React gently when the user types & celebrate when daily word goal is reached!
  useEffect(() => {
    if (!visible) return;
    if (words !== prevWordsRef.current) {
      prevWordsRef.current = words;
      setIsSleeping(false);
      setEarPerk(true);
      const t = window.setTimeout(() => setEarPerk(false), 550);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setIsSleeping(true), 28000);

      if (dailyGoal > 0 && words >= dailyGoal && !celebratedGoalRef.current) {
        celebratedGoalRef.current = true;
        setIsHappy(true);
        setSpeech("Nyaa~ 🎉 Daily Goal Reached! So proud of you! ✨");
        playNekoSound("celebrate");
        if (happyTimerRef.current !== null) window.clearTimeout(happyTimerRef.current);
        happyTimerRef.current = window.setTimeout(() => {
          setIsHappy(false);
          setSpeech(null);
        }, 4200);
      } else if (dailyGoal > 0 && words < dailyGoal) {
        celebratedGoalRef.current = false;
      }
      return () => window.clearTimeout(t);
    }
  }, [words, dailyGoal, visible]);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (happyTimerRef.current !== null) window.clearTimeout(happyTimerRef.current);
    };
  }, []);

  if (!visible) return null;

  const bow = getCatBowColors(themeAccent);
  const goalHit = dailyGoal > 0 && words >= dailyGoal;

  const handlePet = () => {
    const wasSleeping = isSleeping;
    setIsSleeping(false);
    setIsHappy(true);
    const next = petCount + 1;
    setPetCount(next);
    const activeLines = showSantaHat ? WEB_XMAS_PURR_LINES : PURR_LINES;
    setSpeech(activeLines[(next - 1) % activeLines.length]);
    playNekoSound(wasSleeping ? "wake" : "pet", { minGapMs: 140 });
    if (happyTimerRef.current !== null) window.clearTimeout(happyTimerRef.current);
    happyTimerRef.current = window.setTimeout(() => {
      setIsHappy(false);
      setSpeech(null);
    }, 3200);
  };

  return (
    <div
      className={`live-cat-dock ${isHappy ? "is-happy" : ""} ${isSleeping ? "is-sleeping" : ""} ${
        earPerk ? "is-perked" : ""
      }`}
      role="complementary"
      aria-label="Live Cute Cat Companion"
    >
      {speech && <div className="live-cat-bubble">{speech}</div>}
      {isHappy && (
        <div className="live-cat-hearts" aria-hidden="true">
          <span>💖</span>
          <span>✨</span>
          <span>🐾</span>
        </div>
      )}
      {isSleeping && !isHappy && (
        <div className="live-cat-zzz" aria-hidden="true">
          <span>z</span>
          <span>Z</span>
          <span>z</span>
        </div>
      )}

      {onToggleSound && (
        <button
          type="button"
          className={`live-cat-sound-btn ${soundEnabled ? "on" : "muted"}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSound();
          }}
          title={soundEnabled ? "Mute Neko Sounds 🔊" : "Enable Neko Sounds 🔇"}
          aria-label={soundEnabled ? "Mute Neko Sounds" : "Enable Neko Sounds"}
        >
          {soundEnabled ? <Volume2 size={10} /> : <VolumeX size={10} />}
        </button>
      )}

      <button
        type="button"
        className="live-cat-dismiss"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        title="Hide Live Cute Cats (Re-enable anytime in View or Settings)"
        aria-label="Hide Live Cute Cats"
      >
        <X size={10} />
      </button>

      <button
        type="button"
        className="live-cat-btn"
        onClick={handlePet}
        title="Click to pet NekoFolio Kitty 🐱 (Purr & encouragement!)"
      >
        <svg viewBox="0 0 96 86" width="76" height="68" className="live-cat-svg" aria-hidden="true">
          {/* Wagging tail */}
          <path
            className="cat-tail"
            d="M72 68 Q90 62 88 45 Q86 35 78 39"
            fill="none"
            stroke="#f9a8d4"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            className="cat-tail"
            d="M72 68 Q90 62 88 45 Q86 35 78 39"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Body (breathing) */}
          <g className="cat-body-breathe">
            <ellipse cx="46" cy="66" rx="26" ry="16" fill="#ffffff" stroke="#f472b6" strokeWidth="2.2" />
            {/* Cute paws */}
            <ellipse cx="33" cy="76" rx="7.5" ry="5" fill="#fff5f8" stroke="#f472b6" strokeWidth="1.8" />
            <ellipse cx="59" cy="76" rx="7.5" ry="5" fill="#fff5f8" stroke="#f472b6" strokeWidth="1.8" />
            {/* Left & Right Ears */}
            <g className="cat-ear-l">
              <path d="M24 38 L19 16 L38 28 Z" fill="#ffffff" stroke="#f472b6" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M25 34 L23 21 L34 29 Z" fill="#fbcfe8" />
            </g>
            <g className="cat-ear-r">
              <path d="M68 38 L73 16 L54 28 Z" fill="#ffffff" stroke="#f472b6" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M67 34 L69 21 L58 29 Z" fill="#fbcfe8" />
            </g>
            {/* Head */}
            <rect x="20" y="25" width="52" height="40" rx="20" fill="#ffffff" stroke="#f472b6" strokeWidth="2.2" />
            {/* Web-App-Only Cute Santa Hat */}
            {showSantaHat && (
              <g className="cat-santa-hat">
                <path d="M24 27 Q44 3 70 17 Q60 21 66 29 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1.6" strokeLinejoin="round" />
                <rect x="22" y="23" width="46" height="8" rx="4" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
                <circle cx="72" cy="18" r="5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
                <ellipse cx="32" cy="27" rx="3.6" ry="1.8" transform="rotate(-22 32 27)" fill="#15803d" />
                <ellipse cx="37.5" cy="27" rx="3.6" ry="1.8" transform="rotate(22 37.5 27)" fill="#15803d" />
                <circle cx="34.8" cy="27.8" r="1.7" fill="#dc2626" />
              </g>
            )}
            {/* Collar Ribbon Bow (adapts to Transgirl / Lesbian / Pastel / Christmas Theme!) */}
            <g transform="translate(46, 61)">
              <path d="M0 0 C-9 -6 -12 2 -9 5 C-6 7 0 2 0 0 Z" fill={showSantaHat ? "#dc2626" : bow.main} stroke={showSantaHat ? "#991b1b" : bow.stroke} strokeWidth="1.2" />
              <path d="M0 0 C9 -6 12 2 9 5 C6 7 0 2 0 0 Z" fill={showSantaHat ? "#dc2626" : bow.main} stroke={showSantaHat ? "#991b1b" : bow.stroke} strokeWidth="1.2" />
              <circle cx="0" cy="1" r="2.6" fill={showSantaHat ? "#fbbf24" : "#ffffff"} stroke={showSantaHat ? "#b45309" : bow.stroke} strokeWidth="1.2" />
            </g>
            {/* Eyes (Blinking / Happy Squint / Sleeping) */}
            {isHappy || goalHit ? (
              <>
                <path d="M31 44 Q35 39 39 44" fill="none" stroke="#3b1d2e" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M53 44 Q57 39 61 44" fill="none" stroke="#3b1d2e" strokeWidth="2.4" strokeLinecap="round" />
              </>
            ) : isSleeping ? (
              <>
                <path d="M31 45 Q35 48 39 45" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
                <path d="M53 45 Q57 48 61 45" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
              </>
            ) : (
              <g className="cat-eyes-blink">
                <circle cx="35" cy="44" r="3.4" fill="#3b1d2e" />
                <circle cx="36.2" cy="42.8" r="1.1" fill="#ffffff" />
                <circle cx="57" cy="44" r="3.4" fill="#3b1d2e" />
                <circle cx="58.2" cy="42.8" r="1.1" fill="#ffffff" />
              </g>
            )}
            {/* Rosy cheeks */}
            <ellipse cx="27" cy="49" rx="4.2" ry="2.4" fill={bow.cheek} opacity="0.65" />
            <ellipse cx="65" cy="49" rx="4.2" ry="2.4" fill={bow.cheek} opacity="0.65" />
            {/* Whiskers */}
            <path d="M16 46 L23 47 M15 51 L23 50 M76 46 L69 47 M77 51 L69 50" stroke="#f9a8d4" strokeWidth="1.4" strokeLinecap="round" />
            {/* Cute W mouth */}
            <path d="M42 50 Q44 53 46 50.5 Q48 53 50 50" fill="none" stroke="#3b1d2e" strokeWidth="1.8" strokeLinecap="round" />
            <polygon points="44.5,47.5 47.5,47.5 46,49.5" fill="#fb7185" />
          </g>
        </svg>
      </button>
    </div>
  );
});

/* =========================================================================
   2. WELCOME HERO WAVING CAT (Start Screen — Optional & Toggleable!)
   ========================================================================= */
export const WelcomeHeroCat = memo(function WelcomeHeroCat({
  visible,
  themeAccent,
  onHide,
}: {
  visible: boolean;
  themeAccent?: ThemeAccent;
  onHide?: () => void;
}) {
  const [purr, setPurr] = useState(false);
  const [xmasPrefs] = useWebChristmasPrefs();
  if (!visible) return null;
  const bow = getCatBowColors(themeAccent);
  const showSantaHat = isWebAppRuntime() && xmasPrefs.santaCat;

  return (
    <div
      className={`welcome-live-cat ${purr ? "purring" : ""}`}
      onClick={() => {
        setPurr(true);
        playNekoSound("greet", { minGapMs: 140 });
        window.setTimeout(() => setPurr(false), 1800);
      }}
      title={showSantaHat ? "Merry Christmas! Click to say hi to Santa Neko 🎅🐱" : "Meow~ Click to say hi! 🐱✨"}
    >
      <svg viewBox="0 0 84 80" width="60" height="58" className="live-cat-svg" aria-hidden="true">
        <path className="cat-tail" d="M62 63 Q78 58 76 44" fill="none" stroke="#f472b6" strokeWidth="5.5" strokeLinecap="round" />
        <g className="cat-body-breathe">
          <ellipse cx="40" cy="60" rx="22" ry="14" fill="#ffffff" stroke="#f472b6" strokeWidth="2" />
          {/* Waving paw */}
          <g className="cat-paw-wave">
            <ellipse cx="18" cy="51" rx="6.5" ry="5" fill="#fff5f8" stroke="#f472b6" strokeWidth="1.8" />
          </g>
          <path d="M22 33 L18 14 L34 25 Z" fill="#ffffff" stroke="#f472b6" strokeWidth="2" strokeLinejoin="round" />
          <path d="M58 33 L62 14 L46 25 Z" fill="#ffffff" stroke="#f472b6" strokeWidth="2" strokeLinejoin="round" />
          <path d="M23 30 L21 19 L31 26 Z" fill="#fbcfe8" />
          <path d="M57 30 L59 19 L49 26 Z" fill="#fbcfe8" />
          <rect x="19" y="23" width="42" height="33" rx="16" fill="#ffffff" stroke="#f472b6" strokeWidth="2" />
          {showSantaHat && (
            <g className="cat-santa-hat">
              <path d="M21 25 Q38 4 61 16 Q52 19 57 26 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" strokeLinejoin="round" />
              <rect x="19" y="22" width="40" height="7" rx="3.5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.1" />
              <circle cx="63" cy="17" r="4.4" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.1" />
              <circle cx="30" cy="25.5" r="1.6" fill="#dc2626" />
              <ellipse cx="27.2" cy="25" rx="2.8" ry="1.4" transform="rotate(-20 27.2 25)" fill="#15803d" />
              <ellipse cx="32.8" cy="25" rx="2.8" ry="1.4" transform="rotate(20 32.8 25)" fill="#15803d" />
            </g>
          )}
          {purr ? (
            <>
              <path d="M28 39 Q31.5 34.5 35 39" fill="none" stroke="#3b1d2e" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M45 39 Q48.5 34.5 52 39" fill="none" stroke="#3b1d2e" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : (
            <g className="cat-eyes-blink">
              <circle cx="31.5" cy="39" r="3" fill="#3b1d2e" />
              <circle cx="32.5" cy="38" r="1" fill="#ffffff" />
              <circle cx="48.5" cy="39" r="3" fill="#3b1d2e" />
              <circle cx="49.5" cy="38" r="1" fill="#ffffff" />
            </g>
          )}
          <ellipse cx="24" cy="43" rx="3.4" ry="2" fill={bow.cheek} opacity="0.7" />
          <ellipse cx="56" cy="43" rx="3.4" ry="2" fill={bow.cheek} opacity="0.7" />
          <path d="M37 44 Q38.5 46.5 40 44.5 Q41.5 46.5 43 44" fill="none" stroke="#3b1d2e" strokeWidth="1.6" strokeLinecap="round" />
          {!showSantaHat && (
            <g transform="translate(52, 22)">
              <path d="M0 0 C-6 -5 -8 1 -6 4 C-3 5 0 1 0 0 Z" fill={bow.main} stroke={bow.stroke} strokeWidth="1" />
              <path d="M0 0 C6 -5 8 1 6 4 C3 5 0 1 0 0 Z" fill={bow.main} stroke={bow.stroke} strokeWidth="1" />
            </g>
          )}
        </g>
      </svg>
      {purr && <span className="welcome-cat-purr">{showSantaHat ? "Merry Xmas! 🎄" : "Purr~ 💖"}</span>}
      {onHide && (
        <button
          type="button"
          className="welcome-cat-hide"
          onClick={(e) => {
            e.stopPropagation();
            onHide();
          }}
          title="Hide Live Cute Cats"
          aria-label="Hide Live Cute Cats"
        >
          <X size={9} />
        </button>
      )}
    </div>
  );
});
