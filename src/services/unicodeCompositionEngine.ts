/**
 * Neko Multilingual Keyboard — Unicode Smart Composition Engine
 *
 * Implements the 3-stage architecture:
 *   1. User Keystrokes (Touch · Physical Keyboard · Visual / Logical Input Mode)
 *   2. Language-Specific Composition Engine:
 *      - Logical mode (စံ Unicode / အသံထွက် — default):
 *          * အ + ေ + ာ + င + ်  =>  အောင်  (\u1021\u1031\u102C\u1004\u103A)
 *          * မ + ြ + င + ်       =>  မြင်    (\u1019\u103C\u1004\u103A)
 *          * Auto-fixes accidental visual order!
 *            ေ + အ + ာ + င + ်  =>  အောင်  (\u1021\u1031\u102C\u1004\u103A)
 *            ြ + မ + င + ်       =>  မြင်    (\u1019\u103C\u1004\u103A)
 *            ေ + ြ + ပ + ာ       =>  ပြော    (\u1015\u103C\u1031\u102C)
 *            မင်း + ေ + အ + ာ + င + ် => မင်းအောင် (even mid-sentence with no space!)
 *      - Visual mode (လက်ရေးစနစ် — ရေးသလိုရိုက်):
 *          * Type ေ or ြ before the consonant (buffers ေ◌ / ေြ◌ and emits canonical Unicode when consonant is tapped)
 *      - Strict script isolation: Shan / Mon / Karen are NEVER modified by Burmese UTN #11 rules!
 *   3. Unicode Validation & Intl.Segmenter Grapheme Cluster Segmentation (Cursor & Backspace)
 *
 * 100% Safari/WebKit safe (zero RegExp lookbehinds), 100% offline local execution.
 */

export type KeyboardLangId =
  | "english"
  | "myanmar3"
  | "pali"
  | "roman-pali"
  | "shan"
  | "sgaw-karen"
  | "geba-karen"
  | "mon";

export type MyanmarInputMethod = "logical" | "visual";

export interface CompositionState {
  /** Buffered pre-base marks in Visual mode (e.g., ေ, ြ, or ေ + ြ waiting for base consonant) */
  preBase: string;
}

export interface CompositionResult {
  /** Text to insert immediately into the editor (already canonical Unicode) */
  emit: string;
  /** Number of trailing code units in the current syllable to replace (for live UTN #11 / visual auto-fix) */
  replacePrevChars: number;
  /** Updated pending pre-base visual buffer */
  nextState: CompositionState;
  /** True when the engine normalized or auto-corrected order */
  normalized: boolean;
}

const MY_CONSONANT_RE = /^[\u1000-\u1021\u1023-\u102A\u103F\u104E]$/;
const MY_COMBINING_RE = /[\u102B-\u103E]/;

/**
 * Canonical Unicode UTN #11 priority order for Myanmar combining marks after a base consonant.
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

  let prefix = "";
  let body = syllable;
  if (body.startsWith("\u1004\u103A\u1039") && body.length > 3) {
    prefix = "\u1004\u103A\u1039";
    body = body.slice(3);
  }

  let baseEnd = 1;
  if (body.length >= 3 && body.charCodeAt(1) === 0x1039) {
    baseEnd = 3;
  }
  const base = body.slice(0, baseEnd);
  const marksRaw = body.slice(baseEnd);
  if (!marksRaw) return prefix + base;

  const marks: number[] = [];
  for (let i = 0; i < marksRaw.length; i++) {
    const cp = marksRaw.charCodeAt(i);
    if (getMyanmarMarkOrder(cp) === 99) {
      return syllable;
    }
    marks.push(cp);
  }

  const uniqueMarks: number[] = [];
  for (const cp of marks) {
    if (!uniqueMarks.includes(cp)) uniqueMarks.push(cp);
  }

  uniqueMarks.sort((a, b) => getMyanmarMarkOrder(a) - getMyanmarMarkOrder(b));
  return prefix + base + String.fromCharCode(...uniqueMarks);
}

/**
 * Checks if `trailingContext` ends with an unfinished base consonant (plus optional medials)
 * that can legitimately accept a logical-order `ေ` or `ြ`.
 * Examples:
 * - "အ" -> true (so အ + ေ -> အေ -> အောင်!)
 * - "မ" -> true (so မ + ြ -> မြ -> မြင်!)
 * - "ပြ" -> true for ေ (so ပ + ြ + ေ + ာ -> ပြော!)
 * - "" or " " or "မင်း" or "အောင်" or "စာ" -> false (so typing ေ now is visual pre-base for the NEXT consonant!)
 */
