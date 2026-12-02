import { useEffect, useRef, useState } from "react";
import { isWebAppRuntime } from "../services/runtime";
import type { TemplateDef } from "../data/templates";
import type { UiLang } from "../services/localization";
import type { ThemeAccent } from "../types/studio";

export interface WebChristmasPrefs {
  snow: boolean;
  lights: boolean;
  santaCat: boolean;
  bannerDismissed: boolean;
}

const STORAGE_KEY = "nekofolio.web.christmas.v1";
const CHANGE_EVENT = "inkwell:web-christmas-changed";

const DEFAULT_PREFS: WebChristmasPrefs = {
  snow: true,
  lights: true,
  santaCat: true,
  bannerDismissed: false,
};

export function readWebChristmasPrefs(): WebChristmasPrefs {
  if (!isWebAppRuntime()) {
    return { snow: false, lights: false, santaCat: false, bannerDismissed: true };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<WebChristmasPrefs>;
    return {
      snow: parsed.snow !== false,
      lights: parsed.lights !== false,
      santaCat: parsed.santaCat !== false,
      bannerDismissed: Boolean(parsed.bannerDismissed),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function writeWebChristmasPrefs(patch: Partial<WebChristmasPrefs>): WebChristmasPrefs {
  const next = { ...readWebChristmasPrefs(), ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore private browsing quota errors
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
  return next;
}

export function useWebChristmasPrefs(): [WebChristmasPrefs, (patch: Partial<WebChristmasPrefs>) => void] {
  const [prefs, setPrefs] = useState<WebChristmasPrefs>(() => readWebChristmasPrefs());

  useEffect(() => {
    if (!isWebAppRuntime()) return;
    const onChanged = () => setPrefs(readWebChristmasPrefs());
    window.addEventListener(CHANGE_EVENT, onChanged);
    window.addEventListener("storage", onChanged);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChanged);
      window.removeEventListener("storage", onChanged);
    };
  }, []);

  const update = (patch: Partial<WebChristmasPrefs>) => {
    setPrefs(writeWebChristmasPrefs(patch));
  };

  return [prefs, update];
}

function getChristmasCountdown(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  if (month === 11 && day === 25) {
    return { mode: "today" as const, days: 0, hours: 0, year };
  }
  if (month === 11 && day > 25) {
    return { mode: "newyear" as const, days: 31 - day + 1, hours: 23 - now.getHours(), year: year + 1 };
  }
  const target = new Date(year, 11, 25, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  return {
    mode: "countdown" as const,
    days: Math.floor(totalHours / 24),
    hours: totalHours % 24,
    year,
  };
}

export const CHRISTMAS_LETTER_TEMPLATE: TemplateDef = {
  id: "web-christmas-letter-2026",
  name: "Christmas Letter & Winter Journal",
  nameMy: "ခရစ္စမတ် ဆုတောင်းစာနှင့် ဆောင်းရာသီ မှတ်တမ်း",
  subtitle: "Warm bilingual holiday greeting card, gratitude list & winter story starter",
  subtitleMy: "ခရစ္စမတ် နှုတ်ခွန်းဆက်စာ၊ ကျေးဇူးတင်မှတ်တမ်းနှင့် ဆောင်းရာသီ ပုံပြင်အစပျိုး",
  category: "Personal",
  badge: "🎄 Holiday",
  accent: "#c81e3a",
  fileFormat: "docx",
  markdown: `# 🎄 Merry Christmas & Warm Winter Wishes

> *"May your December nights be warm with kindness, cocoa, and stories that stay in the heart."*  
> *ပျော်ရွှင်ချမ်းမြေ့ဖွယ် ခရစ္စမတ်နှင့် နှစ်သစ်ဖြစ်ပါစေ ✨*

---

## 💌 Holiday Greeting Letter · ခရစ္စမတ် နှုတ်ခွန်းဆက်စာ

Dear Friend,

Wishing you peace, gentle joy, and quiet creative moments this Christmas season. Thank you for walking through this year with warmth and courage.

ချစ်ခင်ရပါသော မိတ်ဆွေ — ယခုနှစ် ခရစ္စမတ်အခါသမယမှာ စိတ်အေးချမ်းသာမှု၊ ပျော်ရွှင်မှုနှင့် ကျန်းမာခြင်းများ အပြည့်အဝ ရရှိပါစေလို့ ဆုမွန်ကောင်းတောင်းအပ်ပါတယ်။

---

## 🎁 Gratitude & Gift Checklist · ကျေးဇူးတင်မှတ်တမ်း

- [ ] Write a handwritten note to someone I appreciate
- [ ] Save a cozy memory from this year
- [ ] Plan one joyful project for the New Year

---

## ❄️ Winter Story Spark · ဆောင်းရာသီ စာရေးစိတ်ကူး

On December 25th, a gentle winter breeze drifted past the window while a small white cat curled beside the warm desk lamp, watching the first sentence appear on a fresh page…
`,
};

const HOLIDAY_PROMPTS = [
  {
    en: "🎄 Merry Christmas! May this winter bring warm peace, gentle inspiration, and joyful stories to every page you write. ✨",
    my: "🎄 ပျော်ရွှင်ဖွယ် ခရစ္စမတ်ဖြစ်ပါစေ! ဒီဆောင်းရာသီမှာ အေးချမ်းပျော်ရွှင်မှုနဲ့ လှပတဲ့ စိတ်ကူးစာမူများ ပွင့်လန်းနိုင်ပါစေ ✨",
  },
  {
    en: "❄️ Winter Prompt: Outside the café window, tiny lights shimmered along the pine branches as the letter finally arrived — thirty years late, yet right on time.",
    my: "❄️ ဆောင်းရာသီ စာရေးစိတ်ကူး: ကော်ဖီဆိုင် ပြတင်းပေါက်အပြင်ဘက်မှာ ခရစ္စမတ်မီးလုံးလေးတွေ တလက်လက်တောက်ပနေတုန်း မမျှော်လင့်ထားတဲ့ စာတစ်စောင် ရောက်လာခဲ့တယ်...",
  },
  {
    en: "🎁 Holiday Blessing: Wishing you rest for your mind, warmth for your heart, and zero writer's block all through the New Year! 🐱🌟",
    my: "🎁 နှစ်သစ်ဆုတောင်း: စိတ်နှလုံး အေးချမ်းပြီး နှစ်သစ်တစ်လျှောက်လုံး စာရေးစိတ်ကူးများ အဆက်မပြတ် စီးဆင်းနိုင်ပါစေ 🐱🌟",
  },
];

const STUDIO_SNOWFLAKES = [
  { id: 1, left: "4%", size: "11px", dur: "13s", delay: "-1.5s", drift: "16px", glyph: "❄" },
  { id: 2, left: "12%", size: "8px", dur: "16s", delay: "-7.2s", drift: "-12px", glyph: "✦" },
  { id: 3, left: "21%", size: "12px", dur: "14.5s", delay: "-3.4s", drift: "18px", glyph: "❅" },
  { id: 4, left: "32%", size: "9px", dur: "12.2s", delay: "-9.1s", drift: "-14px", glyph: "❄" },
  { id: 5, left: "44%", size: "11px", dur: "15.5s", delay: "-4.8s", drift: "15px", glyph: "✦" },
  { id: 6, left: "56%", size: "13px", dur: "13.8s", delay: "-2.1s", drift: "-16px", glyph: "❄" },
  { id: 7, left: "68%", size: "9px", dur: "11.8s", delay: "-6.7s", drift: "12px", glyph: "•" },
  { id: 8, left: "77%", size: "12px", dur: "15.0s", delay: "-10.2s", drift: "-18px", glyph: "❅" },
  { id: 9, left: "86%", size: "10px", dur: "13.2s", delay: "-3.9s", drift: "14px", glyph: "❄" },
  { id: 10, left: "94%", size: "8px", dur: "14.0s", delay: "-8.4s", drift: "-12px", glyph: "✦" },
  { id: 11, left: "27%", size: "10px", dur: "17.0s", delay: "-11.5s", drift: "12px", glyph: "❄" },
  { id: 12, left: "62%", size: "10px", dur: "16.2s", delay: "-5.3s", drift: "-14px", glyph: "❅" },
];

/* ============================================================================
   1. AMBIENT WEB-APP-ONLY SNOWFALL + FAIRY LIGHTS OVERLAY
   (Never renders in macOS, Windows, Android Tablet, or iPad native apps!)
   ============================================================================ */
export function WebAppChristmasOverlay({ cleanUi = false }: { cleanUi?: boolean }) {
  const [prefs] = useWebChristmasPrefs();

  if (!isWebAppRuntime()) return null;

  return (
    <>
      {prefs.lights && !cleanUi && (
        <div className="nf-web-xmas-garland" aria-hidden="true">
          <svg viewBox="0 0 1200 22" preserveAspectRatio="none" className="nf-web-xmas-garland-svg">
            <path
              d="M0 2 Q60 15 120 4 T240 4 T360 4 T480 4 T600 4 T720 4 T840 4 T960 4 T1080 4 T1200 2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              opacity="0.28"
            />
            {[
              { cx: 55, cy: 10, c: "#ef4444", d: "0s" },
              { cx: 145, cy: 9, c: "#f59e0b", d: "0.8s" },
              { cx: 235, cy: 10, c: "#10b981", d: "1.6s" },
              { cx: 330, cy: 9, c: "#38bdf8", d: "2.2s" },
              { cx: 425, cy: 10, c: "#ec4899", d: "0.4s" },
              { cx: 520, cy: 9, c: "#f59e0b", d: "1.2s" },
              { cx: 615, cy: 10, c: "#ef4444", d: "1.9s" },
              { cx: 710, cy: 9, c: "#10b981", d: "2.6s" },
              { cx: 805, cy: 10, c: "#38bdf8", d: "0.6s" },
              { cx: 900, cy: 9, c: "#f59e0b", d: "1.4s" },
              { cx: 995, cy: 10, c: "#ef4444", d: "2.1s" },
              { cx: 1090, cy: 9, c: "#10b981", d: "0.9s" },
              { cx: 1165, cy: 8, c: "#ec4899", d: "1.7s" },
            ].map((b, idx) => (
              <g key={idx} className="nf-web-xmas-bulb" style={{ animationDelay: b.d }}>
                <circle cx={b.cx} cy={b.cy + 3} r="4.5" fill={b.c} opacity="0.22" />
                <ellipse cx={b.cx} cy={b.cy + 3} rx="2.5" ry="3.6" fill={b.c} />
              </g>
            ))}
          </svg>
        </div>
      )}

      {prefs.snow && (
        <div className="nf-web-xmas-snow" aria-hidden="true">
          {STUDIO_SNOWFLAKES.map((flake) => (
            <span
              key={flake.id}
              className="nf-web-xmas-flake"
              style={
                {
                  "--x-left": flake.left,
                  "--x-size": flake.size,
                  "--x-dur": flake.dur,
                  "--x-delay": flake.delay,
                  "--x-drift": flake.drift,
                } as React.CSSProperties
              }
            >
              {flake.glyph}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/* ============================================================================
   2. WEB-APP-ONLY TOPBAR CHRISTMAS CONTROL POPOVER
   ============================================================================ */
interface WebAppChristmasControlProps {
  uiLanguage: UiLang;
  themeAccent: ThemeAccent;
  onApplyChristmasTheme: () => void;
  onInsertHolidayText?: (text: string) => void;
}

export function WebAppChristmasControl({
  uiLanguage,
  themeAccent,
  onApplyChristmasTheme,
  onInsertHolidayText,
}: WebAppChristmasControlProps) {
  const [prefs, updatePrefs] = useWebChristmasPrefs();
  const [open, setOpen] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!isWebAppRuntime()) return null;

  const isMy = uiLanguage === "my";
  const cd = getChristmasCountdown();
  const isXmasTheme = themeAccent === "christmas-hearth";

  const handleInsertSpark = () => {
    const p = HOLIDAY_PROMPTS[promptIdx % HOLIDAY_PROMPTS.length];
    setPromptIdx((i) => i + 1);
    onInsertHolidayText?.(isMy ? p.my : `${p.en}\n${p.my}`);
    setOpen(false);
  };

  return (
    <div className="nf-web-xmas-ctrl" ref={wrapRef}>
      <button
        type="button"
        className={`top-btn nf-web-xmas-btn ${prefs.snow || prefs.lights || isXmasTheme ? "active" : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        title={isMy ? "ခရစ္စမတ် အလှဆင်မှုများ (Web App)" : "Christmas Holiday Controls (Web App)"}
      >
        <span aria-hidden="true">🎄</span>
        <span className="top-lbl-lg">{isMy ? "ခရစ္စမတ်" : "Xmas"}</span>
      </button>

      {open && (
        <div
          className="nf-web-xmas-popover"
          role="dialog"
          aria-label={isMy ? "ခရစ္စမတ် ထိန်းချုပ်မှု" : "Christmas Holiday Studio Controls"}
        >
          <div className="nf-web-xmas-pop-head">
            <div>
              <strong>🎄 {isMy ? "ခရစ္စမတ် Web Studio" : "Christmas Web Studio"}</strong>
              <small>
                {cd.mode === "today"
                  ? "🎅 Merry Christmas Day!"
                  : cd.mode === "newyear"
                  ? `✨ New Year ${cd.year} · ${cd.days}d ${cd.hours}h`
                  : isMy
                  ? `❄️ ခရစ္စမတ်ရောက်ရန် ${cd.days} ရက် ${cd.hours} နာရီ`
                  : `❄️ Dec 25 in ${cd.days}d ${cd.hours}h`}
              </small>
            </div>
            <button
              type="button"
              className="nf-web-xmas-pop-close"
              onClick={() => setOpen(false)}
              aria-label="Close Christmas controls"
            >
              ✕
            </button>
          </div>

          <div className="nf-web-xmas-toggles">
            <button
              type="button"
              className={`nf-web-xmas-toggle ${prefs.snow ? "on" : ""}`}
              aria-pressed={prefs.snow}
              onClick={() => updatePrefs({ snow: !prefs.snow })}
            >
              <span>❄️ {isMy ? "နှင်းကျ Effect" : "Gentle Snowfall"}</span>
              <strong>{prefs.snow ? "ON" : "OFF"}</strong>
            </button>
            <button
              type="button"
              className={`nf-web-xmas-toggle ${prefs.lights ? "on" : ""}`}
              aria-pressed={prefs.lights}
              onClick={() => updatePrefs({ lights: !prefs.lights })}
            >
              <span>💡 {isMy ? "ခရစ္စမတ် မီးလုံးတန်း" : "Fairy Lights"}</span>
              <strong>{prefs.lights ? "ON" : "OFF"}</strong>
            </button>
            <button
              type="button"
              className={`nf-web-xmas-toggle ${prefs.santaCat ? "on" : ""}`}
              aria-pressed={prefs.santaCat}
              onClick={() => updatePrefs({ santaCat: !prefs.santaCat })}
            >
              <span>🎅 {isMy ? "Santa Neko ဦးထုပ်" : "Santa Neko Hat"}</span>
              <strong>{prefs.santaCat ? "ON" : "OFF"}</strong>
            </button>
          </div>

          <div className="nf-web-xmas-pop-actions">
            <button
              type="button"
              className="nf-web-xmas-act primary"
              onClick={() => {
                onApplyChristmasTheme();
                setOpen(false);
              }}
            >
              🎨 {isXmasTheme
                ? isMy
                  ? "Cozy Christmas Theme သုံးနေသည် ✓"
                  : "Cozy Christmas Active ✓"
                : isMy
                ? "Cozy Christmas Theme ပြောင်းမည်"
                : "Apply Cozy Christmas Theme"}
            </button>
            {onInsertHolidayText && (
              <button type="button" className="nf-web-xmas-act" onClick={handleInsertSpark}>
                🎁 {isMy ? "ခရစ္စမတ် ဆုတောင်း/စိတ်ကူး ထည့်မည်" : "Insert Holiday Wish / Prompt"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. WEB-APP-ONLY START SCREEN CHRISTMAS GREETING STRIP
   ============================================================================ */
interface WebAppChristmasStartBannerProps {
  uiLanguage: UiLang;
  themeAccent?: ThemeAccent;
  onApplyChristmasTheme?: () => void;
  onCreateChristmasLetter?: (tpl: TemplateDef) => void;
}

export function WebAppChristmasStartBanner({
  uiLanguage,
  themeAccent,
  onApplyChristmasTheme,
  onCreateChristmasLetter,
}: WebAppChristmasStartBannerProps) {
  const [prefs, updatePrefs] = useWebChristmasPrefs();
  const [cd, setCd] = useState(() => getChristmasCountdown());

  useEffect(() => {
    if (!isWebAppRuntime()) return;
    const id = window.setInterval(() => setCd(getChristmasCountdown()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  if (!isWebAppRuntime() || prefs.bannerDismissed) return null;

  const isMy = uiLanguage === "my";
  const isXmasTheme = themeAccent === "christmas-hearth";

  return (
    <aside className="nf-web-xmas-start-banner" aria-label="Christmas Holiday Greeting">
      <div className="nf-web-xmas-start-left">
        <span className="nf-web-xmas-start-badge">
          🎄{" "}
          {cd.mode === "today"
            ? "MERRY CHRISTMAS!"
            : cd.mode === "newyear"
            ? `NEW YEAR ${cd.year}`
            : `DEC 25 · ${cd.days}d ${cd.hours}h`}
        </span>
        <div>
          <strong>
            {isMy
              ? "ပျော်ရွှင်ဖွယ် ခရစ္စမတ်ဖြစ်ပါစေ 🎅✨ — Web Studio Holiday Edition"
              : "Merry Christmas 🎅✨ — Cozy Web Studio Holiday Edition"}
          </strong>
          <p>
            {isMy
              ? "ခရစ္စမတ် Theme ပြောင်းသုံးနိုင်ပြီး ခရစ္စမတ် နှုတ်ခွန်းဆက်စာ Template အသစ်ကို ၁ ချက်နှိပ် ဖန်တီးနိုင်ပါသည်။"
              : "Try the Cozy Christmas theme, toggle winter snowfall anytime, or start a bilingual Christmas Letter in one click."}
          </p>
        </div>
      </div>

      <div className="nf-web-xmas-start-actions">
        {onCreateChristmasLetter && (
          <button
            type="button"
            className="nf-web-xmas-start-btn primary"
            onClick={() => onCreateChristmasLetter(CHRISTMAS_LETTER_TEMPLATE)}
          >
            🎁 {isMy ? "ခရစ္စမတ်စာ ဖန်တီးမည်" : "New Christmas Letter"}
          </button>
        )}
        {onApplyChristmasTheme && (
          <button
            type="button"
            className={`nf-web-xmas-start-btn ${isXmasTheme ? "active" : ""}`}
            onClick={onApplyChristmasTheme}
          >
            🎨 {isMy ? "Christmas Theme" : isXmasTheme ? "Christmas ✓" : "Christmas Theme"}
          </button>
        )}
        <button
          type="button"
          className="nf-web-xmas-start-btn"
          aria-pressed={prefs.snow}
          onClick={() => updatePrefs({ snow: !prefs.snow })}
        >
          ❄️ {prefs.snow ? (isMy ? "နှင်းပိတ်" : "Snow On") : isMy ? "နှင်းဖွင့်" : "Snow Off"}
        </button>
        <button
          type="button"
          className="nf-web-xmas-start-close"
          onClick={() => updatePrefs({ bannerDismissed: true })}
          title="Dismiss Christmas banner"
          aria-label="Dismiss Christmas banner"
        >
          ✕
        </button>
      </div>
    </aside>
  );
}
