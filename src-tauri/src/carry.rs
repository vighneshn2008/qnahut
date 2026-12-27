//! Brings over what the Electron version of QNAHUT kept on this computer: the quizzes saved in
//! the app, its settings, and the list of quiz files. Both apps keep them the way Chromium
//! does and use the same address, so on Windows a copy is enough. A Mac's own browser keeps
//! things in another way: there `old/read.js` reads them, and the page saves them again. The
//! originals are never touched.

use std::fs;
use std::io::Result;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use tauri::ipc::Response;
use tauri::AppHandle;

use crate::{server, windows};

/// Kept beside the pages' data once the page has saved everything.
const DONE: &str = "brought-over";
const KEPT_BY_THE_PAGES: [&str; 2] = ["IndexedDB", "Local Storage"];

fn copy_folder(from: &Path, to: &Path) -> Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_folder(&entry.path(), &target)?;
        } else if entry.file_name() != "LOCK" {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

fn old_data() -> Option<PathBuf> {
    std::env::var_os("QNAHUT_ELECTRON_DATA")
        .map(PathBuf::from)
        .or_else(|| {
            let kept = if cfg!(windows) {
                PathBuf::from(std::env::var_os("APPDATA")?)
            } else {
                PathBuf::from(std::env::var_os("HOME")?).join("Library/Application Support")
            };
            Some(kept.join("qnahut"))
        })
        .filter(|folder| folder.join("IndexedDB").is_dir())
}

#[derive(Clone, Copy, Deserialize)]
pub struct Bounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// Where the Electron version last had its window.
#[derive(Clone, Copy, Deserialize)]
pub struct Place {
    pub bounds: Bounds,
    pub maximized: bool,
}

/// Whether the page has to save the old things itself. `QNAHUT_CARRY` tries that on Windows.
fn is_for_page() -> bool {
    !cfg!(windows) || std::env::var_os("QNAHUT_CARRY").is_some()
}

fn copy_rest(old: &Path, data: &Path) -> Option<Place> {
    let _ = fs::copy(old.join("quiz-files.json"), data.join("quiz-files.json"));
    serde_json::from_str(&fs::read_to_string(old.join("window.json")).ok()?).ok()
}

/// Only for the very first start, before any window opens.
pub fn bring_over(data: &Path) -> Option<Place> {
    if is_for_page() {
        if data.join(DONE).exists() {
            return None;
        }
        return copy_rest(&old_data()?, data);
    }
    let profile = data.join("EBWebView").join("Default");
    if profile.exists() {
        return None;
    }
    let old = old_data()?;
    // Everything or nothing: put together beside it first, then moved into place.
    let draft = data.join("bringing-over");
    let _ = fs::remove_dir_all(&draft);
    let is_copied = KEPT_BY_THE_PAGES
        .iter()
        .filter(|name| old.join(name).is_dir())
        .try_for_each(|name| copy_folder(&old.join(name), &draft.join(name)))
        .and_then(|()| fs::create_dir_all(data.join("EBWebView")))
        .and_then(|()| fs::rename(&draft, &profile));
    if is_copied.is_err() {
        let _ = fs::remove_dir_all(&draft);
        return None;
    }
    copy_rest(&old, data)
}

fn read_old(data: &Path) -> Option<Vec<u8>> {
    if !is_for_page() || data.join(DONE).exists() {
        return None;
    }
    let Some(old) = old_data() else {
        // Nothing to bring over, also not later.
        let _ = fs::write(data.join(DONE), "");
        return None;
    };
    let draft = data.join("bringing-over");
    let done = server::node("old.cjs")
        .ok()?
        .arg(old)
        .arg(server::port().to_string())
        .arg(&draft)
        .status();
    let bytes = done.ok().filter(|status| status.success());
    let bytes = bytes.and_then(|_| fs::read(&draft).ok());
    let _ = fs::remove_file(&draft);
    bytes
}

/// Everything the old version's pages saved, or nothing. See `pack` in old/read.js.
#[tauri::command(async)]
pub fn carry_take(app: AppHandle) -> Response {
    Response::new(read_old(&windows::data(&app)).unwrap_or_default())
}

#[tauri::command(async)]
pub fn carry_done(app: AppHandle) {
    let _ = fs::write(windows::data(&app).join(DONE), "");
}
