/**
 * Minimal Zero-Dependency MQTT v3.1.1 over WebSocket (wss://) Client
 * Enables end-to-end encrypted signaling and distant fallback delivery across any firewall/NAT.
 */

export class MiniMqttWssClient {
  private ws: WebSocket | null = null;
  private url: string;
  private clientId: string;
  private pingTimer: number | null = null;
  private buffer = new Uint8Array(0);
  private packetId = 1;
  private onMessageCb: ((topic: string, payload: Uint8Array) => void) | null = null;
  private onStateCb: ((connected: boolean, url: string) => void) | null = null;
  private subscribedTopics = new Set<string>();
  public isConnected = false;

  constructor(url: string, clientId: string) {
    this.url = url;
    this.clientId = clientId;
  }

  onMessage(cb: (topic: string, payload: Uint8Array) => void): void {
    this.onMessageCb = cb;
  }

  onState(cb: (connected: boolean, url: string) => void): void {
    this.onStateCb = cb;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url, "mqtt");
        this.ws.binaryType = "arraybuffer";
      } catch (err) {
        reject(err);
        return;
      }

      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.close();
          reject(new Error(`Timeout connecting to ${this.url}`));
        }
      }, 6500);

      this.ws.onopen = () => {
        this.sendConnectPacket();
      };

      this.ws.onmessage = (ev) => {
        const chunk = new Uint8Array(ev.data as ArrayBuffer);
        const merged = new Uint8Array(this.buffer.length + chunk.length);
        merged.set(this.buffer);
        merged.set(chunk, this.buffer.length);
        this.buffer = merged;

        this.drainPackets((type) => {
          if (type === 2 && !settled) {
            settled = true;
            window.clearTimeout(timer);
            this.isConnected = true;
            this.onStateCb?.(true, this.url);
            this.startKeepAlive();
            for (const topic of this.subscribedTopics) {
              this.sendSubscribe(topic);
            }
            resolve();
          }
        });
      };

      this.ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error(`WebSocket error on ${this.url}`));
        }
      };

      this.ws.onclose = () => {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.stopKeepAlive();
        if (wasConnected) {
          this.onStateCb?.(false, this.url);
        }
      };
    });
  }

  subscribe(topic: string): void {
    this.subscribedTopics.add(topic);
    if (this.isConnected) {
      this.sendSubscribe(topic);
    }
  }

  publish(topic: string, data: Uint8Array | string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const topicBytes = new TextEncoder().encode(topic);
    const payloadBytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    const remLen = 2 + topicBytes.length + payloadBytes.length;
    const header = [0x30, ...this.encodeRemainingLength(remLen)];
    const frame = new Uint8Array(header.length + remLen);
    frame.set(header, 0);
    let pos = header.length;
    frame[pos++] = (topicBytes.length >> 8) & 0xff;
    frame[pos++] = topicBytes.length & 0xff;
    frame.set(topicBytes, pos);
    pos += topicBytes.length;
    frame.set(payloadBytes, pos);
    this.ws.send(frame);
  }

  close(): void {
    this.isConnected = false;
    this.stopKeepAlive();
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
    this.ws = null;
  }

  private encodeRemainingLength(len: number): number[] {
    const out: number[] = [];
    let x = len;
    do {
      let byte = x % 128;
      x = Math.floor(x / 128);
      if (x > 0) byte |= 0x80;
      out.push(byte);
    } while (x > 0);
    return out;
  }

  private sendConnectPacket(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const cid = new TextEncoder().encode(this.clientId);
    const varHeader = [0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 45];
    const remLen = varHeader.length + 2 + cid.length;
    const packet = new Uint8Array(2 + remLen);
    packet[0] = 0x10;
    packet[1] = remLen;
    packet.set(varHeader, 2);
    packet[2 + varHeader.length] = (cid.length >> 8) & 0xff;
    packet[3 + varHeader.length] = cid.length & 0xff;
    packet.set(cid, 4 + varHeader.length);
    this.ws.send(packet);
  }

  private sendSubscribe(topic: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const topicBytes = new TextEncoder().encode(topic);
    const pid = this.packetId++;
    const remLen = 2 + 2 + topicBytes.length + 1;
    const header = [0x82, ...this.encodeRemainingLength(remLen)];
    const packet = new Uint8Array(header.length + remLen);
    packet.set(header, 0);
    let pos = header.length;
    packet[pos++] = (pid >> 8) & 0xff;
    packet[pos++] = pid & 0xff;
    packet[pos++] = (topicBytes.length >> 8) & 0xff;
    packet[pos++] = topicBytes.length & 0xff;
    packet.set(topicBytes, pos);
    pos += topicBytes.length;
    packet[pos] = 0x00; // QoS 0
    this.ws.send(packet);
  }

  private startKeepAlive(): void {
    this.stopKeepAlive();
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(new Uint8Array([0xc0, 0x00]));
      }
    }, 25000);
  }

  private stopKeepAlive(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private drainPackets(onCtrl: (type: number) => void): void {
    while (this.buffer.length >= 2) {
      const type = (this.buffer[0] >> 4) & 0x0f;
      let mult = 1;
      let remLen = 0;
      let idx = 1;
      let hasMore = true;
      let incomplete = false;
      while (hasMore) {
        if (idx >= this.buffer.length) {
          incomplete = true;
          break;
        }
        const byte = this.buffer[idx++];
        remLen += (byte & 0x7f) * mult;
        mult *= 128;
        hasMore = (byte & 0x80) !== 0;
      }
      if (incomplete || this.buffer.length < idx + remLen) break;

      const body = this.buffer.subarray(idx, idx + remLen);
      const flags = this.buffer[0] & 0x0f;
      this.buffer = this.buffer.subarray(idx + remLen);

      onCtrl(type);
      if (type === 3 && body.length >= 2) {
        const tLen = (body[0] << 8) | body[1];
        const topic = new TextDecoder().decode(body.subarray(2, 2 + tLen));
        const qos = (flags >> 1) & 0x03;
        const payloadStart = 2 + tLen + (qos > 0 ? 2 : 0);
        const payload = body.subarray(payloadStart);
        this.onMessageCb?.(topic, payload);
      }
    }
  }
}
