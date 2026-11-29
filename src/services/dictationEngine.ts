/**
 * NekoFolio — Real Dual-Engine Speech-to-Text (Dictate) Service
 *
 * Engine 1 (macOS Desktop / Tauri):
 *   Uses Apple's native `SFSpeechRecognizer` + `AVAudioEngine` via bundled `nekofolio-dictate`
 *   with On-Device Offline Recognition (en-US, en-GB, th-TH, zh-CN, ja-JP work 100% offline!).
 *
 * Engine 2 (Web App — Chrome, Edge, Safari, Android, iPad, Windows, Mac):
 *   Uses real-time Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 *   with live interim transcript streaming, continuous auto-restart, Web Audio microphone
 *   level visualizer, and full Myanmar (`my-MM`) + multilingual support.
 */

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauriRuntime } from "./bridge";

export type DictationLangCode =
  | "my-MM"
  | "en-US"
  | "en-GB"
  | "th-TH"
  | "zh-CN"
  | "ja-JP";

export interface DictationLangOption {
  code: DictationLangCode;
  flag: string;
  label: string;
  shortLabel: string;
}

export const DICTATION_LANGUAGES: DictationLangOption[] = [
  { code: "my-MM", flag: "🇲🇲", label: "မြန်မာ (Burmese · my-MM)", shortLabel: "မြန်မာ" },
  { code: "en-US", flag: "🇺🇸", label: "English (US · en-US)", shortLabel: "EN-US" },
  { code: "en-GB", flag: "🇬🇧", label: "English (UK · en-GB)", shortLabel: "EN-GB" },
  { code: "th-TH", flag: "🇹🇭", label: "ไทย (Thai · th-TH)", shortLabel: "ไทย" },
  { code: "zh-CN", flag: "🇨🇳", label: "中文 (Mandarin · zh-CN)", shortLabel: "中文" },
  { code: "ja-JP", flag: "🇯🇵", label: "日本語 (Japanese · ja-JP)", shortLabel: "日本語" },
];

export interface NativeLocaleCapability {
  id: string;
  onDevice: boolean;
  available: boolean;
}

export interface DictationCapabilities {
  nativeAvailable: boolean;
  webSpeechAvailable: boolean;
  nativeLocales: NativeLocaleCapability[];
}

export interface DictationCallbacks {
  onReady: (info: { engine: "macos-native" | "web-speech"; locale: string; onDevice: boolean }) => void;
  onPartial: (interimText: string) => void;
  onFinal: (committedText: string, commandAction?: "undo") => void;
  onLevel: (rms: number) => void;
  onError: (message: string, code?: string) => void;
  onStopped: () => void;
}

interface WebSpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string; confidence?: number };
  }>;
}

interface WebSpeechErrorEvent {
  error: string;
  message?: string;
}

