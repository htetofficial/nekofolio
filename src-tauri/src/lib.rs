use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{Emitter, Manager};

static SAY_CHILD: Mutex<Option<Child>> = Mutex::new(None);
static OLLAMA_PULL_PID: Mutex<Option<u32>> = Mutex::new(None);
static DICTATE_CHILD_PID: Mutex<Option<u32>> = Mutex::new(None);
static RESOURCE_DIR: OnceLock<PathBuf> = OnceLock::new();
static ONLYOFFICE_FILES: OnceLock<Mutex<HashMap<String, Vec<u8>>>> = OnceLock::new();
static ONLYOFFICE_PORT: OnceLock<u16> = OnceLock::new();
static OPENED_FILES_QUEUE: OnceLock<Mutex<Vec<String>>> = OnceLock::new();

fn queue_opened_files(paths: &[String]) {
    let mtx = OPENED_FILES_QUEUE.get_or_init(|| Mutex::new(Vec::new()));
    if let Ok(mut q) = mtx.lock() {
        for p in paths {
            if !p.is_empty() && !q.contains(p) {
                q.push(p.clone());
            }
        }
    }
}

#[derive(Serialize)]
pub struct ToolStatus {
    pub ollama: bool,
    pub pandoc: bool,
    pub typst: bool,
    pub tesseract: bool,
    pub git: bool,
    pub wordcraft: bool,
    #[serde(rename = "builtinAi")]
    pub builtin_ai: bool,
}

#[derive(Serialize)]
pub struct BackupMeta {
    pub id: String,
    pub filename: String,
    pub label: String,
    pub created_at: u64,
    pub size_bytes: u64,
}

#[derive(Serialize)]
pub struct ManuscriptEntry {
    pub id: String,
    pub title: String,
    pub category: String,
    pub filename: String,
    pub updated_at: u64,
}

#[derive(Serialize)]
pub struct ImportedDocument {
    pub title: String,
    pub content: String,
    pub is_html: bool,
    pub source_path: String,
    pub docx_base64: Option<String>,
}

fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] =
        b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((input.len() + 2) / 3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3F) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((n >> 6) & 0x3F) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(n & 0x3F) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let clean: Vec<u8> = input.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    let mut out = Vec::with_capacity((clean.len() / 4) * 3);
    fn val(b: u8) -> Option<u8> {
        match b {
            b'A'..=b'Z' => Some(b - b'A'),
            b'a'..=b'z' => Some(b - b'a' + 26),
            b'0'..=b'9' => Some(b - b'0' + 52),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    }
    for chunk in clean.chunks(4) {
        if chunk.len() < 4 {
            break;
        }
        let a = val(chunk[0]).ok_or("Invalid base64")?;
        let b = val(chunk[1]).ok_or("Invalid base64")?;
        out.push((a << 2) | (b >> 4));
        if chunk[2] != b'=' {
            let c = val(chunk[2]).ok_or("Invalid base64")?;
            out.push((b << 4) | (c >> 2));
            if chunk[3] != b'=' {
                let d = val(chunk[3]).ok_or("Invalid base64")?;
                out.push((c << 6) | d);
            }
        }
    }
    Ok(out)
}

fn resolve_bin(name: &str) -> Option<PathBuf> {
    if let Some(res_dir) = RESOURCE_DIR.get() {
        let bundled = [
            res_dir.join("resources").join("bin").join(name),
            res_dir.join("bin").join(name),
        ];
        for p in bundled {
            if p.exists() {
                return Some(p);
            }
        }
    }
    let dev_bundled = [
        PathBuf::from("resources").join("bin").join(name),
        PathBuf::from("src-tauri").join("resources").join("bin").join(name),
    ];
    for p in dev_bundled {
        if p.exists() {
            return Some(p);
        }
    }
    let candidates = [
        format!("/opt/homebrew/bin/{}", name),
        format!("/usr/local/bin/{}", name),
        format!("/usr/bin/{}", name),
    ];
    for c in candidates {
        let p = PathBuf::from(&c);
        if p.exists() {
            return Some(p);
        }
    }
    if let Ok(path_var) = std::env::var("PATH") {
        for dir in path_var.split(':') {
            let p = Path::new(dir).join(name);
            if p.exists() {
                return Some(p);
            }
        }
    }
    None
}

fn default_workspace_dir() -> Result<PathBuf, String> {
    let home = std::env::var("HOME").map_err(|e| e.to_string())?;
    let dir = PathBuf::from(home).join("Documents").join("NekoFolio");
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }
    Ok(dir)
}

fn safe_join(base: &Path, relative: &str) -> Result<PathBuf, String> {
    let rel = Path::new(relative);
    if rel.is_absolute()
        || rel
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err("Invalid relative path".to_string());
    }
    Ok(base.join(rel))
}

fn resolve_builtin_model() -> Option<PathBuf> {
    let filename = "smollm2-360m-instruct.gguf";
    if let Some(res_dir) = RESOURCE_DIR.get() {
        let bundled = [
            res_dir.join("resources").join("models").join(filename),
            res_dir.join("models").join(filename),
        ];
        for p in bundled {
            if p.exists() {
                return Some(p);
            }
        }
    }
    let dev_candidates = [
        PathBuf::from("resources").join("models").join(filename),
        PathBuf::from("src-tauri")
            .join("resources")
            .join("models")
            .join(filename),
    ];
    for p in dev_candidates {
        if p.exists() {
            return Some(p);
        }
    }
    None
}

#[tauri::command]
async fn check_system_tools() -> ToolStatus {
    tauri::async_runtime::spawn_blocking(|| ToolStatus {
        ollama: resolve_bin("ollama").is_some(),
        pandoc: resolve_bin("pandoc").is_some(),
        typst: resolve_bin("typst").is_some(),
        tesseract: resolve_bin("tesseract").is_some(),
        git: resolve_bin("git").is_some(),
        wordcraft: resolve_bin("wordcraft-cli").is_some(),
        builtin_ai: resolve_bin("llama-cli").is_some() && resolve_builtin_model().is_some(),
    })
    .await
    .unwrap_or(ToolStatus {
        ollama: false,
        pandoc: false,
        typst: false,
        tesseract: false,
        git: false,
        wordcraft: false,
        builtin_ai: false,
    })
}

#[tauri::command]
fn get_workspace_path() -> Result<String, String> {
    let dir = default_workspace_dir()?;
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
async fn read_manuscript_file(relative_path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let target = safe_join(&base, &relative_path)?;
        fs::read_to_string(target).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn write_manuscript_file(relative_path: String, content: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let target = safe_join(&base, &relative_path)?;
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::write(target, content).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn extract_html_body(raw: &str) -> String {
    let lower = raw.to_ascii_lowercase();
    if let Some(b_start) = lower.find("<body") {
        if let Some(gt) = raw[b_start..].find('>') {
            let content_start = b_start + gt + 1;
            if let Some(b_end) = lower[content_start..].rfind("</body>") {
                return raw[content_start..content_start + b_end].trim().to_string();
            }
            return raw[content_start..].trim().to_string();
        }
    }
    raw.trim().to_string()
}

fn try_wordcraft_convert(input: &Path, out: &Path) -> Result<(), String> {
    let wc_bin = resolve_bin("wordcraft-cli").ok_or("wordcraft-cli binary not bundled")?;
    let output = Command::new(wc_bin)
        .arg("convert")
        .arg(input)
        .arg(out)
        .output()
        .map_err(|e| format!("Failed to run wordcraft-cli: {}", e))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("WordCraft convert error: {}", stderr));
    }
    Ok(())
}

fn resolve_resource_subdir(sub: &str) -> Option<PathBuf> {
    if let Some(res_dir) = RESOURCE_DIR.get() {
        let bundled = [res_dir.join("resources").join(sub), res_dir.join(sub)];
        for p in bundled {
            if p.exists() {
                return Some(p);
            }
        }
    }
    let dev_bundled = [
        PathBuf::from("resources").join(sub),
        PathBuf::from("src-tauri").join("resources").join(sub),
    ];
    for p in dev_bundled {
        if p.exists() {
            return Some(p);
        }
    }
    None
}

fn extract_data_uri_images(input: &str, assets_dir: &Path) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    let mut idx: usize = 0;
    let mut created_dir = false;
    while let Some(pos) = rest.find("data:image/") {
        out.push_str(&rest[..pos]);
        let after = &rest[pos..];
        let Some(b64_marker) = after.find(";base64,") else {
            out.push_str("data:image/");
            rest = &after["data:image/".len()..];
            continue;
        };
        let mime_sub = &after["data:image/".len()..b64_marker];
        let ext = match mime_sub {
            "png" => "png",
            "jpeg" | "jpg" => "jpg",
            "gif" => "gif",
            "webp" => "webp",
            "svg+xml" => "svg",
            _ => "png",
        };
        let b64_start = b64_marker + ";base64,".len();
        let b64_tail = &after[b64_start..];
        let b64_end = b64_tail
            .find(|c: char| c == '"' || c == '\'' || c == ')' || c.is_whitespace())
            .unwrap_or(b64_tail.len());
        let b64_str = &b64_tail[..b64_end];
        if let Ok(bytes) = decode_base64(b64_str) {
            if !created_dir {
                let _ = fs::create_dir_all(assets_dir);
                created_dir = true;
            }
            let fname = format!("asset_{}.{}", idx, ext);
            idx += 1;
            if fs::write(assets_dir.join(&fname), &bytes).is_ok() {
                out.push_str(&format!("_assets/{}", fname));
                rest = &b64_tail[b64_end..];
                continue;
            }
        }
        out.push_str(&after[..b64_start + b64_end]);
        rest = &b64_tail[b64_end..];
    }
    out.push_str(rest);
    out
}

#[derive(Deserialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
struct CustomMarginsInput {
    top: f64,
    bottom: f64,
    left: f64,
    right: f64,
}

#[derive(Deserialize, Default, Clone)]
#[allow(dead_code)]
#[serde(rename_all = "camelCase")]
struct ExportOptionsInput {
    title: Option<String>,
    subtitle: Option<String>,
    author: Option<String>,
    publisher: Option<String>,
    isbn: Option<String>,
    language: Option<String>,
    paper_size: Option<String>,
    custom_paper_width: Option<f64>,
    custom_paper_height: Option<f64>,
    custom_paper_unit: Option<String>,
    font_family: Option<String>,
    myanmar_font_family: Option<String>,
    font_size_pt: Option<f64>,
    line_height: Option<f64>,
    margins: Option<String>,
    custom_margins_mm: Option<CustomMarginsInput>,
    gutter_width_mm: Option<f64>,
    mirror_margins: Option<bool>,
    orientation: Option<String>,
    columns: Option<u8>,
    header_text: Option<String>,
    footer_text: Option<String>,
    show_header: Option<bool>,
    show_footer: Option<bool>,
    show_page_numbers: Option<bool>,
    page_number_style: Option<String>,
    different_first_page: Option<bool>,
    include_cover_page: Option<bool>,
    cover_style: Option<String>,
    include_toc: Option<bool>,
    toc_depth: Option<u8>,
    watermark_text: Option<String>,
    watermark_color: Option<String>,
    watermark_opacity: Option<f64>,
    watermark_angle: Option<f64>,
    watermark_tiled: Option<bool>,
    watermark_in_front: Option<bool>,
    page_border: Option<String>,
    preset: Option<String>,
    pdf_standard: Option<String>,
    csl_style: Option<String>,
    rich_html: Option<String>,
}

fn esc_typst_str(s: &str) -> String {
    s.replace('\\', "\\\\").replace('"', "\\\"")
}

