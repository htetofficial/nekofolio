import { useEffect, useState } from "react";
import {
  CornerDownLeft,
  Delete,
  Globe,
  Keyboard,
  Space,
  X,
  ArrowUp,
  Minimize2,
  Maximize2,
} from "lucide-react";

export type EthnicKeyboardId =
  | "english"
  | "myanmar3"
  | "shan"
  | "sgaw-karen"
  | "geba-karen"
  | "mon";

interface KeySpec {
  code: string; // physical key e.g. "q", "1"
  base: string;
  shift: string;
}

interface KeyboardLayoutDef {
  id: EthnicKeyboardId;
  shortTag: string;
  name: string;
  nativeLabel: string;
  credit: string;
  quickBar: string[];
  rows: KeySpec[][];
}

/**
 * Neko Multilingual Input Engine v2
 * - Includes English (QWERTY) + Myanmar3 SIL + Shan + Sgaw Karen + Geba Karen + Mon
 * - Dedicated Globe Language Switcher Key (🌐) + Ctrl+Space cycling
 * - Suppresses Tablet / iPad OS virtual keyboard automatically (`inputMode="none"`) while open
 * - Maps Laptop / Desktop physical keyboard automatically by default with live key-press feedback!
 */
export const MULTILINGUAL_KEYBOARDS: KeyboardLayoutDef[] = [
  {
    id: "english",
    shortTag: "EN",
    name: "English",
    nativeLabel: "English (US)",
    credit: "Standard QWERTY",
    quickBar: ["—", "–", "“", "”", "’", "•", "…", "(", ")", ":"],
    rows: [
      [
        { code: "1", base: "1", shift: "!" },
        { code: "2", base: "2", shift: "@" },
        { code: "3", base: "3", shift: "#" },
        { code: "4", base: "4", shift: "$" },
        { code: "5", base: "5", shift: "%" },
        { code: "6", base: "6", shift: "^" },
        { code: "7", base: "7", shift: "&" },
        { code: "8", base: "8", shift: "*" },
        { code: "9", base: "9", shift: "(" },
        { code: "0", base: "0", shift: ")" },
      ],
      [
        { code: "q", base: "q", shift: "Q" },
        { code: "w", base: "w", shift: "W" },
        { code: "e", base: "e", shift: "E" },
        { code: "r", base: "r", shift: "R" },
        { code: "t", base: "t", shift: "T" },
        { code: "y", base: "y", shift: "Y" },
        { code: "u", base: "u", shift: "U" },
        { code: "i", base: "i", shift: "I" },
        { code: "o", base: "o", shift: "O" },
        { code: "p", base: "p", shift: "P" },
      ],
      [
        { code: "a", base: "a", shift: "A" },
        { code: "s", base: "s", shift: "S" },
        { code: "d", base: "d", shift: "D" },
        { code: "f", base: "f", shift: "F" },
        { code: "g", base: "g", shift: "G" },
        { code: "h", base: "h", shift: "H" },
        { code: "j", base: "j", shift: "J" },
        { code: "k", base: "k", shift: "K" },
        { code: "l", base: "l", shift: "L" },
        { code: ";", base: ";", shift: ":" },
      ],
      [
        { code: "z", base: "z", shift: "Z" },
        { code: "x", base: "x", shift: "X" },
        { code: "c", base: "c", shift: "C" },
        { code: "v", base: "v", shift: "V" },
        { code: "b", base: "b", shift: "B" },
        { code: "n", base: "n", shift: "N" },
        { code: "m", base: "m", shift: "M" },
        { code: ",", base: ",", shift: "?" },
        { code: ".", base: ".", shift: "/" },
      ],
    ],
  },
  {
    id: "myanmar3",
    shortTag: "မြန်မာ",
    name: "Myanmar3 SIL",
    nativeLabel: "မြန်မာ (Unicode)",
    credit: "SIL Myanmar3 Layout",
    quickBar: ["၊", "။", "၌", "၍", "၎င်း", "ကျပ်", "္", "်", "့", "း"],
    rows: [
      [
        { code: "1", base: "၁", shift: "ဍ" },
        { code: "2", base: "၂", shift: "ဎ" },
        { code: "3", base: "၃", shift: "ဋ" },
        { code: "4", base: "၄", shift: "ကျပ်" },
        { code: "5", base: "၅", shift: "%" },
        { code: "6", base: "၆", shift: "၌" },
        { code: "7", base: "၇", shift: "ရ" },
        { code: "8", base: "၈", shift: "ဂ" },
        { code: "9", base: "၉", shift: "(" },
        { code: "0", base: "၀", shift: ")" },
      ],
      [
        { code: "q", base: "ဆ", shift: "ဈ" },
        { code: "w", base: "တ", shift: "ဝ" },
        { code: "e", base: "န", shift: "ဣ" },
        { code: "r", base: "မ", shift: "၎" },
        { code: "t", base: "အ", shift: "ဤ" },
        { code: "y", base: "ပ", shift: "၌" },
        { code: "u", base: "က", shift: "ဥ" },
        { code: "i", base: "င", shift: "၍" },
        { code: "o", base: "သ", shift: "ဿ" },
        { code: "p", base: "စ", shift: "ဏ" },
      ],
      [
        { code: "a", base: "ေ", shift: "ဗ" },
        { code: "s", base: "ျ", shift: "ှ" },
        { code: "d", base: "ိ", shift: "ီ" },
        { code: "f", base: "်", shift: "္" },
        { code: "g", base: "ါ", shift: "ွ" },
        { code: "h", base: "့", shift: "ံ" },
        { code: "j", base: "ြ", shift: "ဲ" },
        { code: "k", base: "ု", shift: "ဒ" },
        { code: "l", base: "ူ", shift: "ဓ" },
        { code: ";", base: "း", shift: "ဂ" },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဇ" },
        { code: "x", base: "ထ", shift: "ဌ" },
        { code: "c", base: "ခ", shift: "ဃ" },
        { code: "v", base: "လ", shift: "ဠ" },
        { code: "b", base: "ဘ", shift: "ယ" },
        { code: "n", base: "ည", shift: "ဉ" },
        { code: "m", base: "ာ", shift: "ဦ" },
        { code: ",", base: "၊", shift: "ဧ" },
        { code: ".", base: "။", shift: "ဩ" },
      ],
    ],
  },
  {
    id: "shan",
    shortTag: "တႆး",
    name: "Shan",
    nativeLabel: "လိၵ်ႈတႆး",
    credit: "Keyman Shan Unicode",
    quickBar: ["၊", "။", "ႇ", "ႈ", "ႉ", "ႊ", "ႃ", "ၢ", "ႄ", "ႆ"],
    rows: [
      [
        { code: "1", base: "႑", shift: "!" },
        { code: "2", base: "႒", shift: "@" },
        { code: "3", base: "႓", shift: "#" },
        { code: "4", base: "႔", shift: "฿" },
        { code: "5", base: "႕", shift: "%" },
        { code: "6", base: "႖", shift: "^" },
        { code: "7", base: "႗", shift: "&" },
        { code: "8", base: "႘", shift: "*" },
        { code: "9", base: "႙", shift: "(" },
        { code: "0", base: "႐", shift: ")" },
      ],
      [
        { code: "q", base: "ၸ", shift: "ၹ" },
        { code: "w", base: "တ", shift: "ဝ" },
        { code: "e", base: "ၼ", shift: "ႄ" },
        { code: "r", base: "မ", shift: "ရ" },
        { code: "t", base: "ဢ", shift: "ၻ" },
        { code: "y", base: "ပ", shift: "ႀ" },
        { code: "u", base: "ၵ", shift: "ၷ" },
        { code: "i", base: "င", shift: "ၻ" },
        { code: "o", base: "သ", shift: "႟" },
        { code: "p", base: "ၺ", shift: "ၿ" },
      ],
      [
        { code: "a", base: "ေ", shift: "ႄ" },
        { code: "s", base: "ျ", shift: "ႅ" },
        { code: "d", base: "ိ", shift: "ီ" },
        { code: "f", base: "်", shift: "ႆ" },
        { code: "g", base: "ၢ", shift: "ႂ" },
        { code: "h", base: "ႇ", shift: "ႈ" },
        { code: "j", base: "ြ", shift: "ႉ" },
        { code: "k", base: "ု", shift: "ႊ" },
        { code: "l", base: "ူ", shift: "ံ" },
        { code: ";", base: "ႃ", shift: "း" },
      ],
      [
        { code: "z", base: "ၽ", shift: "ၾ" },
        { code: "x", base: "ထ", shift: "ၻ" },
        { code: "c", base: "ၶ", shift: "ၷ" },
        { code: "v", base: "လ", shift: "ႁ" },
        { code: "b", base: "ၾ", shift: "ယ" },
        { code: "n", base: "ႁ", shift: "ၺ" },
        { code: "m", base: "ႃ", shift: "ၢ" },
        { code: ",", base: "၊", shift: "«" },
        { code: ".", base: "။", shift: "»" },
      ],
    ],
  },
  {
    id: "sgaw-karen",
    shortTag: "ကညီ",
    name: "Sgaw Karen",
    nativeLabel: "စှီၤကညီ",
    credit: "SIL Sgaw Karen Unicode",
    quickBar: ["၊", "။", "ၡ", "ၢ", "ၣ", "ၤ", "ၥ", "ၦ", "ဧ", "့"],
    rows: [
      [
        { code: "1", base: "၁", shift: "!" },
        { code: "2", base: "၂", shift: "ၡ" },
        { code: "3", base: "၃", shift: "ၢ" },
        { code: "4", base: "၄", shift: "ၣ" },
        { code: "5", base: "၅", shift: "ၤ" },
        { code: "6", base: "၆", shift: "ၥ" },
        { code: "7", base: "၇", shift: "ၦ" },
        { code: "8", base: "၈", shift: "ဧ" },
        { code: "9", base: "၉", shift: "(" },
        { code: "0", base: "၀", shift: ")" },
      ],
      [
        { code: "q", base: "ဆ", shift: "ၡ" },
        { code: "w", base: "တ", shift: "ဝ" },
        { code: "e", base: "န", shift: "ဧ" },
        { code: "r", base: "မ", shift: "ရ" },
        { code: "t", base: "အ", shift: "ၥ" },
        { code: "y", base: "ပ", shift: "ၦ" },
        { code: "u", base: "က", shift: "ဂ" },
        { code: "i", base: "င", shift: "ဃ" },
        { code: "o", base: "သ", shift: "ဟ" },
        { code: "p", base: "စ", shift: "ည" },
      ],
      [
        { code: "a", base: "ေ", shift: "ဲ" },
        { code: "s", base: "ျ", shift: "ှ" },
        { code: "d", base: "ိ", shift: "ီ" },
        { code: "f", base: "ၢ", shift: "ၣ" },
        { code: "g", base: "ၤ", shift: "ွ" },
        { code: "h", base: "့", shift: "ံ" },
        { code: "j", base: "ြ", shift: "်" },
        { code: "k", base: "ု", shift: "ဒ" },
        { code: "l", base: "ူ", shift: "ဘ" },
        { code: ";", base: "း", shift: "ါ" },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဘ" },
        { code: "x", base: "ထ", shift: "ဒ" },
        { code: "c", base: "ခ", shift: "ဃ" },
        { code: "v", base: "လ", shift: "ယ" },
        { code: "b", base: "ဘ", shift: "ၡ" },
        { code: "n", base: "ည", shift: "န" },
        { code: "m", base: "ာ", shift: "ါ" },
        { code: ",", base: "၊", shift: "," },
        { code: ".", base: "။", shift: "." },
      ],
    ],
  },
  {
    id: "geba-karen",
    shortTag: "ဂေဘား",
    name: "Geba Karen",
    nativeLabel: "ဂေဘားကရင်",
    credit: "Keyman Geba Karen (mymr)",
    quickBar: ["၊", "။", "ၡ", "ၢ", "ၣ", "ၤ", "ၧ", "ၨ", "ၩ", "ၱ"],
    rows: [
      [
        { code: "1", base: "၁", shift: "ၧ" },
        { code: "2", base: "၂", shift: "ၨ" },
        { code: "3", base: "၃", shift: "ၩ" },
        { code: "4", base: "၄", shift: "ၪ" },
        { code: "5", base: "၅", shift: "ၫ" },
        { code: "6", base: "၆", shift: "ၬ" },
        { code: "7", base: "၇", shift: "ၭ" },
        { code: "8", base: "၈", shift: "ၮ" },
        { code: "9", base: "၉", shift: "ၯ" },
        { code: "0", base: "၀", shift: "ၰ" },
      ],
      [
        { code: "q", base: "ဆ", shift: "ၡ" },
        { code: "w", base: "တ", shift: "ဝ" },
        { code: "e", base: "န", shift: "ဧ" },
        { code: "r", base: "မ", shift: "ရ" },
        { code: "t", base: "အ", shift: "ၱ" },
        { code: "y", base: "ပ", shift: "ၦ" },
        { code: "u", base: "က", shift: "ဂ" },
        { code: "i", base: "င", shift: "ဃ" },
        { code: "o", base: "သ", shift: "ဟ" },
        { code: "p", base: "စ", shift: "ၥ" },
      ],
      [
        { code: "a", base: "ေ", shift: "ဲ" },
        { code: "s", base: "ျ", shift: "ှ" },
        { code: "d", base: "ိ", shift: "ီ" },
        { code: "f", base: "ၢ", shift: "ၣ" },
        { code: "g", base: "ၤ", shift: "ွ" },
        { code: "h", base: "့", shift: "ံ" },
        { code: "j", base: "ြ", shift: "်" },
        { code: "k", base: "ု", shift: "ဒ" },
        { code: "l", base: "ူ", shift: "ဘ" },
        { code: ";", base: "း", shift: "ါ" },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဇ" },
        { code: "x", base: "ထ", shift: "ဒ" },
        { code: "c", base: "ခ", shift: "ဃ" },
        { code: "v", base: "လ", shift: "ယ" },
        { code: "b", base: "ဘ", shift: "ဗ" },
        { code: "n", base: "ည", shift: "ဉ" },
        { code: "m", base: "ာ", shift: "ါ" },
        { code: ",", base: "၊", shift: "," },
        { code: ".", base: "။", shift: "." },
      ],
    ],
  },
  {
    id: "mon",
    shortTag: "မန်",
    name: "Mon",
    nativeLabel: "ဘာသာမန်",
    credit: "SIL Mon Unicode Layout",
    quickBar: ["၊", "။", "ၚ", "ၛ", "ၜ", "ၝ", "ၞ", "ၟ", "ၠ", "ဴ"],
    rows: [
      [
        { code: "1", base: "၁", shift: "ဍ" },
        { code: "2", base: "၂", shift: "ဎ" },
        { code: "3", base: "၃", shift: "ဋ" },
        { code: "4", base: "၄", shift: "ၚ" },
        { code: "5", base: "၅", shift: "ၛ" },
        { code: "6", base: "၆", shift: "ၜ" },
        { code: "7", base: "၇", shift: "ၝ" },
        { code: "8", base: "၈", shift: "ၞ" },
        { code: "9", base: "၉", shift: "ၟ" },
        { code: "0", base: "၀", shift: "ၠ" },
      ],
      [
        { code: "q", base: "ဆ", shift: "ၛ" },
        { code: "w", base: "တ", shift: "ဝ" },
        { code: "e", base: "န", shift: "ၞ" },
        { code: "r", base: "မ", shift: "ၟ" },
        { code: "t", base: "အ", shift: "ၜ" },
        { code: "y", base: "ပ", shift: "ၝ" },
        { code: "u", base: "က", shift: "ဂ" },
        { code: "i", base: "ၚ", shift: "င" },
        { code: "o", base: "သ", shift: "ဟ" },
        { code: "p", base: "စ", shift: "ဏ" },
      ],
      [
        { code: "a", base: "ေ", shift: "ဗ" },
        { code: "s", base: "ျ", shift: "ှ" },
        { code: "d", base: "ိ", shift: "ီ" },
        { code: "f", base: "်", shift: "္" },
        { code: "g", base: "ါ", shift: "ွ" },
        { code: "h", base: "့", shift: "ံ" },
        { code: "j", base: "ြ", shift: "ဲ" },
        { code: "k", base: "ု", shift: "ဒ" },
        { code: "l", base: "ူ", shift: "ဓ" },
        { code: ";", base: "း", shift: "ၠ" },
      ],
      [
        { code: "z", base: "ဖ", shift: "ဇ" },
        { code: "x", base: "ထ", shift: "ဌ" },
        { code: "c", base: "ခ", shift: "ဃ" },
        { code: "v", base: "လ", shift: "ဠ" },
        { code: "b", base: "ဘ", shift: "ယ" },
        { code: "n", base: "ည", shift: "ဉ" },
        { code: "m", base: "ာ", shift: "ဴ" },
        { code: ",", base: "၊", shift: "ဧ" },
        { code: ".", base: "။", shift: "ဩ" },
      ],
    ],
  },
];

