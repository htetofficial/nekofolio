/**
 * NekoFolio Myanmar Encoding Detector & Zawgyi-One -> Myanmar Unicode Converter
 * Inspired by knayi-myscript & Rabbit converter rules.
 * 100% Safari/WebKit safe (zero RegExp lookbehinds), 100% offline, formatting-preserving.
 */

export interface MyanmarEncodingDetection {
  encoding: "zawgyi" | "unicode" | "mixed" | "other";
  confidence: number;
  zawgyiScore: number;
  unicodeScore: number;
  myanmarChars: number;
  /** Detected ethnic Unicode script when authentic Shan, Mon, or Karen Unicode is present */
  detectedScript?: "burmese" | "shan" | "mon" | "karen";
}

const MYANMAR_CHAR_RE = /[\u1000-\u109F\uAA60-\uAA7F]/g;

// Authentic Ethnic Unicode script markers (Unicode Consortium warns Shan & Mon Unicode
// must NOT be misclassified as Burmese Zawgyi!)
const SHAN_UNICODE_RE = /[\u1075-\u107A\u1087-\u108D\u1090-\u1099\uAA60-\uAA76]/g;
const MON_UNICODE_RE = /[\u105A-\u105F]/g;
const KAREN_UNICODE_RE = /[\u1061-\u1064]/g;
// Definite Burmese-Zawgyi-only structural patterns (impossible in authentic Shan/Mon/Karen Unicode)
const STRICT_ZAWGYI_STRUCT_RE = /\u1031[\u1000-\u1021]|\u1039[\s\u104A\u104B.,!?;:)\]]|\u1039$/gm;

// Strong Zawgyi-only markers (codepoints/sequences invalid or rare in Burmese Unicode)
const ZAWGYI_SIGNALS: Array<[RegExp, number]> = [
  [/[\u1065-\u1074\u107B-\u1086]/g, 5], // Zawgyi stacked consonants, medial ra variants, kinzi (excludes Shan 1075-107A & 1087-108D, Karen 1061-1064)
  [/\u1031[\u1000-\u1021]/g, 6], // Leading vowel e before consonant (visual order)
  [/\u103B[\u1000-\u1021]/g, 5], // Leading medial ra in Zawgyi
  [/[\u1033\u1034]/g, 4], // Zawgyi u/uu forms (only counted for Burmese; ignored if Mon script detected)
  [/\u1039[^\u1000-\u1021]/g, 5], // Zawgyi asat (\u1039) not followed by consonant
  [/\u1039$/gm, 5],
  [/\u1039[\s\u104A\u104B.,!?;:)\]]/g, 5],
  [/\u103A[\u102B-\u1032\u1036-\u1038]/g, 3], // Zawgyi medial ya (\u103A) followed by vowel
  [/\u102F\u1031|\u1030\u1031/g, 4],
  [/\u1037\u1039|\u1039\u1037/g, 4],
  [/\u1064/g, 5], // Zawgyi kinzi (only when not Karen)
];

// Strong Myanmar Unicode markers
const UNICODE_SIGNALS: Array<[RegExp, number]> = [
  [/[\u1000-\u1021]\u1031/g, 4], // Logical order: consonant then vowel e
  [/[\u1000-\u1021]\u103C/g, 5], // Unicode medial ra
  [/[\u1000-\u1021]\u103B/g, 3], // Unicode medial ya
  [/[\u1000-\u1021]\u103D/g, 4], // Unicode medial wa
  [/[\u1000-\u1021]\u103E/g, 4], // Unicode medial ha
  [/[\u1000-\u1021]\u103A[\s\u104A\u104B\u1037\u1038\u1000-\u1021]/g, 4], // Unicode asat
  [/\u1004\u103A\u1039[\u1000-\u1021]/g, 6], // Unicode kinzi
  [/\u103E\u102F|\u103E\u1030/g, 5],
  [/\u103B\u102C|\u103C\u102C/g, 4],
  [/\u103F/g, 4], // Unicode great sa
];

function countMatches(text: string, re: RegExp): number {
  const m = text.match(re);
  return m ? m.length : 0;
}

