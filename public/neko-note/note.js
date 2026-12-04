/**
 * Neko Note — Standalone iPad & Offline PWA Studio (v1.0.0-nightly)
 * - Rich Formatting + Interactive Checklists + Live Progress Bar
 * - Apple Pencil / Touch Freehand Sketch Canvas (pressure-aware PointerEvents)
 * - [[Wiki-Links]] & Automatic Backlinks
 * - AES-256-GCM Per-Note PIN Lock (PBKDF2-SHA-256 120,000 iterations)
 * - 5 Smart Bilingual Templates, Revision Snapshots, Soft-Delete Trash, Archive
 * - 100% compatible .nekonote.json v1/v2 import/export
 */

const STORAGE_KEY = "neko-note-studio-v2";
const PREFS_KEY = "neko-note-prefs-v2";

const DEFAULT_FOLDERS = ["General", "Ideas", "Projects", "Study", "Reading Quotes", "Personal"];

const CARD_COLORS = [
  { id: "default", hex: "#94a3b8", label: "Paper" },
  { id: "sakura", hex: "#ec4899", label: "Sakura" },
  { id: "gold", hex: "#f59e0b", label: "Gold" },
  { id: "matcha", hex: "#10b981", label: "Matcha" },
  { id: "sky", hex: "#0ea5e9", label: "Sky" },
  { id: "lavender", hex: "#8b5cf6", label: "Lavender" },
];

const THEMES = [
  { id: "sakura", label: "🌸 Sakura" },
  { id: "warm", label: "📜 Warm Cream" },
  { id: "matcha", label: "🍵 Matcha" },
  { id: "sky", label: "☁️ Sky" },
  { id: "night", label: "🌙 Midnight" },
];

const INK_COLORS = ["#18181b", "#db2777", "#0f766e", "#2563eb", "#d97706", "#7c3aed", "#dc2626", "#ffffff"];

const TEMPLATES = [
  {
    id: "daily",
    icon: "☀️",
    name: "Daily Journal · နေ့စဉ်ဒိုင်ယာရီ",
    title: "Daily Journal · နေ့စဉ်မှတ်တမ်း",
    folder: "Personal",
    color: "gold",
    tags: ["daily", "journal"],
    content: "☀️ ယနေ့ အဓိကရည်မှန်းချက် (Top 3 Priorities)\n- [ ] Priority 1\n- [ ] Priority 2\n- [ ] Priority 3\n\n💭 မှတ်သားဖွယ်ရာ:\n- Linked: [[Welcome to Neko Note · မှတ်စုစာအုပ်]]",
  },
  {
    id: "cornell",
    icon: "🎓",
    name: "Cornell Study Notes · စာလေ့လာမှတ်စု",
    title: "Study Notes · သင်ခန်းစာမှတ်စု",
    folder: "Study",
    color: "sky",
    tags: ["study", "cornell"],
    content: "📚 ဘာသာရပ် / ခေါင်းစဉ်:\n\n🔑 အဓိကမေးခွန်းများ (Key Cues):\n- \n\n📝 အသေးစိတ်မှတ်စု:\n- \n\n✨ အနှစ်ချုပ် (Summary):\n- ",
  },
  {
    id: "meeting",
    icon: "🤝",
    name: "Meeting Minutes · အစည်းအဝေးမှတ်တမ်း",
    title: "Meeting Notes · အစည်းအဝေး",
    folder: "Projects",
    color: "matcha",
    tags: ["meeting", "work"],
    content: "🤝 Attendees & Goal:\n- \n\n📌 Discussion:\n- \n\n✅ Action Items:\n- [ ] Action 1\n- [ ] Action 2",
  },
  {
    id: "book",
    icon: "📖",
    name: "Book Quote & Review · စာအုပ်မှတ်စု",
    title: "Book Notes · စာအုပ်မှတ်စု",
    folder: "Reading Quotes",
    color: "lavender",
    tags: ["book", "quote"],
    content: "📖 Title & Author:\n- \n\n💬 Favorite Quotes:\n\"\"\n\n💡 Reflections:\n- ",
  },
  {
    id: "checklist",
    icon: "✅",
    name: "Task Checklist · လုပ်ဆောင်ရန်စာရင်း",
    title: "Checklist · လုပ်ဆောင်ရန်",
    folder: "General",
    color: "sakura",
    tags: ["todo"],
    content: "- [ ] First task\n- [ ] Second task\n- [ ] Third task",
  },
];

let state = loadState();
let prefs = loadPrefs();
let activeFilter = "all"; // all | pinned | checklists | sketches | locked | archive | trash | folder:X | tag:X
let searchQuery = "";
let activeNoteId = state.notes.find((n) => !n.trashedAt && !n.archived)?.id || null;
let sketchOpen = false;
const sessionPins = new Map();

// Sketch Canvas Runtime
let sketchTool = "pen";
let sketchColor = "#18181b";
let sketchWidth = 6;
let sketchStrokes = [];
let sketchBaseImg = null;
let drawing = false;
let activeStroke = null;