function canTrailingAcceptPreBaseMark(trailingContext: string, mark: "\u1031" | "\u103C"): boolean {
  if (!trailingContext) return false;
  if (mark === "\u103C") {
    // Medial Ra (ြ) in Burmese ONLY attaches to consonants that legally take ြ:
    // က ခ ဂ င ပ ဖ ဗ ဘ မ သ (never after အ, တ, န, စ, လ, ဝ, vowels, asat, or tones!)
    // So typing e.g. အ + ြ + မ + င + ် or အောင် + ြ + မ + င + ် cleanly buffers ြ for မ => မြင်!
    return /[\u1000-\u1002\u1004\u1015-\u1019\u101E]$/.test(trailingContext);
  }
  // ေ (\u1031) attaches after a base consonant (+ optional medials ျ ြ ွ ှ), NEVER after vowels/asat/tones/existing ေ
  return /[\u1000-\u1021\u103F][\u103B-\u103E]*$/.test(trailingContext);
}

/**
 * Auto-fixes Myanmar visual-order slips anywhere in a Burmese string:
 * e.g. "ေအာင်" -> "အောင်", "ြမင်" -> "မြင်", "ေြပာ" -> "ပြော"
 * ONLY for Burmese (`myanmar3`) — never called on Shan/Mon/Karen!
 */
export function autoFixMyanmarVisualOrder(text: string): string {
  if (!text) return text;
  return text
    .replace(/\u1031\u103C([\u1000-\u1021\u103F])/g, "$1\u103C\u1031")
    .replace(/\u103C\u1031([\u1000-\u1021\u103F])/g, "$1\u103C\u1031")
    .replace(/\u1031([\u1000-\u1021\u103F])/g, "$1\u1031")
    .replace(/\u103C([\u1000-\u1021\u103F])/g, "$1\u103C");
}

/**
 * Core Keystroke Composition Pipeline:
 * Supports BOTH logical order (အ+ေ+ာ+င+် = အောင်, မ+ြ+င+် = မြင်)
 * AND automatic visual-order correction (ေ+အ+ာ+င+် => အောင်, ြ+မ+င+် => မြင်, ေ+ြ+ပ+ာ => ပြော)!
 */
