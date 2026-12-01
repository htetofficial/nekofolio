import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Copy,
  Delete,
  History,
  Minimize2,
  Maximize2,
  Send,
  X,
} from "lucide-react";
import { numberToMyanmarWords, toMyanmarDigits } from "../services/myanmarGridFunctions";
import { emitCuteToast } from "./CuteFeedback";

interface CalcHistoryItem {
  expr: string;
  value: number;
  display: string;
}

interface CalculatorWidgetProps {
  open: boolean;
  onClose: () => void;
  activeAppMode?: string;
}

const MY_TO_EN: Record<string, string> = {
  "၀": "0",
  "၁": "1",
  "၂": "2",
  "၃": "3",
  "၄": "4",
  "၅": "5",
  "၆": "6",
  "၇": "7",
  "၈": "8",
  "၉": "9",
};

function normalizeExpr(raw: string): string {
  return raw
    .replace(/[၀-၉]/g, (d) => MY_TO_EN[d] ?? d)
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
}

/**
 * Safe recursive-descent arithmetic evaluator (zero eval / Function usage).
 * Supports +, -, *, /, %, (), unary +/-, and decimals.
 */
function safeEvaluateMath(rawInput: string): number | null {
  const s = normalizeExpr(rawInput);
  if (!s) return null;
  // Convert trailing percent like 200*15% -> 200*(15/100)
  const expanded = s.replace(/(\d+(?:\.\d+)?)%/g, "($1/100)");
  if (/[^0-9+\-*/().]/.test(expanded)) return null;

  let pos = 0;
  const peek = () => expanded[pos];
  const consume = () => expanded[pos++];

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < expanded.length && (peek() === "+" || peek() === "-")) {
      const op = consume();
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < expanded.length && (peek() === "*" || peek() === "/")) {
      const op = consume();
      const rhs = parseFactor();
      if (op === "*") val *= rhs;
      else {
        if (rhs === 0) return NaN;
        val /= rhs;
      }
    }
    return val;
  }

  function parseFactor(): number {
    if (peek() === "+") {
      consume();
      return parseFactor();
    }
    if (peek() === "-") {
      consume();
      return -parseFactor();
    }
    if (peek() === "(") {
      consume();
      const inner = parseExpression();
      if (peek() === ")") consume();
      return inner;
    }
    const start = pos;
    let dots = 0;
    while (pos < expanded.length && ((peek() >= "0" && peek() <= "9") || peek() === ".")) {
      if (peek() === ".") dots++;
      if (dots > 1) return NaN;
      pos++;
    }
    if (pos === start) return NaN;
    return Number(expanded.slice(start, pos));
  }

  const out = parseExpression();
  if (pos !== expanded.length || !Number.isFinite(out)) return null;
  // Clean floating point noise (e.g. 0.1 + 0.2 = 0.3)
  return Math.round(out * 1e10) / 1e10;
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return "Error";
  return n.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