interface MultilingualKeyboardDockProps {
  open: boolean;
  onInsertChar: (ch: string) => void;
  onClose: () => void;
}

export function MultilingualKeyboardDock({
  open,
  onInsertChar,
  onClose,
}: MultilingualKeyboardDockProps) {
  const [layoutId, setLayoutId] = useState<EthnicKeyboardId>("myanmar3");
  const [shiftOn, setShiftOn] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  // ON by default so typing on a laptop/desktop physical keyboard immediately outputs the active Neko Keyboard layout!
  const [capturePhysical, setCapturePhysical] = useState(true);
  const [suppressOsKeyboard, setSuppressOsKeyboard] = useState(true);
  const [minimized, setMinimized] = useState(false);
  const [pressedCode, setPressedCode] = useState<string | null>(null);

  const layoutIdx = Math.max(
    0,
    MULTILINGUAL_KEYBOARDS.findIndex((k) => k.id === layoutId)
  );
  const layout = MULTILINGUAL_KEYBOARDS[layoutIdx] || MULTILINGUAL_KEYBOARDS[0];
  const nextLayout =
    MULTILINGUAL_KEYBOARDS[(layoutIdx + 1) % MULTILINGUAL_KEYBOARDS.length];

  const cycleLanguage = () => {
    setLayoutId(nextLayout.id);
    setShiftOn(false);
  };

  /**
   * Tablet / iPadOS Built-in OS Virtual Keyboard Suppression:
   * Sets `inputMode="none"` on active contentEditable editors & studio inputs while Neko Keyboard is open,
   * so the text cursor stays visible and editable WITHOUT the iPad/Android OS keyboard popping up on top!
   */
  useEffect(() => {
    if (!open || !suppressOsKeyboard) return;
    document.documentElement.setAttribute("data-neko-kbd-open", "on");
    const patched = new Map<HTMLElement, string | null>();

    const applyNoOsKbd = () => {
      const targets = document.querySelectorAll<HTMLElement>(
        '.ProseMirror, [contenteditable="true"], .nf-grid-cell-input, .nf-grid-formula-input, .nf-frame-el-textarea, .nf-dd-editor'
      );
      targets.forEach((el) => {
        if (!patched.has(el)) {
          patched.set(el, el.getAttribute("inputmode"));
        }
        if (el.getAttribute("inputmode") !== "none") {
          el.setAttribute("inputmode", "none");
        }
      });
    };

    applyNoOsKbd();
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || el.closest(".nf-kbd-dock")) return;
      if (
        el.isContentEditable ||
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA"
      ) {
        if (!patched.has(el)) {
          patched.set(el, el.getAttribute("inputmode"));
        }
        el.setAttribute("inputmode", "none");
      }
    };
    document.addEventListener("focusin", onFocusIn, true);

    return () => {
      document.documentElement.removeAttribute("data-neko-kbd-open");
      document.removeEventListener("focusin", onFocusIn, true);
      patched.forEach((orig, el) => {
        if (orig === null) el.removeAttribute("inputmode");
        else el.setAttribute("inputmode", orig);
      });
    };
  }, [open, suppressOsKeyboard]);

  const emitIntoActiveTarget = (char: string) => {
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
      const inp = active as HTMLInputElement | HTMLTextAreaElement;
      const start = inp.selectionStart ?? inp.value.length;
      const end = inp.selectionEnd ?? inp.value.length;
      const next = inp.value.slice(0, start) + char + inp.value.slice(end);
      const setter = Object.getOwnPropertyDescriptor(
        active.tagName === "TEXTAREA"
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype,
        "value"
      )?.set;
      if (setter) setter.call(inp, next);
      else inp.value = next;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.setSelectionRange(start + char.length, start + char.length);
      return;
    }
    if (active && active.isContentEditable && !active.classList.contains("ProseMirror")) {
      try {
        document.execCommand("insertText", false, char);
        return;
      } catch {
        // fall through
      }
    }
    onInsertChar(char);
  };

  const emitBackspace = () => {
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
      const inp = active as HTMLInputElement | HTMLTextAreaElement;
      const start = inp.selectionStart ?? inp.value.length;
      const end = inp.selectionEnd ?? inp.value.length;
      if (start === 0 && end === 0) return;
      const next =
        start !== end
          ? inp.value.slice(0, start) + inp.value.slice(end)
          : inp.value.slice(0, start - 1) + inp.value.slice(end);
      const newPos = start !== end ? start : Math.max(0, start - 1);
      const setter = Object.getOwnPropertyDescriptor(
        active.tagName === "TEXTAREA"
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype,
        "value"
      )?.set;
      if (setter) setter.call(inp, next);
      else inp.value = next;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.setSelectionRange(newPos, newPos);
      return;
    }
    if (active && active.isContentEditable && !active.classList.contains("ProseMirror")) {
      try {
        document.execCommand("delete");
        return;
      } catch {
        // fall through
      }
    }
    window.dispatchEvent(new CustomEvent("inkwell:kbd-backspace"));
  };

  // Physical Laptop/Desktop Keyboard Remapping (ON by default when Neko Keyboard is open!)
  useEffect(() => {
    if (!open || !capturePhysical) return;
    const keyMap = new Map<string, KeySpec>();
    for (const row of layout.rows) {
      for (const k of row) {
        keyMap.set(k.code.toLowerCase(), k);
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Space or Alt+Space quickly switches active Neko Keyboard language!
      if ((e.ctrlKey || e.altKey) && e.code === "Space") {
        e.preventDefault();
        cycleLanguage();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Map physical US-layout key code (`KeyQ`, `Digit1`, `Semicolon`, `Comma`, `Period`) so even if OS is set to another language,
      // typing on the laptop's physical keyboard ALWAYS outputs the active Neko Keyboard layout cleanly!
      let mappedCode = e.key.toLowerCase();
      if (/^Key([A-Z])$/.test(e.code)) mappedCode = e.code.slice(3).toLowerCase();
      else if (/^Digit([0-9])$/.test(e.code)) mappedCode = e.code.slice(5);
      else if (e.code === "Semicolon") mappedCode = ";";
      else if (e.code === "Comma") mappedCode = ",";
      else if (e.code === "Period") mappedCode = ".";

      const spec = keyMap.get(mappedCode);
      if (!spec) return;
      e.preventDefault();
      e.stopPropagation();

      setPressedCode(mappedCode);
      window.setTimeout(() => setPressedCode((cur) => (cur === mappedCode ? null : cur)), 130);

      const useShift = e.shiftKey || shiftOn || capsLock;
      emitIntoActiveTarget(useShift ? spec.shift : spec.base);
      if (shiftOn && !capsLock) setShiftOn(false);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, capturePhysical, layout, shiftOn, capsLock]);

  if (!open) return null;

  const isShifted = shiftOn || capsLock;

  return (
    <section
      className={`nf-kbd-dock ${minimized ? "is-minimized" : ""}`}
      aria-label="Neko Multilingual Keyboard Engine"
    >
      <div className="nf-kbd-head">
        <div className="nf-kbd-title">
          <Keyboard size={15} />
          <strong>Neko Keyboard</strong>
          <span className="nf-kbd-active-pill">{layout.nativeLabel}</span>
          {capturePhysical && (
            <span className="nf-kbd-hw-pill" title="Laptop/Desktop physical keys are mapped to this layout">
              Physical Keys Active
            </span>
          )}
        </div>

        <div className="nf-kbd-langs" role="tablist" aria-label="Keyboard Language">
          {MULTILINGUAL_KEYBOARDS.map((kb) => (
            <button
              key={kb.id}
              type="button"
              role="tab"
              aria-selected={layoutId === kb.id}
              className={layoutId === kb.id ? "active" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setLayoutId(kb.id);
                setShiftOn(false);
              }}
            >
              {kb.shortTag}
            </button>
          ))}
        </div>

        <div className="nf-kbd-actions">
          <button
            type="button"
            className={`nf-dd-btn ${capturePhysical ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setCapturePhysical((v) => !v)}
            title="Capture laptop/desktop physical keyboard keys and map them to the selected Neko Keyboard layout"
          >
            Laptop Keys: {capturePhysical ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            className={`nf-dd-btn ${suppressOsKeyboard ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setSuppressOsKeyboard((v) => !v)}
            title="Prevent iPad / Tablet built-in touch keyboard from popping up while Neko Keyboard is open"
          >
            Block OS Kbd: {suppressOsKeyboard ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            className="icon-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? "Expand Keyboard Keys" : "Minimize to Compact Bar (Physical keys keep working!)"}
          >
            {minimized ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            aria-label="Close Keyboard"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Quick Symbols / Medials Strip */}
          <div className="nf-kbd-quick-strip">
            {layout.quickBar.map((sym, i) => (
              <button
                key={`${sym}-${i}`}
                type="button"
                className="nf-kbd-quick-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => emitIntoActiveTarget(sym)}
              >
                {sym}
              </button>
            ))}
          </div>

          <div className="nf-kbd-rows">
            {layout.rows.map((row, rIdx) => (
              <div key={rIdx} className="nf-kbd-row">
                {rIdx === 3 && (
                  <button
                    type="button"
                    className={`nf-kbd-key wide ${isShifted ? "active" : ""}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (capsLock) {
                        setCapsLock(false);
                        setShiftOn(false);
                      } else if (shiftOn) {
                        setCapsLock(true);
                      } else {
                        setShiftOn(true);
                      }
                    }}
                    title="Tap once for Shift · Tap twice for Caps Lock"
                  >
                    <ArrowUp size={14} />
                    <span className="nf-kbd-sub">{capsLock ? "CAPS" : "Shift"}</span>
                  </button>
                )}
                {row.map((k) => {
                  const out = isShifted ? k.shift : k.base;
                  const alt = isShifted ? k.base : k.shift;
                  const isPressed = pressedCode === k.code;
                  return (
                    <button
                      key={k.code}
                      type="button"
                      className={`nf-kbd-key ${isPressed ? "pressed" : ""}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        emitIntoActiveTarget(out);
                        if (shiftOn && !capsLock) setShiftOn(false);
                      }}
                      title={`Physical "${k.code.toUpperCase()}" → ${out} (Shift: ${alt})`}
                    >
                      <span className="nf-kbd-main">{out}</span>
                      <span className="nf-kbd-sub">
                        {k.code.toUpperCase()} · {alt}
                      </span>
                    </button>
                  );
                })}
                {rIdx === 3 && (
                  <button
                    type="button"
                    className="nf-kbd-key wide"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={emitBackspace}
                    title="Backspace"
                  >
                    <Delete size={15} />
                  </button>
                )}
              </div>
            ))}

            {/* Bottom Control Row with Dedicated Globe Language Switcher Button (🌐) */}
            <div className="nf-kbd-row">
              <button
                type="button"
                className="nf-kbd-key globe-key"
                onMouseDown={(e) => e.preventDefault()}
                onClick={cycleLanguage}
                title={`Switch Keyboard Language (Ctrl+Space) → Next: ${nextLayout.nativeLabel}`}
              >
                <Globe size={15} />
                <span>{layout.shortTag} → {nextLayout.shortTag}</span>
              </button>
              <button
                type="button"
                className="nf-kbd-key space"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => emitIntoActiveTarget(" ")}
              >
                <Space size={14} /> Space · {layout.nativeLabel}
              </button>
              <button
                type="button"
                className="nf-kbd-key wide"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => emitIntoActiveTarget("\n")}
              >
                <CornerDownLeft size={14} /> Enter
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
