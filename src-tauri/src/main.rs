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
use std::fs::{self, OpenOptions};
use std::net::{SocketAddr, TcpStream, UdpSocket};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;
use tauri::Manager;

const MAX_CAS_QUOTA_BYTES: u64 = 20 * 1024 * 1024 * 1024; // 20 GiB local LRU CAS cache

#[derive(Serialize)]
struct CasLookupResult {
    local_url: String,
    cached: bool,
    quota_bytes: u64,
}

fn user_home_dir() -> PathBuf {
    let base = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .or_else(|_| std::env::var("LOCALAPPDATA"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(base)
}

fn cas_root_dir() -> PathBuf {
    user_home_dir().join(".telax-studio").join("cas")
}

fn is_tcp_port_open(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(180)).is_ok()
}

fn sibling_daemon_path(stem: &str) -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    let bin_name = if cfg!(target_os = "windows") {
        format!("{}.exe", stem)
    } else {
        stem.to_string()
    };
    let candidate = dir.join(bin_name);
    if candidate.exists() {
        Some(candidate)
    } else {
        None
    }
}

fn spawn_background_daemon(bin_path: &Path, args: &[&str], role_dir_name: &str, port: u16) {
    if is_tcp_port_open(port) {
        return;
    }
    let work_dir = user_home_dir().join(".telax").join(role_dir_name);
    let _ = fs::create_dir_all(&work_dir);
    let log_path = work_dir.join(format!("{}.log", role_dir_name));

    let mut cmd = Command::new(bin_path);
    cmd.args(args).current_dir(&work_dir).stdin(Stdio::null());

    if let Ok(log_file) = OpenOptions::new().create(true).append(true).open(&log_path) {
        if let Ok(err_file) = log_file.try_clone() {
            cmd.stdout(Stdio::from(log_file)).stderr(Stdio::from(err_file));
        }
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let _ = cmd.spawn();
    for _ in 0..30 {
        if is_tcp_port_open(port) {
            break;
        }
        std::thread::sleep(Duration::from_millis(110));
    }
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
    let mut seen = std::collections::HashSet::new();

    if is_tcp_port_open(8798) {
        seen.insert("127.0.0.1:8798".to_string());
        found.push(serde_json::json!({
            "hub_name": "本机 TelaX Hub",
            "endpoint": "127.0.0.1:8798"
        }));
    }

    if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
        let _ = sock.set_broadcast(true);
        let _ = sock.set_read_timeout(Some(Duration::from_millis(200)));
        let probe = b"TELAX_DISCOVER_V1";
        for target in [
            "255.255.255.255:8799",
            "127.0.0.1:8799",
            "255.255.255.255:8789",
            "127.0.0.1:8789",
        ] {
            let _ = sock.send_to(probe, target);
        }

        let mut buf = [0u8; 512];
        while let Ok((n, _)) = sock.recv_from(&mut buf) {
            if let Ok(val) = serde_json::from_slice::<serde_json::Value>(&buf[..n]) {
                if let Some(ep) = val.get("endpoint").and_then(|v| v.as_str()) {
                    if seen.insert(ep.to_string()) {
                        found.push(val);
                    }
                }
            }
        }
    }

    if found.is_empty() {
        found.push(serde_json::json!({
            "hub_name": "TelaX-Studio-Hub (默认 :8798)",
            "endpoint": "127.0.0.1:8798"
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
    // Support headless boot autostart invocation when packaged as a desktop bundle (--headless)
    if std::env::args().any(|a| a == "--headless") {
        if let Some(hub_bin) = sibling_daemon_path("telax-hub-daemon") {
            spawn_background_daemon(&hub_bin, &["serve", "--headless"], "hub", 8798);
            return;
        }
        if let Some(node_bin) = sibling_daemon_path("telax-node-daemon") {
            spawn_background_daemon(&node_bin, &["daemon", "--headless"], "node", 8791);
            return;
        }
    }

    tauri::Builder::default()
        .setup(|app| {
            if let Some(hub_bin) = sibling_daemon_path("telax-hub-daemon") {
                spawn_background_daemon(&hub_bin, &["serve", "--headless"], "hub", 8798);
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.set_title("TelaX Hub // 工作室主机服务端与设备配对控制台");
                    let _ = win.eval("window.location.replace('http://127.0.0.1:8798/console');");
                }
            } else if let Some(node_bin) = sibling_daemon_path("telax-node-daemon") {
                spawn_background_daemon(&node_bin, &["daemon", "--headless"], "node", 8791);
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.set_title("TelaX Node // 本机算力与局域网 P2P 节点控制台");
                    let _ = win.eval("window.location.replace('http://127.0.0.1:8791/');");
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            consume_pairing_payload,
            discover_lan_hubs,
            cache_get_or_prefetch,
            export_hardlink_or_copy,
            start_native_file_drag
        ])
        .run(tauri::generate_context!())
        .expect("failed to launch TelaX desktop runtime");
}
