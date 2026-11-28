export type TableStylePresetId =
  | "classic"
  | "striped"
  | "minimal"
  | "modern-blue"
  | "academic"
  | "dark-header"
  | "emerald-press"
  | "lavender-mist"
  | "amber-ledger"
  | "crimson-editorial"
  | "teal-modern"
  | "monochrome-bold"
  | "soft-pastel"
  | "royal-indigo"
  | "forest-sage"
  | "bronze-heritage"
  | "ocean-gradient"
  | "berry-velvet"
  | "financial-double"
  | "pride-spectrum"
  | "trans-pastel"
  | "obsidian-dark"
  | "nordic-cards"
  | "sakura-journal";

export type TableStyleGroup =
  | "Classic"
  | "Modern"
  | "Publishing"
  | "Dark & Bold"
  | "Spectrum";

export interface TableStylePresetDef {
  id: TableStylePresetId;
  name: string;
  group: TableStyleGroup;
  headerBg: string;
  headerFg: string;
  bodyBg: string;
  bodyFg: string;
  stripeBg: string;
  borderColor: string;
  borderMode: "grid" | "horizontal" | "booktabs" | "double" | "card";
  firstColBg?: string;
  totalRowBg?: string;
}

export interface QuickTableTemplateDef {
  id: string;
  name: string;
  description: string;
  styleId: TableStylePresetId;
  rows: number;
  cols: number;
  html: string;
}

