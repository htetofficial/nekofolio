import { useEffect, useRef, useState } from "react";
import {
  HelpCircle,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import {
  DICTATION_LANGUAGES,
  DictationSession,
  getDictationCapabilities,
  type DictationCapabilities,
  type DictationLangCode,
} from "../services/dictationEngine";
import { isTauriRuntime } from "../services/bridge";
import { playNekoSound } from "../services/nekoSound";

export interface DictationBarProps {
  open: boolean;
  autoStartSignal: number;
  initialLang?: DictationLangCode;
  editorMode: "rich" | "markdown" | "docx-render" | "double-docx" | "nekoframe" | "nekogrid" | "nekopress" | "nekoreader" | "nekonote";
  onInsertDictatedText: (text: string) => void;
  onUndoLastDictated: () => void;
  onClose: () => void;
}

const WAVE_WEIGHTS = [0.42, 0.72, 1.0, 0.85, 0.96, 0.68, 0.45];

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DictationBar({
  open,
  autoStartSignal,
  initialLang = "my-MM",
  editorMode,
  onInsertDictatedText,
  onUndoLastDictated,
  onClose,
}: DictationBarProps) {
  const [lang, setLang] = useState<DictationLangCode>(() =>
    isTauriRuntime() && initialLang === "my-MM" ? "en-US" : initialLang
  );
  const [listening, setListening] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [engineInfo, setEngineInfo] = useState<{
    engine: "macos-native" | "web-speech";
    onDevice: boolean;
  } | null>(null);
  const [caps, setCaps] = useState<DictationCapabilities | null>(null);
  const [interim, setInterim] = useState("");
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [voiceCommands, setVoiceCommands] = useState(true);
  const [showCommandsHelp, setShowCommandsHelp] = useState(false);
  const [error, setError] = useState<{ msg: string; code?: string } | null>(null);
  const [wordsAdded, setWordsAdded] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const sessionRef = useRef<DictationSession | null>(null);
  const insertCbRef = useRef(onInsertDictatedText);
  const undoCbRef = useRef(onUndoLastDictated);
  const lastAutoSignalRef = useRef(0);

  insertCbRef.current = onInsertDictatedText;
  undoCbRef.current = onUndoLastDictated;

  useEffect(() => {
    void getDictationCapabilities().then((c) => {
      setCaps(c);
      if (isTauriRuntime() && c.nativeAvailable) {
        const supportsInit = c.nativeLocales.some(
          (l) => l.id.toLowerCase() === lang.toLowerCase() && l.available
        );
        if (!supportsInit && c.nativeLocales.some((l) => l.id === "en-US")) {
          setLang("en-US");
        }
      }
    });
  }, []);

  // Broadcast live listening state so FloatingDock / Ribbon buttons show pulsing active dot
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("inkwell:dictate-state", { detail: { listening, open } })
    );
  }, [listening, open]);

  // Elapsed timer while listening
  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [listening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      void sessionRef.current?.stop();
    };
  }, []);

  const stopSession = async () => {
    await sessionRef.current?.stop();
    setListening(false);
    setConnecting(false);
    setStatusNote(null);
    setLevel(0);
    setInterim("");
  };

  const startSession = async (targetLang: DictationLangCode = lang) => {
    if (!sessionRef.current) {
      sessionRef.current = new DictationSession();
    }
    setError(null);
    setStatusNote(null);
    setInterim("");
    setConnecting(true);
    setElapsedSec(0);
    playNekoSound("wake");

    await sessionRef.current.start(
      targetLang,
      { voiceCommands, preferOffline: true },
      {
        onReady: (info) => {
          setConnecting(false);
          setListening(true);
          setStatusNote(null);
          setEngineInfo({ engine: info.engine, onDevice: info.onDevice });
        },
        onPartial: (text) => {
          setInterim(text);
        },
        onFinal: (text, action) => {
          if (action === "undo") {
            undoCbRef.current();
            return;
          }
          if (text) {
            insertCbRef.current(text);
            const wc = text.trim().split(/\s+/).filter(Boolean).length;
            setWordsAdded((prev) => prev + Math.max(1, wc));
          }
        },
        onLevel: (rms) => {
          setLevel(rms);
        },
        onStatus: (note) => {
          setStatusNote(note);
        },
        onError: (msg, code) => {
          setConnecting(false);
          setListening(false);
          setStatusNote(null);
          setLevel(0);
          setError({ msg, code });
        },
        onStopped: () => {
          setConnecting(false);
          setListening(false);
          setStatusNote(null);
          setLevel(0);
          setInterim("");
        },
      }
    );
  };

  const handleToggleMic = () => {
    if (listening || connecting) {
      void stopSession();
    } else {
      void startSession(lang);
    }
  };

  // Trigger toggle/start when user clicks Dictate in Ribbon / Menu / FloatingDock / ⌥⌘D
  useEffect(() => {
    if (!open) {
      if (listening || connecting) {
        void stopSession();
      }
      return;
    }
    if (autoStartSignal > 0 && autoStartSignal !== lastAutoSignalRef.current) {
      lastAutoSignalRef.current = autoStartSignal;
      if (listening || connecting) {
        void stopSession();
      } else {
        void startSession(lang);
      }
    }
  }, [open, autoStartSignal]);

  const handleChangeLang = (nextLang: DictationLangCode) => {
    setLang(nextLang);
    setError(null);
    if (listening) {
      void startSession(nextLang);
    }
  };

  if (!open) return null;

  const isNativeOnDevice = Boolean(
    caps?.nativeLocales.some(
      (l) => l.id.toLowerCase() === lang.toLowerCase() && l.onDevice
    )
  );

  return (
    <div
      className={`nf-dictate-bar ${listening ? "is-listening" : ""}`}
      role="region"
      aria-label="Live Voice Dictation (Speech-to-Text)"
    >
      <div className="nf-dictate-main-row">
        <button
          type="button"
          className={`nf-dictate-mic-btn ${listening ? "active" : ""} ${
            connecting ? "connecting" : ""
          }`}
          onClick={handleToggleMic}
          title={listening ? "Stop Dictation (⌥⌘D)" : "Start Voice Dictation (⌥⌘D)"}
        >
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
          <span>
            {connecting
              ? "Starting…"
              : listening
              ? "Stop"
              : "Dictate"}
          </span>
        </button>

        {/* Live 7-bar reactive microphone waveform */}
        <div
          className={`nf-dictate-wave ${listening ? "active" : ""}`}
          aria-hidden="true"
        >
          {WAVE_WEIGHTS.map((w, idx) => {
            const h = listening
              ? Math.max(20, Math.min(100, Math.round((0.18 + level * 0.95) * w * 100)))
              : 22;
            return (
              <span
                key={idx}
                className="nf-dictate-wave-bar"
                style={{ height: `${h}%` }}
              />
            );
          })}
        </div>

        {/* Language Picker */}
        <select
          className="nf-dictate-lang-select"
          value={lang}
          onChange={(e) => handleChangeLang(e.target.value as DictationLangCode)}
          title="Speech-to-Text Language"
          aria-label="Speech-to-Text Language"
        >
          {DICTATION_LANGUAGES.map((opt) => {
            const nativeOnDev = caps?.nativeLocales.some(
              (l) => l.id.toLowerCase() === opt.code.toLowerCase() && l.onDevice
            );
            return (
              <option key={opt.code} value={opt.code}>
                {opt.flag} {opt.label}
                {isTauriRuntime() && nativeOnDev ? " · Offline ✓" : ""}
              </option>
            );
          })}
        </select>

        {/* Status / Engine Badge */}
        <div className="nf-dictate-status-meta">
          {listening ? (
            <>
              <span className="nf-dictate-live-dot" />
              <span className="nf-dictate-timer">{formatElapsed(elapsedSec)}</span>
              {engineInfo?.onDevice ? (
                <span className="nf-dictate-chip offline" title="100% On-Device Offline Speech Processing (No Audio Sent to Cloud)">
                  <WifiOff size={10} /> Offline On-Device
                </span>
              ) : (
                <span className="nf-dictate-chip web" title="Online Speech Recognition (Browser / Cloud Speech Engine)">
                  🌐 Online Processing
                </span>
              )}
            </>
          ) : isTauriRuntime() && isNativeOnDevice ? (
            <span className="nf-dictate-chip offline" title="Local on-device acoustic model">🔒 Offline On-Device ✓</span>
          ) : !isTauriRuntime() ? (
            <span className="nf-dictate-chip web" title="Uses browser online speech service when microphone starts">🌐 Online Web Speech</span>
          ) : null}

          {wordsAdded > 0 && (
            <span className="nf-dictate-chip count">+{wordsAdded}w</span>
          )}
        </div>

        {/* Controls */}
        <div className="nf-dictate-controls">
          <button
            type="button"
            className={`nf-dictate-mini-btn ${voiceCommands ? "active" : ""}`}
            onClick={() => setVoiceCommands((v) => !v)}
            title="Auto-convert spoken punctuation & commands (period, comma, new line, ပုဒ်မ, စာကြောင်းအသစ်)"
          >
            <Sparkles size={12} />
            <span>Commands {voiceCommands ? "ON" : "OFF"}</span>
          </button>

          <button
            type="button"
            className="nf-dictate-mini-btn"
            onClick={() => onUndoLastDictated()}
            title="Undo last dictated phrase"
          >
            <RotateCcw size={12} />
          </button>

          <button
            type="button"
            className={`nf-dictate-mini-btn ${showCommandsHelp ? "active" : ""}`}
            onClick={() => setShowCommandsHelp((v) => !v)}
            title="Voice Commands Cheat Sheet"
          >
            <HelpCircle size={13} />
          </button>

          <button
            type="button"
            className="nf-dictate-mini-btn"
            onClick={() => {
              void stopSession();
              onClose();
            }}
            title="Close Dictation Bar"
            aria-label="Close Dictation Bar"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Live Interim Transcript Preview Strip */}
      {(listening || interim) && (
        <div className="nf-dictate-interim-strip" role="status" aria-live="polite">
          <span className="nf-dictate-interim-label">
            {interim
              ? "🎙️ Listening:"
              : lang === "my-MM"
              ? "🎙️ ပြောဆိုနိုင်ပါပြီ — စာသားသည် Cursor နေရာတွင် အလိုအလျောက် ပေါ်လာပါမည်…"
              : "🎙️ Speak naturally — words stream live into your cursor position…"}
          </span>
          {interim && <span className="nf-dictate-interim-text">{interim}</span>}
          {editorMode === "docx-render" && (
            <span className="nf-dictate-docx-warn">
              (Switch to Word or MD mode to insert dictated text directly)
            </span>
          )}
        </div>
      )}

      {/* Voice Commands Quick Guide */}
      {showCommandsHelp && (
        <div className="nf-dictate-help-box">
          <div>
            <strong>🇲🇲 မြန်မာ Voice Commands:</strong>{" "}
            <code>ပုဒ်မ</code> (။) · <code>ပုဒ်ဖြတ်</code> (၊) ·{" "}
            <code>စာကြောင်းအသစ်</code> (↵) · <code>စာပိုဒ်အသစ်</code> (↵↵) ·{" "}
            <code>ပြန်ဖျက်</code> (Undo)
          </div>
          <div>
            <strong>🇺🇸 English Voice Commands:</strong>{" "}
            <code>period</code> (.) · <code>comma</code> (,) ·{" "}
            <code>question mark</code> (?) · <code>new line</code> (↵) ·{" "}
            <code>new paragraph</code> (↵↵) · <code>undo last</code>
          </div>
        </div>
      )}

      {/* Reconnecting / Status Pill */}
      {statusNote && (
        <div className="nf-dictate-interim-strip" role="status" aria-live="polite">
          <span className="nf-dictate-interim-text">{statusNote}</span>
        </div>
      )}

      {/* Helpful Bilingual Error Banner */}
      {error && (
        <div className="nf-dictate-error-box" role="alert">
          <span>⚠️ {error.msg}</span>
          <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className="nf-dictate-quick-switch"
              onClick={() => {
                setError(null);
                void startSession(lang);
              }}
            >
              ↻ Retry
            </button>
            {error.code === "unsupported_locale" && lang === "my-MM" && isTauriRuntime() && (
              <button
                type="button"
                className="nf-dictate-quick-switch"
                onClick={() => {
                  setLang("en-US");
                  setError(null);
                  void startSession("en-US");
                }}
              >
                🇺🇸 Switch to English (Offline ✓)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