fn esc_typst_content(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for ch in s.chars() {
        match ch {
            '\\' | '#' | '$' | '*' | '_' | '[' | ']' | '<' | '>' | '@' | '~' | '`' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
    }
    out
}

fn compile_typst_pdf_to_path(
    markdown_content: &str,
    out_pdf: &Path,
    opts: &ExportOptionsInput,
) -> Result<(), String> {
    let base = default_workspace_dir()?;
    let exports_dir = base.join("exports");
    fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;

    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let job_dir = exports_dir.join(format!("_typst_job_{}", nonce));
    let assets_dir = job_dir.join("_assets");
    fs::create_dir_all(&job_dir).map_err(|e| e.to_string())?;

    let (Some(pandoc_bin), Some(typst_bin)) = (resolve_bin("pandoc"), resolve_bin("typst")) else {
        let tmp_md = job_dir.join("src.md");
        fs::write(&tmp_md, markdown_content).map_err(|e| e.to_string())?;
        let res = try_wordcraft_convert(&tmp_md, out_pdf);
        let _ = fs::remove_dir_all(&job_dir);
        return res.map_err(|_| "PDF export requires bundled Pandoc + Typst.".to_string());
    };

    let body_typ_path = job_dir.join("_body.typ");
    let use_html = opts
        .rich_html
        .as_deref()
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);

    let pandoc_out = if use_html {
        let raw_html = opts.rich_html.as_deref().unwrap_or_default();
        // Preserve explicit page breaks cleanly through HTML->Typst conversion
        let with_markers = raw_html
            .replace(
                "<hr class=\"page-break\" style=\"page-break-before: always;\" />",
                "<p>INKWELL_PAGEBREAK_TOKEN</p>",
            )
            .replace("<hr class=\"page-break\">", "<p>INKWELL_PAGEBREAK_TOKEN</p>")
            .replace("<hr>", "<p>INKWELL_PAGEBREAK_TOKEN</p>")
            .replace("<hr/>", "<p>INKWELL_PAGEBREAK_TOKEN</p>")
            .replace("<hr />", "<p>INKWELL_PAGEBREAK_TOKEN</p>");
        let clean_html = extract_data_uri_images(&with_markers, &assets_dir);
        let src_html = job_dir.join("_src.html");
        fs::write(&src_html, &clean_html).map_err(|e| e.to_string())?;
        Command::new(&pandoc_bin)
            .current_dir(&job_dir)
            .arg(&src_html)
            .args(["-f", "html", "-t", "typst", "--wrap=none", "-o"])
            .arg(&body_typ_path)
            .output()
            .map_err(|e| format!("Failed to run pandoc: {}", e))?
    } else {
        let clean_md = extract_data_uri_images(markdown_content, &assets_dir);
        let src_md = job_dir.join("_src.md");
        fs::write(&src_md, &clean_md).map_err(|e| e.to_string())?;
        Command::new(&pandoc_bin)
            .current_dir(&job_dir)
            .arg(&src_md)
            .args(["-f", "markdown", "-t", "typst", "--wrap=none", "-o"])
            .arg(&body_typ_path)
            .output()
            .map_err(|e| format!("Failed to run pandoc: {}", e))?
    };

    if !pandoc_out.status.success() {
        let stderr = String::from_utf8_lossy(&pandoc_out.stderr).to_string();
        let _ = fs::remove_dir_all(&job_dir);
        return Err(format!("Pandoc->Typst error: {}", stderr));
    }

    let raw_body = fs::read_to_string(&body_typ_path)
        .unwrap_or_default()
        .replace("INKWELL\\_PAGEBREAK\\_TOKEN", "#pagebreak(weak: true)")
        .replace("INKWELL_PAGEBREAK_TOKEN", "#pagebreak(weak: true)");

    // Paper geometry
    let flipped = opts.orientation.as_deref() == Some("landscape");
    let paper_clause = match opts.paper_size.as_deref().unwrap_or("iso-a4") {
        "iso-a5" | "a5" => format!("paper: \"a5\", flipped: {}", flipped),
        "iso-a3" | "a3" => format!("paper: \"a3\", flipped: {}", flipped),
        "us-letter" | "letter" => format!("paper: \"us-letter\", flipped: {}", flipped),
        "us-legal" | "legal" => format!("paper: \"us-legal\", flipped: {}", flipped),
        "us-tabloid" | "tabloid" => format!("paper: \"us-tabloid\", flipped: {}", flipped),
        "book6x9" => {
            if flipped {
                "width: 9in, height: 6in".to_string()
            } else {
                "width: 6in, height: 9in".to_string()
            }
        }
        "digest55x85" => {
            if flipped {
                "width: 8.5in, height: 5.5in".to_string()
            } else {
                "width: 5.5in, height: 8.5in".to_string()
            }
        }
        "custom" => {
            let w = opts.custom_paper_width.unwrap_or(210.0).clamp(50.0, 1200.0);
            let h = opts.custom_paper_height.unwrap_or(297.0).clamp(50.0, 1200.0);
            let u = match opts.custom_paper_unit.as_deref() {
                Some("in") => "in",
                Some("cm") => "cm",
                Some("pt") => "pt",
                _ => "mm",
            };
            if flipped {
                format!("width: {}{}, height: {}{}", h, u, w, u)
            } else {
                format!("width: {}{}, height: {}{}", w, u, h, u)
            }
        }
        _ => format!("paper: \"a4\", flipped: {}", flipped),
    };

    // Margins + Gutter + Mirror
    let gutter_mm = opts.gutter_width_mm.unwrap_or(0.0).clamp(0.0, 35.0);
    let mirror = opts.mirror_margins.unwrap_or(false);
    let (m_top, m_bottom, m_left, m_right) = if opts.margins.as_deref() == Some("custom") {
        if let Some(cm) = &opts.custom_margins_mm {
            (
                cm.top.clamp(6.0, 80.0),
                cm.bottom.clamp(6.0, 80.0),
                cm.left.clamp(6.0, 80.0),
                cm.right.clamp(6.0, 80.0),
            )
        } else {
            (25.4, 25.4, 25.4, 25.4)
        }
    } else {
        match opts.margins.as_deref().unwrap_or("normal") {
            "narrow" => (12.7, 12.7, 12.7, 12.7),
            "moderate" => (25.4, 25.4, 19.1, 19.1),
            "wide" => (25.4, 25.4, 36.0, 36.0),
            "apa" => (25.4, 25.4, 38.1, 25.4),
            "book-mirror" => (22.0, 24.0, 28.0, 18.0),
            _ => (25.4, 25.4, 25.4, 25.4),
        }
    };
    let margin_clause = if mirror {
        format!(
            "(top: {:.1}mm, bottom: {:.1}mm, inside: {:.1}mm, outside: {:.1}mm)",
            m_top,
            m_bottom,
            m_left + gutter_mm,
            m_right
        )
    } else {
        format!(
            "(top: {:.1}mm, bottom: {:.1}mm, left: {:.1}mm, right: {:.1}mm)",
            m_top,
            m_bottom,
            m_left + gutter_mm,
            m_right
        )
    };

    let cols = opts.columns.unwrap_or(1).clamp(1, 3);
    let preset = opts.preset.as_deref().unwrap_or("modern");
    let (accent_hex, soft_bg_hex, default_latin_font) = match preset {
        "academic" => ("#1e3a8a", "#f8fafc", "Lora"),
        "book" => ("#44403c", "#fafaf9", "EB Garamond"),
        "executive" => ("#0f766e", "#f0fdfa", "Inter"),
        "blossom" => ("#be185d", "#fdf2f8", "Lora"),
        _ => ("#3730a3", "#f5f3ff", "Lora"),
    };

    let latin_font = opts
        .font_family
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or(default_latin_font)
        .replace('"', "");
    let my_font = opts
        .myanmar_font_family
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("Pyidaungsu")
        .replace('"', "");
    let font_size_pt = opts.font_size_pt.unwrap_or(11.0).clamp(8.5, 22.0);
    let line_height = opts.line_height.unwrap_or(1.65).clamp(1.0, 3.0);
    let leading_em = ((line_height - 1.0) * 0.92).clamp(0.42, 1.9);

    let title_str = opts.title.as_deref().unwrap_or("Untitled Document").trim();
    let subtitle_str = opts.subtitle.as_deref().unwrap_or("").trim();
    let author_str = opts.author.as_deref().unwrap_or("").trim();
    let publisher_str = opts.publisher.as_deref().unwrap_or("").trim();
    let isbn_str = opts.isbn.as_deref().unwrap_or("").trim();

    let show_header = opts.show_header.unwrap_or(true);
    let show_footer = opts.show_footer.unwrap_or(true);
    let show_pg_num = opts.show_page_numbers.unwrap_or(true);
    let diff_first = opts.different_first_page.unwrap_or(false);
    let pg_style = opts.page_number_style.as_deref().unwrap_or("english");

    let hdr_text = if show_header {
        let h = opts.header_text.as_deref().unwrap_or("").trim();
        if !h.is_empty() {
            h.to_string()
        } else if preset == "book" || preset == "executive" {
            title_str.to_string()
        } else {
            String::new()
        }
    } else {
        String::new()
    };

    let ftr_text = if show_footer {
        opts.footer_text.as_deref().unwrap_or("").trim().to_string()
    } else {
        String::new()
    };

    let header_clause = if hdr_text.is_empty() {
        String::new()
    } else {
        let cond = if diff_first {
            "if counter(page).get().first() > 1"
        } else {
            "if true"
        };
        format!(
            ", header: context {{ {} {{ block(width: 100%, stroke: (bottom: 0.4pt + luma(215)), inset: (bottom: 4pt), align(right, text(size: 8.5pt, fill: luma(110))[{}])) }} }}",
            cond,
            esc_typst_content(&hdr_text)
        )
    };

    let page_num_expr = match pg_style {
        "burmese" => r#"[စာမျက်နှာ #str(counter(page).get().first()).replace("0","၀").replace("1","၁").replace("2","၂").replace("3","၃").replace("4","၄").replace("5","၅").replace("6","၆").replace("7","၇").replace("8","၈").replace("9","၉") / #str(counter(page).final().first()).replace("0","၀").replace("1","၁").replace("2","၂").replace("3","၃").replace("4","၄").replace("5","၅").replace("6","၆").replace("7","၇").replace("8","၈").replace("9","၉")]"#.to_string(),
        "numeric" => r#"[#counter(page).display() / #counter(page).final().first()]"#.to_string(),
        _ => r#"[Page #counter(page).display() of #counter(page).final().first()]"#.to_string(),
    };

    let footer_clause = if !ftr_text.is_empty() || show_pg_num {
        let cond = if diff_first {
            "if counter(page).get().first() > 1"
        } else {
            "if true"
        };
        let left_part = if ftr_text.is_empty() {
            "[]".to_string()
        } else {
            format!("[{}]", esc_typst_content(&ftr_text))
        };
        let right_part = if show_pg_num {
            page_num_expr
        } else {
            "[]".to_string()
        };
        if ftr_text.is_empty() && show_pg_num {
            format!(
                ", footer: context {{ {} {{ align(center, text(size: 8.5pt, fill: luma(110), {})) }} }}",
                cond, right_part
            )
        } else {
            format!(
                ", footer: context {{ {} {{ grid(columns: (1fr, auto), align: (left, right), text(size: 8.5pt, fill: luma(110), {}), text(size: 8.5pt, fill: luma(110), {})) }} }}",
                cond, left_part, right_part
            )
        }
    } else {
        String::new()
    };

    // Watermark + Page Border layers
    let is_pdf_a = opts.pdf_standard.as_deref() == Some("a-2b");
    let wm_text = opts.watermark_text.as_deref().unwrap_or("").trim();
    let wm_layer = if !wm_text.is_empty() {
        let wm_angle = opts.watermark_angle.unwrap_or(-38.0);
        let wm_opacity_pct = (opts.watermark_opacity.unwrap_or(0.14).clamp(0.04, 0.5) * 100.0).round() as u32;
        let wm_color = opts.watermark_color.as_deref().unwrap_or("#64748b");
        let fill_expr = if is_pdf_a {
            // PDF/A-2b forbids alpha transparency; use opaque pale tint instead
            format!("color.mix((rgb(\"{}\"), {}%), (white, {}%))", esc_typst_str(wm_color), wm_opacity_pct.clamp(10, 45), 100 - wm_opacity_pct.clamp(10, 45))
        } else {
            format!("rgb(\"{}\").transparentize({}%)", esc_typst_str(wm_color), 100u32.saturating_sub(wm_opacity_pct))
        };
        let body = if opts.watermark_tiled.unwrap_or(false) {
            format!(
                "grid(columns: (1fr, 1fr, 1fr), rows: (1fr, 1fr, 1fr), align: center + horizon, ..range(9).map(_ => rotate({}deg, text(size: 20pt, weight: \"bold\", fill: {})[{}])))",
                wm_angle,
                fill_expr,
                esc_typst_content(wm_text)
            )
        } else {
            format!(
                "place(center + horizon, rotate({}deg, text(size: 54pt, weight: \"bold\", fill: {})[{}]))",
                wm_angle,
                fill_expr,
                esc_typst_content(wm_text)
            )
        };
        Some((body, opts.watermark_in_front.unwrap_or(false)))
    } else {
        None
    };

    let border_layer = match opts.page_border.as_deref().unwrap_or("none") {
        "thin" => Some("place(center + horizon, rect(width: 100% - 14mm, height: 100% - 14mm, stroke: 0.75pt + luma(160)))"),
        "double" => Some("place(center + horizon, rect(width: 100% - 14mm, height: 100% - 14mm, stroke: 1.2pt + rgb(\"#334155\"), inset: 2.5pt, rect(width: 100%, height: 100%, stroke: 0.5pt + rgb(\"#64748b\"))))"),
        "rose" => Some("place(center + horizon, rect(width: 100% - 14mm, height: 100% - 14mm, radius: 6pt, stroke: 1.5pt + rgb(\"#ec4899\")))"),
        _ => None,
    };

    let mut bg_items: Vec<String> = Vec::new();
    let mut fg_items: Vec<String> = Vec::new();
    if let Some(b) = border_layer {
        bg_items.push(b.to_string());
    }
    if let Some((wm_body, in_front)) = wm_layer {
        if in_front {
            fg_items.push(wm_body);
        } else {
            bg_items.push(wm_body);
        }
    }
    let bg_clause = if bg_items.is_empty() {
        String::new()
    } else {
        format!(", background: {{ {} }}", bg_items.join("\n"))
    };
    let fg_clause = if fg_items.is_empty() {
        String::new()
    } else {
        format!(", foreground: {{ {} }}", fg_items.join("\n"))
    };

    // Cover Page block
    let cover_block = if opts.include_cover_page.unwrap_or(false) {
        let ornament = if preset == "blossom" {
            "align(center, text(size: 16pt, fill: rgb(\"#db2777\"))[✦ ✿ ✦])\n  v(14pt)"
        } else {
            ""
        };
        let sub_line = if subtitle_str.is_empty() {
            String::new()
        } else {
            format!("v(10pt)\n  text(size: 14pt, fill: luma(90))[{}]", esc_typst_content(subtitle_str))
        };
        let auth_line = if author_str.is_empty() {
            String::new()
        } else {
            format!("v(24pt)\n  text(size: 13pt, weight: \"medium\")[{}]", esc_typst_content(author_str))
        };
        let meta_foot = [
            if publisher_str.is_empty() { None } else { Some(esc_typst_content(publisher_str)) },
            if isbn_str.is_empty() { None } else { Some(format!("ISBN: {}", esc_typst_content(isbn_str))) },
        ]
        .into_iter()
        .flatten()
        .collect::<Vec<_>>()
        .join("  ·  ");
        let meta_line = if meta_foot.is_empty() {
            String::new()
        } else {
            format!("v(1fr)\n  text(size: 9.5pt, fill: luma(110))[{}]", meta_foot)
        };
        format!(
            "#page(header: none, footer: none, margin: 28mm)[\n  #set align(center)\n  #v(1.2fr)\n  {}\n  #line(length: 42%, stroke: 2pt + rgb(\"{}\"))\n  #v(18pt)\n  #text(size: 26pt, weight: \"bold\", fill: rgb(\"{}\"))[{}]\n  {}\n  #v(18pt)\n  #line(length: 24%, stroke: 0.8pt + luma(180))\n  {}\n  {}\n  #v(0.8fr)\n]\n#counter(page).update(1)\n",
            ornament,
            accent_hex,
            accent_hex,
            esc_typst_content(title_str),
            sub_line,
            auth_line,
            meta_line
        )
    } else {
        String::new()
    };

    let toc_block = if opts.include_toc.unwrap_or(false) {
        let depth = opts.toc_depth.unwrap_or(3).clamp(1, 5);
        format!(
            "#outline(title: [Table of Contents], depth: {}, indent: auto)\n#pagebreak(weak: true)\n",
            depth
        )
    } else {
        String::new()
    };

    let heading_numbering = if preset == "academic" {
        "#set heading(numbering: \"1.1\")\n"
    } else {
        ""
    };
    let h1_align = if preset == "book" { "center" } else { "left" };

    let master_typ = format!(
        r##"#set document(title: "{doc_title}", author: "{doc_author}")
#set page({paper_clause}, margin: {margin_clause}, columns: {cols}{header_clause}{footer_clause}{bg_clause}{fg_clause})
#set text(font: ("{latin_font}", "{my_font}", "Pyidaungsu", "Pyidaungsu Book", "Padauk", "Noto Sans Myanmar", "Lora", "EB Garamond"), size: {font_size_pt}pt, fill: rgb("#181c24"))
#set par(leading: {leading_em:.2}em, spacing: 0.9em, justify: true)
{heading_numbering}#show heading.where(level: 1): it => block(above: 1.5em, below: 0.7em, sticky: true)[
  #set align({h1_align})
  #set text(size: 1.55em, weight: "bold", fill: rgb("{accent_hex}"))
  #it
  #v(-4pt)
  #line(length: 100%, stroke: 0.6pt + rgb("{accent_hex}").lighten(65%))
]
#show heading.where(level: 2): it => block(above: 1.3em, below: 0.55em, sticky: true)[
  #set text(size: 1.25em, weight: "bold", fill: rgb("{accent_hex}").darken(15%))
  #it
]
#show heading.where(level: 3): it => block(above: 1.05em, below: 0.45em, sticky: true)[
  #set text(size: 1.08em, weight: "semibold", fill: rgb("#334155"))
  #it
]
#show quote: it => block(
  width: 100%,
  inset: (left: 12pt, right: 10pt, top: 8pt, bottom: 8pt),
  fill: rgb("{soft_bg_hex}"),
  stroke: (left: 3pt + rgb("{accent_hex}")),
  radius: (right: 4pt),
  it
)
#show raw.where(block: true): it => block(
  width: 100%,
  inset: 10pt,
  fill: luma(246),
  stroke: 0.5pt + luma(220),
  radius: 5pt,
  text(font: ("JetBrains Mono", "DejaVu Sans Mono"), size: 9pt, it)
)
#show raw.where(block: false): set text(font: ("JetBrains Mono", "DejaVu Sans Mono"), size: 0.9em)
#set table(
  inset: 7pt,
  stroke: 0.5pt + luma(205),
  fill: (_, y) => if y == 0 {{ rgb("{soft_bg_hex}") }} else {{ none }}
)
#show table.cell.where(y: 0): strong

{cover_block}{toc_block}
{raw_body}
"##,
        doc_title = esc_typst_str(title_str),
        doc_author = esc_typst_str(author_str),
        paper_clause = paper_clause,
        margin_clause = margin_clause,
        cols = cols,
        header_clause = header_clause,
        footer_clause = footer_clause,
        bg_clause = bg_clause,
        fg_clause = fg_clause,
        latin_font = esc_typst_str(&latin_font),
        my_font = esc_typst_str(&my_font),
        font_size_pt = font_size_pt,
        leading_em = leading_em,
        heading_numbering = heading_numbering,
        h1_align = h1_align,
        accent_hex = accent_hex,
        soft_bg_hex = soft_bg_hex,
        cover_block = cover_block,
        toc_block = toc_block,
        raw_body = raw_body,
    );

    let master_typ_path = job_dir.join("_master.typ");
    fs::write(&master_typ_path, &master_typ).map_err(|e| e.to_string())?;

    let mut cmd = Command::new(&typst_bin);
    cmd.arg("compile").arg("--root").arg(&job_dir);
    if let Some(fonts_dir) = resolve_resource_subdir("fonts") {
        cmd.arg("--font-path").arg(fonts_dir);
    }
    if is_pdf_a {
        cmd.args(["--pdf-standard", "a-2b"]);
    }
    cmd.arg(&master_typ_path).arg(out_pdf);

    let typst_out = cmd
        .output()
        .map_err(|e| format!("Failed to run typst: {}", e))?;

    let _ = fs::remove_dir_all(&job_dir);

    if !typst_out.status.success() {
        let stderr = String::from_utf8_lossy(&typst_out.stderr);
        return Err(format!("Typst compile error: {}", stderr));
    }

    Ok(())
}

