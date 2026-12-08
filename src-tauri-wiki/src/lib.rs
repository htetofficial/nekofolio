use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::path::PathBuf;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WikiAppInfo {
    pub app: &'static str,
    pub version: &'static str,
    pub os: &'static str,
    pub arch: &'static str,
    pub vault_dir: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PackSaveResult {
    pub saved_path: String,
    pub sha256: String,
    pub bytes: usize,
}

fn resolve_vault_dir() -> PathBuf {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if let Some(docs) = dirs::document_dir() {
            return docs.join("NekoWiki");
        }
        if let Some(home) = dirs::home_dir() {
            return home.join("NekoWiki");
        }
    }
    PathBuf::from("NekoWiki")
}

#[tauri::command]
fn get_wiki_app_info() -> WikiAppInfo {
    WikiAppInfo {
        app: "NekoWiki Desktop",
        version: env!("CARGO_PKG_VERSION"),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        vault_dir: resolve_vault_dir().display().to_string(),
    }
}

#[tauri::command]
fn save_wiki_pack(filename: String, json_content: String) -> Result<PackSaveResult, String> {
    let clean_name: String = filename
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let final_name = if clean_name.is_empty() {
        "neko-wiki-vault.nekowiki.json".to_string()
    } else {
        clean_name
    };

    let dir = resolve_vault_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating NekoWiki dir: {e}"))?;
    let target = dir.join(final_name);
    let bytes_slice = json_content.as_bytes();
    fs::write(&target, bytes_slice).map_err(|e| format!("Failed writing pack: {e}"))?;

    let mut hasher = Sha256::new();
    hasher.update(bytes_slice);
    let sha_hex = format!("{:x}", hasher.finalize());

    Ok(PackSaveResult {
        saved_path: target.display().to_string(),
        sha256: sha_hex,
        bytes: bytes_slice.len(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_wiki_app_info, save_wiki_pack])
        .run(tauri::generate_context!())
        .expect("error while running NekoWiki");
}