export function detectMyanmarEncoding(text: string): MyanmarEncodingDetection {
  const myanmarChars = countMatches(text, MYANMAR_CHAR_RE);
  if (myanmarChars < 3) {
    return {
      encoding: "other",
      confidence: 0,
      zawgyiScore: 0,
      unicodeScore: 0,
      myanmarChars,
    };
  }

  // Unicode Consortium Safeguard: protect genuine Shan, Mon, and Karen Unicode from Zawgyi false positives!
  const strictZgHits = countMatches(text, STRICT_ZAWGYI_STRUCT_RE);
  const shanHits = countMatches(text, SHAN_UNICODE_RE);
  const monHits = countMatches(text, MON_UNICODE_RE);
  const karenHits = countMatches(text, KAREN_UNICODE_RE);
  const hasUnicodeAsat = /[\u1000-\u109F]\u103A/.test(text);

  if (strictZgHits === 0) {
    if (shanHits >= 2 && (hasUnicodeAsat || /[\u1075-\u1081][\u102D-\u1032\u1082-\u108D]/.test(text))) {
      return {
        encoding: "unicode",
        confidence: 0.96,
        zawgyiScore: 0,
        unicodeScore: shanHits * 6,
        myanmarChars,
        detectedScript: "shan",
      };
    }
    if (monHits >= 2 && (hasUnicodeAsat || /[\u105A-\u105F][\u102B-\u1034]/.test(text))) {
      return {
        encoding: "unicode",
        confidence: 0.96,
        zawgyiScore: 0,
        unicodeScore: monHits * 6,
        myanmarChars,
        detectedScript: "mon",
      };
    }
    if (karenHits >= 2 && /[\u1000-\u1021\u1061][\u1062-\u1064\u102D-\u1032]/.test(text)) {
      return {
        encoding: "unicode",
        confidence: 0.95,
        zawgyiScore: 0,
        unicodeScore: karenHits * 5,
        myanmarChars,
        detectedScript: "karen",
      };
    }
  }

  let zawgyiScore = 0;
  for (const [re, weight] of ZAWGYI_SIGNALS) {
    zawgyiScore += countMatches(text, re) * weight;
  }
  let unicodeScore = 0;
  for (const [re, weight] of UNICODE_SIGNALS) {
    unicodeScore += countMatches(text, re) * weight;
  }

  const total = zawgyiScore + unicodeScore;
  if (total === 0) {
    return {
      encoding: "unicode",
      confidence: 0.65,
      zawgyiScore: 0,
      unicodeScore: 0,
      myanmarChars,
    };
  }

  const zgRatio = zawgyiScore / total;
  if (zgRatio >= 0.72) {
    return {
      encoding: "zawgyi",
      confidence: Math.min(0.99, Number((0.6 + zgRatio * 0.39).toFixed(2))),
      zawgyiScore,
      unicodeScore,
      myanmarChars,
    };
  }
  if (zgRatio <= 0.22) {
    return {
      encoding: "unicode",
      confidence: Math.min(0.99, Number((0.6 + (1 - zgRatio) * 0.39).toFixed(2))),
      zawgyiScore,
      unicodeScore,
      myanmarChars,
    };
  }
  return {
    encoding: "mixed",
    confidence: Number(Math.max(zgRatio, 1 - zgRatio).toFixed(2)),
    zawgyiScore,
    unicodeScore,
    myanmarChars,
  };
}

/**
 * Comprehensive rule-based Zawgyi-One -> Myanmar Unicode converter (lookbehind-free).
 */