fn export_non_pdf_to_path(
    markdown_content: &str,
    out_path: &Path,
    format: &str,
    opts: &ExportOptionsInput,
) -> Result<(), String> {
    let ext = match format {
        "plain" | "txt" => "txt",
        "docbook" | "xml" => "xml",
        "markdown" | "md" => "md",
        "latex" | "tex" => "tex",
        other => other,
    };

    if ext == "md" {
        fs::write(out_path, markdown_content).map_err(|e| e.to_string())?;
        return Ok(());
    }

    let base = default_workspace_dir()?;
    let exports_dir = base.join("exports");
    fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let job_dir = exports_dir.join(format!("_pandoc_job_{}", nonce));
    let assets_dir = job_dir.join("_assets");
    fs::create_dir_all(&job_dir).map_err(|e| e.to_string())?;

    let use_html = matches!(ext, "docx" | "odt" | "rtf" | "html" | "epub")
        && opts
            .rich_html
            .as_deref()
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);

    let (src_path, from_fmt) = if use_html {
        let clean = extract_data_uri_images(opts.rich_html.as_deref().unwrap_or_default(), &assets_dir);
        let p = job_dir.join("_src.html");
        fs::write(&p, &clean).map_err(|e| e.to_string())?;
        (p, "html")
    } else {
        let clean = extract_data_uri_images(markdown_content, &assets_dir);
        let p = job_dir.join("_src.md");
        fs::write(&p, &clean).map_err(|e| e.to_string())?;
        (p, "markdown")
    };

    let pandoc_bin = resolve_bin("pandoc")
        .ok_or_else(|| "Bundled Pandoc binary could not be found.".to_string())?;
    let pandoc_to = match ext {
        "txt" => "plain",
        "xml" => "docbook",
        "tex" => "latex",
        "html" => "html5",
        "epub" => "epub3",
        other => other,
    };

    let mut cmd = Command::new(&pandoc_bin);
    cmd.current_dir(&job_dir)
        .arg(&src_path)
        .args(["-f", from_fmt, "-t", pandoc_to, "--standalone", "--resource-path"])
        .arg(&job_dir);

    if let Some(t) = opts.title.as_deref().filter(|s| !s.trim().is_empty()) {
        cmd.args(["--metadata", &format!("title={}", t.trim())]);
    }
    if let Some(sub) = opts.subtitle.as_deref().filter(|s| !s.trim().is_empty()) {
        cmd.args(["--metadata", &format!("subtitle={}", sub.trim())]);
    }
    if let Some(a) = opts.author.as_deref().filter(|s| !s.trim().is_empty()) {
        cmd.args(["--metadata", &format!("author={}", a.trim())]);
    }
    if let Some(pub_name) = opts.publisher.as_deref().filter(|s| !s.trim().is_empty()) {
        cmd.args(["--metadata", &format!("publisher={}", pub_name.trim())]);
    }
    if let Some(isbn) = opts.isbn.as_deref().filter(|s| !s.trim().is_empty()) {
        cmd.args(["--metadata", &format!("identifier=ISBN {}", isbn.trim())]);
    }
    if let Some(lang) = opts.language.as_deref().filter(|s| !s.trim().is_empty()) {
        cmd.args(["--metadata", &format!("lang={}", lang.trim())]);
    }
    if let Some(csl_name) = opts.csl_style.as_deref().filter(|s| !s.trim().is_empty() && *s != "none") {
        if let Some(csl_dir) = resolve_resource_subdir("export/csl") {
            let file = match csl_name {
                "chicago" => "chicago-author-date.csl",
                "ieee" => "ieee.csl",
                "mla" => "mla.csl",
                _ => "apa.csl",
            };
            let csl_path = csl_dir.join(file);
            if csl_path.exists() {
                cmd.arg("--csl").arg(csl_path);
            }
        }
    }
    if opts.include_toc.unwrap_or(false) && matches!(ext, "epub" | "html" | "docx" | "odt" | "tex") {
        cmd.arg("--toc");
        let depth = opts.toc_depth.unwrap_or(3).clamp(1, 5);
        cmd.args(["--toc-depth", &depth.to_string()]);
    }

    if ext == "epub" {
        if let Some(exp_dir) = resolve_resource_subdir("export") {
            let css = exp_dir.join("epub-book.css");
            if css.exists() {
                cmd.arg("--css").arg(css);
            }
        }
        if let Some(fonts_dir) = resolve_resource_subdir("fonts") {
            for font_file in ["Pyidaungsu-Regular.ttf", "Pyidaungsu-Bold.ttf"] {
                let fp = fonts_dir.join(font_file);
                if fp.exists() {
                    cmd.arg("--epub-embed-font").arg(fp);
                }
            }
        }
    } else if ext == "html" {
        cmd.arg("--embed-resources");
        if let Some(exp_dir) = resolve_resource_subdir("export") {
            let css = exp_dir.join("html-book.css");
            if css.exists() {
                cmd.arg("--css").arg(css);
            }
        }
    }

    cmd.arg("-o").arg(out_path);

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to run pandoc: {}", e))?;
    let _ = fs::remove_dir_all(&job_dir);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Pandoc error: {}", stderr));
    }
    Ok(())
}

#[tauri::command]
fn export_with_pandoc(
    markdown_content: String,
    output_filename: String,
    format: String,
    options: Option<ExportOptionsInput>,
) -> Result<String, String> {
    let base = default_workspace_dir()?;
    let exports_dir = base.join("exports");
    fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;

    let safe_name = Path::new(&output_filename)
        .file_name()
        .ok_or("Invalid output filename")?
        .to_string_lossy()
        .to_string();

    let ext = match format.as_str() {
        "plain" | "txt" => "txt",
        "docbook" | "xml" => "xml",
        "markdown" | "md" => "md",
        "latex" | "tex" => "tex",
        other => other,
    };

    let out_path = exports_dir.join(format!("{}.{}", safe_name, ext));
    let opts = options.unwrap_or_default();
    if ext == "pdf" {
        compile_typst_pdf_to_path(&markdown_content, &out_path, &opts)?;
    } else {
        export_non_pdf_to_path(&markdown_content, &out_path, ext, &opts)?;
    }
    Ok(out_path.to_string_lossy().to_string())
}

#[tauri::command]
fn save_document_as(
    markdown_content: String,
    default_filename: String,
    format: String,
    options: Option<ExportOptionsInput>,
) -> Result<Option<String>, String> {
    let ext = match format.as_str() {
        "txt" | "plain" => "txt",
        "xml" | "docbook" => "xml",
        "md" | "markdown" => "md",
        "tex" | "latex" => "tex",
        other => other,
    };
    let clean_default = default_filename.replace('"', "").replace('\\', "");
    let script = format!(
        "POSIX path of (choose file name with prompt \"Save Exported Document As\" default name \"{}.{}\")",
        clean_default,
        ext
    );
    let out = Command::new("/usr/bin/osascript")
        .args(["-e", &script])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(None);
    }
    let dest = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if dest.is_empty() {
        return Ok(None);
    }
    let dest_path = PathBuf::from(&dest);
    let opts = options.unwrap_or_default();
    if ext == "pdf" {
        compile_typst_pdf_to_path(&markdown_content, &dest_path, &opts)?;
    } else {
        export_non_pdf_to_path(&markdown_content, &dest_path, ext, &opts)?;
    }
    Ok(Some(dest))
}

#[tauri::command]
fn export_pdf_with_typst(
    markdown_content: String,
    output_filename: String,
    paper_size: Option<String>,
    font_family: Option<String>,
    margins: Option<String>,
    orientation: Option<String>,
    header_text: Option<String>,
    footer_text: Option<String>,
    show_page_numbers: Option<bool>,
    options: Option<ExportOptionsInput>,
) -> Result<String, String> {
    let base = default_workspace_dir()?;
    let exports_dir = base.join("exports");
    fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;

    let safe_name = Path::new(&output_filename)
        .file_name()
        .ok_or("Invalid output filename")?
        .to_string_lossy()
        .to_string();

    let out_pdf = exports_dir.join(format!("{}.pdf", safe_name));
    let mut opts = options.unwrap_or_default();
    if opts.paper_size.is_none() {
        opts.paper_size = paper_size;
    }
    if opts.font_family.is_none() {
        opts.font_family = font_family;
    }
    if opts.margins.is_none() {
        opts.margins = margins;
    }
    if opts.orientation.is_none() {
        opts.orientation = orientation;
    }
    if opts.header_text.is_none() {
        opts.header_text = header_text;
    }
    if opts.footer_text.is_none() {
        opts.footer_text = footer_text;
    }
    if opts.show_page_numbers.is_none() {
        opts.show_page_numbers = show_page_numbers;
    }
    compile_typst_pdf_to_path(&markdown_content, &out_pdf, &opts)?;
    Ok(out_pdf.to_string_lossy().to_string())
}

#[tauri::command]
fn export_base64_to_exports(
    base64_data: String,
    output_filename: String,
    ext: String,
) -> Result<String, String> {
    let base = default_workspace_dir()?;
    let exports_dir = base.join("exports");
    fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;
    let safe_name = Path::new(&output_filename)
        .file_name()
        .ok_or("Invalid output filename")?
        .to_string_lossy()
        .to_string();
    let safe_ext = ext.trim_start_matches('.').to_string();
    let out_path = exports_dir.join(format!("{}.{}", safe_name, safe_ext));
    let bytes = decode_base64(&base64_data)?;
    fs::write(&out_path, bytes).map_err(|e| e.to_string())?;
    Ok(out_path.to_string_lossy().to_string())
}

#[tauri::command]
fn save_base64_as(
    base64_data: String,
    default_filename: String,
    ext: String,
) -> Result<Option<String>, String> {
    let clean_default = default_filename.replace('"', "").replace('\\', "");
    let safe_ext = ext.trim_start_matches('.').to_string();
    let script = format!(
        "POSIX path of (choose file name with prompt \"Save Document As\" default name \"{}.{}\")",
        clean_default, safe_ext
    );
    let out = Command::new("/usr/bin/osascript")
        .args(["-e", &script])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(None);
    }
    let dest = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if dest.is_empty() {
        return Ok(None);
    }
    let bytes = decode_base64(&base64_data)?;
    fs::write(&dest, bytes).map_err(|e| e.to_string())?;
    Ok(Some(dest))
}

#[tauri::command]
fn open_file_native(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("File not found".to_string());
    }
    Command::new("/usr/bin/open")
        .arg(target)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn git_snapshot(message: String) -> Result<String, String> {
    let git_bin = resolve_bin("git").ok_or("Git is not installed.")?;
    let base = default_workspace_dir()?;

    if !base.join(".git").exists() {
        let _ = Command::new(&git_bin)
            .current_dir(&base)
            .arg("init")
            .output();
    }

    let add_out = Command::new(&git_bin)
        .current_dir(&base)
        .args(["add", "."])
        .output()
        .map_err(|e| e.to_string())?;

    if !add_out.status.success() {
        return Err(String::from_utf8_lossy(&add_out.stderr).to_string());
    }

    let commit_out = Command::new(&git_bin)
        .current_dir(&base)
        .args(["commit", "-m", &message, "--allow-empty"])
        .output()
        .map_err(|e| e.to_string())?;

    if !commit_out.status.success() {
        return Err(String::from_utf8_lossy(&commit_out.stderr).to_string());
    }

    Ok(String::from_utf8_lossy(&commit_out.stdout).to_string())
}

#[tauri::command]
fn run_tesseract_ocr(image_path: String, lang: String) -> Result<String, String> {
    let tess_bin = resolve_bin("tesseract")
        .ok_or("Tesseract is not installed. Run: brew install tesseract")?;

    let img = Path::new(&image_path);
    if !img.exists() {
        return Err(format!("Image file not found: {}", image_path));
    }

    let safe_lang = if lang.chars().all(|c| c.is_ascii_alphanumeric() || c == '+' || c == '_') {
        lang
    } else {
        "eng".to_string()
    };

    let mut cmd = Command::new(tess_bin);
    if let Some(res_dir) = RESOURCE_DIR.get() {
        let td1 = res_dir.join("resources").join("tessdata");
        let td2 = res_dir.join("tessdata");
        if td1.exists() {
            cmd.env("TESSDATA_PREFIX", td1);
        } else if td2.exists() {
            cmd.env("TESSDATA_PREFIX", td2);
        }
    }

    let output = cmd
        .arg(img)
        .arg("stdout")
        .args(["-l", &safe_lang])
        .output()
        .map_err(|e| format!("Failed to run tesseract: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Tesseract error: {}", stderr));
    }

    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[tauri::command]
fn ensure_ollama_running() -> Result<String, String> {
    if TcpStream::connect_timeout(
        &"127.0.0.1:11434".parse().unwrap(),
        Duration::from_millis(300),
    )
    .is_ok()
    {
        return Ok("running".to_string());
    }

    let ollama_bin = resolve_bin("ollama")
        .or_else(|| {
            let app_bin = PathBuf::from("/Applications/Ollama.app/Contents/MacOS/ollama");
            if app_bin.exists() {
                Some(app_bin)
            } else {
                None
            }
        })
        .ok_or("Ollama is not installed. Please install Ollama from ollama.com")?;

    Command::new(ollama_bin)
        .arg("serve")
        .env("OLLAMA_ORIGINS", "*")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to start Ollama: {}", e))?;

    for _ in 0..15 {
        std::thread::sleep(Duration::from_millis(200));
        if TcpStream::connect_timeout(
            &"127.0.0.1:11434".parse().unwrap(),
            Duration::from_millis(200),
        )
        .is_ok()
        {
            return Ok("started".to_string());
        }
    }

    Err("Ollama started but is still warming up. Click Refresh in a moment.".to_string())
}

fn normalize_ollama_tag_rs(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.eq_ignore_ascii_case("hf.co/URajinda/ShweYon-Qwen-1.5B-GGUF")
        || trimmed.eq_ignore_ascii_case("huggingface.co/URajinda/ShweYon-Qwen-1.5B-GGUF")
    {
        return "huggingface.co/URajinda/Qwen-1.5B-Burmese-SFT-GGUF".to_string();
    }
    if trimmed.len() >= 6 && trimmed[..6].eq_ignore_ascii_case("hf.co/") {
        return format!("huggingface.co/{}", &trimmed[6..]);
    }
    trimmed.to_string()
}

