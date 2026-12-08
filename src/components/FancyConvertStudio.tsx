import { useEffect, useMemo, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  ArrowRightLeft,
  Check,
  Copy,
  Keyboard,
  RefreshCw,
  Sparkles,
  Type,
  Wand2,
  X,
} from "lucide-react";
import {
  FANCY_FONT_OPTIONS,
  normalizeFancyToPlain,
  quickFixZawgyiToUnicode,
  stylizeFancyText,
  type FancyFontId,
} from "../services/nekoKeyboardModes";
import { convertRomanPaliToMyanmar } from "../services/paliUniversalEngine";
import { emitCuteToast } from "./CuteFeedback";

export type EditorLiveTypingMode =
  | "off"
  | "fancy"
  | "myanglish"
  | "roman-pali"
  | "flow-en"
  | "flow-my";

export const LIVE_TYPING_MODE_META: Array<{
  id: EditorLiveTypingMode;
  badge: string;
  label: string;
  descMy: string;
}> = [
  { id: "off", badge: "Aa", label: "Off (Normal)", descMy: "ပုံမှန် Physical Keyboard" },
  { id: "fancy", badge: "✨", label: "Live Fancy Text", descMy: "ရိုက်တိုင်း Fancy Bold / Script ထွက်မည်" },
  { id: "myanglish", badge: "💬", label: "Live Myanglish", descMy: "mingalarpar + Space → မင်္ဂလာပါ" },
  { id: "roman-pali", badge: "☸️", label: "Live Roman Pāḷi", descMy: "aa→ā, .t→ṭ, ~n→ñ အလိုအလျောက်" },
  { id: "flow-en", badge: "🌊", label: "Neko Flow EN", descMy: "EAISHRNOT Home Row အမြန်" },
  { id: "flow-my", badge: "🌊", label: "Neko Flow MY", descMy: "ကငသပစရနမတ Home Row အမြန်" },
];

interface FancyConvertStudioProps {
  open: boolean;
  initialTab?: "live" | "convert" | "extras";
  onClose: () => void;
  editor: Editor;
  liveTypingMode: EditorLiveTypingMode;
  onChangeLiveTypingMode: (mode: EditorLiveTypingMode) => void;
  liveFancyStyle: FancyFontId;
  onChangeLiveFancyStyle: (style: FancyFontId) => void;
  onOpenKeyboardDock?: () => void;
}

