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
  | "myanglish"
  | "pali"
  | "roman-pali"
  | "shan"
  | "sgaw-karen"
  | "geba-karen"
  | "mon";

export type MyanmarInputMethod = "hybrid" | "visual" | "logical";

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

const MY_CONSONANT_RE = /^[\u1000-\u1021\u1023-\u102A\u103F\u104E\u1050-\u1055]$/;
const MY_BASE_CHAR_CLASS = "\\u1000-\\u1021\\u1023-\\u102A\\u103F\\u104E\\u1050-\\u1055";
const MY_STACK_CHAR_CLASS = "\\u1000-\\u1021\\u103F\\u1050-\\u1055";
const MY_COMBINING_RE = /[\u102B-\u103E]/;
const MY_VOWEL_FOLLOW_RE = /^[\u102B-\u1038\u103A-\u103E]$/;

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
 * Supports multi-level Pāḷi virama stacks (e.g., န္ဒြ, က္ခ္ယ) and hoists any stray combining marks
 * trapped before `\u1039` cleanly after the final stacked consonant.
 * IMPORTANT: Only invoked for `lang === "myanmar3"` or `"pali"`. Never runs on Shan, Mon, or Karen!
 */
export function normalizeMyanmarSyllable(syllable: string): string {
  if (!syllable || syllable.length <= 1) return syllable;

  let prefix = "";
  let body = syllable;
  if (body.startsWith("\u1004\u103A\u1039") && body.length > 3) {
    prefix = "\u1004\u103A\u1039";
    body = body.slice(3);
  }

  // Extract base consonant (+ any chained `\u1039 + Consonant` stacks) and combining marks
  const baseParts: string[] = [body[0]];
  const marksRaw: number[] = [];
  let i = 1;
  while (i < body.length) {
    const cp = body.charCodeAt(i);
    if (cp === 0x1039 && i + 1 < body.length && MY_CONSONANT_RE.test(body[i + 1])) {
      baseParts.push("\u1039", body[i + 1]);
      i += 2;
      continue;
    }
    if (getMyanmarMarkOrder(cp) === 99) {
      return syllable;
    }
    marksRaw.push(cp);
    i++;
  }

  const base = baseParts.join("");
  if (marksRaw.length === 0) return prefix + base;

  const uniqueMarks: number[] = [];
  for (const cp of marksRaw) {
    if (!uniqueMarks.includes(cp)) uniqueMarks.push(cp);
  }

  uniqueMarks.sort((a, b) => getMyanmarMarkOrder(a) - getMyanmarMarkOrder(b));
  return prefix + base + String.fromCharCode(...uniqueMarks);
}

const TRAILING_SYLLABLE_RE = new RegExp(
  `(\\u1004\\u103A\\u1039)?[${MY_BASE_CHAR_CLASS}](?:[\\u102B-\\u103E]*\\u1039[${MY_STACK_CHAR_CLASS}])*[\\u102B-\\u103E]*$`
);

const TRAILING_VIRAMA_HOIST_RE = new RegExp(
  `[${MY_BASE_CHAR_CLASS}][\\u102B-\\u103E]+\\u1039$`
);

/**
 * Checks if `trailingContext` ends with an unfinished base consonant (plus optional marks)
 * that can legitimately accept the given mark in logical typing order.
 */
function canTrailingAcceptPreBaseMark(trailingContext: string, mark: string): boolean {
  if (!trailingContext) return false;
  if (mark === "\u103C") {
    // Medial Ra (ြ) attaches to standard consonants OR virama-stacked တ/ဒ (e.g. အိန္ဒြေ, တန္တြ)
    if (/[\u1000-\u1002\u1004\u1015-\u1019\u101E]$/.test(trailingContext)) return true;
    return /\u1039[\u1010\u1012]$/.test(trailingContext);
  }
  if (mark === "\u103B" || mark === "\u103D" || mark === "\u103E") {
    // Other medials (ျ, ွ, ှ) attach immediately to an open consonant (+ optional medials / ေ)
    return new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u103B-\\u103E\\u1031]*$`).test(trailingContext);
  }
  // ေ (\u1031) attaches after a base consonant (+ optional medials ျ ြ ွ ှ), NEVER after vowels/asat/tones/existing ေ
  return new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u103B-\\u103E]*$`).test(trailingContext);
}