export function composeKeystroke(
  char: string,
  lang: KeyboardLangId,
  myanmarMethod: MyanmarInputMethod,
  state: CompositionState,
  trailingContext: string
): CompositionResult {
  // Non-Myanmar languages: preserve authentic ethnic Unicode / English / Roman Pāḷi untouched!
  if (lang !== "myanmar3" && lang !== "pali") {
    const flushed = state.preBase ? state.preBase + char : char;
    return {
      emit: flushed,
      replacePrevChars: 0,
      nextState: { preBase: "" },
      normalized: false,
    };
  }

  // --- STAGE 1: PRE-BASE BUFFERING (Visual mode ALWAYS buffers ေ/ြ; Logical mode ALSO auto-catches orphan leading ေ/ြ!) ---
  if (char === "\u1031" || char === "\u103C") {
    const shouldBufferAsVisualPreBase =
      myanmarMethod === "visual" ||
      state.preBase.length > 0 ||
      !canTrailingAcceptPreBaseMark(trailingContext, char);

    if (shouldBufferAsVisualPreBase) {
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
  }

  // If we have buffered pre-base mark(s) (e.g. user typed ေ before အ, or ြ before မ, or ေ+ြ before ပ):
  if (state.preBase) {
    if (MY_CONSONANT_RE.test(char)) {
      // Emit canonical Unicode UTN #11 order: Base Consonant + ြ (if any) + ေ (if any)!
      // Example: ေ + အ => အေ (+ ာ + င + ် => အောင်!)
      // Example: ြ + မ => မြ (+ င + ် => မြင်!)
      // Example: ေ + ြ + ပ => ပြေ (+ ာ => ပြော!)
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
    // User typed non-consonant (space/punctuation/etc.) -> flush cleanly
    return {
      emit: state.preBase + char,
      replacePrevChars: 0,
      nextState: { preBase: "" },
      normalized: false,
    };
  }

  // --- STAGE 2: CATCH ALREADY-EMITTED ORPHAN ေ/ြ RIGHT BEFORE A NEWLY TYPED CONSONANT ---
  // (Safety net if an orphan ေ or ြ was already in the text right before the caret, e.g., pasted or edited)
  if (MY_CONSONANT_RE.test(char) && trailingContext.length > 0) {
    const orphanMatch = trailingContext.match(/(?:^|[\s\u102B-\u1030\u1032\u1036-\u1038\u103A\u104A\u104B.,!?;:()])(\u1031\u103C|\u103C\u1031|\u1031|\u103C)$/);
    if (orphanMatch) {
      const orphanMarks = orphanMatch[1];
      const orderedPre =
        (orphanMarks.includes("\u103C") ? "\u103C" : "") +
        (orphanMarks.includes("\u1031") ? "\u1031" : "");
      return {
        emit: char + orderedPre,
        replacePrevChars: orphanMarks.length,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
  }

  // --- STAGE 2B: SIL MYANMAR3 CANONICAL LIGATURES + DOUBLE-ASAT PĀḶI STACKING SHORTCUT ---
  // 1) သ + ြ + ေ + ာ + ် -> ဪ (\u102A)
  if (char === "\u103A" && trailingContext.endsWith("\u101E\u103C\u1031\u102C")) {
    return {
      emit: "\u102A",
      replacePrevChars: 4,
      nextState: { preBase: "" },
      normalized: true,
    };
  }
  // 2) ဥ + ီ -> ဦ (\u1026)
  if (char === "\u102E" && trailingContext.endsWith("\u1025")) {
    return {
      emit: "\u1026",
      replacePrevChars: 1,
      nextState: { preBase: "" },
      normalized: true,
    };
  }
  // 3) Double-Tap Asat (် + ်) on everyday Myanmar3 layout makes typing Pāḷi instant!
  //    - င + ် + ် -> င်္ (Kinzi!) so မင်္ဂလာ / သင်္ဃ types with double f!
  //    - Consonant + ် + ် -> Consonant + ◌္ (\u1039 Virama Stack!) so ဗုဒ္ဓ / ဓမ္မ / သမ္မာ type effortlessly!
  if (char === "\u103A" && trailingContext.endsWith("\u103A")) {
    if (trailingContext.endsWith("\u1004\u103A")) {
      return {
        emit: "\u1039",
        replacePrevChars: 0,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
    return {
      emit: "\u1039",
      replacePrevChars: 1,
      nextState: { preBase: "" },
      normalized: true,
    };
  }

  // --- STAGE 3: LIVE UTN #11 COMBINING MARK REORDERING FOR MYANMAR SYLLABLES ---
  if (MY_COMBINING_RE.test(char) && trailingContext.length > 0) {
    const m = trailingContext.match(
      /(\u1004\u103A\u1039)?[\u1000-\u1021\u1023-\u102A\u103F\u1050-\u1055](?:\u1039[\u1000-\u1021\u103F\u1050-\u1055])?[\u102B-\u103E]*$/
    );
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
 * Peels 1 combining mark on Myanmar/Ethnic syllables (just like iOS/Gboard/Keyman)
 * or deletes 1 full grapheme cluster for emoji/surrogates cleanly.
 */
export function computeSmartBackspaceCount(textBeforeCaret: string): number {
  if (!textBeforeCaret) return 0;
  const graphemes = splitGraphemes(textBeforeCaret);
  const lastCluster = graphemes[graphemes.length - 1];
  if (!lastCluster) return 1;
  const lastCp = lastCluster.charCodeAt(lastCluster.length - 1);
  if (lastCp >= 0x102b && lastCp <= 0x103e) return 1;
  if ((lastCp >= 0x105e && lastCp <= 0x1064) || (lastCp >= 0x1082 && lastCp <= 0x108d)) return 1;
  return lastCluster.length > 2 && lastCp > 0x2000
    ? lastCluster.length
    : Array.from(lastCluster).pop()?.length || 1;
}