interface WebSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: WebSpeechResultEvent) => void) | null;
  onerror: ((e: WebSpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getWebSpeechCtor(): (new () => WebSpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => WebSpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

let cachedCaps: DictationCapabilities | null = null;

export async function getDictationCapabilities(): Promise<DictationCapabilities> {
  if (cachedCaps) return cachedCaps;
  const webSpeechAvailable = Boolean(getWebSpeechCtor());
  if (!isTauriRuntime()) {
    cachedCaps = {
      nativeAvailable: false,
      webSpeechAvailable,
      nativeLocales: [],
    };
    return cachedCaps;
  }
  try {
    const res = await invoke<{
      available?: boolean;
      locales?: NativeLocaleCapability[];
    }>("dictate_capabilities");
    cachedCaps = {
      nativeAvailable: Boolean(res?.available),
      webSpeechAvailable,
      nativeLocales: Array.isArray(res?.locales) ? res.locales : [],
    };
    return cachedCaps;
  } catch {
    cachedCaps = {
      nativeAvailable: false,
      webSpeechAvailable,
      nativeLocales: [],
    };
    return cachedCaps;
  }
}

/**
 * Processes spoken voice punctuation & formatting commands (English + Myanmar).
 */
export function processVoiceCommands(
  rawText: string,
  lang: DictationLangCode,
  enabled: boolean
): { text: string; action?: "undo" } {
  let text = rawText.trim();
  if (!text) return { text: "" };
  if (!enabled) return { text };

  const lower = text.toLowerCase();
  if (
    lower === "undo last" ||
    lower === "delete last" ||
    lower === "undo that" ||
    text === "ပြန်ဖျက်" ||
    text === "နောက်ပြန်ဖျက်"
  ) {
    return { text: "", action: "undo" };
  }

  // Myanmar spoken punctuation & formatting commands
  if (lang === "my-MM") {
    text = text
      .replace(/စာပိုဒ်အသစ်/g, "\n\n")
      .replace(/စာကြောင်းအသစ်/g, "\n")
      .replace(/\s*ပုဒ်မ\s*/g, "။ ")
      .replace(/\s*ပုဒ်ဖြတ်\s*/g, "၊ ")
      .replace(/\s*ကော်မာ\s*/g, "၊ ")
      .replace(/\s*မေးခွန်းသင်္ကေတ\s*/g, "? ")
      .replace(/\s*အာမေဍိတ်\s*/g, "! ");
  }

  // English spoken punctuation & formatting commands (works in both EN and bilingual dictation)
  text = text
    .replace(/\bnew paragraph\b/gi, "\n\n")
    .replace(/\bnew line\b/gi, "\n")
    .replace(/\s*\b(period|full stop)\b/gi, ".")
    .replace(/\s*\bcomma\b/gi, ",")
    .replace(/\s*\bquestion mark\b/gi, "?")
    .replace(/\s*\bexclamation (mark|point)\b/gi, "!")
    .replace(/\s*\bcolon\b/gi, ":")
    .replace(/\s*\bsemicolon\b/gi, ";")
    .replace(/\bopen quote\b\s*/gi, "“")
    .replace(/\s*\bclose quote\b/gi, "”");

  // Clean extra spaces around newlines & punctuation
  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ");

  return { text };
}

/**
 * Formats a final dictated segment so spacing looks natural at the editor cursor.
 */
export function formatDictatedInsertion(text: string, lang: DictationLangCode): string {
  if (!text) return "";
  // Pure newline or punctuation should attach directly without a leading space
  if (/^[\n.,?!:;။၊”’)]/.test(text)) {
    return text;
  }
  if (lang === "zh-CN" || lang === "ja-JP") {
    return text;
  }
  return `${text} `;
}

function formatWebSpeechError(code: string, lang: DictationLangCode): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "မိုက်ခရိုဖုန်း ခွင့်ပြုချက် မရသေးပါ — Browser address bar ရှိ 🔒/🎙️ icon (သို့) macOS System Settings → Privacy → Microphone တွင် Allow ပေးပါ။ (Microphone permission denied.)";
    case "audio-capture":
      return "မိုက်ခရိုဖုန်း စက်ပစ္စည်း မတွေ့ရှိပါ — Microphone ချိတ်ဆက်ထားမှု စစ်ဆေးပါ။ (No microphone detected.)";
    case "language-not-supported":
      return lang === "my-MM"
        ? "ဤ Browser တွင် မြန်မာ (my-MM) Voice Recognition မပါဝင်သေးပါ — မြန်မာအသံရိုက်ရန် Google Chrome သို့မဟုတ် Edge ကို သုံးပါ (သို့မဟုတ် English en-US ပြောင်းသုံးနိုင်ပါသည်)။"
        : `Selected language (${lang}) is not supported by this browser's speech engine.`;
    case "network":
      return "Web Speech recognition အတွက် အင်တာနက်ချိတ်ဆက်မှု လိုအပ်ပါသည် (macOS Desktop App တွင် English/Thai/Chinese/Japanese ကို 100% Offline On-Device ရိုက်နိုင်ပါသည်)။";
    case "no-speech":
      return "အသံမကြားရသေးပါ — မိုက်ခရိုဖုန်းနားကပ်ပြီး ဆက်လက်ပြောဆိုနိုင်ပါသည်။";
    default:
      return `Speech recognition stopped (${code}).`;
  }
}

export class DictationSession {
  private active = false;
  private mode: "macos-native" | "web-speech" | null = null;
  private nativeUnlisten: UnlistenFn | null = null;
  private webRec: WebSpeechRecognitionInstance | null = null;
  private micStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private levelRafId: number | null = null;
  private restartTimer: number | null = null;

