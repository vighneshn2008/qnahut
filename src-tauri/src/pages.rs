//! Pages that crash or hang, and where a dropped file is kept.

use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{mpsc, Arc};
use std::thread;
use std::time::Duration;

use tauri::{Manager, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

const LOOK_EVERY: Duration = Duration::from_secs(1);
/// Seconds without an answer. Counted one by one, so a computer that slept doesn't count.
const PATIENCE: u32 = 15;

pub fn watch(window: &WebviewWindow) {
    listen(window);
    let page = window.clone();
    thread::spawn(move || notice_hanging(&page));
}

/// Asks the page for a sign of life every second. The quiz is kept on disk and by the server,
/// so ending a page that hangs is safe.
fn notice_hanging(page: &WebviewWindow) {
    let silence = Arc::new(AtomicU32::new(0));
    while page
        .app_handle()
        .get_webview_window(page.label())
        .is_some()
    {
        if silence.fetch_add(1, Ordering::SeqCst) >= PATIENCE {
            if wants_reload(page) && silence.load(Ordering::SeqCst) > 0 {
                restart(page);
            }
            silence.store(0, Ordering::SeqCst);
        }
        let heard = silence.clone();
        let _ = page.eval_with_callback("1", move |_| heard.store(0, Ordering::SeqCst));
        thread::sleep(LOOK_EVERY);
    }
}

fn wants_reload(page: &WebviewWindow) -> bool {
    let (tell, answer) = mpsc::channel();
    page.app_handle()
        .dialog()
        .message("Reloading is safe. The quiz continues where it was.")
        .title("QNAHUT is taking longer than it should")
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Reload".into(),
            "Wait".into(),
        ))
        .show(move |is_yes| {
            let _ = tell.send(is_yes);
        });
    answer.recv().unwrap_or(false)
}

#[cfg(not(windows))]
fn restart(page: &WebviewWindow) {
    let _ = page.reload();
}

/// A page that hangs can't even load again, so it is ended first. `reload_after_crash` does
/// the rest.
#[cfg(windows)]
fn restart(page: &WebviewWindow) {
    let _ = page.with_webview(|webview| on_windows::end(&webview.controller()));
}

#[cfg(not(windows))]
fn listen(_window: &WebviewWindow) {}

#[cfg(windows)]
fn listen(window: &WebviewWindow) {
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
    use std::thread;
    use std::time::{Duration, Instant};

    use tauri::{Manager, WebviewWindow};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2, ICoreWebView2CallDevToolsProtocolMethodCompletedHandler,
        ICoreWebView2Controller, ICoreWebView2File, ICoreWebView2WebMessageReceivedEventArgs,
        ICoreWebView2WebMessageReceivedEventArgs2, COREWEBVIEW2_PROCESS_FAILED_KIND,
        COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
    };
    use webview2_com::{take_pwstr, ProcessFailedEventHandler, WebMessageReceivedEventHandler};
    use windows_core::{w, Interface, PWSTR};

    use crate::windows::tell;

    /// The quiz is kept on disk and by the server, so loading again picks it up.
    pub fn reload_after_crash(core: &ICoreWebView2, page: WebviewWindow) {
        let mut last_crash: Option<Instant> = None;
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
            }
            Ok(())
        }));
        let mut token = 0i64;
        let _ = unsafe { core.add_ProcessFailed(&handler, &mut token) };
    }

    /// Ends a page's process, which works even while the page itself hangs.
    pub fn end(controller: &ICoreWebView2Controller) {
        const NOBODY: Option<&ICoreWebView2CallDevToolsProtocolMethodCompletedHandler> = None;
        unsafe {
            if let Ok(core) = controller.CoreWebView2() {
                let _ = core.CallDevToolsProtocolMethod(w!("Page.crash"), w!("{}"), NOBODY);
            }
        }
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
        let mut text = PWSTR::null();
        // Tauri listens too, and only lets text through.
        unsafe { message.TryGetWebMessageAsString(&mut text) }.ok()?;
        let id = take_pwstr(text)
            .strip_prefix("qnahutFile:")?
            .parse()
            .ok()?;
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