export function FancyConvertStudio({
  open,
  initialTab = "live",
  onClose,
  editor,
  liveTypingMode,
  onChangeLiveTypingMode,
  liveFancyStyle,
  onChangeLiveFancyStyle,
  onOpenKeyboardDock,
}: FancyConvertStudioProps) {
  const [tab, setTab] = useState<"live" | "convert" | "extras">(initialTab);
  const [scratchText, setScratchText] = useState("");
  const [lastPickedFancy, setLastPickedFancy] = useState<FancyFontId>("bold_serif");

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    try {
      const { from, to, empty } = editor.state.selection;
      if (!empty) {
        const sel = editor.state.doc.textBetween(from, to, "\n").trim();
        if (sel) setScratchText(sel);
      }
    } catch {
      // ignore
    }
  }, [open, initialTab, editor]);

  const docStats = useMemo(() => {
    if (!open) return { words: 0, chars: 0, myChars: 0, mins: 1 };
    const plain = editor.getText() || "";
    const words = plain.trim() ? plain.trim().split(/\s+/).length : 0;
    const myChars = (plain.match(/[\u1000-\u109F]/g) || []).length;
    return {
      words,
      chars: plain.length,
      myChars,
      mins: Math.max(1, Math.ceil(words / 200)),
    };
  }, [open, editor]);

  if (!open) return null;

  const applyConvertToSelectionOrScratch = (
    transform: (input: string) => string,
    toastLabel: string
  ) => {
    const { from, to, empty } = editor.state.selection;
    if (!empty) {
      const raw = editor.state.doc.textBetween(from, to, "\n");
      const next = transform(raw);
      editor.chain().focus().insertContentAt({ from, to }, next).run();
      setScratchText(next);
      emitCuteToast("success", `${toastLabel} ✓`);
      return;
    }
    const base = scratchText.trim() || "Neko Folio Cute Bold";
    const next = transform(base);
    setScratchText(next);
    emitCuteToast("info", `${toastLabel} (Scratchpad updated)`);
  };

  const insertTextToDoc = (txt: string) => {
    editor.chain().focus().insertContent(txt).run();
    emitCuteToast("success", "Inserted into document ✓");
  };

  const quickTemplates = [
    {
      label: "✨ Bold Title + Body",
      content: `${stylizeFancyText("NEKO FOLIO HIGHLIGHT", "bold_serif")}\n\n• အချက် ၁ — \n• အချက် ၂ — \n`,
    },
    {
      label: "🛍️ Social / Shop Post",
      content: `${stylizeFancyText("NEW ARRIVAL", "bold_sans")} ✨\n\nမင်္ဂလာပါရှင့် 🌸 အသစ်ရောက်ရှိထားတဲ့ ပစ္စည်းလေးတွေကို မိတ်ဆက်ပေးချင်ပါတယ်။\n• ဈေးနှုန်း — \n• မှာယူရန် — Comment / Inbox 📩\n`,
    },
    {
      label: "☸️ Pāḷi Quote Card",
      content: `<blockquote><p><strong>${stylizeFancyText("Namo Tassa", "italic_serif")}</strong> — သဗ္ဗေ သတ္တာ အဝေရာ ဟောန္တု။ (May all beings be free from enmity.)</p></blockquote>`,
    },
  ];

  const stampItems = [
    { label: "【 Title 】", text: "【  】" },
    { label: "❝ Quote ❞", text: "❝  ❞" },
    { label: "✅ Check", text: "✅ " },
    { label: "★ Star", text: "★ " },
    { label: "• Bullet", text: "• " },
    { label: "📌 Pin", text: "📌 " },
    { label: "💡 Tip", text: "💡 " },
    { label: "━━━━━━ ✦ ━━━━━━", text: "\n━━━━━━━━ ✦ ━━━━━━━━\n" },
    { label: "─── 🌸 ───", text: "\n─────── 🌸 ───────\n" },
  ];

  const isSelectionActive = !editor.state.selection.empty;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Fancy Fonts & Live Keyboard Converter Studio"
      onClick={onClose}
    >
      <div
        className="modal-card nf-fancy-studio-modal"
        style={{ maxWidth: 680, width: "94vw", padding: 18, borderRadius: 18 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} />
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>
                Fancy Fonts, Live Keyboard &amp; Text Converter
              </h3>
              <div style={{ fontSize: 11.5, opacity: 0.72 }}>
                ရိုက်တိုင်း Live ပြောင်းခြင်း · ရွေးထားသောစာ Convert လုပ်ခြင်း · Myanmar Zawgyi/Pāḷi Studio
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {onOpenKeyboardDock && (
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={() => {
                  onClose();
                  onOpenKeyboardDock();
                }}
                title="Open Floating Neko Keyboard"
              >
                <Keyboard size={13} /> Keyboard Dock
              </button>
            )}
            <button
              type="button"
              className="tb-btn"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Clean 3 Tabs */}
        <div
          style={{
            display: "flex",
            gap: 6,
            marginBottom: 14,
            borderBottom: "1px solid rgba(148,163,184,0.25)",
            paddingBottom: 10,
          }}
        >
          {[
            { id: "live" as const, icon: <Keyboard size={13} />, label: "✨ Live Typing (ရိုက်တိုင်းပြောင်း)" },
            { id: "convert" as const, icon: <ArrowRightLeft size={13} />, label: "🔄 Convert Text (စာပြောင်းရန်)" },
            { id: "extras" as const, icon: <Wand2 size={13} />, label: "🧰 Writer Tools & Stamps" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ribbon-pill-btn ${tab === item.id ? "active" : ""}`}
              style={{ padding: "6px 12px", fontSize: 12 }}
              onClick={() => setTab(item.id)}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        {/* TAB 1: LIVE TYPING MODE */}
        {tab === "live" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                ၁။ Keyboard မှ ရိုက်လိုက်သည်နှင့် Live ပြောင်းပေးမည့် စနစ်:
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))",
                  gap: 8,
                }}
              >
                {LIVE_TYPING_MODE_META.map((m) => {
                  const active = liveTypingMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`ribbon-pill-btn ${active ? "active" : ""}`}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        padding: "9px 11px",
                        borderRadius: 12,
                        textAlign: "left",
                        height: "auto",
                      }}
                      onClick={() => {
                        onChangeLiveTypingMode(m.id);
                        if (m.id === "fancy" && liveFancyStyle === "normal") {
                          onChangeLiveFancyStyle(lastPickedFancy);
                        }
                        emitCuteToast(
                          "info",
                          m.id === "off"
                            ? "Live Keyboard Conversion OFF"
                            : `${m.badge} ${m.label} Active — Start typing in editor!`
                        );
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 12.5 }}>
                        {m.badge} {m.label} {active ? "✓" : ""}
                      </span>
                      <span style={{ fontSize: 10.5, opacity: 0.78, marginTop: 2 }}>
                        {m.descMy}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 6,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700 }}>
                  ၂။ Fancy Font စတိုင်ရွေးချယ်ရန် (Click လုပ်ရုံဖြင့် Live Fancy ဖွင့်/ပိတ်ပေးမည်):
                </span>
                {liveTypingMode === "fancy" && liveFancyStyle !== "normal" && (
                  <button
                    type="button"
                    className="ribbon-pill-btn"
                    style={{ fontSize: 11 }}
                    onClick={() => {
                      onChangeLiveFancyStyle("normal");
                      onChangeLiveTypingMode("off");
                      emitCuteToast("info", "Fancy Text OFF → Normal ✓");
                    }}
                  >
                    ✕ Turn OFF Fancy
                  </button>
                )}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))",
                  gap: 7,
                }}
              >
                {FANCY_FONT_OPTIONS.map((f) => {
                  const sel =
                    f.id === "normal"
                      ? liveTypingMode !== "fancy" || liveFancyStyle === "normal"
                      : liveTypingMode === "fancy" && liveFancyStyle === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`ribbon-pill-btn ${sel ? "active" : ""}`}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "9px 8px",
                        borderRadius: 12,
                        height: "auto",
                      }}
                      onClick={() => {
                        if (f.id === "normal") {
                          onChangeLiveFancyStyle("normal");
                          if (liveTypingMode === "fancy") onChangeLiveTypingMode("off");
                          emitCuteToast("info", "Normal Text Active ✓");
                        } else {
                          setLastPickedFancy(f.id);
                          onChangeLiveFancyStyle(f.id);
                          onChangeLiveTypingMode("fancy");
                          emitCuteToast("success", `Live Typing: ${f.preview} ${f.label} ✓`);
                        }
                      }}
                    >
                      <span style={{ fontSize: 16, fontWeight: 700 }}>{f.preview}</span>
                      <span style={{ fontSize: 11, fontWeight: 600, marginTop: 2 }}>{f.label}</span>
                      <span style={{ fontSize: 9.5, opacity: 0.7 }}>{f.descMy}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CONVERT SELECTION OR SCRATCHPAD */}
        {tab === "convert" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div
              style={{
                fontSize: 11.8,
                padding: "7px 10px",
                borderRadius: 10,
                background: "rgba(56,189,248,0.12)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span>
                {isSelectionActive
                  ? "✨ Document ထဲတွင် ရွေးထားသော စာသားကို တိုက်ရိုက် Convert လုပ်ပေးပါမည်။"
                  : "💡 Document ထဲတွင် စာရွေးမထားပါ — အောက်ပါ Box ထဲတွင် ရိုက်/Paste ချပြီး Convert လုပ်နိုင်ပါသည်။"}
              </span>
            </div>

            <textarea
              rows={3}
              value={scratchText}
              onChange={(e) => setScratchText(e.target.value)}
              placeholder="Convert လုပ်လိုသော စာသား (English, Fancy, Zawgyi သို့ Roman Pāḷi) ကို ဤနေရာတွင် ရိုက်ပါ/Paste ချပါ…"
              style={{
                width: "100%",
                padding: 10,
                borderRadius: 12,
                border: "1px solid rgba(148,163,184,0.35)",
                background: "transparent",
                color: "inherit",
                fontSize: 14,
                resize: "vertical",
              }}
            />

            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5 }}>
                Fancy Style Converter (Click to Convert {isSelectionActive ? "Selection" : "Box"}):
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {FANCY_FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="ribbon-pill-btn"
                    style={{ padding: "5px 10px", fontSize: 12 }}
                    onClick={() =>
                      applyConvertToSelectionOrScratch(
                        (s) => stylizeFancyText(s, f.id),
                        f.id === "normal" ? "Normalized to Plain Text" : `Converted → ${f.label}`
                      )
                    }
                  >
                    <Type size={11} /> {f.preview} {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5 }}>
                Myanmar, Pāḷi &amp; Clean Converters:
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <button
                  type="button"
                  className="ribbon-pill-btn active"
                  onClick={() =>
                    applyConvertToSelectionOrScratch(
                      (s) => quickFixZawgyiToUnicode(s),
                      "Zawgyi → Unicode"
                    )
                  }
                >
                  <RefreshCw size={11} /> 🇲🇲 Zawgyi → Unicode
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    applyConvertToSelectionOrScratch(
                      (s) => convertRomanPaliToMyanmar(s),
                      "Roman Pāḷi → မြန်မာပါဠိ"
                    )
                  }
                >
                  ☸️ Roman Pāḷi → မြန်မာ
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    applyConvertToSelectionOrScratch(
                      (s) => normalizeFancyToPlain(s),
                      "Stripped Fancy → Normal Abc"
                    )
                  }
                >
                  🔤 Fancy → Normal Abc
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    applyConvertToSelectionOrScratch(
                      (s) => s.replace(/\u200B/g, "").replace(/[ \t]{2,}/g, " ").normalize("NFC"),
                      "Cleaned Spaces & NFC"
                    )
                  }
                >
                  🧼 Clean Spaces + NFC
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    applyConvertToSelectionOrScratch(
                      (s) => s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()),
                      "Title Case"
                    )
                  }
                >
                  Aa Title Case
                </button>
                <button
                  type="button"
                  className="ribbon-pill-btn"
                  onClick={() =>
                    applyConvertToSelectionOrScratch((s) => s.toUpperCase(), "UPPERCASE")
                  }
                >
                  AB UPPER
                </button>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="ribbon-pill-btn"
                onClick={async () => {
                  if (!scratchText.trim()) return;
                  await navigator.clipboard?.writeText(scratchText).catch(() => undefined);
                  emitCuteToast("success", "Copied converted text ✓");
                }}
              >
                <Copy size={12} /> Copy Box Text
              </button>
              <button
                type="button"
                className="ribbon-pill-btn active"
                onClick={() => {
                  if (!scratchText.trim()) return;
                  insertTextToDoc(scratchText);
                  onClose();
                }}
              >
                <Check size={12} /> Insert to Document
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: EASY WRITER EXTRAS */}
        {tab === "extras" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 12,
                padding: "9px 12px",
                borderRadius: 12,
                background: "rgba(148,163,184,0.12)",
                fontSize: 12,
              }}
            >
              <span><strong>Words:</strong> {docStats.words}</span>
              <span><strong>Chars:</strong> {docStats.chars}</span>
              <span><strong>Myanmar:</strong> {docStats.myChars} chars</span>
              <span><strong>Read Time:</strong> ~{docStats.mins} min</span>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                1-Tap Formatting Stamps (Document Cursor ထဲသို့ ထည့်ရန်):
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {stampItems.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    className="ribbon-pill-btn"
                    style={{ padding: "5px 10px", fontSize: 12 }}
                    onClick={() => insertTextToDoc(st.text)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                Ready-to-Edit Social &amp; Fancy Post Templates:
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {quickTemplates.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    className="ribbon-pill-btn"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "8px 12px",
                      borderRadius: 11,
                      fontSize: 12,
                    }}
                    onClick={() => {
                      insertTextToDoc(tpl.content);
                      onClose();
                    }}
                  >
                    <strong>{tpl.label}</strong>
                    <span style={{ opacity: 0.72 }}>Insert →</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