  async start(
    lang: DictationLangCode,
    opts: { voiceCommands: boolean; preferOffline?: boolean },
    callbacks: DictationCallbacks
  ): Promise<void> {
    await this.stop();
    this.active = true;

    const caps = await getDictationCapabilities();
    const nativeSupportsLocale = caps.nativeLocales.some(
      (l) => l.id.toLowerCase() === lang.toLowerCase() && l.available
    );

    // 1. macOS Desktop App: Prefer native Apple SFSpeechRecognizer when locale is supported
    if (isTauriRuntime() && caps.nativeAvailable && nativeSupportsLocale) {
      this.mode = "macos-native";
      await this.startMacNative(lang, opts, callbacks);
      return;
    }

    // 2. macOS Desktop App with my-MM (not in Apple SFSpeechRecognizer yet)
    if (isTauriRuntime() && !nativeSupportsLocale && !caps.webSpeechAvailable) {
      this.active = false;
      callbacks.onError(
        lang === "my-MM"
          ? "Apple macOS Native Speech Engine တွင် English (en-US/en-GB), Thai, Chinese, Japanese တို့ကို 100% Offline On-Device အသံရိုက်နိုင်ပါသည်။ မြန်မာ (my-MM) အသံဖြင့်စာရိုက်ရန် Chrome/Edge မှ NekoFolio Web App (inkwell-studio-ten.vercel.app) ကို အသုံးပြုပါ (သို့မဟုတ် macOS System Dictation `Fn` ၂ ချက်နှိပ်သုံးနိုင်ပါသည်)။"
          : `macOS native speech recognition does not support '${lang}' on this Mac. Try en-US, th-TH, zh-CN, or ja-JP.`,
        "unsupported_locale"
      );
      callbacks.onStopped();
      return;
    }

    // 3. Web Speech API (Chrome, Edge, Safari, iPadOS, Android — supports my-MM on Chrome/Edge!)
    if (caps.webSpeechAvailable) {
      this.mode = "web-speech";
      this.startWebSpeech(lang, opts, callbacks);
      return;
    }

    // 4. Unsupported browser fallback (e.g. Firefox without Web Speech)
    this.active = false;
    callbacks.onError(
      "ဤ Browser တွင် Web Speech API မပါဝင်သေးပါ — Google Chrome, Microsoft Edge, Safari (သို့) macOS Desktop App ဖြင့် ဖွင့်သုံးပါ။ (Web Speech API is not supported in this browser.)",
      "not_supported"
    );
    callbacks.onStopped();
  }

  private async startMacNative(
    lang: DictationLangCode,
    opts: { voiceCommands: boolean; preferOffline?: boolean },
    callbacks: DictationCallbacks
  ): Promise<void> {
    interface NativeDictateEvent {
      type: "ready" | "level" | "partial" | "final" | "error" | "stopped";
      locale?: string;
      onDevice?: boolean;
      rms?: number;
      text?: string;
      code?: string;
      message?: string;
    }

    this.nativeUnlisten = await listen<NativeDictateEvent>(
      "nekofolio-dictate-event",
      (ev) => {
        const p = ev.payload;
        if (!p) return;
        switch (p.type) {
          case "ready":
            callbacks.onReady({
              engine: "macos-native",
              locale: p.locale || lang,
              onDevice: Boolean(p.onDevice),
            });
            break;
          case "level":
            callbacks.onLevel(Math.max(0, Math.min(1, Number(p.rms) || 0)));
            break;
          case "partial":
            callbacks.onPartial(p.text || "");
            break;
          case "final": {
            const processed = processVoiceCommands(p.text || "", lang, opts.voiceCommands);
            callbacks.onPartial("");
            if (processed.action === "undo") {
              callbacks.onFinal("", "undo");
            } else if (processed.text) {
              callbacks.onFinal(formatDictatedInsertion(processed.text, lang));
            }
            break;
          }
          case "error":
            callbacks.onError(p.message || "Native dictation error", p.code);
            break;
          case "stopped":
            if (this.active) {
              this.active = false;
              this.cleanupNativeListener();
              callbacks.onLevel(0);
              callbacks.onPartial("");
              callbacks.onStopped();
            }
            break;
        }
      }
    );

    try {
      await invoke("start_native_dictation", {
        locale: lang,
        preferOffline: opts.preferOffline ?? true,
      });
    } catch (err) {
      this.active = false;
      this.cleanupNativeListener();
      callbacks.onError(
        err instanceof Error ? err.message : "Could not start macOS native dictation.",
        "native_start_failed"
      );
      callbacks.onStopped();
    }
  }

