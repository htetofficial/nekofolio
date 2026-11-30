/* Modular Zen Sanctuary Floating HUD (extracted from TiptapEditor.tsx) */
import { X } from "lucide-react";

export type ZenPaperTone = "cream" | "white" | "sepia" | "night";

export interface ZenSanctuaryHudProps {
  docTitle: string;
  wordCount: number;
  zenTypewriter: boolean;
  onToggleTypewriter: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  zenPaperTone: ZenPaperTone;
  onChangePaperTone: (tone: ZenPaperTone) => void;
  onToggleDictate: () => void;
  onExitZen: () => void;
}

const PAPER_TONES: readonly [ZenPaperTone, string, string][] = [
  ["cream", "#fbf8f1", "Warm Cream"],
  ["white", "#ffffff", "Crisp White"],
  ["sepia", "#f4ecd8", "Book Sepia"],
  ["night", "#181a24", "Night Ink"],
];

export function ZenSanctuaryHud({
  docTitle,
  wordCount,
  zenTypewriter,
  onToggleTypewriter,
  focusMode,
  onToggleFocusMode,
  zenPaperTone,
  onChangePaperTone,
  onToggleDictate,
  onExitZen,
}: ZenSanctuaryHudProps) {
  return (
    <div className="nf-zen-hud" role="toolbar" aria-label="Zen Focus Controls">
      <span className="nf-zen-hud-title" title={docTitle}>
        🧘 {docTitle || "Untitled"}
      </span>
      <span className="nf-zen-hud-stat">{wordCount.toLocaleString()} words</span>
      <span className="nf-zen-hud-sep" />
      <button
        type="button"
        className={`nf-zen-hud-btn ${zenTypewriter ? "active" : ""}`}
        onClick={onToggleTypewriter}
        title="Keep active typing line centered vertically (Typewriter Scroll)"
      >
        ⌖ Typewriter
      </button>
      <button
        type="button"
        className={`nf-zen-hud-btn ${focusMode ? "active" : ""}`}
        onClick={onToggleFocusMode}
        title="Spotlight active paragraph and softly dim surrounding text"
      >
        ✦ Spotlight
      </button>
      <div className="nf-zen-tone-group" role="group" aria-label="Zen Paper Tone">
        {PAPER_TONES.map(([tone, swatch, label]) => (
          <button
            key={tone}
            type="button"
            className={`nf-zen-tone-dot ${zenPaperTone === tone ? "active" : ""}`}
            style={{ background: swatch }}
            onClick={() => onChangePaperTone(tone)}
            title={`Zen Paper: ${label}`}
            aria-label={`Zen Paper ${label}`}
          />
        ))}
      </div>
      <button
        type="button"
        className="nf-zen-hud-btn"
        onClick={onToggleDictate}
        title="Voice Dictation (⌥⌘D)"
      >
        🎙️ Dictate
      </button>
      <button
        type="button"
        className="nf-zen-hud-exit"
        onClick={onExitZen}
        title="Exit Zen Focus Mode (Esc)"
      >
        <X size={13} /> Exit Zen
      </button>
    </div>
  );
}
