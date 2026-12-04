use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, VecDeque};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanPeer {
    pub device_id: String,
    pub device_name: String,
    pub os: String,
    pub arch: String,
    pub fingerprint: String,
    pub lan_ip: String,
    pub http_port: u16,
    pub last_seen_ms: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanRelayEvent {
    pub id: String,
    pub kind: String,
    pub from_device: String,
    pub from_fingerprint: String,
    pub payload_json: String,
    pub sha256: String,
    pub received_at_ms: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectDeviceInfo {
    pub app: &'static str,
    pub channel: &'static str,
    pub version: &'static str,
    pub device_id: String,
    pub hostname: String,
    pub os: &'static str,
    pub arch: &'static str,
    pub lan_ip: String,
    pub http_port: u16,
    pub udp_port: u16,
    pub bridge_running: bool,
    pub native_clipboard_supported: bool,
    pub lan_socket_supported: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupSaveResult {
    pub saved_path: String,
    pub sha256: String,
    pub bytes: usize,
}

struct ConnectRuntimeState {
    device_id: String,
    lan_peers: HashMap<String, LanPeer>,
    inbox: VecDeque<LanRelayEvent>,
    bridge_started: bool,
}

static RUNTIME: OnceLock<Arc<Mutex<ConnectRuntimeState>>> = OnceLock::new();

fn runtime_state() -> &'static Arc<Mutex<ConnectRuntimeState>> {
    RUNTIME.get_or_init(|| {
        Arc::new(Mutex::new(ConnectRuntimeState {
            device_id: uuid::Uuid::new_v4().to_string(),
            lan_peers: HashMap::new(),
            inbox: VecDeque::with_capacity(200),
            bridge_started: false,
        }))
    })
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn sha256_hex_bytes(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    format!("{:x}", hasher.finalize())
}

fn detect_hostname() -> String {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        return gethostname::gethostname()
            .to_string_lossy()
            .trim()
            .to_string();
    }
    #[cfg(target_os = "android")]
    {
        return "Android Device".to_string();
    }
    #[cfg(target_os = "ios")]
    {
        return "iPad / iPhone".to_string();
    }
}

fn detect_lan_ip() -> String {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if let Ok(sock) = std::net::UdpSocket::bind("0.0.0.0:0") {
            // Non-sending UDP connect lets the OS routing table reveal the active LAN interface IP offline.
            if sock.connect("192.0.2.1:80").is_ok() {
                if let Ok(addr) = sock.local_addr() {
                    let ip = addr.ip().to_string();
                    if ip != "0.0.0.0" && !ip.starts_with("127.") {
                        return ip;
                    }
                }
            }
        }
    }
    "127.0.0.1".to_string()
}

#[tauri::command]
fn get_connect_device_info() -> ConnectDeviceInfo {
    let guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
    let native_clipboard = cfg!(not(any(target_os = "android", target_os = "ios")));
    let lan_socket = cfg!(not(any(target_os = "android", target_os = "ios")));
    ConnectDeviceInfo {
        app: "Neko Connect",
        channel: "alpha-nightly",
        version: env!("CARGO_PKG_VERSION"),
        device_id: guard.device_id.clone(),
        hostname: detect_hostname(),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        lan_ip: detect_lan_ip(),
        http_port: 47321,
        udp_port: 47320,
        bridge_running: guard.bridge_started,
        native_clipboard_supported: native_clipboard,
        lan_socket_supported: lan_socket,
    }
}

#[tauri::command]
fn compute_sha256_hex(input: String) -> String {
    sha256_hex_bytes(input.as_bytes())
}

#[tauri::command]
fn read_system_clipboard() -> Result<String, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
        return clipboard.get_text().map_err(|e| e.to_string());
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        Err("Use in-app Web/Share clipboard on iPadOS/iOS or Neko Keyboard IME on Android".into())
    }
}

#[tauri::command]
fn write_system_clipboard(text: String) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
        return clipboard.set_text(text).map_err(|e| e.to_string());
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = text;
        Err("System background clipboard writes require foreground paste on mobile".into())
    }
}