export const TABLE_STYLE_PRESETS: TableStylePresetDef[] = [
  {
    id: "classic",
    name: "01. Classic Grid",
    group: "Classic",
    headerBg: "#e2e8f0",
    headerFg: "#0f172a",
    bodyBg: "#ffffff",
    bodyFg: "#1e293b",
    stripeBg: "#f8fafc",
    borderColor: "#cbd5e1",
    borderMode: "grid",
    firstColBg: "#f8fafc",
    totalRowBg: "#e2e8f0",
  },
  {
    id: "striped",
    name: "02. Rose Striped",
    group: "Modern",
    headerBg: "#db2777",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1f2937",
    stripeBg: "#fdf2f8",
    borderColor: "#f9a8d4",
    borderMode: "horizontal",
    firstColBg: "#fce7f3",
    totalRowBg: "#fbcfe8",
  },
  {
    id: "minimal",
    name: "03. Minimal Clean",
    group: "Classic",
    headerBg: "#ffffff",
    headerFg: "#0f172a",
    bodyBg: "#ffffff",
    bodyFg: "#334155",
    stripeBg: "#f8fafc",
    borderColor: "#e2e8f0",
    borderMode: "horizontal",
    firstColBg: "#ffffff",
    totalRowBg: "#f1f5f9",
  },
  {
    id: "modern-blue",
    name: "04. Modern Blue",
    group: "Modern",
    headerBg: "#2563eb",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1e293b",
    stripeBg: "#eff6ff",
    borderColor: "#93c5fd",
    borderMode: "grid",
    firstColBg: "#dbeafe",
    totalRowBg: "#bfdbfe",
  },
  {
    id: "academic",
    name: "05. Academic Booktabs (APA)",
    group: "Publishing",
    headerBg: "#ffffff",
    headerFg: "#0f172a",
    bodyBg: "#ffffff",
    bodyFg: "#111827",
    stripeBg: "#ffffff",
    borderColor: "#0f172a",
    borderMode: "booktabs",
    firstColBg: "#ffffff",
    totalRowBg: "#f8fafc",
  },
  {
    id: "dark-header",
    name: "06. Midnight Slate",
    group: "Dark & Bold",
    headerBg: "#1e293b",
    headerFg: "#f8fafc",
    bodyBg: "#ffffff",
    bodyFg: "#0f172a",
    stripeBg: "#f1f5f9",
    borderColor: "#94a3b8",
    borderMode: "grid",
    firstColBg: "#e2e8f0",
    totalRowBg: "#cbd5e1",
  },
  {
    id: "emerald-press",
    name: "07. Emerald Press",
    group: "Modern",
    headerBg: "#059669",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#064e3b",
    stripeBg: "#ecfdf5",
    borderColor: "#6ee7b7",
    borderMode: "grid",
    firstColBg: "#d1fae5",
    totalRowBg: "#a7f3d0",
  },
  {
    id: "lavender-mist",
    name: "08. Lavender Mist",
    group: "Modern",
    headerBg: "#7c3aed",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#2e1065",
    stripeBg: "#f5f3ff",
    borderColor: "#c4b5fd",
    borderMode: "horizontal",
    firstColBg: "#ede9fe",
    totalRowBg: "#ddd6fe",
  },
  {
    id: "amber-ledger",
    name: "09. Amber Ledger",
    group: "Publishing",
    headerBg: "#d97706",
    headerFg: "#ffffff",
    bodyBg: "#fffdf7",
    bodyFg: "#451a03",
    stripeBg: "#fef3c7",
    borderColor: "#f59e0b",
    borderMode: "grid",
    firstColBg: "#fde68a",
    totalRowBg: "#fcd34d",
  },
  {
    id: "crimson-editorial",
    name: "10. Crimson Editorial",
    group: "Publishing",
    headerBg: "#9f1239",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1f2937",
    stripeBg: "#fff1f2",
    borderColor: "#fda4af",
    borderMode: "horizontal",
    firstColBg: "#ffe4e6",
    totalRowBg: "#fecdd3",
  },
  {
    id: "teal-modern",
    name: "11. Teal Horizon",
    group: "Modern",
    headerBg: "#0d9488",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#134e4a",
    stripeBg: "#f0fdfa",
    borderColor: "#5eead4",
    borderMode: "grid",
    firstColBg: "#ccfbf1",
    totalRowBg: "#99f6e4",
  },
  {
    id: "monochrome-bold",
    name: "12. Monochrome Noir",
    group: "Dark & Bold",
    headerBg: "#09090b",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#09090b",
    stripeBg: "#e4e4e7",
    borderColor: "#27272a",
    borderMode: "grid",
    firstColBg: "#f4f4f5",
    totalRowBg: "#d4d4d8",
  },
  {
    id: "soft-pastel",
    name: "13. Pastel Peach",
    group: "Modern",
    headerBg: "#fb7185",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#431407",
    stripeBg: "#fff7ed",
    borderColor: "#fdba74",
    borderMode: "card",
    firstColBg: "#ffedd5",
    totalRowBg: "#fed7aa",
  },
  {
    id: "royal-indigo",
    name: "14. Royal Indigo",
    group: "Publishing",
    headerBg: "#3730a3",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1e1b4b",
    stripeBg: "#eef2ff",
    borderColor: "#a5b4fc",
    borderMode: "grid",
    firstColBg: "#e0e7ff",
    totalRowBg: "#c7d2fe",
  },
  {
    id: "forest-sage",
    name: "15. Botanical Sage",
    group: "Publishing",
    headerBg: "#3f6212",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1a2e05",
    stripeBg: "#f7fee7",
    borderColor: "#bef264",
    borderMode: "horizontal",
    firstColBg: "#ecfccb",
    totalRowBg: "#d9f99d",
  },
  {
    id: "bronze-heritage",
    name: "16. Heritage Bronze",
    group: "Publishing",
    headerBg: "#78350f",
    headerFg: "#fef3c7",
    bodyBg: "#fffef9",
    bodyFg: "#292524",
    stripeBg: "#fefce8",
    borderColor: "#b45309",
    borderMode: "booktabs",
    firstColBg: "#fef9c3",
    totalRowBg: "#fde68a",
  },
  {
    id: "ocean-gradient",
    name: "17. Ocean Gradient",
    group: "Spectrum",
    headerBg: "linear-gradient(90deg, #0284c7, #4f46e5)",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#0c4a6e",
    stripeBg: "#f0f9ff",
    borderColor: "#7dd3fc",
    borderMode: "card",
    firstColBg: "#e0f2fe",
    totalRowBg: "#bae6fd",
  },
  {
    id: "berry-velvet",
    name: "18. Velvet Berry",
    group: "Spectrum",
    headerBg: "linear-gradient(90deg, #86198f, #db2777)",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#4a044e",
    stripeBg: "#fdf4ff",
    borderColor: "#f0abfc",
    borderMode: "card",
    firstColBg: "#fae8ff",
    totalRowBg: "#f5d0fe",
  },
  {
    id: "financial-double",
    name: "19. Financial Double",
    group: "Classic",
    headerBg: "#e2e8f0",
    headerFg: "#0f172a",
    bodyBg: "#ffffff",
    bodyFg: "#0f172a",
    stripeBg: "#f8fafc",
    borderColor: "#334155",
    borderMode: "double",
    firstColBg: "#f1f5f9",
    totalRowBg: "#e2e8f0",
  },
  {
    id: "pride-spectrum",
    name: "20. Pride Spectrum 🏳️‍🌈",
    group: "Spectrum",
    headerBg: "linear-gradient(90deg, #e11d48, #f97316, #eab308, #16a34a, #2563eb, #9333ea)",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1e1b4b",
    stripeBg: "#fdf4ff",
    borderColor: "#d8b4fe",
    borderMode: "card",
    firstColBg: "#fff1f2",
    totalRowBg: "#f3e8ff",
  },
  {
    id: "trans-pastel",
    name: "21. Pastel Horizon 🏳️‍⚧️",
    group: "Spectrum",
    headerBg: "linear-gradient(90deg, #38bdf8, #f472b6, #a78bfa)",
    headerFg: "#ffffff",
    bodyBg: "#ffffff",
    bodyFg: "#1e293b",
    stripeBg: "#f0f9ff",
    borderColor: "#93c5fd",
    borderMode: "card",
    firstColBg: "#fdf2f8",
    totalRowBg: "#e0f2fe",
  },
  {
    id: "obsidian-dark",
    name: "22. Obsidian Dark Card",
    group: "Dark & Bold",
    headerBg: "#020617",
    headerFg: "#38bdf8",
    bodyBg: "#0f172a",
    bodyFg: "#e2e8f0",
    stripeBg: "#1e293b",
    borderColor: "#334155",
    borderMode: "card",
    firstColBg: "#1e293b",
    totalRowBg: "#020617",
  },
  {
    id: "nordic-cards",
    name: "23. Nordic Soft Card",
    group: "Classic",
    headerBg: "#334155",
    headerFg: "#f8fafc",
    bodyBg: "#f8fafc",
    bodyFg: "#1e293b",
    stripeBg: "#ffffff",
    borderColor: "#cbd5e1",
    borderMode: "card",
    firstColBg: "#f1f5f9",
    totalRowBg: "#e2e8f0",
  },
  {
    id: "sakura-journal",
    name: "24. Sakura Stationery",
    group: "Publishing",
    headerBg: "#f43f5e",
    headerFg: "#ffffff",
    bodyBg: "#fffafb",
    bodyFg: "#4c0519",
    stripeBg: "#ffe4e6",
    borderColor: "#fda4af",
    borderMode: "horizontal",
    firstColBg: "#fff1f2",
    totalRowBg: "#fecdd3",
  },
];

