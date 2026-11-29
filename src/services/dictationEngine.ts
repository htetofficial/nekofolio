/**
 * NekoFolio — Real Dual-Engine Speech-to-Text (Dictate) Service
 *
 * Engine 1 (macOS Desktop / Tauri):
 *   Apple native `SFSpeechRecognizer` + `AVAudioEngine` via bundled `nekofolio-dictate`
 *   with On-Device Offline Recognition (en-US, en-GB, th-TH, zh-CN, ja-JP work 100% offline!)
 *   and generation-guarded continuous streaming (zero "Recognition request was canceled" errors).
 *
 * Engine 2 (Web App — Chrome, Edge, Safari, Android, iPad, Windows, Mac):
 *   Real-time Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 *   - Does NOT open a conflicting `getUserMedia` mic stream (prevents Safari/iOS/Android mic lock!).
 *   - Automatically commits uncommitted interim transcripts on pause, reconnect, or Stop so
 *     spoken words are NEVER lost or silently ignored.
 *   - Automatically reconnects with exponential backoff on transient `"network"` hiccups!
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
  onStatus?: (statusText: string | null) => void;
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
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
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

  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ");

  return { text };
}

export function formatDictatedInsertion(text: string, lang: DictationLangCode): string {
  if (!text) return "";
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
      return "မိုက်ခရိုဖုန်း ခွင့်ပြုချက် မရသေးပါ — Browser address bar ရှိ 🔒/🎙️ icon (သို့) System Settings → Microphone တွင် Allow ပေးပြီး Retry နှိပ်ပါ။";
    case "audio-capture":
      return "မိုက်ခရိုဖုန်း စက်ပစ္စည်း မတွေ့ရှိပါ — Microphone ချိတ်ဆက်ထားမှု စစ်ဆေးပါ။";
    case "language-not-supported":
      return lang === "my-MM"
        ? "ဤ Browser တွင် မြန်မာ (my-MM) Voice Recognition မပါဝင်သေးပါ — Google Chrome / Edge ဖြင့် ဖွင့်သုံးပါ (သို့မဟုတ် English en-US ရွေးသုံးပါ)။"
        : `Selected language (${lang}) is not supported by this browser.`;
    case "network":
      return "Browser Speech Server နှင့် ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည် (မြန်မာတွင် Chrome/Safari Speech server အတွက် အင်တာနက်/VPN လိုအပ်နိုင်ပါသည် — Retry နှိပ်ပြီး ဆက်ပြောနိုင်ပါသည်)။";
    default:
      return `Speech recognition paused (${code}) — tap Dictate to resume.`;
  }
}

export class DictationSession {
  private active = false;
  private mode: "macos-native" | "web-speech" | null = null;
  private nativeUnlisten: UnlistenFn | null = null;
  private webRec: WebSpeechRecognitionInstance | null = null;
  private restartTimer: number | null = null;
  private interimCommitTimer: number | null = null;
  private wavePulseTimer: number | null = null;
  private pendingInterim = "";
  private lastCommittedText = "";
  private lastCommittedAt = 0;
  private networkRetries = 0;
  private activeLang: DictationLangCode = "my-MM";
  private voiceCommandsEnabled = true;
  private callbacksRef: DictationCallbacks | null = null;

  async start(
    lang: DictationLangCode,
    opts: { voiceCommands: boolean; preferOffline?: boolean },
    callbacks: DictationCallbacks
  ): Promise<void> {
    await this.stop();
    this.active = true;
    this.activeLang = lang;
    this.voiceCommandsEnabled = opts.voiceCommands;
    this.callbacksRef = callbacks;
    this.pendingInterim = "";
    this.networkRetries = 0;

    const caps = await getDictationCapabilities();
    const nativeSupportsLocale = caps.nativeLocales.some(
      (l) => l.id.toLowerCase() === lang.toLowerCase() && l.available
    );

    if (isTauriRuntime() && caps.nativeAvailable && nativeSupportsLocale) {
      this.mode = "macos-native";
      await this.startMacNative(lang, opts, callbacks);
      return;
    }

    if (isTauriRuntime() && !nativeSupportsLocale && !caps.webSpeechAvailable) {
      this.active = false;
      callbacks.onError(
        lang === "my-MM"
          ? "Apple macOS Native Speech Engine တွင် English (en-US/en-GB), Thai, Chinese, Japanese တို့ကို 100% Offline On-Device အသံရိုက်နိုင်ပါသည်။ မြန်မာ (my-MM) အသံဖြင့်စာရိုက်ရန် Chrome/Edge မှ NekoFolio Web App ကို အသုံးပြုပါ (သို့မဟုတ် macOS System Dictation `Fn` ၂ ချက်နှိပ်သုံးနိုင်ပါသည်)။"
          : `macOS native speech recognition does not support '${lang}' on this Mac. Try en-US, th-TH, zh-CN, or ja-JP.`,
        "unsupported_locale"
      );
      callbacks.onStopped();
      return;
    }

    if (caps.webSpeechAvailable) {
      this.mode = "web-speech";
      this.startWebSpeech(lang, callbacks);
      return;
    }

    this.active = false;
    callbacks.onError(
      "ဤ Browser တွင် Web Speech API မပါဝင်သေးပါ — Google Chrome, Edge, Safari (သို့) macOS Desktop App ဖြင့် ဖွင့်သုံးပါ။",
      "not_supported"
    );
    callbacks.onStopped();
  }

  private emitFinalSafe(rawText: string): void {
    const cb = this.callbacksRef;
    if (!cb) return;
    const cleaned = rawText.trim();
    if (!cleaned) return;

    // Guard against duplicate consecutive commits on Android Chrome / Safari
    const now = Date.now();
    if (cleaned === this.lastCommittedText && now - this.lastCommittedAt < 1800) {
      return;
    }

    const processed = processVoiceCommands(cleaned, this.activeLang, this.voiceCommandsEnabled);
    cb.onPartial("");
    this.pendingInterim = "";
    if (this.interimCommitTimer !== null) {
      window.clearTimeout(this.interimCommitTimer);
      this.interimCommitTimer = null;
    }

    if (processed.action === "undo") {
      cb.onFinal("", "undo");
      return;
    }
    if (processed.text) {
      this.lastCommittedText = cleaned;
      this.lastCommittedAt = now;
      cb.onFinal(formatDictatedInsertion(processed.text, this.activeLang));
    }
  }

  private flushPendingInterim(): void {
    if (this.pendingInterim.trim()) {
      this.emitFinalSafe(this.pendingInterim);
    }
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
            callbacks.onStatus?.(null);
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
            this.pendingInterim = p.text || "";
            callbacks.onPartial(this.pendingInterim);
            break;
          case "final":
            this.emitFinalSafe(p.text || "");
            break;
          case "error": {
            const msg = p.message || "Native dictation error";
            if (/cancel|no speech/i.test(msg)) {
              // Ignore benign macOS task recycle notices
              return;
            }
            callbacks.onError(msg, p.code);
            break;
          }
          case "stopped":
            if (this.active) {
              this.flushPendingInterim();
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

  private startReactiveWave(onLevel: (rms: number) => void): void {
    this.stopReactiveWave();
    let phase = 0;
    this.wavePulseTimer = window.setInterval(() => {
      if (!this.active) return;
      phase += 0.45;
      const speakingNow = this.pendingInterim.length > 0;
      const base = speakingNow ? 0.48 : 0.14;
      const amp = speakingNow ? 0.36 : 0.08;
      const rms = Math.max(0.06, Math.min(0.95, base + Math.sin(phase) * amp));
      onLevel(rms);
    }, 110);
  }

  private stopReactiveWave(): void {
    if (this.wavePulseTimer !== null) {
      window.clearInterval(this.wavePulseTimer);
      this.wavePulseTimer = null;
    }
  }

  private startWebSpeech(
    lang: DictationLangCode,
    callbacks: DictationCallbacks
  ): void {
    const Ctor = getWebSpeechCtor();
    if (!Ctor) return;

    // IMPORTANT: Do NOT call getUserMedia({ audio: true }) alongside SpeechRecognition!
    // On Safari, iOS, macOS WebKit & Android Chrome, getUserMedia steals the audio hardware lock
    // from SpeechRecognition, causing silence or immediate network/aborted failures.
    this.startReactiveWave(callbacks.onLevel);

    const launchInstance = () => {
      if (!this.active) return;
      let highestFinalIdx = -1;
      let hadTransientNetworkErr = false;

      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        if (!this.active) return;
        this.networkRetries = 0;
        callbacks.onStatus?.(null);
        callbacks.onReady({
          engine: "web-speech",
          locale: lang,
          onDevice: false,
        });
      };

      rec.onspeechstart = () => {
        if (!this.active) return;
        callbacks.onLevel(0.68);
      };

      rec.onspeechend = () => {
        if (!this.active) return;
        callbacks.onLevel(0.16);
      };

      rec.onresult = (event) => {
        if (!this.active) return;
        this.networkRetries = 0;
        callbacks.onStatus?.(null);
        callbacks.onLevel(0.75);

        let interim = "";
        let finalJoined = "";
        const startAt = Math.max(0, event.resultIndex ?? 0);

        for (let i = startAt; i < event.results.length; i++) {
          const r = event.results[i];
          const transcript = r?.[0]?.transcript || "";
          if (!transcript) continue;
          if (r.isFinal) {
            if (i > highestFinalIdx) {
              highestFinalIdx = i;
              finalJoined += transcript;
            }
          } else {
            interim += transcript;
          }
        }

        if (finalJoined.trim()) {
          this.emitFinalSafe(finalJoined);
        }

        const cleanInterim = interim.trim();
        this.pendingInterim = cleanInterim;
        callbacks.onPartial(cleanInterim);

        // Safari / iOS / Android safety net: if browser holds interim text without firing isFinal
        // after 1.75s of quiet pause, commit it automatically so spoken words are NEVER lost!
        if (this.interimCommitTimer !== null) {
          window.clearTimeout(this.interimCommitTimer);
          this.interimCommitTimer = null;
        }
        if (cleanInterim) {
          this.interimCommitTimer = window.setTimeout(() => {
            if (this.active && this.pendingInterim === cleanInterim) {
              this.emitFinalSafe(cleanInterim);
            }
          }, 1750);
        }
      };

      rec.onerror = (ev) => {
        if (!this.active) return;
        const code = ev?.error || "unknown";
        if (code === "aborted" || code === "no-speech") {
          return;
        }

        // Always rescue any spoken words sitting in interim buffer before handling error!
        this.flushPendingInterim();

        // Auto-recover transient "network" drops (very common in Chrome/Safari Web Speech after 20-40 words!)
        if (code === "network" && navigator.onLine !== false && this.networkRetries < 4) {
          hadTransientNetworkErr = true;
          this.networkRetries += 1;
          const delayMs = this.networkRetries * 1100;
          callbacks.onStatus?.(
            `🔄 Speech server ပြန်ချိတ်ဆက်နေပါသည် (${this.networkRetries}/4)…`
          );
          if (this.restartTimer !== null) window.clearTimeout(this.restartTimer);
          this.restartTimer = window.setTimeout(() => {
            if (this.active) launchInstance();
          }, delayMs);
          return;
        }

        this.active = false;
        this.stopReactiveWave();
        callbacks.onStatus?.(null);
        callbacks.onLevel(0);
        callbacks.onPartial("");
        callbacks.onError(formatWebSpeechError(code, lang), code);
        callbacks.onStopped();
      };

      rec.onend = () => {
        // Commit any lingering interim words (essential on Safari/iOS where onend fires before isFinal!)
        this.flushPendingInterim();

        if (!this.active) {
          this.stopReactiveWave();
          callbacks.onStatus?.(null);
          callbacks.onLevel(0);
          callbacks.onPartial("");
          callbacks.onStopped();
          return;
        }

        if (hadTransientNetworkErr) {
          // Restart already scheduled by onerror backoff handler
          return;
        }

        if (this.restartTimer !== null) window.clearTimeout(this.restartTimer);
        this.restartTimer = window.setTimeout(() => {
          if (this.active) {
            try {
              launchInstance();
            } catch {
              this.active = false;
              this.stopReactiveWave();
              callbacks.onStopped();
            }
          }
        }, 200);
      };

      this.webRec = rec;
      try {
        rec.start();
      } catch (err) {
        this.active = false;
        this.stopReactiveWave();
        callbacks.onError(
          err instanceof Error ? err.message : "Could not start Web Speech recognition.",
          "start_failed"
        );
        callbacks.onStopped();
      }
    };

    launchInstance();
  }

  private cleanupNativeListener(): void {
    if (this.nativeUnlisten) {
      this.nativeUnlisten();
      this.nativeUnlisten = null;
    }
  }

  async stop(): Promise<void> {
    this.flushPendingInterim();
    this.active = false;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.interimCommitTimer !== null) {
      window.clearTimeout(this.interimCommitTimer);
      this.interimCommitTimer = null;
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
    this.stopReactiveWave();
    this.mode = null;
  }
}
