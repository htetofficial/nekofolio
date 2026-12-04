/**
 * Universal Myanmar Script, Monastic Pāḷi/Sanskrit, Roman Pāḷi & Ethnic Explorer Data + Transliteration Engine
 *
 * Powered by authentic open-source & standards datasets:
 *   - Official Unicode Character Database (UnicodeData.txt) for Myanmar Core (U+1000–109F),
 *     Extended-A (U+AA60–AA7F), Extended-B (U+A9E0–A9FE), Extended-C (U+116D0–116E3)
 *   - Path Nirvana Foundation Pāḷi Script Converter (`pnfo/pali-script-converter`) across 17+ scripts
 *   - Ven. Yuttadhammo `ask-pali-keyboard` Tipiṭaka Pāḷi lexicon + Digital Pāli Reader Velthuis rules
 */

import ucdRaw from "../assets/myanmar-unicode-ucd.json";
import { convert as pnfoConvert, convertAny as pnfoConvertAny, Script as PnfoScript } from "../vendor/pnfoPaliScript";

export const KINZI_SEQ = "\u1004\u103A\u1039"; // င်္ (င + ် + ္)
export const VIRAMA_MARK = "\u1039"; // ◌္ (Stacking key)

export interface UnicodeBlockMeta {
  id: "myanmar" | "ext-a" | "ext-b" | "ext-c";
  ucdBlock: "core" | "ext-a" | "ext-b" | "ext-c";
  title: string;
  rangeLabel: string;
  start: number;
  end: number;
}

export const MYANMAR_UNICODE_BLOCKS: UnicodeBlockMeta[] = [
  { id: "myanmar", ucdBlock: "core", title: "Myanmar Core", rangeLabel: "U+1000–109F", start: 0x1000, end: 0x109f },
  { id: "ext-a", ucdBlock: "ext-a", title: "Myanmar Extended-A", rangeLabel: "U+AA60–AA7F", start: 0xaa60, end: 0xaa7f },
  { id: "ext-b", ucdBlock: "ext-b", title: "Myanmar Extended-B", rangeLabel: "U+A9E0–A9FE", start: 0xa9e0, end: 0xa9fe },
  { id: "ext-c", ucdBlock: "ext-c", title: "Myanmar Extended-C", rangeLabel: "U+116D0–116E3", start: 0x116d0, end: 0x116e3 },
];

export interface UnicodeCharEntry {
  cp: number;
  hex: string;
  char: string;
  display: string;
  isMark: boolean;
  name: string;
  category: string;
}

type RawUcdRow = { hex: string; cp: number; name: string; cat: string; block: string };
const UCD_ROWS = ucdRaw as RawUcdRow[];

export function getUnicodeBlockChars(block: UnicodeBlockMeta): UnicodeCharEntry[] {
  return UCD_ROWS
    .filter((row) => row.block === block.ucdBlock)
    .map((row) => {
      const ch = String.fromCodePoint(row.cp);
      const isMark = row.cat === "Mn" || row.cat === "Mc";
      return {
        cp: row.cp,
        hex: `U+${row.hex}`,
        char: ch,
        display: isMark ? `\u25CC${ch}` : ch,
        isMark,
        name: row.name,
        category: row.cat,
      };
    });
}

export const PALI_IMPORTANT_CONSONANTS = [
  "ဃ", "ဈ", "ဉ", "ည", "ဋ", "ဌ", "ဍ", "ဎ", "ဏ", "ဓ", "ဘ", "ဠ", "ဿ",
];

export const PALI_VOWELS = ["အ", "ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"];