export const QUICK_TABLE_TEMPLATES: QuickTableTemplateDef[] = [
  {
    id: "tpl-apa-academic",
    name: "APA Academic Data Table",
    description: "Three-line booktabs scholarly table with N, Mean & SD columns",
    styleId: "academic",
    rows: 4,
    cols: 4,
    html: `<table data-table-style="academic" data-banded-rows="false" data-total-row="true"><thead><tr><th>Variable</th><th>N</th><th>Mean (M)</th><th>SD</th></tr></thead><tbody><tr><td>Group A (Baseline)</td><td>120</td><td>74.2</td><td>8.4</td></tr><tr><td>Group B (Intervention)</td><td>120</td><td>86.9</td><td>7.1</td></tr><tr><td>Total / Combined</td><td>240</td><td>80.5</td><td>9.6</td></tr></tbody></table>`,
  },
  {
    id: "tpl-financial-ledger",
    name: "Financial Budget Ledger",
    description: "Double-underlined accounting ledger with total row",
    styleId: "financial-double",
    rows: 5,
    cols: 4,
    html: `<table data-table-style="financial-double" data-banded-rows="true" data-total-row="true"><thead><tr><th>Budget Item</th><th>Category</th><th>Qty</th><th>Amount (MMK)</th></tr></thead><tbody><tr><td>Editorial &amp; Proofing</td><td>Production</td><td>1</td><td>450,000</td></tr><tr><td>Typography &amp; Cover Art</td><td>Design</td><td>1</td><td>320,000</td></tr><tr><td>Offset Printing (500 copies)</td><td>Print</td><td>500</td><td>1,850,000</td></tr><tr><td>Total Estimated Budget</td><td>Summary</td><td>—</td><td>2,620,000</td></tr></tbody></table>`,
  },
  {
    id: "tpl-comparison-matrix",
    name: "Feature Comparison Matrix",
    description: "Clean modern blue matrix with bold first column",
    styleId: "modern-blue",
    rows: 4,
    cols: 4,
    html: `<table data-table-style="modern-blue" data-banded-rows="true" data-first-col="true"><thead><tr><th>Criteria</th><th>Option A</th><th>Option B</th><th>Option C</th></tr></thead><tbody><tr><td>Accessibility</td><td>✓ Full</td><td>Partial</td><td>✓ Full</td></tr><tr><td>Myanmar Unicode</td><td>✓ Pyidaungsu</td><td>Basic</td><td>✓ Native</td></tr><tr><td>Offline Export</td><td>✓ DOCX/PDF</td><td>PDF Only</td><td>✓ All Formats</td></tr></tbody></table>`,
  },
  {
    id: "tpl-project-schedule",
    name: "Editorial Schedule & Milestones",
    description: "Emerald press timeline for chapters or team tasks",
    styleId: "emerald-press",
    rows: 4,
    cols: 4,
    html: `<table data-table-style="emerald-press" data-banded-rows="true"><thead><tr><th>Phase</th><th>Deliverable</th><th>Owner</th><th>Status</th></tr></thead><tbody><tr><td>Week 1–2</td><td>Outline &amp; Literature Review</td><td>Htet</td><td>✓ Complete</td></tr><tr><td>Week 3–4</td><td>Draft Chapters 1–4</td><td>Editorial Team</td><td>In Progress</td></tr><tr><td>Week 5</td><td>Proofing &amp; Print-Ready PDF</td><td>Press Lead</td><td>Scheduled</td></tr></tbody></table>`,
  },
  {
    id: "tpl-dark-spec",
    name: "Dark Technical Spec Sheet",
    description: "High-contrast obsidian dark card table for specs",
    styleId: "obsidian-dark",
    rows: 4,
    cols: 3,
    html: `<table data-table-style="obsidian-dark" data-banded-rows="true" data-first-col="true"><thead><tr><th>Parameter</th><th>Specification</th><th>Notes</th></tr></thead><tbody><tr><td>Paper Trim</td><td>ISO A4 (210 × 297 mm)</td><td>300 DPI Print-Ready</td></tr><tr><td>Typography</td><td>Charter + Pyidaungsu Book</td><td>Auto Unicode Pairing</td></tr><tr><td>Format</td><td>Native OOXML (.docx)</td><td>Round-Trip Preserved</td></tr></tbody></table>`,
  },
  {
    id: "tpl-spectrum-agenda",
    name: "Inclusive Event / Workshop Agenda",
    description: "Vibrant Pride Spectrum schedule card table",
    styleId: "pride-spectrum",
    rows: 4,
    cols: 3,
    html: `<table data-table-style="pride-spectrum" data-banded-rows="true"><thead><tr><th>Time</th><th>Session</th><th>Facilitator</th></tr></thead><tbody><tr><td>09:30 AM</td><td>Opening Circle &amp; Welcome</td><td>Community Host</td></tr><tr><td>11:00 AM</td><td>Inclusive Storytelling Workshop</td><td>Htet (She/Her)</td></tr><tr><td>02:00 PM</td><td>Open Publishing &amp; Zine Showcase</td><td>All Participants</td></tr></tbody></table>`,
  },
];

