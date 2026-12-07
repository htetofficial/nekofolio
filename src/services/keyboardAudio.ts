/**
 * Neko Multilingual Keyboard — Tactile Web Audio Sound Synthesizer & TTS v3
 *
 * Fixes silent audio on Safari / macOS / Chrome / iPadOS / Android browsers:
 * 1. Properly tracks `ctx.state === "running"` before marking unlocked (never stalls in "suspended" or "interrupted").
 * 2. Registers a lightweight global capture unlocker (`pointerdown` + `keydown`) so even the user's
 *    very first physical keypress or touch tap produces audible crisp sound.
 * 3. Pre-generates tiny cached mono WAV Data-URI `<audio>` fallbacks (`HTMLAudioElement` pool)
 *    so tactile clicks still play even if WebAudio `AudioContext` is temporarily gated by autoplay policy.
 * 4. Tuned harmonic envelope (780Hz–2200Hz over 26–44ms) clearly audible on laptop & desktop speakers.
 */

export type KeyboardSoundProfile = "soft" | "mechanical" | "off";
export type KeySoundKind = "char" | "space" | "backspace" | "enter" | "modifier";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let globalUnlockInstalled = false;

const WAV_URI_CACHE: Partial<Record<string, string>> = {};

function buildWavDataUri(startHz: number, endHz: number, durationMs: number, gain: number): string {
  const sampleRate = 22050;
  const numSamples = Math.max(200, Math.floor((sampleRate * durationMs) / 1000));
  const dataBytes = numSamples * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let phase = 0;
  for (let i = 0; i < numSamples; i++) {
    const t = i / numSamples;
    const freq = startHz + (endHz - startHz) * t;
    phase += (2 * Math.PI * freq) / sampleRate;
    const env = Math.sin(Math.PI * t) * Math.exp(-3.4 * t);
    const click = i < 48 ? (Math.sin(i * 1.4) * 0.35 * (1 - i / 48)) : 0;
    const s = Math.max(-1, Math.min(1, (Math.sin(phase) * env + click) * gain));
    view.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }

  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(bin)}`;
}

function getFallbackWavUri(kind: KeySoundKind, profile: KeyboardSoundProfile): string | null {
  if (typeof btoa !== "function") return null;
  const key = `${profile}:${kind}`;
  if (!WAV_URI_CACHE[key]) {
    const isMech = profile === "mechanical";
    const startHz =
      kind === "space" ? (isMech ? 440 : 380) : kind === "backspace" ? 640 : isMech ? 980 : 760;
    const endHz = startHz * 0.42;
    const ms = kind === "space" ? 42 : isMech ? 34 : 26;
    const g = isMech ? 0.65 : 0.48;
    WAV_URI_CACHE[key] = buildWavDataUri(startHz, endHz, ms, g);
  }
  return WAV_URI_CACHE[key] || null;
}

function playFallbackWav(kind: KeySoundKind, profile: KeyboardSoundProfile, volume: number): void {
  if (typeof Audio === "undefined") return;
  try {
    const uri = getFallbackWavUri(kind, profile);
    if (!uri) return;
    const el = new Audio(uri);
    el.volume = Math.max(0.08, Math.min(1, volume));
    void el.play().catch(() => undefined);
  } catch {
    // ignore
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (!noiseBuffer && audioCtx) {
    try {
      const sampleRate = audioCtx.sampleRate;
      const len = Math.floor(sampleRate * 0.032);
      const buf = audioCtx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const decay = Math.exp(-i / (len * 0.28));
        data[i] = (Math.random() * 2 - 1) * decay;
      }
      noiseBuffer = buf;
    } catch {
      noiseBuffer = null;
    }
  }
  return audioCtx;
}

export function installGlobalAudioUnlock(): void {
  if (globalUnlockInstalled || typeof window === "undefined") return;
  globalUnlockInstalled = true;
  const onGesture = () => {
    unlockKeyboardAudio();
  };
  window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
  window.addEventListener("keydown", onGesture, { capture: true, passive: true });
}

/**
 * Call inside any touchstart / pointerdown / keydown gesture to wake suspended or interrupted AudioContext.
 */
export function unlockKeyboardAudio(): void {
  installGlobalAudioUnlock();
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state !== "running") {
      void ctx.resume().catch(() => undefined);
    }
    if (ctx.state === "running") {
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    }
  } catch {
    // ignore
  }
}

function triggerSynthesizedClick(
  ctx: AudioContext,
  kind: KeySoundKind,
  profile: KeyboardSoundProfile,
  volume: number
): void {
  const now = ctx.currentTime;
  const vol = Math.max(0.08, Math.min(1, volume));
  const masterGain = vol * (profile === "mechanical" ? 0.88 : 0.68);
  const jitter = 0.96 + Math.random() * 0.08;

  try {
    // 1. Crisp keycap transient click
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const centerFreq =
        kind === "space"
          ? profile === "mechanical" ? 1150 : 1450
          : kind === "backspace"
          ? 2200
          : kind === "enter" || kind === "modifier"
          ? 1750
          : profile === "mechanical" ? 2900 : 2350;
      filter.frequency.setValueAtTime(centerFreq * jitter, now);
      filter.Q.setValueAtTime(profile === "mechanical" ? 1.5 : 1.0, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(masterGain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (profile === "mechanical" ? 0.032 : 0.024));

      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    }

    // 2. Audible body resonance tuned for MacBook/Windows/Mobile speakers (550Hz–960Hz fundamental)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = profile === "mechanical" ? "triangle" : "sine";

    const startHz =
      kind === "space"
        ? 410 * jitter
        : kind === "backspace"
        ? 620 * jitter
        : kind === "enter"
        ? 480 * jitter
        : kind === "modifier"
        ? 540 * jitter
        : (profile === "mechanical" ? 860 : 720) * jitter;
    const endHz = startHz * 0.36;
    const dur = kind === "space" ? 0.046 : profile === "mechanical" ? 0.036 : 0.028;

    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, endHz), now + dur);

    oscGain.gain.setValueAtTime(masterGain * (kind === "space" ? 0.9 : 0.72), now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.008);
  } catch {
    playFallbackWav(kind, profile, volume);
  }
}

export function playKeyboardSound(
  kind: KeySoundKind,
  profile: KeyboardSoundProfile,
  volume = 0.78
): void {
  if (profile === "off" || volume <= 0.01) return;

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(kind === "space" || kind === "enter" ? 10 : 6);
    }
  } catch {
    // ignore
  }

  const ctx = getAudioContext();
  if (!ctx) {
    playFallbackWav(kind, profile, volume);
    return;
  }

  if (ctx.state !== "running") {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          triggerSynthesizedClick(ctx, kind, profile, volume);
        } else {
          playFallbackWav(kind, profile, volume);
        }
      })
      .catch(() => {
        playFallbackWav(kind, profile, volume);
      });
    return;
  }

  triggerSynthesizedClick(ctx, kind, profile, volume);
}

/**
 * Built-in Web Speech Synthesis helper so users can hear words / sentences read aloud on Web too.
 */
export function speakKeyboardTextWeb(text: string, rate = 1.0): boolean {
  const clean = text.trim();
  if (!clean || typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    const hasMyanmar = /[\u1000-\u109F]/.test(clean);
    utter.lang = hasMyanmar ? "my-MM" : "en-US";
    utter.rate = Math.max(0.65, Math.min(1.5, rate));
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