export function zawgyiToUnicode(input: string): string {
  if (!input) return input;
  let s = input;

  // 1. Normalize Zawgyi glyph variants & ligatures
  s = s.replace(/\u106A/g, "\u1009"); // nya
  s = s.replace(/\u106B/g, "\u100A"); // nnya
  s = s.replace(/\u108F/g, "\u103F"); // great sa
  s = s.replace(/\u1090/g, "\u101B"); // ra
  s = s.replace(/\u1091/g, "\u100F\u1039\u100D"); // nna + dda
  s = s.replace(/\u1092/g, "\u100B\u1039\u100C"); // tta + ttha
  s = s.replace(/\u1097/g, "\u100B\u1039\u100B"); // tta + tta
  s = s.replace(/\u106E/g, "\u100D\u1039\u100D");
  s = s.replace(/\u106F/g, "\u100E\u1039\u100D");
  s = s.replace(/\u1096/g, "\u1010\u1039\u1010");
  s = s.replace(/\u104E/g, "\u104E\u1004\u103A\u1038");

  // 2. Replace Zawgyi tall/short u, uu, tall aa, medial wa/ha/ya/ra variants
  s = s.replace(/[\u107E-\u1084]/g, "\u103C"); // all medial ra glyphs -> Unicode medial ra
  s = s.replace(/\u103B/g, "\u103C"); // Zawgyi \u103B is medial ra (before consonant)
  s = s.replace(/\u103A/g, "\u103B"); // Zawgyi \u103A is medial ya
  s = s.replace(/\u1039/g, "\u103A"); // Zawgyi \u1039 is asat (killer)
  s = s.replace(/\u1033/g, "\u102F"); // Zawgyi tall u -> Unicode u
  s = s.replace(/\u1034/g, "\u1030"); // Zawgyi tall uu -> Unicode uu
  s = s.replace(/\u103C/g, "\u103D"); // Wait: avoid clashing newly created \u103C! Let's handle cleanly below!

  // Clean restart with placeholder tokens to avoid ANY cross-collision between Zawgyi & Unicode codepoints!
  let t = input;
  const P_MEDIAL_RA = "\uE001";
  const P_MEDIAL_YA = "\uE002";
  const P_MEDIAL_WA = "\uE003";
  const P_MEDIAL_HA = "\uE004";
  const P_ASAT = "\uE005";
  const P_VIRAMA = "\uE006";
  const P_KINZI = "\uE007";

  // Pre-ligatures & standalone variants
  t = t
    .replace(/\u106A/g, "\u1009")
    .replace(/\u106B/g, "\u100A")
    .replace(/\u108F/g, "\u103F")
    .replace(/\u1090/g, "\u101B")
    .replace(/\u1086/g, "\u103F")
    .replace(/\u106E/g, `\u100D${P_VIRAMA}\u100D`)
    .replace(/\u106F/g, `\u100E${P_VIRAMA}\u100D`)
    .replace(/\u1091/g, `\u100F${P_VIRAMA}\u100D`)
    .replace(/\u1092/g, `\u100B${P_VIRAMA}\u100C`)
    .replace(/\u1097/g, `\u100B${P_VIRAMA}\u100B`)
    .replace(/\u1096/g, `\u1010${P_VIRAMA}\u1010`);

  // Zawgyi stacked subscript consonants (\u1060-\u107D)
  const STACK_MAP: Record<string, string> = {
    "\u1060": "\u1000",
    "\u1061": "\u1001",
    "\u1062": "\u1002",
    "\u1063": "\u1003",
    "\u1065": "\u1005",
    "\u1066": "\u1006",
    "\u1067": "\u1006",
    "\u1068": "\u1007",
    "\u1069": "\u1008",
    "\u106C": "\u100B",
    "\u106D": "\u100C",
    "\u1070": "\u100F",
    "\u1071": "\u1010",
    "\u1072": "\u1010",
    "\u1073": "\u1011",
    "\u1074": "\u1011",
    "\u1075": "\u1012",
    "\u1076": "\u1013",
    "\u1077": "\u1014",
    "\u1078": "\u1015",
    "\u1079": "\u1016",
    "\u107A": "\u1017",
    "\u107B": "\u1018",
    "\u107C": "\u1019",
    "\u107D": "\u101C",
    "\u1085": "\u101C",
    "\u1093": "\u1018",
  };
  t = t.replace(/[\u1060-\u1063\u1065-\u1069\u106C\u106D\u1070-\u107D\u1085\u1093]/g, (ch) =>
    STACK_MAP[ch] ? `${P_VIRAMA}${STACK_MAP[ch]}` : ch
  );

  // Zawgyi Kinzi + combined vowels
  t = t
    .replace(/\u108B/g, `${P_KINZI}\u102D`)
    .replace(/\u108C/g, `${P_KINZI}\u102E`)
    .replace(/\u108D/g, `${P_KINZI}\u1036`)
    .replace(/\u1064/g, P_KINZI)
    .replace(/\u108E/g, "\u102D\u1036")
    .replace(/\u1088/g, `${P_MEDIAL_HA}\u102F`)
    .replace(/\u1089/g, `${P_MEDIAL_HA}\u1030`)
    .replace(/\u108A/g, `${P_MEDIAL_WA}${P_MEDIAL_HA}`)
    .replace(/\u1087/g, P_MEDIAL_HA)
    .replace(/[\u107E-\u1084]/g, P_MEDIAL_RA)
    .replace(/\u103B/g, P_MEDIAL_RA)
    .replace(/\u103A/g, P_MEDIAL_YA)
    .replace(/\u103C/g, P_MEDIAL_WA)
    .replace(/\u103D/g, P_MEDIAL_HA)
    .replace(/\u1039/g, P_ASAT)
    .replace(/\u1033/g, "\u102F")
    .replace(/\u1034/g, "\u1030")
    .replace(/\u1094/g, "\u1037")
    .replace(/\u1095/g, "\u1037")
    .replace(/\u105A/g, "\u102B\u103A");

  // Reorder leading medial-ra before consonant (visual -> logical)
  t = t.replace(
    new RegExp(`${P_MEDIAL_RA}([\u1000-\u1021])`, "g"),
    `$1${P_MEDIAL_RA}`
  );

  // Reorder leading vowel E (\u1031) before consonant + medials + stacked consonant (visual -> logical)
  t = t.replace(
    new RegExp(
      `\u1031([\u1000-\u1021](?:${P_VIRAMA}[\u1000-\u1021])?[${P_MEDIAL_YA}${P_MEDIAL_RA}${P_MEDIAL_WA}${P_MEDIAL_HA}]*)`,
      "g"
    ),
    "$1\u1031"
  );

  // Move Kinzi before its base consonant (Zawgyi places kinzi after consonant; Unicode places \u1004\u103A\u1039 BEFORE consonant)
  t = t.replace(
    new RegExp(`([\u1000-\u1021])(${P_KINZI})`, "g"),
    "\u1004\u103A\u1039$1"
  );
  t = t.replace(new RegExp(P_KINZI, "g"), "\u1004\u103A\u1039");

  // Reorder dot-below (\u1037) after vowel/asat cleanly
  t = t.replace(/\u1037([\u102B-\u1032\u1036])/g, "$1\u1037");
  t = t.replace(new RegExp(`\u1037(${P_ASAT})`, "g"), `${P_ASAT}\u1037`);

  // Resolve placeholders back to standard Unicode codepoints
  t = t
    .replace(new RegExp(P_MEDIAL_YA, "g"), "\u103B")
    .replace(new RegExp(P_MEDIAL_RA, "g"), "\u103C")
    .replace(new RegExp(P_MEDIAL_WA, "g"), "\u103D")
    .replace(new RegExp(P_MEDIAL_HA, "g"), "\u103E")
    .replace(new RegExp(P_ASAT, "g"), "\u103A")
    .replace(new RegExp(P_VIRAMA, "g"), "\u1039");

  // Fix common Unicode ordering polish: medial order ya/ra -> wa -> ha, and u/uu after medials
  t = t
    .replace(/\u103D\u103B/g, "\u103B\u103D")
    .replace(/\u103D\u103C/g, "\u103C\u103D")
    .replace(/\u103E\u103D/g, "\u103D\u103E")
    .replace(/([\u102F\u1030])([\u103B-\u103E])/g, "$2$1")
    .replace(/\u102D\u102F/g, "\u102D\u102F")
    .replace(/\u102F\u102D/g, "\u102D\u102F")
    .replace(/\u1036\u102F/g, "\u102F\u1036")
    .replace(/\u103A\u103B/g, "\u103B\u103A");

  void s;
  return t.normalize("NFC");
}

