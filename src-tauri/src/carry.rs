//! Brings over what the Electron version of QNAHUT kept on this computer: the quizzes saved in
//! the app, its settings, and the list of quiz files. Both apps keep them the way Chromium
//! does and use the same address, so a copy is enough. The originals are never touched.

use std::fs;
use std::io::Result;
use std::path::{Path, PathBuf};

use serde::Deserialize;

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
        .or_else(|| Some(PathBuf::from(std::env::var_os("APPDATA")?).join("qnahut")))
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

/// Only for the very first start, before any window opens. A Mac's own browser keeps things in
/// another way, so there only quizzes saved as files can move.
pub fn bring_over(data: &Path) -> Option<Place> {
    if !cfg!(windows) {
        return None;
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
    let _ = fs::copy(old.join("quiz-files.json"), data.join("quiz-files.json"));
    serde_json::from_str(&fs::read_to_string(old.join("window.json")).ok()?).ok()
}