function seedNotes() {
  const now = Date.now();
  return [
    {
      id: "note-welcome-ipad",
      title: "Welcome to Neko Note · မှတ်စုစာအုပ်",
      content:
        "- [x] 100% Free, Open-Source & Offline-First (အခမဲ့ · အင်တာနက်မလို)\n- [x] iPad Split-View + Apple Pencil Sketch Pad (🎨 Split Sketch နှိပ်ကြည့်ပါ)\n- [x] [[Wiki-Links]] & Backlinks (အောက်မှ ချိတ်ဆက်မှတ်စုကို နှိပ်နိုင်)\n- [ ] Per-Note AES-256-GCM PIN Lock (🔒 လျှို့ဝှက်မှတ်စု လော့ခ်ချရန်)\n- [ ] Export/Import .nekonote.json across Android Phone, Tablet & Desktop!\n\nစမ်းကြည့်ရန် → [[iPad & Study Ideas]] ကို နှိပ်ပါ။",
      contentHtml: "",
      folder: "General",
      tags: ["welcome", "nightly", "ipad"],
      color: "sakura",
      pinned: true,
      archived: false,
      trashedAt: 0,
      dueDate: "2026-12-05",
      sketchDataUrl: "",
      locked: false,
      encryptedPayload: "",
      revisions: [],
      createdAt: now - 60000,
      updatedAt: now,
    },
    {
      id: "note-ipad-ideas",
      title: "iPad & Study Ideas",
      content:
        "💡 Apple Pencil & Touch Sketching:\nTap '🎨 Split Sketch' in the top bar to write notes on the left and sketch diagrams or handwritten Myanmar notes on the right simultaneously!\n\nLinked back to [[Welcome to Neko Note · မှတ်စုစာအုပ်]].",
      contentHtml: "",
      folder: "Study",
      tags: ["ideas", "backlinks"],
      color: "matcha",
      pinned: false,
      archived: false,
      trashedAt: 0,
      dueDate: "",
      sketchDataUrl: "",
      locked: false,
      encryptedPayload: "",
      revisions: [],
      createdAt: now - 120000,
      updatedAt: now - 30000,
    },
  ];
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.notes) && parsed.notes.length) return parsed;
    }
  } catch { /* ignore */ }
  return { schema: "nekonote-v2", folders: [...DEFAULT_FOLDERS], notes: seedNotes() };
}

function publishNoteHandoff() {
  try {
    const active = (state.notes || []).find((n) => n.id === state.activeNoteId);
    if (!active || active.locked) return;
    const entry = {
      app: "NekoNote",
      title: active.title || "Untitled Note",
      cursor: `${active.folder || "General"} · ${(active.content || "").trim().split(/\s+/).filter(Boolean).length} words`,
      device: /iPad|iPhone/i.test(navigator.userAgent) ? "iPad / iOS" : "Web / Device",
      excerpt: (active.content || "").replace(/\s+/g, " ").trim().slice(0, 120),
      updatedAt: new Date().toLocaleTimeString(),
      launchHref: "../neko-note/",
    };
    const raw = localStorage.getItem("neko-connect-handoff-v1");
    const list = raw ? JSON.parse(raw) : [];
    const next = [entry, ...list.filter((it) => it.app !== "NekoNote")].slice(0, 12);
    localStorage.setItem("neko-connect-handoff-v1", JSON.stringify(next));
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("neko-connect-bus-v1");
      ch.postMessage({ kind: "handoff", fromDevice: "Neko Note", fromDeviceId: "neko-note-tab", ...entry });
      ch.close();
    }
  } catch { /* quota / private mode */ }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    publishNoteHandoff();
  } catch { /* quota */ }
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { theme: "sakura", fontSize: 16, gridView: false, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { theme: "sakura", fontSize: 16, gridView: false };
}

function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}

function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 2600);
}

// ==================== AES-256-GCM NOTE LOCK CRYPTO ====================

function toB64(bytes) {
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function fromB64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveAesKey(pin, salt) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptNoteContent(pin, content, contentHtml) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(pin, salt);
  const data = new TextEncoder().encode(JSON.stringify({ content, contentHtml }));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data));
  return JSON.stringify({ v: 1, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) });
}

async function decryptNoteContent(pin, payloadStr) {
  try {
    const obj = JSON.parse(payloadStr);
    const key = await deriveAesKey(pin, fromB64(obj.salt));
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(obj.iv) }, key, fromB64(obj.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}

// ==================== HELPERS ====================

function currentNote() {
  return state.notes.find((n) => n.id === activeNoteId) || null;
}

function allFolders() {
  const set = new Set([...DEFAULT_FOLDERS, ...(state.folders || [])]);
  for (const n of state.notes) if (!n.trashedAt && n.folder) set.add(n.folder);
  return Array.from(set);
}

function allTags() {
  const set = new Set();
  for (const n of state.notes) {
    if (!n.trashedAt) (n.tags || []).forEach((t) => set.add(t));
  }
  return Array.from(set).sort();
}

function extractWikiLinks(text) {
  const rx = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  const out = new Set();
  let m;
  while ((m = rx.exec(text || "")) !== null) {
    const t = m[1].trim();
    if (t) out.add(t);
  }
  return Array.from(out);
}

function getChecklistLines(text) {
  const lines = (text || "").split("\n");
  const tasks = [];
  lines.forEach((line, idx) => {
    const m = /^(\s*[-*]\s*\[)([ xX])(\]\s*)(.*)$/.exec(line);
    if (m) tasks.push({ idx, checked: m[2].toLowerCase() === "x", text: m[4] });
  });
  return tasks;
}

function countWords(text) {
  const t = (text || "").trim();
  return t ? t.split(/\s+/).length : 0;
}

function sortNotes() {
  state.notes.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || 0) - (a.updatedAt || 0));
}

