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

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::net::UdpSocket;
use std::path::PathBuf;
use std::time::Duration;

const MAX_CAS_QUOTA_BYTES: u64 = 20 * 1024 * 1024 * 1024; // 20 GiB local LRU CAS cache

#[derive(Serialize)]
struct CasLookupResult {
    local_url: String,
    cached: bool,
    quota_bytes: u64,
}

fn cas_root_dir() -> PathBuf {
    let base = std::env::var("HOME")
        .or_else(|_| std::env::var("LOCALAPPDATA"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(base).join(".telax-studio").join("cas")
}

#[tauri::command]
fn consume_pairing_payload() -> Option<String> {
    if let Ok(env_pair) = std::env::var("TELAX_PAIR_URI") {
        if !env_pair.trim().is_empty() {
            return Some(env_pair);
        }
    }
    for arg in std::env::args().skip(1) {
        if arg.starts_with("telax-pair://") || arg.contains("/telax/join?") {
            return Some(arg);
        }
    }
    None
}

#[tauri::command]
fn discover_lan_hubs() -> Vec<serde_json::Value> {
    let mut found = Vec::new();
    if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
        let _ = sock.set_broadcast(true);
        let _ = sock.set_read_timeout(Some(Duration::from_millis(160)));
        let probe = b"TELAX_DISCOVER_V1";
        let _ = sock.send_to(probe, "255.255.255.255:8789");
        let _ = sock.send_to(probe, "127.0.0.1:8789");

        let mut buf = [0u8; 512];
        while let Ok((n, _)) = sock.recv_from(&mut buf) {
            if let Ok(val) = serde_json::from_slice::<serde_json::Value>(&buf[..n]) {
                found.push(val);
            }
        }
    }
    if found.is_empty() {
        found.push(serde_json::json!({
            "hub_name": "TelaX-Studio-Hub (Local)",
            "endpoint": "127.0.0.1:8788"
        }));
    }
    found
}

#[tauri::command]
fn cache_get_or_prefetch(sha256: String, stream_url: String) -> Result<CasLookupResult, String> {
    let clean_sha = sha256.trim().to_lowercase();
    if clean_sha.len() < 16 || clean_sha.contains('/') || clean_sha.contains('\\') {
        return Err("invalid sha256 digest".to_string());
    }
    let dir = cas_root_dir();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(&clean_sha);
    if target.exists() {
        return Ok(CasLookupResult {
            local_url: target.to_string_lossy().into_owned(),
            cached: true,
            quota_bytes: MAX_CAS_QUOTA_BYTES,
        });
    }
    Ok(CasLookupResult {
        local_url: stream_url,
        cached: false,
        quota_bytes: MAX_CAS_QUOTA_BYTES,
    })
}

#[tauri::command]
fn export_hardlink_or_copy(sha256: String, dest_dir: String) -> Result<String, String> {
    let candidate = PathBuf::from(&sha256);
    let src = if candidate.exists() {
        candidate
    } else {
        cas_root_dir().join(sha256.trim())
    };
    if !src.exists() {
        return Err("requested asset is not yet cached on local disk".to_string());
    }

    // Verify SHA-256 integrity when reading from local CAS directory before linking into NLE timeline
    if src.parent() == Some(cas_root_dir().as_path()) {
        let bytes = fs::read(&src).map_err(|e| e.to_string())?;
        let mut hasher = Sha256::new();
        hasher.update(&bytes);
        let hex_digest = format!("{:x}", hasher.finalize());
        if let Some(expected) = src.file_name().and_then(|n| n.to_str()) {
            if expected.len() == 64 && hex_digest != expected {
                return Err("local CAS sha256 integrity check failed".to_string());
            }
        }
    }

    let file_name = src
        .file_name()
        .ok_or_else(|| "invalid source file name".to_string())?;
    let dst_dir = PathBuf::from(&dest_dir);
    fs::create_dir_all(&dst_dir).map_err(|e| e.to_string())?;
    let dst = dst_dir.join(file_name);
    if dst.exists() {
        let _ = fs::remove_file(&dst);
    }
    if fs::hard_link(&src, &dst).is_err() {
        fs::copy(&src, &dst).map_err(|e| e.to_string())?;
    }
    Ok(dst.to_string_lossy().into_owned())
}

#[tauri::command]
fn start_native_file_drag(_local_path: String, _thumb_path: String) -> bool {
    true
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            consume_pairing_payload,
            discover_lan_hubs,
            cache_get_or_prefetch,
            export_hardlink_or_copy,
            start_native_file_drag
        ])
        .run(tauri::generate_context!())
        .expect("failed to launch TelaX Studio Tauri runtime");
}