export const PALI_CONJUNCTS = [
  "က္က", "က္ခ", "ဂ္ဂ", "ဂ္ဃ", "င္က", "င္ဂ", "စ္စ", "စ္ဆ", "ဇ္ဇ", "ဉ္စ",
  "ဉ္ဇ", "ည္ည", "ဋ္ဋ", "ဋ္ဌ", "ဍ္ဍ", "ဍ္ဎ", "ဏ္ဏ", "ဏ္ဍ", "တ္တ", "တ္ထ",
  "ဒ္ဒ", "ဒ္ဓ", "န္န", "န္တ", "န္ဒ", "ပ္ပ", "ပ္ဖ", "ဗ္ဗ", "ဗ္ဘ", "မ္မ",
  "မ္ပ", "မ္ဗ", "ယ္ယ", "လ္လ", "သ္သ", "ဟ္မ", "ဟ္န",
];

export const PALI_KINZI_COMBOS = [
  "င်္", "င်္က", "င်္ခ", "င်္ဂ", "င်္ဃ", "ကျ", "ကြ", "ကွ", "ကှ", "ကျွ", "ကြွ",
];

export interface SanskritCharSpec {
  char: string;
  display: string;
  unicode: string;
  sound: string;
}

export const SANSKRIT_MYANMAR_CHARS: SanskritCharSpec[] = [
  { char: "\u1050", display: "ၐ", unicode: "U+1050", sound: "śa" },
  { char: "\u1051", display: "ၑ", unicode: "U+1051", sound: "ṣa" },
  { char: "\u1052", display: "ၒ", unicode: "U+1052", sound: "ṛ" },
  { char: "\u1053", display: "ၓ", unicode: "U+1053", sound: "ṝ" },
  { char: "\u1054", display: "ၔ", unicode: "U+1054", sound: "ḷ" },
  { char: "\u1055", display: "ၕ", unicode: "U+1055", sound: "ḹ" },
  { char: "\u1056", display: "◌ၖ", unicode: "U+1056", sound: "Vocalic R" },
  { char: "\u1057", display: "◌ၗ", unicode: "U+1057", sound: "Vocalic RR" },
  { char: "\u1058", display: "◌ၘ", unicode: "U+1058", sound: "Vocalic L" },
  { char: "\u1059", display: "◌ၙ", unicode: "U+1059", sound: "Vocalic LL" },
];

export const ROMAN_PALI_LOWER = ["ā", "ī", "ū", "ṅ", "ñ", "ṭ", "ḍ", "ṇ", "ḷ", "ṃ", "ṁ"];
export const ROMAN_PALI_UPPER = ["Ā", "Ī", "Ū", "Ṅ", "Ñ", "Ṭ", "Ḍ", "Ṇ", "Ḷ", "Ṃ", "Ṁ"];
export const SANSKRIT_IAST_LOWER = ["ṛ", "ṝ", "ḹ", "ś", "ṣ", "ḥ"];
export const SANSKRIT_IAST_UPPER = ["Ṛ", "Ṝ", "Ḹ", "Ś", "Ṣ", "Ḥ"];

export const CONTROL_FORMAT_KEYS = [
  { label: "ZWJ", char: "\u200D", desc: "Zero Width Joiner" },
  { label: "ZWNJ", char: "\u200C", desc: "Zero Width Non-Joiner" },
  { label: "NBSP", char: "\u00A0", desc: "Non-Breaking Space" },
  { label: "ZWSP", char: "\u200B", desc: "Zero Width Space" },
];

export interface SymbolCategoryGroup {
  id: string;
  label: string;
  items: string[];
}

