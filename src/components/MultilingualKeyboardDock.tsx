import { useEffect, useState } from "react";
import { Delete, Keyboard, Space, CornerDownLeft, X } from "lucide-react";

export type EthnicKeyboardId =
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
  name: string;
  nativeLabel: string;
  credit: string;
  rows: KeySpec[][];
}

/**
 * Neko Multilingual Input Engine
 * Modeled on Keyman SIL standard layouts for Myanmar3, Shan, Sgaw Karen, Geba Karen & Mon.
 * Works via touch/click AND optional hardware keyboard remapping across iPad, macOS, Windows & Web.
 */
export const MULTILINGUAL_KEYBOARDS: KeyboardLayoutDef[] = [
  {
    id: "myanmar3",
    name: "Myanmar3 SIL",
    nativeLabel: "မြန်မာ (Unicode)",
    credit: "SIL Myanmar3 Layout",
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
    name: "Shan (Keyman)",
    nativeLabel: "လိၵ်ႈတႆး",
    credit: "Keyman Shan Unicode",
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
    name: "Sgaw Karen (SIL)",
    nativeLabel: "စှီၤကညီ",
    credit: "SIL Sgaw Karen Unicode",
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
    name: "Geba Karen",
    nativeLabel: "ဂေဘားကရင်",
    credit: "Keyman Geba Karen (mymr)",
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
    name: "Mon (SIL)",
    nativeLabel: "ဘာသာမန်",
    credit: "SIL Mon Unicode Layout",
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
  const [capturePhysical, setCapturePhysical] = useState(false);

  const layout =
    MULTILINGUAL_KEYBOARDS.find((k) => k.id === layoutId) || MULTILINGUAL_KEYBOARDS[0];

  const emitIntoActiveTarget = (char: string) => {
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === "INPUT" || active.tagName === "TEXTAREA")
    ) {
      const inp = active as HTMLInputElement | HTMLTextAreaElement;
      const start = inp.selectionStart ?? inp.value.length;
      const end = inp.selectionEnd ?? inp.value.length;
      const next = inp.value.slice(0, start) + char + inp.value.slice(end);
      const setter = Object.getOwnPropertyDescriptor(
        active.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
        "value"
      )?.set;
      if (setter) setter.call(inp, next);
      else inp.value = next;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.setSelectionRange(start + char.length, start + char.length);
      return;
    }
    onInsertChar(char);
  };

  useEffect(() => {
    if (!open || !capturePhysical) return;
    const keyMap = new Map<string, KeySpec>();
    for (const row of layout.rows) {
      for (const k of row) {
        keyMap.set(k.code.toLowerCase(), k);
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const spec = keyMap.get(e.key.toLowerCase());
      if (!spec) return;
      e.preventDefault();
      emitIntoActiveTarget(e.shiftKey || shiftOn ? spec.shift : spec.base);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, capturePhysical, layout, shiftOn]);

  if (!open) return null;

  return (
    <section className="nf-kbd-dock" aria-label="Neko Multilingual Keyboard Engine">
      <div className="nf-kbd-head">
        <div className="nf-kbd-title">
          <Keyboard size={15} />
          <strong>Neko Multilingual Keyboard</strong>
          <span className="nf-kbd-credit">{layout.credit}</span>
        </div>
        <div className="nf-kbd-langs" role="tablist">
          {MULTILINGUAL_KEYBOARDS.map((kb) => (
            <button
              key={kb.id}
              type="button"
              role="tab"
              aria-selected={layoutId === kb.id}
              className={layoutId === kb.id ? "active" : ""}
              onClick={() => setLayoutId(kb.id)}
            >
              {kb.name} · {kb.nativeLabel}
            </button>
          ))}
        </div>
        <div className="nf-kbd-actions">
          <button
            type="button"
            className={`nf-dd-btn ${capturePhysical ? "active" : ""}`}
            onClick={() => setCapturePhysical((v) => !v)}
            title="Map your physical laptop/desktop keyboard to this ethnic layout"
          >
            Hardware Keys: {capturePhysical ? "ON" : "OFF"}
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Keyboard">
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="nf-kbd-rows">
        {layout.rows.map((row, rIdx) => (
          <div key={rIdx} className="nf-kbd-row">
            {rIdx === 3 && (
              <button
                type="button"
                className={`nf-kbd-key wide ${shiftOn ? "active" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShiftOn((s) => !s)}
              >
                ⇧ Shift
              </button>
            )}
            {row.map((k) => {
              const out = shiftOn ? k.shift : k.base;
              const alt = shiftOn ? k.base : k.shift;
              return (
                <button
                  key={k.code}
                  type="button"
                  className="nf-kbd-key"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    emitIntoActiveTarget(out);
                    if (shiftOn) setShiftOn(false);
                  }}
                  title={`Key "${k.code.toUpperCase()}" → ${out} (Shift: ${alt})`}
                >
                  <span className="nf-kbd-main">{out}</span>
                  <span className="nf-kbd-sub">{k.code.toUpperCase()} · {alt}</span>
                </button>
              );
            })}
            {rIdx === 3 && (
              <button
                type="button"
                className="nf-kbd-key wide"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  try {
                    document.execCommand("delete");
                  } catch {
                    // ignore
                  }
                }}
                title="Backspace"
              >
                <Delete size={14} />
              </button>
            )}
          </div>
        ))}
        <div className="nf-kbd-row">
          <button
            type="button"
            className="nf-kbd-key space"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => emitIntoActiveTarget(" ")}
          >
            <Space size={14} /> Space · ခြားရန်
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
    </section>
  );
}
