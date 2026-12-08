/**
 * Neko Modular Keyboard Modes & Fancy Text Composer Registry
 *
 * Keeps the main keyboard surface uncluttered on first glance while empowering
 * users to enable only the domain modules they need:
 *   1. Seller Mode (`seller`) — Online Shop MSME Replies, Calculator & ;mg shortcuts
 *   2. Content Writer (`content_writer`) — Integrated Full-Keyboard + Fancy Fonts + Myanmar Assistant
 *   3. Student (`student`) — Grammar notes, Science/Math Formulas & Academic Dictionary
 *   4. Writer (`writer`) — Myanmar Spelling, Synonyms & Writing Tone
 *   5. Researcher (`researcher`) — Academic Terms & Citation Templates (APA/MLA/IEEE/Chicago)
 *   6. Developer (`developer`) — Code Symbols, Git/SQL/TypeScript/Python Snippets
 *   7. Language Learner (`language_learner`) — Vocabulary, Pronunciation (IPA) & Interactive Flashcards
 *   8. Social (`social`) — Chat Expressions, Kaomoji & Cute Greetings
 *   9. Monastic (`monastic`) — Pāḷi Chanting, Tipiṭaka Terms & Pāḷi Grammar
 *  10. Office (`office`) — Business Email, Formal Reports (အစီရင်ခံစာ) & Office Correspondence
 */

import { zg2uni } from "../assets/rabbit.js";

export type KeyboardModeId =
  | "seller"
  | "content_writer"
  | "student"
  | "writer"
  | "researcher"
  | "developer"
  | "language_learner"
  | "social"
  | "monastic"
  | "office";

export interface ModeQuickSnippet {
  label: string;
  subLabel?: string;
  text: string;
  category: string;
  tags?: string[];
}

export interface FlashcardEntry {
  front: string;
  ipa: string;
  backMy: string;
  exampleEn: string;
  exampleMy: string;
  level: string;
}

export interface KeyboardModeMeta {
  id: KeyboardModeId;
  icon: string;
  nameEn: string;
  nameMy: string;
  taglineMy: string;
  taglineEn: string;
  highlights: string[];
  predictionBoostWords: string[];
}