export const CATEGORIZED_SYMBOLS: SymbolCategoryGroup[] = [
  {
    id: "religious",
    label: "☸ ဘာသာရေး",
    items: ["☸", "卍", "卐", "ॐ", "࿗", "࿘"],
  },
  {
    id: "literary",
    label: "📖 စာပေ/ပုံနှိပ်",
    items: ["‘", "’", "“", "”", "«", "»", "‹", "›", "…", "—", "–", "•", "※", "§", "¶", "†", "‡", "★", "☆", "၊", "။", "၌", "၍", "၎", "၎င်း", "၏"],
  },
  {
    id: "math",
    label: "∑ သင်္ချာ",
    items: ["+", "−", "×", "÷", "=", "≠", "≈", "±", "<", ">", "≤", "≥", "∞", "√", "∑", "∫", "π", "∆", "²", "³", "½", "¼", "¾"],
  },
  {
    id: "arrows",
    label: "→ မြှား",
    items: ["←", "→", "↑", "↓", "↔", "↕", "⇒", "⇔", "➜"],
  },
  {
    id: "checks",
    label: "✓ အမှတ်အသား",
    items: ["✓", "✔", "✗", "✘", "☑", "☐", "☒", "○", "●", "□", "■", "◆", "◇"],
  },
  {
    id: "currency",
    label: "฿ ငွေကြေး",
    items: ["$", "¢", "€", "£", "¥", "฿", "₹", "₩", "₭", "₮", "₱", "₿", "ကျပ်", "%", "‰", "©", "®", "™"],
  },
  {
    id: "standard",
    label: "@ ပုံမှန်",
    items: ["!", "?", "@", "#", "&", "*", "_", "/", "\\", ":", ";", "(", ")", "[", "]", "{", "}", "|", "~"],
  },
];

export interface EthnicExtensionGroup {
  id: string;
  label: string;
  items: string[];
}

export const ETHNIC_EXTENSION_GROUPS: EthnicExtensionGroup[] = [
  { id: "mon", label: "မွန် (Mon)", items: ["ဨ", "ဳ", "ဴ", "ဵ", "ၚ", "ၛ", "ၜ", "ၝ", "ၞ", "ၟ", "ၠ"] },
  {
    id: "shan",
    label: "ရှမ်း (Shan + ဂဏန်း)",
    items: [
      "ဢ", "ၵ", "ၶ", "ၷ", "ၸ", "ၹ", "ၺ", "ၻ", "ၼ", "ၽ", "ၾ", "ၿ", "ႀ", "ႁ",
      "ႂ", "ႃ", "ႄ", "ႅ", "ႆ", "ႇ", "ႈ", "ႉ", "ႊ", "ႋ", "ႌ", "ႍ", "႞", "႟",
      "႐", "႑", "႒", "႓", "႔", "႕", "႖", "႗", "႘", "႙",
    ],
  },
  { id: "sgaw", label: "စကောကရင်", items: ["ၡ", "ၢ", "ၣ", "ၤ"] },
  { id: "pwo", label: "ပိုးကရင်", items: ["ၥ", "ၦ", "ၧ", "ၨ", "ၩ", "ၪ", "ၫ", "ၬ", "ၭ", "ၮ", "ၯ", "ၰ"] },
  { id: "pao-kayah", label: "ပအိုဝ်း & ကယား/ဂေဘား", items: ["ꩻ", "ၱ", "ၲ", "ၳ", "ၴ"] },
  { id: "palaung", label: "ပလောင် (Palaung)", items: ["ႎ", "ႏ", "ꩾ", "ꩿ"] },
  {
    id: "khamti",
    label: "ခမ်းတီး (Khamti)",
    items: ["ꩠ", "ꩡ", "ꩢ", "ꩣ", "ꩤ", "ꩥ", "ꩦ", "ꩧ", "ꩨ", "ꩩ", "ꩪ", "ꩫ", "ꩬ", "ꩭ", "ꩮ", "ꩯ", "ꩰ", "ꩱ", "ꩲ", "ꩳ", "ꩴ", "ꩵ", "ꩶ", "ႚ", "ႛ"],
  },
  {
    id: "tai-laing",
    label: "တိုင်လိုင် (Tai Laing)",
    items: ["ꧧ", "ꧨ", "ꧩ", "ꧪ", "ꧫ", "ꧬ", "ꧭ", "ꧮ", "ꧯ", "ꧺ", "ꧻ", "ꧼ", "ꧽ", "ꧾ", "ꩼ", "ꩽ"],
  },
  { id: "shan-pali", label: "Shan Pali", items: ["ꧠ", "ꧡ", "ꧢ", "ꧣ", "ꧤ", "ꧥ", "ꧦ"] },
];

