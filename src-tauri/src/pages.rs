//! What only Windows' own browser (WebView2) can tell: that a page crashed or hangs, and where
//! a dropped file is kept.

use tauri::WebviewWindow;

#[cfg(not(windows))]
pub fn watch(_window: &WebviewWindow) {}

#[cfg(windows)]
pub fn watch(window: &WebviewWindow) {
    let page = window.clone();
    let _ = window.with_webview(move |webview| {
        if let Ok(core) = unsafe { webview.controller().CoreWebView2() } {
            on_windows::reload_after_crash(&core, page.clone());
            on_windows::tell_paths(&core, page);
        }
    });
}

#[cfg(windows)]
mod on_windows {
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;
    use std::thread;
    use std::time::{Duration, Instant};

    use tauri::{Manager, WebviewWindow};
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2, ICoreWebView2File, ICoreWebView2WebMessageReceivedEventArgs,
        ICoreWebView2WebMessageReceivedEventArgs2, COREWEBVIEW2_PROCESS_FAILED_KIND,
        COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE,
    };
    use webview2_com::{take_pwstr, ProcessFailedEventHandler, WebMessageReceivedEventHandler};
    use windows_core::{Interface, PWSTR};

    use crate::windows::tell;

    /// The quiz is kept on disk and by the server, so loading again picks it up.
    pub fn reload_after_crash(core: &ICoreWebView2, page: WebviewWindow) {
        let mut last_crash: Option<Instant> = None;
        let is_asking = Arc::new(AtomicBool::new(false));
        let handler = ProcessFailedEventHandler::create(Box::new(move |_sender, details| {
            let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
            if let Some(details) = details {
                unsafe { details.ProcessFailedKind(&mut kind)? };
            }
            if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
                page.app_handle().request_restart();
            } else if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
                let is_repeated = last_crash.is_some_and(|at| at.elapsed().as_secs() < 10);
                last_crash = Some(Instant::now());
                let page = page.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_millis(if is_repeated { 3000 } else { 100 }));
                    let _ = page.reload();
                });
            } else if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE
                && !is_asking.swap(true, Ordering::SeqCst)
            {
                ask_to_reload(&page, is_asking.clone());
            }
            Ok(())
        }));
        let mut token = 0i64;
        let _ = unsafe { core.add_ProcessFailed(&handler, &mut token) };
    }

    fn ask_to_reload(page: &WebviewWindow, is_asking: Arc<AtomicBool>) {
        let hanging = page.clone();
        page.app_handle()
            .dialog()
            .message("Reloading is safe. The quiz continues where it was.")
            .title("QNAHUT is taking longer than it should")
            .kind(MessageDialogKind::Warning)
            .buttons(MessageDialogButtons::OkCancelCustom(
                "Reload".into(),
                "Wait".into(),
            ))
            .show(move |wants_reload| {
                if wants_reload {
                    let _ = hanging.reload();
                }
                is_asking.store(false, Ordering::SeqCst);
            });
    }

    /// Answers `pathOf` in bridge.js.
    pub fn tell_paths(core: &ICoreWebView2, page: WebviewWindow) {
        if page.label() != "desk" {
            return;
        }
        let handler = WebMessageReceivedEventHandler::create(Box::new(move |_sender, message| {
            if let Some((id, path)) = message.and_then(|message| dropped_file(&message)) {
                let answer = serde_json::json!({ "id": id, "path": path });
                tell(page.app_handle(), "desk", "files:path", answer);
            }
            Ok(())
        }));
        let mut token = 0i64;
        let _ = unsafe { core.add_WebMessageReceived(&handler, &mut token) };
    }

    fn dropped_file(message: &ICoreWebView2WebMessageReceivedEventArgs) -> Option<(u64, String)> {
        let mut json = PWSTR::null();
        unsafe { message.WebMessageAsJson(&mut json) }.ok()?;
        let question: serde_json::Value = serde_json::from_str(&take_pwstr(json)).ok()?;
        let id = question.get("qnahutFile")?.as_u64()?;
        let message: ICoreWebView2WebMessageReceivedEventArgs2 = message.cast().ok()?;
        let mut path = PWSTR::null();
        unsafe {
            let files = message.AdditionalObjects().ok()?;
            let file: ICoreWebView2File = files.GetValueAtIndex(0).ok()?.cast().ok()?;
            file.Path(&mut path).ok()?;
        }
        Some((id, take_pwstr(path)))
    }
}