#[tauri::command]
async fn ollama_api_request(
    endpoint: String,
    method: String,
    body_json: Option<String>,
) -> Result<String, String> {
    if !endpoint.starts_with("/api/") {
        return Err("Invalid Ollama endpoint".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let url = format!("http://127.0.0.1:11434{}", endpoint);
        let mut cmd = Command::new("/usr/bin/curl");
        cmd.args(["-sS", "--max-time", "180", "-X", &method, "-w", "\n__HTTP_CODE__:%{http_code}"]);
        if let Some(body) = body_json {
            cmd.args(["-H", "Content-Type: application/json", "--data-raw", &body]);
        }
        cmd.arg(&url);
        let out = cmd
            .output()
            .map_err(|e| format!("Could not reach local Ollama server: {}", e))?;
        if !out.status.success() {
            let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(if stderr.is_empty() {
                "Local Ollama server is not responding on 127.0.0.1:11434".to_string()
            } else {
                stderr
            });
        }
        let raw = String::from_utf8_lossy(&out.stdout).to_string();
        if let Some(pos) = raw.rfind("\n__HTTP_CODE__:") {
            let body = raw[..pos].to_string();
            let code_str = raw[pos + "\n__HTTP_CODE__:".len()..].trim();
            let code: u16 = code_str.parse().unwrap_or(500);
            if code >= 400 {
                return Err(format!("Ollama error ({}): {}", code, body.trim()));
            }
            Ok(body)
        } else {
            Ok(raw)
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

fn run_ollama_pull_once(
    app: &tauri::AppHandle,
    model_tag: &str,
    insecure: bool,
) -> Result<(), String> {
    let payload = serde_json::json!({
        "name": model_tag,
        "stream": true,
        "insecure": insecure,
    })
    .to_string();

    let mut child = Command::new("/usr/bin/curl")
        .args([
            "-sS",
            "-N",
            "--no-buffer",
            "-X",
            "POST",
            "-H",
            "Content-Type: application/json",
            "--data-raw",
            &payload,
            "http://127.0.0.1:11434/api/pull",
        ])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to launch pull stream: {}", e))?;

    if let Ok(mut pid_guard) = OLLAMA_PULL_PID.lock() {
        *pid_guard = Some(child.id());
    }

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Unable to capture Ollama pull stream".to_string())?;
    let reader = BufReader::new(stdout);
    let mut stream_err: Option<String> = None;

    for line_res in reader.lines() {
        let Ok(line) = line_res else { break };
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) {
            if let Some(err_str) = val.get("error").and_then(|v| v.as_str()) {
                stream_err = Some(err_str.to_string());
                break;
            }
            let status = val
                .get("status")
                .and_then(|v| v.as_str())
                .unwrap_or("Downloading…")
                .to_string();
            let total = val.get("total").and_then(|v| v.as_u64());
            let completed = val.get("completed").and_then(|v| v.as_u64());
            let percent = match (total, completed) {
                (Some(t), Some(c)) if t > 0 => Some(((c as f64 / t as f64) * 100.0).round().min(100.0) as u64),
                _ => None,
            };
            let _ = app.emit(
                "ollama-pull-progress",
                serde_json::json!({ "status": status, "percent": percent }),
            );
        }
    }

    let output = child.wait_with_output();
    if let Ok(mut pid_guard) = OLLAMA_PULL_PID.lock() {
        *pid_guard = None;
    }

    if let Some(err) = stream_err {
        return Err(err);
    }

    match output {
        Ok(out) if out.status.success() => Ok(()),
        Ok(out) => {
            let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
            if stderr.is_empty() {
                Err("Download canceled or interrupted.".to_string())
            } else {
                Err(stderr)
            }
        }
        Err(e) => Err(format!("Ollama pull failed: {}", e)),
    }
}

#[tauri::command]
async fn ollama_pull_model(
    app: tauri::AppHandle,
    model: String,
    insecure: Option<bool>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _ = ensure_ollama_running();
        let normalized = normalize_ollama_tag_rs(&model);
        let initial_insecure = insecure.unwrap_or(false)
            || normalized.starts_with("huggingface.co/")
            || normalized.starts_with("hf.co/");
        match run_ollama_pull_once(&app, &normalized, initial_insecure) {
            Ok(()) => Ok(normalized),
            Err(err)
                if !initial_insecure
                    && (err.contains("realm host")
                        || err.contains("does not match original host")) =>
            {
                let _ = app.emit(
                    "ollama-pull-progress",
                    serde_json::json!({
                        "status": "Retrying via canonical huggingface.co host…",
                        "percent": 0
                    }),
                );
                run_ollama_pull_once(&app, &normalized, true)?;
                Ok(normalized)
            }
            Err(err) => Err(err),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn ollama_cancel_pull() -> Result<(), String> {
    if let Ok(mut guard) = OLLAMA_PULL_PID.lock() {
        if let Some(pid) = guard.take() {
            let _ = Command::new("/bin/kill")
                .args(["-TERM", &pid.to_string()])
                .status();
        }
    }
    Ok(())
}

fn resolve_dictate_bin() -> Option<PathBuf> {
    if let Some(res_dir) = RESOURCE_DIR.get() {
        let candidates = [
            res_dir.join("resources").join("bin").join("nekofolio-dictate"),
            res_dir.join("bin").join("nekofolio-dictate"),
        ];
        for c in candidates {
            if c.exists() {
                return Some(c);
            }
        }
    }
    let dev_candidates = [
        PathBuf::from("src-tauri/resources/bin/nekofolio-dictate"),
        PathBuf::from("resources/bin/nekofolio-dictate"),
    ];
    for c in dev_candidates {
        if c.exists() {
            return Some(c);
        }
    }
    resolve_bin("nekofolio-dictate")
}

#[tauri::command]
async fn dictate_capabilities() -> Result<serde_json::Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(bin) = resolve_dictate_bin() else {
            return Ok(serde_json::json!({
                "available": false,
                "locales": [],
                "reason": "Native macOS speech helper binary not found."
            }));
        };
        let out = Command::new(&bin)
            .arg("--list-locales")
            .output()
            .map_err(|e| format!("Failed to inspect speech locales: {}", e))?;
        let stdout = String::from_utf8_lossy(&out.stdout);
        for line in stdout.lines() {
            if let Ok(v) = serde_json::from_str::<serde_json::Value>(line.trim()) {
                if v.get("type").and_then(|t| t.as_str()) == Some("locales") {
                    return Ok(serde_json::json!({
                        "available": true,
                        "locales": v.get("locales").cloned().unwrap_or(serde_json::json!([])),
                    }));
                }
            }
        }
        Ok(serde_json::json!({
            "available": true,
            "locales": [],
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn stop_native_dictation() -> Result<(), String> {
    if let Ok(mut guard) = DICTATE_CHILD_PID.lock() {
        if let Some(pid) = guard.take() {
            // SIGINT asks nekofolio-dictate to flush any pending words before exiting
            let _ = Command::new("/bin/kill")
                .args(["-INT", &pid.to_string()])
                .status();
        }
    }
    Ok(())
}

#[tauri::command]
async fn start_native_dictation(
    app: tauri::AppHandle,
    locale: String,
    prefer_offline: Option<bool>,
) -> Result<(), String> {
    let _ = stop_native_dictation();
    let Some(bin) = resolve_dictate_bin() else {
        return Err("Native macOS dictation helper (nekofolio-dictate) is not bundled.".to_string());
    };
    let offline_flag = if prefer_offline.unwrap_or(true) {
        "true"
    } else {
        "false"
    };

    let mut child = Command::new(&bin)
        .args(["--locale", &locale, "--offline", offline_flag])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to launch native speech recognizer: {}", e))?;

    let pid = child.id();
    if let Ok(mut guard) = DICTATE_CHILD_PID.lock() {
        *guard = Some(pid);
    }

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Unable to read native speech stream".to_string())?;

    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        for line_res in reader.lines() {
            let Ok(line) = line_res else { break };
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) {
                let _ = app.emit("nekofolio-dictate-event", val);
            }
        }
        let _ = child.wait();
        if let Ok(mut guard) = DICTATE_CHILD_PID.lock() {
            if *guard == Some(pid) {
                *guard = None;
            }
        }
        let _ = app.emit(
            "nekofolio-dictate-event",
            serde_json::json!({ "type": "stopped" }),
        );
    });

    Ok(())
}

#[tauri::command]
async fn list_system_fonts() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let output = Command::new("/usr/bin/osascript")
            .args([
                "-l",
                "JavaScript",
                "-e",
                "ObjC.import(\"AppKit\"); JSON.stringify(ObjC.deepUnwrap($.NSFontManager.sharedFontManager.availableFontFamilies))",
            ])
            .output()
            .map_err(|e| format!("Failed to list system fonts: {}", e))?;

        if !output.status.success() {
            return Err(String::from_utf8_lossy(&output.stderr).to_string());
        }

        let raw = String::from_utf8_lossy(&output.stdout);
        let mut fonts: Vec<String> = serde_json::from_str(raw.trim()).unwrap_or_default();
        for builtin in [
            "Pyidaungsu",
            "Pyidaungsu Book",
            "Padauk",
            "Noto Sans Myanmar",
            "Noto Serif Myanmar",
            "Myanmar3",
        ] {
            if !fonts.iter().any(|f| f.eq_ignore_ascii_case(builtin)) {
                fonts.push(builtin.to_string());
            }
        }
        fonts.sort();
        fonts.dedup();
        Ok(fonts)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn list_offline_voices() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let output = Command::new("/usr/bin/say")
            .args(["-v", "?"])
            .output()
            .map_err(|e| format!("Failed to list offline voices: {}", e))?;

        if !output.status.success() {
            return Ok(vec![]);
        }
        let text = String::from_utf8_lossy(&output.stdout);
        let mut voices: Vec<String> = text
            .lines()
            .filter_map(|line| line.split("  ").next().map(|s| s.trim().to_string()))
            .filter(|s| !s.is_empty())
            .collect();
        voices.sort();
        voices.dedup();
        Ok(voices)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn speak_text(text: String, rate: Option<u32>, voice: Option<String>) -> Result<(), String> {
    stop_speaking()?;
    let wpm = rate.unwrap_or(185).clamp(90, 320);
    let trimmed = text.chars().take(4000).collect::<String>();
    if trimmed.trim().is_empty() {
        return Ok(());
    }
    let mut cmd = Command::new("/usr/bin/say");
    cmd.args(["-r", &wpm.to_string()]);
    if let Some(v) = voice {
        let clean = v.trim();
        if !clean.is_empty() && clean != "Default" {
            cmd.args(["-v", clean]);
        }
    }
    let child = cmd
        .arg(&trimmed)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to start macOS say: {}", e))?;

    if let Ok(mut guard) = SAY_CHILD.lock() {
        *guard = Some(child);
    }
    Ok(())
}

#[tauri::command]
fn stop_speaking() -> Result<(), String> {
    if let Ok(mut guard) = SAY_CHILD.lock() {
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
    Ok(())
}

#[tauri::command]
fn list_git_history() -> Result<Vec<String>, String> {
    let git_bin = resolve_bin("git").ok_or("Git is not installed.")?;
    let base = default_workspace_dir()?;
    if !base.join(".git").exists() {
        return Ok(vec![]);
    }
    let output = Command::new(git_bin)
        .current_dir(&base)
        .args(["log", "-n", "15", "--pretty=format:%h · %ad · %s", "--date=short"])
        .output()
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Ok(vec![]);
    }
    let text = String::from_utf8_lossy(&output.stdout);
    Ok(text
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect())
}

#[tauri::command]
fn reveal_in_finder(path: String) -> Result<(), String> {
    Command::new("/usr/bin/open")
        .args(["-R", &path])
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn convert_path_to_document(path: &Path) -> Result<ImportedDocument, String> {
    if !path.exists() {
        return Err(format!("File not found: {}", path.display()));
    }
    let title = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "Imported Document".to_string());
    let ext = path
        .extension()
        .map(|s| s.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let source_path = path.to_string_lossy().to_string();

    // Detect binary formats by magic bytes first (prevents PK! ZIP / OLE2 corruption)
    let raw_bytes = fs::read(path).map_err(|e| e.to_string())?;
    let is_zip_docx = raw_bytes.len() >= 4 && &raw_bytes[0..4] == b"PK\x03\x04";
    let is_ole_doc =
        raw_bytes.len() >= 4 && raw_bytes[0..4] == [0xD0, 0xCF, 0x11, 0xE0];

    if is_zip_docx || matches!(ext.as_str(), "docx" | "dotx" | "odt" | "ott" | "epub") {
        let mut docx_b64 = if is_zip_docx && (ext == "docx" || ext == "dotx") {
            Some(encode_base64(&raw_bytes))
        } else {
            None
        };
        if let Some(wc_bin) = resolve_bin("wordcraft-cli") {
            if is_zip_docx || matches!(ext.as_str(), "docx" | "dotx" | "odt" | "ott") {
                if let Ok(base) = default_workspace_dir() {
                    let tmp_html = base.join("_wordcraft_import.html");
                    let tmp_docx = base.join("_wordcraft_norm.docx");
                    // wordcraft-cli inspects extensions strictly for templates (.dotx/.ott) on some builds,
                    // so pass through extension or normalized path safely
                    let wc_src_tmp = if ext == "dotx" || ext == "ott" {
                        let norm_ext = if ext == "dotx" { "docx" } else { "odt" };
                        let p = base.join(format!("_wordcraft_tpl_in.{}", norm_ext));
                        let _ = fs::write(&p, &raw_bytes);
                        Some(p)
                    } else {
                        None
                    };
                    let effective_in: &Path = wc_src_tmp.as_deref().unwrap_or(path);
                    if docx_b64.is_none() && (ext == "odt" || ext == "ott") {
                        if let Ok(o2) = Command::new(&wc_bin).arg("convert").arg(effective_in).arg(&tmp_docx).output() {
                            if o2.status.success() {
                                if let Ok(db) = fs::read(&tmp_docx) {
                                    docx_b64 = Some(encode_base64(&db));
                                }
                            }
                        }
                        let _ = fs::remove_file(&tmp_docx);
                    }
                    let wc_out = Command::new(&wc_bin)
                        .arg("convert")
                        .arg(effective_in)
                        .arg(&tmp_html)
                        .output();
                    if let Some(ref tp) = wc_src_tmp {
                        let _ = fs::remove_file(tp);
                    }
                    if let Ok(o) = wc_out {
                        if o.status.success() {
                            if let Ok(html_str) = fs::read_to_string(&tmp_html) {
                                let _ = fs::remove_file(&tmp_html);
                                return Ok(ImportedDocument {
                                    title,
                                    content: extract_html_body(&html_str),
                                    is_html: true,
                                    source_path,
                                    docx_base64: docx_b64,
                                });
                            }
                        }
                    }
                    let _ = fs::remove_file(&tmp_html);
                }
            }
        }
        if let Some(pandoc_bin) = resolve_bin("pandoc") {
            let input_fmt = match ext.as_str() {
                "odt" | "ott" => "odt",
                "epub" => "epub",
                _ => "docx",
            };
            let out = Command::new(pandoc_bin)
                .arg(path)
                .args(["-f", input_fmt, "-t", "html", "--wrap=none"])
                .output()
                .map_err(|e| format!("Pandoc import error: {}", e))?;
            if out.status.success() {
                return Ok(ImportedDocument {
                    title,
                    content: String::from_utf8_lossy(&out.stdout).to_string(),
                    is_html: true,
                    source_path,
                    docx_base64: docx_b64,
                });
            }
        }
        let out = Command::new("/usr/bin/textutil")
            .args(["-format", "docx", "-convert", "html", "-stdout"])
            .arg(path)
            .output()
            .map_err(|e| format!("Failed to convert docx: {}", e))?;
        if !out.status.success() {
            if is_zip_docx && ext == "docx" {
                return Ok(ImportedDocument {
                    title,
                    content: "<p></p>".to_string(),
                    is_html: true,
                    source_path,
                    docx_base64: docx_b64,
                });
            }
            return Err(String::from_utf8_lossy(&out.stderr).to_string());
        }
        return Ok(ImportedDocument {
            title,
            content: String::from_utf8_lossy(&out.stdout).to_string(),
            is_html: true,
            source_path,
            docx_base64: docx_b64,
        });
    }

    if is_ole_doc || matches!(ext.as_str(), "doc" | "rtf") {
        let fmt = if ext == "rtf" && !is_ole_doc { "rtf" } else { "doc" };
        if let Some(wc_bin) = resolve_bin("wordcraft-cli") {
            if let Ok(base) = default_workspace_dir() {
                let tmp_html = base.join("_wordcraft_import.html");
                if let Ok(o) = Command::new(&wc_bin)
                    .arg("convert")
                    .arg(path)
                    .arg(&tmp_html)
                    .output()
                {
                    if o.status.success() {
                        if let Ok(html_str) = fs::read_to_string(&tmp_html) {
                            let _ = fs::remove_file(&tmp_html);
                            return Ok(ImportedDocument {
                                title,
                                content: extract_html_body(&html_str),
                                is_html: true,
                                source_path,
                                docx_base64: None,
                            });
                        }
                    }
                }
                let _ = fs::remove_file(&tmp_html);
            }
        }
        let out = Command::new("/usr/bin/textutil")
            .args(["-format", fmt, "-convert", "html", "-stdout"])
            .arg(path)
            .output()
            .map_err(|e| format!("Failed to convert .{}: {}", fmt, e))?;
        if !out.status.success() {
            return Err(String::from_utf8_lossy(&out.stderr).to_string());
        }
        return Ok(ImportedDocument {
            title,
            content: extract_html_body(&String::from_utf8_lossy(&out.stdout)),
            is_html: true,
            source_path,
            docx_base64: None,
        });
    }

    if matches!(ext.as_str(), "tex" | "xml") {
        if let Some(wc_bin) = resolve_bin("wordcraft-cli") {
            if let Ok(base) = default_workspace_dir() {
                let tmp_html = base.join("_wordcraft_import.html");
                if let Ok(o) = Command::new(&wc_bin)
                    .arg("convert")
                    .arg(path)
                    .arg(&tmp_html)
                    .output()
                {
                    if o.status.success() {
                        if let Ok(html_str) = fs::read_to_string(&tmp_html) {
                            let _ = fs::remove_file(&tmp_html);
                            return Ok(ImportedDocument {
                                title,
                                content: extract_html_body(&html_str),
                                is_html: true,
                                source_path,
                                docx_base64: None,
                            });
                        }
                    }
                }
                let _ = fs::remove_file(&tmp_html);
            }
        }
    }

    if matches!(ext.as_str(), "html" | "htm") {
        let raw = String::from_utf8_lossy(&raw_bytes).to_string();
        return Ok(ImportedDocument {
            title,
            content: extract_html_body(&raw),
            is_html: true,
            source_path,
            docx_base64: None,
        });
    }

    if ext == "pdf" {
        if let Some(pdftotext) = resolve_bin("pdftotext") {
            if let Ok(o) = Command::new(pdftotext).arg(path).arg("-").output() {
                if o.status.success() {
                    let txt = String::from_utf8_lossy(&o.stdout).trim().to_string();
                    if !txt.is_empty() {
                        return Ok(ImportedDocument {
                            title,
                            content: txt,
                            is_html: false,
                            source_path,
                            docx_base64: None,
                        });
                    }
                }
            }
        }
        return Ok(ImportedDocument {
            title: title.clone(),
            content: format!(
                "# {}\n\nImported PDF reference from `{}`.\n\n> Tip: Open this PDF inside **OCR & PDF Viewer** in the right sidebar to extract Myanmar or English pages directly.",
                title, source_path
            ),
            is_html: false,
            source_path,
            docx_base64: None,
        });
    }

    let raw = String::from_utf8(raw_bytes)
        .map_err(|_| "Unsupported binary file format. Please open .docx, .doc, .odt, .rtf, .txt, .md, .html, .dotx, .ott, or .pdf.".to_string())?;
    Ok(ImportedDocument {
        title,
        content: raw,
        is_html: false,
        source_path,
        docx_base64: None,
    })
}

fn resolve_temp_docx(docx_base64: Option<String>, source_path: Option<String>) -> Result<PathBuf, String> {
    if let Some(b64) = docx_base64 {
        let bytes = decode_base64(&b64)?;
        let base = default_workspace_dir()?;
        let tmp = base.join("_wc_render_src.docx");
        fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
        return Ok(tmp);
    }
    if let Some(p) = source_path {
        let pb = PathBuf::from(p);
        if pb.exists() {
            return Ok(pb);
        }
    }
    Err("No .docx source available".to_string())
}

#[tauri::command]
fn wordcraft_doc_info(
    docx_base64: Option<String>,
    source_path: Option<String>,
) -> Result<String, String> {
    let wc_bin = resolve_bin("wordcraft-cli").ok_or("wordcraft-cli binary not bundled")?;
    let is_temp = docx_base64.is_some();
    let doc_path = resolve_temp_docx(docx_base64, source_path)?;
    let out = Command::new(wc_bin)
        .arg("info")
        .arg(&doc_path)
        .output()
        .map_err(|e| format!("wordcraft-cli info failed: {}", e))?;
    if is_temp {
        let _ = fs::remove_file(&doc_path);
    }
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

#[tauri::command]
fn wordcraft_render_page_png(
    docx_base64: Option<String>,
    source_path: Option<String>,
    page_num: u32,
) -> Result<String, String> {
    let wc_bin = resolve_bin("wordcraft-cli").ok_or("wordcraft-cli binary not bundled")?;
    let base = default_workspace_dir()?;
    let is_temp = docx_base64.is_some();
    let doc_path = resolve_temp_docx(docx_base64, source_path)?;
    let out_png = base.join(format!("_wc_page_{}.png", page_num));
    let out = Command::new(wc_bin)
        .arg("render")
        .arg(&doc_path)
        .arg(&out_png)
        .args(["--page", &page_num.to_string(), "--scale", "2"])
        .output()
        .map_err(|e| format!("wordcraft-cli render failed: {}", e))?;
    if is_temp {
        let _ = fs::remove_file(&doc_path);
    }
    if !out.status.success() {
        let _ = fs::remove_file(&out_png);
        return Err(String::from_utf8_lossy(&out.stderr).to_string());
    }
    let bytes = fs::read(&out_png).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(&out_png);
    Ok(format!("data:image/png;base64,{}", encode_base64(&bytes)))
}

fn ensure_onlyoffice_bridge() -> Result<u16, String> {
    if let Some(p) = ONLYOFFICE_PORT.get() {
        return Ok(*p);
    }
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let _ = ONLYOFFICE_FILES.set(Mutex::new(HashMap::new()));
    let _ = ONLYOFFICE_PORT.set(port);

    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let mut s = stream;
            let mut buf = [0u8; 4096];
            let n = s.read(&mut buf).unwrap_or(0);
            if n == 0 {
                continue;
            }
            let req = String::from_utf8_lossy(&buf[..n]);
            let first_line = req.lines().next().unwrap_or("");
            let parts: Vec<&str> = first_line.split_whitespace().collect();
            let method = parts.first().copied().unwrap_or("GET");
            let path = parts.get(1).copied().unwrap_or("/");

            if method == "OPTIONS" {
                let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: *\r\n\r\n";
                let _ = s.write_all(resp.as_bytes());
                continue;
            }
            if path.starts_with("/callback") {
                let body = b"{\"error\":0}";
                let hdr = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\n\r\n",
                    body.len()
                );
                let _ = s.write_all(hdr.as_bytes());
                let _ = s.write_all(body);
                continue;
            }
            if let Some(key) = path.strip_prefix("/docx/") {
                let clean_key = key.split('?').next().unwrap_or(key);
                if let Some(map_mutex) = ONLYOFFICE_FILES.get() {
                    if let Ok(map) = map_mutex.lock() {
                        if let Some(bytes) = map.get(clean_key) {
                            let hdr = format!(
                                "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\n\r\n",
                                bytes.len()
                            );
                            let _ = s.write_all(hdr.as_bytes());
                            let _ = s.write_all(bytes);
                            continue;
                        }
                    }
                }
            }
            let _ = s.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\n\r\nNot Found");
        }
    });
    Ok(port)
}

#[tauri::command]
fn register_docx_for_onlyoffice(doc_id: String, docx_base64: String) -> Result<String, String> {
    let port = ensure_onlyoffice_bridge()?;
    let bytes = decode_base64(&docx_base64)?;
    let filename = format!("{}.docx", doc_id.replace(|c: char| !c.is_ascii_alphanumeric(), "_"));
    if let Some(map_mutex) = ONLYOFFICE_FILES.get() {
        if let Ok(mut map) = map_mutex.lock() {
            map.insert(filename.clone(), bytes);
        }
    }
    Ok(format!("http://127.0.0.1:{}/docx/{}", port, filename))
}

#[tauri::command]
async fn create_backup_snapshot(project_json: String, label: String) -> Result<BackupMeta, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let dir = base.join("backups");
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64;
        let clean_label: String = label
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
            .take(36)
            .collect();
        let filename = format!("backup-{}-{}.json", now_ms, clean_label);
        let target = dir.join(&filename);
        let size_bytes = project_json.len() as u64;
        fs::write(&target, project_json).map_err(|e| e.to_string())?;

        // Prune older backups if > 30 files exist
        if let Ok(entries) = fs::read_dir(&dir) {
            let mut names: Vec<String> = entries
                .flatten()
                .filter_map(|e| e.file_name().into_string().ok())
                .filter(|n| n.starts_with("backup-") && n.ends_with(".json"))
                .collect();
            names.sort();
            if names.len() > 30 {
                for old in &names[0..(names.len() - 30)] {
                    let _ = fs::remove_file(dir.join(old));
                }
            }
        }

        Ok(BackupMeta {
            id: filename.clone(),
            filename,
            label,
            created_at: now_ms,
            size_bytes,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn list_backup_snapshots() -> Result<Vec<BackupMeta>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let dir = base.join("backups");
        if !dir.exists() {
            return Ok(vec![]);
        }
        let mut out = Vec::new();
        for entry in fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
            let fname = entry.file_name().to_string_lossy().to_string();
            if !fname.starts_with("backup-") || !fname.ends_with(".json") {
                continue;
            }
            let meta = entry.metadata().ok();
            let size_bytes = meta.as_ref().map(|m| m.len()).unwrap_or(0);
            let stripped = fname.trim_start_matches("backup-").trim_end_matches(".json");
            let mut parts = stripped.splitn(2, '-');
            let ts = parts.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
            let label = parts.next().unwrap_or("autosave").replace('_', " ");
            out.push(BackupMeta {
                id: fname.clone(),
                filename: fname,
                label,
                created_at: ts,
                size_bytes,
            });
        }
        out.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn restore_backup_snapshot(filename: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let target = safe_join(&base.join("backups"), &filename)?;
        fs::read_to_string(target).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn write_recovery_snapshot(recovery_json: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let tmp = base.join("_recovery.tmp");
        let final_path = base.join("recovery.json");
        fs::write(&tmp, recovery_json).map_err(|e| e.to_string())?;
        fs::rename(&tmp, &final_path).map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn read_recovery_snapshot() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let path = base.join("recovery.json");
        if !path.exists() {
            return Ok(None);
        }
        fs::read_to_string(path).map(Some).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn clear_recovery_snapshot() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let path = base.join("recovery.json");
        if path.exists() {
            let _ = fs::remove_file(path);
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn pick_and_import_document() -> Result<Option<ImportedDocument>, String> {
    let out = Command::new("/usr/bin/osascript")
        .args([
            "-e",
            "POSIX path of (choose file with prompt \"Open Document (.docx, .doc, .odt, .rtf, .txt, .md, .html, .dotx, .ott, .pdf)\")",
        ])
        .output()
        .map_err(|e| e.to_string())?;

    if !out.status.success() {
        // User cancelled dialog
        return Ok(None);
    }

    let picked = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if picked.is_empty() {
        return Ok(None);
    }
    convert_path_to_document(Path::new(&picked)).map(Some)
}

#[tauri::command]
async fn import_document_by_path(file_path: String) -> Result<ImportedDocument, String> {
    tauri::async_runtime::spawn_blocking(move || convert_path_to_document(Path::new(&file_path)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn save_docx_bytes(
    target_path: Option<String>,
    doc_id: String,
    title: String,
    bytes_b64: String,
    create_backup: bool,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = decode_base64(&bytes_b64)?;
        if bytes.len() < 4 || &bytes[0..4] != b"PK\x03\x04" {
            return Err("Refusing to write invalid .docx archive".to_string());
        }

        let base = default_workspace_dir()?;
        let dest_path = if let Some(tp) = target_path.filter(|p| !p.trim().is_empty()) {
            PathBuf::from(tp)
        } else {
            let docs_dir = base.join("documents");
            fs::create_dir_all(&docs_dir).map_err(|e| e.to_string())?;
            let clean_title: String = title
                .chars()
                .map(|c| if c.is_alphanumeric() || c == ' ' || c == '-' || c == '_' { c } else { '_' })
                .collect::<String>()
                .trim()
                .to_string();
            let safe_id: String = doc_id
                .chars()
                .map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
                .collect();
            let stem = if clean_title.is_empty() { safe_id } else { clean_title };
            docs_dir.join(format!("{}.docx", stem))
        };

        if let Some(parent) = dest_path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }

        // One-time safety copy before overwriting an existing .docx file on disk
        if create_backup && dest_path.exists() {
            let bak_dir = base.join("backups");
            fs::create_dir_all(&bak_dir).map_err(|e| e.to_string())?;
            let safe_id: String = doc_id
                .chars()
                .map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
                .collect();
            let orig_bak = bak_dir.join(format!("orig_{}.docx", safe_id));
            if !orig_bak.exists() {
                let _ = fs::copy(&dest_path, &orig_bak);
            }
        }

        let tmp_path = dest_path.with_extension("docx.tmp");
        fs::write(&tmp_path, &bytes).map_err(|e| e.to_string())?;
        fs::rename(&tmp_path, &dest_path).map_err(|e| e.to_string())?;
        Ok(dest_path.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn pick_save_docx_path(default_name: String, bytes_b64: String) -> Result<Option<String>, String> {
    let bytes = decode_base64(&bytes_b64)?;
    if bytes.len() < 4 || &bytes[0..4] != b"PK\x03\x04" {
        return Err("Refusing to write invalid .docx archive".to_string());
    }
    let clean = default_name.replace('"', "").trim().to_string();
    let final_name = if clean.to_lowercase().ends_with(".docx") {
        clean
    } else if clean.is_empty() {
        "Untitled Document.docx".to_string()
    } else {
        format!("{}.docx", clean)
    };
    let script = format!(
        "POSIX path of (choose file name with prompt \"Save Word Document (.docx)\" default name \"{}\")",
        final_name
    );
    let out = Command::new("/usr/bin/osascript")
        .args(["-e", &script])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(None);
    }
    let mut dest = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if dest.is_empty() {
        return Ok(None);
    }
    if !dest.to_lowercase().ends_with(".docx") {
        dest.push_str(".docx");
    }
    let dest_path = PathBuf::from(&dest);
    let tmp_path = dest_path.with_extension("docx.tmp");
    fs::write(&tmp_path, &bytes).map_err(|e| e.to_string())?;
    fs::rename(&tmp_path, &dest_path).map_err(|e| e.to_string())?;
    Ok(Some(dest))
}

fn truncate_utf8_bytes(s: &str, max_bytes: usize) -> &str {
    if s.len() <= max_bytes {
        return s;
    }
    let mut end = max_bytes;
    while end > 0 && !s.is_char_boundary(end) {
        end -= 1;
    }
    &s[..end]
}

#[derive(Serialize)]
pub struct DictPackInfo {
    pub id: String,
    pub title: String,
    #[serde(rename = "langPair")]
    pub lang_pair: String,
    pub license: String,
    pub count: usize,
}

#[derive(Serialize, Clone)]
pub struct DictSenseSynonymGroup {
    #[serde(rename = "synsetId")]
    pub synset_id: String,
    pub pos: String,
    pub gloss: String,
    pub register: String,
    pub synonyms: Vec<String>,
}

#[derive(Serialize)]
pub struct DictEntryResult {
    #[serde(rename = "packId")]
    pub pack_id: String,
    #[serde(rename = "packTitle")]
    pub pack_title: String,
    #[serde(rename = "langPair")]
    pub lang_pair: String,
    pub headword: String,
    pub reading: String,
    pub pos: String,
    pub definition: String,
    pub examples: String,
    pub synonyms: Vec<String>,
    #[serde(rename = "synsetId", skip_serializing_if = "Option::is_none")]
    pub synset_id: Option<String>,
    #[serde(rename = "senseRegister", skip_serializing_if = "Option::is_none")]
    pub sense_register: Option<String>,
    #[serde(rename = "senseGroups", skip_serializing_if = "Vec::is_empty")]
    pub sense_groups: Vec<DictSenseSynonymGroup>,
}

fn resolve_dicts_dir() -> Option<PathBuf> {
    if let Some(res_dir) = RESOURCE_DIR.get() {
        let bundled = [
            res_dir.join("resources").join("dicts"),
            res_dir.join("dicts"),
        ];
        for p in bundled {
            if p.exists() {
                return Some(p);
            }
        }
    }
    let dev = [
        PathBuf::from("resources").join("dicts"),
        PathBuf::from("src-tauri").join("resources").join("dicts"),
    ];
    for p in dev {
        if p.exists() {
            return Some(p);
        }
    }
    None
}

fn open_dict_ro(path: &Path) -> Result<rusqlite::Connection, String> {
    let flags =
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX;
    rusqlite::Connection::open_with_flags(path, flags).map_err(|e| e.to_string())
}

fn dict_sqlite_files() -> Vec<PathBuf> {
    let Some(dir) = resolve_dicts_dir() else {
        return Vec::new();
    };
    let preferred = [
        "ornagai_en_my.sqlite",
        "oewn_en.sqlite",
        "volubilis_th_en.sqlite",
        "cedict_zh_en.sqlite",
        "edict2_ja_en.sqlite",
    ];
    let mut out: Vec<PathBuf> = preferred
        .iter()
        .map(|name| dir.join(name))
        .filter(|p| p.exists())
        .collect();
    if let Ok(entries) = fs::read_dir(&dir) {
        for ent in entries.flatten() {
            let p = ent.path();
            if p.extension().and_then(|s| s.to_str()) == Some("sqlite") && !out.contains(&p) {
                out.push(p);
            }
        }
    }
    out
}

fn read_pack_meta(con: &rusqlite::Connection) -> DictPackInfo {
    let mut id = String::new();
    let mut title = String::new();
    let mut lang_pair = String::new();
    let mut license = String::new();
    let mut count = 0usize;
    if let Ok(mut stmt) = con.prepare("SELECT key, value FROM meta") {
        if let Ok(rows) = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        {
            for pair in rows.flatten() {
                match pair.0.as_str() {
                    "id" => id = pair.1,
                    "title" => title = pair.1,
                    "lang_pair" => lang_pair = pair.1,
                    "license" => license = pair.1,
                    "count" => count = pair.1.parse::<usize>().unwrap_or(0),
                    _ => {}
                }
            }
        }
    }
    DictPackInfo {
        id,
        title,
        lang_pair,
        license,
        count,
    }
}

fn classify_sense_register(gloss: &str) -> &'static str {
    let g = gloss.to_lowercase();
    if g.contains("not acknowledging the god of")
        || g.contains("archaic")
        || g.contains("obsolete")
        || g.contains("slang")
        || g.contains("derogatory")
        || g.contains("offensive")
        || g.contains("vulgar")
        || g.contains("pejorative")
        || g.contains("disparaging")
    {
        "archaic"
    } else {
        "general"
    }
}

fn normalize_pos_short(pos: &str) -> &'static str {
    let p = pos.trim().to_lowercase();
    if p.starts_with("adj") {
        "adj"
    } else if p.starts_with("adv") {
        "adv"
    } else if p.starts_with("noun") || p == "n" || p == "n." {
        "noun"
    } else if p.starts_with("verb") || p == "v" || p == "v." {
        "verb"
    } else {
        ""
    }
}

fn query_oewn_synonyms_for_synset(con: &rusqlite::Connection, synset_id: &str, word_lower: &str) -> Vec<String> {
    if synset_id.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::new();
    if let Ok(mut stmt) = con.prepare(
        "SELECT DISTINCT headword
         FROM entries
         WHERE synset_id = ?1
           AND head_lower != ?2
         LIMIT 10",
    ) {
        if let Ok(rows) = stmt.query_map(rusqlite::params![synset_id, word_lower], |r| r.get::<_, String>(0)) {
            for w in rows.flatten() {
                out.push(w);
            }
        }
    }
    out
}

fn query_oewn_sense_groups(word_lower: &str, target_pos: Option<&str>) -> Vec<DictSenseSynonymGroup> {
    let Some(dir) = resolve_dicts_dir() else {
        return Vec::new();
    };
    let oewn_path = dir.join("oewn_en.sqlite");
    if !oewn_path.exists() {
        return Vec::new();
    }
    let Ok(con) = open_dict_ro(&oewn_path) else {
        return Vec::new();
    };
    let mut synsets: Vec<(String, String, String)> = Vec::new();
    if let Ok(mut stmt) = con.prepare(
        "SELECT DISTINCT synset_id, pos, definition
         FROM entries
         WHERE head_lower = ?1
           AND synset_id != ''
         LIMIT 16",
    ) {
        if let Ok(rows) = stmt.query_map([word_lower], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
            ))
        }) {
            for row in rows.flatten() {
                synsets.push(row);
            }
        }
    }

    let mut groups: Vec<DictSenseSynonymGroup> = Vec::new();
    for (sid, pos, def) in synsets {
        let syns = query_oewn_synonyms_for_synset(&con, &sid, word_lower);
        if syns.is_empty() {
            continue;
        }
        let gloss = def.lines().next().unwrap_or("").trim().to_string();
        let register = classify_sense_register(&gloss).to_string();
        groups.push(DictSenseSynonymGroup {
            synset_id: sid,
            pos,
            gloss,
            register,
            synonyms: syns,
        });
    }
    let norm_target = target_pos.map(normalize_pos_short).unwrap_or("");
    groups.sort_by(|a, b| {
        let ra = if a.register == "archaic" { 1 } else { 0 };
        let rb = if b.register == "archaic" { 1 } else { 0 };
        ra.cmp(&rb).then_with(|| {
            if !norm_target.is_empty() {
                let pa = if normalize_pos_short(&a.pos) == norm_target { 0 } else { 1 };
                let pb = if normalize_pos_short(&b.pos) == norm_target { 0 } else { 1 };
                pa.cmp(&pb)
            } else {
                std::cmp::Ordering::Equal
            }
        })
    });
    groups
}

fn query_oewn_synonyms(word_lower: &str) -> Vec<String> {
    // Only return modern non-archaic synset synonyms (prevents "ethnic" -> "heathen"/"pagan")
    let groups = query_oewn_sense_groups(word_lower, None);
    let mut out = Vec::new();
    for g in groups.into_iter().filter(|g| g.register != "archaic") {
        for s in g.synonyms {
            if !out.contains(&s) {
                out.push(s);
            }
            if out.len() >= 16 {
                return out;
            }
        }
    }
    out
}

#[tauri::command]
async fn get_dictionary_status() -> Result<Vec<DictPackInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut list = Vec::new();
        for path in dict_sqlite_files() {
            if let Ok(con) = open_dict_ro(&path) {
                list.push(read_pack_meta(&con));
            }
        }
        Ok(list)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn lookup_synonyms(word: String) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let clean = word.trim().to_lowercase();
        if clean.is_empty() {
            return Ok(Vec::new());
        }
        Ok(query_oewn_synonyms(&clean))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn lookup_wordnet_synonyms_batch(
    words: Vec<String>,
) -> Result<std::collections::HashMap<String, Vec<String>>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut map = std::collections::HashMap::new();
        let Some(dir) = resolve_dicts_dir() else {
            return Ok(map);
        };
        let oewn_path = dir.join("oewn_en.sqlite");
        if !oewn_path.exists() {
            return Ok(map);
        }
        let Ok(con) = open_dict_ro(&oewn_path) else {
            return Ok(map);
        };
        let Ok(mut stmt) = con.prepare(
            "SELECT DISTINCT e2.headword, e1.definition
             FROM entries e1
             JOIN entries e2 ON e1.synset_id = e2.synset_id
             WHERE e1.head_lower = ?1
               AND e1.synset_id != ''
               AND e2.head_lower != ?1
             LIMIT 20",
        ) else {
            return Ok(map);
        };
        for raw in words.into_iter().take(90) {
            let w = raw.trim().to_lowercase();
            if w.len() < 3 || map.contains_key(&w) {
                continue;
            }
            let mut syns = Vec::new();
            if let Ok(rows) = stmt.query_map([&w], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
            }) {
                for (s, def) in rows.flatten() {
                    if classify_sense_register(&def) == "archaic" {
                        continue;
                    }
                    if !syns.contains(&s) {
                        syns.push(s);
                    }
                    if syns.len() >= 10 {
                        break;
                    }
                }
            }
            if !syns.is_empty() {
                map.insert(w, syns);
            }
        }
        Ok(map)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn run_offline_paraphrase_neural(
    text: String,
    engine: String,
    mode: String,
    temperature: Option<f32>,
) -> Result<String, String> {
    let engine_style = match engine.as_str() {
        "vamsi" => "Follow PAWS paraphrase style: restructure clause order and wording while strictly preserving every factual detail.",
        "rasahq" => "Generate a lexically and structurally diverse paraphrase that avoids repeating source bigrams while keeping the exact meaning.",
        _ => "Rewrite like a human editor (Ateeqq Text-Rewriter style): fluent, natural phrasing with fresh vocabulary and clear sentence flow.",
    };
    let mode_hint = match mode.as_str() {
        "formal" => "Use a formal, professional register without contractions.",
        "academic" => "Use precise, scholarly academic English.",
        "creative" => "Use expressive, vivid, engaging prose.",
        "concise" => "Make the sentence tighter, shorter, and punchier without losing key meaning.",
        "simple" => "Use plain, easy-to-read everyday English.",
        "fluency" => "Prioritize effortless readability and grammatical smoothness.",
        _ => "Use balanced, natural standard English.",
    };
    let sys = format!(
        "You are an offline English Paraphraser. {} {} Return ONLY the paraphrased English text with no preamble, quotes, or commentary.",
        engine_style, mode_hint
    );
    let user = format!("Paraphrase: {}", text.trim());
    let temp = temperature.unwrap_or(0.62).clamp(0.15, 1.1);

    tauri::async_runtime::spawn_blocking(move || {
        let bin = resolve_bin("llama-cli")
            .ok_or_else(|| "Built-in llama-cli binary not found".to_string())?;
        let model = resolve_builtin_model()
            .ok_or_else(|| "Built-in offline model not found".to_string())?;
        let flat_user = truncate_utf8_bytes(&user.replace('\n', " "), 2400).to_string();
        let temp_str = format!("{:.2}", temp);

        let out = Command::new(&bin)
            .args([
                "-m",
                &model.to_string_lossy(),
                "-sys",
                &sys,
                "-p",
                &flat_user,
                "-st",
                "-n",
                "220",
                "--temp",
                &temp_str,
                "-c",
                "4096",
                "--no-show-timings",
                "--simple-io",
                "--log-disable",
                "--color",
                "off",
                "--no-display-prompt",
            ])
            .stdin(Stdio::null())
            .output()
            .map_err(|e| format!("Failed to run offline paraphraser: {}", e))?;

        let stdout = String::from_utf8_lossy(&out.stdout);
        if !out.status.success() {
            return Err(format!("Offline neural paraphraser failed ({})", out.status));
        }

        let mut after_prompt = false;
        let mut lines = Vec::new();
        for line in stdout.lines() {
            let trimmed = line.trim();
            if !after_prompt {
                if line.starts_with("> ") {
                    after_prompt = true;
                }
                continue;
            }
            if trimmed == "Exiting..." || trimmed.starts_with("[ Prompt:") {
                break;
            }
            lines.push(line);
        }
        let result = lines.join("\n").trim().to_string();
        if result.is_empty() {
            return Err("Empty neural paraphrase response".to_string());
        }
        Ok(result)
    })
    .await
    .map_err(|e| format!("Paraphrase task error: {}", e))?
}

#[tauri::command]
async fn lookup_dictionary(
    query: String,
    pack: Option<String>,
    limit: Option<u32>,
) -> Result<Vec<DictEntryResult>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let q = query.trim().to_string();
        if q.is_empty() {
            return Ok(Vec::new());
        }
        let q_lower = q.to_lowercase();
        let max_total = limit.unwrap_or(24).clamp(1, 60) as usize;
        let per_pack_cap = if pack.as_deref().map(|s| !s.is_empty() && s != "all").unwrap_or(false) {
            max_total
        } else {
            6
        };

        let safe_fts = q
            .split_whitespace()
            .filter(|tok| !tok.is_empty())
            .map(|tok| format!("\"{}\"", tok.replace('"', "")))
            .collect::<Vec<_>>()
            .join(" ");

        let mut results: Vec<DictEntryResult> = Vec::new();
        for path in dict_sqlite_files() {
            let Ok(con) = open_dict_ro(&path) else {
                continue;
            };
            let meta = read_pack_meta(&con);
            if let Some(ref p) = pack {
                if !p.is_empty() && p != "all" && meta.id != *p {
                    continue;
                }
            }

            let mut seen_keys: Vec<(String, String)> = Vec::new();
            let mut pack_hits: Vec<DictEntryResult> = Vec::new();

            // 1. Exact headword match (with per-synset sense disambiguation!)
            if let Ok(mut stmt) = con.prepare(
                "SELECT headword, reading, pos, definition, examples, synset_id FROM entries WHERE head_lower = ?1 LIMIT ?2",
            ) {
                if let Ok(rows) = stmt.query_map(rusqlite::params![&q_lower, per_pack_cap as i64], |r| {
                    Ok((
                        r.get::<_, String>(0)?,
                        r.get::<_, String>(1)?,
                        r.get::<_, String>(2)?,
                        r.get::<_, String>(3)?,
                        r.get::<_, String>(4)?,
                        r.get::<_, String>(5).unwrap_or_default(),
                    ))
                }) {
                    for row in rows.flatten() {
                        let key = (row.0.clone(), row.3.clone());
                        if !seen_keys.contains(&key) {
                            seen_keys.push(key);
                            let (entry_syns, entry_synset, entry_register, entry_groups) =
                                if meta.id == "oewn" {
                                    let syns = query_oewn_synonyms_for_synset(&con, &row.5, &q_lower);
                                    let reg = classify_sense_register(&row.3).to_string();
                                    (
                                        syns,
                                        if row.5.is_empty() { None } else { Some(row.5.clone()) },
                                        Some(reg),
                                        Vec::new(),
                                    )
                                } else if meta.id == "ornagai" {
                                    let groups = query_oewn_sense_groups(&q_lower, Some(&row.2));
                                    let primary_syns = groups
                                        .iter()
                                        .find(|g| g.register != "archaic")
                                        .map(|g| g.synonyms.clone())
                                        .unwrap_or_default();
                                    (primary_syns, None, None, groups)
                                } else {
                                    (Vec::new(), None, None, Vec::new())
                                };
                            pack_hits.push(DictEntryResult {
                                pack_id: meta.id.clone(),
                                pack_title: meta.title.clone(),
                                lang_pair: meta.lang_pair.clone(),
                                headword: row.0,
                                reading: row.1,
                                pos: row.2,
                                definition: row.3,
                                examples: row.4,
                                synonyms: entry_syns,
                                synset_id: entry_synset,
                                sense_register: entry_register,
                                sense_groups: entry_groups,
                            });
                        }
                    }
                }
            }

            // 2. Prefix match if more slots remain
            if pack_hits.len() < per_pack_cap {
                let prefix_pat = format!("{}%", q_lower);
                if let Ok(mut stmt) = con.prepare(
                    "SELECT headword, reading, pos, definition, examples, synset_id FROM entries WHERE head_lower LIKE ?1 AND head_lower != ?2 LIMIT ?3",
                ) {
                    if let Ok(rows) = stmt.query_map(
                        rusqlite::params![&prefix_pat, &q_lower, (per_pack_cap - pack_hits.len()) as i64],
                        |r| {
                            Ok((
                                r.get::<_, String>(0)?,
                                r.get::<_, String>(1)?,
                                r.get::<_, String>(2)?,
                                r.get::<_, String>(3)?,
                                r.get::<_, String>(4)?,
                                r.get::<_, String>(5).unwrap_or_default(),
                            ))
                        },
                    ) {
                        for row in rows.flatten() {
                            let key = (row.0.clone(), row.3.clone());
                            if !seen_keys.contains(&key) {
                                seen_keys.push(key);
                                let syns = if meta.id == "oewn" && !row.5.is_empty() {
                                    query_oewn_synonyms_for_synset(&con, &row.5, &row.0.to_lowercase())
                                } else {
                                    Vec::new()
                                };
                                let reg = if meta.id == "oewn" {
                                    Some(classify_sense_register(&row.3).to_string())
                                } else {
                                    None
                                };
                                pack_hits.push(DictEntryResult {
                                    pack_id: meta.id.clone(),
                                    pack_title: meta.title.clone(),
                                    lang_pair: meta.lang_pair.clone(),
                                    headword: row.0,
                                    reading: row.1,
                                    pos: row.2,
                                    definition: row.3,
                                    examples: row.4,
                                    synonyms: syns,
                                    synset_id: if row.5.is_empty() { None } else { Some(row.5) },
                                    sense_register: reg,
                                    sense_groups: Vec::new(),
                                });
                            }
                        }
                    }
                }
            }

            // 3. FTS5 full-text / reverse lookup (e.g., Myanmar -> English or English -> Thai/Zh/Ja)
            if pack_hits.len() < per_pack_cap && !safe_fts.is_empty() {
                if let Ok(mut stmt) = con.prepare(
                    "SELECT e.headword, e.reading, e.pos, e.definition, e.examples
                     FROM entries_fts f
                     JOIN entries e ON f.rowid = e.id
                     WHERE entries_fts MATCH ?1
                     LIMIT ?2",
                ) {
                    if let Ok(rows) = stmt.query_map(
                        rusqlite::params![&safe_fts, (per_pack_cap - pack_hits.len()) as i64],
                        |r| {
                            Ok((
                                r.get::<_, String>(0)?,
                                r.get::<_, String>(1)?,
                                r.get::<_, String>(2)?,
                                r.get::<_, String>(3)?,
                                r.get::<_, String>(4)?,
                            ))
                        },
                    ) {
                        for row in rows.flatten() {
                            let key = (row.0.clone(), row.3.clone());
                            if !seen_keys.contains(&key) {
                                seen_keys.push(key);
                                pack_hits.push(DictEntryResult {
                                    pack_id: meta.id.clone(),
                                    pack_title: meta.title.clone(),
                                    lang_pair: meta.lang_pair.clone(),
                                    headword: row.0,
                                    reading: row.1,
                                    pos: row.2,
                                    definition: row.3,
                                    examples: row.4,
                                    synonyms: Vec::new(),
                                    synset_id: None,
                                    sense_register: None,
                                    sense_groups: Vec::new(),
                                });
                            }
                        }
                    }
                }
            }

            // 4. Unicode substring fallback (crucial for Myanmar/CJK reverse search without word boundaries)
            if pack_hits.is_empty() && q.chars().count() >= 2 {
                let sub_pat = format!("%{}%", q);
                if let Ok(mut stmt) = con.prepare(
                    "SELECT headword, reading, pos, definition, examples FROM entries WHERE definition LIKE ?1 LIMIT ?2",
                ) {
                    if let Ok(rows) = stmt.query_map(rusqlite::params![&sub_pat, per_pack_cap as i64], |r| {
                        Ok((
                            r.get::<_, String>(0)?,
                            r.get::<_, String>(1)?,
                            r.get::<_, String>(2)?,
                            r.get::<_, String>(3)?,
                            r.get::<_, String>(4)?,
                        ))
                    }) {
                        for row in rows.flatten() {
                            pack_hits.push(DictEntryResult {
                                pack_id: meta.id.clone(),
                                pack_title: meta.title.clone(),
                                lang_pair: meta.lang_pair.clone(),
                                headword: row.0,
                                reading: row.1,
                                pos: row.2,
                                definition: row.3,
                                examples: row.4,
                                synonyms: Vec::new(),
                                synset_id: None,
                                sense_register: None,
                                sense_groups: Vec::new(),
                            });
                        }
                    }
                }
            }

            results.extend(pack_hits);
            if results.len() >= max_total {
                results.truncate(max_total);
                break;
            }
        }
        Ok(results)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn run_builtin_local_ai(
    system_prompt: String,
    user_prompt: String,
    max_tokens: Option<u32>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bin = resolve_bin("llama-cli")
            .ok_or_else(|| "Built-in AI binary (llama-cli) not found".to_string())?;
        let model = resolve_builtin_model()
            .ok_or_else(|| "Built-in GGUF model (smollm2-360m-instruct.gguf) not found".to_string())?;

        // SmolLM2 supports 8192 context tokens. Byte-level BPE maps at most ~1 token per UTF-8 byte
        // even for 3-byte Myanmar script, so bounding total prompt bytes <= 6400 keeps tokens < 8192.
        let n_predict = max_tokens.unwrap_or(320).clamp(32, 512).to_string();
        let flat_sys_raw = system_prompt
            .lines()
            .map(|l| l.trim())
            .filter(|l| !l.is_empty())
            .collect::<Vec<_>>()
            .join(" ");
        let flat_sys_full = if flat_sys_raw.is_empty() {
            "You are a helpful editorial writing assistant.".to_string()
        } else {
            flat_sys_raw
        };
        let flat_sys = truncate_utf8_bytes(&flat_sys_full, 1600).to_string();

        let flat_user_raw = user_prompt
            .lines()
            .map(|l| l.trim())
            .filter(|l| !l.is_empty())
            .collect::<Vec<_>>()
            .join("  ");
        if flat_user_raw.is_empty() {
            return Err("Empty prompt".to_string());
        }
        let user_byte_budget = 6200usize.saturating_sub(flat_sys.len()).max(2000);
        let flat_user = truncate_utf8_bytes(&flat_user_raw, user_byte_budget).to_string();

        let out = Command::new(&bin)
            .args([
                "-m",
                &model.to_string_lossy(),
                "-sys",
                &flat_sys,
                "-p",
                &flat_user,
                "-st",
                "-n",
                &n_predict,
                "--temp",
                "0.35",
                "-c",
                "8192",
                "--no-show-timings",
                "--simple-io",
                "--log-disable",
                "--color",
                "off",
                "--no-display-prompt",
            ])
            .stdin(Stdio::null())
            .output()
            .map_err(|e| format!("Failed to launch built-in AI: {}", e))?;

        let stdout = String::from_utf8_lossy(&out.stdout);
        let stderr = String::from_utf8_lossy(&out.stderr);
        if !out.status.success() {
            return Err(format!(
                "Built-in AI failed ({}): {}",
                out.status,
                stderr.trim()
            ));
        }

        // `llama-cli -st --simple-io --no-display-prompt` prints banner, blank lines,
        // a single echoed `> <flat_user>` line, generated text, then `Exiting...`.
        let mut after_prompt = false;
        let mut answer_lines: Vec<&str> = Vec::new();
        for line in stdout.lines() {
            let trimmed = line.trim();
            if !after_prompt {
                if line.starts_with("> ") {
                    after_prompt = true;
                }
                continue;
            }
            if trimmed == "Exiting..." || trimmed.starts_with("[ Prompt:") {
                break;
            }
            answer_lines.push(line);
        }

        let result = answer_lines.join("\n").trim().to_string();
        if result.is_empty() {
            let fallback = stdout.trim();
            if fallback.is_empty() {
                return Err("Built-in AI returned an empty response".to_string());
            }
            return Ok(fallback.to_string());
        }
        Ok(result)
    })
    .await
    .map_err(|e| format!("Built-in AI task error: {}", e))?
}

#[tauri::command]
fn pick_multiple_files() -> Result<Vec<String>, String> {
    let script = r#"
set chosen to choose file with prompt "Select documents to convert" of type {"docx", "doc", "odt", "rtf", "md", "txt", "html", "tex", "xml"} with multiple selections allowed
set out to ""
repeat with f in chosen
  set out to out & (POSIX path of f) & linefeed
end repeat
return out
"#;
    let out = Command::new("/usr/bin/osascript")
        .args(["-e", script])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(vec![]);
    }
    let list = String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect();
    Ok(list)
}

#[tauri::command]
fn pick_output_folder() -> Result<Option<String>, String> {
    let script = "POSIX path of (choose folder with prompt \"Choose output folder for converted files\")";
    let out = Command::new("/usr/bin/osascript")
        .args(["-e", script])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(None);
    }
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    Ok(if s.is_empty() { None } else { Some(s) })
}

