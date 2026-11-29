import { useState } from "react";
import JSZip from "jszip";
import { withBase } from "../services/offlineWebPack";

export interface WebDownloadHubProps {
  lang: "bi" | "en" | "my";
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  githubReleaseUrl: string;
}

const FONT_FILES = [
  { file: "Pyidaungsu-Regular.ttf", label: "Pyidaungsu Regular", size: "185 KB" },
  { file: "Pyidaungsu-Bold.ttf", label: "Pyidaungsu Bold", size: "229 KB" },
  { file: "Pyidaungsu-Book-Regular.ttf", label: "Pyidaungsu Book", size: "255 KB" },
  { file: "Pyidaungsu-Book-Bold.ttf", label: "Pyidaungsu Book Bold", size: "257 KB" },
  { file: "Pyidaungsu-Numbers.ttf", label: "Pyidaungsu Numbers", size: "185 KB" },
  { file: "Padauk-Regular.ttf", label: "Padauk Regular", size: "487 KB" },
  { file: "Padauk-Bold.ttf", label: "Padauk Bold", size: "488 KB" },
  { file: "NotoSansMyanmar.ttf", label: "Noto Sans Myanmar", size: "766 KB" },
  { file: "NotoSerifMyanmar-Regular.ttf", label: "Noto Serif Myanmar", size: "254 KB" },
  { file: "NotoSerifMyanmar-Bold.ttf", label: "Noto Serif Bold", size: "264 KB" },
  { file: "Myanmar3.ttf", label: "Myanmar3 Unicode", size: "120 KB" },
];

const DICT_FILES = [
  { file: "ornagai-en-my.tsv.gz", flag: "🇲🇲", label: "Ornagai EN ↔ MY", entries: "111,232", size: "7.8 MB" },
  { file: "oewn-en.tsv.gz", flag: "🇬🇧", label: "Open English WordNet", entries: "212,659", size: "7.2 MB" },
  { file: "volubilis-th-en.tsv.gz", flag: "🇹🇭", label: "Volubilis TH ↔ EN", entries: "210,979", size: "10.0 MB" },
  { file: "cedict-zh-en.tsv.gz", flag: "🇨🇳", label: "CC-CEDICT ZH ↔ EN", entries: "203,546", size: "5.6 MB" },
  { file: "edict2-ja-en.tsv.gz", flag: "🇯🇵", label: "EDICT2 JA ↔ EN", entries: "219,294", size: "6.9 MB" },
];

const NEKO_FILES = [
  "neko-greet.mp3",
  "neko-happy.mp3",
  "neko-sweet.mp3",
  "neko-celebrate.mp3",
  "neko-soft.mp3",
  "neko-cozy.mp3",
  "neko-curious.mp3",
  "neko-dreamy.mp3",
  "neko-giggle.mp3",
  "neko-playful.mp3",
  "neko-chirp.mp3",
  "neko-pop.mp3",
  "neko-stretch.mp3",
  "neko-triple-soft.mp3",
];

