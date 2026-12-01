import { useState } from "react";
import { X, Check, Palette, Sparkles, BookOpen } from "lucide-react";
import type { CoverStyle, PageLayoutConfig } from "../types/studio";

export interface CoverTemplateMeta {
  id: CoverStyle;
  name: string;
  subtitle: string;
  category: "Editorial" | "Academic" | "Modern" | "Heritage" | "Inclusive";
  recommendedAccent: string;
}

export const COVER_TEMPLATES: CoverTemplateMeta[] = [
  { id: "rose", name: "1. Rose Editorial", subtitle: "Soft sakura blush & top border", category: "Editorial", recommendedAccent: "#e11d48" },
  { id: "velvet-plum", name: "2. Velvet Plum", subtitle: "Deep royal plum & gold rule", category: "Academic", recommendedAccent: "#7e22ce" },
  { id: "minimal", name: "3. Swiss Minimal", subtitle: "Clean left rule & modernist grid", category: "Modern", recommendedAccent: "#0f172a" },
  { id: "academic", name: "4. Academic Classic", subtitle: "Double-ruled scholarly frame", category: "Academic", recommendedAccent: "#1d4ed8" },
  { id: "vintage-parchment", name: "5. Vintage Parchment", subtitle: "Warm sepia folio border", category: "Heritage", recommendedAccent: "#92400e" },
  { id: "midnight-ink", name: "6. Midnight Ink", subtitle: "Deep navy & crisp silver", category: "Modern", recommendedAccent: "#1e3a8a" },
  { id: "sakura-petal", name: "7. Sakura Petal", subtitle: "Soft rose gradient bloom", category: "Editorial", recommendedAccent: "#db2777" },
  { id: "botanical-sage", name: "8. Botanical Sage", subtitle: "Calm natural sage serif", category: "Editorial", recommendedAccent: "#0f766e" },
  { id: "crimson-novel", name: "9. Crimson Novel", subtitle: "Literary spine & bold title", category: "Editorial", recommendedAccent: "#b91c1c" },
  { id: "ocean-horizon", name: "10. Ocean Horizon", subtitle: "Coastal teal layered band", category: "Modern", recommendedAccent: "#0284c7" },
  { id: "sunset-amber", name: "11. Sunset Amber", subtitle: "Warm terracotta & amber glow", category: "Heritage", recommendedAccent: "#d97706" },
  { id: "monochrome-noir", name: "12. Monochrome Noir", subtitle: "High-contrast magazine black", category: "Modern", recommendedAccent: "#111827" },
  { id: "lavender-dream", name: "13. Lavender Dream", subtitle: "Soft lilac glass card", category: "Editorial", recommendedAccent: "#7c3aed" },
  { id: "gold-foil", name: "14. Gold Foil", subtitle: "Champagne cream & gilded border", category: "Heritage", recommendedAccent: "#b45309" },
  { id: "geometric-modern", name: "15. Geometric Modern", subtitle: "Architectural diagonal blocks", category: "Modern", recommendedAccent: "#4338ca" },
  { id: "tech-blueprint", name: "16. Tech Blueprint", subtitle: "Precision cyan drafting grid", category: "Modern", recommendedAccent: "#0284c7" },
  { id: "myanmar-classic", name: "17. Myanmar Classic", subtitle: "Padauk gold & traditional motif", category: "Heritage", recommendedAccent: "#b45309" },
  { id: "pastel-ribbon", name: "18. Pastel Ribbon", subtitle: "Vertical soft editorial stripe", category: "Editorial", recommendedAccent: "#ec4899" },
  { id: "pride-spectrum", name: "19. Pride Spectrum 🏳️‍🌈", subtitle: "Vibrant inclusive rainbow crest", category: "Inclusive", recommendedAccent: "#e11d48" },
  { id: "trans-horizon", name: "20. Pastel Horizon 🏳️‍⚧️", subtitle: "Affirming sky-rose-pearl banner", category: "Inclusive", recommendedAccent: "#0ea5e9" },
  { id: "transgirl-blossom", name: "21. Transgirl Blossom 🏳️‍⚧️🎀", subtitle: "Soft sky, sakura pink & pearl ribbon", category: "Inclusive", recommendedAccent: "#ec4899" },
  { id: "lesbian-sunset", name: "22. Lesbian Sunset 🧡🩷", subtitle: "Warm sunset tangerine, white & rose", category: "Inclusive", recommendedAccent: "#d52d00" },
  { id: "myanmar-lacquer", name: "23. Myanmar Lacquer & Gold", subtitle: "Bagan shwe-zawa gold leaf on deep lacquer", category: "Heritage", recommendedAccent: "#d97706" },
  { id: "bagan-terracotta", name: "24. Bagan Terracotta", subtitle: "Warm sandstone arch & pagoda sunset", category: "Heritage", recommendedAccent: "#b45309" },
  { id: "editorial-magazine", name: "25. Editorial Magazine", subtitle: "High-fashion masthead & bold typographic cover", category: "Editorial", recommendedAccent: "#111827" },
  { id: "emerald-monograph", name: "26. Emerald Monograph", subtitle: "Scholarly university press emerald crest", category: "Academic", recommendedAccent: "#047857" },
  { id: "pastel-storybook", name: "27. Pastel Storybook", subtitle: "Dreamy sky-cream children's & journal cover", category: "Editorial", recommendedAccent: "#db2777" },
  { id: "cyber-indigo", name: "28. Cyber Indigo Neon", subtitle: "Deep cosmos indigo & luminous violet edge", category: "Modern", recommendedAccent: "#6366f1" },
  { id: "linen-poetry", name: "29. Natural Linen Poetry", subtitle: "Woven ivory chapbook with delicate inner border", category: "Heritage", recommendedAccent: "#57534e" },
  { id: "art-deco-gilded", name: "30. Art Deco Gilded", subtitle: "1920s geometric gold-framed luxury edition", category: "Editorial", recommendedAccent: "#b45309" },
];