function createNote(opts = {}) {
  const now = Date.now();
  const folder = opts.folder || (activeFilter.startsWith("folder:") ? activeFilter.slice(7) : "General");
  const note = {
    id: `note-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title: opts.title || "မှတ်စုအသစ် · New Note",
    content: opts.content || "",
    contentHtml: "",
    folder,
    tags: [...(opts.tags || [])],
    color: opts.color || "sakura",
    pinned: false,
    archived: false,
    trashedAt: 0,
    dueDate: "",
    sketchDataUrl: "",
    locked: false,
    encryptedPayload: "",
    revisions: [],
    createdAt: now,
    updatedAt: now,
  };
  state.notes.unshift(note);
  sortNotes();
  saveState();
  selectNote(note.id);
}

function saveRevisionSnapshot(note) {
  if (!note || note.locked) return;
  note.revisions = note.revisions || [];
  const top = note.revisions[0];
  if (top && top.content === note.content && top.title === note.title) return;
  note.revisions.unshift({
    timestamp: Date.now(),
    title: note.title,
    preview: (note.content || "").replace(/\s+/g, " ").trim().slice(0, 80),
    content: note.content,
    contentHtml: note.contentHtml || "",
  });
  if (note.revisions.length > 15) note.revisions.length = 15;
  saveState();
}

function selectNote(id) {
  activeNoteId = id;
  document.getElementById("workspaceGrid")?.classList.add("mobile-editor-open");
  document.getElementById("workspaceGrid")?.classList.remove("mobile-sidebar-open");
  renderAll();
  if (sketchOpen) loadSketchForCurrentNote();
}

// ==================== RENDERING ====================

function applyPrefs() {
  document.body.dataset.theme = prefs.theme || "sakura";
  document.documentElement.style.setProperty("--editor-font-size", `${prefs.fontSize || 16}px`);
  const slider = document.getElementById("fontSizeSlider");
  const lbl = document.getElementById("fontSizeLabel");
  if (slider) slider.value = String(prefs.fontSize || 16);
  if (lbl) lbl.textContent = `${prefs.fontSize || 16}px`;
}

function renderSidebar() {
  const smartNav = document.getElementById("smartViewsNav");
  if (smartNav) {
    const items = [
      ["all", "📝 All Notes", state.notes.filter((n) => !n.trashedAt && !n.archived).length],
      ["pinned", "📌 Pinned", state.notes.filter((n) => !n.trashedAt && n.pinned).length],
      ["checklists", "✅ Tasks", state.notes.filter((n) => !n.trashedAt && !n.locked && getChecklistLines(n.content).length > 0).length],
      ["sketches", "🎨 Sketches", state.notes.filter((n) => !n.trashedAt && n.sketchDataUrl).length],
      ["locked", "🔒 Locked", state.notes.filter((n) => !n.trashedAt && n.locked).length],
      ["archive", "📦 Archive", state.notes.filter((n) => !n.trashedAt && n.archived).length],
      ["trash", "🗑️ Trash", state.notes.filter((n) => n.trashedAt).length],
    ];
    smartNav.innerHTML = "";
    for (const [key, label, count] of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `rail-btn ${activeFilter === key ? "is-active" : ""}`;
      b.innerHTML = `<span>${label}</span><span class="rail-count">${count}</span>`;
      b.addEventListener("click", () => { activeFilter = key; renderAll(); });
      smartNav.appendChild(b);
    }
  }

  const foldersNav = document.getElementById("foldersNav");
  if (foldersNav) {
    foldersNav.innerHTML = "";
    for (const f of allFolders()) {
      const fk = `folder:${f}`;
      const count = state.notes.filter((n) => !n.trashedAt && !n.archived && n.folder === f).length;
      const b = document.createElement("button");
      b.type = "button";
      b.className = `rail-btn ${activeFilter === fk ? "is-active" : ""}`;
      b.innerHTML = `<span>📁 ${f}</span><span class="rail-count">${count}</span>`;
      b.addEventListener("click", () => { activeFilter = fk; renderAll(); });
      foldersNav.appendChild(b);
    }
  }

  const tagsNav = document.getElementById("tagsNav");
  if (tagsNav) {
    tagsNav.innerHTML = "";
    for (const t of allTags()) {
      const tk = `tag:${t}`;
      const b = document.createElement("button");
      b.type = "button";
      b.className = `tag-chip ${activeFilter === tk ? "is-active" : ""}`;
      b.textContent = `#${t}`;
      b.addEventListener("click", () => {
        activeFilter = activeFilter === tk ? "all" : tk;
        renderAll();
      });
      tagsNav.appendChild(b);
    }
  }
}