export const KEYBOARD_MODE_CATALOG: KeyboardModeMeta[] = [
  {
    id: "seller",
    icon: "🛍️",
    nameEn: "Online Shop Seller",
    nameMy: "အွန်လိုင်းဆိုင် မုဒ်",
    taglineMy: "၃၁၁+ အသင့်သုံးစာသား၊ တွက်စက်၊ ;mg အတိုကောက်နှင့် ရှင့်/ခင်ဗျာ လေသံ",
    taglineEn: "311+ MSME replies, invoice calculator, ;shortcuts & polite tone switcher",
    highlights: ["311+ Replies", "Invoice Calc", ";shortcuts", "ရှင့် / ခင်ဗျာ"],
    predictionBoostWords: ["မင်္ဂလာပါ", "ဈေးနှုန်း", "အော်ဒါ", "လက်ကျန်ရှိ", "ပို့ခ", "ကျေးဇူးတင်ပါတယ်"],
  },
  {
    id: "content_writer",
    icon: "✨",
    nameEn: "Content Writer Studio",
    nameMy: "Content Writer မုဒ်",
    taglineMy: "ကီးဘုတ်အပြည့် + Fancy Font များ + မြန်မာသတ်ပုံ/စာဟန်နှင့် Social Hook များ",
    taglineEn: "Full keyboard composer with Fancy Unicode Fonts, Myanmar Assistant & Social Hooks",
    highlights: ["Full Keyboard", "10+ Fancy Fonts", "MY Assistant", "Social CTAs"],
    predictionBoostWords: ["မိတ်ဆွေတို့", "မျှဝေပေး", "မှတ်ချက်", "အသေးစိတ်", "စိတ်ဝင်စား", "ဆက်သွယ်ရန်"],
  },
  {
    id: "student",
    icon: "🎓",
    nameEn: "Student Mode",
    nameMy: "ကျောင်းသား မုဒ်",
    taglineMy: "သဒ္ဒါမှတ်စု၊ သင်္ချာ/ရူပဗေဒ ဖော်မြူလာများနှင့် Academic ဝေါဟာရများ",
    taglineEn: "Grammar quick-ref, Math/Physics formulas & Academic bilingual vocabulary",
    highlights: ["Formulas", "Math Symbols", "Study Notes", "Grammar"],
    predictionBoostWords: ["လေ့လာ", "သင်ခန်းစာ", "စာမေးပွဲ", "ဖော်မြူလာ", "သက်သေပြ", "ဥပမာ"],
  },
  {
    id: "writer",
    icon: "✒️",
    nameEn: "Writer Mode",
    nameMy: "စာရေးဆရာ မုဒ်",
    taglineMy: "မြန်မာသတ်ပုံစစ်ဆေးချက်၊ ကြောင်းတူသံကွဲ (Synonyms) နှင့် စာဟန်ရွေးချယ်မှု",
    taglineEn: "Myanmar spelling guard, rich Burmese/English synonyms & literary style selector",
    highlights: ["MY Spell", "Synonyms", "Literary / Spoken", "Redundancy"],
    predictionBoostWords: ["သို့သော်", "ထို့ကြောင့်", "မြတ်နိုး", "ခံစားချက်", "အတွေးအခေါ်", "နိဂုံး"],
  },
  {
    id: "researcher",
    icon: "🔬",
    nameEn: "Researcher Mode",
    nameMy: "သုတေသီ မုဒ်",
    taglineMy: "ပညာရပ်ဆိုင်ရာ ဝေါဟာရများနှင့် APA / MLA / IEEE / Chicago ကိုးကားပုံစံများ",
    taglineEn: "Academic terminology, peer-review transitions & instant citation templates",
    highlights: ["APA 7th", "MLA / IEEE", "Academic Terms", "Methodology"],
    predictionBoostWords: ["သုတေသန", "လေ့လာတွေ့ရှိ", "နည်းစနစ်", "သုံးသပ်ချက်", "ကိုးကား", "အထောက်အထား"],
  },
  {
    id: "developer",
    icon: "💻",
    nameEn: "Developer Mode",
    nameMy: "Developer မုဒ်",
    taglineMy: "ကုဒ်သင်္ကေတများ ({} [] => !== &&) နှင့် TypeScript / Python / Git / SQL snippets",
    taglineEn: "Instant bracket/operator row & TypeScript, Python, Git, SQL code snippets",
    highlights: ["Code Symbols", "TS / Python", "Git / SQL", "Regex"],
    predictionBoostWords: ["function", "const", "return", "async", "await", "import"],
  },
  {
    id: "language_learner",
    icon: "🌏",
    nameEn: "Language Learner",
    nameMy: "ဘာသာစကားသင် မုဒ်",
    taglineMy: "နေ့စဉ်ဝေါဟာရ၊ အသံထွက် (IPA) နှင့် လှန်ကြည့်နိုင်သော Flashcard ကတ်များ",
    taglineEn: "Interactive EN↔MY flashcards, IPA pronunciation guides & sentence patterns",
    highlights: ["Flashcards", "IPA Phonetics", "Daily Vocab", "CEFR A1–C1"],
    predictionBoostWords: ["meaning", "pronounce", "example", "ဝေါဟာရ", "အသံထွက်", "ဝါကျ"],
  },
  {
    id: "social",
    icon: "💬",
    nameEn: "Social & Chat",
    nameMy: "လူမှုကွန်ရက် မုဒ်",
    taglineMy: "ချစ်စရာ Kaomoji၊ နေ့စဉ် Chat စကားစုများနှင့် နှုတ်ခွန်းဆက် မက်ဆေ့ခ်ျများ",
    taglineEn: "Expressive Burmese chat phrases, kawaii Kaomoji & celebration wishes",
    highlights: ["Kaomoji", "Chat Phrases", "Wishes", "Reactions"],
    predictionBoostWords: ["ဟုတ်ကဲ့", "မင်္ဂလာနံနက်ခင်း", "နေကောင်းလား", "ကျေးဇူးပါ", "ပျော်ရွှင်ပါစေ"],
  },
  {
    id: "monastic",
    icon: "☸️",
    nameEn: "Monastic & Pāḷi",
    nameMy: "ပါဠိ/သံဃာ မုဒ်",
    taglineMy: "ပါဠိသဒ္ဒါ၊ ပရိတ်/တရားဝေါဟာရ၊ ပါဌ်ဆင့်များနှင့် Roman Diacritics (ā ī ū ṭ ḍ ṇ ḷ ṃ)",
    taglineEn: "Tipiṭaka Pāḷi vocabulary, chanting formulas, conjuncts & IAST diacritics",
    highlights: ["Pāḷi Terms", "ပါဌ်ဆင့်", "IAST ā ī ū", "Vinaya / Sutta"],
    predictionBoostWords: ["ဘဂဝါ", "ဓမ္မ", "သံဃာ", "နိဗ္ဗာန်", "မေတ္တာ", "သတိပဋ္ဌာန်"],
  },
  {
    id: "office",
    icon: "💼",
    nameEn: "Office & Admin",
    nameMy: "ရုံးသုံး မုဒ်",
    taglineMy: "တရားဝင် Email များ၊ အစီရင်ခံစာ ပုံစံများနှင့် ရုံးသုံး ယဉ်ကျေးမှုစကားစုများ",
    taglineEn: "Formal business emails, executive reports (အစီရင်ခံစာ) & polite closings",
    highlights: ["Business Email", "အစီရင်ခံစာ", "Closings", "Meeting Notes"],
    predictionBoostWords: ["လေးစားစွာဖြင့်", "အကြောင်းကြား", "အစည်းအဝေး", "အစီရင်ခံစာ", "ပူးတွဲဖော်ပြ"],
  },
];

