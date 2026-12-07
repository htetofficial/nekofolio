/**
 * Neko Myanmar Standard (NMS-1.0) — Official JavaScript / TypeScript Reference SDK
 * License: Apache-2.0
 * Zero dependencies · Web, Node.js, Deno, Bun, React, Vue, Svelte, Electron safe.
 */

export const NEKO_MYANMAR_STANDARD_VERSION = "1.0.0";

const MY_CONSONANT_RE = /^[\u1000-\u1021\u1023-\u102A\u103F\u104E\u1050-\u1055]$/;
const MY_BASE_CHAR_CLASS = "\\u1000-\\u1021\\u1023-\\u102A\\u103F\\u104E\\u1050-\\u1055";
const MY_STACK_CHAR_CLASS = "\\u1000-\\u1021\\u103F\\u1050-\\u1055";
const MY_VOWEL_FOLLOW_RE = /^[\u102B-\u1038\u103A-\u103E]$/;

const TRAILING_SYLLABLE_RE = new RegExp(
  `(\\u1004\\u103A\\u1039)?[${MY_BASE_CHAR_CLASS}](?:[\\u102B-\\u103E]*\\u1039[${MY_STACK_CHAR_CLASS}])*[\\u102B-\\u103E]*$`
);
const TRAILING_VIRAMA_HOIST_RE = new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u102B-\\u103E]+\\u1039$`);

const MY_OPEN_RA_BASE_RE = /[\u1000-\u1002\u1004\u1015-\u1019\u101E]$/;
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

export function getMyanmarMarkOrder(cp) {
  switch (cp) {
    case 0x103b: return 10; // ျ
    case 0x103c: return 11; // ြ
    case 0x103d: return 12; // ွ
    case 0x103e: return 13; // ှ
    case 0x1031: return 20; // ေ
    case 0x102d: // ိ
    case 0x102e: // ီ
    case 0x1032: return 30; // ဲ
    case 0x102f: // ု
    case 0x1030: return 35; // ူ
    case 0x102b: // ါ
    case 0x102c: return 40; // ာ
    case 0x1036: return 50; // ံ
    case 0x103a: return 60; // ်
    case 0x1037: return 70; // ့
    case 0x1038: return 80; // း
    default: return 99;
  }
}

export function normalizeMyanmarSyllable(syllable) {
  if (!syllable || syllable.length <= 1) return syllable;
  let prefix = "";
  let body = syllable;
  if (body.startsWith("\u1004\u103A\u1039") && body.length > 3) {
    prefix = "\u1004\u103A\u1039";
    body = body.slice(3);
  }
  const baseParts = [body[0]];
  const marksRaw = [];
  let i = 1;
  while (i < body.length) {
    const cp = body.charCodeAt(i);
    if (cp === 0x1039 && i + 1 < body.length && MY_CONSONANT_RE.test(body[i + 1])) {
      baseParts.push("\u1039", body[i + 1]);
      i += 2;
      continue;
    }
    if (getMyanmarMarkOrder(cp) === 99) return syllable;
    marksRaw.push(cp);
    i++;
  }
  const base = baseParts.join("");
  if (marksRaw.length === 0) return prefix + base;
  const uniqueMarks = [];
  for (const cp of marksRaw) {
    if (!uniqueMarks.includes(cp)) uniqueMarks.push(cp);
  }
  uniqueMarks.sort((a, b) => getMyanmarMarkOrder(a) - getMyanmarMarkOrder(b));
  return prefix + base + String.fromCharCode(...uniqueMarks);
}

export function autoFixMyanmarVisualOrder(text) {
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

function sortPreBaseString(preBase) {
  const order = ["\u103B", "\u103C", "\u103D", "\u103E", "\u1031"];
  return order.filter((m) => preBase.includes(m)).join("");
}

function canTrailingAcceptPreBaseMark(trailingContext, mark) {
  if (!trailingContext) return false;
  if (mark === "\u103C") {
    if (/[\u1000-\u1002\u1004\u1015-\u1019\u101E]$/.test(trailingContext)) return true;
    return /\u1039[\u1010\u1012]$/.test(trailingContext);
  }
  if (mark === "\u103B" || mark === "\u103D" || mark === "\u103E") {
    return new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u103B-\\u103E\\u1031]*$`).test(trailingContext);
  }
  return new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u103B-\\u103E]*$`).test(trailingContext);
}

export function composeMyanmarKeystroke(char, lang, method, state, trailingContext) {
  if (lang !== "myanmar3" && lang !== "pali") {
    const flushed = state.preBase ? state.preBase + char : char;
    return { emit: flushed, replacePrevChars: 0, nextState: { preBase: "" }, normalized: false };
  }

  const isPreBufferable =
    char === "\u1031" || char === "\u103B" || char === "\u103C" || char === "\u103D" || char === "\u103E";
  if (isPreBufferable) {
    const shouldBuffer =
      (method === "visual" && (char === "\u1031" || char === "\u103C")) ||
      state.preBase.length > 0 ||
      !canTrailingAcceptPreBaseMark(trailingContext, char);
    if (shouldBuffer) {
      if (!state.preBase.includes(char)) {
        return { emit: "", replacePrevChars: 0, nextState: { preBase: state.preBase + char }, normalized: true };
      }
      return { emit: "", replacePrevChars: 0, nextState: state, normalized: true };
    }
  }

  if (state.preBase) {
    if (MY_CONSONANT_RE.test(char)) {
      const orderedPre = sortPreBaseString(state.preBase);
      if (orderedPre.includes("\u103C") && MY_NON_RA_CONSONANT_RE.test(char) && MY_OPEN_RA_BASE_RE.test(trailingContext)) {
        return {
          emit: `\u103C${char}${orderedPre.replace("\u103C", "")}`,
          replacePrevChars: 0,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
      if (TRAILING_VIRAMA_HOIST_RE.test(trailingContext)) {
        const m = trailingContext.match(TRAILING_SYLLABLE_RE);
        if (m) {
          return {
            emit: normalizeMyanmarSyllable(m[0] + char + orderedPre),
            replacePrevChars: m[0].length,
            nextState: { preBase: "" },
            normalized: true,
          };
        }
      }
      return { emit: char + orderedPre, replacePrevChars: 0, nextState: { preBase: "" }, normalized: true };
    }
    if (char === "\u103A" && trailingContext.length >= 2) {
      if (state.preBase === "\u103C") {
        const m = trailingContext.match(CODA_RESCUE_RA_RE);
        if (m) return { emit: `${m[1]}\u103C${m[2]}\u103A`, replacePrevChars: 2, nextState: { preBase: "" }, normalized: true };
      }
      if (state.preBase === "\u103B") {
        const m = trailingContext.match(CODA_RESCUE_YA_RE);
        if (m) return { emit: `${m[1]}\u103B${m[2]}\u103A`, replacePrevChars: 2, nextState: { preBase: "" }, normalized: true };
      }
      if (state.preBase === "\u103D") {
        const m = trailingContext.match(CODA_RESCUE_WA_RE);
        if (m) return { emit: `${m[1]}\u103D${m[2]}\u103A`, replacePrevChars: 2, nextState: { preBase: "" }, normalized: true };
      }
    }
    if (MY_VOWEL_FOLLOW_RE.test(char) && trailingContext.length > 0) {
      const m = trailingContext.match(TRAILING_SYLLABLE_RE);
      if (m) {
        const fused = normalizeMyanmarSyllable(m[0] + state.preBase + char);
        return {
          emit: fused === "\u101E\u103C\u1031\u102C\u103A" || fused === "\u1029\u103A" ? "\u102A" : fused,
          replacePrevChars: m[0].length,
          nextState: { preBase: "" },
          normalized: true,
        };
      }
    }
    return { emit: state.preBase + char, replacePrevChars: 0, nextState: { preBase: "" }, normalized: false };
  }

  if (MY_CONSONANT_RE.test(char) && trailingContext.length > 0) {
    if (TRAILING_VIRAMA_HOIST_RE.test(trailingContext)) {
      const m = trailingContext.match(TRAILING_SYLLABLE_RE);
      if (m) {
        return { emit: normalizeMyanmarSyllable(m[0] + char), replacePrevChars: m[0].length, nextState: { preBase: "" }, normalized: true };
      }
    }
    const orphanMatch = trailingContext.match(
      /(?:^|[\s\u102B-\u1030\u1032\u1036-\u1038\u103A\u104A\u104B.,!?;:()])([\u1031\u103B-\u103E]{1,3})$/
    );
    if (orphanMatch) {
      return { emit: char + sortPreBaseString(orphanMatch[1]), replacePrevChars: orphanMatch[1].length, nextState: { preBase: "" }, normalized: true };
    }
  }

  if (char === "\u103A") {
    if (trailingContext.endsWith("\u1029")) {
      return { emit: "\u102A", replacePrevChars: 1, nextState: { preBase: "" }, normalized: true };
    }
    const cm = trailingContext.match(CODA_MEDIAL_BEFORE_ASAT_RE);
    if (cm) {
      return { emit: `${cm[1]}${cm[3]}${cm[2]}\u103A`, replacePrevChars: 3, nextState: { preBase: "" }, normalized: true };
    }
    if (trailingContext.endsWith("\u103A")) {
      const canDoubleAsatStack = new RegExp(`[${MY_BASE_CHAR_CLASS}][\\u103B-\\u103E]*\\u1031?\\u103A$`).test(
        trailingContext
      );
      if (!canDoubleAsatStack) {
        return { emit: "", replacePrevChars: 0, nextState: { preBase: "" }, normalized: true };
      }
      if (trailingContext.endsWith("\u1004\u103A")) {
        return { emit: "\u1039", replacePrevChars: 0, nextState: { preBase: "" }, normalized: true };
      }
      return { emit: "\u1039", replacePrevChars: 1, nextState: { preBase: "" }, normalized: true };
    }
  }

  if (char.length === 1 && getMyanmarMarkOrder(char.charCodeAt(0)) < 99 && trailingContext.length > 0) {
    const m = trailingContext.match(TRAILING_SYLLABLE_RE);
    if (m) {
      const normalizedSyl = normalizeMyanmarSyllable(m[0] + char);
      if (normalizedSyl !== m[0] + char) {
        return { emit: normalizedSyl, replacePrevChars: m[0].length, nextState: { preBase: "" }, normalized: true };
      }
    }
  }

  return { emit: char, replacePrevChars: 0, nextState: { preBase: "" }, normalized: false };
}

export function flushMyanmarPreBase(trailingContext, preBase, followChar = "") {
  if (!preBase) return { emit: followChar, replacePrevChars: 0 };
  return { emit: preBase + followChar, replacePrevChars: 0 };
}

export function computeMyanmarBackspaceDeleteCount(textBeforeCaret) {
  if (!textBeforeCaret) return 1;
  const last = textBeforeCaret.charCodeAt(textBeforeCaret.length - 1);
  if (last >= 0xdc00 && last <= 0xdfff && textBeforeCaret.length >= 2) return 2;
  return 1;
}
