import { useEffect, useState } from "react";
import {
  Mic,
  MicOff,
  Volume2,
  Square,
  Maximize2,
  Minimize2,
  Sparkles,
  SpellCheck,
  ListTree,
  Shapes,
  ChevronDown,
  ChevronUp,
  Heart,
} from "lucide-react";
import { speakTextNative, stopSpeakingNative } from "../services/bridge";

interface FloatingDockProps {
  markdown: string;
  dailyGoal: number;
  ttsRate: number;
  ttsVoice: string;
  defaultVoiceLang?: "my-MM" | "en-US";
  zenMode: boolean;
  cuteMode?: boolean;
  inlineGrammarOn?: boolean;
  onChangeGoal: (goal: number) => void;
  onToggleZen: () => void;
  onToggleCuteMode?: () => void;
  onToggleInlineGrammar?: () => void;
  onOpenTocStudio?: () => void;
  onOpenStickers?: () => void;
  onAppendText: (text: string) => void;
}

export function FloatingDock({
  markdown,
  dailyGoal,
  ttsRate,
  ttsVoice,
  defaultVoiceLang = "en-US",
  zenMode,
  cuteMode = false,
  inlineGrammarOn = true,
  onChangeGoal,
  onToggleZen,
  onToggleCuteMode,
  onToggleInlineGrammar,
  onOpenTocStudio,
  onOpenStickers,
}: FloatingDockProps) {
  const [minimized, setMinimized] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"my-MM" | "en-US">(defaultVoiceLang);

  useEffect(() => {
    setVoiceLang(defaultVoiceLang);
  }, [defaultVoiceLang]);

  const wordCount = markdown.trim()
    ? markdown.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const readMins = Math.max(1, Math.ceil(wordCount / 200));
  const pct = Math.min(100, Math.round((wordCount / Math.max(1, dailyGoal)) * 100));
  const goalReached = wordCount >= dailyGoal && dailyGoal > 0;

  useEffect(() => {
    const onDictateState = (e: Event) => {
      const detail = (e as CustomEvent<{ listening?: boolean }>).detail;
      setListening(Boolean(detail?.listening));
    };
    window.addEventListener("inkwell:dictate-state", onDictateState);
    return () => {
      window.removeEventListener("inkwell:dictate-state", onDictateState);
      void stopSpeakingNative();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const toggleSpeak = async () => {
    if (speaking) {
      await stopSpeakingNative();
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      return;
    }
    const cleanText = markdown.replace(/[#>*_`~-]/g, " ").trim();
    if (!cleanText) return;

    setSpeaking(true);
    const usedNative = await speakTextNative(cleanText, ttsRate, ttsVoice).catch(
      () => false
    );
    if (usedNative) return;

    if ("speechSynthesis" in window) {
      const utt = new SpeechSynthesisUtterance(cleanText.slice(0, 4000));
      utt.lang = voiceLang;
      utt.rate = Math.max(0.6, Math.min(1.8, ttsRate / 180));
      utt.onend = () => setSpeaking(false);
      utt.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utt);
    } else {
      setSpeaking(false);
    }
  };

  const toggleDictation = () => {
    window.dispatchEvent(new CustomEvent("inkwell:toggle-dictate"));
  };

  const radius = 9;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (pct / 100) * circ;

  if (minimized) {
    return (
      <div className="floating-dock floating-dock-mini">
        <button
          type="button"
          className="dock-btn active"
          onClick={() => setMinimized(false)}
          title="Expand Studio Floating Bar"
        >
          <Sparkles size={13} />
          <span>{wordCount.toLocaleString()}w · {pct}%</span>
          <ChevronUp size={13} />
        </button>
      </div>
    );
  }

  return (
    <div className={`floating-dock upgraded ${cuteMode ? "is-cute" : ""}`}>
      <div className="dock-group">
        <svg width="24" height="24" viewBox="0 0 24 24" className="dock-ring" aria-hidden="true">
          <circle cx="12" cy="12" r={radius} fill="none" stroke="var(--border)" strokeWidth="2.5" />
          <circle
            cx="12"
            cy="12"
            r={radius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 12 12)"
          />
        </svg>
        {editingGoal ? (
          <input
            type="number"
            className="goal-input"
            value={dailyGoal}
            min={100}
            step={100}
            onChange={(e) =>
              onChangeGoal(Math.max(50, Number(e.target.value) || 500))
            }
            onBlur={() => setEditingGoal(false)}
            onKeyDown={(e) => e.key === "Enter" && setEditingGoal(false)}
            autoFocus
          />
        ) : (
          <button
            type="button"
            className="dock-stat-btn"
            onClick={() => setEditingGoal(true)}
            title="Click to edit daily word goal"
          >
            {goalReached ? "🎉 " : ""}
            {wordCount.toLocaleString()} / {dailyGoal.toLocaleString()}w · ~{readMins}m
          </button>
        )}
      </div>

      <span className="dock-sep" />

      <div className="dock-group">
        {onToggleInlineGrammar && (
          <button
            type="button"
            className={`dock-btn ${inlineGrammarOn ? "active" : ""}`}
            onClick={onToggleInlineGrammar}
            title="Toggle Inline English Spell & Grammar Underlines"
          >
            <SpellCheck size={13} />
            <span>Spell</span>
          </button>
        )}
        {onOpenTocStudio && (
          <button
            type="button"
            className="dock-btn"
            onClick={onOpenTocStudio}
            title="Open Table of Contents Studio"
          >
            <ListTree size={13} />
            <span>TOC</span>
          </button>
        )}
        {onOpenStickers && (
          <button
            type="button"
            className="dock-btn"
            onClick={onOpenStickers}
            title="Insert Illustrations, Shapes & Cute Stickers"
          >
            <Shapes size={13} />
            <span>Stickers</span>
          </button>
        )}
        {onToggleCuteMode && (
          <button
            type="button"
            className={`dock-btn ${cuteMode ? "active" : ""}`}
            onClick={onToggleCuteMode}
            title="Toggle Cute & Feminine Aesthetic Mode 🎀"
          >
            <Heart size={13} />
            <span>Cute</span>
          </button>
        )}
      </div>

      <span className="dock-sep" />

      <div className="dock-group">
        <select
          className="dock-select"
          value={voiceLang}
          onChange={(e) => setVoiceLang(e.target.value as "my-MM" | "en-US")}
          title="Voice / TTS Language"
        >
          <option value="my-MM">MY</option>
          <option value="en-US">EN</option>
        </select>

        <button
          type="button"
          className={`dock-btn ${listening ? "recording" : ""}`}
          onClick={toggleDictation}
          title="Voice Dictation (ASR)"
        >
          {listening ? <MicOff size={13} /> : <Mic size={13} />}
          <span>{listening ? "Stop" : "Dictate"}</span>
        </button>

        <button
          type="button"
          className={`dock-btn ${speaking ? "active" : ""}`}
          onClick={() => void toggleSpeak()}
          title="Native Read Aloud"
        >
          {speaking ? <Square size={12} /> : <Volume2 size={13} />}
          <span>{speaking ? "Stop" : "Read"}</span>
        </button>
      </div>

      <span className="dock-sep" />

      <button
        type="button"
        className={`dock-btn ${zenMode ? "active" : ""}`}
        onClick={onToggleZen}
        title="Zen Focus Mode"
      >
        {zenMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        <span>{zenMode ? "Exit" : "Zen"}</span>
      </button>

      <button
        type="button"
        className="dock-collapse-btn"
        onClick={() => setMinimized(true)}
        title="Minimize Floating Bar"
        aria-label="Minimize Floating Bar"
      >
        <ChevronDown size={13} />
      </button>
    </div>
  );
}