  private startWebSpeech(
    lang: DictationLangCode,
    opts: { voiceCommands: boolean },
    callbacks: DictationCallbacks
  ): void {
    const Ctor = getWebSpeechCtor();
    if (!Ctor) return;

    // Optional reactive Web Audio microphone level meter (non-blocking)
    void this.startWebMicMeter(callbacks.onLevel);

    const launchInstance = () => {
      if (!this.active) return;
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        if (!this.active) return;
        callbacks.onReady({
          engine: "web-speech",
          locale: lang,
          onDevice: false,
        });
      };

      rec.onresult = (event) => {
        if (!this.active) return;
        let interim = "";
        let finalJoined = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          const transcript = r?.[0]?.transcript || "";
          if (r?.isFinal) {
            finalJoined += transcript;
          } else {
            interim += transcript;
          }
        }
        callbacks.onPartial(interim.trim());

        if (finalJoined.trim()) {
          const processed = processVoiceCommands(finalJoined, lang, opts.voiceCommands);
          callbacks.onPartial("");
          if (processed.action === "undo") {
            callbacks.onFinal("", "undo");
          } else if (processed.text) {
            callbacks.onFinal(formatDictatedInsertion(processed.text, lang));
          }
        }
      };

      rec.onerror = (ev) => {
        if (!this.active) return;
        const code = ev?.error || "unknown";
        if (code === "aborted") return;
        if (code === "no-speech") {
          // Gentle non-fatal hint; let continuous loop keep listening
          return;
        }
        this.active = false;
        this.stopWebMicMeter();
        callbacks.onLevel(0);
        callbacks.onPartial("");
        callbacks.onError(formatWebSpeechError(code, lang), code);
        callbacks.onStopped();
      };

      rec.onend = () => {
        if (!this.active) {
          this.stopWebMicMeter();
          callbacks.onLevel(0);
          callbacks.onPartial("");
          callbacks.onStopped();
          return;
        }
        // Continuous mode: seamlessly restart after browser silence timeout
        this.restartTimer = window.setTimeout(() => {
          if (this.active) {
            try {
              launchInstance();
            } catch {
              this.active = false;
              this.stopWebMicMeter();
              callbacks.onStopped();
            }
          }
        }, 180);
      };

      this.webRec = rec;
      try {
        rec.start();
      } catch (err) {
        this.active = false;
        this.stopWebMicMeter();
        callbacks.onError(
          err instanceof Error ? err.message : "Could not start Web Speech recognition.",
          "start_failed"
        );
        callbacks.onStopped();
      }
    };

    launchInstance();
  }

  private async startWebMicMeter(onLevel: (rms: number) => void): Promise<void> {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.micStream = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!this.active) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / data.length) * 4.5);
        onLevel(rms);
        this.levelRafId = window.requestAnimationFrame(tick);
      };
      this.levelRafId = window.requestAnimationFrame(tick);
    } catch {
      // Mic visualizer is optional; Web Speech API still works without it
    }
  }

  private stopWebMicMeter(): void {
    if (this.levelRafId !== null) {
      window.cancelAnimationFrame(this.levelRafId);
      this.levelRafId = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
  }

  private cleanupNativeListener(): void {
    if (this.nativeUnlisten) {
      this.nativeUnlisten();
      this.nativeUnlisten = null;
    }
  }

  async stop(): Promise<void> {
    this.active = false;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.mode === "macos-native") {
      try {
        await invoke("stop_native_dictation");
      } catch {
        // ignore
      }
      this.cleanupNativeListener();
    }
    if (this.webRec) {
      try {
        this.webRec.stop();
      } catch {
        // ignore
      }
      this.webRec = null;
    }
    this.stopWebMicMeter();
    this.mode = null;
  }
}