function getVisibleNotes() {
  const q = searchQuery.trim().toLowerCase();
  return state.notes.filter((n) => {
    const pass =
      activeFilter === "trash"
        ? Boolean(n.trashedAt)
        : activeFilter === "archive"
          ? Boolean(n.archived && !n.trashedAt)
          : n.trashedAt || n.archived
            ? false
            : activeFilter === "pinned"
              ? Boolean(n.pinned)
              : activeFilter === "checklists"
                ? !n.locked && getChecklistLines(n.content).length > 0
                : activeFilter === "sketches"
                  ? Boolean(n.sketchDataUrl)
                  : activeFilter === "locked"
                    ? Boolean(n.locked)
                    : activeFilter.startsWith("folder:")
                      ? n.folder === activeFilter.slice(7)
                      : activeFilter.startsWith("tag:")
                        ? (n.tags || []).includes(activeFilter.slice(4))
                        : true;
    if (!pass) return false;
    if (!q) return true;
    const hay = n.locked
      ? `${n.title} ${n.folder} ${(n.tags || []).join(" ")}`.toLowerCase()
      : `${n.title} ${n.content} ${n.folder} ${(n.tags || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderNotesList() {
  const host = document.getElementById("notesListContainer");
  if (!host) return;
  host.classList.toggle("is-grid", Boolean(prefs.gridView));
  host.innerHTML = "";

  const list = getVisibleNotes();
  if (!list.length) {
    host.innerHTML = `<p class="muted-small" style="padding:1.5rem;text-align:center;">📝 No notes here · မှတ်စု မရှိသေးပါ</p>`;
    return;
  }

  for (const n of list) {
    const card = document.createElement("article");
    card.className = `note-card ${n.id === activeNoteId ? "is-selected" : ""}`;
    card.dataset.color = n.color || "default";
    const tasks = n.locked ? [] : getChecklistLines(n.content);
    const done = tasks.filter((t) => t.checked).length;
    const preview = n.locked ? "🔒 AES-256-GCM Encrypted Note" : (n.content || "(Empty note)");
    const prefix = `${n.pinned ? "📌 " : ""}${n.locked ? "🔒 " : ""}`;
    const badges = [
      `📁 ${n.folder}`,
      tasks.length ? `✅ ${done}/${tasks.length}` : "",
      n.sketchDataUrl ? "🎨" : "",
      n.dueDate ? `⏰ ${n.dueDate}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    card.innerHTML = `
      <h4>${escapeHtml(prefix + n.title)}</h4>
      <p>${escapeHtml(preview)}</p>
      <div class="note-card-meta">${escapeHtml(badges)}</div>
    `;
    card.addEventListener("click", () => {
      if (n.trashedAt) {
        if (confirm(`Restore "${n.title}" from Trash? (Cancel to delete permanently)`)) {
          n.trashedAt = 0;
          n.updatedAt = Date.now();
          sortNotes();
          saveState();
          toast("♻️ Restored note");
        } else if (confirm("Permanently delete this note forever?")) {
          state.notes = state.notes.filter((x) => x.id !== n.id);
          saveState();
          toast("Deleted forever");
        }
        renderAll();
      } else {
        selectNote(n.id);
      }
    });
    host.appendChild(card);
  }
}

function renderEditor() {
  const note = currentNote();
  const emptyEl = document.getElementById("editorEmpty");
  const activeEl = document.getElementById("editorActive");
  if (!note) {
    if (emptyEl) emptyEl.hidden = false;
    if (activeEl) activeEl.hidden = true;
    return;
  }
  if (emptyEl) emptyEl.hidden = true;
  if (activeEl) activeEl.hidden = false;

  // Folder select
  const fSel = document.getElementById("folderSelect");
  if (fSel) {
    fSel.innerHTML = allFolders()
      .map((f) => `<option value="${escapeHtml(f)}" ${f === note.folder ? "selected" : ""}>📁 ${escapeHtml(f)}</option>`)
      .join("");
  }

  // Color dots
  const dots = document.getElementById("noteColorDots");
  if (dots) {
    dots.innerHTML = "";
    for (const c of CARD_COLORS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `color-dot ${note.color === c.id ? "is-active" : ""}`;
      b.style.background = c.hex;
      b.title = c.label;
      b.addEventListener("click", () => {
        note.color = c.id;
        saveState();
        renderAll();
      });
      dots.appendChild(b);
    }
  }

  const titleEl = document.getElementById("noteTitleInput");
  if (titleEl && document.activeElement !== titleEl) titleEl.value = note.title;

  const dueEl = document.getElementById("dueDateInput");
  if (dueEl) dueEl.value = note.dueDate || "";

  const wcEl = document.getElementById("wordCountBadge");
  if (wcEl) wcEl.textContent = note.locked ? "🔒 Locked" : `${countWords(note.content)} words`;

  const pinBtn = document.getElementById("pinNoteBtn");
  if (pinBtn) pinBtn.textContent = note.pinned ? "📌" : "📍";

  const lockBtn = document.getElementById("lockNoteBtn");
  if (lockBtn) lockBtn.textContent = note.locked ? "🔓" : "🔒";

  // Tags
  const tagsEl = document.getElementById("activeNoteTags");
  if (tagsEl) {
    tagsEl.innerHTML = "";
    for (const t of note.tags || []) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tag-chip";
      chip.textContent = `#${t} ×`;
      chip.title = "Remove tag";
      chip.addEventListener("click", () => {
        note.tags = (note.tags || []).filter((x) => x !== t);
        saveState();
        renderAll();
      });
      tagsEl.appendChild(chip);
    }
  }

  // Locked vs Editable Body
  const lockedPanel = document.getElementById("lockedPanel");
  const bodyEl = document.getElementById("noteBodyEditor");
  const chkWidget = document.getElementById("checklistWidget");
  const thumbCard = document.getElementById("sketchThumbCard");
  const linksPanel = document.getElementById("linksPanel");

  if (note.locked) {
    if (lockedPanel) lockedPanel.hidden = false;
    if (bodyEl) bodyEl.hidden = true;
    if (chkWidget) chkWidget.hidden = true;
    if (thumbCard) thumbCard.hidden = true;
    if (linksPanel) linksPanel.hidden = true;
    return;
  }

  if (lockedPanel) lockedPanel.hidden = true;
  if (bodyEl) {
    bodyEl.hidden = false;
    if (document.activeElement !== bodyEl) {
      if (note.contentHtml) bodyEl.innerHTML = note.contentHtml;
      else bodyEl.textContent = note.content || "";
    }
  }

  // Interactive Checklist Progress Widget
  const tasks = getChecklistLines(note.content);
  if (chkWidget && tasks.length) {
    chkWidget.hidden = false;
    const done = tasks.filter((t) => t.checked).length;
    const pct = Math.round((done / tasks.length) * 100);
    document.getElementById("checklistSummary").textContent = `✅ Tasks: ${done}/${tasks.length} (${pct}%)`;
    document.getElementById("checklistBarFill").style.width = `${pct}%`;
    const listBox = document.getElementById("checklistItemsList");
    listBox.innerHTML = "";
    for (const t of tasks) {
      const row = document.createElement("label");
      row.className = `chk-row ${t.checked ? "is-done" : ""}`;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = t.checked;
      cb.addEventListener("change", () => {
        const lines = (note.content || "").split("\n");
        lines[t.idx] = lines[t.idx].replace(/^(\s*[-*]\s*\[)[ xX](\])/, `$1${cb.checked ? "x" : " "}$2`);
        note.content = lines.join("\n");
        note.contentHtml = "";
        note.updatedAt = Date.now();
        saveState();
        renderAll();
      });
      const sp = document.createElement("span");
      sp.textContent = t.text;
      row.append(cb, sp);
      listBox.appendChild(row);
    }
  } else if (chkWidget) {
    chkWidget.hidden = true;
  }

  // Sketch thumbnail
  if (thumbCard) {
    if (note.sketchDataUrl && !sketchOpen) {
      thumbCard.hidden = false;
      document.getElementById("sketchThumbImg").src = note.sketchDataUrl;
    } else {
      thumbCard.hidden = true;
    }
  }

  // Wiki-Links & Backlinks
  const outgoing = extractWikiLinks(note.content);
  const key = (note.title || "").trim().toLowerCase();
  const backlinks = state.notes.filter(
    (other) => other.id !== note.id && !other.trashedAt && !other.locked && extractWikiLinks(other.content).some((l) => l.toLowerCase() === key)
  );
  if (linksPanel && (outgoing.length || backlinks.length)) {
    linksPanel.hidden = false;
    const outRow = document.getElementById("outgoingLinksRow");
    const backRow = document.getElementById("backlinksRow");
    outRow.innerHTML = "";
    backRow.innerHTML = "";
    for (const targetTitle of outgoing) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tag-chip";
      b.textContent = `→ [[${targetTitle}]]`;
      b.addEventListener("click", () => {
        const found = state.notes.find((x) => !x.trashedAt && x.title.toLowerCase() === targetTitle.toLowerCase());
        if (found) selectNote(found.id);
        else createNote({ title: targetTitle, content: `Linked from [[${note.title}]]\n\n` });
      });
      outRow.appendChild(b);
    }
    for (const bl of backlinks) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tag-chip";
      b.textContent = `↩ Backlink: ${bl.title}`;
      b.addEventListener("click", () => selectNote(bl.id));
      backRow.appendChild(b);
    }
  } else if (linksPanel) {
    linksPanel.hidden = true;
  }
}