export const DEFAULT_ENABLED_MODES: KeyboardModeId[] = ["seller", "content_writer"];

export const DOMAIN_MODE_SNIPPETS: Record<
  Exclude<KeyboardModeId, "seller">,
  ModeQuickSnippet[]
> = {
  content_writer: [
    {
      label: "Hook · မေးခွန်းဖွင့်",
      subLabel: "Engagement opener",
      category: "Hooks",
      text: "💡 ဒီအချက်လေးကို သတိထားမိဖူးကြလား? နေ့စဉ်အလုပ်လုပ်တဲ့အခါ အချိန်ကုန်သက်သာစေမယ့် နည်းလမ်းကောင်း (၃) ခုကို မျှဝေပေးလိုက်ပါတယ် 👇\n\n",
    },
    {
      label: "CTA · Save & Share",
      subLabel: "Call to action",
      category: "CTA",
      text: "\n\n📌 နောက်မှ ပြန်ကြည့်ဖို့ Save လုပ်ထားနိုင်ပြီး အကျိုးရှိတယ်ဆိုရင် သူငယ်ချင်းတွေကို Share မျှဝေပေးပါနော် ✨",
    },
    {
      label: "Divider · Luxury Line",
      subLabel: "Section break",
      category: "Formatting",
      text: "\n━━━━━━━━ ✦ ━━━━━━━━\n",
    },
    {
      label: "Bullet Checkpoints",
      subLabel: "Structured list",
      category: "Formatting",
      text: "✅ အဓိကအချက် ၁ — \n✅ အဓိကအချက် ၂ — \n✅ အဓိကအချက် ၃ — \n",
    },
    {
      label: "Hashtags · MM Tech",
      subLabel: "Reach tags",
      category: "Hashtags",
      text: "\n#MyanmarContent #KnowledgeSharing #NekoFolio #DigitalMyanmar #Productivity",
    },
    {
      label: "Storytelling Lead",
      subLabel: "Personal narrative",
      category: "Hooks",
      text: "တစ်ခါတလေ အစပြုရခက်နေတဲ့ စာတစ်ပုဒ်ကို မှန်ကန်တဲ့ စကားလုံးတစ်လုံးတည်းနဲ့ လုံးဝပြောင်းလဲပစ်နိုင်ပါတယ်… ✨\n\n",
    },
  ],
  student: [
    { label: "∑ Summation", category: "Math", text: "∑" },
    { label: "∫ Integral", category: "Math", text: "∫" },
    { label: "√ Square Root", category: "Math", text: "√(" },
    { label: "π ≈ 3.14159", category: "Math", text: "π" },
    { label: "Δ Delta", category: "Science", text: "Δ" },
    { label: "θ Theta", category: "Math", text: "θ" },
    { label: "≠ ≤ ≥ ≈ ∞", category: "Math", text: "≈ " },
    { label: "→ Implies", category: "Logic", text: " ⟹ " },
    {
      label: "Quadratic Formula",
      subLabel: "Algebra",
      category: "Formulas",
      text: "x = (-b ± √(b² - 4ac)) / (2a)",
    },
    {
      label: "Pythagorean Theorem",
      subLabel: "Geometry",
      category: "Formulas",
      text: "a² + b² = c²",
    },
    {
      label: "Kinetic Energy",
      subLabel: "Physics",
      category: "Formulas",
      text: "KE = ½mv²",
    },
    {
      label: "Ideal Gas Law",
      subLabel: "Chemistry",
      category: "Formulas",
      text: "PV = nRT",
    },
    {
      label: "Grammar · Conditional Type 2",
      subLabel: "Hypothetical",
      category: "Grammar",
      text: "If + Subject + Past Simple, Subject + would + V1 (e.g., If I studied consistently, I would master this subject.)",
    },
    {
      label: "MY Essay Transition",
      subLabel: "စာစီစာကုံး",
      category: "Essay",
      text: "အချုပ်အားဖြင့် ဆိုရသော် အထက်တွင် ဖော်ပြခဲ့သည့် အကြောင်းအရာများအရ ",
    },
  ],
  writer: [
    {
      label: "Synonym · ကောင်းမွန် (Good)",
      subLabel: "မွန်မြတ် · ထူးချွန် · ပြောင်မြောက်",
      category: "Synonyms",
      text: "ထူးချွန်ပြောင်မြောက်သော",
    },
    {
      label: "Synonym · လှပ (Beautiful)",
      subLabel: "တင့်တယ် · ကြည်နူးဖွယ် · ကျက်သရေရှိ",
      category: "Synonyms",
      text: "တင့်တယ်ကြည်နူးဖွယ်ရာ",
    },
    {
      label: "Synonym · အရေးကြီး (Important)",
      subLabel: "အဓိကကျ · မရှိမဖြစ် · ပဓာနကျ",
      category: "Synonyms",
      text: "ပဓာနကျသော",
    },
    {
      label: "EN Synonyms · Important",
      subLabel: "crucial · pivotal · paramount",
      category: "Synonyms",
      text: "pivotal",
    },
    {
      label: "Contrast Connector (MY)",
      subLabel: "သို့ရာတွင် · ငြားသော်လည်း",
      category: "Style",
      text: "သို့ရာတွင် တစ်ဖက်မှ ပြန်လည်သုံးသပ်ကြည့်ပါက ",
    },
    {
      label: "Scene Opening",
      subLabel: "Narrative tone",
      category: "Narrative",
      text: "မိုးသောက်ယံ၏ အေးမြသော လေညင်းနှင့်အတူ ",
    },
  ],
  researcher: [
    {
      label: "APA 7th Citation",
      subLabel: "Author (Year). Title.",
      category: "Citations",
      text: "Author, A. A., & Author, B. B. (2026). Title of the study in sentence case. Journal Name, 14(2), 101–124. https://doi.org/10.xxxx/yyyy",
    },
    {
      label: "IEEE Citation",
      subLabel: "[1] A. Author, ...",
      category: "Citations",
      text: "[1] A. Author, \"Title of paper,\" Journal Abbrev., vol. 12, no. 3, pp. 45–52, Mar. 2026.",
    },
    {
      label: "MLA 9th Citation",
      subLabel: "Last, First. Title.",
      category: "Citations",
      text: "Last, First. \"Article Title.\" Journal Title, vol. 10, no. 1, 2026, pp. 12–28.",
    },
    {
      label: "Literature Gap Phrase",
      subLabel: "Academic transition",
      category: "Phrases",
      text: "Despite extensive scholarship in this domain, empirical evidence regarding local linguistic adaptation remains limited.",
    },
    {
      label: "MY Academic Abstract Starter",
      subLabel: "စာတမ်းအနှစ်ချုပ်",
      category: "Phrases",
      text: "ဤသုတေသနစာတမ်းသည် [ခေါင်းစဉ်] ကို စနစ်တကျ လေ့လာဆန်းစစ်ပြီး အဓိကတွေ့ရှိချက်များကို တင်ပြထားပါသည်။",
    },
    { label: "et al. / ibid. / p < 0.05", category: "Symbols", text: "(et al., 2026, p < 0.05)" },
  ],
  developer: [
    { label: "{ }", category: "Brackets", text: "{}" },
    { label: "=>", category: "Operators", text: " => " },
    { label: "!==", category: "Operators", text: " !== " },
    { label: "===", category: "Operators", text: " === " },
    { label: "&& ||", category: "Operators", text: " && " },
    { label: "-> ::", category: "Operators", text: " -> " },
    { label: "`${}`", category: "Template", text: "`${}`" },
    {
      label: "TS Async Function",
      category: "Snippets",
      text: "async function fetchData(url: string): Promise<unknown> {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error(`HTTP ${res.status}`);\n  return res.json();\n}",
    },
    {
      label: "Python Main Guard",
      category: "Snippets",
      text: "if __name__ == \"__main__\":\n    main()\n",
    },
    {
      label: "Git Commit Conventional",
      category: "Git",
      text: "git commit -m \"feat(scope): descriptive summary\"",
    },
    {
      label: "SQL Query Template",
      category: "SQL",
      text: "SELECT id, name, updated_at\nFROM records\nWHERE active = TRUE\nORDER BY updated_at DESC\nLIMIT 50;",
    },
  ],
  language_learner: [
    {
      label: "Pronunciation · Resilient",
      subLabel: "/rɪˈzɪl.i.ənt/ · ကြံ့ခိုင်သော",
      category: "Vocabulary",
      text: "resilient (/rɪˈzɪl.i.ənt/) — ကြံ့ခိုင်သော / ပြန်လည်နာလန်ထူနိုင်သော",
    },
    {
      label: "Pronunciation · Pragmatic",
      subLabel: "/præɡˈmæt.ɪk/ · လက်တွေ့ကျသော",
      category: "Vocabulary",
      text: "pragmatic (/præɡˈmæt.ɪk/) — လက်တွေ့ကျသော",
    },
    {
      label: "Phrase · Could you clarify?",
      subLabel: "ပိုမိုရှင်းလင်းပေးနိုင်မလား",
      category: "Speaking",
      text: "Could you kindly clarify that point for me?",
    },
    {
      label: "Phrase · I appreciate your perspective",
      subLabel: "သင့်အမြင်ကို လေးစားပါတယ်",
      category: "Speaking",
      text: "I appreciate your perspective; let me add another angle.",
    },
  ],
  social: [
    { label: "(｡◕‿◕｡)", category: "Kaomoji", text: "(｡◕‿◕｡)" },
    { label: "٩(◕‿◕｡)۶", category: "Kaomoji", text: "٩(◕‿◕｡)۶" },
    { label: "(づ｡◕‿‿◕｡)づ", category: "Kaomoji", text: "(づ｡◕‿‿◕｡)づ" },
    { label: "(๑•̀ㅂ•́)و✧", category: "Kaomoji", text: "(๑•̀ㅂ•́)و✧" },
    { label: "ʕ•ᴥ•ʔ", category: "Kaomoji", text: "ʕ•ᴥ•ʔ" },
    { label: "♡(ӦｖӦ｡)", category: "Kaomoji", text: "♡(ӦｖӦ｡)" },
    {
      label: "မင်္ဂလာနံနက်ခင်း ☀️",
      category: "Greetings",
      text: "မင်္ဂလာနံနက်ခင်းပါ ☀️ ဒီနေ့တစ်နေ့လုံး ပျော်ရွှင်ချမ်းမြေ့ပြီး အလုပ်အကိုင်အဆင်ပြေပါစေနော် 🍀✨",
    },
    {
      label: "မွေးနေ့ဆုတောင်း 🎂",
      category: "Wishes",
      text: "ပျော်ရွှင်ဖွယ် မွေးနေ့လေးဖြစ်ပါစေ 🎂🎉 ကျန်းမာချမ်းသာပြီး ဆန္ဒမှန်သမျှ ပြည့်ဝပါစေနော် 💖",
    },
    {
      label: "ကျေးဇူးအများကြီးတင်ပါတယ် 🙏",
      category: "Reactions",
      text: "ကျေးဇူးအများကြီးတင်ပါတယ်နော် 🙏✨",
    },
  ],
  monastic: [
    {
      label: "နမော တဿ (Opening)",
      subLabel: "Namo tassa bhagavato...",
      category: "Chanting",
      text: "နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ။",
    },
    {
      label: "ဗုဒ္ဓံ ဓမ္မံ သံဃံ",
      subLabel: "တိသရဏဂုံ",
      category: "Chanting",
      text: "ဗုဒ္ဓံ သရဏံ ဂစ္ဆာမိ၊ ဓမ္မံ သရဏံ ဂစ္ဆာမိ၊ သံဃံ သရဏံ ဂစ္ဆာမိ။",
    },
    {
      label: "မေတ္တာပို့ (Universal Mettā)",
      subLabel: "သဗ္ဗေ သတ္တာ...",
      category: "Chanting",
      text: "သဗ္ဗေ သတ္တာ အဝေရာ ဟောန္တု၊ အဗျာပဇ္ဇာ ဟောန္တု၊ အနီဃာ ဟောန္တု၊ သုခီ အတ္တာနံ ပရိဟရန္တု။",
    },
    { label: "ပဋိစ္စသမုပ္ပါဒ်", category: "Terms", text: "ပဋိစ္စသမုပ္ပါဒ်" },
    { label: "သတိပဋ္ဌာန်", category: "Terms", text: "သတိပဋ္ဌာန်" },
    { label: "အနိစ္စ · ဒုက္ခ · အနတ္တ", category: "Terms", text: "အနိစ္စ၊ ဒုက္ခ၊ အနတ္တ" },
    { label: "IAST ā ī ū ṅ ñ ṭ ḍ ṇ ḷ ṃ", category: "IAST", text: "ā ī ū ṅ ñ ṭ ḍ ṇ ḷ ṃ" },
    {
      label: "သာဓု အနုမောဒနာ",
      subLabel: "Monastic greeting",
      category: "Formal",
      text: "သာဓု… သာဓု… သာဓု… ကျန်းမာချမ်းသာတော်မူပါစေဘုရား။",
    },
  ],
  office: [
    {
      label: "MY Formal Email Opener",
      subLabel: "လေးစားအပ်ပါသော…",
      category: "Email",
      text: "လေးစားအပ်ပါသော [အမည်/ဌာန] ခင်ဗျာ/ရှင့်၊\n\nအထက်ပါကိစ္စနှင့် စပ်လျဉ်း၍ အောက်ပါအတိုင်း လေးစားစွာ အကြောင်းကြား တင်ပြအပ်ပါသည် —\n",
    },
    {
      label: "MY Formal Closing",
      subLabel: "လေးစားစွာဖြင့်…",
      category: "Email",
      text: "\n\nလေးစားစွာဖြင့်၊\n[အမည်]\n[ရာထူး / ဌာန]",
    },
    {
      label: "အစီရင်ခံစာ ခေါင်းစီး (Report)",
      subLabel: "Structured report template",
      category: "Report",
      text: "လစဉ်လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာ\n၁။ ရည်ရွယ်ချက် — \n၂။ ပြီးစီးမှု အခြေအနေ — \n၃။ ဆက်လက်ဆောင်ရွက်မည့် အစီအစဉ် — ",
    },
    {
      label: "EN Business Email Follow-Up",
      subLabel: "Polite follow-up",
      category: "Email",
      text: "Dear [Name],\n\nI hope this message finds you well. I am writing to follow up regarding [Topic] and have attached the updated summary for your review.\n\nBest regards,\n[Your Name]",
    },
    {
      label: "Meeting Action Summary",
      subLabel: "Minutes header",
      category: "Meetings",
      text: "📅 Meeting Date:\n👥 Attendees:\n✅ Key Decisions:\n📌 Next Action Items:\n",
    },
  ],
};

