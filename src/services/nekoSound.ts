export type NekoSoundEvent =
  | "pet"
  | "greet"
  | "wake"
  | "celebrate"
  | "save"
  | "cute"
  | "surprise"
  | "curious";

export interface NekoClipMeta {
  id: string;
  file: string;
  label: string;
  durationSec: number;
  events: NekoSoundEvent[];
}

export const NEKO_SOUND_CLIPS: NekoClipMeta[] = [
  { id: "neko-greet", file: "/sounds/neko/neko-greet.mp3", label: "Nyaa~ (Greet)", durationSec: 0.92, events: ["greet", "pet"] },
  { id: "neko-soft", file: "/sounds/neko/neko-soft.mp3", label: "Nyaa~ (Soft)", durationSec: 0.88, events: ["pet", "save", "wake"] },
  { id: "neko-cozy", file: "/sounds/neko/neko-cozy.mp3", label: "Nyaa~ (Cozy)", durationSec: 1.08, events: ["pet", "greet"] },
  { id: "neko-curious", file: "/sounds/neko/neko-curious.mp3", label: "Nyaa? (Curious)", durationSec: 0.88, events: ["curious"] },
  { id: "neko-chirp", file: "/sounds/neko/neko-chirp.mp3", label: "Nya! (Chirp)", durationSec: 0.8, events: ["cute", "pet"] },
  { id: "neko-triple-soft", file: "/sounds/neko/neko-triple-soft.mp3", label: "Nyaa nyaa nyaa~", durationSec: 1.76, events: ["pet", "celebrate"] },
  { id: "neko-sweet", file: "/sounds/neko/neko-sweet.mp3", label: "Nyaaa~ (Sweet)", durationSec: 1.04, events: ["pet", "greet"] },
  { id: "neko-giggle", file: "/sounds/neko/neko-giggle.mp3", label: "Nyaa~ *giggle*", durationSec: 1.76, events: ["pet", "surprise"] },
  { id: "neko-playful", file: "/sounds/neko/neko-playful.mp3", label: "Nya-nya-nyaa~", durationSec: 1.34, events: ["celebrate", "surprise"] },
  { id: "neko-dreamy", file: "/sounds/neko/neko-dreamy.mp3", label: "Nyaa~ (Dreamy)", durationSec: 1.04, events: ["greet", "wake"] },
  { id: "neko-happy", file: "/sounds/neko/neko-happy.mp3", label: "Nyaa! (Happy)", durationSec: 0.92, events: ["save", "celebrate"] },
  { id: "neko-pop", file: "/sounds/neko/neko-pop.mp3", label: "Nya! (Quick Pop)", durationSec: 0.46, events: ["cute"] },
  { id: "neko-stretch", file: "/sounds/neko/neko-stretch.mp3", label: "Nyaaa~ (Stretch)", durationSec: 1.06, events: ["wake", "pet"] },
  { id: "neko-celebrate", file: "/sounds/neko/neko-celebrate.mp3", label: "Nyaa nyaa nyaa! (Celebrate)", durationSec: 1.72, events: ["celebrate"] },
];

export interface NekoSoundPrefs {
  enabled: boolean;
  volume: number; // 0..1
  zenMode: boolean;
}

const prefs: NekoSoundPrefs = {
  enabled: true,
  volume: 0.58,
  zenMode: false,
};

const EVENT_VOLUME_SCALE: Record<NekoSoundEvent, number> = {
  pet: 1.0,
  greet: 0.95,
  wake: 0.85,
  celebrate: 1.0,
  save: 0.72,
  cute: 0.75,
  surprise: 0.95,
  curious: 0.78,
};

const audioCache = new Map<string, HTMLAudioElement>();
let activeAudio: HTMLAudioElement | null = null;
let lastPlayedAt = 0;
const lastClipByEvent = new Map<NekoSoundEvent, string>();

export function syncNekoSoundPrefs(patch: Partial<NekoSoundPrefs>): void {
  if (typeof patch.enabled === "boolean") prefs.enabled = patch.enabled;
  if (typeof patch.volume === "number" && Number.isFinite(patch.volume)) {
    prefs.volume = Math.max(0, Math.min(1, patch.volume));
  }
  if (typeof patch.zenMode === "boolean") prefs.zenMode = patch.zenMode;
  if (!prefs.enabled) {
    stopNekoSound();
  }
}

export function getNekoSoundPrefs(): NekoSoundPrefs {
  return { ...prefs };
}

export function pickNekoClipForEvent(event: NekoSoundEvent): NekoClipMeta {
  const matching = NEKO_SOUND_CLIPS.filter((c) => c.events.includes(event));
  const pool = matching.length > 0 ? matching : NEKO_SOUND_CLIPS;
  if (pool.length === 1) return pool[0];
  const prevId = lastClipByEvent.get(event);
  const candidates = pool.filter((c) => c.id !== prevId);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
  lastClipByEvent.set(event, chosen.id);
  return chosen;
}

export function stopNekoSound(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
}

export function playNekoSound(
  event: NekoSoundEvent,
  options?: {
    force?: boolean;
    clipId?: string;
    minGapMs?: number;
  }
): NekoClipMeta | null {
  if (!options?.force) {
    if (!prefs.enabled || prefs.volume <= 0.01) return null;
    if (prefs.zenMode) return null;
  }

  const now = Date.now();
  const minGap = options?.minGapMs ?? (event === "pet" || event === "greet" ? 160 : 520);
  if (!options?.force && now - lastPlayedAt < minGap) {
    return null;
  }

  const clip =
    (options?.clipId && NEKO_SOUND_CLIPS.find((c) => c.id === options.clipId)) ||
    pickNekoClipForEvent(event);

  lastPlayedAt = now;

  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return clip;
  }

  try {
    let audio = audioCache.get(clip.id);
    if (!audio) {
      const base = (
        (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || "/"
      ).replace(/\/?$/, "/");
      const resolvedUrl = `${base}${clip.file.replace(/^\/+/, "")}`;
      audio = new Audio(resolvedUrl);
      audio.preload = "auto";
      audioCache.set(clip.id, audio);
    }

    if (activeAudio && activeAudio !== audio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    }

    const volScale = EVENT_VOLUME_SCALE[event] ?? 0.9;
    const baseVol = options?.force ? Math.max(0.45, prefs.volume) : prefs.volume;
    audio.volume = Math.max(0, Math.min(1, baseVol * volScale));
    audio.currentTime = 0;
    activeAudio = audio;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Gracefully ignore autoplay blocks prior to user gesture
      });
    }
  } catch {
    // Gracefully ignore non-browser audio errors
  }

  return clip;
}
