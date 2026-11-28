import type { CoverStyle, DocFileFormat } from "../types/studio";

export type TemplateCategory =
  | "Personal"
  | "Academic"
  | "Business"
  | "Publishing"
  | "Technical";

export interface TemplateDef {
  id: string;
  name: string;
  nameMy?: string;
  subtitle: string;
  subtitleMy?: string;
  category: TemplateCategory;
  badge: string;
  accent: string;
  markdown: string;
  enableCover?: boolean;
  coverStyle?: CoverStyle;
  coverSubtitle?: string;
  coverAffiliation?: string;
  coverEdition?: string;
  paperSize?: string;
  orientation?: "portrait" | "landscape";
  columns?: 1 | 2 | 3;
  fileFormat?: DocFileFormat;
}

export const START_TEMPLATES: TemplateDef[] = [
  {
    id: "blank",
    name: "Blank Document",
    nameMy: "စာရွက်အလွတ် (Blank)",
    subtitle: "Clean A4 print-layout page ready for writing",
    subtitleMy: "စတင်ရေးသားရန် သန့်ရှင်းသော A4 စာမျက်နှာ",
    category: "Personal",
    badge: "DOCX · A4",
    accent: "#2563eb",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown: "# Untitled Document\n\n",
  },
  {
    id: "academic-essay",
    name: "Academic Essay",
    nameMy: "တက္ကသိုလ် သုတေသနစာစီစာကုံး",
    subtitle: "Structured thesis statement, evidence sections, pull quote & bibliography",
    subtitleMy: "Thesis စာပိုဒ်၊ ခွဲခြမ်းစိတ်ဖြာမှုနှင့် ကျမ်းကိုးစနစ် အပြည့်အစုံ",
    category: "Academic",
    badge: "A4 · Essay",
    accent: "#1d4ed8",
    enableCover: true,
    coverStyle: "academic",
    coverSubtitle: "Critical Humanities & Social Science Term Paper",
    coverAffiliation: "Department of History & Political Studies",
    coverEdition: "Academic Submission · 2026",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Academic Essay Title: Institutional Evolution & Identity\n\n**Author / Candidate:** Scholar Name · **Course / Seminar:** HIST-402 · **Date:** November 28, 2026\n\n## 1. Introduction & Central Thesis\n\nBegin with concise historiographical context and state an arguable, falsifiable thesis statement at the close of your opening paragraph.\n\n> “Analytical clarity depends on distinguishing legal categories from lived communal identity.”\n\n## 2. Conceptual Framework & Key Evidence\n\nDevelop your core claim across three thematic paragraphs supported by archival evidence, statutory citations, and scholarly synthesis.\n\n### 2.1 Primary Sources & Periodization\n\nContrast earlier administrative classifications with twentieth-century legal transformations.\n\n## 3. Counter-Arguments & Nuance\n\nEngage directly with alternative interpretations and explain why your thesis offers stronger explanatory reach.\n\n## 4. Conclusion\n\nRestate the broader scholarly implications without merely repeating the introduction word for word.\n\n## References\n\n- Author, A. (2024). *Foundational Comparative Studies*. University Press.",
  },
  {
    id: "research-paper",
    name: "IMRaD Research Paper",
    nameMy: "IMRaD သိပ္ပံ/လူမှု သုတေသနစာတမ်း",
    subtitle: "Full Abstract, Literature Review, Methodology, KPI Data Table & Citations",
    subtitleMy: "Abstract၊ Literature Review၊ Methodology နှင့် Data Table များ",
    category: "Academic",
    badge: "A4 · IMRaD + Cover",
    accent: "#4338ca",
    enableCover: true,
    coverStyle: "geometric-modern",
    coverSubtitle: "Peer-Reviewed Monograph Preprint",
    coverAffiliation: "Center for Interdisciplinary Research",
    coverEdition: "Preprint v1.2",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Empirical Study of Bilingual Digital Archiving\n\n**Lead Researcher** · *ORCID: 0000-0002-1234-5678*\n\n## Abstract\n\nSummarize the study purpose (2 sentences), methodology (2 sentences), principal findings (2 sentences), and practical implications.\n\n**Keywords:** Digital Humanities · Myanmar Unicode · Archival Preservation · NLP\n\n## 1. Introduction & Literature Review\n\nMap existing scholarship, highlight methodological gaps, and formulate explicit research questions (**RQ1**, **RQ2**).\n\n## 2. Materials & Methodology\n\n| Phase | Corpus / Instrument | Sample Size | Validation Method |\n| --- | --- | --- | --- |\n| Phase I | Unicode Normalization Audit | n = 1,240 docs | Double-blind inter-rater κ |\n| Phase II | Citation Graph Linkage | n = 380 papers | Precision / Recall F1 |\n\n## 3. Results & Statistical Discussion\n\nInterpret observed effect sizes cautiously in light of corpus constraints and historical sampling bias.\n\n## 4. Acknowledgments & Ethical Disclosure\n\nState funding sources, participant consent safeguards, and contributor pronoun preferences respectfully.\n\n## References\n\nUse **References → Auto-Link Inline Citations** or open the Citations panel to format APA / MLA / Chicago / IEEE.",
  },
  {
    id: "myanmar-history-paper",
    name: "Myanmar Socio-Political Research (Cited)",
    nameMy: "မြန်မာ့လူမှုနိုင်ငံရေးသမိုင်း သုတေသနစာတမ်း",
    subtitle: "Bilingual Myanmar-English prose with auto-linked inline citations & cover page",
    subtitleMy: "မြန်မာ-အင်္ဂလိပ် နှစ်ဘာသာ ကျမ်းကိုးအလိုအလျောက်ချိတ်ဆက်မှု ပါဝင်သည်",
    category: "Academic",
    badge: "A4 · Cited 🇲🇲",
    accent: "#b45309",
    enableCover: true,
    coverStyle: "myanmar-classic",
    coverSubtitle: "မြန်မာ့သမိုင်းနှင့် နိုင်ငံရေးသိပ္ပံ နှစ်ဘာသာ သုတေသနစာတမ်း",
    coverAffiliation: "Yangon Independent Research Collective",
    coverEdition: "Peer Review Draft",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# မြန်မာ့လူမှုနိုင်ငံရေးသမိုင်းနှင့် အမျိုးသားအမှတ်သညာ\n\n**သုတေသနစာတမ်း (Bilingual Research Paper)**\n\n## ၁။ နိဒါန်း (Introduction)\n\nမြန်မာနိုင်ငံ၏ လူမှုနိုင်ငံရေးသမိုင်းကို နားလည်ရန် ကြိုးပမ်းသည့် မည်သည့်သုတေသနမဆို \"လူမျိုး\" (Ethnicity) နှင့် \"အမျိုးသားအမှတ်သညာ\" (National Identity) ဟူသော မေးခွန်းများကို ရှောင်လွှဲ၍မရနိုင်ပေ။ ပထဝီဝင်အရ အရှေ့တောင်အာရှ၊ တောင်အာရှနှင့် အရှေ့အာရှတို့ ဆုံဆည်းရာ လမ်းဆုံတွင် တည်ရှိနေခြင်းကြောင့် မြန်မာနိုင်ငံသည် ရာစုနှစ်ပေါင်းများစွာအတွင်း လူမျိုးစုအမျိုးမျိုး ရွှေ့ပြောင်းအခြေချခြင်း၊ ကုန်သွယ်ဆက်ဆံခြင်းနှင့် ယဉ်ကျေးမှုဖလှယ်ခြင်းတို့၏ ဗဟိုချက်တစ်ခု ဖြစ်ခဲ့သည် (Lieberman, 2003; Thant Myint-U, 2001)။\n\n## ၂။ နိုင်ငံတည်ဆောက်ရေးနှင့် လူမျိုးစုနိုင်ငံရေး\n\nသို့သော် ခေတ်သစ်မြန်မာ့သမိုင်းတွင် ထိုမတူကွဲပြားမှုသည် နိုင်ငံတည်ဆောက်ရေး (State-building) နှင့် အာဏာခွဲဝေမှုဆိုင်ရာ ပဋိပက္ခများ၏ အဓိကဗဟိုချက်အဖြစ် နှစ်ပေါင်း ခုနစ်ဆယ်ကျော်ကြာ ဆက်လက်တည်ရှိနေခဲ့သည် (Smith, 1999; Callahan, 2003; Cheesman, 2017)။\n\n| ကာလ | ဥပဒေ / သန်းခေါင်စာရင်း | အဓိကသုတေသနတွေ့ရှိချက် |\n| --- | --- | --- |\n| ကိုလိုနီခေတ်နှင့် လွတ်လပ်ရေးဦးပိုင်း | အုပ်ချုပ်ရေးစာရင်းကောက်ယူမှု | နယ်နိမိတ်နှင့် ဘာသာစကားခွဲခြားမှု စတင်အခြေတည် |\n| ၁၉၈၂ နိုင်ငံသားဥပဒေ | Pyithu Hluttaw Law No. 4 (1982) | နိုင်ငံသားဖြစ်မှုနှင့် တိုင်းရင်းသားလူမျိုး သတ်မှတ်ချက် |\n| ၂၀၁၄ သန်းခေါင်စာရင်း | Department of Population (2015) | လူမျိုးစုစာရင်းအင်း နိုင်ငံရေးအကျိုးသက်ရောက်မှု |\n\n## ကျမ်းကိုးစာရင်း (References)\n\nBurma Citizenship Law, Pyithu Hluttaw Law No. 4 of 1982. (1982). Socialist Republic of the Union of Burma.\n\nCallahan, M. P. (2003). Making enemies: War and state building in Burma. Cornell University Press.\n\nCheesman, N. (2017). How in Myanmar \"national races\" came to surpass citizenship and exclude Rohingya. Journal of Contemporary Asia, 47(3), 461–483.\n\nDepartment of Population. (2015). The 2014 Myanmar Population and Housing Census: The Union Report. Ministry of Immigration and Population.\n\nLieberman, V. (2003). Strange parallels: Southeast Asia in global context, c. 800–1830. Cambridge University Press.\n\nSmith, M. (1999). Burma: Insurgency and the politics of ethnicity (2nd ed.). Zed Books.\n\nThant Myint-U. (2001). The making of modern Burma. Cambridge University Press.",
  },
  {
    id: "thesis",
    name: "Graduate Thesis / Dissertation",
    nameMy: "မဟာဘွဲ့ / ပါရဂူ ကျမ်း (Thesis + Cover)",
    subtitle: "Title cover, Approval Declaration, TOC chapters, methodology & tables",
    subtitleMy: "မျက်နှာဖုံး၊ အတည်ပြုလွှာ၊ အခန်းခွဲများနှင့် ကျမ်းစာဖွဲ့စည်းပုံ",
    category: "Academic",
    badge: "A4 · Dissertation",
    accent: "#6d28d9",
    enableCover: true,
    coverStyle: "velvet-plum",
    coverSubtitle: "A Dissertation Submitted in Partial Fulfillment of Degree Requirements",
    coverAffiliation: "Graduate School of Humanities & Computing",
    coverEdition: "Final Defense Copy · 2026",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Declaration & Abstract\n\nI declare that this thesis represents original scholarly work compiled in accordance with academic ethics.\n\n## Chapter 1: Statement of the Problem\n\n### 1.1 Historical Background\n\nFrame the empirical context and central questions guiding this research.\n\n### 1.2 Research Objectives\n\n- Analyze multi-lingual typography and archival preservation practices.\n- Establish reproducible evaluation criteria across mixed-script corpora.\n\n### 1.3 Scope & Ethical Limitations\n\nOutline methodological boundaries and anonymization rules.\n\n## Chapter 2: Literature Synthesis\n\nProvide critical synthesis across thematic debates rather than isolated summaries.",
  },
  {
    id: "book",
    name: "Trade Book Manuscript",
    nameMy: "စာအုပ်မူကြမ်း (A5 + Cover)",
    subtitle: "A5 trim layout with Gold Foil cover page, epigraph, chapter scenes & notes",
    subtitleMy: "A5 စာအုပ်အရွယ်အစား၊ မျက်နှာဖုံးနှင့် အခန်းဖွဲ့စည်းပုံ",
    category: "Publishing",
    badge: "A5 · Cover Book",
    accent: "#db2777",
    enableCover: true,
    coverStyle: "gold-foil",
    coverSubtitle: "A Bilingual Literary Novel & Collected Essays",
    coverAffiliation: "Inkwell Independent Press · Yangon",
    coverEdition: "First Print Edition",
    paperSize: "iso-a5",
    fileFormat: "docx",
    markdown:
      "# Prologue\n\n> *“Every city carries invisible letters beneath its monsoon rain.”*\n\n---\n\n# Chapter 1: Lanterns Along Pansodan\n\nစာအုပ်အသစ်တစ်အုပ်ကို ဤနေရာမှ စတင်ရေးသားနိုင်ပါသည်။ Chapter outline နှင့် ဇာတ်ကောင်မှတ်စုများကို ဘယ်ဘက် Navigation panel မှတစ်ဆင့် စနစ်တကျ စီမံခန့်ခွဲနိုင်ပါသည်။\n\nThe brass printing presses upstairs hummed steadily while wet bicycles leaned against teak shutters outside.\n\n## Scene Note · Continuity\n\n- **Setting:** Late October dusk, downtown Rangoon.\n- **POV Focus:** First-person reflective voice.",
  },
  {
    id: "pride-zine",
    name: "Pride Community Zine",
    nameMy: "Pride LGBTQIA+ မဂ္ဂဇင်းစာစောင်",
    subtitle: "Vibrant Rainbow Pride Spectrum cover, pronouns guide, poetry & oral stories",
    subtitleMy: "LGBTQIA+ လူ့အဖွဲ့အစည်း ဇာတ်လမ်းများနှင့် ကဗျာစုစည်းမှု",
    category: "Publishing",
    badge: "A5 · Pride 🏳️‍🌈",
    accent: "#e11d48",
    enableCover: true,
    coverStyle: "pride-spectrum",
    coverSubtitle: "Myanmar & Southeast Asian Queer Storytelling Anthology",
    coverAffiliation: "Htet & Community Writers Collective",
    coverEdition: "Issue 04 · Inclusive Press",
    paperSize: "iso-a5",
    fileFormat: "docx",
    markdown:
      "# Spectrum Voices · Pride Anthology\n\n*LGBTQIA+ Community Zine & Oral Histories · Yangon, Mandalay & Diaspora*\n\n> “Every identity, chosen name, and pronoun belongs in permanent ink.”\n\n## Editor’s Note (Htet · She/Her)\n\nWelcome to our bilingual anthology bringing together queer youth, artists, poets, and scholars writing freely in Burmese Unicode and English.\n\n## Featured Essay: Colors Along the Irrawaddy\n\nWrite lived memoirs, mutual-aid timelines, and artwork captions with compassionate dignity.\n\n## Contributor Roster\n\n| Contributor | Pronouns | Language | Piece |\n| --- | --- | --- | --- |\n| Htet | She / Her | Myanmar + EN | Foreword & Design |\n| Min Thu | They / Them | Burmese | Monsoon Monologues |",
  },
  {
    id: "business-report",
    name: "Executive Annual & KPI Report",
    nameMy: "လုပ်ငန်းစွမ်းဆောင်ရည် အစီရင်ခံစာ",
    subtitle: "Executive Cover + financial scorecard, quarterly variance & strategic roadmap",
    subtitleMy: "အမှုဆောင် မျက်နှာဖုံး၊ ဘဏ္ဍာရေးဇယားနှင့် မဟာဗျူဟာ အကြံပြုချက်များ",
    category: "Business",
    badge: "A4 · Executive Cover",
    accent: "#0f766e",
    enableCover: true,
    coverStyle: "midnight-ink",
    coverSubtitle: "FY 2026 Operational Performance & Strategic Outlook",
    coverAffiliation: "Strategy, Operations & Publishing Division",
    coverEdition: "Board Confidential",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Executive Annual Performance Report\n\n**Prepared by:** Executive Operations Team · **Reporting Period:** Q1–Q4 2026\n\n## 1. Executive Highlights\n\nSummarize topline revenue velocity, subscriber retention, operational efficiencies, and cross-team localization milestones.\n\n## 2. Core KPI Scorecard\n\n| Metric | Annual Target | Actual 2026 | Variance | Status |\n| --- | --- | --- | --- | --- |\n| Recurring Revenue | \$480,000 | \$536,000 | +11.6% | Exceeded |\n| Client Retention | 91% | 94.8% | +3.8% | Ahead |\n| Burmese Localization QA | 95% | 99.2% | +4.2% | Complete |\n\n## 3. Q1–Q2 Strategic Roadmap\n\n- Expand native `.docx`, `.odt`, and commercial print-ready PDF publishing pipelines.\n- Deepen accessibility and offline dictionary coverage for rural campuses.",
  },
  {
    id: "inclusive-charter",
    name: "Inclusive Pronoun & Workplace Equity Policy",
    nameMy: "လုပ်ငန်းခွင် တန်းတူညီမျှမှုနှင့် Pronoun လမ်းညွှန်",
    subtitle: "Trans Pastel Horizon cover + workplace policy clauses & affirming checklist",
    subtitleMy: "LGBTQIA+ လေးစားတန်ဖိုးထားမှုနှင့် လုပ်ငန်းခွင် မူဝါဒစာတမ်း",
    category: "Business",
    badge: "A4 · Inclusion 🏳️‍⚧️",
    accent: "#0ea5e9",
    enableCover: true,
    coverStyle: "trans-horizon",
    coverSubtitle: "Affirming Language, Names & Safety Charter",
    coverAffiliation: "People, Equity & Editorial Culture",
    coverEdition: "Policy Rev 3.0",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Workplace Inclusion, Pronouns & Affirming Charter\n\n**Effective Date:** November 2026 · **Applies to:** All Studio Contributors & Partners\n\n## 1. Core Commitment\n\nWe affirm the equal dignity, privacy, chosen names, and stated pronouns (`She/Her`, `He/Him`, `They/Them`, or culturally preferred honorifics) of all LGBTQIA+ team members.\n\n## 2. Practical Usage Matrix\n\n| Pronoun Set | Sample Reference | Editorial Standard |\n| --- | --- | --- |\n| She / Her | She authored Section 2 and led design review. | Honor consistently in bios & attribution |\n| He / Him | Ask him for final print sign-off. | Honor consistently in credits |\n| They / Them | They verified the bilingual bibliography. | Singular gender-neutral accepted everywhere |\n\n## 3. Privacy & Anti-Harassment Protections\n\n- Never disclose anyone’s gender identity, deadname, or orientation without explicit permission.\n- Support paid gender-affirming health leave and psychological safety across remote & hybrid teams.",
  },
  {
    id: "resume",
    name: "Modern Bilingual Resume / CV",
    nameMy: "ခေတ်မီ ကိုယ်ရေးရာဇဝင် (Resume / CV)",
    subtitle: "Clean Scandinavian profile hierarchy, publications, skills & pronouns",
    subtitleMy: "ပညာရေး၊ လုပ်ငန်းအတွေ့အကြုံနှင့် စွမ်းရည်များ စနစ်တကျဖော်ပြချက်",
    category: "Personal",
    badge: "A4 · CV",
    accent: "#0369a1",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Htet (She/Her) · Senior Publishing Engineer & Author\n\n*Yangon, Myanmar · htethtet2025ideahub@gmail.com · Portfolio & Publications*\n\n## Profile Summary\n\nHuman-centered software designer and bilingual writer building offline-first word processing tools, Myanmar NLP proofing pipelines, and accessible digital books.\n\n## Professional Experience\n\n**Lead Creator · Inkwell Studio** *(2025 – Present)*\n- Architected macOS desktop word processor supporting `.docx`, `.odt`, `.rtf`, OOXML pagination, and 5 SQLite FTS5 dictionaries.\n- Authored bilingual guides bridging English academic citations and Pyidaungsu Unicode typesetting.\n\n## Publications & Selected Projects\n\n- *Designing Humane Typography for Burmese Scripts* (2026)\n\n## Technical & Editorial Skills\n\nTypeScript · React · Rust / Tauri · OOXML · Typst · Editorial Direction · LGBTQIA+ Advocacy",
  },
  {
    id: "letter",
    name: "Formal Institutional Letter",
    nameMy: "တရားဝင် ရုံးသုံး/ပုဂ္ဂိုလ်ရေး စာ",
    subtitle: "Clean Swiss Minimal header, sender block, formal salutation & signature",
    subtitleMy: "တရားဝင်စာတမ်း ခေါင်းစီးနှင့် လက်မှတ်နေရာ",
    category: "Personal",
    badge: "A4 · Letter",
    accent: "#334155",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Official Correspondence\n\n**Sender Name & Title**  \n123 Studio Street, Bahan Township  \nYangon 11201, Myanmar  \nNovember 28, 2026\n\n**Recipient Name**  \nDirector of Academic Publications  \nEditorial Committee\n\n**Subject:** Collaboration Proposal on Bilingual Open-Access Publishing\n\nDear Director,\n\nI am writing to share our finished manuscript specifications and discuss co-publishing timelines for early next quarter.\n\nPlease find our enclosed review copies prepared with print-ready mirror margins and full citations.\n\nWarm regards,\n\n**Your Name** *(Pronouns)*",
  },
  {
    id: "newsletter",
    name: "Editorial 2-Column Newsletter",
    nameMy: "နှစ်ကော်လံ သတင်းလွှာ (Newsletter)",
    subtitle: "Crisp dual-column digest for literary clubs, labs & community dispatches",
    subtitleMy: "စာဖတ်ဝိုင်းနှင့် အဖွဲ့အစည်း သတင်းလွှာ",
    category: "Publishing",
    badge: "A4 · 2-Col",
    accent: "#be185d",
    columns: 2,
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Inkwell Dispatch · Monthly Newsletter\n\n*Volume 4, Issue 11 · November 2026*\n\n## Headline: Offline Dictionaries Expand Across 5 Languages\n\nWriters can now search over 240,000 entries offline across Myanmar-English, WordNet synonyms, Thai, Mandarin, and Japanese with one right-click.\n\n> “Access to knowledge should never depend on an expensive cloud subscription.”\n\n## Community Spotlight & Calendar\n\n- **Dec 3:** Bilingual Essay Formatting Workshop\n- **Dec 14:** Winter Pride Literary Reading",
  },
  {
    id: "magazine",
    name: "Feature Magazine Spread",
    nameMy: "မဂ္ဂဇင်း အထူးဆောင်းပါး",
    subtitle: "2-column feature layout with cover page, pull-quotes & art credit block",
    subtitleMy: "မဂ္ဂဇင်း မျက်နှာဖုံးနှင့် ကော်လံ ၂ ခု ဆောင်းပါးပုံစံ",
    category: "Publishing",
    badge: "A4 · 2-Col + Cover",
    accent: "#9333ea",
    enableCover: true,
    coverStyle: "crimson-novel",
    coverSubtitle: "Literature, Civic Memory & Visual Craft",
    coverAffiliation: "Southeast Asia Literary Quarterly",
    coverEdition: "Winter Issue #18",
    columns: 2,
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Voices Across Borders: Print Revival in 2026\n\n*By Editorial Staff · Photography & Archival Design*\n\n## The Return of Careful Typography\n\nAcross small literary collectives, independent creators are blending heirloom letterpress aesthetics with open-standard desktop publishing tools.\n\n> “Typefaces shape not only legibility, but cultural dignity.”\n\n## Notes on Burmese Ligature Clarity\n\nModern Pyidaungsu and Padauk shaping preserves intricate stacked consonants cleanly even inside dense two-column spreads.",
  },
  {
    id: "meeting-minutes",
    name: "Meeting Minutes & Action Tracker",
    nameMy: "အစည်းအဝေးမှတ်တမ်းနှင့် လုပ်ငန်းတာဝန်များ",
    subtitle: "Agenda decisions table, owners, deadlines & next-meeting schedule",
    subtitleMy: "အစည်းအဝေး အစီအစဉ်နှင့် တာဝန်ခွဲဝေမှု ဇယား",
    category: "Business",
    badge: "A4 · Minutes",
    accent: "#0284c7",
    paperSize: "iso-a4",
    fileFormat: "docx",
    markdown:
      "# Editorial & Engineering Meeting Minutes\n\n**Date:** November 28, 2026 · **Facilitator:** Htet · **Scribe:** Min\n\n## 1. Key Agenda & Decisions\n\n1. Approved native `.odt`, `.rtf`, `.txt`, `.dotx`, and `.ott` export pipelines.\n2. Finalized bilingual Burmese UI translations across Start Screen and Ribbon.\n\n## 2. Action Item Tracker\n\n| Owner | Action Item | Priority | Target Date | Status |\n| --- | --- | --- | --- | --- |\n| Htet | Verify macOS Finder Open With | High | Nov 29 | Done |\n| Editorial | Finalize Template Cover Proofs | Medium | Dec 2 | In Progress |",
  },
  {
    id: "legal-brief",
    name: "Legal Brief & Statutory Filing",
    nameMy: "ဥပဒေရေးရာ လျှောက်လဲချက် (US Legal)",
    subtitle: "US Legal (8.5 × 14 in) line-ready statutory brief with formal questions",
    subtitleMy: "US Legal စာရွက်အရွယ်အစား ဥပဒေဆိုင်ရာ စာတမ်း",
    category: "Technical",
    badge: "Legal · 8.5×14",
    accent: "#334155",
    paperSize: "us-legal",
    fileFormat: "docx",
    markdown:
      "# MEMORANDUM OF LAW & STATUTORY BRIEF\n\n**Jurisdiction:** Appellate Review Panel · **Docket:** No. 2026-CV-0412\n\n## I. Questions Presented\n\n1. Whether section-level administrative decrees satisfy constitutional due-process standards.\n\n## II. Table of Authorities & Argument\n\n- Cite primary statutes cleanly.\n- Support interpretive canons using pinned bookmarks and endnotes.",
  },
  {
    id: "arch-spec",
    name: "Engineering & Architecture Spec",
    nameMy: "ဗိသုကာနှင့် အင်ဂျင်နီယာ နည်းပညာစာတမ်း",
    subtitle: "ARCH C wide sheet technical spec with Blueprint cover & tolerances table",
    subtitleMy: "ARCH C ကျယ်ဝန်းသော နည်းပညာ Blueprint စာတမ်း",
    category: "Technical",
    badge: "ARCH C · Blueprint",
    accent: "#0284c7",
    enableCover: true,
    coverStyle: "tech-blueprint",
    coverSubtitle: "Structural & Acoustic Building System Specification",
    coverAffiliation: "Civic Architecture Practice",
    coverEdition: "Rev D · Construction Issue",
    paperSize: "arch-c",
    fileFormat: "docx",
    markdown:
      "# ARCHITECTURAL & STRUCTURAL SPECIFICATION\n\n**Sheet:** ARCH C (18 × 24 in) · **Code:** YGN-CIVIC-09\n\n## 1. Structural & Material Tolerances\n\n| System | Specification | Tolerance | Governing Code |\n| --- | --- | --- | --- |\n| Primary Steel Frame | ASTM A992 Wide Flange | ±2.0 mm | IBC 2024 |\n| Daylight Glazing | Low-E Laminated Acoustic | ±1.0 mm | ISO 12543 |",
  },
  {
    id: "envelope-dl",
    name: "Formal Envelope (DL)",
    nameMy: "စာအိတ်ပုံစံ (Envelope DL Landscape)",
    subtitle: "ISO Envelope DL (110 × 220 mm) landscape ready-to-print addressing",
    subtitleMy: "ISO DL စာအိတ် ဘေးတိုက်ပုံစံ",
    category: "Personal",
    badge: "DL · Envelope",
    accent: "#0f766e",
    paperSize: "env-dl",
    orientation: "landscape",
    fileFormat: "docx",
    markdown:
      "**Return Address:**  \nInkwell Studio Editorial Desk  \nYangon 11181, Myanmar\n\n---\n\n**Addressed To:**  \nArchival Review Committee  \nDepartment of Comparative Literature",
  },
  {
    id: "opendocument-odt",
    name: "OpenDocument Standards Report (.odt)",
    nameMy: "OpenDocument (.odt) စံစာတမ်း",
    subtitle: "Cross-platform ISO/IEC 26300 ODT report for LibreOffice & Open Source press",
    subtitleMy: "LibreOffice နှင့် Open Source တွဲဖက်သုံး ODT ဖိုင်ပုံစံ",
    category: "Technical",
    badge: "ODT · ISO 26300",
    accent: "#059669",
    paperSize: "iso-a4",
    fileFormat: "odt",
    markdown:
      "# OpenDocument Standards Publication Report\n\nCreated natively for open-access archival workflows using `.odt` compatibility.\n\n## Interoperability Matrix\n\n- Opens seamlessly in Inkwell Studio, LibreOffice Writer, Collabora, and Wordcraft.\n- Preserves structured headings, Unicode normalization (NFC), and citations.",
  },
];