export const LANGUAGE_LEARNER_FLASHCARDS: FlashcardEntry[] = [
  {
    front: "Perseverance",
    ipa: "/ˌpɜːr.səˈvɪr.əns/",
    backMy: "ဇွဲလုံ့လ ကြီးမားစွာ မဆုတ်မနစ် ကြိုးစားမှု",
    exampleEn: "Through steady perseverance, she mastered bilingual writing.",
    exampleMy: "မဆုတ်မနစ်သော ဇွဲလုံ့လကြောင့် သူမသည် ဘာသာနှစ်မျိုးဖြင့် စာရေးသားနိုင်ခဲ့သည်။",
    level: "B2",
  },
  {
    front: "Articulate",
    ipa: "/ɑːrˈtɪk.jə.lət/",
    backMy: "အတွေးအခေါ်ကို ရှင်းလင်းပြတ်သားစွာ ဖော်ပြပြောဆိုနိုင်သော",
    exampleEn: "He offered an articulate explanation of the fiscal plan.",
    exampleMy: "သူသည် ဘဏ္ဍာရေးအစီအစဉ်ကို ရှင်းလင်းပြတ်သားစွာ ရှင်းပြနိုင်ခဲ့သည်။",
    level: "C1",
  },
  {
    front: "Consensus",
    ipa: "/kənˈsen.səs/",
    backMy: "အများသဘောတူညီချက် / ဘုံသဘောထား",
    exampleEn: "The committee reached a consensus before publishing the report.",
    exampleMy: "အစီရင်ခံစာ မထုတ်ပြန်မီ ကော်မတီသည် ဘုံသဘောတူညီချက် ရရှိခဲ့သည်။",
    level: "B2",
  },
  {
    front: "Mitigate",
    ipa: "/ˈmɪt.ɪ.ɡeɪt/",
    backMy: "ပြင်းထန်မှု သို့မဟုတ် ဆိုးကျိုးကို လျော့ပါးသက်သာစေသည်",
    exampleEn: "Clear safety checks mitigate privacy risks cleanly.",
    exampleMy: "ရှင်းလင်းသော လုံခြုံရေးစစ်ဆေးမှုများက ကိုယ်ရေးအချက်အလက် အန္တရာယ်များကို လျော့ပါးစေသည်။",
    level: "C1",
  },
  {
    front: "Eloquence",
    ipa: "/ˈel.ə.kwəns/",
    backMy: "နှုတ်မှုရေးရာ စကားအပြောအဆို ကျွမ်းကျင်ပိုင်နိုင်မှု",
    exampleEn: "Burmese classical poetry is admired for its quiet eloquence.",
    exampleMy: "မြန်မာဂန္ထဝင် ကဗျာများသည် သိမ်မွေ့သော စကားလုံးအလှကြောင့် ချီးကျူးခံရသည်။",
    level: "C1",
  },
  {
    front: "Collaborate",
    ipa: "/kəˈlæb.ə.reɪt/",
    backMy: "ပူးပေါင်းဆောင်ရွက်သည်",
    exampleEn: "Designers and engineers collaborate closely on accessibility.",
    exampleMy: "ဒီဇိုင်နာများနှင့် အင်ဂျင်နီယာများသည် အသုံးပြုရလွယ်ကူစေရန် နီးကပ်စွာ ပူးပေါင်းဆောင်ရွက်ကြသည်။",
    level: "B1",
  },
];

