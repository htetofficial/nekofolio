import { useState } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  FilePlus2,
  Languages,
  BookOpen,
  Ruler,
  Link2,
  MousePointerClick,
  CheckCircle2,
} from "lucide-react";
import type { UiLang } from "../services/localization";

interface TutorialSlide {
  id: string;
  icon: typeof Sparkles;
  accent: string;
  titleEn: string;
  titleMy: string;
  bodyEn: string;
  bodyMy: string;
  tipsEn: string[];
  tipsMy: string[];
}

const SLIDES: TutorialSlide[] = [
  {
    id: "formats",
    icon: FilePlus2,
    accent: "#2563eb",
    titleEn: "1. Multi-Format New Document Hub",
    titleMy: "၁။ စာရွက်စာတမ်း Format အမျိုးစုံ ဖန်တီးနိုင်မှု",
    bodyEn:
      "Create Blank DOCX, OpenDocument (.odt), Rich Text (.rtf), Plain Text (.txt), Markdown (.md), HTML (.html), or Word/ODT templates (.dotx, .ott) — plus create from Clipboard, URL, Existing Document, or 18 rich Templates.",
    bodyMy:
      "Blank DOCX, ODT (OpenDocument), RTF (Rich Text), TXT (Plain Text), Markdown (.md), HTML (.html) နှင့် Template ဖိုင် (.dotx, .ott) များအပြင် Clipboard, URL လင့်ခ်နှင့် ရှိပြီးသားဖိုင်များမှ အသစ်တိုက်ရိုက်ဖန်တီးနိုင်ပါသည်။",
    tipsEn: [
      "Save or Batch Export cleanly powered by bundled wordcraft-cli 0.18.1.",
      "Double-click files in macOS Finder or use Right Click → Open With → Inkwell Studio.",
    ],
    tipsMy: [
      "macOS Finder ထဲတွင် ဖိုင်ပေါ် Right-Click နှိပ်၍ Open With → Inkwell Studio ဖြင့် တိုက်ရိုက်ဖွင့်နိုင်ပါသည်။",
      "Multi-select ဖြင့် ဖိုင်အများအပြားကို တစ်ပြိုင်နက် Batch Rename နှင့် Batch Export လုပ်နိုင်ပါသည်။",
    ],
  },
  {
    id: "languages",
    icon: Languages,
    accent: "#7c3aed",
    titleEn: "2. Myanmar Language Support & 5 Offline Dictionaries",
    titleMy: "၂။ မြန်မာဘာသာစကား UI နှင့် Offline အဘိဓာန် ၅ ခု",
    bodyEn:
      "Switch the entire app interface seamlessly between English, Burmese (မြန်မာ), or Bilingual mode. Look up Burmese, English, WordNet synonyms, Thai, Chinese, and Japanese definitions offline anytime.",
    bodyMy:
      "App တစ်ခုလုံး၏ စာသားများကို English, မြန်မာ သို့မဟုတ် နှစ်ဘာသာစနစ်သို့ အမြန်ပြောင်းနိုင်ပါသည်။ Ornagai အင်္ဂလိပ်-မြန်မာ အဘိဓာန်အပါအဝင် အဘိဓာန် ၅ မျိုးကို အင်တာနက်မလိုဘဲ သုံးနိုင်ပါသည်။",
    tipsEn: [
      "Highlight any word and right-click → Define, or drag a dictionary card straight into your page.",
      "Automatic Pyidaungsu / Padauk Myanmar Unicode font pairing preserves stacked ligatures cleanly.",
    ],
    tipsMy: [
      "စကားလုံးတစ်လုံးကို Select လုပ်ပြီး Right-Click → Define နှိပ်နိုင်သလို အဘိဓာန်ကတ်ကို စာမျက်နှာထဲ Drag ဆွဲထည့်နိုင်ပါသည်။",
    ],
  },
  {
    id: "covers",
    icon: BookOpen,
    accent: "#db2777",
    titleEn: "3. 20 Designer Cover Pages & Chapters from Styles",
    titleMy: "၃။ Cover Page ဒီဇိုင်း ၂၀ နှင့် Style မှ Chapter စီမံခန့်ခွဲမှု",
    bodyEn:
      "Design publication-ready book covers with customizable Title, Subtitle, Author & Pronouns, Affiliation, Abstract blurb, Edition badge, and custom accents — exported right into DOCX.",
    bodyMy:
      "စာအုပ်နှင့် စာတမ်းမျက်နှာဖုံး ဒီဇိုင်း ၂၀ မျိုးထဲမှ ရွေးချယ်ပြီး ခေါင်းစဉ်၊ စာရေးသူ (Pronouns)၊ ဌာန/ထုတ်ဝေသူ၊ Edition နှင့် အရောင်များကို စိတ်ကြိုက်ပြင်ဆင်နိုင်ပါသည်။",
    tipsEn: [
      "Create and modify custom Heading styles — Inkwell automatically builds Chapters from your Headings.",
      "Includes inclusive Pride Spectrum 🏳️‍🌈 and Pastel Horizon 🏳️‍⚧️ themes crafted by Htet.",
    ],
    tipsMy: [
      "Create New Style နှင့် Modify Styles တို့ဖြင့် Chapter ခေါင်းစဉ်များကို ဘယ်ဘက် Panel မှ အလွယ်တကူ ခုန်ကူးနိုင်ပါသည်။",
    ],
  },
  {
    id: "paper",
    icon: Ruler,
    accent: "#0f766e",
    titleEn: "4. 90+ Paper Sizes & True Multi-Section Page Layout",
    titleMy: "၄။ စာရွက်အရွယ်အစား ၉၀ ကျော် နှင့် Section Breaks",
    bodyEn:
      "Work with ISO A/B/C, US, ANSI, Architectural, JIS B, Envelopes, Fanfold, Publishing trims, or exact Custom mm/in/pt dimensions backed by genuine OOXML twips (dxa).",
    bodyMy:
      "ISO A/B/C, US, ANSI, Architectural, JIS B, စာအိတ်များနှင့် စိတ်ကြိုက် Custom အရွယ်အစားများကို Section Break တစ်ခုချင်းစီအတွက် သီးခြား Portrait/Landscape ပြောင်းလဲနိုင်ပါသည်။",
    tipsEn: [
      "Mix Portrait and Landscape sections inside the same .docx with independent Headers/Footers.",
      "Enable Mirror Margins, Gutter, Bleed & Crop Marks for commercial book printing.",
    ],
    tipsMy: [
      "စာအုပ်ပုံနှိပ်ရန် Mirror Margins, Gutter, Bleed နှင့် Odd/Even Page Headers များ အပြည့်အစုံ ပါဝင်ပါသည်။",
    ],
  },
  {
    id: "citations",
    icon: Link2,
    accent: "#d97706",
    titleEn: "5. Web Search Drag & Drop & Inline Citations",
    titleMy: "၅။ Web Search Drag & Drop နှင့် Inline Citations",
    bodyEn:
      "Drag search snippets, webpage links, images, or dictionary entries straight onto the canvas. Auto-detect inline citations like (Lieberman, 2003; Smith, 1999) and quick-add missing references.",
    bodyMy:
      "Browser သို့မဟုတ် Dictionary မှ စာသား၊ ပုံ၊ Web လင့်ခ်များကို စာမျက်နှာထဲ Drag ဆွဲချနိုင်ပြီး (Lieberman, 2003) ကဲ့သို့ Inline ကိုးကားချက်များကို အလိုအလျောက် ချိတ်ဆက်ပေးပါသည်။",
    tipsEn: [
      "Paste or drag a bibliography list into the References panel to auto-parse APA/Chicago/IEEE sources.",
      "Press Create from URL to convert any clean web article into an editable manuscript.",
    ],
    tipsMy: [
      "Create from URL ဖြင့် Website စာမျက်နှာများကို Document အဖြစ် တိုက်ရိုက်သွင်းယူနိုင်ပါသည်။",
    ],
  },
  {
    id: "dashboard",
    icon: MousePointerClick,
    accent: "#0284c7",
    titleEn: "6. Quick Access Folders, Stats & Storage Control",
    titleMy: "၆။ Quick Folders၊ စာရင်းအင်းနှင့် Storage စီမံခန့်ခွဲမှု",
    bodyEn:
      "Browse Desktop, Documents, Downloads, or pinned folders directly from the Start Screen. Track word counts across all files and clean up snapshots in Storage Overview.",
    bodyMy:
      "Desktop, Documents, Downloads နှင့် စိတ်ကြိုက် Folder များကို Start Screen မှ တိုက်ရိုက်ဝင်ကြည့်နိုင်ပြီး Document Statistics နှင့် Storage Overview တို့ကို စောင့်ကြည့်နိုင်ပါသည်။",
    tipsEn: [
      "Drag & drop local files anywhere onto Inkwell Studio to open them immediately.",
    ],
    tipsMy: [
      "Finder မှ ဖိုင်များကို App ထဲသို့ ဆွဲထည့်ရုံဖြင့် ချက်ချင်း ဖွင့်လှစ်တည်းဖြတ်နိုင်ပါသည်။",
    ],
  },
];

