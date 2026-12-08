/**
 * Neko Keyboard v2.1 Modular Extras Engine
 * - Toolbar Tier Presets (Simple / Student / Seller / Advanced) + Gboard-style All Features Catalog
 * - Clipboard Entity Extractor (Phone, Email, URL, MMK Currency, OTP, Date)
 * - Saved Fancy Text Vault (localStorage persistence)
 * - Safe Recursive-Descent Calculator Evaluator (with Backspace / CE / C support)
 * - Bilingual Keyboard Translator (Offline Mini Dictionary + Zero-Key Google Translate endpoint)
 * - Personal Shortcut Dynamic Variables ({date}, {time}, {shop})
 */

export type KeyboardToolbarTier = "simple" | "student" | "seller" | "advanced";

export type ToolbarToolId =
  | "copy"
  | "paste"
  | "clipboard"
  | "emoji"
  | "translate"
  | "ocr"
  | "calculator"
  | "vault"
  | "pali"
  | "grammar"
  | "myanmar_assist"
  | "fancy_vault"
  | "modes"
  | "incognito";

export interface ToolbarToolMeta {
  id: ToolbarToolId;
  icon: string;
  labelEn: string;
  labelMy: string;
  descMy: string;
}

export const ALL_KEYBOARD_TOOLS_CATALOG: ToolbarToolMeta[] = [
  { id: "emoji", icon: "😊", labelEn: "Emoji & Kaomoji", labelMy: "အီမိုဂျီ ရှာရန်", descMy: "Search on main keyboard · Skin tones & Gender" },
  { id: "clipboard", icon: "📋", labelEn: "Clipboard Manager", labelMy: "ကလစ်ဘုတ် စီမံရန်", descMy: "Edit, Multi-select, Pin, Images & Smart Info" },
  { id: "translate", icon: "🌍", labelEn: "Translate", labelMy: "ဘာသာပြန်ရန်", descMy: "MY ↔ EN instant keyboard translation" },
  { id: "ocr", icon: "📷", labelEn: "Scan Text (OCR)", labelMy: "ဓာတ်ပုံမှ စာဖတ်", descMy: "Extract Myanmar + English text from image" },
  { id: "calculator", icon: "🧮", labelEn: "Calculator", labelMy: "ဂဏန်းတွက်စက်", descMy: "Fast keypad with ⌫ Delete & instant paste" },
  { id: "pali", icon: "☸️", labelEn: "Pāḷi Converter", labelMy: "ပါဠိ / ပါဌ်ဆင့်", descMy: "Multi-script Pāḷi converter & Unicode explorer" },
  { id: "grammar", icon: "📘", labelEn: "English Grammar", labelMy: "အင်္ဂလိပ် သဒ္ဒါ", descMy: "Harper WASM multi-fix + 481 sentence patterns" },
  { id: "myanmar_assist", icon: "🪄", labelEn: "Myanmar Assistant", labelMy: "မြန်မာစာ စာဟန်", descMy: "Literary, Honorifics, Spelling & Inclusivity" },
  { id: "fancy_vault", icon: "💎", labelEn: "Fancy Text Vault", labelMy: "အလှစာသား သိမ်းဆည်း", descMy: "Save, preview & reuse favorite Fancy fonts" },
  { id: "vault", icon: "🔐", labelEn: "Autofill Vault", labelMy: "ကိုယ်ရေး / စကားဝှက်", descMy: "Quick-insert Name, Email, Address & Passwords" },
  { id: "modes", icon: "🧩", labelEn: "Domain Modes", labelMy: "လုပ်ငန်း မုဒ်များ", descMy: "Student, Writer, Developer, Seller, Monastic…" },
  { id: "copy", icon: "📄", labelEn: "Copy", labelMy: "ကူးယူရန်", descMy: "Copy selected text at cursor" },
  { id: "paste", icon: "📥", labelEn: "Paste", labelMy: "ချထည့်ရန်", descMy: "Paste latest clipboard item" },
  { id: "incognito", icon: "🕶️", labelEn: "Incognito", labelMy: "Incognito မုဒ်", descMy: "Pause learning & clipboard capture" },
];