/* ============================================================================
 * Fancy Unicode Fonts Engine (Shared Web + Android Feature Set)
 * ============================================================================ */

export type FancyFontId =
  | "normal"
  | "script"
  | "bold_script"
  | "bold_serif"
  | "italic_serif"
  | "bold_sans"
  | "fraktur"
  | "bubble"
  | "fullwidth"
  | "small_caps"
  | "monospace";

export interface FancyFontOption {
  id: FancyFontId;
  preview: string;
  label: string;
  descMy: string;
}

export const FANCY_FONT_OPTIONS: FancyFontOption[] = [
  { id: "normal", preview: "Abc", label: "Normal", descMy: "ပုံမှန်စာလုံး" },
  { id: "script", preview: "𝒜𝒷𝒸", label: "Cute Script", descMy: "လက်ရေးလှ Script" },
  { id: "bold_script", preview: "𝓐𝓫𝓬", label: "Bold Script", descMy: "စာလုံးထူ Script" },
  { id: "bold_serif", preview: "𝐀𝐛𝐜", label: "Bold Serif", descMy: "စာလုံးထူ Serif" },
  { id: "italic_serif", preview: "𝐴𝑏𝑐", label: "Italic Serif", descMy: "စောင်း Serif" },
  { id: "bold_sans", preview: "𝗔𝗯𝗰", label: "Clean Bold", descMy: "Sans ထူ" },
  { id: "fraktur", preview: "𝔄𝔟𝔠", label: "Gothic", descMy: "ဂေါသစ်ဒီဇိုင်း" },
  { id: "bubble", preview: "ⓐⓑⓒ", label: "Bubble", descMy: "စက်ဝိုင်းပူဖောင်း" },
  { id: "fullwidth", preview: "Ａｂｃ", label: "Aesthetic", descMy: "စာလုံးကျယ်" },
  { id: "small_caps", preview: "ᴀʙᴄ", label: "Small Caps", descMy: "ခေါင်းစီးစာလုံးငယ်" },
  { id: "monospace", preview: "𝙰𝚋𝚌", label: "Typewriter", descMy: "လက်နှိပ်စက်" },
];

