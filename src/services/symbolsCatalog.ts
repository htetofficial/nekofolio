export interface UnicodeSymbolCategory {
  id: string;
  label: string;
  symbols: { ch: string; name: string }[];
}

export interface OpenSymbolIconDef {
  id: string;
  name: string;
  category:
    | "Editorial"
    | "Navigation"
    | "Objects"
    | "Communication"
    | "Science & Data"
    | "Media & Nature";
  /** Clean 24×24 SVG inner path markup (SF Symbols / Tabler / Open-Symbols style) */
  body: string;
}

export interface IconifyCollectionMeta {
  prefix: string;
  name: string;
  sampleCount: string;
  license: string;
}

export const ICONIFY_COLLECTIONS: IconifyCollectionMeta[] = [
  { prefix: "tabler", name: "Tabler Icons (Open-Symbols)", sampleCount: "5,700+", license: "MIT" },
  { prefix: "lucide", name: "Lucide Clean", sampleCount: "1,500+", license: "ISC" },
  { prefix: "ph", name: "Phosphor Icons", sampleCount: "9,000+", license: "MIT" },
  { prefix: "heroicons", name: "Heroicons", sampleCount: "1,200+", license: "MIT" },
  { prefix: "solar", name: "Solar Linear / Bold", sampleCount: "7,400+", license: "CC BY 4.0" },
  { prefix: "mdi", name: "Material Design Icons", sampleCount: "7,400+", license: "Apache 2.0" },
  { prefix: "fluent", name: "Fluent UI System", sampleCount: "15,000+", license: "MIT" },
  { prefix: "ri", name: "Remix Icon", sampleCount: "2,800+", license: "Apache 2.0" },
  { prefix: "noto", name: "Noto Emoji", sampleCount: "3,600+", license: "Apache 2.0" },
];

const mkSyms = (pairs: [string, string][]) => pairs.map(([ch, name]) => ({ ch, name }));

