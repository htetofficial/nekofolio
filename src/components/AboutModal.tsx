import { useRef, useState } from "react";
import { X, Mail, MapPin, Heart, Sparkles, Copy, Check, Code2, BookOpen } from "lucide-react";
import { RedWhiteStarFlagSvg } from "./SecretStarFlag";
import { LesbianSunsetFlagSvg, TransgirlFlagSvg } from "./CuteLiveCats";

interface AboutModalProps {
  onClose: () => void;
  onApplyPrideTheme?: (mode: "pride" | "trans-pastel" | "transgirl-blossom" | "lesbian-sunset") => void;
  onOpenShowcase?: () => void;
}

export function AboutModal({ onClose, onApplyPrideTheme, onOpenShowcase }: AboutModalProps) {
  const [copied, setCopied] = useState(false);
  const [secretUnlocked, setSecretUnlocked] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleSecretTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 1800);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      setSecretUnlocked((v) => !v);
      window.dispatchEvent(new CustomEvent("inkwell:secret-star-flag"));
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText("htethtet2025ideahub@gmail.com");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card about-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pride-ribbon-bar" aria-hidden="true" />

        <div className="modal-header" style={{ paddingTop: 14 }}>
          <div className="ai-title">
            <Sparkles size={16} />
            <span>About Inkwell Studio</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="about-hero">
          <div
            className="about-app-mark"
            onClick={handleSecretTap}
            title="Inkwell Studio"
            style={{ cursor: "pointer" }}
          >
            <span>I</span>
          </div>
          <div>
            <h2>Inkwell Studio</h2>
            <p className="about-version">
              Version 0.1.0 · Bilingual Word Processor &amp; Book Publishing Studio (macOS Apple Silicon)
            </p>
            <div className="about-pill-row">
              <span className="about-pill">Offline-First</span>
              <span className="about-pill">Myanmar Unicode + English</span>
              <span className="about-pill pride-pill">🏳️‍🌈 Inclusive by Design</span>
              <span className="about-pill trans-pill">
                <TransgirlFlagSvg width={16} height={11} /> Transgirl Pride
              </span>
              <span className="about-pill lesbian-pill">
                <LesbianSunsetFlagSvg width={16} height={11} /> Lesbian Pride
              </span>
            </div>
          </div>
        </div>

        {secretUnlocked && (
          <div className="about-secret-banner">
            <RedWhiteStarFlagSvg width={44} height={29} />
            <div>
              <strong>★ Secret Red-Star Emblem Discovered!</strong>
              <small>Courage, freedom, and every voice that refuses to be silenced.</small>
            </div>
          </div>
        )}

        <div className="about-dev-card">
          <div className="about-dev-head">
            <div>
              <div className="about-dev-name">
                <strong>Developed by Htet</strong>
                <span className="pronoun-badge">She / Her</span>
              </div>
              <div className="about-dev-sub" onClick={handleSecretTap} style={{ cursor: "default" }}>
                <MapPin size={13} /> Crafted with care in <strong>Myanmar</strong>
              </div>
            </div>
            <Heart size={18} className="about-heart" />
          </div>

          <div className="about-contact-row">
            <a
              href="mailto:htethtet2025ideahub@gmail.com"
              className="about-email-link"
            >
              <Mail size={13} /> htethtet2025ideahub@gmail.com
            </a>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => void copyEmail()}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? "Copied!" : "Copy Email"}
            </button>
          </div>

          <p className="about-inclusive-note">
            Built to empower writers, students, researchers, and LGBTQIA+ storytellers across
            Myanmar and the world — every voice, pronoun, and story belongs on the page.
          </p>

          {onApplyPrideTheme && (
            <div className="about-theme-quick" style={{ flexWrap: "wrap" }}>
              <span>Celebrate in the UI:</span>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onApplyPrideTheme("transgirl-blossom")}
              >
                <TransgirlFlagSvg width={16} height={11} /> Transgirl Blossom 🎀
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onApplyPrideTheme("lesbian-sunset")}
              >
                <LesbianSunsetFlagSvg width={16} height={11} /> Lesbian Sunset 🧡🩷
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onApplyPrideTheme("pride")}
              >
                🏳️‍🌈 Pride Spectrum
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onApplyPrideTheme("trans-pastel")}
              >
                🏳️‍⚧️ Pastel Horizon
              </button>
            </div>
          )}
        </div>

        <div className="about-stack-grid">
          <div className="about-stack-item">
            <BookOpen size={14} />
            <div>
              <strong>5 Offline SQLite FTS5 Dictionaries</strong>
              <small>Ornagai (En↔My), Open English WordNet, Volubilis, CC-CEDICT, EDICT2</small>
            </div>
          </div>
          <div className="about-stack-item">
            <Code2 size={14} />
            <div>
              <strong>Core Publishing &amp; AI Stack</strong>
              <small>Tauri v2 · Rust · React · TipTap · WordCraft OOXML · SmolLM2-360M · KaTeX</small>
            </div>
          </div>
        </div>

        <div className="modal-footer-actions" style={{ marginTop: 14, display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
          {onOpenShowcase && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                onClose();
                onOpenShowcase();
              }}
            >
              <Sparkles size={13} /> 🌸 Full App Guide &amp; Comparisons
            </button>
          )}
          <button type="button" className="primary-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