const SMALL_CAPS: Record<string, string> = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ",
  k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ",
  u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
};

const SCRIPT_UP = ["𝒜","ℬ","𝒞","𝒟","ℰ","ℱ","𝒢","ℋ","ℐ","𝒥","𝒦","ℒ","ℳ","𝒩","𝒪","𝒫","𝒬","ℛ","𝒮","𝒯","𝒰","𝒱","𝒲","𝒳","𝒴","𝒵"];
const SCRIPT_LO = ["𝒶","𝒷","𝒸","𝒹","ℯ","𝒻","ℊ","𝒽","𝒾","𝒿","𝓀","𝓁","𝓂","𝓃","ℴ","𝓅","𝓆","𝓇","𝓈","𝓉","𝓊","𝓋","𝓌","𝓍","𝓎","𝓏"];
const FRAK_UP = ["𝔄","𝔅","ℭ","𝔇","𝔈","𝔉","𝔊","ℌ","ℑ","𝔍","𝔎","𝔏","𝔐","𝔑","𝔒","𝔓","𝔔","ℜ","𝔖","𝔗","𝔘","𝔙","𝔚","𝔛","𝔜","ℨ"];

function mapRange(code: number, baseUpper: number, baseLower: number, baseDigit?: number): string | null {
  if (code >= 65 && code <= 90) return String.fromCodePoint(baseUpper + (code - 65));
  if (code >= 97 && code <= 122) return String.fromCodePoint(baseLower + (code - 97));
  if (baseDigit !== undefined && code >= 48 && code <= 57) return String.fromCodePoint(baseDigit + (code - 48));
  return null;
}

