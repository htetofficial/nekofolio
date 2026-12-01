/**
 * Neko Multilingual Keyboard — Tactile Web Audio Sound Synthesizer
 *
 * Zero external MP3/WAV fetches — 100% offline, < 5ms latency, Safari/iPadOS safe.
 * Synthesizes realistic, subtle tactile key clicks with distinct profiles for:
 * - Regular character keys (organic ±4% micro-pitch variation so rapid typing sounds real!)
 * - Spacebar (warmer, deeper thock)
 * - Backspace (crisp short dampened tick)
 * - Enter / Shift / Modifier keys (distinct solid click)
 */

export type KeyboardSoundProfile = "soft" | "mechanical" | "off";
export type KeySoundKind = "char" | "space" | "backspace" | "enter" | "modifier";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudioContext(): AudioContext | null {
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
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  if (!noiseBuffer && audioCtx) {
    try {
      const sampleRate = audioCtx.sampleRate;
      const len = Math.floor(sampleRate * 0.025); // 25ms crisp noise transient
      const buf = audioCtx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Exponentially decaying white noise burst
        const decay = Math.exp(-i / (len * 0.22));
        data[i] = (Math.random() * 2 - 1) * decay;
      }
      noiseBuffer = buf;
    } catch {
      noiseBuffer = null;
    }
  }
  return audioCtx;
}

export function playKeyboardSound(
  kind: KeySoundKind,
  profile: KeyboardSoundProfile,
  volume = 0.55
): void {
  if (profile === "off" || volume <= 0.01) return;

  // Optional gentle haptic pulse on Android touch devices (ignored silently on Safari/Desktop)
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(kind === "space" || kind === "enter" ? 10 : 6);
    }
  } catch {
    // ignore
  }

  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const masterGain = Math.max(0.02, Math.min(1, volume)) * (profile === "mechanical" ? 0.34 : 0.22);
  const jitter = 0.96 + Math.random() * 0.08;

  try {
    // 1. Short crisp noise transient (keycap strike)
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const centerFreq =
        kind === "space"
          ? profile === "mechanical" ? 950 : 1200
          : kind === "backspace"
          ? 1850
          : kind === "enter" || kind === "modifier"
          ? 1500
          : profile === "mechanical" ? 2600 : 2150;
      filter.frequency.setValueAtTime(centerFreq * jitter, now);
      filter.Q.setValueAtTime(profile === "mechanical" ? 2.4 : 1.5, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(masterGain, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (profile === "mechanical" ? 0.022 : 0.015));

      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    }

    // 2. Low-end body thock oscillator (makes Spacebar & Mechanical switches feel physical!)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = profile === "mechanical" ? "triangle" : "sine";
    const startHz =
      kind === "space"
        ? 190 * jitter
        : kind === "backspace"
        ? 290 * jitter
        : kind === "enter"
        ? 230 * jitter
        : kind === "modifier"
        ? 260 * jitter
        : (profile === "mechanical" ? 360 : 310) * jitter;
    const endHz = startHz * 0.38;
    const dur = kind === "space" ? 0.036 : profile === "mechanical" ? 0.028 : 0.019;

    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(45, endHz), now + dur);

    oscGain.gain.setValueAtTime(masterGain * (kind === "space" ? 1.15 : 0.72), now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.004);
  } catch {
    // Never break typing if audio fails
  }
}