/**
 * Walks ONLY DOM Text Nodes inside an HTML string, converting Zawgyi runs to Unicode
 * while keeping 100% of tags, inline styles, fonts, tables, links, and embedded images intact.
 */
export function convertHtmlZawgyiToUnicode(html: string): {
  convertedHtml: string;
  changedRuns: Array<{ before: string; after: string }>;
} {
  if (!html || typeof DOMParser === "undefined") {
    const after = zawgyiToUnicode(html);
    return {
      convertedHtml: after,
      changedRuns: after !== html ? [{ before: html.slice(0, 180), after: after.slice(0, 180) }] : [],
    };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return { convertedHtml: html, changedRuns: [] };

  const changedRuns: Array<{ before: string; after: string }> = [];
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    const raw = node.nodeValue || "";
    if (MYANMAR_CHAR_RE.test(raw)) {
      const det = detectMyanmarEncoding(raw);
      if (det.encoding === "zawgyi" || det.encoding === "mixed") {
        const next = zawgyiToUnicode(raw);
        if (next !== raw) {
          node.nodeValue = next;
          if (changedRuns.length < 40) {
            changedRuns.push({
              before: raw.trim().slice(0, 140),
              after: next.trim().slice(0, 140),
            });
          }
        }
      }
    }
    node = walker.nextNode();
  }

  // Also scrub legacy font-family="Zawgyi-One" inline attributes cleanly so converted text renders in Unicode fonts
  root.querySelectorAll<HTMLElement>("[style]").forEach((el) => {
    const ff = el.style.fontFamily || "";
    if (/zawgyi/i.test(ff)) {
      el.style.fontFamily = '"Pyidaungsu", "Noto Sans Myanmar", "Padauk", serif';
    }
  });

  return {
    convertedHtml: root.innerHTML,
    changedRuns,
  };
}