#[tauri::command]
fn batch_convert_files(
    input_paths: Vec<String>,
    output_format: String,
    output_dir: String,
) -> Result<Vec<String>, String> {
    let base = default_workspace_dir()?;
    let target_dir = if output_dir.trim().is_empty() {
        base.join("exports").join("batch")
    } else {
        PathBuf::from(output_dir.trim())
    };
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

    let ext = output_format.trim().trim_start_matches('.').to_lowercase();
    let wc_bin = resolve_bin("wordcraft-cli");
    let pandoc_bin = resolve_bin("pandoc");
    if wc_bin.is_none() && pandoc_bin.is_none() {
        return Err("No converter binary (wordcraft-cli / pandoc) found.".to_string());
    }

    let mut out_results = Vec::new();
    for raw_in in input_paths {
        let in_path = PathBuf::from(&raw_in);
        if !in_path.exists() {
            out_results.push(format!("Missing: {}", raw_in));
            continue;
        }
        let stem = in_path
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "document".to_string());
        let out_path = target_dir.join(format!("{}.{}", stem, ext));

        if let Some(ref wc) = wc_bin {
            if let Ok(o) = Command::new(wc).arg("convert").arg(&in_path).arg(&out_path).output() {
                if o.status.success() {
                    out_results.push(out_path.to_string_lossy().to_string());
                    continue;
                }
            }
        }
        if let Some(ref pd) = pandoc_bin {
            if let Ok(o) = Command::new(pd).arg(&in_path).arg("-o").arg(&out_path).output() {
                if o.status.success() {
                    out_results.push(out_path.to_string_lossy().to_string());
                    continue;
                }
            }
        }
        out_results.push(format!("Failed: {}", raw_in));
    }
    Ok(out_results)
}

