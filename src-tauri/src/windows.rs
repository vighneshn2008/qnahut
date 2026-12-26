//! The desk's window and the big screen's window. See electron/windows.cjs.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::webview::{Color, NewWindowResponse, PageLoadEvent};
use tauri::{
    AppHandle, Manager, Monitor, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window,
    WindowEvent,
};
use tauri_plugin_opener::OpenerExt;

use crate::files::link_to;
use crate::server::port;

/// Tauri's own flags, and ours: sounds start without a click, and a window behind another one
/// keeps its timers and its connection at full speed.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
    --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling \
    --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
const BACKGROUND: Color = Color(8, 11, 51, 255);

#[derive(Default)]
pub struct Desk {
    /// Where the pages keep their things.
    pub data: PathBuf,
    is_quiz_open: AtomicBool,
    may_close: AtomicBool,
    is_ready: AtomicBool,
    /// A quiz opened from its file waits here until the page can take it.
    pub waiting: Mutex<Option<PathBuf>>,
    maximized: Mutex<Vec<String>>,
}

fn origin() -> String {
    format!("http://127.0.0.1:{}", port())
}

fn is_ours(url: &Url) -> bool {
    url.host_str() == Some("127.0.0.1") && url.port_or_known_default() == Some(port())
}

fn is_big_screen(url: &Url) -> bool {
    is_ours(url)
        && url
            .query_pairs()
            .any(|(key, value)| key == "view" && value == "projector")
}

/// Tells a page something, see `__qnahutHear` in bridge.js.
fn tell(app: &AppHandle, label: &str, channel: &str, value: impl Serialize) {
    let Some(window) = app.get_webview_window(label) else {
        return;
    };
    if let Ok(value) = serde_json::to_string(&value) {
        let _ = window.eval(format!("window.__qnahutHear?.('{channel}', {value})"));
    }
}

fn build(
    app: &AppHandle,
    label: &'static str,
    title: &str,
    url: WebviewUrl,
) -> tauri::Result<WebviewWindow> {
    let handle = app.clone();
    let bridge = format!(
        "{{ const IS_DESK = {}; {} }}",
        label == "desk",
        include_str!("bridge.js")
    );
    let window = WebviewWindowBuilder::new(app, label, url)
        .title(title)
        .inner_size(1440.0, 900.0)
        .min_inner_size(960.0, 640.0)
        .decorations(false)
        .visible(false)
        .background_color(BACKGROUND)
        .data_directory(app.state::<Desk>().data.clone())
        .additional_browser_args(BROWSER_ARGS)
        .initialization_script(bridge)
        .initialization_script_for_all_frames(include_str!("frames.js"))
        // Files are dropped on the page itself.
        .disable_drag_drop_handler()
        // A link must never replace the app inside its own window.
        .on_navigation(|url| {
            is_ours(url) || !matches!(url.scheme(), "http" | "https") || is_own_page(url)
        })
        .on_new_window(move |url, _features| {
            if is_big_screen(&url) {
                let app = handle.clone();
                // A window can't be made while another one is still asking for it.
                thread::spawn(move || {
                    if let Err(error) = open_big_screen(&app, url) {
                        eprintln!("The big screen could not open: {error}");
                    }
                });
            } else if matches!(url.scheme(), "http" | "https") && !is_ours(&url) {
                let _ = handle.opener().open_url(url.as_str(), None::<&str>);
            }
            NewWindowResponse::Deny
        })
        .on_page_load(|window, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                show(&window);
            }
        })
        .build()?;
    reload_after_crash(&window);
    // Whatever keeps the page from loading, there must be a window to see.
    let late = window.clone();
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(5));
        show(&late);
    });
    Ok(window)
}

/// The page that is packed with the app, for when the server can't start.
fn is_own_page(url: &Url) -> bool {
    url.host_str() == Some("tauri.localhost")
}

fn show(window: &WebviewWindow) {
    if window.is_visible().unwrap_or(true) {
        return;
    }
    let _ = window.show();
    if window.label() == "desk" {
        let _ = window.set_focus();
    } else {
        fill_projector(window.app_handle());
    }
}

/// `problem` is why the server couldn't start, if it couldn't.
pub fn open_desk(app: &AppHandle, problem: Option<String>) -> tauri::Result<()> {
    let url = match &problem {
        None => WebviewUrl::External(origin().parse().expect("a valid address")),
        Some(_) => WebviewUrl::App("index.html".into()),
    };
    let desk = build(app, "desk", "QNAHUT Tauri trial", url)?;
    if let Some(problem) = problem {
        // That page has no window buttons of its own.
        desk.set_decorations(true)?;
        let details = serde_json::json!({ "problem": problem, "port": port() });
        desk.eval(format!("window.addEventListener('load', () => explain({details})); window.explain?.({details})"))?;
    }
    Ok(())
}

/// The projector: the first display the desk isn't on.
fn projector(app: &AppHandle) -> Option<Monitor> {
    let desk = app.get_webview_window("desk")?;
    let here = desk.current_monitor().ok()??;
    let displays = app.available_monitors().ok()?;
    displays
        .into_iter()
        .find(|display| display.position() != here.position())
}

fn fill_projector(app: &AppHandle) {
    let (Some(screen), Some(display)) = (app.get_webview_window("screen"), projector(app)) else {
        return;
    };
    let _ = screen.set_fullscreen(false);
    let _ = screen.set_position(*display.position());
    let _ = screen.set_fullscreen(true);
    // The keyboard stays with the quiz master.
    if let Some(desk) = app.get_webview_window("desk") {
        let _ = desk.set_focus();
    }
}

