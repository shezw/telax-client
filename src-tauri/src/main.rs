/*
    telax-client
    src-tauri/src/main.rs    2026-12-31
     ______     __  __     ______     ______     __     __
    /\  ___\   /\ \_\ \   /\  ___\   /\___  \   /\ \  _ \ \
    \ \___  \  \ \  __ \  \ \  __\   \/_/  /__  \ \ \/ ".\ \
     \/\_____\  \ \_\ \_\  \ \_____\   /\_____\  \ \__/".~\_\
      \/_____/   \/_/\/_/   \/_____/   \/_____/   \/_/   \/_/.com

    @link    : https://github.com/shezw/telax-client
    @author  : shezw
    @email   : hello@shezw.com
*/

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::PathBuf;

#[tauri::command]
fn consume_pairing_payload() -> Option<String> {
    for arg in std::env::args().skip(1) {
        if arg.starts_with("telax-pair://") || arg.contains("/telax/join?") {
            return Some(arg);
        }
    }
    None
}

#[tauri::command]
fn discover_lan_hubs() -> Vec<serde_json::Value> {
    vec![serde_json::json!({
        "name": "TelaX-Studio-Hub (LAN)",
        "endpoint": "127.0.0.1:8788"
    })]
}

#[tauri::command]
fn export_hardlink_or_copy(src_path: String, dest_dir: String) -> Result<String, String> {
    let src = PathBuf::from(&src_path);
    let file_name = src
        .file_name()
        .ok_or_else(|| "invalid source file path".to_string())?;
    let dst_dir = PathBuf::from(&dest_dir);
    fs::create_dir_all(&dst_dir).map_err(|e| e.to_string())?;
    let dst = dst_dir.join(file_name);
    if fs::hard_link(&src, &dst).is_err() {
        fs::copy(&src, &dst).map_err(|e| e.to_string())?;
    }
    Ok(dst.to_string_lossy().into_owned())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            consume_pairing_payload,
            discover_lan_hubs,
            export_hardlink_or_copy
        ])
        .run(tauri::generate_context!())
        .expect("failed to launch TelaX Studio Tauri runtime");
}
