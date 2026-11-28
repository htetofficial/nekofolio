import React, { Component, memo } from "react";
import { RefreshCw, X, Copy, CheckCircle2, Sparkles, Heart } from "lucide-react";
import { playNekoSound } from "../services/nekoSound";

/**
 * Adorable Starry Ink-Kitty Mascot SVG (used for Cute Loader)
 */
export function CuteKittyLoaderSvg({ size = 64 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="cute-mascot-svg"
      aria-hidden="true"
    >
      {/* Floating Pastel Sparkles */}
      <path className="cute-sparkle s1" d="M14 18 L16 13 L18 18 L23 20 L18 22 L16 27 L14 22 L9 20 Z" fill="#f472b6" />
      <path className="cute-sparkle s2" d="M64 14 L65.5 10 L67 14 L71 15.5 L67 17 L65.5 21 L64 17 L60 15.5 Z" fill="#a78bfa" />
      <circle className="cute-sparkle s3" cx="68" cy="34" r="3" fill="#fbcfe8" />
      {/* Cozy Cloud Cushion */}
      <ellipse cx="40" cy="67" rx="24" ry="7" fill="rgba(244,114,182,0.18)" />
      {/* Kitty Ears */}
      <path d="M23 35 L20 18 L34 27 Z" fill="#fff1f5" stroke="#f472b6" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M24.5 31 L23 22 L31 27.5 Z" fill="#fbcfe8" />
      <path d="M57 35 L60 18 L46 27 Z" fill="#fff1f5" stroke="#f472b6" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M55.5 31 L57 22 L49 27.5 Z" fill="#fbcfe8" />
      {/* Kitty Head / Body */}
      <rect x="20" y="25" width="40" height="36" rx="18" fill="#ffffff" stroke="#f472b6" strokeWidth="2.4" />
      {/* Little Ribbon Bow on Ear */}
      <path d="M49 21 C45 17 44 24 49 23 C54 24 53 17 49 21 Z" fill="#fb7185" />
      <circle cx="49" cy="22" r="2" fill="#be123c" />
      {/* Happy Cute Eyes */}
      <circle cx="32" cy="42" r="2.7" fill="#3b1d36" />
      <circle cx="31.2" cy="41" r="1" fill="#ffffff" />
      <circle cx="48" cy="42" r="2.7" fill="#3b1d36" />
      <circle cx="47.2" cy="41" r="1" fill="#ffffff" />
      {/* Rosy Cheeks */}
      <ellipse cx="26.5" cy="46.5" rx="3.8" ry="2.1" fill="#fda4af" opacity="0.65" />
      <ellipse cx="53.5" cy="46.5" rx="3.8" ry="2.1" fill="#fda4af" opacity="0.65" />
      {/* Cute 'w' Smile */}
      <path d="M36.5 46 Q38.3 49 40 46.5 Q41.7 49 43.5 46" stroke="#3b1d36" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      {/* Tiny Fountain Pen Nib in Paw */}
      <g className="cute-pen-wiggle">
        <path d="M53 49 L65 39 L68 42 L56 52 Z" fill="#a78bfa" stroke="#6d28d9" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="53,49 50,54 56,52" fill="#fde047" stroke="#ca8a04" strokeWidth="1" />
      </g>
    </svg>
  );
}

/**
 * Adorable Dizzy / Blushing Ink-Bunny SVG (used for Cute Error States & Error Boundary)
 */
