import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import {
  UI_LANGUAGE_OPTIONS,
  getLanguageMeta,
  type UiLang,
} from "../services/localization";

interface LanguagePickerPopoverProps {
  value: UiLang;
  onChange: (lang: UiLang) => void;
  compact?: boolean;
}

export function LanguagePickerPopover({
  value,
  onChange,
  compact = false,
}: LanguagePickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const meta = getLanguageMeta(value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="nf-lang-picker-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`nf-lang-picker-trigger ${compact ? "compact" : ""} ${open ? "open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Interface language: ${meta.englishName}`}
        title={`Language: ${meta.englishName} (11 International Languages)`}
      >
        <Globe size={13} aria-hidden="true" />
        <span>{meta.short}</span>
        <ChevronDown size={11} aria-hidden="true" />
      </button>

      {open && (
        <div className="nf-lang-picker-pop" aria-label="Select Interface Language">
          <div className="nf-lang-picker-head">
            <strong>Interface Language</strong>
            <span>11 Languages · RTL Ready</span>
          </div>
          <div className="nf-lang-picker-list">
            {UI_LANGUAGE_OPTIONS.map((opt) => {
              const active = opt.code === value;
              return (
                <button
                  key={opt.code}
                  type="button"
                  className={`nf-lang-picker-item ${active ? "active" : ""}`}
                  onClick={() => {
                    onChange(opt.code);
                    setOpen(false);
                  }}
                >
                  <span className="nf-lang-flag" aria-hidden="true">
                    {opt.flag}
                  </span>
                  <span className="nf-lang-names">
                    <strong>{opt.nativeName}</strong>
                    <small>{opt.englishName}</small>
                  </span>
                  {opt.dir === "rtl" && <span className="nf-lang-rtl-tag">RTL</span>}
                  {active && <Check size={13} className="nf-lang-check" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