function sortPreBaseString(preBase: string): string {
  // Canonical UTN #11 post-consonant order: ျ < ြ < ွ < ှ < ေ
  const order = ["\u103B", "\u103C", "\u103D", "\u103E", "\u1031"];
  return order.filter((m) => preBase.includes(m)).join("");
}

const MY_OPEN_RA_BASE_RE = /[\u1000-\u1002\u1004\u1015-\u1019\u101E]$/;
const MY_OPEN_YA_BASE_RE = /[\u1000-\u1002\u1015-\u1019\u101C]$/;
const MY_OPEN_WA_BASE_RE = /[\u1000-\u1002\u1004\u1005\u1006\u1007\u100A\u1010-\u1019\u101B-\u101E\u101F\u1021]$/;
const MY_NON_RA_CONSONANT_RE =
  /^[\u1005-\u100F\u1011\u1013\u1014\u101A-\u101D\u101F-\u1021\u1023-\u102A\u103F]$/;

const CODA_RESCUE_RA_RE =
  /([\u1000-\u1002\u1004\u1015-\u1019\u101E])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A\u101C\u101E])$/;
const CODA_RESCUE_YA_RE =
  /([\u1000-\u1002\u1015-\u1019\u101C])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A])$/;
const CODA_RESCUE_WA_RE =
  /([\u1000-\u1002\u1004\u1005\u1006\u1007\u100A\u1010-\u1019\u101B-\u101E\u101F\u1021])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A])$/;
const CODA_MEDIAL_BEFORE_ASAT_RE =
  /([\u1000-\u1002\u1004\u1015-\u1019\u101E\u101C\u1010-\u1013\u101F\u1021])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A])([\u103B\u103C\u103D])$/;
const CODA_TRAP_E_BEFORE_ASAT_RE =
  /([\u1000-\u1021][\u103B-\u103E]*)([\u102B\u102C])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A])\u1031$/;

/**
 * Auto-fixes Myanmar visual-order & transposed coda slips anywhere in a Burmese string:
 * e.g. "ေအာင်" -> "အောင်", "ြမင်" -> "မြင်", "ေြပာ" -> "ပြော", "မနြ်" -> "မြန်"
 * ONLY for Burmese (`myanmar3`) — never called on Shan/Mon/Karen!
 */
