use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HubRuntimeInfo {
    version: &'static str,
    platform: &'static str,
    arch: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadResult {
    saved_path: String,
    sha256: String,
    sha256_verified: bool,
    bytes: u64,
}

#[tauri::command]
fn get_hub_runtime() -> HubRuntimeInfo {
    HubRuntimeInfo {
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

fn is_allowed_hub_url(url: &str) -> bool {
    url.starts_with("https://github.com/htetofficial/nekofolio")
        || url.starts_with("https://objects.githubusercontent.com/")
        || url.starts_with("https://htetofficial.github.io/nekofolio")
        || url.starts_with("https://nekofolio.pages.dev")
        || url.starts_with("https://inkwell-studio-ten.vercel.app")
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !is_allowed_hub_url(&url) {
        return Err("Blocked untrusted external URL".into());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&url)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos"), not(target_os = "android"), not(target_os = "ios")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
#[tauri::command]
fn download_and_verify(
    url: String,
    filename: String,
    expected_sha256: String,
) -> Result<DownloadResult, String> {
    use sha2::{Digest, Sha256};
    use std::fs;
    use std::io::Write;
    use std::path::Path;

    if !is_allowed_hub_url(&url) {
        return Err("Blocked untrusted download origin".into());
    }

    let safe_name = Path::new(&filename)
        .file_name()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty() && !s.contains(".."))
        .ok_or_else(|| "Invalid filename".to_string())?
        .to_string();

    let base_dir = dirs::download_dir()
        .or_else(dirs::home_dir)
        .ok_or_else(|| "Could not resolve Downloads directory".to_string())?;
    let target_dir = base_dir.join("NekoHub");
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;
    let out_path = target_dir.join(&safe_name);

    let client = reqwest::blocking::Client::builder()
        .user_agent("NekoHub/1.0.0")
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client.get(&url).send().map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("Download failed: HTTP {}", resp.status()));
    }
    let bytes = resp.bytes().map_err(|e| e.to_string())?;

    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let digest = format!("{:x}", hasher.finalize());

    let expected = expected_sha256.trim().to_lowercase();
    let verified = if !expected.is_empty() {
        if digest != expected {
            return Err(format!(
                "SHA-256 verification failed (expected {}, got {})",
                expected, digest
            ));
        }
        true
    } else {
        false
    };

    let mut f = fs::File::create(&out_path).map_err(|e| e.to_string())?;
    f.write_all(&bytes).map_err(|e| e.to_string())?;

    // Reveal or open downloaded folder cleanly
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg("-R").arg(&out_path).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer")
        .arg(format!("/select,{}", out_path.display()))
        .spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let _ = std::process::Command::new("xdg-open").arg(&target_dir).spawn();

    Ok(DownloadResult {
        saved_path: out_path.to_string_lossy().to_string(),
        sha256: digest,
        sha256_verified: verified,
        bytes: bytes.len() as u64,
    })
}

#[cfg(any(target_os = "android", target_os = "ios"))]
#[tauri::command]
fn download_and_verify(
    _url: String,
    _filename: String,
    _expected_sha256: String,
) -> Result<DownloadResult, String> {
    Err("Use system browser/installer on mobile".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_hub_runtime,
            open_external_url,
            download_and_verify
        ])
        .run(tauri::generate_context!())
        .expect("error while running Neko Hub");
}