#[tauri::command]
fn discover_lan_peers() -> Vec<LanPeer> {
    let cutoff = now_ms().saturating_sub(45_000);
    let mut guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
    guard.lan_peers.retain(|_, p| p.last_seen_ms >= cutoff);
    guard.lan_peers.values().cloned().collect()
}

#[tauri::command]
fn drain_lan_events(since_ms: u64) -> Vec<LanRelayEvent> {
    let guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
    guard
        .inbox
        .iter()
        .filter(|ev| ev.received_at_ms > since_ms)
        .cloned()
        .collect()
}

#[tauri::command]
fn save_connect_backup(filename: String, json_data: String) -> Result<BackupSaveResult, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use std::fs;
        use std::path::Path;

        let safe_name = Path::new(&filename)
            .file_name()
            .and_then(|s| s.to_str())
            .filter(|s| !s.is_empty() && !s.contains(".."))
            .ok_or_else(|| "Invalid backup filename".to_string())?
            .to_string();

        let base_dir = dirs::download_dir()
            .or_else(dirs::home_dir)
            .ok_or_else(|| "Could not resolve Downloads directory".to_string())?
            .join("NekoConnect-Backups");
        fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;

        let dest = base_dir.join(safe_name);
        let bytes = json_data.as_bytes();
        let sha = sha256_hex_bytes(bytes);
        fs::write(&dest, bytes).map_err(|e| e.to_string())?;

        return Ok(BackupSaveResult {
            saved_path: dest.to_string_lossy().to_string(),
            sha256: sha,
            bytes: bytes.len(),
        });
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (filename, json_data);
        Err("Use browser/share backup export on mobile".into())
    }
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn push_inbox_event(ev: LanRelayEvent) {
    let mut guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
    if guard.inbox.len() >= 200 {
        guard.inbox.pop_front();
    }
    guard.inbox.push_back(ev);
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn handle_http_client(mut stream: std::net::TcpStream) {
    use std::io::{Read, Write};

    let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(3)));
    let mut buf = Vec::with_capacity(8192);
    let mut chunk = [0u8; 4096];
    let mut header_end = None;
    let mut content_length = 0usize;

    loop {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                if buf.len() + n > 2_097_152 {
                    let _ = stream.write_all(b"HTTP/1.1 413 Payload Too Large\r\nConnection: close\r\n\r\n");
                    return;
                }
                buf.extend_from_slice(&chunk[..n]);
                if header_end.is_none() {
                    if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                        header_end = Some(pos + 4);
                        let hdr_str = String::from_utf8_lossy(&buf[..pos]);
                        for line in hdr_str.lines() {
                            if let Some((k, v)) = line.split_once(':') {
                                if k.trim().eq_ignore_ascii_case("content-length") {
                                    content_length = v.trim().parse::<usize>().unwrap_or(0);
                                }
                            }
                        }
                    }
                }
                if let Some(end) = header_end {
                    if buf.len() >= end + content_length {
                        break;
                    }
                }
            }
            Err(_) => break,
        }
    }

    let Some(end) = header_end else {
        return;
    };
    let head = String::from_utf8_lossy(&buf[..end]).to_string();
    let first_line = head.lines().next().unwrap_or("");
    let mut parts = first_line.split_whitespace();
    let method = parts.next().unwrap_or("GET");
    let target = parts.next().unwrap_or("/");
    let body_bytes = &buf[end..buf.len().min(end + content_length)];

    let cors = "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\n";

    let (status, json_body) = if method == "OPTIONS" {
        ("204 No Content", String::new())
    } else if method == "GET" && target.starts_with("/api/info") {
        let info = get_connect_device_info();
        ("200 OK", serde_json::to_string(&info).unwrap_or_else(|_| "{}".into()))
    } else if method == "GET" && target.starts_with("/api/peers") {
        let peers = discover_lan_peers();
        ("200 OK", serde_json::to_string(&peers).unwrap_or_else(|_| "[]".into()))
    } else if method == "GET" && target.starts_with("/api/events") {
        let events = drain_lan_events(0);
        ("200 OK", serde_json::to_string(&events).unwrap_or_else(|_| "[]".into()))
    } else if method == "POST" && target.starts_with("/api/relay") {
        let raw = String::from_utf8_lossy(body_bytes).to_string();
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
            let ev = LanRelayEvent {
                id: uuid::Uuid::new_v4().to_string(),
                kind: val
                    .get("kind")
                    .and_then(|v| v.as_str())
                    .unwrap_or("message")
                    .to_string(),
                from_device: val
                    .get("fromDevice")
                    .and_then(|v| v.as_str())
                    .unwrap_or("LAN Peer")
                    .to_string(),
                from_fingerprint: val
                    .get("fromFingerprint")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
                payload_json: raw.clone(),
                sha256: sha256_hex_bytes(raw.as_bytes()),
                received_at_ms: now_ms(),
            };
            push_inbox_event(ev.clone());
            ("200 OK", serde_json::json!({ "ok": true, "id": ev.id, "sha256": ev.sha256 }).to_string())
        } else {
            ("400 Bad Request", r#"{"ok":false,"error":"Invalid JSON"}"#.to_string())
        }
    } else {
        ("404 Not Found", r#"{"ok":false,"error":"Unknown endpoint"}"#.to_string())
    };

    let response = format!(
        "HTTP/1.1 {status}\r\n{cors}Content-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{json_body}",
        json_body.len()
    );
    let _ = stream.write_all(response.as_bytes());
}