export function CalculatorWidget({ open, onClose, activeAppMode = "word" }: CalculatorWidgetProps) {
  const [expr, setExpr] = useState<string>("0");
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [myanmarMode, setMyanmarMode] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const w = typeof window !== "undefined" ? window.innerWidth : 1200;
    return { x: Math.max(16, w - 356), y: 86 };
  });

  const winRef = useRef<HTMLDivElement | null>(null);

  // Keep inside viewport on resize
  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      setPos((p) => ({
        x: Math.max(10, Math.min(window.innerWidth - 332, p.x)),
        y: Math.max(52, Math.min(window.innerHeight - 120, p.y)),
      }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  const liveValue = useMemo(() => safeEvaluateMath(expr), [expr]);

  const displayMain = useMemo(() => {
    const base = liveValue !== null ? formatNum(liveValue) : expr;
    return myanmarMode ? toMyanmarDigits(base) : base;
  }, [expr, liveValue, myanmarMode]);

  const myanmarWords = useMemo(() => {
    if (liveValue === null || !Number.isFinite(liveValue)) return "";
    if (Math.abs(liveValue) > 999999999999) return "";
    return numberToMyanmarWords(Math.trunc(liveValue));
  }, [liveValue]);

  const appendToken = useCallback(
    (token: string) => {
      const isOp = ["+", "−", "×", "÷", "%"].includes(token);
      setExpr((prev) => {
        if (justEvaluated && !isOp && token !== ")") {
          setJustEvaluated(false);
          return token === "." ? "0." : token;
        }
        setJustEvaluated(false);
        if (prev === "0" && !isOp && token !== "." && token !== ")") {
          return token;
        }
        // Prevent double consecutive binary operators
        const last = prev.slice(-1);
        if (["+", "−", "×", "÷"].includes(last) && ["+", "−", "×", "÷"].includes(token)) {
          return prev.slice(0, -1) + token;
        }
        return prev + token;
      });
    },
    [justEvaluated]
  );

  const handleClear = useCallback(() => {
    setExpr("0");
    setJustEvaluated(false);
  }, []);

  const handleBackspace = useCallback(() => {
    setJustEvaluated(false);
    setExpr((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
  }, []);

  const handleToggleSign = useCallback(() => {
    if (liveValue !== null) {
      setExpr(String(-liveValue));
      setJustEvaluated(false);
    }
  }, [liveValue]);

  const handleEvaluate = useCallback(() => {
    const val = safeEvaluateMath(expr);
    if (val === null) {
      emitCuteToast("info", "Check expression syntax");
      return;
    }
    const formatted = formatNum(val);
    setHistory((prev) => [{ expr, value: val, display: formatted }, ...prev.slice(0, 14)]);
    setExpr(String(val));
    setJustEvaluated(true);
  }, [expr]);

  // Quick Myanmar unit conversions directly on the current value!
  const applyUnitFactor = useCallback(
    (factor: number, label: string) => {
      const base = liveValue;
      if (base === null) return;
      const converted = Math.round(base * factor * 10000) / 10000;
      setHistory((prev) => [
        { expr: `${formatNum(base)} (${label})`, value: converted, display: formatNum(converted) },
        ...prev.slice(0, 14),
      ]);
      setExpr(String(converted));
      setJustEvaluated(true);
      emitCuteToast("info", `${label}: ${formatNum(converted)}`);
    },
    [liveValue]
  );

  const insertIntoActiveWorkspace = useCallback(
    (kind: "number" | "mmk" | "words") => {
      if (liveValue === null) {
        emitCuteToast("info", "No valid number to insert");
        return;
      }
      let out = "";
      if (kind === "number") {
        out = myanmarMode ? toMyanmarDigits(formatNum(liveValue)) : String(liveValue);
      } else if (kind === "mmk") {
        out = `${toMyanmarDigits(Math.round(liveValue).toLocaleString("en-US"))} ကျပ်`;
      } else {
        out = myanmarWords || String(liveValue);
      }

      if (activeAppMode === "grid") {
        window.dispatchEvent(new CustomEvent("inkwell:grid-insert-value", { detail: { text: out } }));
        return;
      }
      window.dispatchEvent(new CustomEvent("inkwell:insert-text", { detail: out }));
      emitCuteToast("success", `Inserted "${out.slice(0, 28)}" ✓`);
    },
    [activeAppMode, liveValue, myanmarMode, myanmarWords]
  );

  const handleCopy = useCallback(() => {
    const text = displayMain;
    void navigator.clipboard?.writeText(text);
    emitCuteToast("success", `Copied ${text} ✓`);
  }, [displayMain]);

  // Physical keyboard support ONLY when the calculator container itself is focused
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key >= "0" && e.key <= "9") {
      e.preventDefault();
      appendToken(e.key);
    } else if (e.key === ".") {
      e.preventDefault();
      appendToken(".");
    } else if (e.key === "+") {
      e.preventDefault();
      appendToken("+");
    } else if (e.key === "-") {
      e.preventDefault();
      appendToken("−");
    } else if (e.key === "*") {
      e.preventDefault();
      appendToken("×");
    } else if (e.key === "/") {
      e.preventDefault();
      appendToken("÷");
    } else if (e.key === "%" || e.key === "(" || e.key === ")") {
      e.preventDefault();
      appendToken(e.key);
    } else if (e.key === "Enter" || e.key === "=") {
      e.preventDefault();
      handleEvaluate();
    } else if (e.key === "Backspace") {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleClear();
    }
  };

  // Drag window by header bar
  const startDragWindow = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...pos };
    const onMove = (ev: PointerEvent) => {
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 260, orig.x + (ev.clientX - startX))),
        y: Math.max(46, Math.min(window.innerHeight - 64, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  if (!open) return null;

  return (
    <aside
      ref={winRef}
      className={`nf-calc-win ${minimized ? "is-minimized" : ""}`}
      style={{ left: pos.x, top: pos.y }}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-label="Neko Calculator · ဂဏန်းပေါင်းစက်"
    >
      {/* Draggable Header */}
      <header className="nf-calc-head" onPointerDown={startDragWindow}>
        <div className="nf-calc-title">
          <Calculator size={15} />
          <strong>Calculator · ဂဏန်းပေါင်းစက်</strong>
        </div>
        <div className="nf-calc-head-acts">
          <button
            type="button"
            className={`nf-calc-pill ${myanmarMode ? "active" : ""}`}
            onClick={() => setMyanmarMode((v) => !v)}
            title="Switch display digits between English (123) and Myanmar (၁၂၃)"
          >
            {myanmarMode ? "၁၂၃" : "123"}
          </button>
          <button
            type="button"
            className={`nf-calc-icon-btn ${showHistory ? "active" : ""}`}
            onClick={() => setShowHistory((v) => !v)}
            title="Calculation History"
          >
            <History size={13} />
          </button>
          <button
            type="button"
            className="nf-calc-icon-btn"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? "Expand Calculator" : "Minimize Calculator"}
          >
            {minimized ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
          </button>
          <button type="button" className="nf-calc-icon-btn" onClick={onClose} title="Close Calculator">
            <X size={14} />
          </button>
        </div>
      </header>

      {!minimized && (
        <>
          {/* Live Dual Display */}
          <div className="nf-calc-display">
            <div className="nf-calc-expr">
              {myanmarMode ? toMyanmarDigits(expr) : expr}
            </div>
            <div className="nf-calc-result">{displayMain}</div>
            {liveValue !== null && (
              <div className="nf-calc-sub-row">
                <span className="nf-calc-alt-digits">
                  {myanmarMode ? formatNum(liveValue) : toMyanmarDigits(formatNum(liveValue))}
                </span>
                {myanmarWords && (
                  <span className="nf-calc-words" title={myanmarWords}>
                    {myanmarWords}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Optional History Drawer */}
          {showHistory && (
            <div className="nf-calc-history">
              {history.length === 0 ? (
                <div className="nf-calc-hist-empty">No history yet · တွက်ချက်မှုမှတ်တမ်း မရှိသေးပါ</div>
              ) : (
                history.map((item, idx) => (
                  <button
                    key={`${item.expr}-${idx}`}
                    type="button"
                    className="nf-calc-hist-item"
                    onClick={() => {
                      setExpr(String(item.value));
                      setJustEvaluated(true);
                      setShowHistory(false);
                    }}
                  >
                    <span>{item.expr}</span>
                    <strong>= {myanmarMode ? toMyanmarDigits(item.display) : item.display}</strong>
                  </button>
                ))
              )}
            </div>
          )}

          {/* Quick Parentheses + Myanmar Unit Converters */}
          <div className="nf-calc-units">
            <button type="button" onClick={() => appendToken("(")} title="Open parenthesis">(</button>
            <button type="button" onClick={() => appendToken(")")} title="Close parenthesis">)</button>
            <button type="button" onClick={() => applyUnitFactor(1.63293, "Viss → Kg")} title="Convert Myanmar Viss (ပိဿာ) to Kilograms">
              ပိဿာ→Kg
            </button>
            <button type="button" onClick={() => applyUnitFactor(1 / 1.63293, "Kg → Viss")} title="Convert Kilograms to Myanmar Viss (ပိဿာ)">
              Kg→ပိဿာ
            </button>
            <button type="button" onClick={() => applyUnitFactor(16.3293, "ကျပ်သား → g")} title="Convert Kyatthar (ကျပ်သား) to Grams">
              ကျပ်သား→g
            </button>
          </div>

          {/* Easy-to-Tap 4×5 Tactile Keypad */}
          <div className="nf-calc-keypad">
            <button type="button" className="nf-calc-btn fn" onClick={handleClear}>C</button>
            <button type="button" className="nf-calc-btn fn" onClick={handleBackspace} title="Backspace">
              <Delete size={16} />
            </button>
            <button type="button" className="nf-calc-btn fn" onClick={() => appendToken("%")}>%</button>
            <button type="button" className="nf-calc-btn op" onClick={() => appendToken("÷")}>÷</button>

            <button type="button" className="nf-calc-btn" onClick={() => appendToken("7")}>{myanmarMode ? "၇" : "7"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("8")}>{myanmarMode ? "၈" : "8"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("9")}>{myanmarMode ? "၉" : "9"}</button>
            <button type="button" className="nf-calc-btn op" onClick={() => appendToken("×")}>×</button>

            <button type="button" className="nf-calc-btn" onClick={() => appendToken("4")}>{myanmarMode ? "၄" : "4"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("5")}>{myanmarMode ? "၅" : "5"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("6")}>{myanmarMode ? "၆" : "6"}</button>
            <button type="button" className="nf-calc-btn op" onClick={() => appendToken("−")}>−</button>

            <button type="button" className="nf-calc-btn" onClick={() => appendToken("1")}>{myanmarMode ? "၁" : "1"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("2")}>{myanmarMode ? "၂" : "2"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("3")}>{myanmarMode ? "၃" : "3"}</button>
            <button type="button" className="nf-calc-btn op" onClick={() => appendToken("+")}>+</button>

            <button type="button" className="nf-calc-btn fn" onClick={handleToggleSign}>±</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken("0")}>{myanmarMode ? "၀" : "0"}</button>
            <button type="button" className="nf-calc-btn" onClick={() => appendToken(".")}>.</button>
            <button type="button" className="nf-calc-btn eq" onClick={handleEvaluate}>=</button>
          </div>

          {/* 1-Click Insert Directly into Word / NekoGrid / Copy */}
          <div className="nf-calc-insert-row">
            <button
              type="button"
              className="nf-calc-act primary"
              onClick={() => insertIntoActiveWorkspace("number")}
              title={activeAppMode === "grid" ? "Insert value into selected NekoGrid cell" : "Insert number into document"}
            >
              <Send size={11} /> {activeAppMode === "grid" ? "To Cell" : "Insert"}
            </button>
            <button
              type="button"
              className="nf-calc-act"
              onClick={() => insertIntoActiveWorkspace("mmk")}
              title="Insert formatted Myanmar Kyat (ကျပ်)"
            >
              + ကျပ်
            </button>
            <button
              type="button"
              className="nf-calc-act"
              onClick={() => insertIntoActiveWorkspace("words")}
              title="Insert Burmese written words"
            >
              + စာသား
            </button>
            <button
              type="button"
              className="nf-calc-act"
              onClick={handleCopy}
              title="Copy result to clipboard"
            >
              <Copy size={11} />
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