#[derive(Serialize)]
pub struct QuickFolderInfo {
    pub id: String,
    pub label: String,
    pub path: String,
    pub doc_count: usize,
}

#[derive(Serialize)]
pub struct DiskDocEntry {
    pub name: String,
    pub path: String,
    pub ext: String,
    pub size_bytes: u64,
    pub modified_ms: u64,
}

#[derive(Deserialize)]
pub struct BatchRenameOps {
    pub find: Option<String>,
    pub replace: Option<String>,
    pub prefix: Option<String>,
    pub suffix: Option<String>,
    pub seq_start: Option<u32>,
    pub case_mode: Option<String>,
}

#[derive(Serialize)]
pub struct RenameResultEntry {
    pub old_path: String,
    pub new_path: String,
    pub ok: bool,
    pub error: Option<String>,
}

#[derive(Serialize)]
pub struct FetchedUrlDoc {
    pub url: String,
    pub title: String,
    pub html: String,
}

#[derive(Serialize)]
pub struct StorageOverviewInfo {
    pub workspace_path: String,
    pub project_bytes: u64,
    pub manuscript_bytes: u64,
    pub documents_bytes: u64,
    pub backups_bytes: u64,
    pub exports_bytes: u64,
    pub dicts_bytes: u64,
    pub binaries_bytes: u64,
    pub backup_count: usize,
    pub doc_file_count: usize,
}

