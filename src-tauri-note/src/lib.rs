use serde::Serialize;

#[derive(Serialize)]
struct NoteRuntimeInfo {
    app: &'static str,
    channel: &'static str,
    version: &'static str,
    platform: &'static str,
    arch: &'static str,
}

#[tauri::command]
fn get_note_runtime_info() -> NoteRuntimeInfo {
    NoteRuntimeInfo {
        app: "Neko Note",
        channel: "alpha-nightly",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_note_runtime_info])
        .run(tauri::generate_context!())
        .expect("error while running Neko Note");
}
