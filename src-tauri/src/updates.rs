//! New versions, from the releases on GitHub. QNAHUT only looks while no quiz is open, only
//! downloads when asked, and works the same without internet. See electron/updates.cjs.
//!
//! An update is only taken if it was signed with the key that belongs to `pubkey` in the
//! build settings, so nobody else can hand one out.

use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::{server, windows};

const LOOK_AFTER: Duration = Duration::from_secs(4);
const LOOK_AGAIN: Duration = Duration::from_secs(6 * 60 * 60);

/// What the page shows, see UpdateNotice.jsx.
#[derive(Clone, Serialize)]
pub struct Status {
    state: &'static str,
    version: Option<String>,
    percent: Option<u64>,
}

pub struct Updates {
    status: Mutex<Status>,
    found: Mutex<Option<Update>>,
    /// The installer, once it is downloaded and its signature is right.
    ready: Mutex<Option<Vec<u8>>>,
}

fn tell(app: &AppHandle, state: &'static str, version: &str, percent: Option<u64>) {
    let status = Status {
        state,
        version: Some(version.to_string()),
        percent,
    };
    *app.state::<Updates>().status.lock().unwrap() = status.clone();
    windows::tell(app, "desk", "updates:status", status);
}

async fn look(app: &AppHandle) -> Result<Option<Update>, Box<dyn std::error::Error>> {
    let mut builder = app.updater_builder();
    // For tests. An update from there still needs the right signature.
    if let Ok(address) = std::env::var("QNAHUT_UPDATE_URL") {
        builder = builder.endpoints(vec![address.parse()?])?;
    }
    // Windows can't replace the server while it runs.
    let handle = app.clone();
    let updater = builder
        .on_before_exit(move || {
            server::stop(&handle);
            handle.cleanup_before_exit();
        })
        .build()?;
    Ok(updater.check().await?)
}

pub fn start(app: &AppHandle) {
    app.manage(Updates {
        status: Mutex::new(Status {
            state: "none",
            version: None,
            percent: None,
        }),
        found: Mutex::new(None),
        ready: Mutex::new(None),
    });
    let app = app.clone();
    thread::spawn(move || {
        thread::sleep(LOOK_AFTER);
        loop {
            let is_new = app.state::<Updates>().found.lock().unwrap().is_none();
            if is_new && !windows::is_quiz_open(&app) {
                match tauri::async_runtime::block_on(look(&app)) {
                    Ok(Some(update)) => {
                        let version = update.version.clone();
                        *app.state::<Updates>().found.lock().unwrap() = Some(update);
                        tell(&app, "available", &version, None);
                    }
                    Ok(None) => {}
                    // Being offline is normal at a quiz.
                    Err(error) => eprintln!("Update: {error}"),
                }
            }
            thread::sleep(LOOK_AGAIN);
        }
    });
}

#[tauri::command(async)]
pub fn update_status(app: AppHandle) -> Status {
    app.state::<Updates>().status.lock().unwrap().clone()
}

#[tauri::command]
pub async fn update_download(app: AppHandle) {
    let updates = app.state::<Updates>();
    let Some(update) = updates.found.lock().unwrap().clone() else {
        return;
    };
    let version = update.version.clone();
    {
        // A second click must not start a second download.
        let status = updates.status.lock().unwrap();
        if matches!(status.state, "downloading" | "ready") {
            return;
        }
    }
    tell(&app, "downloading", &version, Some(0));
    let mut received = 0;
    let mut shown = 0;
    let result = update
        .download(
            |length, total| {
                received += length as u64;
                let percent = total.map_or(0, |total| received * 100 / total.max(1)).min(100);
                if percent > shown {
                    shown = percent;
                    tell(&app, "downloading", &version, Some(percent));
                }
            },
            || {},
        )
        .await;
    match result {
        Ok(installer) => {
            *updates.ready.lock().unwrap() = Some(installer);
            tell(&app, "ready", &version, None);
        }
        Err(error) => {
            eprintln!("Update: {error}");
            tell(&app, "failed", &version, None);
        }
    }
}

fn take_ready(app: &AppHandle) -> Option<(Update, Vec<u8>)> {
    let updates = app.try_state::<Updates>()?;
    let installer = updates.ready.lock().unwrap().take()?;
    let update = updates.found.lock().unwrap().clone()?;
    Some((update, installer))
}

#[tauri::command(async)]
pub fn update_install(app: AppHandle) {
    if windows::is_quiz_open(&app) {
        return;
    }
    let Some((update, installer)) = take_ready(&app) else {
        return;
    };
    // On Windows this ends the app itself, and the installer opens it again.
    match update.install(installer) {
        Ok(()) => app.restart(),
        Err(error) => {
            eprintln!("Update: {error}");
            tell(&app, "failed", &update.version, None);
        }
    }
}

/// An update that was downloaded but not asked for yet goes in when the app closes.
pub fn install_on_exit(app: &AppHandle) {
    let Some((update, installer)) = take_ready(app) else {
        return;
    };
    let result = put_in_quietly(app, &update, installer);
    if let Err(error) = result {
        eprintln!("Update: {error}");
    }
}

#[cfg(windows)]
fn put_in_quietly(
    app: &AppHandle,
    _update: &Update,
    installer: Vec<u8>,
) -> Result<(), Box<dyn std::error::Error>> {
    let folder = folder(app);
    std::fs::create_dir_all(&folder)?;
    let file = folder.join("setup.exe");
    std::fs::write(&file, installer)?;
    std::process::Command::new(file)
        .args(["/S", "/UPDATE"])
        .spawn()?;
    Ok(())
}

#[cfg(not(windows))]
fn put_in_quietly(
    _app: &AppHandle,
    update: &Update,
    installer: Vec<u8>,
) -> Result<(), Box<dyn std::error::Error>> {
    Ok(update.install(installer)?)
}

#[cfg(windows)]
fn folder(app: &AppHandle) -> std::path::PathBuf {
    windows::data(app).join("update")
}

/// Once a version runs, the installer that brought it is of no more use.
#[cfg(windows)]
pub fn drop_used_installer(app: &AppHandle) {
    let _ = std::fs::remove_dir_all(folder(app));
}

#[cfg(not(windows))]
pub fn drop_used_installer(_app: &AppHandle) {}
