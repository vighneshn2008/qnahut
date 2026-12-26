//! Quiz files. The page can only write to files the person picked or opened, and only read
//! files that can be a quiz. See electron/files.cjs.

use std::collections::VecDeque;
use std::fs;
use std::io::{Error, ErrorKind};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, UNIX_EPOCH};

use percent_encoding::percent_decode_str;
use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

const REMEMBERED: usize = 200;

#[derive(Clone, Serialize)]
pub struct Link {
    path: String,
    name: String,
}

/// The files the page may write to, also after a restart.
pub struct Allowed {
    list_file: PathBuf,
    files: Mutex<VecDeque<String>>,
}

impl Allowed {
    pub fn load(data: &Path) -> Self {
        let list_file = data.join("quiz-files.json");
        let files = fs::read_to_string(&list_file)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        Self {
            list_file,
            files: Mutex::new(files),
        }
    }

    fn add(&self, file: &str) {
        let mut files = self.files.lock().unwrap();
        files.retain(|known| known != file);
        files.push_back(file.to_string());
        while files.len() > REMEMBERED {
            files.pop_front();
        }
        if let Ok(text) = serde_json::to_string(&*files) {
            let _ = fs::write(&self.list_file, text);
        }
    }

    fn has(&self, file: &str) -> bool {
        self.files.lock().unwrap().iter().any(|known| known == file)
    }
}

fn is_quiz_file(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            ["qnahut", "zip", "json"].contains(&extension.to_lowercase().as_str())
        })
}

/// The quiz file a program was started with, if any.
pub fn in_arguments(arguments: &[String]) -> Option<PathBuf> {
    arguments
        .iter()
        .skip(1)
        .find(|argument| argument.to_lowercase().ends_with(".qnahut") && !argument.starts_with('-'))
        .map(PathBuf::from)
}

pub fn link_to(file: &Path) -> Link {
    let path = std::path::absolute(file).unwrap_or_else(|_| file.to_path_buf());
    Link {
        name: path
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default(),
        path: path.to_string_lossy().into_owned(),
    }
}

fn allow(app: &AppHandle, file: &Path) -> Link {
    let link = link_to(file);
    app.state::<Allowed>().add(&link.path);
    link
}

/// Turns Windows' errors into words.
fn explain(error: Error) -> String {
    match (error.raw_os_error(), error.kind()) {
        (Some(32 | 33), _) => "The file is open in another program.".into(),
        (Some(39 | 112), _) => "The disk is full.".into(),
        (Some(19), _) => "That disk can’t be written to.".into(),
        (_, ErrorKind::NotFound) => "The file or its folder was moved or deleted.".into(),
        (_, ErrorKind::PermissionDenied) => {
            "Windows didn’t allow it. The file may be open in another program.".into()
        }
        _ => error.to_string(),
    }
}

/// When the file last changed, in the milliseconds JavaScript counts in.
fn changed_at(file: &Path) -> Result<f64, Error> {
    let since = fs::metadata(file)?
        .modified()?
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    Ok(since.as_secs() as f64 * 1000.0 + f64::from(since.subsec_nanos()) / 1e6)
}

/// Writes beside the file and swaps, so a power cut never leaves half a quiz.
fn write_safely(file: &Path, bytes: &[u8]) -> Result<f64, Error> {
    let mut draft = file.as_os_str().to_owned();
    draft.push(format!(".{}.saving", std::process::id()));
    let draft = PathBuf::from(draft);
    fs::write(&draft, bytes)?;
    // Virus scanners and cloud folders can hold a file for a moment.
    let mut attempt = 0;
    while let Err(error) = fs::rename(&draft, file) {
        if attempt >= 6 {
            let _ = fs::remove_file(&draft);
            return Err(error);
        }
        attempt += 1;
        thread::sleep(Duration::from_millis(150 * attempt));
    }
    changed_at(file)
}

#[tauri::command(async)]
pub fn files_pick_open(app: AppHandle, window: WebviewWindow) -> Option<Link> {
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Open a quiz")
        .add_filter("Quizzes", &["qnahut", "zip", "json"])
        .blocking_pick_file()?;
    Some(allow(&app, &picked.into_path().ok()?))
}

#[tauri::command(async)]
pub fn files_pick_save(app: AppHandle, window: WebviewWindow, name: String) -> Option<Link> {
    let name = Path::new(&name).file_name()?.to_string_lossy().into_owned();
    let mut dialog = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Save quiz")
        .set_file_name(name)
        .add_filter("QNAHUT quiz", &["qnahut"]);
    if let Ok(documents) = app.path().document_dir() {
        dialog = dialog.set_directory(documents);
    }
    let picked = dialog.blocking_save_file()?;
    Some(allow(&app, &picked.into_path().ok()?))
}

#[tauri::command(async)]
pub fn files_read(app: AppHandle, path: PathBuf) -> Result<Response, String> {
    if !is_quiz_file(&path) {
        return Err("That is not a QNAHUT quiz.".into());
    }
    let bytes = fs::read(&path).map_err(explain)?;
    allow(&app, &path);
    Ok(Response::new(bytes))
}

#[tauri::command(async)]
pub fn files_write(app: AppHandle, request: Request<'_>) -> Result<f64, String> {
    let path = request
        .headers()
        .get("path")
        .and_then(|path| path.to_str().ok())
        .and_then(|path| percent_decode_str(path).decode_utf8().ok())
        .ok_or("Choose where to save first.")?;
    let link = link_to(Path::new(&*path));
    if !app.state::<Allowed>().has(&link.path) {
        return Err("Choose where to save first.".into());
    }
    let file = Path::new(&link.path);
    match request.body() {
        InvokeBody::Raw(bytes) => write_safely(file, bytes).map_err(explain),
        // When the quick way is blocked, the bytes come as a list of numbers.
        InvokeBody::Json(value) => {
            let bytes: Vec<u8> =
                serde_json::from_value(value.clone()).map_err(|error| error.to_string())?;
            write_safely(file, &bytes).map_err(explain)
        }
    }
}

#[tauri::command(async)]
pub fn files_modified(path: PathBuf) -> Result<f64, String> {
    changed_at(&path).map_err(explain)
}

#[tauri::command(async)]
pub fn files_show(app: AppHandle, path: PathBuf) {
    if is_quiz_file(&path) {
        let _ = app.opener().reveal_item_in_dir(link_to(&path).path);
    }
}
