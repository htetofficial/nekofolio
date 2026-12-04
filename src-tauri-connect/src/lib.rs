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

fn decode_base64_simple(input: &str) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity((input.len() * 3) / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    for b in input.bytes() {
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' | b'\n' | b'\r' | b' ' | b'\t' => continue,
            _ => return Err("Invalid base64 character".into()),
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }
    Ok(out)
}

#[tauri::command]
fn get_connect_device_info() -> ConnectDeviceInfo {
    let guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
    let desktop = cfg!(not(any(target_os = "android", target_os = "ios")));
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
        native_clipboard_supported: desktop,
        lan_socket_supported: desktop,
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
        Err("Use native Android Clipboard or in-app paste on mobile".into())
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
        Err("Use native Android Clipboard or in-app paste on mobile".into())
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
fn relay_to_lan_peer(lan_ip: String, http_port: u16, packet_json: String) -> Result<String, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use std::io::{Read, Write};
        use std::net::{SocketAddr, TcpStream};
        use std::time::Duration;

        let port = if http_port == 0 { 47321 } else { http_port };
        let addr_str = format!("{lan_ip}:{port}");
        let addr: SocketAddr = addr_str.parse().map_err(|_| "Invalid LAN IP address".to_string())?;
        let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(3))
            .map_err(|e| format!("LAN connect failed ({addr_str}): {e}"))?;
        let _ = stream.set_read_timeout(Some(Duration::from_secs(4)));
        let _ = stream.set_write_timeout(Some(Duration::from_secs(4)));

        let body = packet_json.as_bytes();
        let req = format!(
            "POST /api/relay HTTP/1.1\r\nHost: {addr_str}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            body.len()
        );
        stream.write_all(req.as_bytes()).map_err(|e| e.to_string())?;
        stream.write_all(body).map_err(|e| e.to_string())?;

        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        if resp.contains("200 OK") {
            return Ok(resp);
        }
        return Err(format!("Peer responded unexpectedly: {}", resp.lines().next().unwrap_or("")));
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (lan_ip, http_port, packet_json);
        Err("Handled natively on Android or via WSS Relay".into())
    }
}

#[tauri::command]
fn probe_lan_peer(lan_ip: String, http_port: u16) -> Result<LanPeer, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use std::io::{Read, Write};
        use std::net::{SocketAddr, TcpStream};
        use std::time::Duration;

        let port = if http_port == 0 { 47321 } else { http_port };
        let addr_str = format!("{lan_ip}:{port}");
        let addr: SocketAddr = addr_str.parse().map_err(|_| "Invalid LAN IP".to_string())?;
        let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(2))
            .map_err(|e| format!("Unreachable ({addr_str}): {e}"))?;
        let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));

        let req = format!("GET /api/info HTTP/1.1\r\nHost: {addr_str}\r\nConnection: close\r\n\r\n");
        stream.write_all(req.as_bytes()).map_err(|e| e.to_string())?;
        let mut resp = String::new();
        stream.read_to_string(&mut resp).map_err(|e| e.to_string())?;
        let json_part = resp.split("\r\n\r\n").nth(1).unwrap_or("").trim();
        let val: serde_json::Value = serde_json::from_str(json_part).map_err(|e| e.to_string())?;
        let peer = LanPeer {
            device_id: val.get("deviceId").and_then(|v| v.as_str()).unwrap_or(&addr_str).to_string(),
            device_name: val.get("hostname").and_then(|v| v.as_str()).unwrap_or("LAN Device").to_string(),
            os: val.get("os").and_then(|v| v.as_str()).unwrap_or("Desktop").to_string(),
            arch: val.get("arch").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            fingerprint: val.get("deviceId").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            lan_ip: lan_ip.clone(),
            http_port: port,
            last_seen_ms: now_ms(),
        };
        let mut guard = runtime_state().lock().unwrap_or_else(|e| e.into_inner());
        guard.lan_peers.insert(peer.device_id.clone(), peer.clone());
        return Ok(peer);
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (lan_ip, http_port);
        Err("Handled natively on Android".into())
    }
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

#[tauri::command]
fn save_received_file(filename: String, base64_data: String) -> Result<BackupSaveResult, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use std::fs;
        use std::path::Path;

        let safe_name = Path::new(&filename)
            .file_name()
            .and_then(|s| s.to_str())
            .filter(|s| !s.is_empty() && !s.contains(".."))
            .ok_or_else(|| "Invalid filename".to_string())?
            .to_string();

        let base_dir = dirs::download_dir()
            .or_else(dirs::home_dir)
            .ok_or_else(|| "Could not resolve Downloads directory".to_string())?
            .join("NekoConnect-Received");
        fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;

        let dest = base_dir.join(safe_name);
        let bytes = decode_base64_simple(&base64_data)?;
        let sha = sha256_hex_bytes(&bytes);
        fs::write(&dest, &bytes).map_err(|e| e.to_string())?;

        return Ok(BackupSaveResult {
            saved_path: dest.to_string_lossy().to_string(),
            sha256: sha,
            bytes: bytes.len(),
        });
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (filename, base64_data);
        Err("Handled natively on mobile".into())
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

    let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(5)));
    let mut buf = Vec::with_capacity(16384);
    let mut chunk = [0u8; 8192];
    let mut header_end = None;
    let mut content_length = 0usize;

    loop {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                if buf.len() + n > 20_971_520 {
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
        let since = target
            .split("since=")
            .nth(1)
            .and_then(|s| s.split('&').next())
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or(0);
        let events = drain_lan_events(since);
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

            std::thread::spawn(|| {
                if let Ok(listener) = std::net::TcpListener::bind("0.0.0.0:47321") {
                    for stream in listener.incoming().flatten() {
                        std::thread::spawn(move || handle_http_client(stream));
                    }
                }
            });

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
                        std::thread::sleep(std::time::Duration::from_secs(4));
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
            relay_to_lan_peer,
            probe_lan_peer,
            save_connect_backup,
            save_received_file,
            start_lan_bridge
        ])
        .run(tauri::generate_context!())
        .expect("error while running Neko Connect");
}