#[tauri::command]
fn start_lan_bridge(device_name: String, fingerprint: String) -> Result<ConnectDeviceInfo, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let already_running = {
            let mut guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
            if guard.bridge_started {
                true
            } else {
                guard.bridge_started = true;
                false
            }
        };

        if !already_running {
            let my_id = {
                let guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
                guard.device_id.clone()
            };
            let peer_name = if device_name.trim().is_empty() {
                detect_hostname()
            } else {
                device_name
            };
            let fp = fingerprint;

            // Thread 1: Local Wi-Fi / Hotspot HTTP Bridge (:47321)
            std::thread::spawn(|| {
                if let Ok(listener) = std::net::TcpListener::bind("0.0.0.0:47321") {
                    for stream in listener.incoming().flatten() {
                        std::thread::spawn(move || handle_http_client(stream));
                    }
                }
            });

            // Thread 2: Zero-internet UDP LAN Discovery Listener (:47320)
            let my_id_rx = my_id.clone();
            std::thread::spawn(move || {
                if let Ok(sock) = std::net::UdpSocket::bind("0.0.0.0:47320") {
                    let _ = sock.set_broadcast(true);
                    let mut buf = [0u8; 2048];
                    while let Ok((n, src)) = sock.recv_from(&mut buf) {
                        if let Ok(mut peer) = serde_json::from_slice::<LanPeer>(&buf[..n]) {
                            if peer.device_id != my_id_rx {
                                peer.lan_ip = src.ip().to_string();
                                peer.last_seen_ms = now_ms();
                                let mut guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
                                guard.lan_peers.insert(peer.device_id.clone(), peer);
                            }
                        }
                    }
                }
            });

            // Thread 3: UDP LAN Discovery Beacon (every 5 seconds)
            std::thread::spawn(move || {
                if let Ok(sock) = std::net::UdpSocket::bind("0.0.0.0:0") {
                    let _ = sock.set_broadcast(true);
                    loop {
                        let beacon = LanPeer {
                            device_id: my_id.clone(),
                            device_name: peer_name.clone(),
                            os: std::env::consts::OS.to_string(),
                            arch: std::env::consts::ARCH.to_string(),
                            fingerprint: fp.clone(),
                            lan_ip: detect_lan_ip(),
                            http_port: 47321,
                            last_seen_ms: now_ms(),
                        };
                        if let Ok(bytes) = serde_json::to_vec(&beacon) {
                            let _ = sock.send_to(&bytes, "255.255.255.255:47320");
                        }
                        std::thread::sleep(std::time::Duration::from_secs(5));
                    }
                }
            });
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (device_name, fingerprint);
    }

    Ok(get_connect_device_info())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_connect_device_info,
            compute_sha256_hex,
            read_system_clipboard,
            write_system_clipboard,
            discover_lan_peers,
            drain_lan_events,
            save_connect_backup,
            start_lan_bridge
        ])
        .run(tauri::generate_context!())
        .expect("error while running Neko Connect");
}
