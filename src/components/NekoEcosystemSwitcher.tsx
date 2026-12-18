import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Columns2,
  ExternalLink,
  FileCheck2,
  FileText,
  Home,
  LayoutGrid,
} from "lucide-react";
import type { EditorMode } from "../types/studio";
import {
  NEKO_COMPANION_WEB_APPS,
  NEKO_ECOSYSTEM_APPS,
  getNekoAppMeta,
  type NekoAppId,
} from "../services/nekoEcosystem";
import { getNekoAppBaseUrl } from "../services/nekoConnectSdk";
import { getUiStrings, type UiLang } from "../services/localization";

interface NekoEcosystemSwitcherProps {
  activeApp: NekoAppId;
  editorMode: EditorMode;
  uiLanguage: UiLang;
  dark?: boolean;
  onSelectApp: (app: NekoAppId) => void;
  onSelectFolioView: (mode: "rich" | "markdown" | "docx-render" | "double-docx") => void;
  onGoHome: () => void;
  onSendDocToSlides?: () => void;
  onSendTableToGrid?: () => void;
  onClipDocToNote?: () => void;
}

const FOLIO_VIEWS: Array<{
  mode: "rich" | "markdown" | "docx-render" | "double-docx";
  label: string;
  desc: string;
  icon: typeof FileText;
}> = [
  { mode: "rich", label: "Word Page", desc: "WYSIWYG Print / DOCX editor", icon: FileText },
  { mode: "markdown", label: "Markdown", desc: "Plain .md source view", icon: Code2 },
  { mode: "docx-render", label: "Word Proof", desc: "High-fidelity OOXML render", icon: FileCheck2 },
  { mode: "double-docx", label: "2× Split DOCX", desc: "Side-by-side edit & diff", icon: Columns2 },
];