export function autoFixMyanmarVisualOrder(text: string): string {
  if (!text) return text;
  return text
    .replace(/\u1031\u103C([\u1000-\u1021\u103F])/g, "$1\u103C\u1031")
    .replace(/\u103C\u1031([\u1000-\u1021\u103F])/g, "$1\u103C\u1031")
    .replace(/\u1031([\u1000-\u1021\u103F])/g, "$1\u1031")
    .replace(/\u103C([\u1000-\u1021\u103F])/g, "$1\u103C")
    .replace(
      /([\u1000-\u1002\u1004\u1015-\u1019\u101E])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A\u101C\u101E])\u103C\u103A/g,
      "$1\u103C$2\u103A"
    )
    .replace(
      /([\u1000-\u1021][\u103B-\u103E]*)([\u102B\u102C])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A])\u1031\u103A/g,
      "$1\u1031$2$3\u103A"
    );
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

  // --- STAGE 1: PRE-BASE BUFFERING ---
  // Visual (CLDR) mode ALWAYS buffers ေ/ြ in temporary pre-base marker (`◌ေ`/`◌ြ`) so preceding
  // syllables like `မြန်မာက` + `ေ` + `လ` NEVER swallow `ေ` backwards into `မြန်မာကေလ`!
  // Hybrid / Strict Logical modes only buffer if preceding char cannot accept the mark.
  const isPreBufferableMark =
    char === "\u1031" || char === "\u103B" || char === "\u103C" || char === "\u103D" || char === "\u103E";
  if (isPreBufferableMark) {
    const shouldBufferAsVisualPreBase =
      (myanmarMethod === "visual" && (char === "\u1031" || char === "\u103C")) ||
      state.preBase.length > 0 ||
      (myanmarMethod !== "logical" && !canTrailingAcceptPreBaseMark(trailingContext, char));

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

  // If we have buffered pre-base mark(s) (e.g. ေ+အ, ြ+မ, ွ+သ, ှ+မ, ျ+က):
  if (state.preBase) {
    if (MY_CONSONANT_RE.test(char)) {
      const orderedPre = sortPreBaseString(state.preBase);
      // If buffered ြ meets a consonant that CANNOT accept ြ (e.g. န in Visual mode မ+ြ+န+်),
      // attach ြ onto the preceding open Ra-capable consonant (`မ`) so `မ+ြ+န+်` NEVER becomes `မနြ်`!
      if (
        orderedPre.includes("\u103C") &&
        MY_NON_RA_CONSONANT_RE.test(char) &&
        MY_OPEN_RA_BASE_RE.test(trailingContext)
      ) {
        const restPre = orderedPre.replace("\u103C", "");
        return {
          emit: `\u103C${char}${restPre}`,
          replacePrevChars: 0,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
      // Also hoist any stray pre-virama marks if this consonant finishes a Pāḷi stack (`ဒေ္` + `ဓ` -> `ဒ္ဓေ`)
      if (TRAILING_VIRAMA_HOIST_RE.test(trailingContext)) {
        const sylMatch = trailingContext.match(TRAILING_SYLLABLE_RE);
        if (sylMatch) {
          const hoisted = normalizeMyanmarSyllable(sylMatch[0] + char + orderedPre);
          return {
            emit: hoisted,
            replacePrevChars: sylMatch[0].length,
            nextState: { preBase: "" },
            normalized: true,
          };
        }
      }
      return {
        emit: char + orderedPre,
        replacePrevChars: 0,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
    // Dependent vowel / combining mark (e.g. ာ ိ ု ် ့ း) CANNOT start a new syllable!
    // Check coda-before-medial transposition FIRST (`မ+န+ြ+်` -> `မြန်`, `က+န+ျ+်` -> `ကျန်`)
    if (char === "\u103A" && trailingContext.length >= 2) {
      if (state.preBase === "\u103C") {
        const m = trailingContext.match(CODA_RESCUE_RA_RE);
        if (m) {
          return {
            emit: `${m[1]}\u103C${m[2]}\u103A`,
            replacePrevChars: 2,
            nextState: { preBase: "" },
            normalized: true,
          };
        }
      }
      if (state.preBase === "\u103B") {
        const m = trailingContext.match(CODA_RESCUE_YA_RE);
        if (m) {
          return {
            emit: `${m[1]}\u103B${m[2]}\u103A`,
            replacePrevChars: 2,
            nextState: { preBase: "" },
            normalized: true,
          };
        }
      }
      if (state.preBase === "\u103D") {
        const m = trailingContext.match(CODA_RESCUE_WA_RE);
        if (m) {
          return {
            emit: `${m[1]}\u103D${m[2]}\u103A`,
            replacePrevChars: 2,
            nextState: { preBase: "" },
            normalized: true,
          };
        }
      }
    }
    // Otherwise fuse buffered preBase + char back onto the preceding syllable (e.g. ပ+ေ+ြ+ာ -> ပြော, သ+ေ+ာ+ြ+် -> ဪ)!
    if (MY_VOWEL_FOLLOW_RE.test(char) && trailingContext.length > 0) {
      const sylMatch = trailingContext.match(TRAILING_SYLLABLE_RE);
      if (sylMatch) {
        const currentSyl = sylMatch[0];
        const fused = normalizeMyanmarSyllable(currentSyl + state.preBase + char);
        if (fused === "\u101E\u103C\u1031\u102C\u103A" || fused === "\u1029\u103A") {
          return {
            emit: "\u102A",
            replacePrevChars: currentSyl.length,
            nextState: { preBase: "" },
            normalized: true,
          };
        }
        return {
          emit: fused,
          replacePrevChars: currentSyl.length,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
    }
    // User typed non-consonant & non-vowel (space/punctuation/etc.) -> flush cleanly
    return {
      emit: state.preBase + char,
      replacePrevChars: 0,
      nextState: { preBase: "" },
      normalized: false,
    };
  }

  // --- STAGE 2: CATCH ALREADY-EMITTED ORPHAN ေ/ြ OR VIRAMA-TRAPPED MARKS BEFORE CONSONANT ---
  if (myanmarMethod !== "logical" && MY_CONSONANT_RE.test(char) && trailingContext.length > 0) {
    if (TRAILING_VIRAMA_HOIST_RE.test(trailingContext)) {
      const sylMatch = trailingContext.match(TRAILING_SYLLABLE_RE);
      if (sylMatch) {
        const hoisted = normalizeMyanmarSyllable(sylMatch[0] + char);
        return {
          emit: hoisted,
          replacePrevChars: sylMatch[0].length,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
    }
    const orphanMatch = trailingContext.match(
      /(?:^|[\s\u102B-\u1030\u1032\u1036-\u1038\u103A\u104A\u104B.,!?;:()])([\u1031\u103B-\u103E]{1,3})$/
    );
    if (orphanMatch) {
      const orphanMarks = orphanMatch[1];
      const orderedPre = sortPreBaseString(orphanMarks);
      return {
        emit: char + orderedPre,
        replacePrevChars: orphanMarks.length,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
  }

  // --- STAGE 2B: SIL MYANMAR3 CANONICAL LIGATURES + SAFE DOUBLE-ASAT PĀḶI STACKING ---
  // 1) ဩ + ် -> ဪ (\u102A) AND သ + ြ + ေ + ာ + ် -> ဪ (\u102A)
  if (char === "\u103A") {
    if (trailingContext.endsWith("\u1029")) {
      return {
        emit: "\u102A",
        replacePrevChars: 1,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
    const sylMatch = trailingContext.match(TRAILING_SYLLABLE_RE);
    const tailSyl = sylMatch ? normalizeMyanmarSyllable(sylMatch[0]) : "";
    if (tailSyl === "\u101E\u103C\u1031\u102C") {
      return {
        emit: "\u102A",
        replacePrevChars: sylMatch![0].length,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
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
  // 3) Double-Tap Asat (် + ်) directly after consonant (+ optional medial / trapped visual ေ, NEVER after ော/ေါ + ် like မော်!)
  if (char === "\u103A" && trailingContext.endsWith("\u103A")) {
    const canDoubleAsatStack = new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u103B-\\u103E]*\\u1031?\\u103A$`).test(
      trailingContext
    );
    if (!canDoubleAsatStack) {
      return {
        emit: "",
        replacePrevChars: 0,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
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

  // --- STAGE 3: LIVE UTN #11 COMBINING MARK REORDERING & CODA RESCUE FOR MYANMAR SYLLABLES ---
  if (char === "\u103A" && trailingContext.length >= 3) {
    // Hoist coda-trapped medial before Asat: `မနြ + ် -> မြန်`, `မငြ + ် -> မြင်`, `မတြ + ် -> မြတ်`, `ကညျ + ် -> ကျည်`
    const cm = trailingContext.match(CODA_MEDIAL_BEFORE_ASAT_RE);
    if (cm && cm.index !== undefined) {
      const prefix = trailingContext.slice(0, cm.index);
      const c1 = cm[1];
      const c2 = cm[2];
      const med = cm[3];
      const validC1ForMed =
        (med === "\u103C" && MY_OPEN_RA_BASE_RE.test(c1)) ||
        (med === "\u103B" && MY_OPEN_YA_BASE_RE.test(c1)) ||
        (med === "\u103D" && MY_OPEN_WA_BASE_RE.test(c1));
      if (validC1ForMed && !prefix.endsWith("\u1039")) {
        return {
          emit: `${c1}${med}${c2}\u103A`,
          replacePrevChars: 3,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
    }
    // Hoist trapped Vowel E after AA before Asat: `အာငေ + ် -> အောင်`, `ကျာငေ + ် -> ကျောင်`
    const ce = trailingContext.match(CODA_TRAP_E_BEFORE_ASAT_RE);
    if (ce && ce.index !== undefined && !trailingContext.slice(0, ce.index).endsWith("\u1039")) {
      return {
        emit: `${ce[1]}\u1031${ce[2]}${ce[3]}\u103A`,
        replacePrevChars: ce[0].length,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
    // Hoist coda-trapped I / U (`ိ`/`ု`) onto preceding vowel-less open onset before Asat: `ချစိ + ် -> ချစ်`, `လပု + ် -> လုပ်`
    const ciu = trailingContext.match(
      /([\u1000-\u1021][\u103B-\u103E]*)([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A])([\u102D\u102F])$/
    );
    if (ciu && ciu.index !== undefined && !trailingContext.slice(0, ciu.index).endsWith("\u1039")) {
      return {
        emit: `${ciu[1]}${ciu[3]}${ciu[2]}\u103A`,
        replacePrevChars: ciu[0].length,
        nextState: { preBase: "" },
        normalized: true,
      };
    }
  }

  if (MY_COMBINING_RE.test(char) && trailingContext.length > 0) {
    const m = trailingContext.match(TRAILING_SYLLABLE_RE);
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
 * Resolves any buffered visual pre-base marks (`ေ` / `ြ`) cleanly when Space, Enter, or punctuation is pressed.
 * If the trailing syllable lacks those marks and can accept them (e.g. `ဗုဒ္ဓါ` + dangling `ေ` before Space),
 * normalizes `ဗုဒ္ဓါေ` -> `ဗုဒ္ဓေါ`; otherwise flushes cleanly without corrupting unrelated text.
 */
export function flushMyanmarPreBaseAtWordEnd(
  trailingContext: string,
  preBase: string,
  delimiter: string
): { replacePrevChars: number; emit: string } {
  // Never leave a broken dangling Virama (\u1039) at word end when user presses Space/Enter!
  if (!preBase) {
    if (trailingContext.endsWith("\u1004\u103A\u1039")) {
      return { replacePrevChars: 1, emit: delimiter };
    }
    if (trailingContext.endsWith("\u1039")) {
      return { replacePrevChars: 1, emit: "\u103A" + delimiter };
    }
    return { replacePrevChars: 0, emit: delimiter };
  }
  const sylMatch = trailingContext.match(TRAILING_SYLLABLE_RE);
  if (sylMatch && !sylMatch[0].includes("\u103A") && !sylMatch[0].includes("\u1038")) {
    const syl = sylMatch[0];
    // Rescue `ါ`/`ာ` + `ေ` typo (e.g. `ဓါ` + `ေ` + Space -> `ဓေါ `)
    if (preBase === "\u1031" && /[\u102B\u102C]$/.test(syl) && !syl.includes("\u1031")) {
      const normalized = normalizeMyanmarSyllable(syl + preBase);
      if (normalized !== syl + preBase) {
        return { replacePrevChars: syl.length, emit: normalized + delimiter };
      }
    }
    // Rescue `ပေါ` + `ြ` + Space -> `ပြော `
    if (preBase === "\u103C" && /[\u1000-\u1002\u1004\u1015-\u1019\u101E]/.test(syl[0]) && !syl.includes("\u103C")) {
      const normalized = normalizeMyanmarSyllable(syl + preBase);
      if (normalized !== syl + preBase) {
        return { replacePrevChars: syl.length, emit: normalized + delimiter };
      }
    }
  }
  return { replacePrevChars: 0, emit: preBase + delimiter };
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