fn is_supported_doc_ext(ext: &str) -> bool {
    matches!(
        ext,
        "docx"
            | "doc"
            | "odt"
            | "rtf"
            | "txt"
            | "md"
            | "markdown"
            | "html"
            | "htm"
            | "dotx"
            | "ott"
            | "pdf"
    )
}

fn count_docs_in_dir(dir: &Path) -> usize {
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    entries
        .flatten()
        .filter(|e| {
            e.path()
                .extension()
                .and_then(|s| s.to_str())
                .map(|s| is_supported_doc_ext(&s.to_lowercase()))
                .unwrap_or(false)
        })
        .count()
}

fn dir_size_bytes(dir: &Path) -> (u64, usize) {
    let mut total: u64 = 0;
    let mut count: usize = 0;
    let Ok(entries) = fs::read_dir(dir) else {
        return (0, 0);
    };
    for ent in entries.flatten() {
        let p = ent.path();
        if p.is_dir() {
            let (sub_b, sub_c) = dir_size_bytes(&p);
            total += sub_b;
            count += sub_c;
        } else if let Ok(meta) = ent.metadata() {
            total += meta.len();
            count += 1;
        }
    }
    (total, count)
}

#[tauri::command]
fn drain_pending_opened_files() -> Vec<String> {
    let mtx = OPENED_FILES_QUEUE.get_or_init(|| Mutex::new(Vec::new()));
    if let Ok(mut q) = mtx.lock() {
        let drained = q.clone();
        q.clear();
        return drained;
    }
    Vec::new()
}

#[tauri::command]
fn register_macos_file_associations() -> Result<String, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut bundle_path: Option<PathBuf> = None;
    for anc in exe.ancestors() {
        if anc.extension().and_then(|s| s.to_str()) == Some("app") {
            bundle_path = Some(anc.to_path_buf());
            break;
        }
    }
    let Some(app_bundle) = bundle_path else {
        return Ok("File associations active inside NekoFolio.app bundle (Info.plist). Build/open the .app to register with macOS Finder Open With.".to_string());
    };
    let lsreg = PathBuf::from(
        "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister",
    );
    if !lsreg.exists() {
        return Err("macOS lsregister tool not found.".to_string());
    }
    let out = Command::new(&lsreg)
        .args(["-f"])
        .arg(&app_bundle)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).to_string());
    }
    Ok(format!(
        "Registered {} with macOS Finder Open With (.docx, .odt, .rtf, .txt, .md, .html, .dotx, .ott, .pdf).",
        app_bundle.display()
    ))
}

#[tauri::command]
async fn get_quick_access_folders() -> Result<Vec<QuickFolderInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let home = PathBuf::from(std::env::var("HOME").map_err(|e| e.to_string())?);
        let workspace = default_workspace_dir()?;
        let candidates = [
            ("workspace", "NekoFolio Workspace", workspace.join("documents")),
            ("desktop", "Desktop", home.join("Desktop")),
            ("documents", "Documents", home.join("Documents")),
            ("downloads", "Downloads", home.join("Downloads")),
            ("exports", "Exports", workspace.join("exports")),
        ];
        let mut out = Vec::new();
        for (id, label, path) in candidates {
            if !path.exists() && id == "workspace" {
                let _ = fs::create_dir_all(&path);
            }
            if path.exists() {
                out.push(QuickFolderInfo {
                    id: id.to_string(),
                    label: label.to_string(),
                    path: path.to_string_lossy().to_string(),
                    doc_count: count_docs_in_dir(&path),
                });
            }
        }
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn pick_folder_path() -> Result<Option<String>, String> {
    let script = "POSIX path of (choose folder with prompt \"Pin Quick Access Folder\")";
    let out = Command::new("/usr/bin/osascript")
        .args(["-e", script])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(None);
    }
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    Ok(if s.is_empty() { None } else { Some(s) })
}

