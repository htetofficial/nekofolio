/**
 * Neko Connect v0.2.0 Core Engine (Desktop · Web · Cross-Network P2P + Local Wi-Fi + Camera QR)
 * Speaks unified Neko Connect v2 encrypted wire protocol with Native Android Kotlin & Desktop Rust apps.
 */
import jsQR from "jsqr";
import { MiniMqttWssClient } from "./mqttClient";

declare global {
  interface Window {
    NekoQR?: { renderSvg: (text: string, px?: number) => string };
    __TAURI_INTERNALS__?: { invoke: (cmd: string, args?: Record<string, unknown>) => Promise<any> };
    BarcodeDetector?: new (opts?: { formats: string[] }) => {
      detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
    };
  }
}

const STORAGE_KEY = "neko-connect-v2-state";
const HANDOFF_BUS_KEY = "neko-connect-handoff-v1";
const WSS_BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
};

function detectOs(): string {
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPadOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Mac/i.test(ua)) return "macOS";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Linux/i.test(ua)) return "Linux";
  return "Web";
}

function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeParse<T>(raw: string | null, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function sha256Hex(data: string | ArrayBuffer | Uint8Array): Promise<string> {
  const bytes =
    typeof data === "string"
      ? new TextEncoder().encode(data)
      : data instanceof Uint8Array
      ? data
      : new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function deriveRoomKey(roomCode: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(`neko-connect:${roomCode}`), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode("neko-connect-v2-e2e-salt"),
      iterations: 60000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptRoomEnvelope(roomKey: CryptoKey, obj: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(obj));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, roomKey, plain);
  return JSON.stringify({
    v: 2,
    iv: bytesToB64(iv),
    ct: bytesToB64(new Uint8Array(cipher)),
  });
}

async function decryptRoomEnvelope(roomKey: CryptoKey, rawStr: string): Promise<any | null> {
  try {
    const env = JSON.parse(rawStr);
    if (!env || env.v !== 2 || !env.iv || !env.ct) return null;
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(env.iv) as BufferSource },
      roomKey,
      b64ToBytes(env.ct) as BufferSource
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}

function inspectSensitiveClipboard(text: string): string | null {
  const s = text.trim();
  if (!s) return null;
  if (/^\d{6}$/.test(s) || (/(^|\D)\d{6}($|\D)/.test(s) && /otp|code|verify|pin|auth|ကုဒ်/i.test(s))) {
    return "Detected 6-digit verification OTP/PIN";
  }
  if (/(ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(s)) {
    return "Detected API token or private key";
  }
  if (/(password|passcode|secret)\s*[:=]/i.test(s)) {
    return "Detected password/secret text";
  }
  return null;
}

interface PeerRecord {
  id: string;
  name: string;
  os: string;
  fingerprint: string;
  lanIp?: string;
  httpPort?: number;
  via: string;
  online: boolean;
  webrtcOpen?: boolean;
  lastSeenMs: number;
}

interface AppState {
  deviceId: string;
  deviceName: string;
  fingerprint: string;
  roomCode: string;
  peers: PeerRecord[];
  transfers: Array<{
    id: string;
    direction: string;
    peer: string;
    name: string;
    size: string;
    sha256: string;
    verified: boolean;
    time: string;
  }>;
  clipboardFeed: Array<{ id: string; from: string; text: string; time: string }>;
  offlineQueue: Array<{ id: string; kind: string; summary: string; packet: any; queuedAt: string }>;
  slideNumber: number;
}

const detectedOs = detectOs();
let state: AppState = Object.assign(
  {
    deviceId: "dev-" + Math.random().toString(36).slice(2, 10),
    deviceName: `${detectedOs} Device`,
    fingerprint: "",
    roomCode: String(Math.floor(100000 + Math.random() * 900000)),
    peers: [],
    transfers: [],
    clipboardFeed: [],
    offlineQueue: [],
    slideNumber: 1,
  },
  safeParse<Partial<AppState>>(localStorage.getItem(STORAGE_KEY), {})
);

let tauriInfo: any = null;
let mqttClient: MiniMqttWssClient | null = null;
let currentRoomKey: CryptoKey | null = null;
let currentTopic = "";
let busChannel: BroadcastChannel | null = null;
let rtcPeers = new Map<string, { pc: RTCPeerConnection; dc: RTCDataChannel | null }>();
let pendingReceivedFiles = new Map<string, { name: string; mime: string; base64: string }>();
let incomingChunks = new Map<string, { name: string; mime: string; total: number; sha256: string; sizeLabel: string; from: string; parts: string[]; count: number }>();
let seenPacketIds = new Set<string>();
let lanPollOffsetMs = 0;
let remoteEvents: string[] = [];
let cameraStream: MediaStream | null = null;
let cameraRaf = 0;
let activeScreenStream: MediaStream | null = null;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(msg: string) {
  const region = document.getElementById("toastRegion");
  if (!region) return;
  const el = document.createElement("div");
  el.className = "toast-pill";
  el.textContent = msg;
  region.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function updateConnectionBanner(text: string, stateKind: "ok" | "connecting" | "offline") {
  const pill = document.getElementById("connectionStatusPill");
  const dot = document.getElementById("connectionStatusDot");
  if (pill) pill.textContent = text;
  if (dot) {
    dot.className = `status-dot ${stateKind === "ok" ? "is-ok" : stateKind === "connecting" ? "is-busy" : "is-off"}`;
  }
}

async function ensureIdentity() {
  if (!state.fingerprint) {
    try {
      const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const spki = await crypto.subtle.exportKey("spki", kp.publicKey);
      const h = await sha256Hex(spki);
      state.fingerprint = h.slice(0, 16).toUpperCase().match(/.{1,4}/g)!.join("-");
    } catch {
      const h = await sha256Hex(`${state.deviceId}-${Date.now()}`);
      state.fingerprint = h.slice(0, 16).toUpperCase().match(/.{1,4}/g)!.join("-");
    }
    saveState();
  }
  const fpEl = document.getElementById("deviceFpBadge");
  if (fpEl) fpEl.textContent = state.fingerprint;
}

function renderRoomQr() {
  const qrEl = document.getElementById("myRoomQrBox");
  const codeEl = document.getElementById("myRoomCodeText");
  const linkInput = document.getElementById("shareJoinLinkInput") as HTMLInputElement | null;

  const formattedCode = `${state.roomCode.slice(0, 3)} ${state.roomCode.slice(3)}`;
  if (codeEl) codeEl.textContent = formattedCode;

  const ipParam = tauriInfo?.lanIp && tauriInfo.lanIp !== "127.0.0.1" ? `&ip=${encodeURIComponent(tauriInfo.lanIp)}` : "";
  const joinUrl = `https://htetofficial.github.io/nekofolio/connect/?room=${encodeURIComponent(state.roomCode)}${ipParam}`;
  if (linkInput) linkInput.value = joinUrl;

  if (qrEl && window.NekoQR) {
    qrEl.innerHTML = window.NekoQR.renderSvg(joinUrl, 196);
  }
}

async function connectToEncryptedRoom(roomCode: string) {
  const clean = roomCode.replace(/\D/g, "").slice(0, 6);
  if (clean.length !== 6) {
    showToast("Enter a 6-digit Room Code");
    return;
  }
  state.roomCode = clean;
  saveState();
  renderRoomQr();

  currentRoomKey = await deriveRoomKey(clean);
  const hash = await sha256Hex(`neko-room:${clean}`);
  currentTopic = `neko/c2/${hash.slice(0, 20)}`;

  if (mqttClient) {
    mqttClient.close();
    mqttClient = null;
  }

  updateConnectionBanner("Connecting E2E Relay…", "connecting");

  for (const brokerUrl of WSS_BROKERS) {
    try {
      const client = new MiniMqttWssClient(brokerUrl, `nk_${state.deviceId}_${Math.random().toString(36).slice(2, 6)}`);
      client.onMessage(async (_topic, payload) => {
        if (!currentRoomKey) return;
        const msgStr = new TextDecoder().decode(payload);
        const pkt = await decryptRoomEnvelope(currentRoomKey, msgStr);
        if (pkt) await handleIncomingPacket(pkt, "E2E Encrypted Relay");
      });
      client.onState((up) => {
        if (!up) updateConnectionBanner("Reconnecting…", "connecting");
      });
      await client.connect();
      mqttClient = client;
      client.subscribe(currentTopic);
      updateConnectionBanner(`Room ${clean.slice(0, 3)} ${clean.slice(3)} · E2E Relay Live`, "ok");

      // Announce immediately so distant & nearby devices discover us right away
      await sendEncryptedRoomHello();
      // Auto-flush any offline queued items
      if (state.offlineQueue.length > 0) {
        await flushOfflineQueue(true);
      }
      return;
    } catch {
      // try next public WSS broker
    }
  }
  updateConnectionBanner("Offline / Local LAN Only", "offline");
}

async function sendEncryptedRoomHello() {
  if (!mqttClient?.isConnected || !currentRoomKey || !currentTopic) return;
  const pkt = {
    id: `hello-${state.deviceId}-${Date.now()}`,
    kind: "peer-hello",
    fromDevice: state.deviceName,
    fromDeviceId: state.deviceId,
    fromFingerprint: state.fingerprint,
    os: tauriInfo?.os || detectedOs,
    lanIp: tauriInfo?.lanIp || "",
    httpPort: tauriInfo?.httpPort || 47321,
    ts: Date.now(),
  };
  const env = await encryptRoomEnvelope(currentRoomKey, pkt);
  mqttClient.publish(currentTopic, env);
}

// WebRTC Automatic Direct P2P Upgrade inside Room
function wireDataChannel(peerId: string, peerName: string, dc: RTCDataChannel) {
  const entry = rtcPeers.get(peerId);
  if (entry) entry.dc = dc;

  dc.onopen = () => {
    const p = state.peers.find((x) => x.id === peerId);
    if (p) {
      p.webrtcOpen = true;
      p.via = "Direct WebRTC P2P";
      p.online = true;
      saveState();
      renderPeers();
    }
    showToast(`⚡ Direct P2P established with ${peerName}`);
  };
  dc.onmessage = async (ev) => {
    const pkt = safeParse<any>(ev.data, null);
    if (pkt) await handleIncomingPacket(pkt, "Direct WebRTC P2P");
  };
  dc.onclose = () => {
    const p = state.peers.find((x) => x.id === peerId);
    if (p) {
      p.webrtcOpen = false;
      saveState();
      renderPeers();
    }
  };
}

async function initiateWebRtcWith(peer: PeerRecord) {
  if (rtcPeers.has(peer.id) || state.deviceId >= peer.id) return;
  if (!mqttClient?.isConnected || !currentRoomKey) return;

  const pc = new RTCPeerConnection(RTC_CONFIG);
  const dc = pc.createDataChannel("neko-connect-p2p");
  rtcPeers.set(peer.id, { pc, dc });
  wireDataChannel(peer.id, peer.name, dc);

  pc.onicecandidate = async (ev) => {
    if (ev.candidate && currentRoomKey && mqttClient?.isConnected) {
      const env = await encryptRoomEnvelope(currentRoomKey, {
        id: `ice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: "rtc-ice",
        toDeviceId: peer.id,
        fromDeviceId: state.deviceId,
        candidate: ev.candidate,
      });
      mqttClient.publish(currentTopic, env);
    }
  };
  pc.ontrack = (ev) => {
    const videoEl = document.getElementById("screenPreviewVideo") as HTMLVideoElement | null;
    const ph = document.getElementById("screenPlaceholder");
    if (videoEl && ev.streams[0]) {
      videoEl.srcObject = ev.streams[0];
      if (ph) ph.style.display = "none";
      showToast(`📺 Receiving live screen stream from ${peer.name}`);
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  const env = await encryptRoomEnvelope(currentRoomKey, {
    id: `offer-${Date.now()}`,
    kind: "rtc-offer",
    toDeviceId: peer.id,
    fromDeviceId: state.deviceId,
    fromDevice: state.deviceName,
    sdp: offer,
  });
  mqttClient.publish(currentTopic, env);
}

async function dispatchPacket(packet: Record<string, any>, targetId = "all"): Promise<any> {
  const fullPacket: Record<string, any> = {
    id: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fromDevice: state.deviceName,
    fromDeviceId: state.deviceId,
    fromFingerprint: state.fingerprint,
    ts: Date.now(),
    ...packet,
  };
  fullPacket.sha256 = await sha256Hex(JSON.stringify(fullPacket));
  seenPacketIds.add(fullPacket.id);

  let delivered = false;

  // 1. Direct WebRTC P2P DataChannel(s)
  for (const [pid, entry] of rtcPeers.entries()) {
    if (targetId !== "all" && pid !== targetId) continue;
    if (entry.dc && entry.dc.readyState === "open") {
      try {
        entry.dc.send(JSON.stringify(fullPacket));
        delivered = true;
      } catch {
        // fallback below
      }
    }
  }

  // 2. Native Desktop Rust TCP LAN Relay (zero mixed-content issues!)
  if (window.__TAURI_INTERNALS__) {
    const lanTargets = state.peers.filter((p) => (targetId === "all" || p.id === targetId) && p.lanIp);
    for (const p of lanTargets) {
      try {
        await window.__TAURI_INTERNALS__.invoke("relay_to_lan_peer", {
          lanIp: p.lanIp,
          httpPort: p.httpPort || 47321,
          packetJson: JSON.stringify(fullPacket),
        });
        delivered = true;
      } catch {
        // peer not on local Wi-Fi
      }
    }
  }

  // 3. Distant E2E Encrypted WSS MQTT Relay
  if (!delivered && mqttClient?.isConnected && currentRoomKey && currentTopic) {
    try {
      const env = await encryptRoomEnvelope(currentRoomKey, fullPacket);
      mqttClient.publish(currentTopic, env);
      delivered = true;
    } catch {
      // fall through
    }
  }

  // 4. Same-Browser Cross-Tab BroadcastChannel
  if (busChannel) {
    busChannel.postMessage(fullPacket);
    if (state.peers.some((p) => p.via === "Same Browser" && p.online)) delivered = true;
  }

  if (!delivered && packet.queueIfOffline !== false) {
    state.offlineQueue.unshift({
      id: fullPacket.id,
      kind: fullPacket.kind,
      summary: fullPacket.title || fullPacket.fileName || fullPacket.text?.slice(0, 50) || fullPacket.kind,
      packet: fullPacket,
      queuedAt: new Date().toLocaleTimeString(),
    });
    if (state.offlineQueue.length > 40) state.offlineQueue.length = 40;
    saveState();
    renderOfflineQueue();
    showToast("Saved to Offline Queue — will auto-send when a peer connects");
  }
  return fullPacket;
}

async function handleIncomingPacket(pkt: any, via: string) {
  if (!pkt || pkt.fromDeviceId === state.deviceId) return;
  if (pkt.id && seenPacketIds.has(pkt.id)) return;
  if (pkt.id) {
    seenPacketIds.add(pkt.id);
    if (seenPacketIds.size > 500) seenPacketIds.clear();
  }

  if (pkt.kind === "peer-hello") {
    const existing = state.peers.find((p) => p.id === pkt.fromDeviceId);
    upsertPeer({
      id: pkt.fromDeviceId,
      name: pkt.fromDevice || "Neko Peer",
      os: pkt.os || "Device",
      fingerprint: pkt.fromFingerprint || "",
      lanIp: pkt.lanIp || existing?.lanIp,
      httpPort: pkt.httpPort || 47321,
      via: existing?.webrtcOpen ? "Direct WebRTC P2P" : via,
      online: true,
      webrtcOpen: existing?.webrtcOpen,
      lastSeenMs: Date.now(),
    });
    // Reply hello if we just met this peer on WSS or Broadcast
    if (!existing) {
      await sendEncryptedRoomHello();
    }
    initiateWebRtcWith({
      id: pkt.fromDeviceId,
      name: pkt.fromDevice || "Peer",
      os: pkt.os || "Device",
      fingerprint: pkt.fromFingerprint || "",
      via,
      online: true,
      lastSeenMs: Date.now(),
    });
    return;
  }

  if (pkt.kind === "rtc-offer" && pkt.toDeviceId === state.deviceId) {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    rtcPeers.set(pkt.fromDeviceId, { pc, dc: null });
    pc.ondatachannel = (ev) => wireDataChannel(pkt.fromDeviceId, pkt.fromDevice || "Peer", ev.channel);
    pc.onicecandidate = async (ev) => {
      if (ev.candidate && currentRoomKey && mqttClient?.isConnected) {
        const env = await encryptRoomEnvelope(currentRoomKey, {
          id: `ice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: "rtc-ice",
          toDeviceId: pkt.fromDeviceId,
          fromDeviceId: state.deviceId,
          candidate: ev.candidate,
        });
        mqttClient.publish(currentTopic, env);
      }
    };
    pc.ontrack = (ev) => {
      const videoEl = document.getElementById("screenPreviewVideo") as HTMLVideoElement | null;
      const ph = document.getElementById("screenPlaceholder");
      if (videoEl && ev.streams[0]) {
        videoEl.srcObject = ev.streams[0];
        if (ph) ph.style.display = "none";
      }
    };
    await pc.setRemoteDescription(pkt.sdp);
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    if (currentRoomKey && mqttClient?.isConnected) {
      const env = await encryptRoomEnvelope(currentRoomKey, {
        id: `ans-${Date.now()}`,
        kind: "rtc-answer",
        toDeviceId: pkt.fromDeviceId,
        fromDeviceId: state.deviceId,
        sdp: ans,
      });
      mqttClient.publish(currentTopic, env);
    }
    return;
  }

  if (pkt.kind === "rtc-answer" && pkt.toDeviceId === state.deviceId) {
    const entry = rtcPeers.get(pkt.fromDeviceId);
    if (entry && entry.pc.signalingState === "have-local-offer") {
      await entry.pc.setRemoteDescription(pkt.sdp);
    }
    return;
  }

  if (pkt.kind === "rtc-ice" && pkt.toDeviceId === state.deviceId) {
    const entry = rtcPeers.get(pkt.fromDeviceId);
    if (entry && pkt.candidate) {
      await entry.pc.addIceCandidate(pkt.candidate).catch(() => {});
    }
    return;
  }

  if (pkt.kind === "share-file-chunk") {
    let rec = incomingChunks.get(pkt.transferId);
    if (!rec) {
      rec = {
        name: pkt.fileName,
        mime: pkt.mime || "application/octet-stream",
        total: pkt.totalChunks,
        sha256: pkt.fileSha256 || "",
        sizeLabel: pkt.sizeLabel || "",
        from: pkt.fromDevice || "Peer",
        parts: new Array(pkt.totalChunks).fill(""),
        count: 0,
      };
      incomingChunks.set(pkt.transferId, rec);
    }
    if (!rec.parts[pkt.chunkIndex]) {
      rec.parts[pkt.chunkIndex] = pkt.data;
      rec.count += 1;
    }
    if (rec.count === rec.total) {
      const joined = rec.parts.join("");
      incomingChunks.delete(pkt.transferId);
      await finalizeReceivedFile(pkt.transferId, rec.from, rec.name, rec.mime, rec.sizeLabel, rec.sha256, joined);
    }
    return;
  }

  if (pkt.kind === "share-file") {
    await finalizeReceivedFile(pkt.id, pkt.fromDevice || "Peer", pkt.fileName, pkt.mime, pkt.sizeLabel, pkt.fileSha256 || "", pkt.base64 || "");
    return;
  }

  if (pkt.kind === "share-text") {
    state.transfers.unshift({
      id: pkt.id,
      direction: `Received (${via})`,
      peer: pkt.fromDevice || "Peer",
      name: (pkt.text || "").slice(0, 90),
      size: `${(pkt.text || "").length} chars`,
      sha256: pkt.sha256 || "",
      verified: true,
      time: new Date().toLocaleTimeString(),
    });
    saveState();
    renderTransfers();
    showToast(`💬 Text received from ${pkt.fromDevice}`);
    return;
  }

  if (pkt.kind === "clipboard") {
    state.clipboardFeed.unshift({
      id: pkt.id,
      from: pkt.fromDevice || "Peer",
      text: pkt.text || "",
      time: new Date().toLocaleTimeString(),
    });
    if (state.clipboardFeed.length > 25) state.clipboardFeed.length = 25;
    saveState();
    renderClipboardFeed();
    if (window.__TAURI_INTERNALS__ && pkt.text) {
      window.__TAURI_INTERNALS__.invoke("write_system_clipboard", { text: pkt.text }).catch(() => {});
    }
    showToast(`📋 Clipboard received from ${pkt.fromDevice}`);
    return;
  }

  if (pkt.kind === "handoff") {
    const items = safeParse<any[]>(localStorage.getItem(HANDOFF_BUS_KEY), []);
    const next = [{ app: pkt.app, title: pkt.title, cursor: pkt.cursor, device: pkt.fromDevice, excerpt: pkt.excerpt || "", updatedAt: new Date().toLocaleTimeString() }, ...items.filter((it) => it.app !== pkt.app)].slice(0, 12);
    localStorage.setItem(HANDOFF_BUS_KEY, JSON.stringify(next));
    renderHandoff();
    showToast(`✨ Handoff ready: ${pkt.title}`);
    return;
  }

  if (pkt.kind === "remote") {
    remoteEvents.unshift(`[${new Date().toLocaleTimeString()}] ${pkt.fromDevice}: ${pkt.action} ${pkt.detail || ""}`);
    if (remoteEvents.length > 20) remoteEvents.length = 20;
    renderRemoteLog();
  }
}

async function finalizeReceivedFile(
  id: string,
  from: string,
  name: string,
  mime: string,
  sizeLabel: string,
  expectedSha: string,
  base64: string
) {
  let verified = true;
  if (base64) {
    const bytes = b64ToBytes(base64);
    const actualSha = await sha256Hex(bytes);
    verified = !expectedSha || actualSha === expectedSha;
    pendingReceivedFiles.set(id, { name, mime: mime || "application/octet-stream", base64 });

    if (window.__TAURI_INTERNALS__) {
      window.__TAURI_INTERNALS__.invoke("save_received_file", { filename: name, base64Data: base64 }).catch(() => {});
    }
  }
  state.transfers.unshift({
    id,
    direction: "Received File",
    peer: from,
    name,
    size: sizeLabel || "File",
    sha256: expectedSha,
    verified,
    time: new Date().toLocaleTimeString(),
  });
  saveState();
  renderTransfers();
  showToast(`📥 Received "${name}" from ${from}`);
}

function upsertPeer(peer: PeerRecord) {
  const idx = state.peers.findIndex((p) => p.id === peer.id);
  if (idx >= 0) state.peers[idx] = { ...state.peers[idx], ...peer };
  else state.peers.push(peer);
  saveState();
  renderPeers();
}

function renderPeers() {
  const list = document.getElementById("connectedPeersList");
  const targetSelect = document.getElementById("shareTargetSelect") as HTMLSelectElement | null;
  if (!list) return;

  if (targetSelect) {
    targetSelect.innerHTML = `<option value="all">📡 All Connected Devices</option>`;
    state.peers.forEach((p) => {
      targetSelect.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.os)})</option>`);
    });
  }

  if (!state.peers.length) {
    list.innerHTML = `
      <div class="empty-card">
        <strong>No paired devices connected yet</strong>
        <p>Scan the QR code from another phone or computer, or enter its 6-digit Room Code on the right to connect locally or over distance.</p>
      </div>`;
    return;
  }

  list.innerHTML = state.peers
    .map(
      (p) => `
    <div class="peer-row">
      <div class="peer-info">
        <div class="peer-title-line">
          <span class="status-dot ${p.online ? "is-ok" : "is-off"}"></span>
          <strong>${escapeHtml(p.name)}</strong>
          <span class="pill-tag">${escapeHtml(p.os)}</span>
          ${p.webrtcOpen ? `<span class="pill-tag is-p2p">⚡ Direct P2P</span>` : `<span class="pill-tag">${escapeHtml(p.via)}</span>`}
        </div>
        <div class="peer-sub">${p.lanIp ? `LAN ${escapeHtml(p.lanIp)}` : `ID ${escapeHtml((p.fingerprint || p.id).slice(0, 14))}`}</div>
      </div>
      <div class="peer-actions">
        <button type="button" class="btn btn-soft btn-sm ping-peer-btn" data-id="${escapeHtml(p.id)}">Ping</button>
        <button type="button" class="btn btn-danger btn-sm remove-peer-btn" data-id="${escapeHtml(p.id)}">Remove</button>
      </div>
    </div>`
    )
    .join("");

  list.querySelectorAll(".ping-peer-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id") || "all";
      await dispatchPacket({ kind: "share-text", text: `👋 Ping from ${state.deviceName}`, queueIfOffline: false }, id);
      showToast("📡 Ping sent!");
    });
  });

  list.querySelectorAll(".remove-peer-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      if (!id) return;
      rtcPeers.get(id)?.pc.close();
      rtcPeers.delete(id);
      state.peers = state.peers.filter((p) => p.id !== id);
      saveState();
      renderPeers();
      showToast("Device removed");
    });
  });
}

function renderTransfers() {
  const el = document.getElementById("transferHistoryList");
  if (!el) return;
  if (!state.transfers.length) {
    el.innerHTML = `<div class="empty-card"><p>Sent & received files and snippets appear here with SHA-256 verification.</p></div>`;
    return;
  }
  el.innerHTML = state.transfers
    .map((t) => {
      const canDownload = pendingReceivedFiles.has(t.id);
      return `
      <div class="list-row">
        <div class="list-row-main">
          <strong>${escapeHtml(t.name)}</strong>
          <div class="peer-sub">${escapeHtml(t.direction)} · ${escapeHtml(t.peer)} · ${escapeHtml(t.size)} · ${escapeHtml(t.time)}</div>
        </div>
        <div>
          ${canDownload ? `<button type="button" class="btn btn-primary btn-sm dl-file-btn" data-id="${escapeHtml(t.id)}">Save</button>` : `<span class="pill-tag">${t.verified ? "✓ SHA-256" : "Warn"}</span>`}
        </div>
      </div>`;
    })
    .join("");

  el.querySelectorAll(".dl-file-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = pendingReceivedFiles.get(btn.getAttribute("data-id") || "");
      if (!item) return;
      const bytes = b64ToBytes(item.base64);
      const blob = new Blob([bytes as BlobPart], { type: item.mime });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = item.name;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });
}

function renderClipboardFeed() {
  const el = document.getElementById("clipboardFeed");
  if (!el) return;
  if (!state.clipboardFeed.length) {
    el.innerHTML = `<div class="empty-card"><p>Shared clipboard items from connected devices appear here.</p></div>`;
    return;
  }
  el.innerHTML = state.clipboardFeed
    .map(
      (c, i) => `
    <div class="list-row">
      <div class="list-row-main">
        <div class="peer-sub">${escapeHtml(c.from)} · ${escapeHtml(c.time)}</div>
        <div id="clipText-${i}" class="clip-body">${escapeHtml(c.text)}</div>
      </div>
      <span class="copy">
        <button type="button" class="copy-button" command="--copy" commandfor="clipText-${i}" aria-label="Copy item">Copy</button>
        <span class="tip" role="status"></span>
      </span>
    </div>`
    )
    .join("");
}

function renderHandoff() {
  const el = document.getElementById("handoffList");
  if (!el) return;
  const items = safeParse<any[]>(localStorage.getItem(HANDOFF_BUS_KEY), []);
  if (!items.length) {
    el.innerHTML = `<div class="empty-card"><p>Open a document in NekoFolio or a note in Neko Note to see instant Handoff checkpoints here.</p></div>`;
    return;
  }
  el.innerHTML = items
    .map(
      (it) => `
    <div class="list-row">
      <div class="list-row-main">
        <strong>${escapeHtml(it.app)} — ${escapeHtml(it.title)}</strong>
        <div class="peer-sub">${escapeHtml(it.cursor || "")} · ${escapeHtml(it.device || "")} · ${escapeHtml(it.updatedAt || "")}</div>
      </div>
      <a class="btn btn-soft btn-sm" href="${escapeHtml(it.launchHref || "../")}">Resume</a>
    </div>`
    )
    .join("");
}

function renderOfflineQueue() {
  const el = document.getElementById("offlineQueueList");
  const count = document.getElementById("offlineQueueCount");
  if (count) count.textContent = String(state.offlineQueue.length);
  if (!el) return;
  if (!state.offlineQueue.length) {
    el.innerHTML = `<div class="peer-sub">Offline Queue is clear.</div>`;
    return;
  }
  el.innerHTML = state.offlineQueue
    .map((q) => `<div class="list-row"><div class="list-row-main"><strong>${escapeHtml(q.kind)}</strong><div class="peer-sub">${escapeHtml(q.summary)} · ${escapeHtml(q.queuedAt)}</div></div></div>`)
    .join("");
}

function renderRemoteLog() {
  const el = document.getElementById("remoteLog");
  if (!el) return;
  el.innerHTML = remoteEvents.length
    ? remoteEvents.map((r) => `<div class="peer-sub">${escapeHtml(r)}</div>`).join("")
    : `<div class="peer-sub">No remote commands sent yet.</div>`;
}

async function flushOfflineQueue(silent = false) {
  const items = [...state.offlineQueue];
  if (!items.length) {
    if (!silent) showToast("Offline Queue is already empty");
    return;
  }
  state.offlineQueue = [];
  saveState();
  renderOfflineQueue();
  for (const q of items) {
    await dispatchPacket({ ...(q.packet || { kind: "share-text", text: q.summary }), queueIfOffline: false });
  }
  showToast(`⚡ Synced ${items.length} queued item(s)`);
}

// Camera QR Scanner (BarcodeDetector + bundled offline jsQR fallback!)
function initCameraScanner() {
  const dlg = document.getElementById("cameraQrDialog") as HTMLDialogElement | null;
  const openBtn = document.getElementById("openCameraScanBtn");
  const closeBtn = document.getElementById("closeCameraScanBtn");
  const video = document.getElementById("cameraVideo") as HTMLVideoElement | null;
  const canvas = document.getElementById("cameraCanvas") as HTMLCanvasElement | null;
  const statusEl = document.getElementById("cameraScanStatus");
  if (!dlg || !openBtn || !video || !canvas) return;

  const stopCamera = () => {
    if (cameraRaf) cancelAnimationFrame(cameraRaf);
    cameraRaf = 0;
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      cameraStream = null;
    }
    video.srcObject = null;
  };

  const handleDecodedQr = async (raw: string) => {
    let code = "";
    let lanIp = "";
    try {
      const u = new URL(raw);
      code = (u.searchParams.get("room") || "").replace(/\D/g, "").slice(0, 6);
      lanIp = u.searchParams.get("ip") || "";
    } catch {
      const m = raw.match(/(\d{6})/);
      if (m) code = m[1];
    }
    if (!code) return false;

    stopCamera();
    dlg.close();
    const input = document.getElementById("joinCodeInput") as HTMLInputElement | null;
    if (input) input.value = code;

    if (lanIp && window.__TAURI_INTERNALS__) {
      window.__TAURI_INTERNALS__.invoke("probe_lan_peer", { lanIp, httpPort: 47321 }).then((p) => {
        if (p) upsertPeer({ id: p.deviceId, name: p.deviceName, os: p.os, fingerprint: p.fingerprint, lanIp: p.lanIp, httpPort: p.httpPort, via: "Local Wi-Fi LAN", online: true, lastSeenMs: Date.now() });
      }).catch(() => {});
    }

    await connectToEncryptedRoom(code);
    showToast(`📷 Scanned QR — Connected to Room ${code}`);
    return true;
  };

  const scanLoop = async () => {
    if (!cameraStream || video.readyState < 2) {
      cameraRaf = requestAnimationFrame(scanLoop);
      return;
    }
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (w > 0 && h > 0) {
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, w, h);
        // 1. Native BarcodeDetector where available
        if (window.BarcodeDetector) {
          try {
            const det = new window.BarcodeDetector({ formats: ["qr_code"] });
            const hits = await det.detect(canvas);
            if (hits.length > 0 && hits[0].rawValue) {
              if (await handleDecodedQr(hits[0].rawValue)) return;
            }
          } catch {
            // fallback to jsQR
          }
        }
        // 2. Bundled offline pure-JS jsQR fallback (works on macOS Safari, Tauri WebKit, Firefox, Windows, Linux!)
        const imgData = ctx.getImageData(0, 0, w, h);
        const qr = jsQR(imgData.data, w, h, { inversionAttempts: "dontInvert" });
        if (qr && qr.data) {
          if (await handleDecodedQr(qr.data)) return;
        }
      }
    }
    cameraRaf = requestAnimationFrame(scanLoop);
  };

  openBtn.addEventListener("click", async () => {
    dlg.showModal();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusEl) statusEl.textContent = "Camera unavailable in this context — enter the 6-digit code instead.";
      return;
    }
    try {
      if (statusEl) statusEl.textContent = "Starting camera… point at another device's Neko Connect QR code.";
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      video.srcObject = cameraStream;
      await video.play();
      if (statusEl) statusEl.textContent = "Scanning QR code…";
      cameraRaf = requestAnimationFrame(scanLoop);
    } catch (err: any) {
      if (statusEl) statusEl.textContent = `Camera permission error: ${err?.message || err}`;
    }
  });

  closeBtn?.addEventListener("click", () => {
    stopCamera();
    dlg.close();
  });
  dlg.addEventListener("close", stopCamera);
}

// Navigation Sidebar + Mobile Tabbar
function initNavigation() {
  const navButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-nav-panel]"));
  const panels = Array.from(document.querySelectorAll<HTMLElement>('main [role="tabpanel"]'));

  const activate = (panelId: string) => {
    navButtons.forEach((b) => b.setAttribute("aria-selected", b.getAttribute("data-nav-panel") === panelId ? "true" : "false"));
    panels.forEach((p) => {
      if (p.id === panelId) {
        p.removeAttribute("hidden");
      } else {
        p.setAttribute("hidden", "");
      }
    });
  };

  navButtons.forEach((b) => {
    b.addEventListener("click", () => {
      const target = b.getAttribute("data-nav-panel");
      if (target) activate(target);
    });
  });
}

// Accessible Copy Button pattern (Modern Web Guidance)
function initCopyButtons() {
  const timers = new WeakMap<Element, number>();
  let lastMsg = "";
  function report(btn: HTMLElement, ok: boolean) {
    const tip = btn.nextElementSibling as HTMLElement | null;
    clearTimeout(timers.get(btn));
    btn.removeAttribute("data-copied");
    btn.removeAttribute("data-failed");
    let msg = ok ? "Copied" : "Failed";
    if (msg === lastMsg) msg += "\u00A0";
    lastMsg = msg;
    if (tip) tip.textContent = "";
    void btn.offsetWidth;
    btn.setAttribute(ok ? "data-copied" : "data-failed", "");
    requestAnimationFrame(() => { if (tip) tip.textContent = msg; });
    timers.set(btn, window.setTimeout(() => {
      btn.removeAttribute("data-copied");
      btn.removeAttribute("data-failed");
      if (tip) tip.textContent = "";
    }, 1800));
  }
  async function doCopy(btn: HTMLElement, target: HTMLElement) {
    const text = target.matches("input, textarea") ? (target as HTMLInputElement).value : target.innerText.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      report(btn, true);
    } catch {
      report(btn, false);
    }
  }
  if ("CommandEvent" in window) {
    document.addEventListener("command", (ev: any) => {
      if (ev.command?.startsWith("--copy") && ev.source && ev.target) doCopy(ev.source, ev.target);
    }, true);
  } else {
    document.addEventListener("click", (ev) => {
      const btn = (ev.target as Element)?.closest?.('button[command^="--copy"]') as HTMLElement | null;
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute("commandfor") || "");
      if (target) doCopy(btn, target);
    });
  }
}

async function initNativeBridge() {
  if (!window.__TAURI_INTERNALS__) return;
  try {
    tauriInfo = await window.__TAURI_INTERNALS__.invoke("get_connect_device_info");
    if (tauriInfo) {
      const envEl = document.getElementById("runtimeEnvBadge");
      if (envEl) envEl.textContent = `Native ${tauriInfo.os} (${tauriInfo.arch})`;
      if (!localStorage.getItem(STORAGE_KEY) && tauriInfo.hostname) {
        state.deviceName = tauriInfo.hostname;
        const nameInput = document.getElementById("deviceNameInput") as HTMLInputElement | null;
        if (nameInput) nameInput.value = state.deviceName;
      }
      if (tauriInfo.lanSocketSupported) {
        tauriInfo = await window.__TAURI_INTERNALS__.invoke("start_lan_bridge", {
          deviceName: state.deviceName,
          fingerprint: state.fingerprint || state.deviceId,
        });
        const lanEl = document.getElementById("lanAddressLabel");
        if (lanEl) lanEl.textContent = `Local Wi-Fi Ready (${tauriInfo.lanIp}:${tauriInfo.httpPort})`;

        // Poll UDP LAN peers & HTTP Relay inbox seamlessly
        window.setInterval(async () => {
          try {
            const lanPeers: any[] = await window.__TAURI_INTERNALS__!.invoke("discover_lan_peers");
            for (const lp of lanPeers) {
              upsertPeer({
                id: lp.deviceId,
                name: lp.deviceName,
                os: lp.os,
                fingerprint: lp.fingerprint,
                lanIp: lp.lanIp,
                httpPort: lp.httpPort,
                via: "Local Wi-Fi LAN",
                online: true,
                lastSeenMs: Date.now(),
              });
            }
            const events: any[] = await window.__TAURI_INTERNALS__!.invoke("drain_lan_events", { sinceMs: lanPollOffsetMs });
            for (const ev of events) {
              if (ev.receivedAtMs > lanPollOffsetMs) lanPollOffsetMs = ev.receivedAtMs;
              const pkt = safeParse<any>(ev.payloadJson, null);
              if (pkt) await handleIncomingPacket(pkt, "Local Wi-Fi LAN");
            }
          } catch {
            // ignore background poll errors
          }
        }, 2500);
      }
    }
  } catch {
    // non-Tauri web browser
  }
}

function wireControls() {
  const nameInput = document.getElementById("deviceNameInput") as HTMLInputElement | null;
  if (nameInput) {
    nameInput.value = state.deviceName;
    nameInput.addEventListener("change", () => {
      state.deviceName = nameInput.value.trim() || `${detectedOs} Device`;
      saveState();
      sendEncryptedRoomHello();
    });
  }

  document.getElementById("joinCodeBtn")?.addEventListener("click", async () => {
    const inp = document.getElementById("joinCodeInput") as HTMLInputElement | null;
    if (inp) await connectToEncryptedRoom(inp.value);
  });

  document.getElementById("newRoomCodeBtn")?.addEventListener("click", async () => {
    const newCode = String(Math.floor(100000 + Math.random() * 900000));
    await connectToEncryptedRoom(newCode);
    showToast(`Created new room code ${newCode.slice(0, 3)} ${newCode.slice(3)}`);
  });

  // Share Files (handles large files via chunking over WebRTC / WSS!)
  const dropZone = document.getElementById("shareDropZone");
  const fileInput = document.getElementById("shareFileInput") as HTMLInputElement | null;
  async function sendFiles(files: FileList) {
    const target = (document.getElementById("shareTargetSelect") as HTMLSelectElement | null)?.value || "all";
    for (const file of Array.from(files)) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const fileSha = await sha256Hex(bytes);
      const b64 = bytesToB64(bytes);
      const sizeLabel = bytes.length < 1048576 ? `${(bytes.length / 1024).toFixed(1)} KB` : `${(bytes.length / 1048576).toFixed(2)} MB`;

      // Chunk base64 into 48 KB slices so public MQTT WSS & WebRTC both deliver reliably!
      const chunkSize = 48000;
      if (b64.length <= chunkSize) {
        await dispatchPacket({ kind: "share-file", fileName: file.name, mime: file.type, sizeLabel, fileSha256: fileSha, base64: b64 }, target);
      } else {
        const transferId = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const totalChunks = Math.ceil(b64.length / chunkSize);
        for (let i = 0; i < totalChunks; i++) {
          await dispatchPacket({
            kind: "share-file-chunk",
            transferId,
            fileName: file.name,
            mime: file.type,
            sizeLabel,
            fileSha256: fileSha,
            chunkIndex: i,
            totalChunks,
            data: b64.slice(i * chunkSize, (i + 1) * chunkSize),
          }, target);
        }
      }

      state.transfers.unshift({
        id: `sent-${Date.now()}`,
        direction: "Sent File",
        peer: target === "all" ? "Room Peers" : target,
        name: file.name,
        size: sizeLabel,
        sha256: fileSha,
        verified: true,
        time: new Date().toLocaleTimeString(),
      });
    }
    saveState();
    renderTransfers();
    showToast(`📤 Sent ${files.length} file(s) with SHA-256 verification`);
  }

  dropZone?.addEventListener("click", () => fileInput?.click());
  dropZone?.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("is-dragover"); });
  dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("is-dragover"));
  dropZone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("is-dragover");
    if (e.dataTransfer?.files?.length) sendFiles(e.dataTransfer.files);
  });
  fileInput?.addEventListener("change", () => {
    if (fileInput.files?.length) sendFiles(fileInput.files);
    fileInput.value = "";
  });

  document.getElementById("sendQuickTextBtn")?.addEventListener("click", async () => {
    const inp = document.getElementById("shareTextInput") as HTMLTextAreaElement | null;
    const text = inp?.value.trim() || "";
    if (!text) return;
    const target = (document.getElementById("shareTargetSelect") as HTMLSelectElement | null)?.value || "all";
    const pkt = await dispatchPacket({ kind: "share-text", text }, target);
    state.transfers.unshift({
      id: pkt.id,
      direction: "Sent Text",
      peer: target === "all" ? "Room Peers" : target,
      name: text.slice(0, 90),
      size: `${text.length} chars`,
      sha256: pkt.sha256,
      verified: true,
      time: new Date().toLocaleTimeString(),
    });
    if (inp) inp.value = "";
    saveState();
    renderTransfers();
    showToast("⚡ Sent text");
  });

  // Clipboard
  document.getElementById("readLocalClipBtn")?.addEventListener("click", async () => {
    try {
      const txt = window.__TAURI_INTERNALS__
        ? await window.__TAURI_INTERNALS__.invoke("read_system_clipboard")
        : await navigator.clipboard.readText();
      const ta = document.getElementById("clipboardComposer") as HTMLTextAreaElement | null;
      if (ta) ta.value = txt;
      showToast("📥 Loaded OS clipboard");
    } catch (e: any) {
      showToast(`Clipboard read: ${e?.message || e}`);
    }
  });

  document.getElementById("pushClipboardBtn")?.addEventListener("click", async () => {
    const ta = document.getElementById("clipboardComposer") as HTMLTextAreaElement | null;
    const text = ta?.value || "";
    const guardOn = (document.getElementById("clipboardPrivacyGuard") as HTMLInputElement | null)?.checked ?? true;
    const alertBox = document.getElementById("clipboardGuardAlert");
    if (!text.trim()) return;
    const risk = guardOn ? inspectSensitiveClipboard(text) : null;
    if (risk && alertBox) {
      alertBox.textContent = `🛡️ Blocked by Clipboard Privacy Guard: ${risk}.`;
      alertBox.hidden = false;
      return;
    }
    if (alertBox) alertBox.hidden = true;
    await dispatchPacket({ kind: "clipboard", text });
    state.clipboardFeed.unshift({ id: `loc-${Date.now()}`, from: `${state.deviceName} (You)`, text, time: new Date().toLocaleTimeString() });
    saveState();
    renderClipboardFeed();
    showToast("📋 Clipboard sent");
  });

  document.getElementById("flushQueueBtn")?.addEventListener("click", () => flushOfflineQueue(false));

  // Remote
  const emitRemote = async (action: string, detail = "") => {
    remoteEvents.unshift(`[${new Date().toLocaleTimeString()}] ${state.deviceName} → ${action} ${detail}`);
    if (remoteEvents.length > 20) remoteEvents.length = 20;
    renderRemoteLog();
    await dispatchPacket({ kind: "remote", action, detail, queueIfOffline: false });
  };
  document.getElementById("remotePrevBtn")?.addEventListener("click", () => {
    state.slideNumber = Math.max(1, state.slideNumber - 1);
    emitRemote("SLIDE_PREV", `#${state.slideNumber}`);
  });
  document.getElementById("remoteNextBtn")?.addEventListener("click", () => {
    state.slideNumber += 1;
    emitRemote("SLIDE_NEXT", `#${state.slideNumber}`);
  });
  document.getElementById("remoteTypeSendBtn")?.addEventListener("click", () => {
    const inp = document.getElementById("remoteTypeInput") as HTMLInputElement | null;
    if (!inp?.value) return;
    emitRemote("KEY_TEXT", inp.value);
    inp.value = "";
  });

  // Screen share
  const videoEl = document.getElementById("screenPreviewVideo") as HTMLVideoElement | null;
  const startScreenBtn = document.getElementById("startScreenShareBtn") as HTMLButtonElement | null;
  const stopScreenBtn = document.getElementById("stopScreenShareBtn") as HTMLButtonElement | null;
  const screenPh = document.getElementById("screenPlaceholder");
  startScreenBtn?.addEventListener("click", async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast("Use a Chromium/macOS/Windows desktop window for screen capture");
      return;
    }
    try {
      activeScreenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      if (videoEl) videoEl.srcObject = activeScreenStream;
      if (screenPh) screenPh.style.display = "none";
      if (startScreenBtn) startScreenBtn.disabled = true;
      if (stopScreenBtn) stopScreenBtn.disabled = false;
      for (const entry of rtcPeers.values()) {
        activeScreenStream.getTracks().forEach((tr) => entry.pc.addTrack(tr, activeScreenStream!));
      }
    } catch (e: any) {
      showToast(`Screen share cancelled: ${e?.message || e}`);
    }
  });
  stopScreenBtn?.addEventListener("click", () => {
    activeScreenStream?.getTracks().forEach((t) => t.stop());
    activeScreenStream = null;
    if (videoEl) videoEl.srcObject = null;
    if (screenPh) screenPh.style.display = "flex";
    if (startScreenBtn) startScreenBtn.disabled = false;
    if (stopScreenBtn) stopScreenBtn.disabled = true;
  });

  // Info dialog
  const infoDlg = document.getElementById("infoDialog") as HTMLDialogElement | null;
  document.getElementById("openInfoBtn")?.addEventListener("click", () => infoDlg?.showModal());
  document.getElementById("closeInfoBtn")?.addEventListener("click", () => infoDlg?.close());
}