fn open_big_screen(app: &AppHandle, url: Url) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("screen") {
        if window.url().ok().as_ref() != Some(&url) {
            window.navigate(url)?;
        }
        window.unminimize()?;
        return window.set_focus();
    }
    build(
        app,
        "screen",
        "QNAHUT big screen",
        WebviewUrl::External(url),
    )?;
    watch_displays(app.clone());
    Ok(())
}

/// Plugging in the projector halfway moves the big screen onto it.
fn watch_displays(app: AppHandle) {
    let count = |app: &AppHandle| app.available_monitors().map_or(1, |all| all.len());
    let mut before = count(&app);
    thread::spawn(move || {
        while app.get_webview_window("screen").is_some() {
            thread::sleep(Duration::from_secs(2));
            let now = count(&app);
            if now > before {
                thread::sleep(Duration::from_secs(1));
                fill_projector(&app);
            }
            before = now;
        }
    });
}

/// The quiz is kept on disk and by the server, so loading again picks it up.
#[cfg(windows)]
fn reload_after_crash(window: &WebviewWindow) {
    use std::time::Instant;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PROCESS_FAILED_KIND, COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
    };
    use webview2_com::ProcessFailedEventHandler;

    let page = window.clone();
    let mut last_crash: Option<Instant> = None;
    let _ = window.with_webview(move |webview| {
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
        unsafe {
            if let Ok(core) = webview.controller().CoreWebView2() {
                let _ = core.add_ProcessFailed(&handler, &mut token);
            }
        }
    });
}

#[cfg(not(windows))]
fn reload_after_crash(_window: &WebviewWindow) {}

pub fn focus_desk(app: &AppHandle) {
    if let Some(desk) = app.get_webview_window("desk") {
        let _ = desk.unminimize();
        let _ = desk.set_focus();
    }
}

pub fn open_file(app: &AppHandle, file: PathBuf) {
    let desk = app.state::<Desk>();
    if desk.is_ready.load(Ordering::SeqCst) {
        tell(app, "desk", "files:open", link_to(&file));
    } else {
        *desk.waiting.lock().unwrap() = Some(file);
    }
}

pub fn on_event(window: &Window, event: &WindowEvent) {
    let app = window.app_handle();
    let desk = app.state::<Desk>();
    match event {
        // An open quiz asks first: Save, Don't save or Cancel.
        WindowEvent::CloseRequested { api, .. } if window.label() == "desk" => {
            let must_ask = desk.is_quiz_open.load(Ordering::SeqCst)
                && !desk.may_close.load(Ordering::SeqCst);
            if must_ask {
                api.prevent_close();
                focus_desk(app);
                tell(app, "desk", "window:close-requested", ());
            }
        }
        WindowEvent::Destroyed if window.label() == "desk" => app.exit(0),
        WindowEvent::Resized(_) => {
            let is_maximized = window.is_maximized().unwrap_or(false);
            let label = window.label().to_string();
            let mut maximized = desk.maximized.lock().unwrap();
            if maximized.contains(&label) != is_maximized {
                maximized.retain(|other| *other != label);
                if is_maximized {
                    maximized.push(label.clone());
                }
                drop(maximized);
                tell(app, &label, "window:maximized-changed", is_maximized);
            }
        }
        _ => {}
    }
}

/// During a quiz the computer and the projector stay awake.
#[cfg(windows)]
fn keep_awake(app: &AppHandle, is_on: bool) {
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

#[cfg(not(windows))]
fn keep_awake(_app: &AppHandle, _is_on: bool) {}

#[tauri::command(async)]
pub fn window_minimize(window: WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command(async)]
pub fn window_toggle_maximize(window: WebviewWindow) {
    let _ = if window.is_maximized().unwrap_or(false) {
        window.unmaximize()
    } else {
        window.maximize()
    };
}

#[tauri::command(async)]
pub fn window_close(window: WebviewWindow) {
    let _ = window.close();
}

#[tauri::command(async)]
pub fn window_is_maximized(window: WebviewWindow) -> bool {
    window.is_maximized().unwrap_or(false)
}

#[tauri::command(async)]
pub fn window_drag(window: WebviewWindow) {
    let _ = window.start_dragging();
}

#[tauri::command(async)]
pub fn quiz_state(app: AppHandle, open: bool, dirty: bool) {
    let _ = dirty;
    let was_open = app.state::<Desk>().is_quiz_open.swap(open, Ordering::SeqCst);
    if was_open == open {
        return;
    }
    keep_awake(&app, open);
    // The big screen has nothing left to show once the quiz is closed.
    if !open {
        if let Some(screen) = app.get_webview_window("screen") {
            let _ = screen.close();
        }
    }
}

#[tauri::command(async)]
pub fn close_now(app: AppHandle, window: WebviewWindow) {
    app.state::<Desk>().may_close.store(true, Ordering::SeqCst);
    let _ = window.close();
}

#[tauri::command(async)]
pub fn page_ready(app: AppHandle) {
    let desk = app.state::<Desk>();
    desk.is_ready.store(true, Ordering::SeqCst);
    let waiting = desk.waiting.lock().unwrap().take();
    if let Some(file) = waiting {
        open_file(&app, file);
    }
}