function renderAll() {
  renderSidebar();
  renderNotesList();
  renderEditor();
}

// ==================== APPLE PENCIL / TOUCH SKETCH CANVAS ====================

function resizeSketchCanvas() {
  const canvas = document.getElementById("sketchCanvas");
  const stage = canvas?.parentElement;
  if (!canvas || !stage) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(300, stage.clientWidth);
  const h = Math.max(260, stage.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redrawSketch();
}

function loadSketchForCurrentNote() {
  sketchStrokes = [];
  sketchBaseImg = null;
  const note = currentNote();
  if (note?.sketchDataUrl) {
    const img = new Image();
    img.onload = () => {
      sketchBaseImg = img;
      resizeSketchCanvas();
    };
    img.src = note.sketchDataUrl;
  } else {
    resizeSketchCanvas();
  }
}

function redrawSketch() {
  const canvas = document.getElementById("sketchCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth || 300;
  const h = canvas.clientHeight || 260;
  const isNight = prefs.theme === "night";
  const paper = isNight ? "#182032" : "#fffdf9";

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  // Subtle dot grid
  ctx.fillStyle = isNight ? "rgba(255,255,255,0.1)" : "rgba(100,116,139,0.18)";
  for (let y = 24; y < h; y += 24) {
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (sketchBaseImg) {
    ctx.drawImage(sketchBaseImg, 0, 0, w, h);
  }

  for (const s of sketchStrokes) {
    if (s.points.length < 2) continue;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = s.tool === "eraser" ? paper : s.color;
    ctx.globalAlpha = s.tool === "highlighter" ? 0.35 : 1;
    ctx.lineWidth = s.tool === "highlighter" ? s.width * 2.5 : s.tool === "eraser" ? s.width * 3.2 : s.width;
    ctx.beginPath();
    ctx.moveTo(s.points[0].x, s.points[0].y);
    for (let i = 1; i < s.points.length; i++) {
      ctx.lineTo(s.points[i].x, s.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function initSketchCanvas() {
  const canvas = document.getElementById("sketchCanvas");
  if (!canvas) return;

  const palette = document.getElementById("inkPalette");
  if (palette) {
    for (const hex of INK_COLORS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `ink-swatch ${hex === sketchColor ? "is-active" : ""}`;
      b.style.background = hex;
      b.addEventListener("click", () => {
        sketchColor = hex;
        if (sketchTool === "eraser") sketchTool = "pen";
        palette.querySelectorAll(".ink-swatch").forEach((x) => x.classList.toggle("is-active", x === b));
      });
      palette.appendChild(b);
    }
  }

  const getPt = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure || 0.5 };
  };

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    drawing = true;
    const pt = getPt(e);
    const pressureScale = e.pointerType === "pen" && pt.p > 0 ? 0.55 + pt.p * 0.9 : 1;
    activeStroke = {
      tool: sketchTool,
      color: sketchColor,
      width: sketchWidth * pressureScale,
      points: [pt],
    };
    sketchStrokes.push(activeStroke);
    redrawSketch();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drawing || !activeStroke) return;
    activeStroke.points.push(getPt(e));
    redrawSketch();
  });

  const endDraw = () => {
    drawing = false;
    activeStroke = null;
  };
  canvas.addEventListener("pointerup", endDraw);
  canvas.addEventListener("pointercancel", endDraw);

  document.querySelectorAll("[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sketchTool = btn.dataset.tool;
      document.querySelectorAll("[data-tool]").forEach((x) => x.classList.toggle("is-active", x === btn));
    });
  });

  document.getElementById("nibSizeSelect")?.addEventListener("change", (e) => {
    sketchWidth = Number(e.target.value) || 6;
  });

  document.getElementById("sketchUndoBtn")?.addEventListener("click", () => {
    sketchStrokes.pop();
    redrawSketch();
  });

  document.getElementById("sketchClearBtn")?.addEventListener("click", () => {
    sketchStrokes = [];
    sketchBaseImg = null;
    redrawSketch();
  });

  document.getElementById("sketchSaveBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    note.sketchDataUrl = canvas.toDataURL("image/png");
    note.updatedAt = Date.now();
    saveState();
    renderAll();
    toast("🎨 Sketch saved to note!");
  });

  window.addEventListener("resize", () => {
    if (sketchOpen) resizeSketchCanvas();
  });
}