export const TOOLBAR_TIER_PRESETS: Record<
  KeyboardToolbarTier,
  { labelEn: string; labelMy: string; desc: string; tools: ToolbarToolId[] }
> = {
  simple: {
    labelEn: "Simple",
    labelMy: "ရိုးရှင်း",
    desc: "Clean minimal typing: Copy, Paste, Clipboard, Emoji",
    tools: ["copy", "paste", "clipboard", "emoji"],
  },
  student: {
    labelEn: "Student",
    labelMy: "ကျောင်းသား",
    desc: "Study focus: Emoji, Clipboard, Grammar, Translate, Pāḷi, Calculator",
    tools: ["clipboard", "emoji", "grammar", "translate", "pali", "calculator"],
  },
  seller: {
    labelEn: "Seller",
    labelMy: "ဆိုင်ရှင်",
    desc: "Online shop speed: Clipboard, Paste, Calculator, Emoji, Translate, OCR",
    tools: ["paste", "clipboard", "calculator", "emoji", "translate", "ocr"],
  },
  advanced: {
    labelEn: "Advanced",
    labelMy: "အဆင့်မြင့်",
    desc: "All power tools: Clipboard, Emoji, Translate, OCR, Calc, Grammar, Pāḷi, Fancy, Vault",
    tools: ["copy", "paste", "clipboard", "emoji", "translate", "ocr", "calculator", "grammar", "myanmar_assist", "pali", "fancy_vault", "vault", "incognito"],
  },
};

// ============================================================================
// Clipboard Smart Entity Extraction (Extracted Info)
// ============================================================================
export interface ClipboardExtractedEntity {
  kind: "otp" | "phone" | "email" | "url" | "amount";
  label: string;
  value: string;
}

export function extractClipboardEntities(text: string): ClipboardExtractedEntity[] {
  if (!text) return [];
  const results: ClipboardExtractedEntity[] = [];
  const seen = new Set<string>();
  const push = (kind: ClipboardExtractedEntity["kind"], label: string, value: string) => {
    const clean = value.trim();
    const key = `${kind}:${clean}`;
    if (!clean || seen.has(key)) return;
    seen.add(key);
    results.push({ kind, label, value: clean });
  };

  // OTP codes near OTP/code keywords or 4-8 digit standalone tokens
  const otpRe = /(?:otp|code|pin|verify|verification|ကုဒ်)[\s:=-]*(\d{4,8})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = otpRe.exec(text)) !== null) {
    push("otp", `🔢 OTP ${m[1]}`, m[1]);
  }

  // Myanmar & international phone numbers
  const phoneRe = /(?:\+?95[\s-]?0?9|09|\+\d{1,3}[\s-]?)[\d\s-]{6,12}/g;
  while ((m = phoneRe.exec(text)) !== null) {
    const compact = m[0].replace(/\s+/g, " ").trim();
    if (compact.replace(/\D/g, "").length >= 7) push("phone", `📞 ${compact}`, compact);
  }

  // Emails
  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  while ((m = emailRe.exec(text)) !== null) {
    push("email", `✉️ ${m[0]}`, m[0]);
  }

  // URLs
  const urlRe = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  while ((m = urlRe.exec(text)) !== null) {
    push("url", `🔗 ${m[0].slice(0, 26)}${m[0].length > 26 ? "…" : ""}`, m[0]);
  }

  // MMK / USD currency amounts
  const amtRe = /(?:\$|USD\s*|MMK\s*)?[\d,]{3,}(?:\.\d+)?\s*(?:ကျပ်|Ks|ks|MMK|Kyats?)\b|\$[\d,]+(?:\.\d{1,2})?/g;
  while ((m = amtRe.exec(text)) !== null) {
    push("amount", `💰 ${m[0].trim()}`, m[0].trim());
  }

  return results.slice(0, 8);
}

// ============================================================================
// Saved Fancy Text Vault
// ============================================================================
export interface SavedFancyClip {
  id: string;
  text: string;
  fontId: string;
  createdAt: number;
}

const FANCY_VAULT_KEY = "nekofolio_saved_fancy_vault_v1";

