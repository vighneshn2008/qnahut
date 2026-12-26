//! During a quiz the computer and the projector stay awake.

use tauri::AppHandle;

#[cfg(windows)]
pub fn keep(app: &AppHandle, is_on: bool) {
    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }
    const CONTINUOUS: u32 = 0x8000_0000;
    const SYSTEM_AND_DISPLAY: u32 = 0x1 | 0x2;
    let flags = CONTINUOUS | if is_on { SYSTEM_AND_DISPLAY } else { 0 };
    // Windows forgets it when the thread that asked is gone, so the main one asks.
    let _ = app.run_on_main_thread(move || {
        unsafe { SetThreadExecutionState(flags) };
    });
}

/// A Mac has a small program for it, which stops by itself when QNAHUT is gone.
#[cfg(target_os = "macos")]
pub fn keep(_app: &AppHandle, is_on: bool) {
    use std::process::{Child, Command};
    use std::sync::Mutex;
    static CAFFEINATE: Mutex<Option<Child>> = Mutex::new(None);

    let mut running = CAFFEINATE.lock().unwrap();
    if let Some(mut child) = running.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
    if is_on {
        *running = Command::new("caffeinate")
            .args(["-d", "-i", "-w", &std::process::id().to_string()])
            .spawn()
            .ok();
    }
}

#[cfg(not(any(windows, target_os = "macos")))]
pub fn keep(_app: &AppHandle, _is_on: bool) {}