// ==================== DIALOG SAFARI FALLBACK & DOWNLOADS ====================

function attachDialogFallback(dialog) {
  if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ==================== BOOT ====================

function boot() {
  applyPrefs();
  initSketchCanvas();

  const tplDialog = document.getElementById("templatesDialog");
  const histDialog = document.getElementById("historyDialog");
  const setDialog = document.getElementById("settingsDialog");
  [tplDialog, histDialog, setDialog].forEach(attachDialogFallback);

  // Sidebar & Mobile toggles
  document.getElementById("toggleSidebarBtn")?.addEventListener("click", () => {
    const grid = document.getElementById("workspaceGrid");
    if (window.innerWidth <= 720) grid.classList.toggle("mobile-sidebar-open");
    else grid.classList.toggle("sidebar-collapsed");
  });
  document.getElementById("mobileBackBtn")?.addEventListener("click", () => {
    document.getElementById("workspaceGrid")?.classList.remove("mobile-editor-open");
  });

  // Top Actions
  document.getElementById("newNoteBtn")?.addEventListener("click", () => createNote());

  document.getElementById("templatesBtn")?.addEventListener("click", () => {
    const box = document.getElementById("templatesList");
    box.innerHTML = "";
    for (const tpl of TEMPLATES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tpl-item";
      b.innerHTML = `<span>${tpl.icon} ${escapeHtml(tpl.name)}</span><span>Use →</span>`;
      b.addEventListener("click", () => {
        createNote({ title: tpl.title, content: tpl.content, folder: tpl.folder, color: tpl.color, tags: tpl.tags });
        tplDialog?.close();
      });
      box.appendChild(b);
    }
    tplDialog?.showModal();
  });

  const toggleSketch = () => {
    sketchOpen = !sketchOpen;
    document.getElementById("sketchColumn").hidden = !sketchOpen;
    document.getElementById("editorSplit").classList.toggle("has-sketch", sketchOpen);
    document.getElementById("toggleSketchBtn").setAttribute("aria-pressed", String(sketchOpen));
    renderEditor();
    if (sketchOpen) requestAnimationFrame(() => loadSketchForCurrentNote());
  };
  document.getElementById("toggleSketchBtn")?.addEventListener("click", toggleSketch);
  document.getElementById("editSketchFromThumbBtn")?.addEventListener("click", () => {
    if (!sketchOpen) toggleSketch();
  });

  // Voice Dictation (Web Speech API where supported)
  document.getElementById("voiceBtn")?.addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast("🎙️ Use iPadOS / OS keyboard dictation microphone button!");
      return;
    }
    const rec = new SR();
    rec.lang = "my-MM";
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript;
      const note = currentNote();
      if (spoken && note && !note.locked) {
        note.content = `${note.content}\n${spoken}`.trim();
        note.contentHtml = "";
        note.updatedAt = Date.now();
        saveState();
        renderAll();
        toast("🎙️ Added voice text");
      }
    };
    rec.start();
    toast("🎙️ Listening…");
  });

  // Settings modal
  document.getElementById("settingsBtn")?.addEventListener("click", () => {
    const tp = document.getElementById("themePicker");
    tp.innerHTML = "";
    for (const t of THEMES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `btn ${prefs.theme === t.id ? "btn-primary" : "btn-soft"}`;
      b.textContent = t.label;
      b.addEventListener("click", () => {
        prefs.theme = t.id;
        savePrefs();
        applyPrefs();
        if (sketchOpen) redrawSketch();
        setDialog?.close();
      });
      tp.appendChild(b);
    }
    setDialog?.showModal();
  });

  document.getElementById("fontSizeSlider")?.addEventListener("input", (e) => {
    prefs.fontSize = Number(e.target.value) || 16;
    savePrefs();
    applyPrefs();
  });

  // Search & View mode
  document.getElementById("searchInput")?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    renderNotesList();
  });
  document.getElementById("viewModeBtn")?.addEventListener("click", () => {
    prefs.gridView = !prefs.gridView;
    savePrefs();
    renderNotesList();
  });

  // Folders & Backup
  document.getElementById("addFolderBtn")?.addEventListener("click", () => {
    const name = prompt("New folder name (e.g. Research, Work):");
    if (name && name.trim()) {
      state.folders = Array.from(new Set([...(state.folders || []), name.trim()]));
      saveState();
      renderAll();
    }
  });

  document.getElementById("exportVaultBtn")?.addEventListener("click", () => {
    downloadFile(
      `nekonote-backup-${new Date().toISOString().slice(0, 10)}.nekonote.json`,
      JSON.stringify({ schema: "nekonote-v2", exportedAt: new Date().toISOString(), ...state }, null, 2),
      "application/json;charset=utf-8"
    );
    toast("⬇️ Exported .nekonote.json backup!");
  });

  document.getElementById("importVaultBtn")?.addEventListener("click", () => {
    document.getElementById("importFileInput")?.click();
  });

  document.getElementById("importFileInput")?.addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    try {
      if (text.trimStart().startsWith("{") && text.includes('"notes"')) {
        const parsed = JSON.parse(text);
        const existing = new Set(state.notes.map((n) => n.id));
        let count = 0;
        for (const item of parsed.notes || []) {
          const id = existing.has(item.id) ? `${item.id}-imp-${count}` : item.id;
          existing.add(id);
          state.notes.unshift({ ...item, id });
          count++;
        }
        sortNotes();
        saveState();
        renderAll();
        toast(`📥 Imported ${count} notes!`);
      } else {
        createNote({ title: f.name.replace(/\.(md|txt)$/i, ""), content: text });
        toast(`📥 Imported ${f.name}`);
      }
    } catch {
      toast("Could not parse imported file");
    }
    e.target.value = "";
  });

  // Editor live syncing
  document.getElementById("noteTitleInput")?.addEventListener("input", (e) => {
    const note = currentNote();
    if (!note) return;
    note.title = e.target.value;
    note.updatedAt = Date.now();
    saveState();
    renderNotesList();
  });

  document.getElementById("noteBodyEditor")?.addEventListener("input", (e) => {
    const note = currentNote();
    if (!note || note.locked) return;
    note.content = e.target.innerText || "";
    note.contentHtml = e.target.innerHTML || "";
    note.updatedAt = Date.now();
    saveState();
    document.getElementById("wordCountBadge").textContent = `${countWords(note.content)} words`;
    renderNotesList();
  });

  document.getElementById("folderSelect")?.addEventListener("change", (e) => {
    const note = currentNote();
    if (!note) return;
    note.folder = e.target.value;
    saveState();
    renderAll();
  });

  document.getElementById("dueDateInput")?.addEventListener("change", (e) => {
    const note = currentNote();
    if (!note) return;
    note.dueDate = e.target.value;
    saveState();
    renderNotesList();
  });

  document.getElementById("tagAddInput")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const val = e.target.value.trim().replace(/^#/, "");
    const note = currentNote();
    if (val && note) {
      note.tags = Array.from(new Set([...(note.tags || []), val]));
      e.target.value = "";
      saveState();
      renderAll();
    }
  });

  // Meta toolbar buttons
  document.getElementById("pinNoteBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    note.pinned = !note.pinned;
    sortNotes();
    saveState();
    renderAll();
  });

  const handleLockToggle = async () => {
    const note = currentNote();
    if (!note) return;
    if (note.locked) {
      const pin = prompt("Enter PIN to unlock this note:");
      if (!pin) return;
      const dec = await decryptNoteContent(pin, note.encryptedPayload);
      if (!dec) { toast("❌ Incorrect PIN"); return; }
      note.content = dec.content;
      note.contentHtml = dec.contentHtml || "";
      note.locked = false;
      note.encryptedPayload = "";
      sessionPins.delete(note.id);
      saveState();
      renderAll();
      toast("🔓 Note unlocked");
    } else {
      const pin = prompt("Create a 4+ character PIN to encrypt this note locally (AES-256-GCM):");
      if (!pin || pin.length < 4) { toast("PIN must be at least 4 characters"); return; }
      saveRevisionSnapshot(note);
      note.encryptedPayload = await encryptNoteContent(pin, note.content, note.contentHtml);
      note.content = "";
      note.contentHtml = "";
      note.locked = true;
      saveState();
      renderAll();
      toast("🔒 Encrypted & locked locally!");
    }
  };
  document.getElementById("lockNoteBtn")?.addEventListener("click", handleLockToggle);
  document.getElementById("unlockNowBtn")?.addEventListener("click", handleLockToggle);

  document.getElementById("historyBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    const box = document.getElementById("historyList");
    box.innerHTML = "";
    const revs = note.revisions || [];
    if (!revs.length) {
      box.innerHTML = `<p class="muted-small">No snapshots yet — click 💾 in the formatting bar to save a snapshot.</p>`;
    } else {
      for (const r of revs) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tpl-item";
        b.innerHTML = `<span>${new Date(r.timestamp).toLocaleString()} — ${escapeHtml(r.preview || r.title)}</span><span>Restore</span>`;
        b.addEventListener("click", () => {
          note.title = r.title;
          note.content = r.content;
          note.contentHtml = r.contentHtml || "";
          saveState();
          histDialog?.close();
          renderAll();
          toast("♻️ Restored snapshot");
        });
        box.appendChild(b);
      }
    }
    histDialog?.showModal();
  });

  document.getElementById("exportMdBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note || note.locked) return;
    const md = `# ${note.title}\n\nFolder: ${note.folder}\nTags: ${(note.tags || []).join(", ")}\n\n${note.content}\n`;
    downloadFile(`${(note.title || "nekonote").replace(/[^a-zA-Z0-9\u1000-\u109F_-]+/g, "-")}.md`, md, "text/markdown;charset=utf-8");
    toast("⬇️ Exported Markdown (.md)");
  });

  document.getElementById("archiveNoteBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    note.archived = !note.archived;
    saveState();
    activeNoteId = getVisibleNotes()[0]?.id || null;
    renderAll();
    toast(note.archived ? "📦 Moved to Archive" : "📤 Restored from Archive");
  });

  document.getElementById("trashNoteBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    note.trashedAt = Date.now();
    note.pinned = false;
    saveState();
    activeNoteId = getVisibleNotes()[0]?.id || null;
    renderAll();
    toast("🗑️ Moved to Trash (recoverable)");
  });

  // Rich Format Toolbar
  document.querySelectorAll("[data-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.execCommand(btn.dataset.cmd, false);
      document.getElementById("noteBodyEditor")?.dispatchEvent(new Event("input"));
    });
  });

  document.querySelectorAll("[data-block]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.execCommand("formatBlock", false, btn.dataset.block);
      document.getElementById("noteBodyEditor")?.dispatchEvent(new Event("input"));
    });
  });

  document.getElementById("insertCodeBtn")?.addEventListener("click", () => {
    const sel = window.getSelection()?.toString() || "code";
    document.execCommand("insertHTML", false, `<code>${escapeHtml(sel)}</code>`);
    document.getElementById("noteBodyEditor")?.dispatchEvent(new Event("input"));
  });

  document.getElementById("insertTaskBtn")?.addEventListener("click", () => {
    document.execCommand("insertText", false, "\n- [ ] ");
    document.getElementById("noteBodyEditor")?.dispatchEvent(new Event("input"));
    renderEditor();
  });

  document.getElementById("insertLinkBtn")?.addEventListener("click", () => {
    const target = prompt("Link to Note Title:");
    if (target && target.trim()) {
      document.execCommand("insertText", false, `[[${target.trim()}]]`);
      document.getElementById("noteBodyEditor")?.dispatchEvent(new Event("input"));
      renderEditor();
    }
  });

  document.getElementById("highlightBtn")?.addEventListener("click", () => {
    document.execCommand("hiliteColor", false, "#fef08a");
    document.getElementById("noteBodyEditor")?.dispatchEvent(new Event("input"));
  });

  document.getElementById("snapshotBtn")?.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    saveRevisionSnapshot(note);
    toast("💾 Revision snapshot saved!");
  });

  renderAll();
}

boot();
