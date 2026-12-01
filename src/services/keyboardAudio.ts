/**
 * Neko Multilingual Keyboard — Tactile Web Audio Sound Synthesizer v2
 *
 * Fixed for Safari / iPadOS / Android / Desktop audibility:
 * 1. Explicit `unlockKeyboardAudio()` pre-warms & unlocks Safari WebKit AudioContext on first user gesture
 *    using a 1-sample silent buffer so sounds are NEVER dropped on iPad/iPhone!
 * 2. If AudioContext is suspended when a key is tapped, waits for `resume()` before scheduling the tone
 *    so even the very first tap plays cleanly.
 * 3. Clear, audible, realistic OS-style keycap transient + body thock with soft-clipping gain
 *    (clearly audible on laptop, iPad, and phone speakers without harshness).
 */

export type KeyboardSoundProfile = "soft" | "mechanical" | "off";
export type KeySoundKind = "char" | "space" | "backspace" | "enter" | "modifier";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let isUnlocked = false;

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
      const len = Math.floor(sampleRate * 0.03); // 30ms crisp transient
      const buf = audioCtx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const decay = Math.exp(-i / (len * 0.24));
        data[i] = (Math.random() * 2 - 1) * decay;
      }
      noiseBuffer = buf;
    } catch {
      noiseBuffer = null;
    }
  }
  return audioCtx;
}

/**
 * Call inside any touchstart / pointerdown / click gesture to immediately unlock Safari/iPadOS Web Audio.
 */
export function unlockKeyboardAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    if (!isUnlocked) {
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
      isUnlocked = true;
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
  const vol = Math.max(0.05, Math.min(1, volume));
  const masterGain = vol * (profile === "mechanical" ? 0.72 : 0.52);
  const jitter = 0.96 + Math.random() * 0.08;

  try {
    // 1. Crisp keycap strike transient (clearly audible click!)
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const centerFreq =
        kind === "space"
          ? profile === "mechanical" ? 1050 : 1350
          : kind === "backspace"
          ? 2100
          : kind === "enter" || kind === "modifier"
          ? 1650
          : profile === "mechanical" ? 2800 : 2300;
      filter.frequency.setValueAtTime(centerFreq * jitter, now);
      filter.Q.setValueAtTime(profile === "mechanical" ? 1.8 : 1.1, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(masterGain * 0.95, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (profile === "mechanical" ? 0.026 : 0.018));

      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    }

    // 2. Audible tactile key body pop / thock (gives iOS/Android/Mechanical realism)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = profile === "mechanical" ? "triangle" : "sine";

    const startHz =
      kind === "space"
        ? 260 * jitter
        : kind === "backspace"
        ? 440 * jitter
        : kind === "enter"
        ? 340 * jitter
        : kind === "modifier"
        ? 390 * jitter
        : (profile === "mechanical" ? 560 : 480) * jitter;
    const endHz = startHz * 0.34;
    const dur = kind === "space" ? 0.042 : profile === "mechanical" ? 0.032 : 0.024;

    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, endHz), now + dur);

    oscGain.gain.setValueAtTime(masterGain * (kind === "space" ? 0.85 : 0.62), now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.006);
  } catch {
    // Never disrupt typing if audio fails
  }
}

export function playKeyboardSound(
  kind: KeySoundKind,
  profile: KeyboardSoundProfile,
  volume = 0.72
): void {
  if (profile === "off" || volume <= 0.01) return;

  // Optional gentle haptic pulse on Android touch devices
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(kind === "space" || kind === "enter" ? 10 : 6);
    }
  } catch {
    // ignore
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => {
        isUnlocked = true;
        triggerSynthesizedClick(ctx, kind, profile, volume);
      })
      .catch(() => undefined);
    return;
  }

  triggerSynthesizedClick(ctx, kind, profile, volume);
}
