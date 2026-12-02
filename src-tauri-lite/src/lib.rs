use serde::Serialize;

#[derive(Serialize)]
struct LiteRuntimeInfo {
    edition: &'static str,
    version: &'static str,
    platform: &'static str,
    arch: &'static str,
}

#[tauri::command]
fn get_lite_runtime_info() -> LiteRuntimeInfo {
    LiteRuntimeInfo {
        edition: "lite",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_lite_runtime_info])
        .run(tauri::generate_context!())
        .expect("error while running Neko Desktop Lite");
}