export function normalizeFancyToPlain(text: string): string {
  if (!text) return text;
  const revSmall: Record<string, string> = {};
  for (const [k, v] of Object.entries(SMALL_CAPS)) {
    revSmall[v] = k;
  }
  const ranges: Array<[number, number, number]> = [
    [0x1d400, 26, 65], [0x1d41a, 26, 97], [0x1d7ce, 10, 48], // bold_serif
    [0x1d434, 26, 65], [0x1d44e, 26, 97],                  // italic_serif
    [0x1d4d0, 26, 65], [0x1d4ea, 26, 97],                  // bold_script
    [0x1d5d4, 26, 65], [0x1d5ee, 26, 97], [0x1d7ec, 10, 48], // bold_sans
    [0x1d51e, 26, 97],                                     // fraktur lower
    [0x1d670, 26, 65], [0x1d68a, 26, 97], [0x1d7f6, 10, 48], // monospace
    [0x24b6, 26, 65],  [0x24d0, 26, 97],  [0x2460, 9, 49],   // bubble
    [0xff01, 94, 33],                                      // fullwidth
  ];
  let out = "";
  for (const ch of text) {
    if (ch === "ℎ") { out += "h"; continue; }
    if (ch === "⓪") { out += "0"; continue; }
    if (ch === "\u3000") { out += " "; continue; }
    const suIdx = SCRIPT_UP.indexOf(ch);
    if (suIdx >= 0) { out += String.fromCharCode(65 + suIdx); continue; }
    const slIdx = SCRIPT_LO.indexOf(ch);
    if (slIdx >= 0) { out += String.fromCharCode(97 + slIdx); continue; }
    const fuIdx = FRAK_UP.indexOf(ch);
    if (fuIdx >= 0) { out += String.fromCharCode(65 + fuIdx); continue; }
    if (revSmall[ch]) { out += revSmall[ch]; continue; }

    const cp = ch.codePointAt(0) ?? 0;
    let mapped = "";
    for (const [start, len, asciiBase] of ranges) {
      if (cp >= start && cp < start + len) {
        mapped = String.fromCharCode(asciiBase + (cp - start));
        break;
      }
    }
    out += mapped || ch;
  }
  return out;
}