document.addEventListener("DOMContentLoaded", async () => {
  initNavigation();
  initCopyButtons();
  initCameraScanner();
  wireControls();
  await ensureIdentity();
  await initNativeBridge();

  try {
    busChannel = new BroadcastChannel("neko-connect-bus-v1");
    busChannel.onmessage = (ev) => {
      if (ev.data) handleIncomingPacket(ev.data, "Same Browser");
    };
  } catch {
    // ignore
  }
  window.addEventListener("storage", (ev) => {
    if (ev.key === HANDOFF_BUS_KEY) renderHandoff();
  });

  // Auto-join room from QR URL (?room=XXXXXX&ip=...)
  const params = new URLSearchParams(window.location.search);
  const urlRoom = (params.get("room") || "").replace(/\D/g, "").slice(0, 6);
  const urlIp = params.get("ip") || "";
  if (urlRoom.length === 6) {
    state.roomCode = urlRoom;
    const inp = document.getElementById("joinCodeInput") as HTMLInputElement | null;
    if (inp) inp.value = urlRoom;
  }
  if (urlIp && window.__TAURI_INTERNALS__) {
    window.__TAURI_INTERNALS__.invoke("probe_lan_peer", { lanIp: urlIp, httpPort: 47321 }).catch(() => {});
  }

  renderRoomQr();
  renderPeers();
  renderTransfers();
  renderClipboardFeed();
  renderHandoff();
  renderOfflineQueue();
  renderRemoteLog();

  await connectToEncryptedRoom(state.roomCode);
});