export function NekoEcosystemSwitcher({
  activeApp,
  editorMode,
  uiLanguage,
  dark = false,
  onSelectApp,
  onSelectFolioView,
  onGoHome,
  onSendDocToSlides,
  onSendTableToGrid,
  onClipDocToNote,
}: NekoEcosystemSwitcherProps) {
  const s = getUiStrings(uiLanguage);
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
  const baseUrl = getNekoAppBaseUrl();
  const ecoQuery = `?lang=${encodeURIComponent(uiLanguage)}&theme=${dark ? "dark" : "light"}`;

  return (
    <div className="nf-eco-switcher-wrap" ref={wrapRef}>
      {/* Unified NekoOffice Suite Launcher */}
      <div className="nf-eco-pop-anchor">
        <button
          type="button"
          className={`nf-eco-app-pill ${openApps ? "open" : ""}`}
          onClick={() => {
            setOpenApps((v) => !v);
            setOpenView(false);
          }}
          title="NekoOffice Suite Launcher (NekoFolio, NekoGrid, NekoFrame, NekoPress, NekoReader, NekoNote + Web Ecosystem)"
          aria-expanded={openApps}
        >
          <LayoutGrid size={13} className="nf-eco-grid-ico" aria-hidden="true" />
          <span
            className="nf-eco-dot"
            style={{ background: currentMeta.color }}
            aria-hidden="true"
          />
          <strong>{currentMeta.name}</strong>
          <ChevronDown size={12} aria-hidden="true" />
        </button>

        {openApps && (
          <div className="nf-eco-launcher-pop" aria-label="NekoOffice Ecosystem Apps">
            <div className="nf-eco-pop-head">
              <div>
                <strong>🐾 NekoOffice Ecosystem</strong>
                <span>
                  {uiLanguage === "my"
                    ? "သီးခြား Studio ၆ ခု + Companion Web Apps ၅ ခု"
                    : "6 Office Studios + 5 Connected Ecosystem Apps"}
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
                <Home size={12} aria-hidden="true" /> {s.dashHome}
              </button>
            </div>

            <div className="nf-eco-pop-grid">
              {NEKO_ECOSYSTEM_APPS.map((app) => {
                const isActive = app.id === activeApp;
                return (
                  <button
                    key={app.id}
                    type="button"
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
                        {isActive && <Check size={12} style={{ color: app.color }} aria-hidden="true" />}
                      </strong>
                      <span>{uiLanguage === "my" ? app.taglineMy : app.taglineEn}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Cross-App Handoff Strip when inside NekoFolio */}
            {activeApp === "nekofolio" && (onSendDocToSlides || onSendTableToGrid || onClipDocToNote) && (
              <div className="nf-eco-handoff-strip">
                <div className="nf-eco-section-label">
                  {uiLanguage === "my" ? "တိုက်ရိုက် App ချိတ်ဆက်ပို့ရန် (Handoff)" : "Send Active Document To"}
                </div>
                <div className="nf-eco-handoff-row">
                  {onSendDocToSlides && (
                    <button
                      type="button"
                      className="nf-eco-handoff-chip"
                      onClick={() => {
                        setOpenApps(false);
                        onSendDocToSlides();
                      }}
                    >
                      🎞️ {s.sendToSlides} <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  )}
                  {onSendTableToGrid && (
                    <button
                      type="button"
                      className="nf-eco-handoff-chip"
                      onClick={() => {
                        setOpenApps(false);
                        onSendTableToGrid();
                      }}
                    >
                      📊 {s.sendToGrid} <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  )}
                  {onClipDocToNote && (
                    <button
                      type="button"
                      className="nf-eco-handoff-chip"
                      onClick={() => {
                        setOpenApps(false);
                        onClipDocToNote();
                      }}
                    >
                      📝 {s.sendToNote} <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Companion Web Ecosystem Links (Syncs Theme + Language via URL + localStorage) */}
            <div className="nf-eco-companions">
              <div className="nf-eco-section-label">{s.companionAppsTitle}</div>
              <div className="nf-eco-companion-grid">
                {NEKO_COMPANION_WEB_APPS.map((comp) => (
                  <a
                    key={comp.id}
                    href={`${baseUrl}${comp.path}${ecoQuery}`}
                    onClick={() => setOpenApps(false)}
                    className="nf-eco-companion-link"
                    title={uiLanguage === "my" ? comp.taglineMy : comp.taglineEn}
                  >
                    <span className="nf-eco-comp-dot" style={{ background: comp.color }} aria-hidden="true">
                      {comp.emoji}
                    </span>
                    <span className="nf-eco-comp-name">{comp.name}</span>
                    <ExternalLink size={11} className="nf-eco-comp-ext" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inside NekoFolio ONLY: Compact Document View Switcher */}
      {activeApp === "nekofolio" && (
        <div className="nf-eco-pop-anchor">
          <button
            type="button"
            className={`nf-eco-view-pill ${openView ? "open" : ""}`}
            onClick={() => {
              setOpenView((v) => !v);
              setOpenApps(false);
            }}
            title="Switch Document View (Word Page / Markdown / Word Proof / 2× Split)"
            aria-expanded={openView}
          >
            <ViewIcon size={12} aria-hidden="true" />
            <span>{currentView.label}</span>
            <ChevronDown size={11} aria-hidden="true" />
          </button>

          {openView && (
            <div className="nf-eco-view-pop" aria-label="NekoFolio View Modes">
              {FOLIO_VIEWS.map((v) => {
                const Ico = v.icon;
                const active = editorMode === v.mode;
                return (
                  <button
                    key={v.mode}
                    type="button"
                    className={`nf-eco-view-item ${active ? "active" : ""}`}
                    onClick={() => {
                      setOpenView(false);
                      onSelectFolioView(v.mode);
                    }}
                  >
                    <Ico size={14} aria-hidden="true" />
                    <div>
                      <strong>{v.label}</strong>
                      <small>{v.desc}</small>
                    </div>
                    {active && <Check size={13} className="nf-eco-view-check" aria-hidden="true" />}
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