export const UNICODE_SYMBOL_CATEGORIES: UnicodeSymbolCategory[] = [
  {
    id: "myanmar",
    label: "Myanmar & Pali",
    symbols: mkSyms([
      ["။", "Pote Ma (Full Stop)"], ["၊", "Pote Htee (Comma)"], ["၌", "Hnaik (Locative)"],
      ["၍", "Ywae (Completed)"], ["၎င်း", "Lagaung (Aforementioned)"], ["၏", "Ei (Genitive)"],
      ["၀", "Myanmar Zero"], ["၁", "Myanmar One"], ["၂", "Myanmar Two"], ["၃", "Myanmar Three"],
      ["၄", "Myanmar Four"], ["၅", "Myanmar Five"], ["၆", "Myanmar Six"], ["၇", "Myanmar Seven"],
      ["၈", "Myanmar Eight"], ["၉", "Myanmar Nine"], ["ဿ", "Great Sa"], ["ဉ", "Nya"],
      ["ဋ", "Tta"], ["ဌ", "Ttha"], ["ဍ", "Dda"], ["ဎ", "Ddha"], ["ဏ", "Nna"],
      ["ၐ", "Sha"], ["ၑ", "Ssa"], ["ၒ", "Vocalic R"], ["ၓ", "Vocalic RR"], ["ၔ", "Vocalic L"],
      ["«", "Left Guillemet"], ["»", "Right Guillemet"], ["“", "Left Double Quote"], ["”", "Right Double Quote"],
    ]),
  },
  {
    id: "publishing",
    label: "Publishing & Legal",
    symbols: mkSyms([
      ["©", "Copyright"], ["®", "Registered"], ["™", "Trademark"], ["℠", "Service Mark"],
      ["§", "Section Sign"], ["¶", "Pilcrow Paragraph"], ["†", "Dagger Footnote"], ["‡", "Double Dagger"],
      ["—", "Em Dash"], ["–", "En Dash"], ["…", "Ellipsis"], ["•", "Bullet"],
      ["◦", "White Bullet"], ["▪", "Small Black Square"], ["▫", "Small White Square"], ["‣", "Triangular Bullet"],
      ["※", "Reference Mark"], ["№", "Numero Sign"], ["℗", "Sound Recording"], ["‰", "Per Mille"],
      ["‱", "Basis Point"], ["′", "Prime / Feet"], ["″", "Double Prime / Inches"], ["‴", "Triple Prime"],
      ["⟨", "Left Angle Bracket"], ["⟩", "Right Angle Bracket"], ["〔", "Tortoise Left"], ["〕", "Tortoise Right"],
      ["⁂", "Asterism"], ["❧", "Floral Heart"], ["❦", "Fleuron"], ["❖", "Diamond Ornament"],
    ]),
  },
  {
    id: "math",
    label: "Math & Logic",
    symbols: mkSyms([
      ["±", "Plus-Minus"], ["×", "Multiply"], ["÷", "Divide"], ["≠", "Not Equal"],
      ["≈", "Approximately"], ["≡", "Identical"], ["≤", "Less or Equal"], ["≥", "Greater or Equal"],
      ["∞", "Infinity"], ["√", "Square Root"], ["∛", "Cube Root"], ["∑", "Summation"],
      ["∏", "Product"], ["∫", "Integral"], ["∬", "Double Integral"], ["∮", "Contour Integral"],
      ["∂", "Partial Derivative"], ["∇", "Nabla / Del"], ["∆", "Delta Increment"], ["∈", "Element Of"],
      ["∉", "Not Element Of"], ["⊂", "Subset"], ["⊆", "Subset or Equal"], ["∪", "Union"],
      ["∩", "Intersection"], ["∅", "Empty Set"], ["∀", "For All"], ["∃", "Exists"],
      ["¬", "Logical Not"], ["∧", "Logical And"], ["∨", "Logical Or"], ["⇒", "Implies"],
      ["⇔", "If and Only If"], ["∴", "Therefore"], ["∵", "Because"], ["°", "Degree"],
    ]),
  },
  {
    id: "greek",
    label: "Greek & Science",
    symbols: mkSyms([
      ["α", "Alpha"], ["β", "Beta"], ["γ", "Gamma"], ["δ", "Delta"], ["ε", "Epsilon"], ["ζ", "Zeta"],
      ["η", "Eta"], ["θ", "Theta"], ["ι", "Iota"], ["κ", "Kappa"], ["λ", "Lambda"], ["μ", "Mu / Micro"],
      ["ν", "Nu"], ["ξ", "Xi"], ["π", "Pi"], ["ρ", "Rho"], ["σ", "Sigma"], ["τ", "Tau"],
      ["υ", "Upsilon"], ["φ", "Phi"], ["χ", "Chi"], ["ψ", "Psi"], ["ω", "Omega"], ["Ω", "Capital Omega / Ohm"],
      ["Δ", "Capital Delta"], ["Σ", "Capital Sigma"], ["Φ", "Capital Phi"], ["Ψ", "Capital Psi"],
      ["Λ", "Capital Lambda"], ["Π", "Capital Pi"], ["℃", "Celsius"], ["℉", "Fahrenheit"],
      ["Å", "Angstrom"], ["ℏ", "Reduced Planck"], ["ℓ", "Script Small L"], ["ℝ", "Real Numbers"],
    ]),
  },
  {
    id: "arrows",
    label: "Arrows & Flow",
    symbols: mkSyms([
      ["→", "Right Arrow"], ["←", "Left Arrow"], ["↑", "Up Arrow"], ["↓", "Down Arrow"],
      ["↔", "Left-Right Arrow"], ["↕", "Up-Down Arrow"], ["↗", "North-East Arrow"], ["↘", "South-East Arrow"],
      ["↙", "South-West Arrow"], ["↖", "North-West Arrow"], ["⇒", "Double Right"], ["⇐", "Double Left"],
      ["⇑", "Double Up"], ["⇓", "Double Down"], ["⇔", "Double Both"], ["↦", "Maps To"],
      ["↪", "Hook Right"], ["↩", "Return Left"], ["↺", "Anticlockwise"], ["↻", "Clockwise"],
      ["⟶", "Long Right"], ["⟵", "Long Left"], ["⟷", "Long Both"], ["➔", "Heavy Right"],
      ["➜", "Rounded Heavy Right"], ["➤", "Black Right Pointer"], ["▸", "Small Right Triangle"], ["▾", "Small Down Triangle"],
    ]),
  },
  {
    id: "currency",
    label: "Currency & Finance",
    symbols: mkSyms([
      ["Ks", "Myanmar Kyat"], ["$", "US Dollar"], ["€", "Euro"], ["£", "British Pound"],
      ["¥", "Yen / Yuan"], ["₹", "Indian Rupee"], ["฿", "Thai Baht"], ["₩", "Korean Won"],
      ["₫", "Vietnamese Dong"], ["₱", "Philippine Peso"], ["₭", "Lao Kip"], ["៛", "Cambodian Riel"],
      ["CHF", "Swiss Franc"], ["₿", "Bitcoin"], ["¢", "Cent"], ["¤", "Currency Sign"],
      ["%", "Percent"], ["‰", "Per Mille"], ["📈", "Chart Up"], ["📉", "Chart Down"],
    ]),
  },
  {
    id: "ui",
    label: "Checkmarks & UI",
    symbols: mkSyms([
      ["✓", "Check Mark"], ["✔", "Heavy Check"], ["✕", "Multiply X"], ["✖", "Heavy X"],
      ["✗", "Ballot X"], ["☑", "Checked Box"], ["☐", "Empty Box"], ["☒", "Crossed Box"],
      ["⌘", "Command Key"], ["⌥", "Option Key"], ["⇧", "Shift Key"], ["⌃", "Control Key"],
      ["⏎", "Return Key"], ["⌫", "Backspace"], ["⇥", "Tab Key"], ["⎋", "Escape"],
      ["ⓘ", "Info Circle"], ["⚠", "Warning"], ["⚡", "Lightning"], ["★", "Solid Star"],
      ["☆", "Outline Star"], ["✦", "Four-Point Star"], ["✧", "Hollow Four-Point"], ["✪", "Circled Star"],
      ["●", "Black Circle"], ["○", "White Circle"], ["◉", "Fisheye"], ["◎", "Bullseye"],
    ]),
  },
  {
    id: "fractions",
    label: "Fractions & Scripts",
    symbols: mkSyms([
      ["½", "1/2"], ["⅓", "1/3"], ["⅔", "2/3"], ["¼", "1/4"], ["¾", "3/4"],
      ["⅕", "1/5"], ["⅖", "2/5"], ["⅗", "3/5"], ["⅘", "4/5"], ["⅙", "1/6"],
      ["⅚", "5/6"], ["⅛", "1/8"], ["⅜", "3/8"], ["⅝", "5/8"], ["⅞", "7/8"],
      ["⁰", "Sup 0"], ["¹", "Sup 1"], ["²", "Sup 2"], ["³", "Sup 3"], ["⁴", "Sup 4"],
      ["⁵", "Sup 5"], ["⁶", "Sup 6"], ["⁷", "Sup 7"], ["⁸", "Sup 8"], ["⁹", "Sup 9"],
      ["₀", "Sub 0"], ["₁", "Sub 1"], ["₂", "Sub 2"], ["₃", "Sub 3"], ["₄", "Sub 4"],
      ["Ⅰ", "Roman I"], ["Ⅱ", "Roman II"], ["Ⅲ", "Roman III"], ["Ⅳ", "Roman IV"], ["Ⅴ", "Roman V"], ["Ⅹ", "Roman X"],
    ]),
  },
  {
    id: "ornaments",
    label: "Stars, Music & Nature",
    symbols: mkSyms([
      ["★", "Five-Point Star"], ["☆", "White Star"], ["✩", "Stress Star"], ["✶", "Six-Point Star"],
      ["✷", "Eight-Point Star"], ["✺", "Sixteen-Point Star"], ["❀", "White Florette"], ["✿", "Black Florette"],
      ["❁", "Eight-Petal Florette"], ["✾", "Six-Petal Florette"], ["☀", "Sun"], ["☁", "Cloud"],
      ["☂", "Umbrella"], ["❄", "Snowflake"], ["☾", "Crescent Moon"], ["♪", "Eighth Note"],
      ["♫", "Beamed Notes"], ["♬", "Sixteenth Notes"], ["♭", "Flat"], ["♮", "Natural"], ["♯", "Sharp"],
      ["♠", "Spade"], ["♥", "Heart"], ["♦", "Diamond"], ["♣", "Club"], ["☮", "Peace"], ["⚖", "Scales of Justice"],
    ]),
  },
  {
    id: "inclusive",
    label: "Pride & Inclusive",
    symbols: mkSyms([
      ["🏳️‍🌈", "Pride Rainbow Flag"], ["🏳️‍⚧️", "Transgender Pride Flag"], ["⚧", "Transgender Symbol"],
      ["♀", "Female / Venus"], ["♂", "Male / Mars"], ["⚢", "Doubled Female"], ["⚣", "Doubled Male"],
      ["⚤", "Interlocked"], ["⚥", "Androgynous"], ["⚦", "Male with Stroke"], ["⚧️", "Transgender Sign"],
      ["❤️", "Red Heart"], ["🧡", "Orange Heart"], ["💛", "Yellow Heart"], ["💚", "Green Heart"],
      ["💙", "Blue Heart"], ["💜", "Purple Heart"], ["🩷", "Pink Heart"], ["🩵", "Light Blue Heart"],
      ["🤍", "White Heart"], ["✨", "Sparkles"], ["🌸", "Cherry Blossom"], ["🕊️", "Dove of Peace"],
    ]),
  },
];