// Velthuis input replacement rules (matches Digital Pāḷi Reader / Tipitaka.org standard)
export const VELTHUIS_REPLACEMENTS: Array<[RegExp, string]> = [
  [/aa/g, "ā"],
  [/AA/g, "Ā"],
  [/ii/g, "ī"],
  [/II/g, "Ī"],
  [/uu/g, "ū"],
  [/UU/g, "Ū"],
  [/"n/g, "ṅ"],
  [/"N/g, "Ṅ"],
  [/~n/g, "ñ"],
  [/~N/g, "Ñ"],
  [/\.t/g, "ṭ"],
  [/\.T/g, "Ṭ"],
  [/\.d/g, "ḍ"],
  [/\.D/g, "Ḍ"],
  [/\.n/g, "ṇ"],
  [/\.N/g, "Ṇ"],
  [/\.l/g, "ḷ"],
  [/\.L/g, "Ḷ"],
  [/\.m/g, "ṃ"],
  [/\.M/g, "Ṃ"],
  [/\.s/g, "ṣ"],
  [/\.S/g, "Ṣ"],
  [/\.r/g, "ṛ"],
  [/\.R/g, "Ṛ"],
  [/\.h/g, "ḥ"],
  [/\.H/g, "Ḥ"],
];

export function applyVelthuisConversion(input: string): string {
  let out = input;
  for (const [re, rep] of VELTHUIS_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out;
}

const EXACT_ROMAN_PALI_TO_MYANMAR: Record<string, string> = {
  buddha: "ဗုဒ္ဓ",
  buddho: "ဗုဒ္ဓေါ",
  dhamma: "ဓမ္မ",
  dhammo: "ဓမ္မော",
  sangha: "သံဃ",
  "saṅgha": "သံဃ",
  sangho: "သံဃော",
  "saṅgho": "သံဃော",
  bhikkhu: "ဘိက္ခု",
  bhikkhuni: "ဘိက္ခုနီ",
  "panna": "ပညာ",
  "paññā": "ပညာ",
  "pañña": "ပညာ",
  metta: "မေတ္တာ",
  "mettā": "မေတ္တာ",
  nibbana: "နိဗ္ဗာန",
  "nibbāna": "နိဗ္ဗာန",
  tipitaka: "တိပိဋက",
  "tipiṭaka": "တိပိဋက",
  anicca: "အနိစ္စ",
  dukkha: "ဒုက္ခ",
  anatta: "အနတ္တ",
  "anattā": "အနတ္တ",
  namo: "နမော",
  tassa: "တဿ",
  bhagavato: "ဘဂဝတော",
  arahato: "အရဟတော",
  sammasambuddhassa: "သမ္မာသမ္ဗုဒ္ဓဿ",
  "sammāsambuddhassa": "သမ္မာသမ္ဗုဒ္ဓဿ",
  karuna: "ကရုဏာ",
  "karuṇā": "ကရုဏာ",
  mudita: "မုဒိတာ",
  "muditā": "မုဒိတာ",
  upekkha: "ဥပေက္ခာ",
  "upekkhā": "ဥပေက္ခာ",
  sila: "သီလ",
  "sīla": "သီလ",
  samadhi: "သမာဓိ",
  "samādhi": "သမာဓိ",
  kamma: "ကမ္မ",
  sutta: "သုတ္တ",
  vinaya: "ဝိနယ",
  abhidhamma: "အဘိဓမ္မ",
  sadhu: "သာဓု",
  "sādhu": "သာဓု",
};

const ROMAN_PALI_CONSONANTS: Array<[string, string]> = [
  ["kh", "ခ"], ["gh", "ဃ"], ["ch", "ဆ"], ["jh", "ဈ"],
  ["ṭh", "ဌ"], ["ḍh", "ဎ"], ["th", "ထ"], ["dh", "ဓ"],
  ["ph", "ဖ"], ["bh", "ဘ"],
  ["ṅ", "င"], ["ñ", "ဉ"], ["ṭ", "ဋ"], ["ḍ", "ဍ"],
  ["ṇ", "ဏ"], ["ḷ", "ဠ"], ["ś", "ၐ"], ["ṣ", "ၑ"],
  ["k", "က"], ["g", "ဂ"], ["c", "စ"], ["j", "ဇ"],
  ["t", "တ"], ["d", "ဒ"], ["n", "န"],
  ["p", "ပ"], ["b", "ဗ"], ["m", "မ"],
  ["y", "ယ"], ["r", "ရ"], ["l", "လ"], ["v", "ဝ"], ["w", "ဝ"],
  ["s", "သ"], ["h", "ဟ"],
];

const ROMAN_PALI_INDEP_VOWELS: Array<[string, string]> = [
  ["ā", "အာ"], ["ī", "ဤ"], ["ū", "ဦ"], ["a", "အ"], ["i", "ဣ"], ["u", "ဥ"], ["e", "ဧ"], ["o", "ဩ"],
];

const ROMAN_PALI_DEP_VOWELS: Array<[string, string]> = [
  ["ā", "ာ"], ["ī", "ီ"], ["ū", "ူ"], ["a", ""], ["i", "ိ"], ["u", "ု"], ["e", "ေ"], ["o", "ော"],
];

function startsWithAny(s: string, i: number, entries: Array<[string, string]>): [string, string] | null {
  for (const [pat, out] of entries) {
    if (s.startsWith(pat, i)) return [pat, out];
  }
  return null;
}

export const PALI_CONVERSION_TARGETS: Array<{ code: string; label: string }> = [
  { code: PnfoScript.MY, label: "🇲🇲 မြန်မာ" },
  { code: PnfoScript.RO, label: "🔤 Roman IAST" },
  { code: PnfoScript.HI, label: "🇮🇳 Devanagari" },
  { code: PnfoScript.SI, label: "🇱🇰 Sinhala" },
  { code: PnfoScript.THAI, label: "🇹🇭 Thai" },
  { code: PnfoScript.KM, label: "🇰🇭 Khmer" },
  { code: PnfoScript.THAM, label: "☸ Tai Tham" },
  { code: PnfoScript.TIBT, label: "🏔️ Tibetan" },
  { code: PnfoScript.BRAH, label: "📜 Brahmi" },
];

/**
 * Converts Pāḷi text from any supported script (or Velthuis ASCII) to any target script
 * using the bundled Path Nirvana Foundation engine (pnfo/pali-script-converter).
 */
export function convertPaliAnyScript(raw: string, toScript: string = PnfoScript.MY): string {
  if (!raw.trim()) return "";
  const velthuisApplied = applyVelthuisConversion(raw);
  try {
    return pnfoConvertAny(velthuisApplied, toScript).trim();
  } catch {
    return pnfoConvert(velthuisApplied, PnfoScript.RO, toScript);
  }
}

/**
 * Converts Roman Pāḷi (or Velthuis ASCII Pāḷi) to canonical Myanmar Pāḷi Unicode
 * via the Path Nirvana Foundation converter (with UTN #11 -ddho -> -ဒ္ဓေါ fix).
 */
export function convertRomanPaliToMyanmar(raw: string): string {
  if (!raw.trim()) return "";
  const velthuisApplied = applyVelthuisConversion(raw);
  try {
    return pnfoConvert(velthuisApplied, PnfoScript.RO, PnfoScript.MY);
  } catch {
    const tokens = raw.split(/(\s+|[.,;!?()\[\]"']+)/);
    return tokens
      .map((tok) => {
        if (!tok || /^\s+$/.test(tok)) return tok;
        const lower = applyVelthuisConversion(tok).toLowerCase();
        if (EXACT_ROMAN_PALI_TO_MYANMAR[lower]) return EXACT_ROMAN_PALI_TO_MYANMAR[lower];
        if (!/[a-zāīūṅñṭḍṇḷṃṁśṣḥṛṝḹ]/i.test(lower)) return tok;

        let out = "";
        let i = 0;
        let prevWasConsonant = false;
        while (i < lower.length) {
          const ch = lower[i];
          if (ch === "ṃ" || ch === "ṁ") {
            out += "\u1036";
            prevWasConsonant = false;
            i++;
            continue;
          }
          const cons = startsWithAny(lower, i, ROMAN_PALI_CONSONANTS);
          if (cons) {
            const [pat, myC] = cons;
            if (prevWasConsonant) {
              if (out.endsWith("ဉ") && myC === "ဉ") {
                out = out.slice(0, -1) + "ည";
                i += pat.length;
                prevWasConsonant = true;
                continue;
              }
              out += "\u1039";
            }
            out += myC;
            i += pat.length;
            prevWasConsonant = true;
            continue;
          }
          if (prevWasConsonant) {
            const dv = startsWithAny(lower, i, ROMAN_PALI_DEP_VOWELS);
            if (dv) {
              const [vPat, myV] = dv;
              if (myV === "ာ" && out.length >= 1 && /[ခဂငဒပဝ]$/.test(out)) {
                out += "ါ";
              } else if (myV === "ော" && out.length >= 1 && /[ခဂငဒပဝ]$/.test(out)) {
                out += "ေါ";
              } else {
                out += myV;
              }
              i += vPat.length;
              prevWasConsonant = false;
              continue;
            }
          } else {
            const iv = startsWithAny(lower, i, ROMAN_PALI_INDEP_VOWELS);
            if (iv) {
              out += iv[1];
              i += iv[0].length;
              prevWasConsonant = false;
              continue;
            }
          }
          out += tok[i] || ch;
          prevWasConsonant = false;
          i++;
        }
        return out;
      })
      .join("");
  }
}

export const PALI_BUILTIN_SUGGESTIONS: Array<[string, number]> = [
  ["နမော", 950], ["တဿ", 940], ["ဘဂဝတော", 930], ["အရဟတော", 920], ["သမ္မာသမ္ဗုဒ္ဓဿ", 910],
  ["ဗုဒ္ဓံ", 900], ["ဓမ္မံ", 895], ["သံဃံ", 890], ["သရဏံ", 885], ["ဂစ္ဆာမိ", 880],
  ["ဗုဒ္ဓ", 875], ["ဓမ္မ", 870], ["သံဃ", 865], ["နိဗ္ဗာန", 860], ["တိပိဋက", 855],
  ["မေတ္တာ", 850], ["ကရုဏာ", 845], ["မုဒိတာ", 840], ["ဥပေက္ခာ", 835], ["သာဓု", 830],
  ["ဘိက္ခု", 825], ["ပညာ", 820], ["သီလ", 815], ["သမာဓိ", 810], ["ဝိပဿနာ", 805],
  ["အနိစ္စ", 800], ["ဒုက္ခ", 795], ["အနတ္တ", 790], ["ပဋိစ္စသမုပ္ပါဒ", 785], ["သတိပဋ္ဌာန", 780],
  ["ဗောဇ္ဈင်္ဂ", 775], ["သင်္ခါရ", 770], ["ဝိညာဏ", 765], ["နာမရူပ", 760], ["ဖဿ", 755],
  ["ဝေဒနာ", 750], ["တဏှာ", 745], ["ဥပါဒါန", 740], ["ဘဝ", 735], ["ဇာတိ", 730],
  ["ဇရာမရဏ", 725], ["ကုသလ", 720], ["အကုသလ", 715], ["စေတနာ", 710], ["သဒ္ဓါ", 705],
  ["ဝီရိယ", 700], ["ဟိရီ", 695], ["ဩတ္တပ္ပ", 690], ["အဟိံသာ", 685], ["ဒါန", 680],
];