/**
 * Generates high-specificity CSS rules for ALL 24 Table Designs so every design
 * visually and unmistakably transforms tables both per-table (`data-table-style`)
 * and via document-wide default (`tbl-style-*`).
 */
export function buildAllTableStylesCss(): string {
  const chunks: string[] = [];

  for (const t of TABLE_STYLE_PRESETS) {
    const sel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"], .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style])`;
    const thSel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"] th, .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style]) th`;
    const tdSel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"] td, .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style]) td`;
    const evenTdSel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"]:not([data-banded-rows="false"]) tr:nth-child(even) td, .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style]):not([data-banded-rows="false"]) tr:nth-child(even) td`;
    const bandedColSel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"][data-banded-cols="true"] td:nth-child(even), .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style])[data-banded-cols="true"] td:nth-child(even)`;
    const firstColSel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"][data-first-col="true"] td:first-child, .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style])[data-first-col="true"] td:first-child`;
    const totalRowSel = `.editor-canvas .ProseMirror table[data-table-style="${t.id}"][data-total-row="true"] tr:last-child td, .paper-sheet.tbl-style-${t.id} .ProseMirror table:not([data-table-style])[data-total-row="true"] tr:last-child td`;

    const borderRules =
      t.borderMode === "booktabs"
        ? `border-left: none !important; border-right: none !important; border-top: none !important; border-bottom: 1px solid ${t.borderColor}40 !important;`
        : t.borderMode === "horizontal"
        ? `border-left: none !important; border-right: none !important; border-top: 1px solid ${t.borderColor} !important; border-bottom: 1px solid ${t.borderColor} !important;`
        : t.borderMode === "double"
        ? `border: 1px solid ${t.borderColor}66 !important;`
        : `border: 1px solid ${t.borderColor} !important;`;

    const tableOuter =
      t.borderMode === "booktabs"
        ? `border-top: 2.5px solid ${t.borderColor} !important; border-bottom: 2.5px solid ${t.borderColor} !important; border-collapse: collapse !important;`
        : t.borderMode === "card"
        ? `border-collapse: separate !important; border-spacing: 0 !important; border: 1.5px solid ${t.borderColor} !important; border-radius: 10px !important; overflow: hidden !important; box-shadow: 0 3px 12px rgba(15, 23, 42, 0.08) !important;`
        : `border-collapse: collapse !important;`;

    const thExtra =
      t.borderMode === "booktabs"
        ? `border-bottom: 1.5px solid ${t.borderColor} !important; letter-spacing: 0.02em;`
        : t.borderMode === "double"
        ? `border-bottom: 2.5px solid ${t.borderColor} !important;`
        : "";

    chunks.push(`
${sel} { background: ${t.bodyBg}; color: ${t.bodyFg}; ${tableOuter} }
${thSel} { background: ${t.headerBg} !important; color: ${t.headerFg} !important; font-weight: 700 !important; padding: 9px 12px !important; ${borderRules} ${thExtra} }
${thSel} p { color: ${t.headerFg} !important; margin: 0; }
${tdSel} { background: ${t.bodyBg}; color: ${t.bodyFg}; padding: 8px 12px !important; ${borderRules} }
${tdSel} p { color: inherit; margin: 0; }
${evenTdSel} { background: ${t.stripeBg}; }
${bandedColSel} { background: ${t.stripeBg}; }
${firstColSel} { background: ${t.firstColBg || t.stripeBg}; font-weight: 700; }
${totalRowSel} { background: ${t.totalRowBg || t.stripeBg} !important; font-weight: 700 !important; border-top: 2px solid ${t.borderColor} !important; ${t.borderMode === "double" ? `border-bottom: 3.5px double ${t.borderColor} !important;` : ""} }
`);
  }

  return chunks.join("\n");
}