/**
 * Built-in OrchardKit Open-Symbols / Tabler SF-Style Multi-Weight Vector Icons.
 * Supports dynamic stroke-width (Ultralight 1.0 → Bold 2.6), color, and size.
 */
export const OPEN_SYMBOLS_VECTOR_PACK: OpenSymbolIconDef[] = [
  // Editorial
  { id: "os-book-open", name: "Book Open", category: "Editorial", body: `<path d="M2 6a2 2 0 0 1 2-2h5a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4a2 2 0 0 1-2-2V6Z"/><path d="M22 6a2 2 0 0 0-2-2h-5a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h6a2 2 0 0 0 2-2V6Z"/>` },
  { id: "os-feather", name: "Feather Quill", category: "Editorial", body: `<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>` },
  { id: "os-bookmark", name: "Bookmark Ribbon", category: "Editorial", body: `<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>` },
  { id: "os-quote", name: "Editorial Quote", category: "Editorial", body: `<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>` },
  { id: "os-file-text", name: "Document Page", category: "Editorial", body: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>` },
  { id: "os-pen-tool", name: "Fountain Nib", category: "Editorial", body: `<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/>` },
  { id: "os-layers", name: "Layers Stack", category: "Editorial", body: `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>` },
  { id: "os-highlighter", name: "Highlight Pen", category: "Editorial", body: `<path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>` },

  // Navigation & UI
  { id: "os-check-circle", name: "Check Circle", category: "Navigation", body: `<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>` },
  { id: "os-alert-tri", name: "Warning Triangle", category: "Navigation", body: `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>` },
  { id: "os-info-circle", name: "Info Circle", category: "Navigation", body: `<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>` },
  { id: "os-compass", name: "Compass Guide", category: "Navigation", body: `<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>` },
  { id: "os-arrow-right-circle", name: "Next Circle", category: "Navigation", body: `<circle cx="12" cy="12" r="10"/><polyline points="12 16 16 12 12 8"/><line x1="8" y1="12" x2="16" y2="12"/>` },
  { id: "os-target", name: "Focus Target", category: "Navigation", body: `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>` },
  { id: "os-shield-check", name: "Verified Shield", category: "Navigation", body: `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>` },
  { id: "os-search", name: "Search Lens", category: "Navigation", body: `<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>` },

  // Objects & Publishing
  { id: "os-star", name: "Star Symbol", category: "Objects", body: `<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>` },
  { id: "os-award", name: "Award Medal", category: "Objects", body: `<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>` },
  { id: "os-flag", name: "Flag Marker", category: "Objects", body: `<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>` },
  { id: "os-calendar", name: "Calendar Date", category: "Objects", body: `<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>` },
  { id: "os-clock", name: "Clock Time", category: "Objects", body: `<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>` },
  { id: "os-lightbulb", name: "Idea Bulb", category: "Objects", body: `<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>` },
  { id: "os-lock", name: "Security Lock", category: "Objects", body: `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>` },
  { id: "os-key", name: "Access Key", category: "Objects", body: `<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/>` },

  // Communication
  { id: "os-mail", name: "Mail Envelope", category: "Communication", body: `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>` },
  { id: "os-message", name: "Comment Bubble", category: "Communication", body: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>` },
  { id: "os-globe", name: "Global Web", category: "Communication", body: `<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>` },
  { id: "os-users", name: "Community Team", category: "Communication", body: `<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>` },
  { id: "os-map-pin", name: "Location Pin", category: "Communication", body: `<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>` },
  { id: "os-heart", name: "Heart Care", category: "Communication", body: `<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>` },

  // Science & Data
  { id: "os-bar-chart", name: "Bar Analytics", category: "Science & Data", body: `<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>` },
  { id: "os-pie-chart", name: "Pie Chart", category: "Science & Data", body: `<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>` },
  { id: "os-trending-up", name: "Growth Trend", category: "Science & Data", body: `<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>` },
  { id: "os-database", name: "Database Cylinder", category: "Science & Data", body: `<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>` },
  { id: "os-cpu", name: "Processor Chip", category: "Science & Data", body: `<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/>` },
  { id: "os-code", name: "Code Brackets", category: "Science & Data", body: `<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>` },
  { id: "os-scales", name: "Balance Justice", category: "Science & Data", body: `<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-3 7h6l-3-7z"/><path d="M19 7l-3 7h6l-3-7z"/><path d="M8 21h8"/>` },
  { id: "os-atom", name: "Science Orbit", category: "Science & Data", body: `<circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-45 12 12)"/>` },

  // Media & Nature
  { id: "os-sun", name: "Bright Sun", category: "Media & Nature", body: `<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>` },
  { id: "os-moon", name: "Crescent Moon", category: "Media & Nature", body: `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>` },
  { id: "os-sparkles", name: "Sparkle Stars", category: "Media & Nature", body: `<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/>` },
  { id: "os-leaf", name: "Botanical Leaf", category: "Media & Nature", body: `<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>` },
  { id: "os-music", name: "Music Note", category: "Media & Nature", body: `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>` },
  { id: "os-camera", name: "Camera Photo", category: "Media & Nature", body: `<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>` },
  { id: "os-zap", name: "Lightning Bolt", category: "Media & Nature", body: `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>` },
  { id: "os-flame", name: "Flame Torch", category: "Media & Nature", body: `<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>` },
];

export function buildOpenSymbolSvgString(
  icon: OpenSymbolIconDef,
  opts: { sizePx?: number; color?: string; strokeWidth?: number } = {}
): string {
  const size = opts.sizePx ?? 32;
  const color = opts.color ?? "#1e293b";
  const sw = opts.strokeWidth ?? 1.8;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${icon.body}</svg>`;
}

export function svgStringToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
