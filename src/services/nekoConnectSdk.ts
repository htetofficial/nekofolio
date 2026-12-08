/**
 * Neko Connect SDK v1.0
 * Lightweight zero-dependency continuity & P2P bus bridging NekoFolio, NekoGrid,
 * NekoFrame, NekoPress, NekoReader, NekoNote, and Neko Connect across tabs and LAN.
 */

export const CONNECT_BUS_CHANNEL = "neko-connect-bus-v1";
export const CONNECT_HANDOFF_KEY = "neko-connect-handoff-v1";

export interface NekoHandoffCheckpoint {
  app: string;
  title: string;
  cursor: string;
  device: string;
  excerpt?: string;
  updatedAt: string;
  launchHref?: string;
}

export interface NekoRemoteCommand {
  kind: "remote";
  action: string;
  detail?: string;
  fromDevice?: string;
}

function safeBrowserName(): string {
  if (typeof navigator === "undefined") return "Neko Device";
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "iPad / iOS";
  }
  if (/Android/i.test(ua)) return "Android";
  if (/Mac/i.test(ua)) return "macOS";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Linux/i.test(ua)) return "Linux";
  return "Web Studio";
}

let sharedChannel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CONNECT_BUS_CHANNEL);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

export function publishNekoHandoff(checkpoint: Omit<NekoHandoffCheckpoint, "device" | "updatedAt">): void {
  if (typeof window === "undefined") return;
  const full: NekoHandoffCheckpoint = {
    ...checkpoint,
    device: safeBrowserName(),
    updatedAt: new Date().toLocaleTimeString(),
  };
  try {
    const raw = localStorage.getItem(CONNECT_HANDOFF_KEY);
    const list: NekoHandoffCheckpoint[] = raw ? JSON.parse(raw) : [];
    const next = [full, ...list.filter((item) => item.app !== full.app)].slice(0, 12);
    localStorage.setItem(CONNECT_HANDOFF_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }

  try {
    getChannel()?.postMessage({
      kind: "handoff",
      fromDevice: `NekoFolio (${full.device})`,
      fromDeviceId: "nekofolio-studio",
      ...full,
    });
  } catch {
    // ignore
  }
}

export function startNekoConnectBridge(
  onRemote?: (cmd: NekoRemoteCommand) => void
): () => void {
  const ch = getChannel();
  if (!ch) return () => {};

  const announce = () => {
    try {
      ch.postMessage({
        kind: "peer-hello",
        fromDevice: `NekoFolio Studio (${safeBrowserName()})`,
        fromDeviceId: "nekofolio-studio-tab",
        fromFingerprint: "STUDIO-TAB-SDK",
        os: safeBrowserName(),
        ts: Date.now(),
      });
    } catch {
      // ignore
    }
  };

  const onMsg = (ev: MessageEvent) => {
    const data = ev.data;
    if (!data || typeof data !== "object") return;
    if (data.kind === "peer-hello" && data.fromDeviceId !== "nekofolio-studio-tab") {
      announce();
    } else if (data.kind === "remote" && onRemote) {
      onRemote(data as NekoRemoteCommand);
    }
  };

  ch.addEventListener("message", onMsg);
  announce();
  return () => ch.removeEventListener("message", onMsg);
}

export function getNekoConnectUrl(): string {
  const rawBase = (import.meta as { env?: { BASE_URL?: string } })?.env?.BASE_URL || "/";
  const normalized = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  return `${normalized}connect/`;
}

export function getNekoWikiUrl(): string {
  const rawBase = (import.meta as { env?: { BASE_URL?: string } })?.env?.BASE_URL || "/";
  const normalized = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  return `${normalized}wiki/`;
}
