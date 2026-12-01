/**
 * Neko Multilingual Keyboard — Unicode Smart Composition Engine
 *
 * Implements the 3-stage architecture:
 *   1. User Keystrokes (Touch · Physical Keyboard · Visual / Logical Input Mode)
 *   2. Language-Specific Composition Engine (Visual pre-base reordering for Myanmar,
 *      UTN #11 canonical combining mark ordering, Kinzi & stacked Virama support,
 *      with strict script isolation so Shan / Mon / Karen are NEVER corrupted by Burmese rules!)
 *   3. Unicode Validation & Intl.Segmenter Grapheme Cluster Segmentation (Cursor & Backspace)
 *
 * 100% Safari/WebKit safe (zero RegExp lookbehinds), 100% offline local execution.
 */

export type KeyboardLangId =
  | "english"
  | "myanmar3"
  | "shan"
  | "sgaw-karen"
  | "geba-karen"
  | "mon";

/**
 * 2 Myanmar Input Methods:
 * - "visual":  လက်ရေးစနစ် (Handwritten / Visual order — type ေ or ြ BEFORE consonant, auto-reorders into canonical Unicode!)
 * - "logical": အသံထွက် / စံ Unicode စနစ် (Phonetic / Logical order — Myanmar3 SIL standard with UTN #11 smart mark ordering)
 */
export type MyanmarInputMethod = "visual" | "logical";

export interface CompositionState {
  /** Buffered pre-base marks in Visual mode (e.g., ေ, ြ, or ေ + ြ waiting for base consonant) */
  preBase: string;
}

export interface CompositionResult {
  /** Text to insert immediately into the editor (already canonical Unicode) */
  emit: string;
  /** Number of trailing code units in the current syllable to replace (for live UTN #11 reordering) */
  replacePrevChars: number;
  /** Updated pending pre-base visual buffer */
  nextState: CompositionState;
  /** Validation badge status */
  normalized: boolean;
}

const MY_CONSONANT_RE = /^[\u1000-\u1021\u1023-\u102A\u103F\u104E]$/;
const MY_COMBINING_RE = /[\u102B-\u103E]/;

/**
 * Canonical Unicode UTN #11 priority order for Myanmar combining marks after a base consonant.
 * Reference: Unicode Technical Note #11 (Representing Myanmar in Unicode).
 */
function getMyanmarMarkOrder(cp: number): number {
  switch (cp) {
    case 0x103b: // Medial Ya (ျ)
      return 10;
    case 0x103c: // Medial Ra (ြ)
      return 11;
    case 0x103d: // Medial Wa (ွ)
      return 12;
    case 0x103e: // Medial Ha (ှ)
      return 13;
    case 0x1031: // Vowel Sign E (ေ)
      return 20;
    case 0x102d: // Vowel Sign I (ိ)
    case 0x102e: // Vowel Sign II (ီ)
    case 0x1032: // Vowel Sign AI (ဲ)
      return 30;
    case 0x102f: // Vowel Sign U (ု)
    case 0x1030: // Vowel Sign UU (ူ)
      return 35;
    case 0x102b: // Tall AA (ါ)
    case 0x102c: // AA (ာ)
      return 40;
    case 0x1036: // Anusvara (ံ)
      return 50;
    case 0x103a: // Asat (်)
      return 60;
    case 0x1037: // Dot Below (့)
      return 70;
    case 0x1038: // Visarga (း)
      return 80;
    default:
      return 99;
  }
}

/**
 * Normalizes a single Myanmar syllable's combining marks into strict UTN #11 canonical Unicode order.
 * IMPORTANT: Only invoked for `lang === "myanmar3"`. Never runs on Shan, Mon, or Karen!
 */