interface CoverGalleryModalProps {
  currentStyle: CoverStyle;
  layout?: PageLayoutConfig;
  onChangeLayout?: (patch: Partial<PageLayoutConfig>) => void;
  onSelect: (style: CoverStyle) => void;
  onClose: () => void;
}

export function CoverGalleryModal({
  currentStyle,
  layout,
  onChangeLayout,
  onSelect,
  onClose,
}: CoverGalleryModalProps) {
  const [catFilter, setCatFilter] = useState<string>("All");
  const categories = ["All", "Editorial", "Academic", "Modern", "Heritage", "Inclusive"];
  const visible = COVER_TEMPLATES.filter((t) => catFilter === "All" || t.category === catFilter);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 920, maxWidth: "95vw", maxHeight: "88vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="ai-title">
            <BookOpen size={16} />
            <h3>Cover Page Designer ({COVER_TEMPLATES.length} Designs)</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {layout && onChangeLayout && (
          <div className="cover-meta-editor-bar">
            <div className="cover-meta-grid">
              <label className="field-label">
                Cover Title
                <input
                  className="text-input"
                  value={layout.coverTitle}
                  onChange={(e) => onChangeLayout({ coverTitle: e.target.value })}
                  placeholder="Book or Document Title"
                />
              </label>
              <label className="field-label">
                Subtitle / Series
                <input
                  className="text-input"
                  value={layout.coverSubtitle}
                  onChange={(e) => onChangeLayout({ coverSubtitle: e.target.value })}
                  placeholder="Subtitle or Research Series"
                />
              </label>
              <label className="field-label">
                Author &amp; Pronouns
                <input
                  className="text-input"
                  value={layout.coverAuthor}
                  onChange={(e) => onChangeLayout({ coverAuthor: e.target.value })}
                  placeholder="Author Name"
                />
              </label>
              <label className="field-label">
                Organization / Institution
                <input
                  className="text-input"
                  value={layout.coverAffiliation || ""}
                  onChange={(e) => onChangeLayout({ coverAffiliation: e.target.value })}
                  placeholder="University, Press, or Studio"
                />
              </label>
              <label className="field-label">
                Edition / Tagline Badge
                <input
                  className="text-input"
                  value={layout.coverEdition || ""}
                  onChange={(e) => onChangeLayout({ coverEdition: e.target.value })}
                  placeholder="First Edition · 2026"
                />
              </label>
              <label className="field-label">
                Date / Location
                <input
                  className="text-input"
                  value={layout.coverDate || ""}
                  onChange={(e) => onChangeLayout({ coverDate: e.target.value })}
                  placeholder="November 2026 · Yangon"
                />
              </label>
            </div>
            <div className="cover-meta-row-bottom">
              <label className="field-label" style={{ flex: 1 }}>
                Cover Abstract / Dedication
                <input
                  className="text-input"
                  value={layout.coverAbstract || ""}
                  onChange={(e) => onChangeLayout({ coverAbstract: e.target.value })}
                  placeholder="Optional concise summary or dedication displayed cleanly on cover…"
                />
              </label>
              <label className="field-label" style={{ width: 130 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Palette size={11} /> Cover Accent
                </span>
                <input
                  type="color"
                  className="color-dot"
                  style={{ width: "100%", height: 32 }}
                  value={layout.coverAccentColor || "#2563eb"}
                  onChange={(e) => onChangeLayout({ coverAccentColor: e.target.value })}
                />
              </label>
            </div>
          </div>
        )}

        <div className="tpl-cat-pills" style={{ padding: "8px 0 12px" }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`tpl-cat-btn ${catFilter === cat ? "active" : ""}`}
              onClick={() => setCatFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="cover-gallery-grid">
          {visible.map((tpl) => {
            const active = tpl.id === currentStyle;
            return (
              <button
                key={tpl.id}
                type="button"
                className={`cg-card ${active ? "active" : ""}`}
                onClick={() => {
                  onChangeLayout?.({
                    showCoverPage: true,
                    coverStyle: tpl.id,
                    coverAccentColor: tpl.recommendedAccent,
                  });
                  onSelect(tpl.id);
                  onClose();
                }}
              >
                <div className={`cg-preview cover-${tpl.id}`}>
                  <div className="cg-mini-ornament" />
                  <div className="cg-mini-badge">
                    <Sparkles size={8} /> {tpl.category}
                  </div>
                  <div className="cg-mini-title">{layout?.coverTitle?.slice(0, 18) || "Document Title"}</div>
                  <div className="cg-mini-line" />
                  <div className="cg-mini-sub">{layout?.coverAuthor || "Author Name"}</div>
                  {active && (
                    <span className="cg-check">
                      <Check size={12} />
                    </span>
                  )}
                </div>
                <div className="cg-name">{tpl.name}</div>
                <div className="cg-sub">{tpl.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
