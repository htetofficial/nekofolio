import {
  KEYBOARD_LAYOUTS,
  FINGER_LABELS,
  LESSON_MODULES,
  PHONICS_SOUNDS_LAB,
  WRITING_RULES_GUIDE,
  HARDWARE_OS_REGIONS,
  NUMBER_ROWS,
} from "./curriculum.js";
import {
  FLOW_DUO_PACK_MODULES,
  QWERTY_PACK_MODULES,
  MYANMAR_PACK_MODULES,
} from "./practice-packs.js";
import {
  initSceneFx,
  setSceneThemeFx,
} from "./scene-fx.js";

const ALL_LESSONS = [
  ...LESSON_MODULES,
  ...FLOW_DUO_PACK_MODULES,
  ...QWERTY_PACK_MODULES,
  ...MYANMAR_PACK_MODULES,
];

const STORAGE_KEY = "nekotype_stats_v1";

const WRITING_DRILLS = [
  {
    promptMy: "ကျွန်တော် သင့်အကြံကို သဘောတူပါတယ်။ (Hint: agree ရှေ့ am မထည့်ရ)",
    target: "I agree with your idea.",
    explain: "SVO order: I (Subject) + agree (Verb) + with your idea (Object). Do NOT write 'I am agree'.",
  },
  {
    promptMy: "အချိန်မီပြီးစီးအောင် ကျေးဇူးပြု၍ စစ်ပေးနိုင်မလား။ (Polite Request)",
    target: "Could you please check this file?",
    explain: "Polite opening 'Could you please + base verb' works naturally in workplace emails and chat.",
  },
  {
    promptMy: "အလုပ်များနေသောကြောင့် ကျွန်တော် ဖုန်းမဆက်ဖြစ်ခဲ့ပါ။ (Hint: Because ပါရင် so မထည့်ရ)",
    target: "Because I was busy, I did not call.",
    explain: "Use 'Because + clause, + main clause' without adding 'so' after the comma.",
  },
  {
    promptMy: "နေ့တိုင်း လေ့ကျင့်ခြင်းက အင်္ဂလိပ်စာကို တိုးတက်စေတယ်။",
    target: "Daily practice improves my English.",
    explain: "Singular subject 'Daily practice' takes the '-s' verb 'improves' cleanly.",
  },
];

const ACCENT_PALETTES = {
  indigo: { label: "Indigo", c1: "#6366f1", c2: "#8b5cf6", soft: "rgba(99, 102, 241, 0.18)" },
  blue: { label: "Apple Blue", c1: "#007aff", c2: "#38bdf8", soft: "rgba(0, 122, 255, 0.18)" },
  cyan: { label: "Aqua Water", c1: "#06b6d4", c2: "#0ea5e9", soft: "rgba(6, 182, 212, 0.18)" },
  emerald: { label: "Forest Green", c1: "#10b981", c2: "#14b8a6", soft: "rgba(16, 185, 129, 0.18)" },
  sakura: { label: "Sakura Rose", c1: "#ec4899", c2: "#f472b6", soft: "rgba(236, 72, 153, 0.18)" },
  amber: { label: "Harvest Gold", c1: "#f59e0b", c2: "#f97316", soft: "rgba(245, 158, 11, 0.18)" },
  crimson: { label: "Torii Red", c1: "#e11d48", c2: "#fb7185", soft: "rgba(225, 29, 72, 0.18)" },
  violet: { label: "Anime Violet", c1: "#7c3aed", c2: "#c084fc", soft: "rgba(124, 58, 237, 0.18)" },
};

const autoDictMap = new Map();
let autoDictReady = false;
let lastFlashPhys = "";
let lastFlashWrong = false;
let lastFlashTs = 0;

function lookupAutoDict(rawWord) {
  if (!rawWord || autoDictMap.size === 0) return null;
  const clean = String(rawWord).toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
  if (!clean) return null;
  if (autoDictMap.has(clean)) return { key: clean, ...autoDictMap.get(clean) };
  const candidates = [];
  if (clean.endsWith("ies") && clean.length > 4) candidates.push(clean.slice(0, -3) + "y");
  if (clean.endsWith("es") && clean.length > 3) candidates.push(clean.slice(0, -2));
  if (clean.endsWith("s") && clean.length > 3) candidates.push(clean.slice(0, -1));
  if (clean.endsWith("ied") && clean.length > 4) candidates.push(clean.slice(0, -3) + "y");
  if (clean.endsWith("ed") && clean.length > 4) {
    candidates.push(clean.slice(0, -2));
    candidates.push(clean.slice(0, -1));
  }
  if (clean.endsWith("ing") && clean.length > 5) {
    candidates.push(clean.slice(0, -3));
    candidates.push(clean.slice(0, -3) + "e");
  }
  for (const cand of candidates) {
    if (autoDictMap.has(cand)) return { key: cand, ...autoDictMap.get(cand) };
  }
  return null;
}