const DEFAULT_FANCY_CLIPS: SavedFancyClip[] = [
  { id: "fc-1", text: "✨ 𝓝𝓮𝓴𝓸 𝓚𝓮𝔂𝓫𝓸𝓪𝓻𝓭 ✨", fontId: "script", createdAt: 1700000000001 },
  { id: "fc-2", text: "【 𝐎𝐧𝐥𝐢𝐧𝐞 𝐒𝐡𝐨𝐩 · 𝐑𝐞𝐚𝐝𝐲 𝐒𝐭𝐨𝐜𝐤 】", fontId: "bold_serif", createdAt: 1700000000002 },
  { id: "fc-3", text: "♡₊˚ 𝐓𝐡𝐚𝐧𝐤 𝐲𝐨𝐮 𝐬𝐨 𝐦𝐮𝐜𝐡 ˚₊♡", fontId: "bold_serif", createdAt: 1700000000003 },
];

export function loadSavedFancyClips(): SavedFancyClip[] {
  try {
    const raw = localStorage.getItem(FANCY_VAULT_KEY);
    if (!raw) return DEFAULT_FANCY_CLIPS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_FANCY_CLIPS;
  } catch {
    return DEFAULT_FANCY_CLIPS;
  }
}

export function saveFancyClipItem(text: string, fontId: string): SavedFancyClip[] {
  const clean = text.trim();
  if (!clean) return loadSavedFancyClips();
  const current = loadSavedFancyClips().filter((c) => c.text !== clean);
  const next: SavedFancyClip[] = [
    { id: `fc-${Date.now().toString(36)}`, text: clean, fontId, createdAt: Date.now() },
    ...current,
  ].slice(0, 40);
  try {
    localStorage.setItem(FANCY_VAULT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function deleteSavedFancyClipItem(id: string): SavedFancyClip[] {
  const next = loadSavedFancyClips().filter((c) => c.id !== id);
  try {
    localStorage.setItem(FANCY_VAULT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

// ============================================================================
// Safe Arithmetic Expression Calculator (Zero eval)
// ============================================================================
export function evaluateCalculatorExpression(rawExpr: string): { ok: boolean; value: number; formatted: string } {
  const cleaned = rawExpr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  if (!cleaned || !/^[0-9+\-*/().%]+$/.test(cleaned)) {
    return { ok: false, value: 0, formatted: "" };
  }
  let pos = 0;
  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === "+" || cleaned[pos] === "-")) {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  };
  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < cleaned.length && (cleaned[pos] === "*" || cleaned[pos] === "/" || cleaned[pos] === "%")) {
      const op = cleaned[pos++];
      const rhs = parseFactor();
      if (op === "*") val *= rhs;
      else if (op === "/") val = rhs === 0 ? NaN : val / rhs;
      else val = val * (rhs / 100);
    }
    return val;
  };
  const parseFactor = (): number => {
    if (cleaned[pos] === "+") {
      pos++;
      return parseFactor();
    }
    if (cleaned[pos] === "-") {
      pos++;
      return -parseFactor();
    }
    if (cleaned[pos] === "(") {
      pos++;
      const inner = parseExpr();
      if (cleaned[pos] === ")") pos++;
      return inner;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos++;
    if (start === pos) return NaN;
    return Number(cleaned.slice(start, pos));
  };
  try {
    const res = parseExpr();
    if (pos !== cleaned.length || !Number.isFinite(res)) {
      return { ok: false, value: 0, formatted: "" };
    }
    const rounded = Math.round(res * 1000000) / 1000000;
    const formatted = Number.isInteger(rounded)
      ? rounded.toLocaleString("en-US")
      : rounded.toLocaleString("en-US", { maximumFractionDigits: 4 });
    return { ok: true, value: rounded, formatted };
  } catch {
    return { ok: false, value: 0, formatted: "" };
  }
}

// ============================================================================
// Dynamic Variables for Personal Shortcuts ({date}, {time}, {shop})
// ============================================================================
export function expandDynamicVariables(text: string, shopName = "Neko Shop"): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 5);
  return text
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{time\}/gi, timeStr)
    .replace(/\{shop\}/gi, shopName);
}