const STARTER_TEMPLATES: { filename: string; content: string }[] = [
  {
    filename: "01-Myanmar-Novel-Chapter.md",
    content: `# အခန်း (၁) — မိုးရွာသော ညနေခင်း\n\n> *"စာလုံးတိုင်းသည် စိတ်နှလုံး၏ အသံများဖြစ်ကြသည်။"*\n\n---\n\nရန်ကုန်မြို့၏ မိုးဦးကျညနေခင်းတွင် လမ်းမကြီးတစ်လျှောက် ရွှေဝါရောင်မီးရောင်များ ထွန်းလင်းနေသည်။\n\n## ဇာတ်ကောင်မှတ်စု\n- **အဓိကဇာတ်ကောင်:** \n- **နေရာနှင့်အချိန်:** \n`,
  },
  {
    filename: "02-Academic-Research-IMRaD.md",
    content: `# Research Paper Title\n\n**Author:** Your Name  \n**Institution:** University / Department  \n**Date:** 2026\n\n## Abstract\nSummarize the background, objective, methodology, key results, and conclusion in 150–250 words.\n\n## 1. Introduction\nState the research problem and significance clearly.\n\n## 2. Methodology\nDescribe study design, data collection, and analysis tools.\n\n## 3. Results\nPresent findings objectively with tables and figures.\n\n## 4. Discussion & Conclusion\nInterpret key outcomes, limitations, and future directions.\n\n## References\n- Author, A. (2026). *Title of Reference*. Publisher.\n`,
  },
  {
    filename: "03-Graduate-Thesis-Outline.md",
    content: `# Graduate Thesis Title\n\n## Declaration & Acknowledgements\n\n## Chapter 1: Introduction\n### 1.1 Background\n### 1.2 Research Questions\n### 1.3 Scope & Significance\n\n## Chapter 2: Literature Review\n\n## Chapter 3: Research Methodology\n\n## Chapter 4: Analysis & Findings\n\n## Chapter 5: Conclusion & Recommendations\n`,
  },
  {
    filename: "04-Bilingual-Myanmar-English-Essay.md",
    content: `# Bilingual Essay — မြန်မာ-အင်္ဂလိပ် ဆောင်းပါး\n\n## Introduction · နိဒါန်း\nWrite your English opening paragraph here.\n\nမြန်မာဘာသာဖြင့် နိဒါန်းအပိုင်းကို ဤနေရာတွင် ဆက်လက်ရေးသားနိုင်ပါသည်။\n\n## Key Points · အဓိကအချက်များ\n1. First point — ပထမအချက်\n2. Second point — ဒုတိယအချက်\n\n## Conclusion · နိဂုံး\n`,
  },
  {
    filename: "05-Business-Proposal.md",
    content: `# Project Proposal\n\n**Prepared for:** Client / Organization  \n**Prepared by:** Your Name  \n\n## Executive Summary\n\n## Objectives & Deliverables\n| Phase | Deliverable | Timeline |\n| :--- | :--- | :--- |\n| Phase 1 | Discovery & Planning | Week 1–2 |\n| Phase 2 | Implementation | Week 3–5 |\n| Phase 3 | Review & Launch | Week 6 |\n\n## Budget & Next Steps\n`,
  },
  {
    filename: "06-Meeting-Notes-Minutes.md",
    content: `# Meeting Minutes — အစည်းအဝေးမှတ်တမ်း\n\n- **Date / ရက်စွဲ:** \n- **Attendees / တက်ရောက်သူများ:** \n\n## Agenda\n1. \n2. \n\n## Action Items\n- [ ] Task 1 — Owner\n- [ ] Task 2 — Owner\n`,
  },
];

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function WebDownloadHub({
  lang,
  canInstallPwa,
  onInstallPwa,
  githubReleaseUrl,
}: WebDownloadHubProps) {
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const pick = (my: string, en: string) => (lang === "my" ? my : en);

  const downloadZipFromUrls = async (
    packId: string,
    zipName: string,
    entries: { path: string; zipPath: string }[]
  ) => {
    if (busyPack) return;
    setBusyPack(packId);
    setStatusMsg(pick(`${zipName} ပြင်ဆင်နေပါသည်…`, `Packaging ${zipName}…`));
    try {
      const zip = new JSZip();
      for (const ent of entries) {
        const resp = await fetch(withBase(ent.path));
        if (!resp.ok) throw new Error(`Failed to fetch ${ent.path}`);
        const buf = await resp.arrayBuffer();
        zip.file(ent.zipPath, buf);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(blob, zipName);
      setStatusMsg(pick(`✓ ${zipName} ဒေါင်းလုဒ်ဆွဲပြီးပါပြီ!`, `✓ Downloaded ${zipName}!`));
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? `⚠️ ${err.message}`
          : "⚠️ Unable to build zip right now."
      );
    } finally {
      setBusyPack(null);
    }
  };

  const downloadTemplatesZip = async () => {
    if (busyPack) return;
    setBusyPack("templates");
    try {
      const zip = new JSZip();
      for (const tpl of STARTER_TEMPLATES) {
        zip.file(tpl.filename, tpl.content);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(blob, "NekoFolio-Starter-Templates.zip");
      setStatusMsg(
        pick(
          "✓ စာစီစာရိုက် Templates ၆ မျိုး (.zip) ဒေါင်းလုဒ်ဆွဲပြီးပါပြီ!",
          "✓ Downloaded NekoFolio-Starter-Templates.zip (6 templates)!"
        )
      );
    } finally {
      setBusyPack(null);
    }
  };

  const exportLocalBackupJson = () => {
    try {
      const raw = localStorage.getItem("inkwell_studio_project_v1");
      if (!raw) {
        setStatusMsg(
          pick(
            "Browser ထဲတွင် သိမ်းထားသော စာမူ Backup မရှိသေးပါ — Studio ထဲဝင်ရေးပြီးနောက် ပြန်ထုတ်ယူနိုင်ပါသည်။",
            "No local manuscripts found in browser storage yet — open Studio and start writing first!"
          )
        );
        return;
      }
      const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
      const dateStr = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(blob, `NekoFolio-Backup-${dateStr}.json`);
      setStatusMsg(
        pick("✓ Local Manuscripts Backup (.json) ထုတ်ယူပြီးပါပြီ!", "✓ Exported local manuscripts backup (.json)!")
      );
    } catch {
      setStatusMsg("⚠️ Could not read browser local storage.");
    }
  };

  return (
    <section
      id="wop-downloads"
      className="wop-section"
      aria-label="Download Center — Desktop, PWA, Fonts, Dictionaries, Templates & Voices"
    >
      <div className="wop-sec-head">
        <span className="wop-sec-kicker">
          ⬇ NEKOFOLIO DOWNLOAD CENTER · ဒေါင်းလုဒ်စင်တာ
        </span>
        <h2>
          {pick(
            "App, မြန်မာဖောင့် ၁၁ မျိုး, ဘာသာ ၅ မျိုး အဘိဓာန်, Templates နှင့် Neko Voices များ ဒေါင်းလုဒ်ရယူရန်",
            "Download Apps, 11 Myanmar Fonts, 5 Dictionaries, Templates & Voice Packs"
          )}
        </h2>
        <p>
          {lang === "my"
            ? "Web App ကို Install လုပ်သုံးနိုင်သလို macOS .dmg, မြန်မာ Unicode ဖောင့်များ (.zip), Offline အဘိဓာန်ဖိုင်များ (.tsv.gz), စာစီစာရိုက် Templates (.zip) နှင့် Neko အသံဖိုင်များကိုပါ တိုက်ရိုက်ဒေါင်းလုဒ်ရယူနိုင်ပါသည်။"
            : "Install NekoFolio as an offline app on Windows, Android, iPad, iPhone, Mac & Linux — or directly download Myanmar Unicode fonts, 5 offline dictionaries, starter writing templates, and Neko voice packs."}
        </p>
      </div>

      {statusMsg && (
        <div className="wop-dl-toast" role="status" aria-live="polite">
          {statusMsg}
        </div>
      )}

      <div className="wop-dlhub-grid">
        {/* 1. Desktop & Cross-Platform App Install */}
        <article className="wop-dlhub-card featured">
          <div className="wop-dlhub-head">
            <span className="wop-dlhub-ico">💻</span>
            <div>
              <h3>{pick("App Install & macOS Desktop (.dmg)", "Install Offline App & macOS .dmg")}</h3>
              <small>Windows · Android · iPad · iPhone · macOS · Linux</small>
            </div>
          </div>
          <p className="wop-dlhub-desc">
            {lang === "my"
              ? "macOS Apple Silicon အတွက် Native `.dmg` (Typst + Pandoc + SmolLM2 Local AI + 5 SQLite Dicts ပါဝင်) နှင့် Windows / Android / iPad / iPhone အတွက် Standalone Offline PWA Install။"
              : "Full native Apple Silicon .dmg installer (Typst + Pandoc + SmolLM2 Local AI + native SFSpeechRecognizer) plus 1-tap Offline PWA install on Windows, Android, iPad & iPhone."}
          </p>
          <div className="wop-dlhub-actions">
            <a
              href={githubReleaseUrl}
              target="_blank"
              rel="noreferrer"
              className="wop-dlhub-btn primary"
            >
              🍎 Download macOS .dmg (473 MB)
            </a>
            {canInstallPwa && (
              <button
                type="button"
                className="wop-dlhub-btn"
                onClick={onInstallPwa}
              >
                📲 {pick("Standalone App ထည့်သွင်းမည်", "Install Offline PWA")}
              </button>
            )}
            <button
              type="button"
              className="wop-dlhub-btn"
              onClick={exportLocalBackupJson}
            >
              💾 {pick("Local စာမူ Backup (.json)", "Export Local Backup (.json)")}
            </button>
          </div>
        </article>

        {/* 2. 11 Myanmar Unicode Fonts Pack */}
        <article className="wop-dlhub-card">
          <div className="wop-dlhub-head">
            <span className="wop-dlhub-ico">🔤</span>
            <div>
              <h3>{pick("မြန်မာ Unicode ဖောင့် ၁၁ မျိုး", "11 Myanmar Unicode Fonts Pack")}</h3>
              <small>Pyidaungsu · Padauk · Noto Sans/Serif · Myanmar3 (~3.4 MB)</small>
            </div>
          </div>
          <p className="wop-dlhub-desc">
            {lang === "my"
              ? "Windows, Mac, Linux နှင့် Android များတွင် သွင်းသုံးနိုင်ရန် မြန်မာ Unicode ဖောင့် ၁၁ မျိုးလုံးကို တစ်ခါတည်း `.zip` သို့မဟုတ် တစ်ဖောင့်ချင်း ဒေါင်းလုဒ်ဆွဲနိုင်ပါသည်။"
              : "Download all 11 official Myanmar Unicode fonts as a single .zip pack (generated 100% offline!) or pick individual .ttf files for Windows, Mac, or Android."}
          </p>
          <div className="wop-dlhub-actions">
            <button
              type="button"
              className="wop-dlhub-btn primary"
              disabled={busyPack !== null}
              onClick={() =>
                void downloadZipFromUrls(
                  "fonts",
                  "NekoFolio-Myanmar-Unicode-Fonts-11.zip",
                  FONT_FILES.map((f) => ({ path: `fonts/${f.file}`, zipPath: f.file }))
                )
              }
            >
              {busyPack === "fonts"
                ? "⏳ Packaging…"
                : pick("⬇ ဖောင့် ၁၁ မျိုးလုံး (.zip) ဒေါင်းမည်", "⬇ Download All 11 Fonts (.zip)")}
            </button>
          </div>
          <div className="wop-dlhub-pill-list">
            {FONT_FILES.slice(0, 6).map((f) => (
              <a
                key={f.file}
                href={withBase(`fonts/${f.file}`)}
                download={f.file}
                className="wop-dlhub-mini-pill"
              >
                ⬇ {f.label} <span>({f.size})</span>
              </a>
            ))}
          </div>
        </article>

        {/* 3. All 5 Offline Dictionaries (.tsv.gz) */}
        <article className="wop-dlhub-card">
          <div className="wop-dlhub-head">
            <span className="wop-dlhub-ico">📚</span>
            <div>
              <h3>{pick("ဘာသာ ၅ မျိုး Offline အဘိဓာန်ဖိုင်များ", "5-Language Offline Dictionary Packs")}</h3>
              <small>957,710 Total Entries · Compressed .tsv.gz</small>
            </div>
          </div>
          <p className="wop-dlhub-desc">
            {lang === "my"
              ? "Ornagai EN↔MY, Open English WordNet, ထိုင်း၊ တရုတ်၊ ဂျပန် အဘိဓာန် ၅ မျိုးလုံးကို Browser ထဲ အလိုအလျောက် သိမ်းပြီးသားဖြစ်သလို သီးသန့်ဖိုင်အဖြစ်လည်း ဒေါင်းလုဒ်ယူနိုင်ပါသည်။"
              : "Already auto-cached inside NekoFolio Web App — and also available as direct compressed .tsv.gz open-data packs for offline study or research."}
          </p>
          <div className="wop-dlhub-pill-list">
            {DICT_FILES.map((d) => (
              <a
                key={d.file}
                href={withBase(`offline-data/${d.file}`)}
                download={d.file}
                className="wop-dlhub-mini-pill"
              >
                {d.flag} {d.label} <span>({d.entries} · {d.size})</span>
              </a>
            ))}
          </div>
        </article>

        {/* 4. Starter Templates & Neko Voices */}
        <article className="wop-dlhub-card">
          <div className="wop-dlhub-head">
            <span className="wop-dlhub-ico">📝</span>
            <div>
              <h3>{pick("စာစီစာရိုက် Templates & Neko Voice Pack", "Starter Templates & 14 Neko Voices")}</h3>
              <small>6 Bilingual Templates (.zip) · 14 Normalized Neko Clips (.mp3)</small>
            </div>
          </div>
          <p className="wop-dlhub-desc">
            {lang === "my"
              ? "ဝတ္ထု၊ သုတေသန (IMRaD), ဘွဲ့ယူကျမ်း (Thesis), Business Proposal, မြန်မာ-အင်္ဂလိပ် ဆောင်းပါး Templates ၆ မျိုးနှင့် ချစ်စရာ Neko အသံဖိုင် ၁၄ မျိုးကို တိုက်ရိုက်ဒေါင်းလုဒ်ယူနိုင်ပါသည်။"
              : "Grab 6 ready-to-edit bilingual Markdown templates (Novel, IMRaD Research, Thesis, Essay, Proposal, Minutes) and all 14 cozy Neko desk companion voice clips."}
          </p>
          <div className="wop-dlhub-actions">
            <button
              type="button"
              className="wop-dlhub-btn primary"
              disabled={busyPack !== null}
              onClick={() => void downloadTemplatesZip()}
            >
              {busyPack === "templates"
                ? "⏳ Packaging…"
                : pick("📝 Templates ၆ မျိုး (.zip) ဒေါင်းမည်", "📝 Download 6 Templates (.zip)")}
            </button>
            <button
              type="button"
              className="wop-dlhub-btn"
              disabled={busyPack !== null}
              onClick={() =>
                void downloadZipFromUrls(
                  "neko",
                  "NekoFolio-14-Neko-Voices.zip",
                  NEKO_FILES.map((f) => ({ path: `sounds/neko/${f}`, zipPath: f }))
                )
              }
            >
              {busyPack === "neko"
                ? "⏳ Packaging…"
                : pick("🐱 Neko အသံ ၁၄ မျိုး (.zip)", "🐱 Download 14 Neko Voices (.zip)")}
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