export function stylizeFancyText(text: string, style: FancyFontId): string {
  if (!text) return text;
  const plain = normalizeFancyToPlain(text);
  if (style === "normal") return plain;
  let out = "";
  for (const ch of plain) {
    const c = ch.codePointAt(0) ?? 0;
    if (style === "script") {
      if (c >= 65 && c <= 90) { out += SCRIPT_UP[c - 65]; continue; }
      if (c >= 97 && c <= 122) { out += SCRIPT_LO[c - 97]; continue; }
    } else if (style === "bold_script") {
      const m = mapRange(c, 0x1d4d0, 0x1d4ea);
      if (m) { out += m; continue; }
    } else if (style === "bold_serif") {
      const m = mapRange(c, 0x1d400, 0x1d41a, 0x1d7ce);
      if (m) { out += m; continue; }
    } else if (style === "italic_serif") {
      if (ch === "h") { out += "ℎ"; continue; }
      const m = mapRange(c, 0x1d434, 0x1d44e);
      if (m) { out += m; continue; }
    } else if (style === "bold_sans") {
      const m = mapRange(c, 0x1d5d4, 0x1d5ee, 0x1d7ec);
      if (m) { out += m; continue; }
    } else if (style === "fraktur") {
      if (c >= 65 && c <= 90) { out += FRAK_UP[c - 65]; continue; }
      if (c >= 97 && c <= 122) { out += String.fromCodePoint(0x1d51e + (c - 97)); continue; }
    } else if (style === "bubble") {
      if (c >= 65 && c <= 90) { out += String.fromCodePoint(0x24b6 + (c - 65)); continue; }
      if (c >= 97 && c <= 122) { out += String.fromCodePoint(0x24d0 + (c - 97)); continue; }
      if (c >= 49 && c <= 57) { out += String.fromCodePoint(0x2460 + (c - 49)); continue; }
      if (ch === "0") { out += "⓪"; continue; }
    } else if (style === "fullwidth") {
      if (c >= 33 && c <= 126) { out += String.fromCodePoint(0xff01 + (c - 33)); continue; }
      if (ch === " ") { out += "\u3000"; continue; }
    } else if (style === "small_caps") {
      if (SMALL_CAPS[ch]) { out += SMALL_CAPS[ch]; continue; }
    } else if (style === "monospace") {
      const m = mapRange(c, 0x1d670, 0x1d68a, 0x1d7f6);
      if (m) { out += m; continue; }
    }
    out += ch;
  }
  return out;
}

export function quickFixZawgyiToUnicode(input: string): string {
  if (!input) return "";
  try {
    return zg2uni(input).normalize("NFC");
  } catch {
    return input;
  }
}

/* ============================================================================
 * Privacy & Security Filters (OTP, Passwords, API Tokens, Sensitive Clipboard)
 * ============================================================================ */

export type ClipboardTtlOption = "15m" | "1h" | "24h" | "never";

export function getClipboardTtlMs(ttl: ClipboardTtlOption): number {
  switch (ttl) {
    case "15m":
      return 15 * 60 * 1000;
    case "1h":
      return 60 * 60 * 1000;
    case "24h":
      return 24 * 60 * 60 * 1000;
    case "never":
      return 0;
  }
}

/**
 * Returns a human reason string if clipboard text looks like an OTP, password,
 * credit card, or API secret token so the keyboard refuses to record it in history.
 */
export function detectSensitiveClipboardSecret(text: string): string | null {
  const clean = (text || "").trim();
  if (!clean) return null;

  // Explicit G-123456 Google verification code
  if (/^G-\d{4,8}$/i.test(clean)) {
    return "OTP / Verification Code";
  }
  // Short message explicitly containing an OTP / verification pin
  if (
    clean.length <= 220 &&
    /(?:otp|verification|one[- ]time|passcode|pin|auth code|cvv|စကားဝှက်|လျှို့ဝှက်နံပါတ်)/i.test(clean) &&
    /\b\d{4,8}\b/.test(clean)
  ) {
    return "OTP / Security Code";
  }
  // Known token formats (GitHub PAT, OpenAI/Stripe keys, Bearer, JWT, AWS, private key)
  if (
    /^(?:ghp_|github_pat_|sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z-_]{25,}|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{16,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/i.test(clean) ||
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(clean)
  ) {
    return "Secret API Token / Key";
  }
  // Labeled password string
  if (/(?:password|passwd|pwd)\s*[:=]\s*\S+/i.test(clean)) {
    return "Password String";
  }
  // Payment card pattern (13-19 digits with optional spaces/dashes)
  const digitsOnly = clean.replace(/[\s-]/g, "");
  if (/^\d{13,19}$/.test(digitsOnly)) {
    return "Payment Card Number";
  }
  return null;
}