// ============================================================================
// Keyboard Translator (Offline Mini Dictionary + Zero-Key Google Translate API)
// ============================================================================
const OFFLINE_EN_MY_GLOSSARY: Array<[string, string]> = [
  ["hello", "မင်္ဂလာပါ"],
  ["hi", "မင်္ဂလာပါ"],
  ["good morning", "မင်္ဂလာနံနက်ခင်းပါ"],
  ["good night", "ကောင်းသောညပါ"],
  ["thank you", "ကျေးဇူးတင်ပါတယ်"],
  ["thanks", "ကျေးဇူးတင်ပါတယ်"],
  ["how are you", "နေကောင်းလား"],
  ["i am fine", "နေကောင်းပါတယ်"],
  ["how much", "ဈေးဘယ်လောက်လဲ"],
  ["price", "ဈေးနှုန်း"],
  ["available", "လက်ကျန်ရှိပါတယ်"],
  ["out of stock", "ပစ္စည်းကုန်သွားပါပြီ"],
  ["delivery", "ပို့ဆောင်ခ"],
  ["order", "အော်ဒါ"],
  ["address", "လိပ်စာ"],
  ["phone number", "ဖုန်းနံပါတ်"],
  ["please", "ကျေးဇူးပြု၍"],
  ["sorry", "တောင်းပန်ပါတယ်"],
  ["wait a moment", "ခဏလေးစောင့်ပါ"],
  ["love you", "ချစ်တယ်"],
  ["ok", "ဟုတ်ကဲ့ အိုကေပါ"],
  ["yes", "ဟုတ်ကဲ့"],
  ["no", "မဟုတ်ပါ"],
];

export type TranslateLangCode = "my" | "en" | "th" | "ja" | "ko" | "zh-CN";

export const TRANSLATE_LANG_OPTIONS: Array<{ code: TranslateLangCode; label: string }> = [
  { code: "my", label: "မြန်မာ (MM)" },
  { code: "en", label: "English (EN)" },
  { code: "th", label: "ไทย (TH)" },
  { code: "ja", label: "日本語 (JA)" },
  { code: "ko", label: "한국어 (KO)" },
  { code: "zh-CN", label: "中文 (ZH)" },
];

export async function translateKeyboardText(
  rawText: string,
  sourceLang: "auto" | TranslateLangCode,
  targetLang: TranslateLangCode
): Promise<{ translated: string; mode: "google-live" | "offline-dict" }> {
  const clean = rawText.trim();
  if (!clean) return { translated: "", mode: "offline-dict" };
  const lower = clean.toLowerCase();

  // Check instant offline dictionary first for ultra-fast responses
  if ((sourceLang === "en" || sourceLang === "auto") && targetLang === "my") {
    const exact = OFFLINE_EN_MY_GLOSSARY.find(([en]) => en === lower);
    if (exact && !navigator.onLine) return { translated: exact[1], mode: "offline-dict" };
  }
  if ((sourceLang === "my" || sourceLang === "auto") && targetLang === "en") {
    const exactRev = OFFLINE_EN_MY_GLOSSARY.find(([, my]) => my === clean);
    if (exactRev && !navigator.onLine) return { translated: exactRev[0], mode: "offline-dict" };
  }

  // Try zero-key public Google Translate Web endpoint when online
  if (typeof fetch === "function" && (typeof navigator === "undefined" || navigator.onLine !== false)) {
    try {
      const ctrl = new AbortController();
      const tid = window.setTimeout(() => ctrl.abort(), 5000);
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
        sourceLang
      )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(clean)}`;
      const res = await fetch(url, { signal: ctrl.signal });
      window.clearTimeout(tid);
      if (res.ok) {
        const data = (await res.json()) as unknown;
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const joined = (data[0] as unknown[])
            .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
            .join("")
            .trim();
          if (joined) return { translated: joined, mode: "google-live" };
        }
      }
    } catch {
      // Fall back silently to offline dictionary below
    }
  }

  // Offline phrase fallback
  for (const [en, my] of OFFLINE_EN_MY_GLOSSARY) {
    if (targetLang === "my" && lower.includes(en)) return { translated: my, mode: "offline-dict" };
    if (targetLang === "en" && clean.includes(my)) return { translated: en, mode: "offline-dict" };
  }
  return {
    translated: targetLang === "my" ? clean : clean,
    mode: "offline-dict",
  };
}
