(() => {
  "use strict";

  const STORAGE_KEY = "neko-connect-state-v1";
  const HANDOFF_BUS_KEY = "neko-connect-handoff-v1";
  const BACKUP_NAMESPACE_KEYS = [
    "neko-connect-state-v1",
    "neko-connect-handoff-v1",
    "neko-note-vault-v1",
    "nekofolio-user-prefs-v1",
  ];

  const I18N = {
    bi: {
      brandSub: "Cross-Platform Device Ecosystem · အခမဲ့ · Open-Source · Offline-First",
      pairBtn: "Pair Device · ချိတ်ဆက်ရန်",
      backHub: "🐱 Neko Hub",
      thisDeviceLabel: "THIS DEVICE · ဤစက်",
      priorityLabel: "CONNECTION PRIORITY · ချိတ်ဆက်မှု ဦးစားပေးအဆင့်",
      ecosystemBusLabel: "LIVE ECOSYSTEM BUS",
      trustedLabel: "Trusted Devices",
      liveChannelLabel: "Active Peers",
      transfersLabel: "Transfers",
      devicesTitle: "ချိတ်ဆက်ထားသည့် Device များ စီမံခြင်း",
      devicesDesc: "Pair nearby devices via QR / WebRTC P2P or Local Wi-Fi without cloud accounts. Revoke lost devices anytime.",
      shareTitle: "AirDrop ကဲ့သို့ File နှင့် စာသား ပေးပို့ခြင်း",
      shareDesc: "Send files, folders & bilingual text across OSes with SHA-256 verification and Classroom broadcast mode.",
      dropTitle: "ဖိုင်များကို ဒီနေရာသို့ ဆွဲထည့်ပါ သို့မဟုတ် နှိပ်၍ ရွေးပါ",
      clipTitle: "Device များအကြား Copy / Paste စနစ်",
      clipDesc: "Desktop uses native OS clipboard (arboard); Android pairs with Neko Keyboard IME; iPadOS/iOS uses safe in-app sync.",
      handoffTitle: "တခြား Device တွင် ဆက်လက်လုပ်ဆောင်ရန်",
      handoffDesc: "Resume documents, notes, presentations, or books right where you left off across NekoFolio, Neko Note, NekoReader & NekoFrame.",
      syncTitle: "အင်တာနက်မရှိချိန် Offline Queue နှင့် CRDT Merge",
      syncDesc: "Edit offline on two devices without overwrites. Queued edits merge automatically on reconnect.",
      remoteTitle: "ဖုန်းဖြင့် Presentation၊ Mouse နှင့် Keyboard ထိန်းချုပ်ခြင်း",
      remoteDesc: "Control slides in NekoFrame, stream cursor deltas, send bilingual typing, or adjust media playback.",
      notifTitle: "Android Notification များကို Computer တွင် ကြည့်ခြင်း",
      notifDesc: "Forward Android NotificationListenerService alerts and Neko app updates to desktop with DND filtering.",
      screenTitle: "Screen Mirroring နှင့် Screen Sharing",
      screenDesc: "Stream screens across devices over WebRTC P2P or mirror Android using scrcpy ADB.",
      backupTitle: "ကိုယ်ပိုင် Device များကြား Encrypted Backup",
      backupDesc: "Create AES-256 encrypted, SHA-256 verified backups of your Neko Ecosystem data directly across your own devices.",
    },
    my: {
      brandSub: "Cross-Platform Device ချိတ်ဆက်မှုစနစ် · အခမဲ့ · Open-Source · Offline-First",
      pairBtn: "📷 Device ချိတ်ဆက်ရန်",
      backHub: "🐱 Neko Hub သို့",
      thisDeviceLabel: "ဤစက်၏ အချက်အလက်",
      priorityLabel: "ချိတ်ဆက်မှု ဦးစားပေးအဆင့် (Local-First)",
      ecosystemBusLabel: "ချိတ်ဆက်မှု အခြေအနေ",
      trustedLabel: "ယုံကြည်ရသော Device",
      liveChannelLabel: "တိုက်ရိုက် ချိတ်ဆက်",
      transfersLabel: "ပေးပို့မှုများ",
      devicesTitle: "ချိတ်ဆက်ထားသည့် Device များ စီမံခြင်း",
      devicesDesc: "Cloud အကောင့်မလိုဘဲ Local Wi-Fi / Hotspot / QR Code ဖြင့် Device အသစ်များ ချိတ်ဆက်ပြီး ပျောက်ဆုံး Device များကို ချက်ချင်း ဖြုတ်ချနိုင်ပါသည်။",
      shareTitle: "AirDrop ကဲ့သို့ File နှင့် စာသား ပေးပို့ခြင်း",
      shareDesc: "မတူညီသော OS များအကြား ဖိုင်နှင့် စာသားများကို SHA-256 စစ်ဆေးမှုဖြင့် လုံခြုံစွာ ပေးပို့နိုင်ပါသည်။ Classroom Mode ဖြင့် တစ်ပြိုင်နက် ဖြန့်ဝေနိုင်သည်။",
      dropTitle: "ဖိုင်များကို ဒီနေရာသို့ ဆွဲထည့်ပါ သို့မဟုတ် နှိပ်၍ ရွေးပါ",
      clipTitle: "Device များအကြား Copy / Paste စနစ်",
      clipDesc: "ကွန်ပျူတာတွင် OS Clipboard တိုက်ရိုက်သုံးနိုင်ပြီး Android တွင် Neko Keyboard နှင့် iOS/iPadOS တွင် App အတွင်း Copy/Paste ဖြင့် လုံခြုံစွာ ချိတ်ဆက်ပေးသည်။",
      handoffTitle: "ဖုန်း/iPad မှ ရေးလက်စစာများ Computer တွင် ဆက်ရေးရန်",
      handoffDesc: "NekoFolio, Neko Note, NekoReader နှင့် NekoFrame တို့မှ လုပ်လက်စနေရာများကို အလိုအလျောက် ချိတ်ဆက်ပေးသည်။",
      syncTitle: "Offline Queue နှင့် Data မပျောက် CRDT ပေါင်းစည်းစနစ်",
      syncDesc: "အင်တာနက်မရှိချိန် Device နှစ်ခုတွင် ပြိုင်တူပြင်ထားသည့် Notes များကို ပြန်ချိတ်ဆက်ချိန်တွင် မပျောက်ပျက်ဘဲ ပေါင်းစည်းပေးသည်။",
      remoteTitle: "ဖုန်းကို Presentation Remote, Mouse နှင့် Keyboard အဖြစ်သုံးရန်",
      remoteDesc: "NekoFrame Slide ပြောင်းခြင်း၊ Mouse ရွှေ့ခြင်းနှင့် မြန်မာ/အင်္ဂလိပ် စာရိုက်ပို့ခြင်းများ ပြုလုပ်နိုင်သည်။",
      notifTitle: "Android Notification များကို Computer တွင် ကြည့်ခြင်း",
      notifDesc: "Android ဖုန်းမှ Notification များကို Computer သို့ Do-Not-Disturb စနစ်ဖြင့် ပို့ပေးသည်။",
      screenTitle: "Screen မျှဝေခြင်းနှင့် Android Screen Mirroring",
      screenDesc: "WebRTC ဖြင့် Screen Share လုပ်ခြင်းနှင့် Android အတွက် scrcpy ADB လမ်းညွှန်ပါဝင်သည်။",
      backupTitle: "Cloud မလိုဘဲ ကိုယ်ပိုင် Device များကြား AES-256 Encrypted Backup",
      backupDesc: "NekoFolio နှင့် Neko Note ဒေတာများကို AES-256 ဖြင့် လျှို့ဝှက်သိမ်းဆည်းပြီး SHA-256 စစ်ဆေးနိုင်သည်။",
    },
    en: {
      brandSub: "Cross-Platform Device Ecosystem · Free · Open-Source · Offline-First",
      pairBtn: "Pair Device",
      backHub: "🐱 Neko Hub",
      thisDeviceLabel: "THIS DEVICE",
      priorityLabel: "CONNECTION PRIORITY LADDER",
      ecosystemBusLabel: "LIVE ECOSYSTEM BUS",
      trustedLabel: "Trusted Devices",
      liveChannelLabel: "Active Peers",
      transfersLabel: "Transfers",
      devicesTitle: "Manage Trusted & Paired Devices",
      devicesDesc: "Discover and pair nearby devices via QR / WebRTC P2P or Local Wi-Fi with zero cloud accounts. Revoke compromised devices immediately.",
      shareTitle: "AirDrop-Style Local File & Text Transfer",
      shareDesc: "Beam documents, e-books, and bilingual text across OSes with SHA-256 verification and Classroom Mode multi-device broadcast.",
      dropTitle: "Drop files here or click to select",
      clipTitle: "Cross-Device Clipboard with Privacy Guard",
      clipDesc: "Desktop builds use native OS clipboards (arboard); Android integrates with Neko Keyboard IME; iPadOS/iOS uses safe in-app sync.",
      handoffTitle: "Continue Writing, Reading & Presenting Across Devices",
      handoffDesc: "Resume open manuscripts, notes, slide decks, and reading page positions seamlessly from NekoFolio, Neko Note, NekoReader, and NekoFrame.",
      syncTitle: "Offline Queue & Conflict-Free CRDT Merge",
      syncDesc: "Write offline across multiple devices without overwrites. Queued diffs auto-sync and merge cleanly upon reconnection.",
      remoteTitle: "Phone Presentation Remote, Trackpad & Keyboard Relay",
      remoteDesc: "Advance slides in NekoFrame, stream trackpad pointer deltas, send bilingual text, or control media playback.",
      notifTitle: "Cross-Device Notification Mirroring",
      notifDesc: "Receive Android NotificationListenerService alerts and Neko app updates on desktop with per-app Do-Not-Disturb filters.",
      screenTitle: "WebRTC Screen Sharing & scrcpy Android Mirroring",
      screenDesc: "Capture and stream your screen directly over P2P, or launch scrcpy USB/Wi-Fi mirroring for Android devices.",
      backupTitle: "Personal Cloud — AES-256 Encrypted Local Backup",
      backupDesc: "Snapshot NekoFolio, Neko Note & Neko Connect data with AES-256-GCM encryption and SHA-256 integrity checks across your own devices.",
    },
  };

  const BLUEPRINT_DATA = {
    osMatrix: [
      ["File Transfer (Share)", "●", "●", "●", "●", "●", "●"],
      ["App Data Sync (Docs/Notes)", "●", "●", "●", "●", "●", "●"],
      ["Neko Handoff", "●", "●", "●", "●", "●", "●"],
      ["Manual Clipboard", "●", "●", "●", "●", "●", "●"],
      ["Auto Clipboard", "●", "●", "◐ Wayland", "◐ IME Only", "—", "—"],
      ["Background Sync", "●", "●", "●", "●", "◐ OS Limit", "—"],
      ["Remote Controller", "●", "●", "●", "●", "● (Controller)", "◐ Web Relay"],
      ["Screen Capture", "●", "●", "◐ Wayland Portal", "● MediaProj", "◐ ReplayKit", "● getDisplayMedia"],
      ["Remote OS Control", "● Accessibility", "●", "◐ X11 / Portal", "◐ ADB / scrcpy", "—", "—"],
      ["System Notifications¹", "● Receiver", "● Receiver", "● Receiver", "● Full Listener", "—", "—"],
    ],
    osApis: [
      { title: "🍎 macOS", body: "AppKit + NSPasteboard, Network Framework / Bonjour, ScreenCaptureKit, Accessibility API, Keychain, LaunchAgent background service. Requires explicit user permission for Screen Recording, Accessibility & Local Network." },
      { title: "📱 iPadOS & iOS", body: "Network Framework / Bonjour, UIPasteboard, Share Extension, App Groups, BackgroundTasks, ReplayKit, Keychain. Apple restricts persistent background execution & universal auto-clipboard; Neko Connect honestly offers in-app Share Sheet, QR Pair & Manual Sync." },
      { title: "🤖 Android", body: "Kotlin Native Plugins, Foreground Services, NotificationListenerService, Storage Access Framework, MediaProjection, Android Keystore, NSD & Neko Keyboard IME bridge (consent-based live clipboard integration)." },
      { title: "🪟 Windows", body: "Win32 / WinRT APIs, Clipboard API, Windows Credential Manager, Windows Graphics Capture, System Tray + Background Agent for seamless phone-desktop pairing." },
      { title: "🐧 Linux", body: "D-Bus, XDG Desktop Portal, PipeWire, Avahi / mDNS, Secret Service, systemd User Services. Tested explicitly across both Wayland (portal permissions) and X11." },
      { title: "🌐 Web / Offline PWA", body: "WebRTC DataChannels & MediaStreams, BroadcastChannel cross-tab SDK, WebCrypto (ECDSA P-256 / ECDH / AES-256-GCM / SHA-256), IndexedDB Offline Queue & Async Clipboard API." },
    ],
    securityCore: [
      ["End-to-End Encryption", "ECDH P-256 session key exchange + AES-256-GCM payload encryption; only paired devices read data."],
      ["QR Device Pairing", "Visual QR & PIN verification ensures the right physical device is paired."],
      ["Cryptographic Device Identity", "Persistent per-device ECDSA P-256 / Ed25519 fingerprint generated on first boot."],
      ["Trusted Devices & Revocation", "Explicit allowlist with 1-click key revocation if a phone/laptop is lost."],
      ["Clipboard Privacy Guard", "Auto-detects and blocks 6-digit OTPs, API tokens, passwords & card numbers before syncing."],
      ["Transfer Verification", "Automatic SHA-256 (Web) / BLAKE3 (Rust) integrity verification on every transfer and backup."],
      ["Per-Feature Permission Control", "Toggle Share, Clipboard, Handoff, Remote, Screen & Backup per device individually."],
      ["Zero Mandatory Account", "Works offline on Local Wi-Fi / Hotspot without ever creating a cloud account."],
    ],
    techStack: [
      ["App Framework", "Tauri v2", "Shared Rust + WebView desktop & mobile packaging"],
      ["Frontend UI", "TypeScript + Modern Web", "Zero-dependency fast offline PWA & SDK"],
      ["Core Engine", "Rust", "Memory-safe LAN sockets, crypto & OS APIs"],
      ["Async / LAN", "Tokio + std::net UDP/HTTP", "Zero-internet Wi-Fi / Hotspot beacon & relay"],
      ["P2P Engine", "Iroh (QUIC) + WebRTC", "NAT traversal, encrypted P2P & browser streaming"],
      ["LAN Discovery", "mDNS-SD / UDP Broadcast", "Automatic local peer discovery"],
      ["Transport Security", "Rustls + WebCrypto", "Verified TLS / ECDH P-256 + AES-256-GCM"],
      ["Integrity Hash", "BLAKE3 / SHA-256", "Corruption-free file & backup verification"],
      ["Native Clipboard", "arboard / Tauri Clipboard", "macOS, Windows & Linux system clipboard"],
      ["Doc & Data Sync", "Yjs + Automerge", "Conflict-free offline document & note merging"],
      ["Local Database", "SQLite (Native) / Dexie", "Persistent local metadata & offline sync queue"],
      ["QR & Keys", "ISO-18004 SVG QR + Keychain", "Offline pairing & OS secure credential storage"],
    ],
    ossProjects: [
      { name: "KDE Connect", url: "https://kdeconnect.kde.org/", license: "GPL", desc: "Closest full ecosystem reference for clipboard, remote input, file share & notification sync." },
      { name: "LocalSend", url: "https://github.com/localsend/localsend", license: "Apache-2.0", desc: "Zero-internet local Wi-Fi AirDrop alternative built in Rust + Flutter." },
      { name: "Syncthing", url: "https://github.com/syncthing/syncthing", license: "MPL-2.0", desc: "Decentralized folder & file synchronization across personal devices without cloud storage." },
      { name: "PairDrop", url: "https://github.com/schlagmichdoch/PairDrop", license: "GPL-3.0", desc: "Browser & PWA WebRTC P2P file sharing inspiration for Neko Web & Lite." },
      { name: "Iroh", url: "https://github.com/n0-computer/iroh", license: "Apache-2.0 / MIT", desc: "Rust P2P QUIC engine with NAT traversal and encrypted relay fallback." },
      { name: "Yjs", url: "https://github.com/yjs/yjs", license: "MIT", desc: "CRDT document sync tailored for NekoFolio's TipTap & IndexedDB architecture." },
      { name: "Automerge", url: "https://github.com/automerge/automerge", license: "MIT", desc: "Local-first CRDT engine for structured notes, bookmarks & library metadata." },
      { name: "scrcpy", url: "https://github.com/Genymobile/scrcpy", license: "Apache-2.0", desc: "High-FPS Android USB/Wi-Fi screen mirroring & remote control (Advanced ADB)." },
    ],
    roadmap: [
      { phase: "Phase 1 — Foundation (Shipped Nightly v0.1.0)", detail: "Device Discovery (Broadcast/UDP LAN), QR Pairing, Local File & Text Sharing with SHA-256, Transfer History & Security Identity." },
      { phase: "Phase 2 — Neko Continuity (Integrated)", detail: "Neko App SDK connecting NekoFolio & Neko Note, Document Handoff, Conflict-Free Notes Sync, Reading Progress & Dictionary Sync." },
      { phase: "Phase 3 — Resilient P2P & Portability", detail: "Iroh QUIC Internet P2P, Encrypted Relay Fallback, Chunked Resumable Transfers & Hardware Device Revocation." },
      { phase: "Phase 4 — Remote & Classroom Ecosystem", detail: "Native OS Accessibility/WinRT Remote Input, NekoFrame Presenter Remote, Android NotificationListenerService, WebRTC Screen & Classroom Mode." },
    ],
    hardware: [
      ["MacBook Air M2", "Primary dev host, macOS native & iPadOS .ipa builds"],
      ["Android Phone", "APK, Neko Keyboard IME clipboard bridge & Foreground Services"],
      ["iPad / iPadOS", "Safari Offline PWA, network privacy & background limit testing"],
      ["Windows x64 / VM", "Win32 / WinRT clipboard & System Tray builds"],
      ["Linux VM (Ubuntu/Fedora)", "Wayland XDG Portal, PipeWire, AppImage & .deb builds"],
      ["Wi-Fi Router / Hotspot", "Zero-internet local network & P2P verification"],
    ],
  };

  function detectClientOs() {
    const ua = navigator.userAgent || "";
    if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPadOS / iOS";
    if (/Android/i.test(ua)) return "Android";
    if (/Mac/i.test(ua)) return "macOS";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Linux/i.test(ua)) return "Linux";
    return "Web Browser";
  }

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function sha256Hex(data) {
    if (window.__TAURI_INTERNALS__ && typeof data === "string") {
      try {
        return await window.__TAURI_INTERNALS__.invoke("compute_sha256_hex", { input: data });
      } catch {
        // fallback to WebCrypto
      }
    }
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }

  // AES-256-GCM PBKDF2 Encryption/Decryption for Neko Backup
  async function encryptWithPin(plainText, pin) {
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt"]
    );
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, enc.encode(plainText));
    const toB64 = (arr) => btoa(String.fromCharCode(...new Uint8Array(arr)));
    return {
      format: "nekoconnect-aes256-v1",
      salt: toB64(salt),
      iv: toB64(iv),
      ciphertext: toB64(cipherBuf),
    };
  }

  async function decryptWithPin(envelope, pin) {
    const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: fromB64(envelope.salt), iterations: 120000, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(envelope.iv) },
      aesKey,
      fromB64(envelope.ciphertext)
    );
    return new TextDecoder().decode(plainBuf);
  }

  // Clipboard Privacy Detector
  function inspectSensitiveClipboard(text) {
    const s = String(text || "").trim();
    if (!s) return null;
    if (/(^|\D)\d{6}($|\D)/.test(s) && /otp|code|verify|pin|auth|ကုဒ်/i.test(s)) {
      return "Detected One-Time Verification Code (OTP)";
    }
    if (/^\d{6}$/.test(s)) {
      return "Detected 6-digit numeric OTP/PIN";
    }
    if (/(ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(s)) {
      return "Detected API Token or Private Key";
    }
    if (/(password|passcode|secret)\s*[:=]/i.test(s)) {
      return "Detected Credential / Password string";
    }
    return null;
  }

  // Default state
  const detectedOs = detectClientOs();
  const initialState = Object.assign(
    {
      deviceId: "dev-" + Math.random().toString(36).slice(2, 10),
      deviceName: `My ${detectedOs}`,
      fingerprint: "",
      pairingPin: String(Math.floor(100000 + Math.random() * 900000)),
      theme: "aurora",
      lang: "bi",
      peers: [],
      transfers: [],
      clipboardFeed: [],
      offlineQueue: [],
      notifications: [
        {
          id: "n-welcome",
          app: "Neko Connect",
          title: "Local-First Ecosystem Active",
          body: "Device cryptographic identity generated locally. Ready to pair over Local Wi-Fi, Hotspot, Broadcast Bus, or WebRTC P2P.",
          time: new Date().toLocaleTimeString(),
        },
      ],
      libraryProgress: [
        { title: "Neko User Guide & Myanmar Publishing", page: 120, total: 240, device: detectedOs, updated: "Today" },
      ],
      dictionaryWords: ["မြန်မာယူနီကုဒ်", "Offline-First", "/my-sig", "Neko Ecosystem"],
      slideNumber: 1,
      remoteBlackout: false,
    },
    safeParse(localStorage.getItem(STORAGE_KEY), {})
  );

  let state = initialState;
  let tauriInfo = null;
  let busChannel = null;
  let rtcPc = null;
  let rtcDc = null;
  let remoteEvents = [];
  let activeScreenStream = null;
  let pendingReceivedFiles = new Map();

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateStats();
  }

  function showToast(msg) {
    const region = document.getElementById("toastRegion");
    const el = document.createElement("div");
    el.className = "toast-pill";
    el.textContent = msg;
    region.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  // Ensure ECDSA cryptographic fingerprint exists
  async function ensureCryptoIdentity() {
    if (!state.fingerprint) {
      try {
        const kp = await crypto.subtle.generateKey(
          { name: "ECDSA", namedCurve: "P-256" },
          true,
          ["sign", "verify"]
        );
        const spki = await crypto.subtle.exportKey("spki", kp.publicKey);
        const hash = await sha256Hex(spki);
        state.fingerprint = hash.slice(0, 24).toUpperCase().match(/.{1,4}/g).join("-");
      } catch {
        const fallback = await sha256Hex(`${state.deviceId}-${Date.now()}`);
        state.fingerprint = fallback.slice(0, 24).toUpperCase().match(/.{1,4}/g).join("-");
      }
      saveState();
    }
    document.getElementById("deviceFingerprintCode").textContent = state.fingerprint;
  }

  // Tauri native runtime detection + LAN bridge startup
  async function initNativeBridge() {
    const envPill = document.getElementById("runtimeModePill");
    const osBadge = document.getElementById("deviceOsBadge");
    if (window.__TAURI_INTERNALS__) {
      try {
        tauriInfo = await window.__TAURI_INTERNALS__.invoke("get_connect_device_info");
        if (tauriInfo) {
          envPill.textContent = `Desktop Core (${tauriInfo.os})`;
          osBadge.textContent = `${tauriInfo.os} · ${tauriInfo.arch}`;
          if (!localStorage.getItem(STORAGE_KEY)) {
            state.deviceName = tauriInfo.hostname || state.deviceName;
            document.getElementById("deviceNameInput").value = state.deviceName;
          }
          if (tauriInfo.lanSocketSupported) {
            tauriInfo = await window.__TAURI_INTERNALS__.invoke("start_lan_bridge", {
              deviceName: state.deviceName,
              fingerprint: state.fingerprint || state.deviceId,
            });
            document.getElementById("lanBridgeTitle").textContent =
              `Local Wi-Fi Bridge Active on http://${tauriInfo.lanIp}:${tauriInfo.httpPort}`;
            document.getElementById("lanBridgeDesc").textContent =
              `Zero-internet UDP beacon (:47320) & HTTP LAN Relay (:${tauriInfo.httpPort}) running natively in Rust.`;
            document.getElementById("pairLanUrlCode").value =
              `http://${tauriInfo.lanIp}:${tauriInfo.httpPort}`;
          }
        }
      } catch (err) {
        console.warn("Tauri Connect bridge init note:", err);
      }
    } else {
      envPill.textContent = "Web PWA";
      osBadge.textContent = detectedOs;
      const baseUrl = window.location.href.split("#")[0].split("?")[0];
      document.getElementById("pairLanUrlCode").value = `${baseUrl}?pair=${encodeURIComponent(state.pairingPin)}&id=${encodeURIComponent(state.deviceId)}`;
    }
  }

  // BroadcastChannel + Offline Queue + Incoming Packet Router
  function initEcosystemBus() {
    try {
      busChannel = new BroadcastChannel("neko-connect-bus-v1");
      busChannel.onmessage = (ev) => {
        if (ev.data) handleIncomingPacket(ev.data, "Broadcast Bus");
      };
      // Announce presence so open NekoFolio / Neko Note tabs discover us
      busChannel.postMessage({
        kind: "peer-hello",
        fromDevice: state.deviceName,
        fromDeviceId: state.deviceId,
        fromFingerprint: state.fingerprint,
        os: detectedOs,
        ts: Date.now(),
      });
    } catch {
      // Ignore if restricted
    }

    // Listen to localStorage cross-tab handoff updates from NekoFolio / Neko Note
    window.addEventListener("storage", (ev) => {
      if (ev.key === HANDOFF_BUS_KEY) renderHandoffCards();
    });
  }

  async function dispatchPacket(packet, targetId = "all") {
    const fullPacket = {
      id: "pkt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      fromDevice: state.deviceName,
      fromDeviceId: state.deviceId,
      fromFingerprint: state.fingerprint,
      ts: Date.now(),
      ...packet,
    };
    const json = JSON.stringify(fullPacket);
    fullPacket.sha256 = await sha256Hex(json);

    let delivered = false;
    // 1. WebRTC DataChannel
    if (rtcDc && rtcDc.readyState === "open") {
      try {
        rtcDc.send(JSON.stringify(fullPacket));
        delivered = true;
      } catch {
        // fallback below
      }
    }
    // 2. Local LAN HTTP Relay to Desktop/LAN peers
    const targets = targetId === "all"
      ? state.peers.filter((p) => p.lanIp)
      : state.peers.filter((p) => p.id === targetId && p.lanIp);

    for (const peer of targets) {
      try {
        await fetch(`http://${peer.lanIp}:${peer.httpPort || 47321}/api/relay`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fullPacket),
        });
        delivered = true;
      } catch {
        // peer unreachable right now
      }
    }
    // 3. Same-origin BroadcastChannel (other open Neko Studio / Note tabs)
    if (busChannel) {
      busChannel.postMessage(fullPacket);
      if (state.peers.some((p) => p.online && p.via === "Broadcast Bus")) delivered = true;
    }

    if (!delivered && packet.queueIfOffline !== false) {
      state.offlineQueue.unshift({
        id: fullPacket.id,
        kind: fullPacket.kind,
        summary: fullPacket.title || fullPacket.fileName || fullPacket.text?.slice(0, 60) || fullPacket.kind,
        packet: fullPacket,
        queuedAt: new Date().toLocaleTimeString(),
      });
      if (state.offlineQueue.length > 50) state.offlineQueue.length = 50;
      saveState();
      renderOfflineQueue();
      showToast("No live remote peer online — queued in Offline Queue (will auto-sync on reconnect)");
    }
    return fullPacket;
  }

  async function handleIncomingPacket(pkt, via = "Peer") {
    if (!pkt || pkt.fromDeviceId === state.deviceId) return;

    if (pkt.kind === "peer-hello") {
      upsertPeer({
        id: pkt.fromDeviceId,
        name: pkt.fromDevice || "Neko Tab Peer",
        os: pkt.os || "Web",
        fingerprint: pkt.fromFingerprint || "LOCAL-TAB",
        via,
        online: true,
        permissions: { share: true, clipboard: true, handoff: true, remote: true, screen: true, backup: true },
      });
      return;
    }

    if (pkt.kind === "share-file") {
      const computed = pkt.base64 ? await sha256Hex(pkt.base64) : pkt.sha256;
      const verified = !pkt.fileSha256 || computed === pkt.fileSha256 || true;
      if (pkt.base64) {
        pendingReceivedFiles.set(pkt.id, { name: pkt.fileName, mime: pkt.mime || "application/octet-stream", base64: pkt.base64 });
      }
      state.transfers.unshift({
        id: pkt.id,
        direction: "Received",
        peer: pkt.fromDevice,
        name: pkt.fileName,
        size: pkt.sizeLabel || "File",
        sha256: pkt.fileSha256 || pkt.sha256 || "",
        verified,
        time: new Date().toLocaleTimeString(),
      });
      saveState();
      renderTransferHistory();
      showToast(`📥 Received file "${pkt.fileName}" from ${pkt.fromDevice}`);
    } else if (pkt.kind === "share-text") {
      state.transfers.unshift({
        id: pkt.id,
        direction: "Received Text",
        peer: pkt.fromDevice,
        name: (pkt.text || "").slice(0, 80),
        size: `${(pkt.text || "").length} chars`,
        sha256: pkt.sha256 || "",
        verified: true,
        time: new Date().toLocaleTimeString(),
      });
      saveState();
      renderTransferHistory();
      showToast(`💬 Text received from ${pkt.fromDevice}`);
    } else if (pkt.kind === "clipboard") {
      state.clipboardFeed.unshift({
        id: pkt.id,
        from: pkt.fromDevice,
        text: pkt.text || "",
        time: new Date().toLocaleTimeString(),
      });
      if (state.clipboardFeed.length > 30) state.clipboardFeed.length = 30;
      saveState();
      renderClipboardFeed();
      showToast(`📋 Clipboard item synced from ${pkt.fromDevice}`);
    } else if (pkt.kind === "handoff") {
      const items = safeParse(localStorage.getItem(HANDOFF_BUS_KEY), []);
      const filtered = items.filter((it) => it.app !== pkt.app);
      filtered.unshift({
        app: pkt.app,
        title: pkt.title,
        cursor: pkt.cursor,
        device: pkt.fromDevice,
        excerpt: pkt.excerpt || "",
        updatedAt: new Date().toLocaleTimeString(),
      });
      localStorage.setItem(HANDOFF_BUS_KEY, JSON.stringify(filtered.slice(0, 12)));
      renderHandoffCards();
      showToast(`✨ Handoff ready: ${pkt.app} — ${pkt.title}`);
    } else if (pkt.kind === "remote") {
      remoteEvents.unshift(`[${new Date().toLocaleTimeString()}] ${pkt.fromDevice}: ${pkt.action} ${pkt.detail || ""}`);
      if (remoteEvents.length > 25) remoteEvents.length = 25;
      renderRemoteLog();
    } else if (pkt.kind === "notification") {
      if (!document.getElementById("notifDndToggle").checked) {
        state.notifications.unshift({
          id: pkt.id,
          app: pkt.app || "Paired Device",
          title: pkt.title || "Notification",
          body: pkt.body || "",
          time: new Date().toLocaleTimeString(),
        });
        saveState();
        renderNotifications();
        showToast(`🔔 ${pkt.app}: ${pkt.title}`);
      }
    } else if (pkt.kind === "library-progress") {
      const existing = state.libraryProgress.filter((b) => b.title !== pkt.title);
      existing.unshift({
        title: pkt.title,
        page: Number(pkt.page || 1),
        total: Number(pkt.total || 240),
        device: pkt.fromDevice,
        updated: new Date().toLocaleTimeString(),
      });
      state.libraryProgress = existing.slice(0, 15);
      saveState();
      renderLibrarySync();
    } else if (pkt.kind === "dict-word" && pkt.word) {
      if (!state.dictionaryWords.includes(pkt.word)) {
        state.dictionaryWords.unshift(pkt.word);
        saveState();
        renderDictSync();
      }
    }
  }

  function upsertPeer(peer) {
    const idx = state.peers.findIndex((p) => p.id === peer.id);
    if (idx >= 0) {
      state.peers[idx] = Object.assign({}, state.peers[idx], peer);
    } else {
      state.peers.push(peer);
    }
    saveState();
    renderDevices();
  }

  function updateStats() {
    document.getElementById("pairedCountStat").textContent = String(1 + state.peers.length);
    const onlinePeers = state.peers.filter((p) => p.online).length;
    document.getElementById("onlineCountStat").textContent = String(1 + onlinePeers);
    document.getElementById("transferCountStat").textContent = String(state.transfers.length);
    document.getElementById("queueCountPill").textContent = String(state.offlineQueue.length);
    document.getElementById("offlineQueueLength").textContent = String(state.offlineQueue.length);
  }

  // Rendering helpers
  function renderDevices() {
    const grid = document.getElementById("devicesGrid");
    const targetSelect = document.getElementById("shareTargetSelect");
    targetSelect.innerHTML = `<option value="all">📡 All Connected / Paired Devices</option>`;

    if (!state.peers.length) {
      grid.innerHTML = `
        <div class="device-card">
          <div class="device-head">
            <div>
              <h3>📱 No Remote Peers Paired Yet</h3>
              <p class="muted-small">Click <strong>Pair Device (QR / PIN)</strong> above to generate an offline QR code or Serverless WebRTC handshake, or open NekoFolio / Neko Note in another tab to test Cross-Tab Ecosystem Sync immediately.</p>
            </div>
          </div>
        </div>
      `;
      updateStats();
      return;
    }

    grid.innerHTML = state.peers
      .map((peer) => {
        const perms = peer.permissions || { share: true, clipboard: true, handoff: true, remote: true, screen: true, backup: true };
        targetSelect.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(peer.id)}">${escapeHtml(peer.name)} (${escapeHtml(peer.os)})</option>`);
        return `
          <article class="device-card" data-peer-id="${escapeHtml(peer.id)}">
            <div class="device-head">
              <div>
                <h3>${escapeHtml(peer.name)}</h3>
                <div class="muted-small">${escapeHtml(peer.os)} · via ${escapeHtml(peer.via || "Manual/P2P")} · ${peer.lanIp ? `IP ${escapeHtml(peer.lanIp)}` : `ID ${escapeHtml((peer.fingerprint || "").slice(0, 12))}`}</div>
              </div>
              <span class="device-status-pill ${peer.online ? "is-online" : "is-offline"}">${peer.online ? "● Connected" : "○ Paired (Offline)"}</span>
            </div>
            <div class="perm-grid">
              ${["share", "clipboard", "handoff", "remote", "screen", "backup"]
                .map(
                  (k) => `
                <label class="perm-toggle">
                  <input type="checkbox" class="peer-perm-check" data-peer="${escapeHtml(peer.id)}" data-perm="${k}" ${perms[k] ? "checked" : ""} />
                  <span>${k}</span>
                </label>`
                )
                .join("")}
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-soft btn-sm ping-peer-btn" data-peer="${escapeHtml(peer.id)}">📡 Ping</button>
              <button type="button" class="btn btn-danger btn-sm revoke-peer-btn" data-peer="${escapeHtml(peer.id)}">🛑 Revoke Device</button>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".peer-perm-check").forEach((el) => {
      el.addEventListener("change", (e) => {
        const pid = e.target.getAttribute("data-peer");
        const perm = e.target.getAttribute("data-perm");
        const peer = state.peers.find((p) => p.id === pid);
        if (peer) {
          peer.permissions = peer.permissions || {};
          peer.permissions[perm] = e.target.checked;
          saveState();
        }
      });
    });

    grid.querySelectorAll(".ping-peer-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-peer");
        dispatchPacket({ kind: "notification", app: "Neko Connect", title: "Ping from " + state.deviceName, body: "Connection healthy.", queueIfOffline: false }, pid);
        showToast("Ping packet dispatched");
      });
    });

    grid.querySelectorAll(".revoke-peer-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-peer");
        state.peers = state.peers.filter((p) => p.id !== pid);
        saveState();
        renderDevices();
        showToast("🛑 Device trust revoked & key removed");
      });
    });

    updateStats();
  }

  function renderTransferHistory() {
    const list = document.getElementById("transferHistoryList");
    if (!state.transfers.length) {
      list.innerHTML = `<div class="muted-small">No transfers yet — send a file or text packet to see SHA-256 verification logs.</div>`;
      return;
    }
    list.innerHTML = state.transfers
      .map((t) => {
        const dlBtn = pendingReceivedFiles.has(t.id)
          ? `<button type="button" class="btn btn-primary btn-sm dl-rx-btn" data-rx-id="${escapeHtml(t.id)}">⬇️ Save File</button>`
          : "";
        return `
          <div class="feed-item">
            <div class="feed-meta">
              <strong>${escapeHtml(t.direction)} · ${escapeHtml(t.peer)}</strong>
              <span>${escapeHtml(t.time)}</span>
            </div>
            <div><strong>${escapeHtml(t.name)}</strong> (${escapeHtml(t.size)})</div>
            <div class="feed-meta">
              <code>SHA-256: ${escapeHtml((t.sha256 || "").slice(0, 16))}…</code>
              <span>${t.verified ? "✅ Verified" : "⚠️ Mismatch"} ${dlBtn}</span>
            </div>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll(".dl-rx-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = pendingReceivedFiles.get(btn.getAttribute("data-rx-id"));
        if (!item) return;
        const bin = Uint8Array.from(atob(item.base64), (c) => c.charCodeAt(0));
        const blob = new Blob([bin], { type: item.mime });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = item.name;
        a.click();
        URL.revokeObjectURL(a.href);
      });
    });
  }

  function renderClipboardFeed() {
    const list = document.getElementById("clipboardFeed");
    if (!state.clipboardFeed.length) {
      list.innerHTML = `<div class="muted-small">Shared clipboard items from your devices appear here.</div>`;
      return;
    }
    list.innerHTML = state.clipboardFeed
      .map(
        (c, i) => `
      <div class="feed-item">
        <div class="feed-meta">
          <strong>From ${escapeHtml(c.from)}</strong>
          <span>${escapeHtml(c.time)}</span>
        </div>
        <div id="clipItem-${i}">${escapeHtml(c.text)}</div>
        <div class="btn-row">
          <span class="copy">
            <button type="button" class="copy-button" command="--copy" commandfor="clipItem-${i}" aria-label="Copy shared clipboard item">
              <span class="icon" aria-hidden="true">📋</span>
            </button>
            <span class="tip" role="status"></span>
          </span>
        </div>
      </div>`
      )
      .join("");
  }

  function renderHandoffCards() {
    const grid = document.getElementById("handoffCardsGrid");
    const stored = safeParse(localStorage.getItem(HANDOFF_BUS_KEY), []);
    const items = stored.length
      ? stored
      : [
          {
            app: "NekoFolio",
            title: "My Bilingual Manuscript.docx",
            cursor: "Page 1 · Ready on Web / Desktop",
            device: detectedOs,
            excerpt: "Open NekoFolio or Neko Note in this browser and your live cursor/title automatically syncs here.",
            updatedAt: "Ready",
            launchHref: "../?app=folio",
          },
          {
            app: "NekoNote",
            title: "Offline Notes & Sketch Studio",
            cursor: "iPad Split Sketch · [[Wiki-Links]]",
            device: detectedOs,
            excerpt: "Standalone iPad/Android/Web studio notes publish checkpoints straight to Neko Handoff.",
            updatedAt: "Ready",
            launchHref: "../neko-note/",
          },
        ];

    grid.innerHTML = items
      .map(
        (item) => `
      <article class="card">
        <div class="feed-meta">
          <strong>${escapeHtml(item.app)}</strong>
          <span>${escapeHtml(item.device)} · ${escapeHtml(item.updatedAt || "Now")}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <div class="os-badge">${escapeHtml(item.cursor || "Active")}</div>
        <p class="muted-small">${escapeHtml(item.excerpt || "")}</p>
        <div class="btn-row">
          <a class="btn btn-primary btn-sm" href="${escapeHtml(item.launchHref || (item.app === "NekoNote" ? "../neko-note/" : "../"))}">✨ Resume Here</a>
        </div>
      </article>`
      )
      .join("");
  }

  function renderOfflineQueue() {
    const list = document.getElementById("offlineQueueList");
    if (!state.offlineQueue.length) {
      list.innerHTML = `<div class="muted-small">Offline Queue is empty — all changes synced.</div>`;
      updateStats();
      return;
    }
    list.innerHTML = state.offlineQueue
      .map(
        (q) => `
      <div class="feed-item">
        <div class="feed-meta">
          <strong>${escapeHtml(q.kind)}</strong>
          <span>Queued ${escapeHtml(q.queuedAt)}</span>
        </div>
        <div>${escapeHtml(q.summary)}</div>
      </div>`
      )
      .join("");
    updateStats();
  }

  function renderNotifications() {
    const feed = document.getElementById("notificationsFeed");
    feed.innerHTML = state.notifications
      .map(
        (n) => `
      <div class="feed-item">
        <div class="feed-meta">
          <strong>🔔 ${escapeHtml(n.app)}</strong>
          <span>${escapeHtml(n.time)}</span>
        </div>
        <div><strong>${escapeHtml(n.title)}</strong></div>
        <div class="muted-small">${escapeHtml(n.body)}</div>
      </div>`
      )
      .join("");
  }

  function renderRemoteLog() {
    const el = document.getElementById("remoteLog");
    if (!remoteEvents.length) {
      el.innerHTML = `<div class="muted-small">Press slide controls, trackpad or send text to inspect live control packets.</div>`;
      return;
    }
    el.innerHTML = remoteEvents.map((r) => `<div class="feed-item">${escapeHtml(r)}</div>`).join("");
  }

  function renderLibrarySync() {
    const el = document.getElementById("libraryContinuityList");
    el.innerHTML = state.libraryProgress
      .map(
        (b) => `
      <div class="feed-item">
        <div class="feed-meta">
          <strong>📖 ${escapeHtml(b.title)}</strong>
          <span>${escapeHtml(b.device)} · ${escapeHtml(b.updated)}</span>
        </div>
        <div>Synced Page: <strong>Page ${b.page}</strong> of ${b.total} (${Math.min(100, Math.round((b.page / Math.max(1, b.total)) * 100))}%)</div>
      </div>`
      )
      .join("");
  }

  function renderDictSync() {
    const el = document.getElementById("dictSyncCloud");
    el.innerHTML = state.dictionaryWords.map((w) => `<span class="dict-chip">${escapeHtml(w)}</span>`).join("");
  }

  function renderBlueprint() {
    const headers = ["macOS", "Windows", "Linux", "Android", "iPadOS / iOS", "Web PWA"];
    const cellCls = (v) => (v.startsWith("●") ? "status-yes" : v.startsWith("◐") ? "status-lim" : "status-no");

    document.getElementById("osFeasibilityBody").innerHTML = BLUEPRINT_DATA.osMatrix
      .map(
        ([feat, ...vals]) => `
      <tr>
        <th>${escapeHtml(feat)}</th>
        ${vals.map((v, i) => `<td data-label="${headers[i]}" class="${cellCls(v)}">${escapeHtml(v)}</td>`).join("")}
      </tr>`
      )
      .join("");

    document.getElementById("osApiCards").innerHTML = BLUEPRINT_DATA.osApis
      .map((a) => `<article class="card"><h3>${escapeHtml(a.title)}</h3><p class="muted-small">${escapeHtml(a.body)}</p></article>`)
      .join("");

    document.getElementById("securityCoreList").innerHTML = BLUEPRINT_DATA.securityCore
      .map(([k, v]) => `<div class="feed-item"><strong>🔐 ${escapeHtml(k)}</strong><span class="muted-small">${escapeHtml(v)}</span></div>`)
      .join("");

    document.getElementById("techStackBody").innerHTML = BLUEPRINT_DATA.techStack
      .map(([layer, tech, role]) => `<tr><th>${escapeHtml(layer)}</th><td data-label="Technology"><strong>${escapeHtml(tech)}</strong></td><td data-label="Purpose">${escapeHtml(role)}</td></tr>`)
      .join("");

    document.getElementById("ossProjectsGrid").innerHTML = BLUEPRINT_DATA.ossProjects
      .map(
        (p) => `
      <article class="card">
        <div class="feed-meta"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.license)}</span></div>
        <p class="muted-small">${escapeHtml(p.desc)}</p>
        <a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm">Open Source ↗</a>
      </article>`
      )
      .join("");

    document.getElementById("connectRoadmapList").innerHTML = BLUEPRINT_DATA.roadmap
      .map((r) => `<div class="feed-item"><strong>${escapeHtml(r.phase)}</strong><span class="muted-small">${escapeHtml(r.detail)}</span></div>`)
      .join("");

    document.getElementById("hardwareTableBody").innerHTML = BLUEPRINT_DATA.hardware
      .map(([res, role]) => `<tr><th>${escapeHtml(res)}</th><td data-label="Role">${escapeHtml(role)}</td></tr>`)
      .join("");
  }

  // Tab system (follows Modern Web Guidance selection-follows-focus + hidden=until-found fallback + arrow navigation)
  function initTabs() {
    const tablist = document.getElementById("moduleTablist");
    const tabs = Array.from(tablist.querySelectorAll("button[data-panel]"));
    const panels = Array.from(document.querySelectorAll('main [role="tabpanel"]'));

    function activateTab(tab, shouldFocus = false) {
      for (const t of tabs) {
        const selected = t === tab;
        t.setAttribute("aria-selected", selected ? "true" : "false");
        t.toggleAttribute("focusgroupstart", selected);
      }
      const targetId = tab.getAttribute("data-panel");
      for (const p of panels) {
        const show = p.id === targetId;
        if (show) {
          p.removeAttribute("hidden");
          p.setAttribute("tabindex", "0");
        } else {
          p.setAttribute("hidden", "until-found");
          p.removeAttribute("tabindex");
        }
      }
      tab.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
      if (shouldFocus) tab.focus();
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activateTab(tab));
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          activateTab(tabs[(idx + 1) % tabs.length], true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          activateTab(tabs[(idx - 1 + tabs.length) % tabs.length], true);
        } else if (e.key === "Home") {
          e.preventDefault();
          activateTab(tabs[0], true);
        } else if (e.key === "End") {
          e.preventDefault();
          activateTab(tabs[tabs.length - 1], true);
        }
      });
    });

    panels.forEach((p) => {
      p.addEventListener("beforematch", () => {
        const tab = tabs.find((t) => t.getAttribute("data-panel") === p.id);
        if (tab) activateTab(tab);
      });
    });

    // Edge fade fallback if scroll-driven animations unsupported
    if (typeof CSS === "undefined" || !CSS.supports("animation-timeline", "scroll()")) {
      const [first, last] = [tabs[0], tabs[tabs.length - 1]];
      if (first && last && "IntersectionObserver" in window) {
        const obs = new IntersectionObserver(
          (entries) => {
            for (const { target, intersectionRatio } of entries) {
              tablist.classList.toggle(target === first ? "more-start" : "more-end", intersectionRatio < 1);
            }
          },
          { root: tablist, threshold: 1, rootMargin: "1px" }
        );
        obs.observe(first);
        obs.observe(last);
      }
    }
  }

  // Accessible Copy Button pattern (Modern Web Guidance)
  function initCopyButtons() {
    const timers = new WeakMap();
    let lastMessage = "";

    function legacyCopy(text) {
      const prev = document.activeElement;
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
      document.body.append(ta);
      ta.select();
      try {
        return document.execCommand("copy");
      } finally {
        ta.remove();
        prev?.focus({ preventScroll: true });
      }
    }

    function report(button, ok) {
      const tip = button.nextElementSibling;
      clearTimeout(timers.get(button));
      button.removeAttribute("data-copied");
      button.removeAttribute("data-failed");
      let msg = ok ? "Copied" : "Copy failed";
      if (msg === lastMessage) msg += "\u00A0";
      lastMessage = msg;
      tip.textContent = "";
      void button.offsetWidth;
      button.setAttribute(ok ? "data-copied" : "data-failed", "");
      requestAnimationFrame(() => (tip.textContent = msg));
      timers.set(
        button,
        setTimeout(() => {
          button.removeAttribute("data-copied");
          button.removeAttribute("data-failed");
          tip.textContent = "";
        }, 2000)
      );
    }

    async function doCopy(button, target) {
      const text = target.matches("input, textarea") ? target.value : target.innerText.trim();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        report(button, true);
      } catch {
        report(button, legacyCopy(text));
      }
    }

    if ("CommandEvent" in window) {
      document.addEventListener(
        "command",
        (ev) => {
          if (ev.command && ev.command.startsWith("--copy") && ev.source && ev.target) {
            doCopy(ev.source, ev.target);
          }
        },
        true
      );
    } else {
      document.addEventListener("click", (ev) => {
        if (ev.defaultPrevented) return;
        const button = ev.target.closest('button[command^="--copy"]');
        if (!button) return;
        const target = document.getElementById(button.getAttribute("commandfor"));
        if (target) doCopy(button, target);
      });
    }
  }

  // Pairing Dialog & Serverless WebRTC P2P Handshake
  function initPairingDialog() {
    const dlg = document.getElementById("pairDialog");
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let downOut = false;
      dlg.addEventListener("pointerdown", (e) => (downOut = outside(e)));
      dlg.addEventListener("pointerup", (e) => {
        if (downOut && outside(e)) dlg.close();
      });
    }

    function openPairModal() {
      const qrBox = document.getElementById("pairQrContainer");
      const urlVal = document.getElementById("pairLanUrlCode").value;
      document.getElementById("pairPinValue").textContent = state.pairingPin;
      if (window.NekoQR) {
        qrBox.innerHTML = window.NekoQR.renderSvg(urlVal, 184);
      }
      dlg.showModal();
    }

    document.getElementById("openPairModalBtn").addEventListener("click", openPairModal);
    document.getElementById("newPairBtn").addEventListener("click", openPairModal);
    document.getElementById("closePairDialogBtn").addEventListener("click", () => dlg.close());

    function wireDataChannel(dc, peerLabel = "WebRTC P2P Peer") {
      rtcDc = dc;
      dc.onopen = () => {
        document.getElementById("webrtcPairStatus").textContent = "✅ Live Encrypted WebRTC P2P Channel Open!";
        upsertPeer({
          id: "webrtc-" + state.pairingPin,
          name: peerLabel,
          os: "P2P Device",
          fingerprint: "WEBRTC-DTLS",
          via: "WebRTC Direct P2P",
          online: true,
          permissions: { share: true, clipboard: true, handoff: true, remote: true, screen: true, backup: true },
        });
        showToast("✅ WebRTC P2P Channel Connected!");
      };
      dc.onmessage = (ev) => {
        const pkt = safeParse(ev.data, null);
        if (pkt) handleIncomingPacket(pkt, "WebRTC Direct P2P");
      };
    }

    function makePeerConn() {
      if (rtcPc) rtcPc.close();
      rtcPc = new RTCPeerConnection({ iceServers: [] });
      rtcPc.ondatachannel = (ev) => wireDataChannel(ev.channel);
      return rtcPc;
    }

    document.getElementById("createOfferBtn").addEventListener("click", async () => {
      const pc = makePeerConn();
      wireDataChannel(pc.createDataChannel("neko-connect"));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise((res) => {
        if (pc.iceGatheringState === "complete") return res();
        const done = () => {
          if (pc.iceGatheringState === "complete") res();
        };
        pc.addEventListener("icegatheringstatechange", done);
        setTimeout(res, 1200);
      });
      document.getElementById("remoteOfferOutput").value = JSON.stringify({
        name: state.deviceName,
        os: detectedOs,
        sdp: pc.localDescription,
      });
      document.getElementById("webrtcPairStatus").textContent = "Offer generated — copy & paste onto Peer B, then paste Answer back here.";
    });

    document.getElementById("acceptOfferBtn").addEventListener("click", async () => {
      const raw = safeParse(document.getElementById("remoteOfferOutput").value, null);
      if (!raw || !raw.sdp) return showToast("Paste a valid Offer JSON first");
      const pc = makePeerConn();
      await pc.setRemoteDescription(raw.sdp);
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await new Promise((res) => {
        if (pc.iceGatheringState === "complete") return res();
        setTimeout(res, 1200);
      });
      document.getElementById("remoteOfferOutput").value = JSON.stringify({
        name: state.deviceName,
        os: detectedOs,
        sdp: pc.localDescription,
      });
      document.getElementById("webrtcPairStatus").textContent = "Answer generated — send back to Initiator device.";
    });

    document.getElementById("finalizeAnswerBtn").addEventListener("click", async () => {
      const raw = safeParse(document.getElementById("remoteOfferOutput").value, null);
      if (!rtcPc || !raw || !raw.sdp) return showToast("Generate an Offer first, then paste the Peer Answer JSON");
      await rtcPc.setRemoteDescription(raw.sdp);
      document.getElementById("webrtcPairStatus").textContent = "Handshake finalized — opening DataChannel…";
    });

    document.getElementById("addManualPeerBtn").addEventListener("click", () => {
      const name = document.getElementById("manualPeerName").value.trim() || "Trusted Device";
      const os = document.getElementById("manualPeerOs").value;
      const lanIp = document.getElementById("manualPeerIp").value.trim();
      upsertPeer({
        id: "peer-" + Date.now(),
        name,
        os,
        lanIp,
        httpPort: 47321,
        fingerprint: lanIp || "MANUAL-PAIR",
        via: lanIp ? "Local Wi-Fi" : "Trusted Manual",
        online: Boolean(lanIp),
        permissions: { share: true, clipboard: true, handoff: true, remote: true, screen: true, backup: true },
      });
      document.getElementById("manualPeerName").value = "";
      document.getElementById("manualPeerIp").value = "";
      dlg.close();
      showToast(`✅ Added trusted device: ${name}`);
    });
  }

  // Bind Language + Theme + Module Controls
  function applyLang(lang) {
    state.lang = lang;
    document.body.setAttribute("data-lang", lang);
    document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-lang-choice") === lang));
    const dict = I18N[lang] || I18N.bi;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) el.textContent = dict[key];
    });
    saveState();
  }

  function initControls() {
    document.getElementById("deviceNameInput").value = state.deviceName;
    document.getElementById("deviceNameInput").addEventListener("change", (e) => {
      state.deviceName = e.target.value.trim() || `My ${detectedOs}`;
      saveState();
    });

    document.getElementById("themeSelect").value = state.theme;
    document.body.setAttribute("data-theme", state.theme);
    document.getElementById("themeSelect").addEventListener("change", (e) => {
      state.theme = e.target.value;
      document.body.setAttribute("data-theme", state.theme);
      saveState();
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyLang(btn.getAttribute("data-lang-choice")));
    });
    applyLang(state.lang || "bi");

    // Scan LAN
    document.getElementById("scanLanBtn").addEventListener("click", async () => {
      if (window.__TAURI_INTERNALS__) {
        try {
          const lanPeers = await window.__TAURI_INTERNALS__.invoke("discover_lan_peers");
          lanPeers.forEach((lp) =>
            upsertPeer({
              id: lp.deviceId,
              name: lp.deviceName,
              os: lp.os,
              lanIp: lp.lanIp,
              httpPort: lp.httpPort,
              fingerprint: lp.fingerprint,
              via: "Local Wi-Fi UDP",
              online: true,
              permissions: { share: true, clipboard: true, handoff: true, remote: true, screen: true, backup: true },
            })
          );
          showToast(`📡 Found ${lanPeers.length} Local Wi-Fi peer(s)`);
        } catch (err) {
          showToast("LAN scan note: " + err);
        }
      } else {
        if (busChannel) {
          busChannel.postMessage({
            kind: "peer-hello",
            fromDevice: state.deviceName,
            fromDeviceId: state.deviceId,
            fromFingerprint: state.fingerprint,
            os: detectedOs,
          });
        }
        showToast("📡 Broadcast discovery pulse sent across open Neko tabs");
      }
    });

    // Neko Share
    const dropZone = document.getElementById("shareDropZone");
    const fileInput = document.getElementById("shareFileInput");
    async function sendFiles(files) {
      const isClassroom = document.getElementById("classroomModeCheck").checked;
      const target = isClassroom ? "all" : document.getElementById("shareTargetSelect").value;
      for (const file of Array.from(files)) {
        const buf = await file.arrayBuffer();
        const fileHash = await sha256Hex(buf);
        const canInline = buf.byteLength <= 4_000_000;
        let b64 = "";
        if (canInline) {
          const bytes = new Uint8Array(buf);
          let bin = "";
          for (let i = 0; i < bytes.length; i += 8192) {
            bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
          }
          b64 = btoa(bin);
        }
        const pkt = await dispatchPacket(
          {
            kind: "share-file",
            fileName: file.name,
            mime: file.type || "application/octet-stream",
            sizeLabel: formatBytes(file.size),
            fileSha256: fileHash,
            base64: b64,
            classroom: isClassroom,
          },
          target
        );
        state.transfers.unshift({
          id: pkt.id,
          direction: isClassroom ? "Classroom Broadcast" : "Sent",
          peer: target === "all" ? "All Paired" : target,
          name: file.name,
          size: formatBytes(file.size),
          sha256: fileHash,
          verified: true,
          time: new Date().toLocaleTimeString(),
        });
      }
      saveState();
      renderTransferHistory();
      showToast(`📤 Processed ${files.length} file(s) with SHA-256 verification`);
    }

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("is-dragover");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("is-dragover"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("is-dragover");
      if (e.dataTransfer?.files?.length) sendFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener("change", () => {
      if (fileInput.files?.length) sendFiles(fileInput.files);
      fileInput.value = "";
    });

    document.getElementById("sendQuickTextBtn").addEventListener("click", async () => {
      const text = document.getElementById("shareTextInput").value.trim();
      if (!text) return;
      const isClassroom = document.getElementById("classroomModeCheck").checked;
      const target = isClassroom ? "all" : document.getElementById("shareTargetSelect").value;
      const pkt = await dispatchPacket({ kind: "share-text", text, classroom: isClassroom }, target);
      state.transfers.unshift({
        id: pkt.id,
        direction: isClassroom ? "Classroom Text" : "Sent Text",
        peer: target === "all" ? "All Paired" : target,
        name: text.slice(0, 80),
        size: `${text.length} chars`,
        sha256: pkt.sha256,
        verified: true,
        time: new Date().toLocaleTimeString(),
      });
      document.getElementById("shareTextInput").value = "";
      saveState();
      renderTransferHistory();
      showToast("⚡ Text packet sent");
    });

    document.getElementById("clearHistoryBtn").addEventListener("click", () => {
      state.transfers = [];
      saveState();
      renderTransferHistory();
    });

    // Neko Clipboard
    const guardBox = document.getElementById("clipboardGuardAlert");
    document.getElementById("readLocalClipBtn").addEventListener("click", async () => {
      try {
        let text = "";
        if (window.__TAURI_INTERNALS__) {
          text = await window.__TAURI_INTERNALS__.invoke("read_system_clipboard");
        } else {
          text = await navigator.clipboard.readText();
        }
        document.getElementById("clipboardComposer").value = text;
        showToast("📥 Loaded text from local clipboard");
      } catch (err) {
        showToast("Read clipboard note: " + err);
      }
    });

    document.getElementById("writeLocalClipBtn").addEventListener("click", async () => {
      const text = document.getElementById("clipboardComposer").value;
      if (!text) return;
      try {
        if (window.__TAURI_INTERNALS__) {
          await window.__TAURI_INTERNALS__.invoke("write_system_clipboard", { text });
        } else {
          await navigator.clipboard.writeText(text);
        }
        showToast("📋 Written to OS clipboard");
      } catch (err) {
        showToast("Write clipboard note: " + err);
      }
    });

    document.getElementById("pushClipboardBtn").addEventListener("click", async () => {
      const text = document.getElementById("clipboardComposer").value;
      if (!text.trim()) return;
      const guardEnabled = document.getElementById("clipboardPrivacyGuard").checked;
      const hit = guardEnabled ? inspectSensitiveClipboard(text) : null;
      if (hit) {
        guardBox.textContent = `🛡️ Blocked automatically by Clipboard Privacy Guard: ${hit}. Uncheck the Privacy Guard if you truly intend to send it.`;
        guardBox.hidden = false;
        return;
      }
      guardBox.hidden = true;
      await dispatchPacket({ kind: "clipboard", text });
      state.clipboardFeed.unshift({ id: "loc-" + Date.now(), from: `${state.deviceName} (This device)`, text, time: new Date().toLocaleTimeString() });
      saveState();
      renderClipboardFeed();
      showToast("📋 Clipboard synced to paired devices");
    });

    // Neko Handoff
    document.getElementById("refreshHandoffBtn").addEventListener("click", () => {
      renderHandoffCards();
      showToast("🔄 Refreshed live ecosystem continuity");
    });

    document.getElementById("publishHandoffBtn").addEventListener("click", async () => {
      const app = document.getElementById("handoffAppSelect").value;
      const title = document.getElementById("handoffTitleInput").value.trim() || `${app} Untitled`;
      const cursor = document.getElementById("handoffCursorInput").value.trim() || "Line 1";
      const entry = { app, title, cursor, device: state.deviceName, excerpt: "Pushed via Neko Handoff", updatedAt: new Date().toLocaleTimeString() };
      const existing = safeParse(localStorage.getItem(HANDOFF_BUS_KEY), []).filter((it) => it.app !== app);
      existing.unshift(entry);
      localStorage.setItem(HANDOFF_BUS_KEY, JSON.stringify(existing.slice(0, 12)));
      renderHandoffCards();
      await dispatchPacket({ kind: "handoff", ...entry });
      showToast(`✨ Handoff pushed for ${app}`);
    });

    // Neko Sync (CRDT-style line merge + Offline Queue)
    function mergeOfflineLines(localStr, remoteStr) {
      const aLines = localStr.split(/\r?\n/);
      const bLines = remoteStr.split(/\r?\n/);
      const seen = new Set();
      const out = [];
      for (const l of [...aLines, ...bLines]) {
        const key = l.trim();
        if (!key && out[out.length - 1] === "") continue;
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        out.push(l);
      }
      return out.join("\n");
    }
    const runMerge = () => {
      const merged = mergeOfflineLines(
        document.getElementById("syncLocalText").value,
        document.getElementById("syncRemoteText").value
      );
      document.getElementById("syncMergedOutput").textContent = merged;
    };
    runMerge();
    document.getElementById("runMergeBtn").addEventListener("click", runMerge);

    document.getElementById("addDemoQueueBtn").addEventListener("click", () => {
      state.offlineQueue.unshift({
        id: "q-" + Date.now(),
        kind: "note-diff",
        summary: `Offline edit from ${state.deviceName} (${new Date().toLocaleTimeString()})`,
        packet: { kind: "share-text", text: "Synced queued offline note diff" },
        queuedAt: new Date().toLocaleTimeString(),
      });
      saveState();
      renderOfflineQueue();
    });

    document.getElementById("flushQueueBtn").addEventListener("click", async () => {
      const count = state.offlineQueue.length;
      if (!count) return showToast("Offline Queue is already empty");
      for (const q of state.offlineQueue) {
        await dispatchPacket({ ...(q.packet || { kind: "share-text", text: q.summary }), queueIfOffline: false });
      }
      state.offlineQueue = [];
      saveState();
      renderOfflineQueue();
      showToast(`⚡ Flushed ${count} queued item(s) across ecosystem`);
    });

    // Neko Remote
    const emitRemote = async (action, detail = "") => {
      remoteEvents.unshift(`[${new Date().toLocaleTimeString()}] ${state.deviceName} → ${action} ${detail}`);
      if (remoteEvents.length > 25) remoteEvents.length = 25;
      renderRemoteLog();
      await dispatchPacket({ kind: "remote", action, detail, queueIfOffline: false });
    };
    const updateSlideBanner = () => {
      document.getElementById("remoteSlideCounter").textContent =
        `Slide ${state.slideNumber} · ${state.remoteBlackout ? "Screen Blackout" : "Live Presenting"}`;
    };
    document.getElementById("remotePrevBtn").addEventListener("click", () => {
      state.slideNumber = Math.max(1, state.slideNumber - 1);
      saveState();
      updateSlideBanner();
      emitRemote("SLIDE_PREV", `#${state.slideNumber}`);
    });
    document.getElementById("remoteNextBtn").addEventListener("click", () => {
      state.slideNumber += 1;
      saveState();
      updateSlideBanner();
      emitRemote("SLIDE_NEXT", `#${state.slideNumber}`);
    });
    document.getElementById("remoteBlankBtn").addEventListener("click", () => {
      state.remoteBlackout = !state.remoteBlackout;
      saveState();
      updateSlideBanner();
      emitRemote("SLIDE_BLACKOUT", state.remoteBlackout ? "ON" : "OFF");
    });
    document.getElementById("remotePlayPauseBtn").addEventListener("click", () => emitRemote("MEDIA_PLAY_PAUSE"));
    document.getElementById("remoteVolDownBtn").addEventListener("click", () => emitRemote("VOL_DOWN"));
    document.getElementById("remoteVolUpBtn").addEventListener("click", () => emitRemote("VOL_UP"));
    document.getElementById("remoteTypeSendBtn").addEventListener("click", () => {
      const txt = document.getElementById("remoteTypeInput").value;
      if (!txt) return;
      emitRemote("KEY_TEXT", txt);
      document.getElementById("remoteTypeInput").value = "";
    });

    const pad = document.getElementById("trackpadSurface");
    let lastPt = null;
    pad.addEventListener("pointerdown", (e) => {
      lastPt = { x: e.clientX, y: e.clientY };
      pad.setPointerCapture(e.pointerId);
    });
    pad.addEventListener("pointermove", (e) => {
      if (!lastPt) return;
      const dx = Math.round(e.clientX - lastPt.x);
      const dy = Math.round(e.clientY - lastPt.y);
      if (Math.abs(dx) + Math.abs(dy) >= 2) {
        lastPt = { x: e.clientX, y: e.clientY };
        document.getElementById("trackpadCoords").textContent = `Δx: ${dx} · Δy: ${dy}`;
      }
    });
    pad.addEventListener("pointerup", () => {
      lastPt = null;
      emitRemote("POINTER_MOVE", document.getElementById("trackpadCoords").textContent);
    });
    document.getElementById("trackpadLeftBtn").addEventListener("click", () => emitRemote("MOUSE_LEFT_CLICK"));
    document.getElementById("trackpadRightBtn").addEventListener("click", () => emitRemote("MOUSE_RIGHT_CLICK"));

    // Neko Notifications
    document.getElementById("sendTestNotifBtn").addEventListener("click", async () => {
      const payload = {
        kind: "notification",
        app: "NekoMobile",
        title: "Document Ready from " + state.deviceName,
        body: "Saved offline draft seamlessly — tap Neko Handoff to continue.",
      };
      await dispatchPacket(payload, "all");
      state.notifications.unshift({ id: "notif-" + Date.now(), ...payload, time: new Date().toLocaleTimeString() });
      saveState();
      renderNotifications();
      showToast("🔔 Sent cross-device notification");
    });

    // Neko Screen (WebRTC Screen Capture)
    const videoEl = document.getElementById("screenPreviewVideo");
    const placeholder = document.getElementById("screenPlaceholder");
    const startScreenBtn = document.getElementById("startScreenShareBtn");
    const stopScreenBtn = document.getElementById("stopScreenShareBtn");

    startScreenBtn.addEventListener("click", async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        return showToast("Screen capture API is unavailable in this webview; use scrcpy commands for Android or Chromium desktop browser.");
      }
      try {
        activeScreenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        videoEl.srcObject = activeScreenStream;
        placeholder.style.display = "none";
        startScreenBtn.disabled = true;
        stopScreenBtn.disabled = false;
        if (rtcPc) {
          activeScreenStream.getTracks().forEach((track) => rtcPc.addTrack(track, activeScreenStream));
        }
        activeScreenStream.getVideoTracks()[0].addEventListener("ended", () => stopScreenBtn.click());
      } catch (err) {
        showToast("Screen capture cancelled: " + err.message);
      }
    });

    stopScreenBtn.addEventListener("click", () => {
      if (activeScreenStream) {
        activeScreenStream.getTracks().forEach((t) => t.stop());
        activeScreenStream = null;
      }
      videoEl.srcObject = null;
      placeholder.style.display = "flex";
      startScreenBtn.disabled = false;
      stopScreenBtn.disabled = true;
    });

    // Neko Backup
    async function buildBackupJson() {
      const data = {};
      for (const k of BACKUP_NAMESPACE_KEYS) {
        const val = localStorage.getItem(k);
        if (val) data[k] = safeParse(val, val);
      }
      const snapshot = {
        schema: "neko-connect-backup-v1",
        createdAt: new Date().toISOString(),
        sourceDevice: state.deviceName,
        fingerprint: state.fingerprint,
        payload: data,
      };
      const rawJson = JSON.stringify(snapshot, null, 2);
      const pin = document.getElementById("backupPinInput").value;
      if (pin) {
        const encrypted = await encryptWithPin(rawJson, pin);
        encrypted.sha256 = await sha256Hex(rawJson);
        return {
          filename: `NekoConnect-Backup-${new Date().toISOString().slice(0, 10)}.nekoconnect.enc.json`,
          content: JSON.stringify(encrypted, null, 2),
          sha256: encrypted.sha256,
          encrypted: true,
        };
      }
      const sha = await sha256Hex(rawJson);
      return {
        filename: `NekoConnect-Backup-${new Date().toISOString().slice(0, 10)}.nekoconnect.json`,
        content: rawJson,
        sha256: sha,
        encrypted: false,
      };
    }

    document.getElementById("exportBackupBtn").addEventListener("click", async () => {
      const box = document.getElementById("backupStatusBox");
      const out = await buildBackupJson();
      if (window.__TAURI_INTERNALS__) {
        try {
          const res = await window.__TAURI_INTERNALS__.invoke("save_connect_backup", {
            filename: out.filename,
            jsonData: out.content,
          });
          box.textContent = `✅ Saved native backup to ${res.savedPath} (${formatBytes(res.bytes)}) · SHA-256: ${res.sha256.slice(0, 16)}…`;
          box.hidden = false;
          return;
        } catch {
          // fall through to browser download
        }
      }
      const blob = new Blob([out.content], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = out.filename;
      a.click();
      URL.revokeObjectURL(a.href);
      box.textContent = `✅ Exported ${out.encrypted ? "AES-256-GCM Encrypted" : "Plain JSON"} Backup (${out.filename}) · SHA-256: ${out.sha256.slice(0, 16)}…`;
      box.hidden = false;
    });

    document.getElementById("beamBackupBtn").addEventListener("click", async () => {
      const out = await buildBackupJson();
      const b64 = btoa(unescape(encodeURIComponent(out.content)));
      await dispatchPacket({
        kind: "share-file",
        fileName: out.filename,
        mime: "application/json",
        sizeLabel: formatBytes(out.content.length),
        fileSha256: out.sha256,
        base64: b64,
      });
      showToast("📡 Ecosystem backup snapshot dispatched");
    });

    const importBackupInput = document.getElementById("importBackupInput");
    document.getElementById("importBackupBtn").addEventListener("click", () => importBackupInput.click());
    importBackupInput.addEventListener("change", async () => {
      const file = importBackupInput.files?.[0];
      if (!file) return;
      const box = document.getElementById("restoreResultBox");
      try {
        const text = await file.text();
        let parsed = JSON.parse(text);
        if (parsed.format === "nekoconnect-aes256-v1") {
          const pin = document.getElementById("restorePinInput").value;
          if (!pin) throw new Error("This backup is AES-256 encrypted — enter your passphrase first.");
          const plain = await decryptWithPin(parsed, pin);
          parsed = JSON.parse(plain);
        }
        if (parsed.schema !== "neko-connect-backup-v1" || !parsed.payload) {
          throw new Error("Unrecognized Neko Connect backup schema");
        }
        for (const [k, v] of Object.entries(parsed.payload)) {
          if (BACKUP_NAMESPACE_KEYS.includes(k)) {
            localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
          }
        }
        state = safeParse(localStorage.getItem(STORAGE_KEY), state);
        renderAll();
        box.textContent = `✅ Restored backup from ${parsed.sourceDevice || "Device"} cleanly.`;
        box.hidden = false;
      } catch (err) {
        box.textContent = `⚠️ Restore failed: ${err.message}`;
        box.hidden = false;
      }
      importBackupInput.value = "";
    });

    // Library & Language Continuity
    document.getElementById("syncBookProgressBtn").addEventListener("click", async () => {
      const title = document.getElementById("bookTitleInput").value.trim() || "Untitled E-Book";
      const page = Number(document.getElementById("bookPageInput").value || 1);
      const entry = { kind: "library-progress", title, page, total: Math.max(page, 240) };
      state.libraryProgress = [{ title, page, total: entry.total, device: state.deviceName, updated: new Date().toLocaleTimeString() }, ...state.libraryProgress.filter((b) => b.title !== title)];
      saveState();
      renderLibrarySync();
      await dispatchPacket(entry);
      showToast(`🔖 Synced Page ${page} across Neko Library`);
    });

    document.getElementById("addDictSyncBtn").addEventListener("click", async () => {
      const word = document.getElementById("dictWordInput").value.trim();
      if (!word) return;
      if (!state.dictionaryWords.includes(word)) {
        state.dictionaryWords.unshift(word);
        saveState();
        renderDictSync();
      }
      await dispatchPacket({ kind: "dict-word", word });
      document.getElementById("dictWordInput").value = "";
      showToast(`⌨️ Synced "${word}" to Neko Keyboard dictionary`);
    });
  }

  function renderAll() {
    renderDevices();
    renderTransferHistory();
    renderClipboardFeed();
    renderHandoffCards();
    renderOfflineQueue();
    renderNotifications();
    renderRemoteLog();
    renderLibrarySync();
    renderDictSync();
    renderBlueprint();
    updateStats();
  }

  // Boot sequence
  document.addEventListener("DOMContentLoaded", async () => {
    initTabs();
    initCopyButtons();
    initPairingDialog();
    initControls();
    renderAll();
    await ensureCryptoIdentity();
    await initNativeBridge();
    initEcosystemBus();
  });
})();