interface WelcomeTutorialModalProps {
  uiLanguage: UiLang;
  onChangeUiLanguage?: (lang: UiLang) => void;
  onClose: () => void;
}

export function WelcomeTutorialModal({
  uiLanguage,
  onChangeUiLanguage,
  onClose,
}: WelcomeTutorialModalProps) {
  const [step, setStep] = useState(0);
  const cur = SLIDES[step];
  const Icon = cur.icon;
  const isMy = uiLanguage === "my";
  const showBoth = uiLanguage === "bilingual";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card tutorial-modal-card"
        style={{ width: 680, maxWidth: "94vw" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <Sparkles size={16} />
            <span>
              {isMy ? "Inkwell Studio အသုံးပြုနည်း လမ်းညွှန်" : "Welcome to Inkwell Studio"}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {onChangeUiLanguage && (
              <div className="segmented">
                {(["en", "my", "bilingual"] as UiLang[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={uiLanguage === l ? "active" : ""}
                    onClick={() => onChangeUiLanguage(l)}
                  >
                    {l === "en" ? "EN" : l === "my" ? "မြန်မာ" : "Both"}
                  </button>
                ))}
              </div>
            )}
            <button type="button" className="icon-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="tut-progress-row">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`tut-dot ${idx === step ? "active" : idx < step ? "done" : ""}`}
              onClick={() => setStep(idx)}
              title={s.titleEn}
            />
          ))}
        </div>

        <div className="tut-hero-card" style={{ borderColor: `${cur.accent}44` }}>
          <div className="tut-icon-badge" style={{ background: `${cur.accent}18`, color: cur.accent }}>
            <Icon size={26} />
          </div>
          <div className="tut-content">
            {!isMy && <h2 className="tut-title">{cur.titleEn}</h2>}
            {(isMy || showBoth) && (
              <h3 className={isMy ? "tut-title" : "tut-title-my"}>{cur.titleMy}</h3>
            )}

            {!isMy && <p className="tut-body">{cur.bodyEn}</p>}
            {(isMy || showBoth) && (
              <p className={isMy ? "tut-body" : "tut-body-my"}>{cur.bodyMy}</p>
            )}

            <ul className="tut-tips">
              {(!isMy ? cur.tipsEn : cur.tipsMy).map((tip, i) => (
                <li key={i}>
                  <CheckCircle2 size={13} style={{ color: cur.accent, flexShrink: 0 }} />
                  <div>
                    <div>{tip}</div>
                    {showBoth && cur.tipsMy[i] && (
                      <div className="tut-tip-my">{cur.tipsMy[i]}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="tut-footer">
          <button
            type="button"
            className="secondary-btn"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft size={14} /> {isMy ? "နောက်သို့" : "Previous"}
          </button>

          <span className="tut-step-counter">
            {step + 1} / {SLIDES.length}
          </span>

          {step < SLIDES.length - 1 ? (
            <button
              type="button"
              className="primary-btn"
              onClick={() => setStep((s) => Math.min(SLIDES.length - 1, s + 1))}
            >
              {isMy ? "ရှေ့သို့" : "Next"} <ChevronRight size={14} />
            </button>
          ) : (
            <button type="button" className="primary-btn" onClick={onClose}>
              {isMy ? "စတင်အသုံးပြုမည်" : "Get Started"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