export function CuteErrorBunnySvg({ size = 62 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="cute-error-svg"
      aria-hidden="true"
    >
      {/* Cute Bandage & Sweat Drop */}
      <path d="M62 24 C62 24 66 29 66 32 A4 4 0 0 1 58 32 C58 29 62 24 62 24 Z" fill="#93c5fd" stroke="#3b82f6" strokeWidth="1.4" />
      {/* Bunny Ears (one gently flopped!) */}
      <ellipse cx="30" cy="20" rx="6.5" ry="14" transform="rotate(-10 30 20)" fill="#fff5f7" stroke="#fb7185" strokeWidth="2.3" />
      <ellipse cx="30" cy="21" rx="3" ry="9" transform="rotate(-10 30 21)" fill="#fecdd3" />
      <ellipse cx="51" cy="23" rx="6.5" ry="13" transform="rotate(28 51 23)" fill="#fff5f7" stroke="#fb7185" strokeWidth="2.3" />
      <ellipse cx="51" cy="24" rx="3" ry="8" transform="rotate(28 51 24)" fill="#fecdd3" />
      {/* Bunny Round Head */}
      <rect x="20" y="28" width="40" height="35" rx="18" fill="#ffffff" stroke="#fb7185" strokeWidth="2.4" />
      {/* Tiny Pastel Band-Aid on Forehead */}
      <rect x="33" y="31" width="14" height="5.5" rx="2.5" transform="rotate(-8 40 34)" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.2" />
      {/* Cute > < Flustered Eyes */}
      <path d="M29 43 L34 45.5 L29 48" stroke="#4c0519" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M51 43 L46 45.5 L51 48" stroke="#4c0519" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      {/* Blushing Cheeks */}
      <ellipse cx="26.5" cy="50" rx="4" ry="2.2" fill="#fda4af" opacity="0.72" />
      <ellipse cx="53.5" cy="50" rx="4" ry="2.2" fill="#fda4af" opacity="0.72" />
      {/* Tiny Surprised 'o' Mouth */}
      <circle cx="40" cy="51" r="2.6" fill="#fda4af" stroke="#4c0519" strokeWidth="1.6" />
    </svg>
  );
}

interface CuteLoaderProps {
  message?: string;
  subMessage?: string;
  compact?: boolean;
}

export const CuteLoader = memo(function CuteLoader({
  message = "Preparing your cozy writing desk… ✨",
  subMessage = "Inkwell Studio · Loading fonts, dictionaries & paper engine",
  compact = false,
}: CuteLoaderProps) {
  return (
    <div className={`cute-loader-wrap ${compact ? "compact" : ""}`} role="status" aria-live="polite">
      <div className="cute-loader-card">
        <CuteKittyLoaderSvg size={compact ? 48 : 74} />
        <div className="cute-loader-copy">
          <strong>{message}</strong>
          {!compact && subMessage && <small>{subMessage}</small>}
          <div className="cute-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </div>
  );
});

export interface CuteToastPayload {
  id: string;
  kind: "error" | "success" | "info";
  title: string;
  detail?: string;
}

interface CuteToastBannerProps {
  toast: CuteToastPayload;
  onDismiss: () => void;
}

export const CuteToastBanner = memo(function CuteToastBanner({
  toast,
  onDismiss,
}: CuteToastBannerProps) {
  const isErr = toast.kind === "error";
  return (
    <div
      className={`cute-toast-card kind-${toast.kind}`}
      role={isErr ? "alert" : "status"}
      aria-live={isErr ? "assertive" : "polite"}
    >
      <div className="cute-toast-mascot">
        {isErr ? (
          <CuteErrorBunnySvg size={44} />
        ) : toast.kind === "success" ? (
          <div className="cute-toast-badge success">
            <CheckCircle2 size={20} />
          </div>
        ) : (
          <div className="cute-toast-badge info">
            <Sparkles size={19} />
          </div>
        )}
      </div>
      <div className="cute-toast-body">
        <strong>{toast.title}</strong>
        {toast.detail && <p>{toast.detail}</p>}
      </div>
      <div className="cute-toast-actions">
        {isErr && toast.detail && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => void navigator.clipboard?.writeText(`${toast.title}\n${toast.detail}`)}
            title="Copy error message"
          >
            <Copy size={13} />
          </button>
        )}
        <button type="button" className="icon-btn" onClick={onDismiss} aria-label="Dismiss">
          <X size={14} />
        </button>
      </div>
    </div>
  );
});

interface ErrorBoundaryState {
  hasError: boolean;
  errorText: string;
}

