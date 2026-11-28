import { memo } from "react";
import { X, Pin } from "lucide-react";

/**
 * Crisp inline vector SVG: Red background with centered 5-pointed White Star flag.
 */
export const RedWhiteStarFlagSvg = memo(function RedWhiteStarFlagSvg({
  width = 32,
  height = 21,
  className = "",
}: {
  width?: number;
  height?: number;
  className?: string;
}) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 36 24"
      className={`secret-star-flag-svg ${className}`}
      role="img"
      aria-label="Red flag with centered white five-pointed star"
    >
      <defs>
        <linearGradient id="inkwellRedFlagGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e11d2a" />
          <stop offset="55%" stopColor="#c8102e" />
          <stop offset="100%" stopColor="#a60d23" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="35" height="23" rx="2.5" fill="url(#inkwellRedFlagGrad)" stroke="rgba(255,255,255,0.28)" strokeWidth="0.7" />
      <polygon
        points="18,4.1 20.15,10.15 26.6,10.22 21.42,14.04 23.35,20.18 18,16.46 12.65,20.18 14.58,14.04 9.4,10.22 15.85,10.15"
        fill="#ffffff"
      />
    </svg>
  );
});

export const SECRET_FLAG_PIN_KEY = "inkwell_secret_star_flag_pin_v1";

export function SecretStarFlagSurprise({
  pinned,
  onTogglePin,
  onClose,
}: {
  pinned: boolean;
  onTogglePin: () => void;
  onClose: () => void;
}) {
  return (
    <div className="secret-flag-toast" role="dialog" aria-label="Secret Surprise Unlocked">
      <div className="secret-flag-emblem">
        <RedWhiteStarFlagSvg width={54} height={36} />
      </div>
      <div className="secret-flag-copy">
        <div className="secret-flag-title">★ လျှို့ဝှက် စပရိုက်ကို ရှာတွေ့သွားပါပြီ!</div>
        <div className="secret-flag-sub">
          Hidden Star Emblem unlocked — courage, hope &amp; solidarity in every word you write.
        </div>
      </div>
      <div className="secret-flag-actions">
        <button
          type="button"
          className={`secret-flag-btn ${pinned ? "active" : ""}`}
          onClick={onTogglePin}
          title="Pin or unpin tiny flag emblem on the status bar"
        >
          <Pin size={12} /> {pinned ? "Pinned" : "Pin"}
        </button>
        <button
          type="button"
          className="secret-flag-close"
          onClick={onClose}
          title="Dismiss"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
