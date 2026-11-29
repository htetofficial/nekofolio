import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { Users, Wifi, WifiOff } from "lucide-react";

interface CollaborationPanelProps {
  docId: string;
  currentMarkdown: string;
  onApplyMarkdown: (newMarkdown: string) => void;
}

export function CollaborationPanel({
  docId,
  currentMarkdown,
  onApplyMarkdown,
}: CollaborationPanelProps) {
  const [serverUrl, setServerUrl] = useState("ws://localhost:1234");
  const [roomName, setRoomName] = useState(`nekofolio-${docId}`);
  const [status, setStatus] = useState<"disconnected" | "connecting" | "connected">(
    "disconnected"
  );

  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<HocuspocusProvider | null>(null);
  const isRemoteRef = useRef(false);

  const disconnect = () => {
    providerRef.current?.destroy();
    providerRef.current = null;
    ydocRef.current?.destroy();
    ydocRef.current = null;
    setStatus("disconnected");
  };

  useEffect(() => {
    setRoomName(`nekofolio-${docId}`);
    return () => {
      disconnect();
    };
  }, [docId]);

  // Push local edits to Yjs when connected
  useEffect(() => {
    const ydoc = ydocRef.current;
    if (!ydoc || status !== "connected") return;
    if (isRemoteRef.current) {
      isRemoteRef.current = false;
      return;
    }
    const ytext = ydoc.getText("manuscript");
    const yStr = ytext.toString();
    if (yStr !== currentMarkdown) {
      ydoc.transact(() => {
        ytext.delete(0, yStr.length);
        ytext.insert(0, currentMarkdown);
      }, "local");
    }
  }, [currentMarkdown, status]);

  const handleConnect = () => {
    if (status !== "disconnected") {
      disconnect();
      return;
    }

    const ydoc = new Y.Doc();
    const ytext = ydoc.getText("manuscript");
    ydocRef.current = ydoc;

    ytext.observe((_event, tx) => {
      if (tx.origin === "local") return;
      isRemoteRef.current = true;
      onApplyMarkdown(ytext.toString());
    });

    setStatus("connecting");
    const provider = new HocuspocusProvider({
      url: serverUrl.trim(),
      name: roomName.trim() || `nekofolio-${docId}`,
      document: ydoc,
      onConnect: () => {
        setStatus("connected");
        if (ytext.length === 0 && currentMarkdown) {
          ydoc.transact(() => {
            ytext.insert(0, currentMarkdown);
          }, "local");
        }
      },
      onDisconnect: () => {
        setStatus("disconnected");
      },
    });
    providerRef.current = provider;
  };

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div className="ai-title">
          <Users size={16} />
          <span>Collaboration (Yjs)</span>
        </div>
        <span className={`collab-badge ${status}`}>
          {status === "connected" ? <Wifi size={12} /> : <WifiOff size={12} />}
          {status}
        </span>
      </div>

      <div className="panel-note">
        CRDT conflict-free real-time sync via Yjs & Hocuspocus WebSocket server.
      </div>

      <div className="ai-controls">
        <label className="field-label">
          Hocuspocus Server URL
          <input
            className="text-input"
            type="text"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            disabled={status !== "disconnected"}
          />
        </label>

        <label className="field-label">
          Room / Document ID
          <input
            className="text-input"
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            disabled={status !== "disconnected"}
          />
        </label>

        <button
          type="button"
          className={status === "disconnected" ? "primary-btn" : "secondary-btn"}
          onClick={handleConnect}
        >
          {status === "disconnected" ? "Connect Room" : "Disconnect"}
        </button>
      </div>
    </aside>
  );
}