function getActiveCursorWord(text, charPos) {
  if (!text) return "";
  const arr = Array.from(text);
  const idx = Math.min(Math.max(0, charPos), Math.max(0, arr.length - 1));
  if (!/[a-zA-Z'-]/.test(arr[idx] || "")) {
    // Try previous char if currently on space/punctuation
    const prev = idx > 0 ? arr[idx - 1] : "";
    if (!/[a-zA-Z'-]/.test(prev)) return "";
  }
  let start = idx;
  while (start > 0 && /[a-zA-Z'-]/.test(arr[start - 1])) start -= 1;
  let end = idx;
  while (end < arr.length && /[a-zA-Z'-]/.test(arr[end])) end += 1;
  return arr.slice(start, end).join("");
}

async function loadAutoDictionary() {
  const statusEl = el("ntAutoDictStatus");
  try {
    const glossResp = await fetch("../wiki/contemporary-glossary.json").catch(() => null);
    if (glossResp?.ok) {
      const gloss = await glossResp.json();
      const glossList = Array.isArray(gloss?.entries) ? gloss.entries : (Array.isArray(gloss?.terms) ? gloss.terms : []);
      for (const t of glossList) {
        const en = (t.en || "").trim().toLowerCase();
        if (en && !autoDictMap.has(en)) {
          autoDictMap.set(en, {
            ipa: t.ipa || "",
            mmPron: "",
            pos: t.category || "glossary",
            meaningMy: t.my || t.definition || t.definitionMy || "",
            example: t.example || "",
          });
        }
      }
    }
    const dictResp = await fetch("../offline-data/ornagai-en-my.tsv.gz").catch(() => null);
    if (dictResp?.ok) {
      const buf = new Uint8Array(await dictResp.arrayBuffer());
      let txt = "";
      if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b && typeof DecompressionStream !== "undefined") {
        const decompStream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
        txt = await new Response(decompStream).text();
      } else {
        txt = new TextDecoder("utf-8").decode(buf);
      }
      const lines = txt.split(/\r?\n/);
      for (const line of lines) {
        if (!line) continue;
        const parts = line.split("\t");
        if (parts.length < 4) continue;
        const key = parts[0].trim().toLowerCase();
        if (!key || autoDictMap.has(key)) continue;
        const ipaRaw = parts[1] || "";
        const bracketMatch = ipaRaw.match(/\[([^\]]+)\]/);
        const ipa = ipaRaw.replace(/\[[^\]]+\]/, "").trim();
        const mmPron = bracketMatch ? bracketMatch[1] : "";
        autoDictMap.set(key, {
          ipa,
          mmPron,
          pos: parts[2] || "word",
          meaningMy: parts[3] || "",
          example: parts[4] || "",
        });
      }
    }
    autoDictReady = autoDictMap.size > 0;
    if (statusEl) {
      statusEl.textContent = autoDictReady
        ? `📖 Auto-Dict Ready (${autoDictMap.size.toLocaleString()})`
        : "📖 Core Coach Active";
    }
    renderPromptAndCoach();
  } catch {
    if (statusEl) statusEl.textContent = "📖 Core Coach Active";
  }
}

function applyThemeAndPalette() {
  const shell = el("ntShell");
  if (shell) {
    shell.className = `nt-shell theme-${state.sceneTheme || "liquid-glass"}`;
  }
  setSceneThemeFx(state.sceneTheme || "liquid-glass");
  const pal = ACCENT_PALETTES[state.accentColor] || ACCENT_PALETTES.indigo;
  document.documentElement.style.setProperty("--accent", pal.c1);
  document.documentElement.style.setProperty("--accent-2", pal.c2);
  document.documentElement.style.setProperty("--accent-soft", pal.soft);
  const wrap = el("ntColorPalette");
  if (wrap) {
    wrap.innerHTML = "";
    Object.entries(ACCENT_PALETTES).forEach(([id, p]) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = `nt-color-dot ${state.accentColor === id ? "active" : ""}`;
      dot.title = p.label;
      dot.style.background = `linear-gradient(135deg, ${p.c1}, ${p.c2})`;
      dot.onclick = () => {
        state.accentColor = id;
        saveState();
        applyThemeAndPalette();
      };
      wrap.appendChild(dot);
    });
  }
}

function loadSavedState() {
  const defaults = {
    layoutId: "flow-en",
    lessonId: "flow-home-1",
    learnedWords: [],
    weakKeys: {},
    completedSessions: 0,
    bestWpm: 0,
    dark: false,
    sceneTheme: "liquid-glass",
    accentColor: "indigo",
    deviceType: "desktop",
    osRegion: "win-us",
    keySize: "medium",
    keyStyle: "glass",
    showNumberRow: true,
    showPhysHints: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return defaults;
}

let state = loadSavedState();
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

let currentItemIdx = 0;
let typedBuffer = "";
let totalKeystrokes = 0;
let errorKeystrokes = 0;
let streak = 0;
let sessionStartMs = 0;
let shiftActive = false;
let accentMode = "en-US";
let voiceRate = 1.0;
let writingDrillIdx = 0;
let timerDurationSec = 0;
let timerRemainingSec = 0;
let timerIntervalId = null;
let timerFinished = false;

function charsMatch(expected, typed) {
  if (expected === typed) return true;
  if ((expected === '"' || expected === "“" || expected === "”") && (typed === '"' || typed === "“" || typed === "”")) return true;
  if ((expected === "'" || expected === "‘" || expected === "’") && (typed === "'" || typed === "‘" || typed === "’")) return true;
  if ((expected === "-" || expected === "—" || expected === "–") && (typed === "-" || typed === "—" || typed === "–")) return true;
  if ((expected === " " || expected === "\u00A0") && (typed === " " || typed === "\u00A0")) return true;
  return false;
}

const el = (id) => document.getElementById(id);

function getActiveRowsForLayout(layout) {
  if (!layout) return [];
  if (state.showNumberRow === false) return layout.rows;
  const numRow = NUMBER_ROWS[layout.lang === "my" ? "my" : "en"] || NUMBER_ROWS.en;
  return [numRow, ...layout.rows];
}

function buildPhysicalLookup(layoutId) {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const map = {};
  if (!layout) return map;
  const rows = getActiveRowsForLayout(layout);
  for (const row of rows) {
    for (const k of row) {
      if (k.phys) {
        map[k.phys.toLowerCase()] = k.ch;
        map[k.phys.toUpperCase()] = k.shift || k.ch;
      }
    }
  }
  const aliases = HARDWARE_OS_REGIONS[state.osRegion]?.physAliasMap;
  if (aliases) {
    for (const [jisKey, ansiKey] of Object.entries(aliases)) {
      if (map[ansiKey]) map[jisKey] = map[ansiKey];
    }
  }
  return map;
}

function speakText(text, customRate) {
  if (!text || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = accentMode;
    utt.rate = customRate || voiceRate;
    const voices = window.speechSynthesis.getVoices() || [];
    const match = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(accentMode.toLowerCase()));
    if (match) utt.voice = match;
    window.speechSynthesis.speak(utt);
  } catch {
    // ignore
  }
}

function getCurrentLesson() {
  return ALL_LESSONS.find((l) => l.id === state.lessonId) || ALL_LESSONS[0];
}

function getCurrentItem() {
  const lesson = getCurrentLesson();
  return lesson.items[currentItemIdx % lesson.items.length];
}

function findNextKeyInfo(targetChar) {
  const layout = KEYBOARD_LAYOUTS[state.layoutId];
  if (!layout || !targetChar) return null;
  if (targetChar === " ") return { ch: " ", phys: "Space", fingerLabel: "Thumb · လက်မ", shiftNeeded: false };
  const rows = getActiveRowsForLayout(layout);
  for (const row of rows) {
    for (const k of row) {
      if (k.ch === targetChar) {
        return { ch: k.ch, phys: k.phys?.toUpperCase() || k.ch, finger: k.finger, shiftNeeded: false };
      }
      if (k.shift === targetChar) {
        return { ch: k.shift, phys: k.phys?.toUpperCase() || k.ch, finger: k.finger, shiftNeeded: true };
      }
    }
  }
  return null;
}

function renderLayoutPills() {
  const wrap = el("ntLayoutPills");
  wrap.innerHTML = "";
  Object.values(KEYBOARD_LAYOUTS).forEach((lay) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `nt-layout-pill ${state.layoutId === lay.id ? "active" : ""}`;
    btn.textContent = lay.name;
    btn.onclick = () => {
      state.layoutId = lay.id;
      const matchingLesson = LESSON_MODULES.find((m) =>
        lay.lang === "my" ? m.track === "myanmar" : m.id === "flow-home-1" || m.track !== "myanmar"
      );
      if (matchingLesson && ((lay.lang === "my") !== (getCurrentLesson().track === "myanmar"))) {
        state.lessonId = matchingLesson.id;
        currentItemIdx = 0;
      }
      typedBuffer = "";
      sessionStartMs = 0;
      const inp = el("ntHiddenInput");
      if (inp) inp.value = "";
      saveState();
      renderAllPractice();
    };
    wrap.appendChild(btn);
  });
}

function renderLessonSelect() {
  const sel = el("ntLessonSelect");
  sel.innerHTML = "";
  const groups = [
    { label: "🌟 Guided Core (EN + မြန်မာ)", items: LESSON_MODULES },
    { label: "🌊 Neko Flow Duo (EAISHRNOT) Pack", items: FLOW_DUO_PACK_MODULES },
    { label: "⌨️ Standard QWERTY Progressive Pack", items: QWERTY_PACK_MODULES },
    { label: "🇲🇲 Neko Flow Duo · မြန်မာ Dataset", items: MYANMAR_PACK_MODULES },
  ];
  groups.forEach((grp) => {
    const og = document.createElement("optgroup");
    og.label = grp.label;
    grp.items.forEach((mod) => {
      const opt = document.createElement("option");
      opt.value = mod.id;
      opt.textContent = `${mod.level} — ${mod.title} (${mod.items.length})`;
      if (mod.id === state.lessonId) opt.selected = true;
      og.appendChild(opt);
    });
    sel.appendChild(og);
  });
}

function renderPromptAndCoach() {
  const lesson = getCurrentLesson();
  const item = getCurrentItem();
  const target = item.word;

  el("statLayoutTip").textContent = KEYBOARD_LAYOUTS[state.layoutId]?.tipMy || "";
  el("itemPosBadge").textContent = `${item.pos} · ${lesson.level}`;
  el("itemProgressTxt").textContent = `${(currentItemIdx % lesson.items.length) + 1} / ${lesson.items.length}`;

  const disp = el("ntTypingDisplay");
  disp.innerHTML = "";
  const targetChars = Array.from(target);
  const typedChars = Array.from(typedBuffer);
  disp.classList.toggle("passage-mode", targetChars.length > 48);

  let curSpan = null;
  targetChars.forEach((ch, idx) => {
    const span = document.createElement("span");
    let cls = "nt-ch ";
    if (idx < typedChars.length) {
      cls += charsMatch(ch, typedChars[idx]) ? "done" : "err";
    } else if (idx === typedChars.length) {
      cls += "cur";
      curSpan = span;
    } else {
      cls += "todo";
    }
    span.className = cls;
    span.textContent = ch === " " ? "\u00A0" : ch;
    disp.appendChild(span);
  });
  if (curSpan && targetChars.length > 48) {
    curSpan.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  const manualQuery = (el("ntAutoDictQuery")?.value || "").trim();
  const activeCursorWord = lesson.track !== "myanmar" ? getActiveCursorWord(target, typedChars.length) : "";
  const isGenericDrill =
    item.meaningMy.startsWith("တိကျမှု") ||
    item.meaningMy.startsWith("စာကြောင်း/စာပိုဒ်");
  const autoHit = manualQuery
    ? lookupAutoDict(manualQuery)
    : (isGenericDrill && activeCursorWord ? lookupAutoDict(activeCursorWord) : null);

  if (autoHit) {
    el("coachMeaning").textContent = `${autoHit.key} (${autoHit.pos}) — ${autoHit.meaningMy}`;
    el("coachIpa").textContent = autoHit.ipa || item.ipa;
    el("coachMmPron").textContent = autoHit.mmPron ? `🔊 မြန်မာလို: ${autoHit.mmPron}` : `🔊 မြန်မာလို: ${item.mmPron}`;
    el("coachExampleEn").textContent = autoHit.example || item.example;
  } else {
    el("coachMeaning").textContent = item.word.length > 52 ? item.meaningMy : `${item.word} — ${item.meaningMy}`;
    el("coachIpa").textContent = item.ipa;
    el("coachMmPron").textContent = `🔊 မြန်မာလို: ${item.mmPron}`;
    el("coachExampleEn").textContent = item.example;
  }
  el("coachWritingTip").textContent = item.writingTipMy;
  el("coachExampleMy").textContent = item.exampleMy;
  const inlineCoach = el("ntInlineCoachLine");
  if (inlineCoach) {
    inlineCoach.textContent = `${el("coachMeaning").textContent} · ${el("coachIpa").textContent}`;
  }
}

function makeInlineFnBtn(id, label, extraClass, onClick, isNext = false) {
  const btn = document.createElement("button");
  btn.type = "button";
  if (id) btn.id = id;
  btn.className = `nt-key-inline-fn ${extraClass || ""} ${isNext ? "next" : ""}`.trim();
  btn.textContent = label;
  btn.onclick = onClick;
  return btn;
}

function renderKeyboard() {
  const layout = KEYBOARD_LAYOUTS[state.layoutId];
  const item = getCurrentItem();
  const targetChars = Array.from(item.word);
  const typedChars = Array.from(typedBuffer);
  const nextChar = targetChars[typedChars.length] || "";
  const nextInfo = findNextKeyInfo(nextChar);

  const hintEl = el("kbdNextHint");
  if (!nextChar) {
    hintEl.textContent = "Word complete! ✓";
  } else if (nextInfo) {
    const fingerInfo = nextInfo.finger ? FINGER_LABELS[nextInfo.finger] : null;
    const remapOn = el("ntRemapToggle").checked;
    const keyPrompt = remapOn && nextInfo.phys !== nextInfo.ch
      ? `"${nextInfo.ch}" (Physical Key [${nextInfo.phys}])`
      : `"${nextInfo.ch}"`;
    hintEl.textContent = `Next: ${keyPrompt}${nextInfo.shiftNeeded ? " + Shift" : ""}${fingerInfo ? ` · ${fingerInfo.my} (${fingerInfo.en})` : ""}`;
  } else {
    hintEl.textContent = `Next character: "${nextChar}"`;
  }

  const bridgeHint = el("ntBridgeHint");
  if (bridgeHint) {
    if (state.layoutId === "flow-en") {
      bridgeHint.innerHTML = `⌨️ <strong>QWERTY → Flow Bridge</strong>: Left Index Bump <strong>F</strong>=<code>S</code> · Right Index Bump <strong>J</strong>=<code>N</code> · Home <code>EAISHRNOT</code> · <code>Tab</code> Speak · <code>Esc</code> Clear`;
    } else if (state.layoutId === "flow-my") {
      bridgeHint.innerHTML = `🌊 <strong>QWERTY → မြန်မာ Bridge</strong>: Left Index Bump <strong>F</strong>=<code>ပ</code> · Right Index Bump <strong>J</strong>=<code>န</code> · Home <code>ကငသပစရနမတ</code> · <code>Esc</code> Clear`;
    } else {
      bridgeHint.innerHTML = `⌨️ <strong>Physical Guide</strong>: Index Anchors <strong>F</strong> &amp; <strong>J</strong> bumps · <code>Tab</code> Speak · <code>Esc</code> Clear`;
    }
  }

  const kbdCard = el("ntKbdCard");
  const osProf = HARDWARE_OS_REGIONS[state.osRegion] || HARDWARE_OS_REGIONS["win-us"];
  if (kbdCard) {
    kbdCard.className = `nt-kbd-card device-${state.deviceType || "desktop"} os-${osProf.id} size-${state.keySize || "medium"} style-${state.keyStyle || "glass"}`;
  }
  const osNoteEl = el("ntOsNote");
  if (osNoteEl) osNoteEl.textContent = osProf.noteMy || "";

  const rowsWrap = el("ntKbdRows");
  rowsWrap.innerHTML = "";
  const showHints = state.showPhysHints !== false;
  const rows = getActiveRowsForLayout(layout);
  const hasNumRow = state.showNumberRow !== false;
  const flashActive = lastFlashPhys && (performance.now() - lastFlashTs < 180);

  rows.forEach((row, rIdx) => {
    const rowDiv = document.createElement("div");
    rowDiv.className = "nt-kbd-row";
    const isTopLetterRow = hasNumRow ? rIdx === 1 : rIdx === 0;
    const isHomeRow = hasNumRow ? rIdx === 2 : rIdx === 1;
    const isBottomLetterRow = hasNumRow ? rIdx === 3 : rIdx === 2;

    if (isTopLetterRow) {
      rowDiv.appendChild(makeInlineFnBtn("btnKbdTab", "⇥ Tab (🔊)", "", () => speakText(getCurrentItem().word, voiceRate)));
    }
    if (isHomeRow) {
      rowDiv.appendChild(makeInlineFnBtn("btnKbdCaps", "⇪ Caps", "", () => {
        shiftActive = !shiftActive;
        renderKeyboard();
      }));
    }
    if (isBottomLetterRow) {
      // Shift right next to B (Flow) / Z (QWERTY) / ဒ (Flow MY)!
      rowDiv.appendChild(
        makeInlineFnBtn(
          "btnKbdShift",
          osProf.shiftLabel || "⇧ Shift",
          "wide",
          () => {
            shiftActive = !shiftActive;
            renderKeyboard();
          },
          Boolean(shiftActive || nextInfo?.shiftNeeded)
        )
      );
    }

    row.forEach((k) => {
      const fColor = FINGER_LABELS[k.finger]?.color || "#64748b";
      const isNext = nextChar && (k.ch === nextChar || k.shift === nextChar);
      const isBump = k.phys === "f" || k.phys === "j";
      const isFlashed = flashActive && k.phys && k.phys.toLowerCase() === lastFlashPhys.toLowerCase();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nt-key ${k.home ? "home" : ""} ${isBump ? "bump" : ""} ${isNext ? "next" : ""} ${isFlashed ? (lastFlashWrong ? "wrong-press" : "just-pressed") : ""}`.trim();
      btn.style.setProperty("--fc", fColor);
      const regHint = osProf.extraKeyLabels?.[k.phys];
      const physText = regHint || (k.phys ? k.phys.toUpperCase() : "");
      btn.innerHTML = `
        <span class="nt-key-shift">${k.shift && k.shift !== k.ch.toUpperCase() ? k.shift : ""}</span>
        <span class="nt-key-main">${shiftActive && k.shift ? k.shift : k.ch}</span>
        ${showHints && physText ? `<span class="nt-key-phys">${physText}</span>` : ""}
      `;
      btn.onclick = () => {
        const ch = shiftActive && k.shift ? k.shift : k.ch;
        handleCharacterTyped(ch, k.phys || ch);
        if (shiftActive) {
          shiftActive = false;
          renderKeyboard();
        }
      };
      rowDiv.appendChild(btn);
    });

    // Place Backspace on Top-Right (Row 0 when Number Row is ON, else Top Letter Row)
    if ((hasNumRow && rIdx === 0) || (!hasNumRow && isTopLetterRow)) {
      rowDiv.appendChild(
        makeInlineFnBtn("btnKbdBackspace", osProf.backLabel || "⌫ Backspace", "wide", () => handleBackspace())
      );
    }
    if (isHomeRow) {
      rowDiv.appendChild(
        makeInlineFnBtn("btnKbdEnter", osProf.enterLabel || "↵ Enter", "wide nt-key-enter-inline", () => el("btnNextItem").click())
      );
    }
    if (isBottomLetterRow) {
      rowDiv.appendChild(
        makeInlineFnBtn(
          "btnKbdShiftRight",
          osProf.shiftLabel || "⇧ Shift",
          "wide",
          () => {
            shiftActive = !shiftActive;
            renderKeyboard();
          },
          Boolean(shiftActive || nextInfo?.shiftNeeded)
        )
      );
    }

    rowsWrap.appendChild(rowDiv);
  });

  const leftMods = el("ntOsLeftMods");
  const rightMods = el("ntOsRightMods");
  if (leftMods) leftMods.innerHTML = (osProf.bottomLeft || []).map((m) => `<span class="nt-os-mod-cap">${m}</span>`).join("");
  if (rightMods) rightMods.innerHTML = (osProf.bottomRight || []).map((m) => `<span class="nt-os-mod-cap">${m}</span>`).join("");

  el("btnKbdSpace").className = `nt-key-space ${nextChar === " " ? "next" : ""}`;
}

function formatTimer(sec) {
  if (sec <= 0 && timerDurationSec === 0) return "Untimed";
  const s = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(s / 60)).padStart(2, "0");
  const r = String(s % 60).padStart(2, "0");
  return `${m}:${r}`;
}

function updateTimerUi() {
  const timerEl = el("statTimer");
  if (timerEl) timerEl.textContent = timerDurationSec > 0 ? formatTimer(timerRemainingSec) : "Untimed";
}

function stopTimerInterval() {
  if (timerIntervalId) {
    window.clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
}

function showTimerResultBanner(titlePrefix) {
  const mins = sessionStartMs ? Math.max(0.05, (Date.now() - sessionStartMs) / 60000) : Math.max(0.1, timerDurationSec / 60);
  const correctChars = Math.max(0, totalKeystrokes - errorKeystrokes);
  const wpm = Math.round((correctChars / 5) / mins);
  const acc = totalKeystrokes > 0 ? Math.max(0, Math.round((correctChars / totalKeystrokes) * 100)) : 100;
  const banner = el("ntTimerResult");
  if (!banner) return;
  banner.hidden = false;
  const goalBadge = acc >= 95 ? "✓ ≥95% Goal Met!" : "Aim for ≥95% accuracy first";
  banner.innerHTML = `
    <span>${titlePrefix}: <strong>${wpm} WPM</strong> · Accuracy <strong>${acc}%</strong> (${goalBadge}) · Keystrokes: ${totalKeystrokes}</span>
    <button type="button" class="nt-speak-btn primary" id="btnRestartTimedRun">↺ Restart Timer</button>
  `;
  const btn = el("btnRestartTimedRun");
  if (btn) btn.onclick = () => resetTimedRun(timerDurationSec);
}

function resetTimedRun(newSec = timerDurationSec) {
  stopTimerInterval();
  timerDurationSec = newSec;
  timerRemainingSec = newSec;
  timerFinished = false;
  totalKeystrokes = 0;
  errorKeystrokes = 0;
  streak = 0;
  sessionStartMs = 0;
  typedBuffer = "";
  const inp = el("ntHiddenInput");
  if (inp) inp.value = "";
  const banner = el("ntTimerResult");
  if (banner) banner.hidden = true;
  updateTimerUi();
  renderPromptAndCoach();
  renderKeyboard();
  updateStatsUi();
}

function startTimerIfNeeded() {
  if (timerDurationSec <= 0 || timerIntervalId || timerFinished) return;
  timerRemainingSec = timerDurationSec;
  updateTimerUi();
  timerIntervalId = window.setInterval(() => {
    timerRemainingSec -= 1;
    updateTimerUi();
    if (timerRemainingSec <= 0) {
      stopTimerInterval();
      timerFinished = true;
      showTimerResultBanner(`⏱️ ${Math.round(timerDurationSec / 60)}-Min Speed Test Complete`);
    }
  }, 1000);
}

function updateStatsUi() {
  const mins = sessionStartMs ? Math.max(0.05, (Date.now() - sessionStartMs) / 60000) : 0;
  const correctChars = Math.max(0, totalKeystrokes - errorKeystrokes);
  const wpm = mins > 0 ? Math.round((correctChars / 5) / mins) : 0;
  const acc = totalKeystrokes > 0 ? Math.max(0, Math.round((correctChars / totalKeystrokes) * 100)) : 100;
  if (wpm > (state.bestWpm || 0) && correctChars >= 10) {
    state.bestWpm = wpm;
    saveState();
  }
  el("statWpm").textContent = `${wpm} WPM`;
  const accEl = el("statAcc");
  accEl.textContent = `${acc}%`;
  accEl.classList.toggle("nt-acc-ok", acc >= 95);
  accEl.classList.toggle("nt-acc-warn", acc < 95);
  el("statStreak").textContent = `${streak} 🔥`;
  el("statLearned").textContent = `${(state.learnedWords || []).length}`;
  updateTimerUi();
}

function handleCharacterTyped(charStr, rawPhysKey = "") {
  if (timerFinished) return;
  if (!sessionStartMs) sessionStartMs = Date.now();
  startTimerIfNeeded();
  const item = getCurrentItem();
  const targetChars = Array.from(item.word);
  const pos = Array.from(typedBuffer).length;
  const expected = targetChars[pos];
  if (!expected) return;

  totalKeystrokes += 1;
  const ok = charsMatch(expected, charStr);
  if (ok) {
    typedBuffer += expected;
    streak += 1;
  } else {
    errorKeystrokes += 1;
    streak = 0;
    state.weakKeys[expected] = (state.weakKeys[expected] || 0) + 1;
    saveState();
  }
  if (rawPhysKey) {
    lastFlashPhys = rawPhysKey;
    lastFlashWrong = !ok;
    lastFlashTs = performance.now();
    window.setTimeout(() => {
      if (performance.now() - lastFlashTs >= 150) {
        lastFlashPhys = "";
        renderKeyboard();
      }
    }, 170);
  }

  el("ntHiddenInput").value = typedBuffer;
  updateStatsUi();

  if (Array.from(typedBuffer).length >= targetChars.length) {
    if (!state.learnedWords.includes(item.word)) {
      state.learnedWords.push(item.word);
    }
    state.completedSessions = (state.completedSessions || 0) + 1;
    saveState();

    if (el("ntAutoVoiceToggle").checked && getCurrentLesson().track !== "myanmar" && targetChars.length <= 120) {
      speakText(item.word);
    }

    if (timerDurationSec > 0 && targetChars.length > 150) {
      stopTimerInterval();
      timerFinished = true;
      showTimerResultBanner("🏁 Passage Complete");
    }

    window.setTimeout(() => {
      currentItemIdx = (currentItemIdx + 1) % getCurrentLesson().items.length;
      typedBuffer = "";
      el("ntHiddenInput").value = "";
      renderPromptAndCoach();
      renderKeyboard();
      updateStatsUi();
    }, 360);
  } else {
    renderPromptAndCoach();
    renderKeyboard();
  }
}

function handleBackspace() {
  const arr = Array.from(typedBuffer);
  if (arr.length === 0) return;
  arr.pop();
  typedBuffer = arr.join("");
  el("ntHiddenInput").value = typedBuffer;
  renderPromptAndCoach();
  renderKeyboard();
}

function renderWritingCoachTab() {
  const grid = el("ntWritingRulesGrid");
  grid.innerHTML = "";
  WRITING_RULES_GUIDE.forEach((rule) => {
    const card = document.createElement("div");
    card.className = "nt-rule-card";
    card.innerHTML = `
      <h3>${rule.title}</h3>
      <p>${rule.ruleMy}</p>
      <p class="nt-bad">✗ ${rule.bad}</p>
      <p class="nt-good">✓ ${rule.good}</p>
      <p class="nt-muted" style="margin:6px 0 0">${rule.explainMy}</p>
    `;
    grid.appendChild(card);
  });
  renderWritingDrill();
}

function renderWritingDrill() {
  const drill = WRITING_DRILLS[writingDrillIdx % WRITING_DRILLS.length];
  el("writingDrillPromptMy").textContent = `မြန်မာအဓိပ္ပာယ်: ${drill.promptMy}`;
  el("writingDrillHints").textContent = "";
  el("writingComposerInput").value = "";
  el("writingComposerFeedback").textContent = "";
}

function renderPhonicsTab() {
  const grid = el("ntPhonicsGrid");
  grid.innerHTML = "";
  PHONICS_SOUNDS_LAB.forEach((grp) => {
    const card = document.createElement("div");
    card.className = "nt-phonics-card";
    const pairsHtml = grp.pairs
      .map(
        (p) => `
        <div class="nt-pair-row">
          <div>
            <strong>${p.word}</strong> <code>${p.ipa}</code> · <span>${p.mmPron}</span>
            <div class="nt-muted" style="margin:0;font-size:12px">${p.meaningMy} · Contrast: ${p.contrast}</div>
          </div>
          <div style="display:flex;gap:4px">
            <button type="button" class="nt-mini-speak" data-say="${p.word}">🔊</button>
            <button type="button" class="nt-mini-speak" data-say-slow="${p.word}">🐢</button>
          </div>
        </div>
      `
      )
      .join("");
    card.innerHTML = `
      <span class="nt-pos-badge">${grp.symbol}</span>
      <h3 style="margin-top:8px">${grp.title}</h3>
      <p class="nt-muted">${grp.howMy}</p>
      ${pairsHtml}
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll("[data-say]").forEach((btn) => {
    btn.addEventListener("click", () => speakText(btn.getAttribute("data-say"), voiceRate));
  });
  grid.querySelectorAll("[data-say-slow]").forEach((btn) => {
    btn.addEventListener("click", () => speakText(btn.getAttribute("data-say-slow"), 0.68));
  });
}

function renderMasteryTab() {
  const weakWrap = el("ntWeakKeysList");
  const entries = Object.entries(state.weakKeys || {}).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    weakWrap.textContent = "No mistakes recorded yet — start typing in Practice mode!";
  } else {
    weakWrap.innerHTML = entries
      .slice(0, 14)
      .map(([k, count]) => `<span class="nt-weak-pill">"${k}" (${count} misses)</span>`)
      .join("");
  }

  const learnedCount = (state.learnedWords || []).length;
  el("ntSummaryStats").innerHTML = `
    <p>Completed Items: <strong>${state.completedSessions || 0}</strong></p>
    <p>Best Speed: <strong>${state.bestWpm || 0} WPM</strong></p>
    <p>Learned English Vocabulary: <strong>${learnedCount} ${learnedCount === 1 ? "word" : "words"}</strong></p>
  `;

  const vault = el("ntVocabVault");
  const allItems = LESSON_MODULES.flatMap((m) => m.items);
  const learnedSet = new Set(state.learnedWords || []);
  const shown = allItems.filter((it) => learnedSet.size === 0 || learnedSet.has(it.word));
  vault.innerHTML = shown
    .slice(0, 30)
    .map(
      (it) => `
      <div class="nt-vocab-chip">
        <strong>${it.word}</strong>
        <span>${it.ipa}</span>
        <span style="color:var(--muted)">${it.meaningMy}</span>
        <button type="button" class="nt-mini-speak" data-vault-say="${it.word}">🔊</button>
      </div>
    `
    )
    .join("");
  vault.querySelectorAll("[data-vault-say]").forEach((btn) => {
    btn.addEventListener("click", () => speakText(btn.getAttribute("data-vault-say"), voiceRate));
  });
}

function renderAllPractice() {
  renderLayoutPills();
  renderLessonSelect();
  renderPromptAndCoach();
  renderKeyboard();
  updateStatsUi();
}

function wireEvents() {
  // Navigation tabs
  document.querySelectorAll(".nt-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-tab");
      document.querySelectorAll(".nt-tab").forEach((b) => {
        b.classList.toggle("active", b === tab);
        b.setAttribute("aria-selected", b === tab ? "true" : "false");
      });
      document.querySelectorAll(".nt-panel").forEach((p) => {
        p.classList.toggle("active", p.id === `panel-${target}`);
      });
      if (target === "mastery") renderMasteryTab();
    });
  });

  // Scene Theme & Dark Mode toggles
  applyThemeAndPalette();
  const sceneSel = el("ntSceneThemeSelect");
  if (sceneSel) {
    sceneSel.value = state.sceneTheme || "liquid-glass";
    sceneSel.onchange = (e) => {
      state.sceneTheme = e.target.value;
      saveState();
      applyThemeAndPalette();
    };
  }
  if (state.dark) document.documentElement.classList.add("dark");
  el("ntThemeBtn").onclick = () => {
    document.documentElement.classList.toggle("dark");
    state.dark = document.documentElement.classList.contains("dark");
    saveState();
  };
  const dictQ = el("ntAutoDictQuery");
  if (dictQ) {
    dictQ.addEventListener("input", () => renderPromptAndCoach());
  }

  // Lesson, Timer & Remap controls
  el("ntLessonSelect").onchange = (e) => {
    state.lessonId = e.target.value;
    currentItemIdx = 0;
    saveState();
    resetTimedRun(timerDurationSec);
  };
  el("ntTimerSelect").onchange = (e) => {
    resetTimedRun(Number(e.target.value) || 0);
    el("ntHiddenInput").focus();
  };
  el("ntRemapToggle").onchange = () => renderKeyboard();

  // Accent & Speed
  el("ntAccentBtn").onclick = () => {
    accentMode = accentMode === "en-US" ? "en-GB" : "en-US";
    el("ntAccentBtn").textContent = accentMode === "en-US" ? "🇺🇸 US" : "🇬🇧 UK";
    speakText(getCurrentItem().word);
  };
  el("ntSpeedBtn").onclick = () => {
    voiceRate = voiceRate === 1.0 ? 0.72 : 1.0;
    el("ntSpeedBtn").textContent = voiceRate === 1.0 ? "1.0×" : "0.72×";
    speakText(getCurrentItem().word);
  };

  // Speak & Next buttons
  el("btnSpeakWord").onclick = () => speakText(getCurrentItem().word, voiceRate);
  el("btnSpeakSlow").onclick = () => speakText(getCurrentItem().word, 0.65);
  el("btnSpeakExample").onclick = () => speakText(getCurrentItem().example, voiceRate);
  el("btnNextItem").onclick = () => {
    currentItemIdx = (currentItemIdx + 1) % getCurrentLesson().items.length;
    typedBuffer = "";
    el("ntHiddenInput").value = "";
    renderPromptAndCoach();
    renderKeyboard();
  };

  // Spacebar + Hardware Customizer
  el("btnKbdSpace").onclick = () => handleCharacterTyped(" ", " ");
  const custToggleBtn = el("btnToggleKbdCustomize");
  const custPanel = el("ntKbdCustomizer");
  if (custToggleBtn && custPanel) {
    custToggleBtn.onclick = () => {
      const willShow = custPanel.hidden;
      custPanel.hidden = !willShow;
      custToggleBtn.setAttribute("aria-expanded", willShow ? "true" : "false");
      custToggleBtn.textContent = willShow ? "⚙️ Customize ▴" : "⚙️ Customize ▾";
    };
  }

  const devSel = el("ntDeviceSelect");
  const osSel = el("ntOsSelect");
  const sizeSel = el("ntKeySizeSelect");
  const styleSel = el("ntKeyStyleSelect");
  const numCb = el("ntNumberRowToggle");
  const hintsCb = el("ntPhysHintsToggle");
  if (devSel) {
    devSel.value = state.deviceType || "desktop";
    devSel.onchange = (e) => { state.deviceType = e.target.value; saveState(); renderKeyboard(); };
  }
  if (osSel) {
    osSel.value = state.osRegion || "win-us";
    osSel.onchange = (e) => {
      state.osRegion = e.target.value;
      if (state.osRegion === "generic-ime") el("ntRemapToggle").checked = false;
      saveState();
      renderKeyboard();
    };
  }
  if (sizeSel) {
    sizeSel.value = state.keySize || "medium";
    sizeSel.onchange = (e) => { state.keySize = e.target.value; saveState(); renderKeyboard(); };
  }
  if (styleSel) {
    styleSel.value = state.keyStyle || "glass";
    styleSel.onchange = (e) => { state.keyStyle = e.target.value; saveState(); renderKeyboard(); };
  }
  if (numCb) {
    numCb.checked = state.showNumberRow !== false;
    numCb.onchange = (e) => { state.showNumberRow = e.target.checked; saveState(); renderKeyboard(); };
  }
  if (hintsCb) {
    hintsCb.checked = state.showPhysHints !== false;
    hintsCb.onchange = (e) => { state.showPhysHints = e.target.checked; saveState(); renderKeyboard(); };
  }

  // Physical Keyboard Handler with Optional Neko Flow Duo / Myanmar3 Remapping
  const hiddenInput = el("ntHiddenInput");
  el("ntTypingDisplay").onclick = () => hiddenInput.focus();
  let lastKeydownHandledAt = 0;

  hiddenInput.addEventListener("keydown", (e) => {
    const capsWarn = el("ntCapsWarning");
    if (capsWarn && typeof e.getModifierState === "function") {
      capsWarn.hidden = !e.getModifierState("CapsLock");
    }
    if (e.key === "Tab") {
      e.preventDefault();
      speakText(getCurrentItem().word, voiceRate);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      typedBuffer = "";
      hiddenInput.value = "";
      renderPromptAndCoach();
      renderKeyboard();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.key === "Dead") return;
    if (e.key === "Backspace") {
      lastKeydownHandledAt = performance.now();
      e.preventDefault();
      handleBackspace();
      return;
    }
    if (e.key === "Enter") {
      lastKeydownHandledAt = performance.now();
      e.preventDefault();
      el("btnNextItem").click();
      return;
    }
    if (e.key.length === 1 && e.key !== "Process" && e.key !== "Unidentified") {
      lastKeydownHandledAt = performance.now();
      const remapOn = el("ntRemapToggle").checked;
      const layout = KEYBOARD_LAYOUTS[state.layoutId];
      if (remapOn && layout?.supportsPhysicalRemap) {
        const physMap = buildPhysicalLookup(state.layoutId);
        const mapped = physMap[e.key];
        if (mapped) {
          e.preventDefault();
          handleCharacterTyped(mapped, e.key);
          return;
        }
      }
      e.preventDefault();
      handleCharacterTyped(e.key, e.key);
    }
  });

  hiddenInput.addEventListener("beforeinput", (e) => {
    if (performance.now() - lastKeydownHandledAt < 50) {
      e.preventDefault();
    }
  });

  // Fallback for virtual IME keyboards (e.g. Android Gboard / Neko Keyboard typing directly)
  hiddenInput.addEventListener("input", (e) => {
    if (e.isComposing) return;
    if (performance.now() - lastKeydownHandledAt < 50) {
      hiddenInput.value = typedBuffer;
      return;
    }
    const val = hiddenInput.value;
    if (val.length > typedBuffer.length) {
      const added = val.slice(typedBuffer.length);
      for (const ch of Array.from(added)) handleCharacterTyped(ch);
    }
    hiddenInput.value = typedBuffer;
  });

  // Writing Drill handlers
  el("btnCheckSentence").onclick = () => {
    const drill = WRITING_DRILLS[writingDrillIdx % WRITING_DRILLS.length];
    const userVal = el("writingComposerInput").value.trim();
    const fb = el("writingComposerFeedback");
    if (!userVal) {
      fb.textContent = "Please write the English sentence first!";
      fb.style.color = "var(--warn)";
      return;
    }
    if (userVal.toLowerCase().replace(/[.!?]+$/, "") === drill.target.toLowerCase().replace(/[.!?]+$/, "")) {
      fb.textContent = `✓ Excellent! "${drill.target}" — ${drill.explain}`;
      fb.style.color = "var(--ok)";
      speakText(drill.target, voiceRate);
    } else {
      fb.textContent = `Model Sentence: "${drill.target}" · Note: ${drill.explain}`;
      fb.style.color = "var(--accent)";
      speakText(drill.target, voiceRate);
    }
  };
  el("btnNextSentence").onclick = () => {
    writingDrillIdx += 1;
    renderWritingDrill();
  };

  // Custom Pronouncer
  el("btnPronounceCustom").onclick = () => speakText(el("customPronInput").value, voiceRate);
  el("btnPronounceCustomSlow").onclick = () => speakText(el("customPronInput").value, 0.65);

  // Reset stats
  el("btnResetProgress").onclick = () => {
    state.weakKeys = {};
    state.learnedWords = [];
    state.completedSessions = 0;
    state.bestWpm = 0;
    currentItemIdx = 0;
    saveState();
    resetTimedRun(timerDurationSec);
    renderAllPractice();
    renderMasteryTab();
  };
}

renderAllPractice();
renderWritingCoachTab();
renderPhonicsTab();
renderMasteryTab();
wireEvents();
if (window.location.hostname === "type.htet.uk") {
  document.querySelectorAll('a[href="../"]').forEach((a) => {
    a.setAttribute("href", "https://nekofolio.htet.uk/");
  });
}
initSceneFx(el("ntSceneCanvas"), state.sceneTheme || "liquid-glass", el("ntOverlayFxCanvas"));
loadAutoDictionary();