export class CuteErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorText: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorText: error?.message || "Unexpected workspace hiccup",
    };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="cute-boundary-screen">
        <div className="cute-boundary-card">
          <CuteErrorBunnySvg size={86} />
          <h2>Oopsie! A tiny ink spill happened 🎀</h2>
          <p className="cute-boundary-sub">
            စိတ်မပူပါနဲ့နော် — သင်ရေးထားသော စာများကို Auto-Recovery ထဲမှာ လုံခြုံစွာ သိမ်းထားပေးပြီးသားပါ။
          </p>
          <code className="cute-boundary-code">{this.state.errorText}</code>
          <div className="cute-boundary-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => this.setState({ hasError: false, errorText: "" })}
            >
              <RefreshCw size={14} /> Try Recovering Gently
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => window.location.reload()}
            >
              <Heart size={14} /> Reload Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export function emitCuteToast(
  kind: CuteToastPayload["kind"],
  title: string,
  detail?: string
) {
  window.dispatchEvent(
    new CustomEvent<CuteToastPayload>("inkwell:cute-toast", {
      detail: {
        id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        title,
        detail,
      },
    })
  );
}

/**
 * Adorable Quill-Owl SVG for Paraphraser / Dictionary / Reading cute states
 */
export function CuteOwlMascotSvg({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="cute-mascot-svg"
      aria-hidden="true"
    >
      <path className="cute-sparkle s1" d="M12 22 L14 17 L16 22 L21 24 L16 26 L14 31 L12 26 L7 24 Z" fill="#a78bfa" />
      <path className="cute-sparkle s2" d="M65 18 L66.5 14 L68 18 L72 19.5 L68 21 L66.5 25 L65 21 L61 19.5 Z" fill="#f472b6" />
      <ellipse cx="40" cy="68" rx="22" ry="6" fill="rgba(167,139,250,0.18)" />
      {/* Ear Tufts */}
      <path d="M23 30 L18 17 L32 23 Z" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M57 30 L62 17 L48 23 Z" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Round Owl Body */}
      <rect x="20" y="22" width="40" height="42" rx="20" fill="#ffffff" stroke="#8b5cf6" strokeWidth="2.3" />
      {/* Cozy Belly Patch */}
      <ellipse cx="40" cy="52" rx="13" ry="10" fill="#fdf2f8" />
      <path d="M34 51 Q37 54 40 51 Q43 54 46 51" stroke="#f472b6" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {/* Big Cute Round Glasses & Eyes */}
      <circle cx="32" cy="37" r="7" fill="#faf5ff" stroke="#8b5cf6" strokeWidth="2" />
      <circle cx="48" cy="37" r="7" fill="#faf5ff" stroke="#8b5cf6" strokeWidth="2" />
      <line x1="39" y1="37" x2="41" y2="37" stroke="#8b5cf6" strokeWidth="2" />
      <circle cx="32" cy="37" r="2.6" fill="#2e1065" />
      <circle cx="31" cy="36" r="1" fill="#ffffff" />
      <circle cx="48" cy="37" r="2.6" fill="#2e1065" />
      <circle cx="47" cy="36" r="1" fill="#ffffff" />
      {/* Cute Golden Beak & Rosy Cheeks */}
      <polygon points="37,42 43,42 40,46" fill="#fbbf24" stroke="#d97706" strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="25" cy="43" rx="3.4" ry="2" fill="#fda4af" opacity="0.65" />
      <ellipse cx="55" cy="43" rx="3.4" ry="2" fill="#fda4af" opacity="0.65" />
    </svg>
  );
}

/**
 * Adorable Blossom Ribbon Star SVG (for Zero Errors / Goal Reached Celebration!)
 */