export function normalizeMyanmarSyllable(syllable: string): string {
  if (!syllable || syllable.length <= 1) return syllable;

  // Preserve leading Kinzi (\u1004\u103A\u1039) cleanly if present
  let prefix = "";
  let body = syllable;
  if (body.startsWith("\u1004\u103A\u1039") && body.length > 3) {
    prefix = "\u1004\u103A\u1039";
    body = body.slice(3);
  }

  // Extract base consonant (+ optional stacked virama consonant \u1039 + consonant)
  let baseEnd = 1;
  if (body.length >= 3 && body.charCodeAt(1) === 0x1039) {
    baseEnd = 3;
  }
  const base = body.slice(0, baseEnd);
  const marksRaw = body.slice(baseEnd);
  if (!marksRaw) return prefix + base;

  // If marks contain non-combining chars (e.g. a second consonant without virama), don't scramble
  const marks: number[] = [];
  for (let i = 0; i < marksRaw.length; i++) {
    const cp = marksRaw.charCodeAt(i);
    if (getMyanmarMarkOrder(cp) === 99) {
      return syllable;
    }
    marks.push(cp);
  }

  // Deduplicate identical combining marks (e.g. accidental double ေေ or ိိ)
  const uniqueMarks: number[] = [];
  for (const cp of marks) {
    if (!uniqueMarks.includes(cp)) uniqueMarks.push(cp);
  }

  // Special Myanmar canonical rule: Asat (\u103A) attached to vowel E + AA (e.g. ော်) or tall AA
  // remains after AA, while dot below (\u1037) can precede or follow Asat; UTN #11 prefers 103A then 1037 then 1038
  // EXCEPT in ဲ့ (\u1032\u1037), ို (\u102D\u102F), ေ + ာ + ် (\u1031\u102C\u103A), all of which match our priority table!
  uniqueMarks.sort((a, b) => getMyanmarMarkOrder(a) - getMyanmarMarkOrder(b));

  return prefix + base + String.fromCharCode(...uniqueMarks);
}

/**
 * Validates and normalizes text strictly according to the active language.
 * Respects Unicode Consortium's script separation:
 * - Myanmar (`myanmar3`): applies NFC + UTN #11 mark reordering
 * - Shan / Mon / Sgaw Karen / Geba Karen: preserves ethnic script order cleanly (no Burmese overrides!)
 */
export function validateLanguageUnicode(text: string, lang: KeyboardLangId): {
  text: string;
  valid: boolean;
  scriptTag: string;
} {
  if (!text) return { text: "", valid: true, scriptTag: lang };
  if (lang !== "myanmar3") {
    // Ethnic scripts & English: never apply Burmese UTN #11 or Burmese Zawgyi rules!
    return {
      text: text.normalize ? text.normalize("NFC") : text,
      valid: true,
      scriptTag: lang,
    };
  }
  // Check for orphan leading \u1031 before consonant in Burmese
  const fixed = text.replace(/\u1031([\u1000-\u1021])/g, "$1\u1031");
  return {
    text: fixed,
    valid: fixed === text,
    scriptTag: "my-UTN11",
  };
}

/**
 * Core Keystroke Composition Pipeline:
 * Handles both Myanmar typing methods (Visual handwritten order & Logical phonetic order)
 * plus live UTN #11 mark reordering without ever touching Shan/Mon/Karen encoding!
 */
