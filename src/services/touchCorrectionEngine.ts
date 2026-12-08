/**
 * Neko Adaptive Touch Correction Engine
 *
 * Reduces accidental adjacent-key misses cleanly on touchscreens & trackpads:
 *  - Learns subtle per-key normalized `(dx, dy)` tap-center drift via exponential moving average
 *    (strictly paused during Incognito Mode and Password/Sensitive fields!).
 *  - Maps physical QWERTY & Myanmar-3 horizontal/vertical key neighbors so single-key
 *    slips inside typos can be rescued alongside corpus dictionary verification.
 */

const TOUCH_PROFILE_STORAGE_KEY = "nekofolio_adaptive_touch_v1";

export interface KeyTouchStats {
  count: number;
  dx: number; // Normalized [-0.5 .. +0.5] offset from key center X
  dy: number; // Normalized [-0.5 .. +0.5] offset from key center Y
}

export type TouchCalibrationMap = Record<string, KeyTouchStats>;

const QWERTY_NEIGHBORS: Record<string, string[]> = {
  q: ["w", "a", "1", "2"],
  w: ["q", "e", "a", "s", "2", "3"],
  e: ["w", "r", "s", "d", "3", "4"],
  r: ["e", "t", "d", "f", "4", "5"],
  t: ["r", "y", "f", "g", "5", "6"],
  y: ["t", "u", "g", "h", "6", "7"],
  u: ["y", "i", "h", "j", "7", "8"],
  i: ["u", "o", "j", "k", "8", "9"],
  o: ["i", "p", "k", "l", "9", "0"],
  p: ["o", "l", "0"],
  a: ["q", "w", "s", "z"],
  s: ["a", "w", "e", "d", "z", "x"],
  d: ["s", "e", "r", "f", "x", "c"],
  f: ["d", "r", "t", "g", "c", "v"],
  g: ["f", "t", "y", "h", "v", "b"],
  h: ["g", "y", "u", "j", "b", "n"],
  j: ["h", "u", "i", "k", "n", "m"],
  k: ["j", "i", "o", "l", "m"],
  l: ["k", "o", "p"],
  z: ["a", "s", "x"],
  x: ["z", "s", "d", "c"],
  c: ["x", "d", "f", "v"],
  v: ["c", "f", "g", "b"],
  b: ["v", "g", "h", "n"],
  n: ["b", "h", "j", "m"],
  m: ["n", "j", "k"],
};

const MYANMAR_CONFUSABLE_NEIGHBORS: Record<string, string[]> = {
  "က": ["ခ", "ဆ", "တ"],
  "ခ": ["က", "ဂ"],
  "စ": ["ဆ", "ဇ", "ဝ"],
  "ဆ": ["စ", "ဇ"],
  "တ": ["ထ", "န", "က"],
  "ထ": ["တ", "ဒ"],
  "န": ["မ", "တ", "ည"],
  "ပ": ["ဖ", "ဗ", "ဘ"],
  "ဖ": ["ပ", "ဗ"],
  "မ": ["န", "ဘ", "ယ"],
  "ယ": ["ရ", "မ", "လ"],
  "ရ": ["ယ", "လ"],
  "လ": ["ဝ", "ယ", "ဟ"],
  "ဝ": ["လ", "သ"],
  "သ": ["ဟ", "ဝ", "ဿ"],
  "ာ": ["ါ", "ိ", "ီ"],
  "ါ": ["ာ"],
  "ိ": ["ီ", "ု", "ာ"],
  "ီ": ["ိ", "ူ"],
  "ု": ["ူ", "ိ"],
  "ူ": ["ု", "ီ"],
  "ျ": ["ြ", "ွ", "ှ"],
  "ြ": ["ျ", "ွ"],
  "်": ["့", "း", "္"],
  "့": ["်", "း"],
  "း": ["့", "်"],
};

export function loadTouchCalibration(): TouchCalibrationMap {
  try {
    const raw = localStorage.getItem(TOUCH_PROFILE_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as TouchCalibrationMap;
  } catch {
    return {};
  }
}

export function saveTouchCalibration(map: TouchCalibrationMap): void {
  try {
    localStorage.setItem(TOUCH_PROFILE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function resetTouchCalibration(): void {
  try {
    localStorage.removeItem(TOUCH_PROFILE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Records a user's tap normalized position relative to key center.
 * Uses bounded EMA so recent typing style adapts smoothly without drifting wildly.
 */
export function recordKeyTapDelta(
  currentMap: TouchCalibrationMap,
  keyCode: string,
  normDx: number,
  normDy: number
): TouchCalibrationMap {
  if (!keyCode || Number.isNaN(normDx) || Number.isNaN(normDy)) return currentMap;
  const clampedDx = Math.max(-0.45, Math.min(0.45, normDx));
  const clampedDy = Math.max(-0.45, Math.min(0.45, normDy));
  const prev = currentMap[keyCode];
  const alpha = 0.22;
  const nextStats: KeyTouchStats = prev
    ? {
        count: prev.count + 1,
        dx: Number((prev.dx * (1 - alpha) + clampedDx * alpha).toFixed(3)),
        dy: Number((prev.dy * (1 - alpha) + clampedDy * alpha).toFixed(3)),
      }
    : {
        count: 1,
        dx: Number(clampedDx.toFixed(3)),
        dy: Number(clampedDy.toFixed(3)),
      };
  return {
    ...currentMap,
    [keyCode]: nextStats,
  };
}

/**
 * Resolves candidate key specs sorted by closeness to the user's calibrated tap trajectory.
 * Helps gently nudge a boundary tap when a finger routinely drifts slightly left/right.
 */
export function resolveTouchCorrectedChar(
  primaryChar: string,
  normDx: number,
  neighborsOnRow: { leftChar?: string; rightChar?: string },
  calibrated?: KeyTouchStats
): { char: string; adjustedFrom?: string } {
  const effectiveDx = normDx - (calibrated && calibrated.count >= 4 ? calibrated.dx * 0.5 : 0);
  // Only rescue genuine extreme edge strikes (> 41% off center) where user's finger hit the seam
  if (effectiveDx < -0.42 && neighborsOnRow.leftChar) {
    return { char: neighborsOnRow.leftChar, adjustedFrom: primaryChar };
  }
  if (effectiveDx > 0.42 && neighborsOnRow.rightChar) {
    return { char: neighborsOnRow.rightChar, adjustedFrom: primaryChar };
  }
  return { char: primaryChar };
}

/**
 * Generates likely adjacent-key 1-character typo variants (for worker / candidate fallback).
 */
export function getAdjacentCharVariants(token: string, maxVariants = 18): string[] {
  if (!token || token.length < 2 || token.length > 16) return [];
  const out: string[] = [];
  const seen = new Set<string>([token]);

  for (let i = 0; i < token.length && out.length < maxVariants; i++) {
    const ch = token[i];
    const lower = ch.toLowerCase();
    const isUpper = ch !== lower && ch === ch.toUpperCase();
    const pool = QWERTY_NEIGHBORS[lower] || MYANMAR_CONFUSABLE_NEIGHBORS[ch];
    if (!pool) continue;
    for (const repl of pool) {
      const styled = isUpper ? repl.toUpperCase() : repl;
      const cand = token.slice(0, i) + styled + token.slice(i + 1);
      if (!seen.has(cand)) {
        seen.add(cand);
        out.push(cand);
        if (out.length >= maxVariants) break;
      }
    }
  }
  return out;
}