#[tauri::command]
async fn list_folder_documents(dir_path: String) -> Result<Vec<DiskDocEntry>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = PathBuf::from(dir_path.trim());
        if !dir.exists() || !dir.is_dir() {
            return Ok(vec![]);
        }
        let mut out = Vec::new();
        for ent in fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
            let p = ent.path();
            if !p.is_file() {
                continue;
            }
            let ext = p
                .extension()
                .and_then(|s| s.to_str())
                .map(|s| s.to_lowercase())
                .unwrap_or_default();
            if !is_supported_doc_ext(&ext) {
                continue;
            }
            let name = p
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            if name.starts_with('.') || name.starts_with("~$") {
                continue;
            }
            let meta = ent.metadata().ok();
            let size_bytes = meta.as_ref().map(|m| m.len()).unwrap_or(0);
            let modified_ms = meta
                .and_then(|m| m.modified().ok())
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            out.push(DiskDocEntry {
                name,
                path: p.to_string_lossy().to_string(),
                ext,
                size_bytes,
                modified_ms,
            });
        }
        out.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms));
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

fn transform_case(stem: &str, mode: Option<&str>) -> String {
    match mode.unwrap_or("keep") {
        "lower" => stem.to_lowercase(),
        "upper" => stem.to_uppercase(),
        "kebab" => stem
            .split_whitespace()
            .collect::<Vec<_>>()
            .join("-")
            .to_lowercase(),
        "snake" => stem
            .split_whitespace()
            .collect::<Vec<_>>()
            .join("_")
            .to_lowercase(),
        "title" => stem
            .split_whitespace()
            .map(|w| {
                let mut ch = w.chars();
                match ch.next() {
                    None => String::new(),
                    Some(first) => {
                        first.to_uppercase().collect::<String>()
                            + &ch.as_str().to_lowercase()
                    }
                }
            })
            .collect::<Vec<_>>()
            .join(" "),
        _ => stem.to_string(),
    }
}

#[tauri::command]
fn batch_rename_disk_files(
    paths: Vec<String>,
    ops: BatchRenameOps,
) -> Result<Vec<RenameResultEntry>, String> {
    let mut results = Vec::new();
    let seq = ops.seq_start.unwrap_or(0);
    for (idx, raw_p) in paths.iter().enumerate() {
        let p = PathBuf::from(raw_p);
        if !p.exists() {
            results.push(RenameResultEntry {
                old_path: raw_p.clone(),
                new_path: raw_p.clone(),
                ok: false,
                error: Some("File not found".to_string()),
            });
            continue;
        }
        let stem_orig = p
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "document".to_string());
        let ext = p
            .extension()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_default();

        let mut stem = stem_orig.clone();
        if let Some(ref f) = ops.find {
            if !f.is_empty() {
                stem = stem.replace(f, ops.replace.as_deref().unwrap_or(""));
            }
        }
        stem = transform_case(&stem, ops.case_mode.as_deref());
        let prefix = ops.prefix.as_deref().unwrap_or("");
        let suffix = ops.suffix.as_deref().unwrap_or("");
        let seq_str = if seq > 0 {
            format!("_{:03}", seq + idx as u32)
        } else {
            String::new()
        };
        let sanitized: String = format!("{}{}{}{}", prefix, stem, suffix, seq_str)
            .chars()
            .map(|c| if matches!(c, '/' | ':' | '\0') { '_' } else { c })
            .collect();
        let new_name = if ext.is_empty() {
            sanitized
        } else {
            format!("{}.{}", sanitized.trim(), ext)
        };
        let dest = p
            .parent()
            .map(|par| par.join(&new_name))
            .unwrap_or_else(|| PathBuf::from(&new_name));

        if dest == p {
            results.push(RenameResultEntry {
                old_path: raw_p.clone(),
                new_path: dest.to_string_lossy().to_string(),
                ok: true,
                error: None,
            });
            continue;
        }
        if dest.exists() {
            results.push(RenameResultEntry {
                old_path: raw_p.clone(),
                new_path: dest.to_string_lossy().to_string(),
                ok: false,
                error: Some("Target filename already exists".to_string()),
            });
            continue;
        }
        match fs::rename(&p, &dest) {
            Ok(_) => results.push(RenameResultEntry {
                old_path: raw_p.clone(),
                new_path: dest.to_string_lossy().to_string(),
                ok: true,
                error: None,
            }),
            Err(e) => results.push(RenameResultEntry {
                old_path: raw_p.clone(),
                new_path: dest.to_string_lossy().to_string(),
                ok: false,
                error: Some(e.to_string()),
            }),
        }
    }
    Ok(results)
}

#[tauri::command]
fn export_project_doc_to_file(
    doc_html: String,
    doc_markdown: String,
    docx_base64: Option<String>,
    title: String,
    target_format: String,
    output_dir: String,
) -> Result<String, String> {
    let base = default_workspace_dir()?;
    let target_folder = if output_dir.trim().is_empty() {
        base.join("exports")
    } else {
        PathBuf::from(output_dir.trim())
    };
    fs::create_dir_all(&target_folder).map_err(|e| e.to_string())?;

    let fmt = target_format.trim().trim_start_matches('.').to_lowercase();
    let stem: String = title
        .replace(
            |c: char| {
                matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control()
            },
            "_",
        )
        .trim()
        .to_string();
    let final_stem = if stem.is_empty() {
        "Untitled".to_string()
    } else {
        stem
    };
    let out_path = target_folder.join(format!("{}.{}", final_stem, fmt));

    if fmt == "md" {
        fs::write(&out_path, doc_markdown).map_err(|e| e.to_string())?;
        return Ok(out_path.to_string_lossy().to_string());
    }
    if fmt == "html" || fmt == "htm" {
        let full = format!(
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>{}</title></head><body>{}</body></html>",
            title, doc_html
        );
        fs::write(&out_path, full).map_err(|e| e.to_string())?;
        return Ok(out_path.to_string_lossy().to_string());
    }
    if fmt == "txt" {
        let plain = doc_markdown
            .lines()
            .map(|l| l.trim_start_matches('#').trim())
            .collect::<Vec<_>>()
            .join("\n");
        fs::write(&out_path, plain).map_err(|e| e.to_string())?;
        return Ok(out_path.to_string_lossy().to_string());
    }

    if (fmt == "docx" || fmt == "dotx") && docx_base64.is_some() {
        let b64 = docx_base64.unwrap();
        let bytes = decode_base64(&b64)?;
        fs::write(&out_path, bytes).map_err(|e| e.to_string())?;
        return Ok(out_path.to_string_lossy().to_string());
    }

    // Use a temporary source DOCX/HTML for wordcraft-cli / pandoc conversion
    let tmp_in = if let Some(b64) = docx_base64 {
        let bytes = decode_base64(&b64)?;
        let p = base.join("_batch_src.docx");
        fs::write(&p, bytes).map_err(|e| e.to_string())?;
        p
    } else {
        let p = base.join("_batch_src.html");
        let full = format!(
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>{}</title></head><body>{}</body></html>",
            title, doc_html
        );
        fs::write(&p, full).map_err(|e| e.to_string())?;
        p
    };

    // For templates (.dotx / .ott), wordcraft writes standard docx/odt cleanly then renames
    let conv_ext = match fmt.as_str() {
        "dotx" => "docx",
        "ott" => "odt",
        other => other,
    };
    let tmp_conv = base.join(format!("_batch_out.{}", conv_ext));
    let mut converted_ok = false;

    if let Some(wc_bin) = resolve_bin("wordcraft-cli") {
        if let Ok(o) = Command::new(&wc_bin)
            .arg("convert")
            .arg(&tmp_in)
            .arg(&tmp_conv)
            .output()
        {
            if o.status.success() && tmp_conv.exists() {
                converted_ok = true;
            }
        }
    }
    if !converted_ok {
        if let Some(pd_bin) = resolve_bin("pandoc") {
            if let Ok(o) = Command::new(&pd_bin)
                .arg(&tmp_in)
                .arg("-o")
                .arg(&tmp_conv)
                .output()
            {
                if o.status.success() && tmp_conv.exists() {
                    converted_ok = true;
                }
            }
        }
    }
    if !converted_ok && fmt == "rtf" {
        if let Ok(o) = Command::new("/usr/bin/textutil")
            .args(["-format", "html", "-convert", "rtf", "-output"])
            .arg(&tmp_conv)
            .arg(&tmp_in)
            .output()
        {
            if o.status.success() && tmp_conv.exists() {
                converted_ok = true;
            }
        }
    }
    let _ = fs::remove_file(&tmp_in);

    if converted_ok && tmp_conv.exists() {
        let data = fs::read(&tmp_conv).map_err(|e| e.to_string())?;
        let _ = fs::remove_file(&tmp_conv);
        fs::write(&out_path, data).map_err(|e| e.to_string())?;
        return Ok(out_path.to_string_lossy().to_string());
    }
    let _ = fs::remove_file(&tmp_conv);
    Err(format!("Could not export {} to .{}", title, fmt))
}

#[tauri::command]
fn save_formatted_document_file(
    doc_html: String,
    doc_markdown: String,
    docx_base64: Option<String>,
    format: String,
    default_name: String,
    target_path: Option<String>,
) -> Result<Option<String>, String> {
    let ext = format.trim().trim_start_matches('.').to_lowercase();
    let clean = default_name
        .replace('"', "")
        .trim()
        .trim_end_matches(&format!(".{}", ext))
        .to_string();

    let mut dest = if let Some(tp) = target_path.filter(|s| !s.trim().is_empty()) {
        tp.trim().to_string()
    } else {
        let final_name = if clean.is_empty() {
            format!("Untitled Document.{}", ext)
        } else {
            format!("{}.{}", clean, ext)
        };
        let script = format!(
            "POSIX path of (choose file name with prompt \"Save Document (.{})\" default name \"{}\")",
            ext, final_name
        );
        let out = Command::new("/usr/bin/osascript")
            .args(["-e", &script])
            .output()
            .map_err(|e| e.to_string())?;
        if !out.status.success() {
            return Ok(None);
        }
        String::from_utf8_lossy(&out.stdout).trim().to_string()
    };

    if dest.is_empty() {
        return Ok(None);
    }
    if !dest.to_lowercase().ends_with(&format!(".{}", ext)) {
        dest.push_str(&format!(".{}", ext));
    }
    let dest_path = PathBuf::from(&dest);
    let parent = dest_path
        .parent()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();
    let stem = dest_path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or(clean);
    let exported = export_project_doc_to_file(doc_html, doc_markdown, docx_base64, stem, ext, parent)?;
    Ok(Some(exported))
}

#[tauri::command]
async fn fetch_url_document(url: String) -> Result<FetchedUrlDoc, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let trimmed = url.trim().to_string();
        if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
            return Err("URL must begin with http:// or https://".to_string());
        }
        let out = Command::new("/usr/bin/curl")
            .args([
                "-L",
                "--max-time",
                "12",
                "--max-filesize",
                "5242880",
                "-sS",
                "-A",
                "NekoFolio/0.1",
                &trimmed,
            ])
            .output()
            .map_err(|e| format!("Failed to fetch URL: {}", e))?;
        if !out.status.success() {
            return Err(format!(
                "Network request failed: {}",
                String::from_utf8_lossy(&out.stderr).trim()
            ));
        }
        let raw = String::from_utf8_lossy(&out.stdout).to_string();
        let lower = raw.to_lowercase();
        let title = if let (Some(ts), Some(te)) = (lower.find("<title>"), lower.find("</title>")) {
            if te > ts + 7 {
                raw[ts + 7..te].trim().to_string()
            } else {
                "Imported Web Page".to_string()
            }
        } else {
            "Imported Web Page".to_string()
        };
        let body = extract_html_body(&raw);
        Ok(FetchedUrlDoc {
            url: trimmed,
            title,
            html: body,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_storage_overview() -> Result<StorageOverviewInfo, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = default_workspace_dir()?;
        let project_bytes = fs::metadata(base.join("project.json"))
            .map(|m| m.len())
            .unwrap_or(0);
        let (manuscript_bytes, _) = dir_size_bytes(&base.join("manuscript"));
        let (documents_bytes, doc_file_count) = dir_size_bytes(&base.join("documents"));
        let (backups_bytes, backup_count) = dir_size_bytes(&base.join("backups"));
        let (exports_bytes, _) = dir_size_bytes(&base.join("exports"));
        let dicts_bytes = resolve_dicts_dir()
            .map(|d| dir_size_bytes(&d).0)
            .unwrap_or(0);
        let binaries_bytes = RESOURCE_DIR
            .get()
            .map(|r| dir_size_bytes(&r.join("resources").join("bin")).0.max(dir_size_bytes(&r.join("bin")).0))
            .unwrap_or_else(|| dir_size_bytes(&PathBuf::from("src-tauri/resources/bin")).0);

        Ok(StorageOverviewInfo {
            workspace_path: base.to_string_lossy().to_string(),
            project_bytes,
            manuscript_bytes,
            documents_bytes,
            backups_bytes,
            exports_bytes,
            dicts_bytes,
            binaries_bytes,
            backup_count,
            doc_file_count,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn prune_old_backups(keep_latest: usize) -> Result<usize, String> {
    let base = default_workspace_dir()?;
    let dir = base.join("backups");
    if !dir.exists() {
        return Ok(0);
    }
    let mut files: Vec<String> = fs::read_dir(&dir)
        .map_err(|e| e.to_string())?
        .flatten()
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|n| n.starts_with("backup-") && n.ends_with(".json"))
        .collect();
    files.sort();
    let mut removed = 0usize;
    if files.len() > keep_latest {
        for old in &files[0..(files.len() - keep_latest)] {
            if fs::remove_file(dir.join(old)).is_ok() {
                removed += 1;
            }
        }
    }
    Ok(removed)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .setup(|app| {
            if let Ok(dir) = app.path().resource_dir() {
                let _ = RESOURCE_DIR.set(dir);
            }
            let args: Vec<String> = std::env::args()
                .skip(1)
                .filter(|a| !a.starts_with('-') && Path::new(a).exists())
                .collect();
            if !args.is_empty() {
                queue_opened_files(&args);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            check_system_tools,
            get_workspace_path,
            read_manuscript_file,
            write_manuscript_file,
            export_with_pandoc,
            export_pdf_with_typst,
            save_document_as,
            export_base64_to_exports,
            save_base64_as,
            open_file_native,
            git_snapshot,
            run_tesseract_ocr,
            ensure_ollama_running,
            ollama_api_request,
            ollama_pull_model,
            ollama_cancel_pull,
            dictate_capabilities,
            start_native_dictation,
            stop_native_dictation,
            run_builtin_local_ai,
            get_dictionary_status,
            lookup_dictionary,
            lookup_synonyms,
            lookup_wordnet_synonyms_batch,
            run_offline_paraphrase_neural,
            list_system_fonts,
            list_offline_voices,
            speak_text,
            stop_speaking,
            list_git_history,
            reveal_in_finder,
            pick_and_import_document,
            import_document_by_path,
            save_docx_bytes,
            pick_save_docx_path,
            wordcraft_doc_info,
            wordcraft_render_page_png,
            register_docx_for_onlyoffice,
            create_backup_snapshot,
            list_backup_snapshots,
            restore_backup_snapshot,
            write_recovery_snapshot,
            read_recovery_snapshot,
            clear_recovery_snapshot,
            pick_multiple_files,
            pick_output_folder,
            batch_convert_files,
            drain_pending_opened_files,
            register_macos_file_associations,
            get_quick_access_folders,
            pick_folder_path,
            list_folder_documents,
            batch_rename_disk_files,
            export_project_doc_to_file,
            save_formatted_document_file,
            fetch_url_document,
            get_storage_overview,
            prune_old_backups
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app_handle, _event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            let mut paths = Vec::new();
            for u in urls {
                if let Ok(p) = u.to_file_path() {
                    paths.push(p.to_string_lossy().to_string());
                }
            }
            if !paths.is_empty() {
                queue_opened_files(&paths);
                let _ = _app_handle.emit("inkwell-open-files", paths);
                if let Some(win) = _app_handle.get_webview_window("main") {
                    let _ = win.set_focus();
                }
            }
        }
    });
}
