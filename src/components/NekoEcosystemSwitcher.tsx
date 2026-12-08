import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Code2,
  Columns2,
  FileCheck2,
  FileText,
  Home,
  LayoutGrid,
} from "lucide-react";
import type { EditorMode } from "../types/studio";
import {
  NEKO_ECOSYSTEM_APPS,
  getNekoAppMeta,
  type NekoAppId,
} from "../services/nekoEcosystem";
import { getNekoConnectUrl, getNekoWikiUrl } from "../services/nekoConnectSdk";

interface NekoEcosystemSwitcherProps {
  activeApp: NekoAppId;
  editorMode: EditorMode;
  uiLanguage: "en" | "my" | "bilingual";
  onSelectApp: (app: NekoAppId) => void;
  onSelectFolioView: (mode: "rich" | "markdown" | "docx-render" | "double-docx") => void;
  onGoHome: () => void;
}

const FOLIO_VIEWS: Array<{
  mode: "rich" | "markdown" | "docx-render" | "double-docx";
  label: string;
  desc: string;
  icon: typeof FileText;
}> = [
  { mode: "rich", label: "Word Page", desc: "WYSIWYG A4 / Book editor", icon: FileText },
  { mode: "markdown", label: "Markdown", desc: "Plain .md source view", icon: Code2 },
  { mode: "docx-render", label: "DOCX Proof", desc: "High-fidelity OOXML render", icon: FileCheck2 },
  { mode: "double-docx", label: "2× Split DOCX", desc: "Side-by-side edit & diff", icon: Columns2 },
];

export function NekoEcosystemSwitcher({
  activeApp,
  editorMode,
  uiLanguage,
  onSelectApp,
  onSelectFolioView,
  onGoHome,
}: NekoEcosystemSwitcherProps) {
  const [openApps, setOpenApps] = useState(false);
  const [openView, setOpenView] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openApps && !openView) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenApps(false);
        setOpenView(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenApps(false);
        setOpenView(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openApps, openView]);

  const currentMeta = getNekoAppMeta(activeApp);
  const currentView =
    FOLIO_VIEWS.find((v) => v.mode === editorMode) || FOLIO_VIEWS[0];
  const ViewIcon = currentView.icon;

  return (
    <div className="nf-eco-switcher-wrap" ref={wrapRef}>
      {/* Clean Ecosystem App Launcher Button */}
      <div className="nf-eco-pop-anchor">
        <button
          type="button"
          className={`nf-eco-app-pill ${openApps ? "open" : ""}`}
          onClick={() => {
            setOpenApps((v) => !v);
            setOpenView(false);
          }}
          title="Switch App in Neko Ecosystem (NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote)"
          aria-expanded={openApps}
          aria-haspopup="menu"
        >
          <LayoutGrid size={13} className="nf-eco-grid-ico" />
          <span
            className="nf-eco-dot"
            style={{ background: currentMeta.color }}
            aria-hidden="true"
          />
          <strong>{currentMeta.name}</strong>
          <ChevronDown size={12} />
        </button>

        {openApps && (
          <div className="nf-eco-launcher-pop" role="menu" aria-label="Neko Ecosystem Apps">
            <div className="nf-eco-pop-head">
              <div>
                <strong>🐾 Neko Ecosystem</strong>
                <span>
                  {uiLanguage === "my"
                    ? "သီးခြား App ၆ ခု · တစ်နေရာတည်းမှ ကူးပြောင်းသုံးနိုင်"
                    : "6 Standalone Apps · Unified Local Workspace"}
                </span>
              </div>
              <button
                type="button"
                className="nf-eco-home-btn"
                onClick={() => {
                  setOpenApps(false);
                  onGoHome();
                }}
              >
                <Home size={12} /> Home
              </button>
            </div>

            <div className="nf-eco-pop-grid">
              {NEKO_ECOSYSTEM_APPS.map((app) => {
                const isActive = app.id === activeApp;
                return (
                  <button
                    key={app.id}
                    type="button"
                    role="menuitem"
                    className={`nf-eco-pop-card ${isActive ? "active" : ""}`}
                    onClick={() => {
                      setOpenApps(false);
                      onSelectApp(app.id);
                    }}
                  >
                    <span
                      className="nf-eco-pop-badge"
                      style={{ background: app.color }}
                      aria-hidden="true"
                    >
                      {app.emoji}
                    </span>
                    <div className="nf-eco-pop-meta">
                      <strong>
                        {app.name}
                        {isActive && <Check size={12} style={{ color: app.color }} />}
                      </strong>
                      <span>{uiLanguage === "my" ? app.taglineMy : app.taglineEn}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid rgba(148,163,184,0.22)", display: "flex", flexDirection: "column", gap: 6 }}>
              <a
                href={getNekoWikiUrl()}
                onClick={() => setOpenApps(false)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  textDecoration: "none",
                  color: "#1d4ed8",
                  background: "rgba(37, 99, 235, 0.1)",
                  padding: "6px 10px",
                  borderRadius: 8,
                  width: "100%",
                  justifyContent: "center",
                }}
              >
                📚 NekoWiki · Offline Encyclopedia, Wiktionary &amp; Packs ↗
              </a>
              <a
                href={getNekoConnectUrl()}
                onClick={() => setOpenApps(false)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  textDecoration: "none",
                  color: "#0f766e",
                  background: "rgba(13, 148, 136, 0.1)",
                  padding: "6px 10px",
                  borderRadius: 8,
                  width: "100%",
                  justifyContent: "center",
                }}
              >
                🔗 Neko Connect · Cross-Device Share, Handoff &amp; Sync ↗
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Inside NekoFolio ONLY: Compact Document View Switcher (replaces cluttered 6-pill strip!) */}
      {activeApp === "nekofolio" && (
        <div className="nf-eco-pop-anchor">
          <button
            type="button"
            className={`nf-eco-view-pill ${openView ? "open" : ""}`}
            onClick={() => {
              setOpenView((v) => !v);
              setOpenApps(false);
            }}
            title="Switch NekoFolio Document View (Word / Markdown / DOCX Proof / 2× Split)"
            aria-expanded={openView}
          >
            <ViewIcon size={12} />
            <span>{currentView.label}</span>
            <ChevronDown size={11} />
          </button>

          {openView && (
            <div className="nf-eco-view-pop" role="menu" aria-label="NekoFolio View Modes">
              {FOLIO_VIEWS.map((v) => {
                const Ico = v.icon;
                const active = editorMode === v.mode;
                return (
                  <button
                    key={v.mode}
                    type="button"
                    role="menuitem"
                    className={`nf-eco-view-item ${active ? "active" : ""}`}
                    onClick={() => {
                      setOpenView(false);
                      onSelectFolioView(v.mode);
                    }}
                  >
                    <Ico size={14} />
                    <div>
                      <strong>{v.label}</strong>
                      <small>{v.desc}</small>
                    </div>
                    {active && <Check size={13} className="nf-eco-view-check" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