export function CuteBlossomStarSvg({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="cute-mascot-svg"
      aria-hidden="true"
    >
      <circle className="cute-sparkle s1" cx="15" cy="20" r="3" fill="#f472b6" />
      <circle className="cute-sparkle s2" cx="66" cy="22" r="2.5" fill="#fbbf24" />
      <circle className="cute-sparkle s3" cx="63" cy="60" r="3" fill="#a78bfa" />
      {/* Five Blossom Petals */}
      <circle cx="40" cy="24" r="14" fill="#fce7f3" stroke="#f472b6" strokeWidth="2" />
      <circle cx="55" cy="35" r="14" fill="#fce7f3" stroke="#f472b6" strokeWidth="2" />
      <circle cx="49" cy="53" r="14" fill="#fce7f3" stroke="#f472b6" strokeWidth="2" />
      <circle cx="31" cy="53" r="14" fill="#fce7f3" stroke="#f472b6" strokeWidth="2" />
      <circle cx="25" cy="35" r="14" fill="#fce7f3" stroke="#f472b6" strokeWidth="2" />
      {/* Smiling Center */}
      <circle cx="40" cy="41" r="15" fill="#fffbeb" stroke="#f59e0b" strokeWidth="2" />
      <circle cx="35" cy="39" r="2.1" fill="#451a03" />
      <circle cx="45" cy="39" r="2.1" fill="#451a03" />
      <ellipse cx="31.5" cy="43" rx="2.8" ry="1.6" fill="#fda4af" opacity="0.7" />
      <ellipse cx="48.5" cy="43" rx="2.8" ry="1.6" fill="#fda4af" opacity="0.7" />
      <path d="M36.5 43.5 Q40 47.5 43.5 43.5" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

interface CuteEmptyStateProps {
  mascot?: "kitty" | "owl" | "blossom" | "bunny";
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const CuteEmptyState = memo(function CuteEmptyState({
  mascot = "kitty",
  title,
  subtitle,
  actionLabel,
  onAction,
}: CuteEmptyStateProps) {
  return (
    <div className="cute-empty-card">
      <div className="cute-empty-mascot">
        {mascot === "owl" ? (
          <CuteOwlMascotSvg size={58} />
        ) : mascot === "blossom" ? (
          <CuteBlossomStarSvg size={58} />
        ) : mascot === "bunny" ? (
          <CuteErrorBunnySvg size={58} />
        ) : (
          <CuteKittyLoaderSvg size={58} />
        )}
      </div>
      <strong className="cute-empty-title">{title}</strong>
      <p className="cute-empty-sub">{subtitle}</p>
      {actionLabel && onAction && (
        <button type="button" className="cute-empty-btn" onClick={onAction}>
          <Sparkles size={12} /> {actionLabel}
        </button>
      )}
    </div>
  );
});

interface CuteWritingBuddyProps {
  words: number;
  dailyGoal: number;
  issueCount: number;
  cuteMode?: boolean;
  onCheerClick?: () => void;
}

export const CuteWritingBuddy = memo(function CuteWritingBuddy({
  words,
  dailyGoal,
  issueCount,
  cuteMode = false,
  onCheerClick,
}: CuteWritingBuddyProps) {
  const pct = dailyGoal > 0 ? Math.min(100, Math.round((words / dailyGoal) * 100)) : 0;
  const mood =
    pct >= 100
      ? { face: "🌸", text: "Goal reached! So proud of you! ✨" }
      : words >= 500
      ? { face: "🎀", text: "Amazing flow! Keep glowing~" }
      : words >= 100
      ? { face: "🐾", text: `${pct}% of daily goal · Doing great!` }
      : issueCount === 0 && words > 15
      ? { face: "✨", text: "Sparkling clean prose!" }
      : { face: "🐱", text: "Cozy writing desk ready~" };

  return (
    <button
      type="button"
      className={`cute-buddy-pill ${pct >= 100 ? "goal-hit" : ""} ${cuteMode ? "cute-on" : ""}`}
      onClick={() => {
        playNekoSound(pct >= 100 ? "celebrate" : "pet", { minGapMs: 160 });
        onCheerClick?.();
      }}
      title="Inkwell Writing Buddy — Click for a gentle boost & cute mode toggle!"
    >
      <span className="cute-buddy-face" aria-hidden="true">
        {mood.face}
      </span>
      <span className="cute-buddy-msg">{mood.text}</span>
    </button>
  );
});