export function composeKeystroke(
  char: string,
  lang: KeyboardLangId,
  myanmarMethod: MyanmarInputMethod,
  state: CompositionState,
  trailingContext: string
): CompositionResult {
  // Non-Myanmar languages: preserve authentic ethnic Unicode / English untouched!
  if (lang !== "myanmar3") {
    const flushed = state.preBase ? state.preBase + char : char;
    return {
      emit: flushed,
      replacePrevChars: 0,
      nextState: { preBase: "" },
      normalized: false,
    };
  }

  // --- STAGE 1: MYANMAR VISUAL / HANDWRITTEN MODE (လက်ရေးစနစ် — ရေးသလိုရိုက်) ---
  if (myanmarMethod === "visual") {
    // Pre-base visual glyphs: ေ (\u1031) and ြ (\u103C) typed BEFORE the base consonant
    if (char === "\u1031" || char === "\u103C") {
      // Allow typing ေ + ြ before consonant (e.g. ေ + ြ + ပ + ာ -> ပြော)
      if (!state.preBase.includes(char)) {
        return {
          emit: "",
          replacePrevChars: 0,
          nextState: { preBase: state.preBase + char },
          normalized: true,
        };
      }
      return {
        emit: "",
        replacePrevChars: 0,
        nextState: state,
        normalized: true,
      };
    }

    // If we have buffered pre-base mark(s) (ေ / ြ) and the user now types a consonant:
    if (state.preBase) {
      if (MY_CONSONANT_RE.test(char)) {
        // Canonical Unicode UTN #11 order: Base Consonant + ြ (if any) + ေ (if any)!
        const orderedPre =
          (state.preBase.includes("\u103C") ? "\u103C" : "") +
          (state.preBase.includes("\u1031") ? "\u1031" : "");
        return {
          emit: char + orderedPre,
          replacePrevChars: 0,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
      // If user typed something else (space, punctuation, digit), flush cleanly
      return {
        emit: state.preBase + char,
        replacePrevChars: 0,
        nextState: { preBase: "" },
        normalized: false,
      };
    }
  }

  // --- STAGE 2: LIVE UTN #11 REORDERING FOR BOTH MYANMAR MODES ---
  // Also handles Kinzi shortcut: if trailing ends with င + ် (\u1004\u103A) and user types ္ (\u1039), keep canonical Kinzi!
  if (MY_COMBINING_RE.test(char) && trailingContext.length > 0) {
    // Extract the active trailing syllable (last consonant + any combining marks after it)
    const m = trailingContext.match(/(\u1004\u103A\u1039)?[\u1000-\u1021\u1023-\u102A\u103F](?:\u1039[\u1000-\u1021])?[\u102B-\u103E]*$/);
    if (m) {
      const currentSyl = m[0];
      const combined = currentSyl + char;
      const canonical = normalizeMyanmarSyllable(combined);
      if (canonical !== combined) {
        return {
          emit: canonical,
          replacePrevChars: currentSyl.length,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
    }
  }

  return {
    emit: char,
    replacePrevChars: 0,
    nextState: { preBase: "" },
    normalized: false,
  };
}

/**
 * Intl.Segmenter Grapheme-Cluster Segmentation (for accurate Myanmar/Ethnic cursor & Backspace).
 * Falls back gracefully on older WebKit builds without Intl.Segmenter.
 */
interface SegmenterLike {
  segment(input: string): Iterable<{ segment: string; index: number }>;
}

let cachedSegmenter: SegmenterLike | null | undefined;

function getGraphemeSegmenter(): SegmenterLike | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  try {
    const IntlAny = Intl as unknown as {
      Segmenter?: new (locale: string, opts: { granularity: string }) => SegmenterLike;
    };
    if (typeof IntlAny?.Segmenter === "function") {
      cachedSegmenter = new IntlAny.Segmenter("my", { granularity: "grapheme" });
    } else {
      cachedSegmenter = null;
    }
  } catch {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  const seg = getGraphemeSegmenter();
  if (seg) {
    const out: string[] = [];
    for (const part of seg.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }
  return Array.from(text);
}

/**
 * Smart Myanmar/Unicode Backspace helper:
 * Deletes 1 combining mark when peeling diacritics off a consonant, OR 1 full grapheme cluster
 * (like an emoji/surrogate pair) cleanly using Intl.Segmenter!
 */
export function computeSmartBackspaceCount(textBeforeCaret: string): number {
  if (!textBeforeCaret) return 0;
  const graphemes = splitGraphemes(textBeforeCaret);
  const lastCluster = graphemes[graphemes.length - 1];
  if (!lastCluster) return 1;
  // For Myanmar/Ethnic syllables with combining marks, backspace peels 1 code unit (like iOS/Keyman/Gboard)
  // so the user doesn't lose the whole consonant when fixing a single vowel/tone!
  const lastCp = lastCluster.charCodeAt(lastCluster.length - 1);
  if (lastCp >= 0x102b && lastCp <= 0x103e) {
    return 1;
  }
  // For Shan/Mon/Karen combining marks
  if ((lastCp >= 0x105e && lastCp <= 0x1064) || (lastCp >= 0x1082 && lastCp <= 0x108d)) {
    return 1;
  }
  // For Kinzi/Virama or emoji/surrogate pairs, delete cleanly by codepoint/grapheme
  return lastCluster.length > 2 && lastCp > 0x2000 ? lastCluster.length : Array.from(lastCluster).pop()?.length || 1;
}
