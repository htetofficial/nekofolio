import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Command, Search, X } from "lucide-react";
import { getUiStrings, type UiLang } from "../services/localization";

export interface CommandPaletteAction {
  id: string;
  title: string;
  subtitle?: string;
  category: "Apps" | "Word & Files" | "Handoff" | "View & Theme" | "Language" | "Documents";
  keywords?: string;
  shortcut?: string;
  emoji?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  uiLanguage: UiLang;
  actions: CommandPaletteAction[];
  onClose: () => void;
}

export function CommandPalette({
  open,
  uiLanguage,
  actions,
  onClose,
}: CommandPaletteProps) {
  const s = getUiStrings(uiLanguage);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 32);
    const terms = q.split(/\s+/).filter(Boolean);
    return actions
      .filter((a) => {
        const hay = `${a.title} ${a.subtitle || ""} ${a.category} ${a.keywords || ""}`.toLowerCase();
        return terms.every((term) => hay.includes(term));
      })
      .slice(0, 32);
  }, [actions, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        const chosen = filtered[activeIdx];
        onClose();
        chosen.run();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="nf-cmdk-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="nf-cmdk-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="NekoOffice Command Palette"
      >
        <div className="nf-cmdk-search-row">
          <Search size={16} className="nf-cmdk-search-ico" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="nf-cmdk-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={s.commandPalettePlaceholder}
            aria-label={s.commandPalettePlaceholder}
          />
          <kbd className="nf-cmdk-esc">Esc</kbd>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close command palette"
          >
            <X size={15} />
          </button>
        </div>

        <div className="nf-cmdk-list" role="listbox" aria-label="Matching commands">
          {filtered.length === 0 ? (
            <div className="nf-cmdk-empty">
              No matching commands for “{query}”. Try “Word”, “Slides”, “Japanese”, or “Dark Mode”.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`nf-cmdk-item ${selected ? "selected" : ""}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    onClose();
                    item.run();
                  }}
                >
                  <span className="nf-cmdk-emoji" aria-hidden="true">
                    {item.emoji || "⚡"}
                  </span>
                  <span className="nf-cmdk-text">
                    <strong>{item.title}</strong>
                    {item.subtitle && <small>{item.subtitle}</small>}
                  </span>
                  <span className="nf-cmdk-cat">{item.category}</span>
                  {item.shortcut ? (
                    <kbd className="nf-cmdk-kbd">{item.shortcut}</kbd>
                  ) : (
                    <ArrowRight size={12} className="nf-cmdk-arrow" aria-hidden="true" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="nf-cmdk-footer">
          <span>
            <Command size={11} aria-hidden="true" /> NekoOffice Quick Launcher
          </span>
          <span>↑↓ Navigate · ↵ Run · Esc Close</span>
        </div>
      </div>
    </div>
  );
}
