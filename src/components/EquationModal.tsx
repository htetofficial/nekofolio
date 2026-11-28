import { useMemo, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { X, Sigma } from "lucide-react";

interface EquationModalProps {
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}

const SNIPPETS = [
  { label: "Quadratic", tex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}" },
  { label: "Integral", tex: "\\int_{a}^{b} f(x)\\,dx" },
  { label: "Summation", tex: "\\sum_{i=1}^{n} x_i" },
  { label: "Euler", tex: "e^{i\\pi} + 1 = 0" },
  { label: "Pythagoras", tex: "a^2 + b^2 = c^2" },
];

export function EquationModal({ onInsertHtml, onClose }: EquationModalProps) {
  const [latex, setLatex] = useState("E = mc^2");

  const renderedHtml = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        throwOnError: false,
        displayMode: true,
      });
    } catch {
      return "<code>Invalid LaTeX</code>";
    }
  }, [latex]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 480 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <Sigma size={16} />
            <span>Mathematical Equation (KaTeX)</span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="lint-actions" style={{ marginBottom: 10 }}>
          {SNIPPETS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="fix-btn"
              onClick={() => setLatex(s.tex)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <label className="field-label">
          LaTeX Expression
          <textarea
            className="cite-textarea"
            rows={3}
            value={latex}
            onChange={(e) => setLatex(e.target.value)}
          />
        </label>

        <div
          className="eq-preview"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />

        <div className="modal-row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              onInsertHtml(`<p><code>$$${latex}$$</code></p>`);
              onClose();
            }}
          >
            Insert Equation
          </button>
        </div>
      </div>
    </div>
  );
}
