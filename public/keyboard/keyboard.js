/* Neko Keyboard Microsite Interactive Controller
   Uses Modern Web Guidance patterns: accessible tabs + hidden="until-found" + beforematch,
   <dialog closedby="any"> with pointerdown/pointerup fallback, and popover nav fallback. */
(() => {
  const SHOTS = [
    {
      file: "./screenshots/01-home-hero.jpg",
      cat: "app",
      catLabel: "🏠 App & Setup",
      titleMy: "၁။ Home Screen (v1.9.0) & အမြန်ဖွင့်နည်း",
      titleEn: "Home Status, 2-Step Setup & Live Test Box",
      descMy: "Active & Ready အခြေအနေ၊ 65k+ မြန်မာ + 335,891 Offline Dict + 9 Layouts အကျဉ်းချုပ်နှင့် Messenger/Telegram တွင် ချက်ချင်းသုံးရန် Step 1 & Step 2 ခလုတ်များ ပါဝင်သည်။",
      descEn: "Displays live active status, 65k+ Myanmar + 335,891 Dict + 9 Layouts badge, 2-tap Android IME activation, and instant scratchpad test box.",
    },
    {
      file: "./screenshots/02-seller-profile.jpg",
      cat: "seller",
      catLabel: "🛍️ Seller Mode",
      titleMy: "၂။ Online Shop Seller Mode ဆိုင်ပိုင်ရှင် Profile & Calc",
      titleEn: "Online Shop Profile, Tone Switcher & Invoice Preview",
      descMy: "👩 ရှင့် / 👨 ခင်ဗျာ / ⚪ Neutral Tone ရွေးချယ်မှု၊ ဆိုင်နာမည်၊ KBZPay/WavePay ငွေလွှဲအကောင့်၊ Default ပို့ခ နှင့် Sample Invoice (29,500 ကျပ်ပါရှင့်) ကို App ထဲမှ ချက်ချင်းသိမ်း Copy လုပ်နိုင်သည်။",
      descEn: "Customize shop name, KPay/WavePay line, default delivery fee, and Seller Tone (Female/Male/Neutral) with live MMK invoice preview.",
    },
    {
      file: "./screenshots/03-phonetic-tables.jpg",
      cat: "dict",
      catLabel: "📖 Dict & Phonetic",
      titleMy: "၃။ Phonetic (Myanglish) စာရိုက်နည်း ဇယားများ",
      titleEn: "Built-In Myanglish Phonetic Typing Guide Tables",
      descMy: "ဗျည်းအစ ဇယား (k/kh/g, ky/ch/sh), သရနှင့် အသတ်ဇယား (-a/-ar, -ay/-ae, -aung/-aing) နှင့် နေ့စဉ်သုံး ဝါကျဥပမာများကို App ထဲတွင် ဇယားဖြင့် ကြည့်ရှုနိုင်သည်။",
      descEn: "Full bilingual Myanglish consonant onset, vowel/rhyme ending, and everyday phrase tables with 1-tap Turn On Phonetic CTA.",
    },
    {
      file: "./screenshots/04-smart-settings.jpg",
      cat: "app",
      catLabel: "🏠 App & Setup",
      titleMy: "၄။ Smart Typing & Accessibility ခလုတ်များ",
      titleEn: "Smart Autocorrect, Large Mode & UTN #11 Switches",
      descMy: "Spacebar Autocorrect, သက်ကြီးရွယ်အိုသုံး ခလုတ်ကြီးစနစ် (Large & Clear), Long-Press ဖိနှိပ်အက္ခရာပြ၊ Velthuis Pāḷi, Myanmar Smart Reorder, Number Row နှင့် Popular Apps Smart Bar ခလုတ်များ။",
      descEn: "Toggle Spacebar Autocorrect, Elderly Large Mode, Long-Press hints, Velthuis Pāḷi, Myanmar Smart Reorder, Number Row & Popular Apps Smart Bar.",
    },
    {
      file: "./screenshots/05-notice-community.jpg",
      cat: "app",
      catLabel: "🏠 App & Setup",
      titleMy: "၅။ Audio စမ်းသပ်ခလုတ်, Developer Notice & Community",
      titleEn: "Sound Test, Neko Myanmar Std & Community Links",
      descMy: "SoundPool WAV Test Key Sound ခလုတ်၊ Neko Myanmar Standard GitHub Link နှင့် Developer Status + Email Error Report (`htethtet2025ideahub@gmail.com`) ခလုတ်များ ပါဝင်သည်။",
      descEn: "Includes Test Key Sound button, open-source Neko Myanmar Standard repo link, developer pause notice, and Email bug report shortcut.",
    },
    {
      file: "./screenshots/06-pali-and-dict.jpg",
      cat: "dict",
      catLabel: "📖 Dict & Phonetic",
      titleMy: "၆။ 17-Script Pāḷi Converter & 335k Offline Dictionary",
      titleEn: "PNFO Multi-Script Pāḷi Converter + Offline Dict Search",
      descMy: "Roman `Buddho dhammo saṅgho` ကို မြန်မာပါဠိ `ဗုဒ္ဓေါ ဓမ္မော သင်္ဃော` (သို့ Devanagari / Sinhala) သို့ ပြောင်းပေးပြီး အောက်တွင် 335,891 Offline Dictionary ကို တစ်ဆက်တည်း ရှာဖွေနိုင်သည်။",
      descEn: "Converts Roman/Devanagari/Sinhala/Myanmar Pāḷi via PNFO + UTN #11 and queries the bundled 335,891-entry offline dictionary.",
    },
    {
      file: "./screenshots/07-offline-dict-results.jpg",
      cat: "dict",
      catLabel: "📖 Dict & Phonetic",
      titleMy: "၇။ Ornagai + WordNet + Pāḷi 335,891 ရလဒ်များ + TTS အသံ",
      titleEn: "Rich Offline Dictionary Entries + Pronunciation Speaker",
      descMy: "Ornagai (`111,232`), Tipiṭaka Pāḷi (`12,000`), WordNet (`212,659`) စုစုပေါင်း 335,891 စကားလုံးများကို IPA, မြန်မာအနက်, ဥပမာဝါကျ နှင့် Speaker TTS အသံထွက်ပါ အင်တာနက်မလို ရှာနိုင်သည်။",
      descEn: "Shows Ornagai EN→MY definitions, WordNet senses, IPA phonetics, example sentences, Voice Mic search (`🎙️`), and TTS speaker buttons.",
    },
    {
      file: "./screenshots/08-layouts-9.jpg",
      cat: "layouts",
      catLabel: "☸ Layouts & Pāḷi",
      titleMy: "၈။ မြန်မာ & ပါဠိ Layout ၉ မျိုး ရွေးချယ်စာမျက်နှာ",
      titleEn: "9 Built-In Myanmar, Pāḷi & Phonetic Keyboard Layouts",
      descMy: "Gboard မြန်မာစံ (Default), Neko Smart (`ဟ ရ ဝ ယ` အပြင်တန်း), Frozen ဖုန်းစတိုင်, ဇော်ဂျီလက်ကွက် → Unicode အစစ်ထွက် (`ပ+ါ+ေ+စ → ပါစေ`) တို့ကို တစ်ချက်နှိပ် ပြောင်းနိုင်သည်။",
      descEn: "Compare and activate Gboard Myanmar Default, Neko Smart (base-row ဟ ရ ဝ ယ), Frozen Phone, Zawgyi-Feel Unicode Output & more.",
    },
    {
      file: "./screenshots/09-themes-pastel.jpg",
      cat: "themes",
      catLabel: "🎨 Themes & Tools",
      titleMy: "၉။ Pastel Liquid Glass Theme များ (Sakura, Coquette...)",
      titleEn: "16 Cute Liquid Glass Themes — Soft Pastel Collection",
      descMy: "Sakura Milk, Coquette Ribbon, Ballet Silk Rose, Strawberry Cream, Cotton Candy, Baby Sky Cloud, Peachy Kawaii နှင့် Lavender Dream Theme များ ပါဝင်သည်။",
      descEn: "Interactive preview swatches for Sakura Milk, Coquette Ribbon, Ballet Silk Rose, Strawberry Cream, Cotton Candy, Baby Sky, Peach & Lavender.",
    },
    {
      file: "./screenshots/10-themes-matcha-dark.jpg",
      cat: "themes",
      catLabel: "🎨 Themes & Tools",
      titleMy: "၁၀။ Matcha Milk, Starry Velvet Dark & ခလုတ်ပုံစံ/အသံ",
      titleEn: "Matcha Milk Active, Dark Velvet, Key Shape & SoundPop",
      descMy: "Matcha Milk, Starry Velvet Dark, Transgirl Blossom, Honey Vanilla, Pink Sugar Xmas Theme များနှင့် Key Shape ၄ မျိုး (`Marshmallow`, `Cute Pill`) + Cute Typing Sound ၅ မျိုး ရွေးချယ်မှု။",
      descEn: "Shows Matcha Milk, Starry Velvet Dark, Transgirl Blossom & Xmas themes alongside Key Shape (4 styles) and SoundPool Typing Sound presets.",
    },
    {
      file: "./screenshots/11-one-handed-toggles.jpg",
      cat: "themes",
      catLabel: "🎨 Themes & Tools",
      titleMy: "၁၁။ လက်တစ်ဖက်ရိုက်စနစ် & Kawaii Tactile Features",
      titleEn: "One-Handed Mode, Heart Bursts & Clipboard Zawgyi Fix",
      descMy: "Full Width / Left Hand / Right Hand, Swipe-Up Shift, Heart & Sparkle Burst, Kawaii Lace, Soft Vibration, Auto-Cap & Double-Space Period နှင့် Clipboard Zawgyi→Unicode Fix ခလုတ်များ။",
      descEn: "Switch between Full, Left-Hand, and Right-Hand layouts plus heart bursts, swipe-up shift, haptic feedback, and Zawgyi clipboard fix.",
    },
    {
      file: "./screenshots/12-quick-snippets.jpg",
      cat: "app",
      catLabel: "🏠 App & Setup",
      titleMy: "၁၂။ Quick Snippets နှင့် ကိုယ်ပိုင်စကားစုများ",
      titleEn: "Pinned Quick Snippets & Kaomoji Storage",
      descMy: "အမည်, Email, လိပ်စာ, မကြာခဏသုံး စကားစုများ (`မင်္ဂလာပါ 🌸`, `ဟုတ်ကဲ့ရှင့် 🎀`, `Namo tassa... ☸`) ကို ကိုယ်တိုင်ထည့်သွင်း သိမ်းဆည်းနိုင်သည် (Password များကို ဘယ်တော့မှ မသိမ်းပါ)။",
      descEn: "Save frequently used phrases, addresses, email lines, Pāḷi verses & kaomoji (`Password` fields are strictly excluded).",
    },
    {
      file: "./screenshots/13-ime-myanmar-gboard.jpg",
      cat: "layouts",
      catLabel: "☸ Layouts & Pāḷi",
      titleMy: "၁၃။ System Keyboard အစစ် — Gboard မြန်မာစံ + Mascot",
      titleEn: "Live Android IME — Gboard Standard + Neko Mascot",
      descMy: "တကယ့်စာရိုက်စဉ် ပေါ်လာပုံ: Mini Neko Mascot, `မြန်မာ` + `💬 Ph` Quick Pills, Toolbar Icons (`🎀 🛍️ 🎙️ 📖 📘 🚀`), Predictive Suggestions နှင့် Long-press Hint များ။",
      descEn: "System Keyboard in action: Mini Neko Mascot, quick `💬 Ph` switch, Seller `🛍️` button, Burmese predictions & corner long-press key hints.",
    },
    {
      file: "./screenshots/14-ime-seller-greeting.jpg",
      cat: "seller",
      catLabel: "🛍️ Seller Mode",
      titleMy: "၁၄။ Keyboard ထဲမှ Seller Mode `🛍️` (Replies + 👩 ရှင့် / 👨 ခင်ဗျာ)",
      titleEn: "In-Keyboard Seller Panel — Adaptive Tones & `;mg` Replies",
      descMy: "Keyboard Toolbar မှ `🛍️` ကို နှိပ်ရုံဖြင့် `👩 ရှင့်` / `👨 ခင်ဗျာ` / `⚪ Neutral` Tone Switcher, `Replies / Calc / ;Codes / Form / Vocab` Tabs, `;mg → မင်္ဂလာပါရှင့်။` နှင့် ⭐ Favorite ခလုတ်တို့ ပေါ်လာသည်။",
      descEn: "Inside Messenger/TikTok/Telegram: switch between Female/Male/Neutral tones, filter 16 reply categories, star favorites, or 1-tap insert.",
    },
    {
      file: "./screenshots/15-ime-seller-orders.jpg",
      cat: "seller",
      catLabel: "🛍️ Seller Mode",
      titleMy: "၁၅။ Seller Mode Orders & Color/Size Confirmation Replies",
      titleEn: "Seller Mode Orders Category — `;color` & `;size` Shortcuts",
      descMy: "`Orders` Category ထဲတွင် အော်ဒါတင်ရန် စာသားများ၊ `;color → ဘယ်အရောင်လေး ယူမလဲရှင့်။`, `;size → ဘယ်ဆိုဒ်လေး ယူမလဲရှင့်။` တို့ကို ၁ ချက်နှိပ် ပို့နိုင်သည်။",
      descEn: "Browse Orders templates with `;color` and `;size` inline shortcut reminders tailored to the currently selected seller tone.",
    },
    {
      file: "./screenshots/16-ime-english-grammar.jpg",
      cat: "layouts",
      catLabel: "☸ Layouts & Pāḷi",
      titleMy: "၁၆။ English QWERTY + Smart Starter & Grammar Bar",
      titleEn: "English QWERTY + Contextual Writing Starters",
      descMy: "English Mode တွင် Contextual `📘 Starter` (`I would like to`, `In my opinion,`, `Could you please`), Number row ပေါ်ရှိ မြန်မာဂဏန်း Long-press hints နှင့် Global/Emoji switches ပါဝင်သည်။",
      descEn: "English QWERTY layout featuring contextual English sentence starters (`📘 Starter`), diacritic long-press hints & Myanmar numeral alternates.",
    },
    {
      file: "./screenshots/17-ime-phonetic-myanglish.jpg",
      cat: "dict",
      catLabel: "📖 Dict & Phonetic",
      titleMy: "၁၇။ Live `MY · Phonetic` (Myanglish) စာရိုက်မုဒ်",
      titleEn: "Hybrid Phonetic Myanglish Bar (`Phonetic` / `Phrase` / `Bulk`)",
      descMy: "`💬 Ph` ကို နှိပ်လိုက်သည်နှင့် QWERTY Keyboard အပေါ်တွင် `💬 Phonetic`, `📝 Phrase OFF`, `✨ Bulk Convert`, `📖 Guide` Strip တက်လာပြီး `MY · Phonetic 💬` Spacebar ဖြင့် စာရိုက်နိုင်သည်။",
      descEn: "Dedicated `MY · Phonetic` strip with mode cycler (`Phonetic`/`⚡ Live`/`🌐 Mixed`), `Phrase` clause toggle, `Bulk Convert` & inline `📖 Guide`.",
    },
    {
      file: "./screenshots/18-ime-pali-roman-studio.jpg",
      cat: "layouts",
      catLabel: "☸ Layouts & Pāḷi",
      titleMy: "၁၈။ Universal ပါဠိ & တိုင်းရင်းသား Studio (`☸`)",
      titleEn: "Pāḷi Universal Studio — Stacking, Kinzi & Multi-Script",
      descMy: "`☸ ပါဠိ/Roman`, `❖ သင်္ကေတ (၇)`, `🗣️ တိုင်းရင်းသား`, `◌္ ဆင့်`, `င်္ ကင်းစီး`, Script Switch (`မြန်မာ / Roman / Devanagari / Sinhala`) နှင့် Pāḷi Quick Chips (`Buddha, Dhamma, Saṅgha, Nibbāna`)।",
      descEn: "1-tap Stacking (`◌္`), Kinzi (`င်္`), 17-script Roman-to-Myanmar Pāḷi converter chips, ethnic scripts, and categorized symbols.",
    },
    {
      file: "./screenshots/19-ime-pali-37-conjuncts.jpg",
      cat: "app",
      catLabel: "🏠 App & Setup",
      titleMy: "၁၉။ ပါဌ်ဆင့် ၃၇ မျိုး (1-Tap Stacked Conjuncts Grid)",
      titleEn: "37 Stacked Pāḷi & Myanmar Conjuncts (1-Tap Insert)",
      descMy: "`က္က, က္ခ, ဂ္ဂ, ဂ္ဃ, င်္က, င်္ဂ, စ္စ, စ္ဆ, ဇ္ဇ, ည္ည, ဋ္ဋ, ဋ္ဌ, ဍ္ဍ, ဍ္ဎ, ဏ္ဍ, ဏ္ဏ, တ္တ, တ္ထ...` စသော ပါဌ်ဆင့် ၃၇ မျိုးကို Shift/Virama ရှာစရာမလိုဘဲ ၁ ချက်နှိပ် ရိုက်ထည့်နိုင်သည်။",
      descEn: "Dedicated visual grid of all 37 classical stacked Myanmar/Pāḷi conjuncts ready for single-tap insertion into documents or chats.",
    },
    {
      file: "./screenshots/20-ime-mini-calculator.jpg",
      cat: "themes",
      catLabel: "🎨 Themes & Tools",
      titleMy: "၂၀။ Keyboard အတွင်း Mini Calculator (`🧮`)",
      titleEn: "Built-In Mini Calculator With 1-Tap Result Insert",
      descMy: "Calculator App သီးသန့်ဖွင့်စရာမလိုဘဲ Keyboard ထဲတွင် ဂဏန်းပေါင်းနှုတ်မြှောက်စား (`+ − × ÷`) တွက်ချက်ပြီး `✨ Insert` ခလုတ်ဖြင့် Chat ထဲ တိုက်ရိုက်ထည့်နိုင်သည်။",
      descEn: "Calculate totals inside any messaging app without switching screens and tap `✨ Insert` to paste the answer directly.",
    },
    {
      file: "./screenshots/21-ime-cursor-pad.jpg",
      cat: "themes",
      catLabel: "🎨 Themes & Tools",
      titleMy: "၂၁။ Cursor & Text Edit Pad (`✥`)",
      titleEn: "Precision Cursor Navigation & Clipboard Edit Pad",
      descMy: "မြန်မာစာလုံးရှည်များ တည်းဖြတ်ရာတွင် `Home`, `End`, `▲ ▼ ◀ ▶`, `Select`, `All`, `Cut`, `Copy`, `Paste`, `Undo`, `Del` ခလုတ်ကြီးများဖြင့် တိကျစွာ ရွှေ့ပြင်နိုင်သည်။",
      descEn: "Desktop-style arrow keys, Select, Select All, Cut, Copy, Paste, Undo & Delete built right into the Android keyboard drawer.",
    },
    {
      file: "./screenshots/22-ime-live-resize.jpg",
      cat: "themes",
      catLabel: "🎨 Themes & Tools",
      titleMy: "၂၂။ Keyboard အမြင့်, Font & Bottom Space Real-Time Resize (`📏`)",
      titleEn: "Live Keyboard Height, Key Font & Bottom Cushion Sliders",
      descMy: "Keyboard ဖွင့်ထားရင်း `Keyboard အမြင့် (Height 123%)`, `စာလုံးအရွယ်အစား (Key Font 100%)` နှင့် `အောက်ခြေအကွာအဝေး (Bottom Space 6dp)` တို့ကို Slider ဆွဲ၍ ချက်ချင်း ချိန်ညှိနိုင်သည်။",
      descEn: "Fine-tune keyboard height, key font scale, and bottom cushion clearance live while typing.",
    },
  ];

  // 1. Mobile Popover Fallback (Safari < 17) + auto close on link click
  const menu = document.getElementById("site-menu");
  const menuBtn = document.querySelector(".menu-button");
  if (menu && menuBtn) {
    const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
    if (!supportsPopover) {
      menuBtn.addEventListener("click", () => {
        menu.classList.toggle("is-open-fallback");
      });
    }
    menu.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        if (supportsPopover && menu.matches(":popover-open")) {
          menu.hidePopover();
        } else {
          menu.classList.remove("is-open-fallback");
        }
      });
    });
  }

  // 2. View Mode (Overview vs Detailed), Language & Theme Toggles
  const viewBtns = [...document.querySelectorAll("[data-view-pick]")];
  function setViewMode(mode) {
    document.body.setAttribute("data-view", mode);
    viewBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.viewPick === mode)));
  }
  viewBtns.forEach((b) => b.addEventListener("click", () => setViewMode(b.dataset.viewPick || "detailed")));

  const langBtns = [...document.querySelectorAll("[data-lang-pick]")];
  function setLang(lang) {
    document.body.setAttribute("data-lang", lang);
    langBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langPick === lang)));
  }
  langBtns.forEach((b) => b.addEventListener("click", () => setLang(b.dataset.langPick || "bi")));

  const themeBtn = document.getElementById("themeToggleBtn");
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (themeBtn && metaScheme) {
    themeBtn.addEventListener("click", () => {
      const cur = metaScheme.getAttribute("content") || "light dark";
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      const isDarkNow = cur === "dark" || (cur === "light dark" && prefersDark);
      const next = isDarkNow ? "light" : "dark";
      metaScheme.setAttribute("content", next);
      try { localStorage.setItem("neko-kb-scheme", next); } catch (_) {}
    });
  }

  // 3. Hero Phone Switcher
  const heroImg = document.getElementById("heroPreviewImg");
  const heroBtns = [...document.querySelectorAll("[data-hero-shot]")];
  heroBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const src = btn.getAttribute("data-hero-shot");
      if (src && heroImg) heroImg.src = src;
      heroBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
    });
  });

  // 4. Accessible Feature Tabs + hidden="until-found" + beforematch (Modern Web Guidance)
  const tabsShell = document.getElementById("featureTabsShell");
  const tabs = tabsShell ? [...tabsShell.querySelectorAll('[role="tab"]')] : [];
  const panels = tabsShell ? [...tabsShell.querySelectorAll('[role="tabpanel"]')] : [];

  function activateTab(nextTab, moveFocus = false) {
    tabs.forEach((tab, idx) => {
      const isSel = tab === nextTab;
      tab.setAttribute("aria-selected", String(isSel));
      tab.tabIndex = isSel ? 0 : -1;
      const panel = panels[idx];
      if (panel) {
        if (isSel) {
          panel.removeAttribute("hidden");
          panel.tabIndex = 0;
        } else {
          panel.setAttribute("hidden", "until-found");
          panel.removeAttribute("tabindex");
        }
      }
    });
    nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (moveFocus) nextTab.focus();
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => activateTab(tab));
    tab.addEventListener("keydown", (ev) => {
      let nextIdx = idx;
      if (ev.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
      else if (ev.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (ev.key === "Home") nextIdx = 0;
      else if (ev.key === "End") nextIdx = tabs.length - 1;
      else return;
      ev.preventDefault();
      activateTab(tabs[nextIdx], true);
    });
  });

  if (tabsShell) {
    tabsShell.addEventListener("beforematch", (ev) => {
      const matchedPanel = ev.target && ev.target.closest ? ev.target.closest('[role="tabpanel"]') : null;
      const idx = matchedPanel ? panels.indexOf(matchedPanel) : -1;
      if (idx >= 0 && tabs[idx]) activateTab(tabs[idx], false);
    });
    // Fallback for browsers without hidden="until-found" / onbeforematch (e.g. Safari)
    if (!("onbeforematch" in HTMLElement.prototype)) {
      panels.forEach((p, idx) => {
        if (idx !== 0) p.setAttribute("hidden", "");
      });
    }
  }

  // 5. Interactive Seller Tone Demo (Female ရှင့် / Male ခင်ဗျာ / Neutral)
  const toneBtns = [...document.querySelectorAll("[data-seller-tone]")];
  const sellerDemoBox = document.getElementById("sellerToneDemoBox");
  const shortcutBody = document.getElementById("shortcutDemoBody");
  const TONE_DATA = {
    female: {
      demo:
        "💬 Reply: မင်္ဂလာပါရှင့်။ ဘာလေးများ သိချင်လဲမေးမြန်းနိုင်ပါတယ်ရှင့်။\n" +
        "🧾 Invoice Balance: စုစုပေါင်း — 29,500 ကျပ် · ကျန်ငွေ — 29,500 ကျပ်ပါရှင့်။",
      rows: [
        [";mg", "မင်္ဂလာပါရှင့်။ ဘာလေးများ သိချင်လဲမေးမြန်းနိုင်ပါတယ်ရှင့်။"],
        [";price", "ဈေးနှုန်းက {price} ကျပ်ပါရှင့်။"],
        [";ss", "Instock အသင့်ရှိပါတယ်ရှင့်။"],
        [";cod", "အိမ်အရောက်ငွေချေ (COD) ရပါတယ်ရှင့်။"],
        [";form", "အမည် / ဖုန်း / လိပ်စာ / ပစ္စည်း Order Form ဖြည့်ပေးပါရှင့်။"],
        [";ty", "အားပေးမှုအတွက် ကျေးဇူးအများကြီးတင်ပါတယ်ရှင့်။"],
      ],
    },
    male: {
      demo:
        "💬 Reply: မင်္ဂလာပါခင်ဗျာ။ ဘာလေးများ သိချင်လဲမေးမြန်းနိုင်ပါတယ်ခင်ဗျာ။\n" +
        "🧾 Invoice Balance: စုစုပေါင်း — 29,500 ကျပ် · ကျန်ငွေ — 29,500 ကျပ်ပါခင်ဗျာ။",
      rows: [
        [";mg", "မင်္ဂလာပါခင်ဗျာ။ ဘာလေးများ သိချင်လဲမေးမြန်းနိုင်ပါတယ်ခင်ဗျာ။"],
        [";price", "ဈေးနှုန်းက {price} ကျပ်ပါခင်ဗျာ။"],
        [";ss", "Instock အသင့်ရှိပါတယ်ခင်ဗျာ။"],
        [";cod", "အိမ်အရောက်ငွေချေ (COD) ရပါတယ်ခင်ဗျာ။"],
        [";form", "အမည် / ဖုန်း / လိပ်စာ / ပစ္စည်း Order Form ဖြည့်ပေးပါခင်ဗျာ။"],
        [";ty", "အားပေးမှုအတွက် ကျေးဇူးအများကြီးတင်ပါတယ်ခင်ဗျာ။"],
      ],
    },
    neutral: {
      demo:
        "💬 Reply: မင်္ဂလာပါ။ ဘာများ သိချင်လဲ မေးမြန်းနိုင်ပါသည်။\n" +
        "🧾 Invoice Balance: စုစုပေါင်း — 29,500 ကျပ် · ကျန်ငွေ — 29,500 ကျပ်ပါ။",
      rows: [
        [";mg", "မင်္ဂလာပါ။ ဘာများ သိချင်လဲ မေးမြန်းနိုင်ပါသည်။"],
        [";price", "ဈေးနှုန်းက {price} ကျပ်ပါ။"],
        [";ss", "Instock အသင့်ရှိပါသည်။"],
        [";cod", "အိမ်အရောက်ငွေချေ (COD) ရပါသည်။"],
        [";form", "အမည် / ဖုန်း / လိပ်စာ / ပစ္စည်း Order Form ဖြည့်ပေးပါ။"],
        [";ty", "အားပေးမှုအတွက် ကျေးဇူးအများကြီးတင်ပါသည်။"],
      ],
    },
  };

  function applyToneDemo(toneId) {
    const spec = TONE_DATA[toneId] || TONE_DATA.female;
    if (sellerDemoBox) sellerDemoBox.textContent = spec.demo;
    if (shortcutBody) {
      shortcutBody.replaceChildren(
        ...spec.rows.map(([code, txt]) => {
          const tr = document.createElement("tr");
          const td1 = document.createElement("td");
          const c = document.createElement("code");
          c.textContent = code;
          td1.appendChild(c);
          const td2 = document.createElement("td");
          td2.textContent = txt;
          tr.append(td1, td2);
          return tr;
        })
      );
    }
    toneBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sellerTone === toneId)));
  }
  toneBtns.forEach((b) => b.addEventListener("click", () => applyToneDemo(b.dataset.sellerTone || "female")));
  applyToneDemo("female");

  // 6. Screenshots Showcase Grid + Native <dialog closedby="any"> Lightbox
  const grid = document.getElementById("screenshotsGrid");
  const filterBtns = [...document.querySelectorAll("[data-shot-cat]")];
  const dialog = document.getElementById("lightboxDialog");
  const lbImg = document.getElementById("lightboxImg");
  const lbCat = document.getElementById("lightboxCat");
  const lbTitle = document.getElementById("lightboxTitle");
  const lbDescMy = document.getElementById("lightboxDescMy");
  const lbDescEn = document.getElementById("lightboxDescEn");
  const lbCounter = document.getElementById("lightboxCounter");
  const lbPrev = document.getElementById("lightboxPrevBtn");
  const lbNext = document.getElementById("lightboxNextBtn");

  let activeCat = "all";
  let visibleShots = SHOTS;
  let currentShotIdx = 0;

  function updateLightboxContent() {
    const item = visibleShots[currentShotIdx] || SHOTS[0];
    if (!item) return;
    if (lbImg) {
      lbImg.src = item.file;
      lbImg.alt = item.titleEn;
    }
    if (lbCat) lbCat.textContent = item.catLabel;
    if (lbTitle) lbTitle.textContent = item.titleMy;
    if (lbDescMy) lbDescMy.textContent = item.descMy;
    if (lbDescEn) lbDescEn.textContent = item.descEn;
    if (lbCounter) lbCounter.textContent = `${currentShotIdx + 1} / ${visibleShots.length}`;
  }

  function openLightbox(idx) {
    currentShotIdx = idx;
    updateLightboxContent();
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  function renderShots() {
    if (!grid) return;
    visibleShots = activeCat === "all" ? SHOTS : SHOTS.filter((s) => s.cat === activeCat);
    const cards = visibleShots.map((item, idx) => {
      const card = document.createElement("article");
      card.className = "shot-card";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shot-trigger";
      btn.setAttribute("aria-label", `Inspect screenshot: ${item.titleEn}`);
      btn.addEventListener("click", () => openLightbox(idx));

      const img = document.createElement("img");
      img.src = item.file;
      img.alt = item.titleEn;
      img.loading = "lazy";
      btn.appendChild(img);

      const body = document.createElement("div");
      body.className = "shot-body";

      const badge = document.createElement("span");
      badge.className = "shot-cat";
      badge.textContent = item.catLabel;

      const h3 = document.createElement("h3");
      h3.textContent = item.titleMy;

      const p = document.createElement("p");
      p.textContent = item.descMy;

      body.append(badge, h3, p);
      card.append(btn, body);
      return card;
    });
    grid.replaceChildren(...cards);
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCat = btn.dataset.shotCat || "all";
      filterBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
      renderShots();
    });
  });
  renderShots();

  if (lbPrev) {
    lbPrev.addEventListener("click", () => {
      currentShotIdx = (currentShotIdx - 1 + visibleShots.length) % visibleShots.length;
      updateLightboxContent();
    });
  }
  if (lbNext) {
    lbNext.addEventListener("click", () => {
      currentShotIdx = (currentShotIdx + 1) % visibleShots.length;
      updateLightboxContent();
    });
  }
  if (dialog) {
    dialog.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        currentShotIdx = (currentShotIdx - 1 + visibleShots.length) % visibleShots.length;
        updateLightboxContent();
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        currentShotIdx = (currentShotIdx + 1) % visibleShots.length;
        updateLightboxContent();
      }
    });
    // Light-dismiss fallback for browsers without <dialog closedby="any"> (e.g. Safari)
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (ev) => {
        const r = dialog.getBoundingClientRect();
        return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (ev) => { pressedOutside = outside(ev); });
      dialog.addEventListener("pointerup", (ev) => { if (pressedOutside && outside(ev)) dialog.close(); });
    }
  }

  // 7. Copy SHA-256 button
  const copyBtn = document.getElementById("copyShaBtn");
  const shaText = document.getElementById("shaText");
  if (copyBtn && shaText) {
    copyBtn.addEventListener("click", async () => {
      const val = shaText.textContent || "";
      try {
        await navigator.clipboard.writeText(val);
        copyBtn.textContent = "✓ Copied!";
      } catch {
        copyBtn.textContent = "Copied text ready";
      }
      setTimeout(() => { copyBtn.textContent = "📋 Copy SHA-256"; }, 1800);
    });
  }
})();
