//! The desk's window and the big screen's window. See electron/windows.cjs.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::webview::{Color, NewWindowResponse, PageLoadEvent};
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::{
    AppHandle, LogicalPosition, LogicalSize, Manager, Monitor, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window,
    WindowEvent,
};
use tauri_plugin_opener::OpenerExt;

use crate::carry::Place;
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
    data: PathBuf,
    is_quiz_open: AtomicBool,
    may_close: AtomicBool,
    is_ready: AtomicBool,
    /// A quiz opened from its file waits here until the page can take it.
    waiting: Mutex<Option<PathBuf>>,
    maximized: Mutex<Vec<String>>,
}

impl Desk {
    pub fn new(data: PathBuf, waiting: Option<PathBuf>) -> Self {
        Self {
            data,
            waiting: Mutex::new(waiting),
            ..Default::default()
        }
    }
}

/// A file that a Mac hands over before the app is set up.
static EARLY: Mutex<Option<PathBuf>> = Mutex::new(None);

pub fn early_file() -> Option<PathBuf> {
    EARLY.lock().unwrap().take()
}

pub fn data(app: &AppHandle) -> PathBuf {
    app.state::<Desk>().data.clone()
}

pub fn is_quiz_open(app: &AppHandle) -> bool {
    app.state::<Desk>().is_quiz_open.load(Ordering::SeqCst)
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
pub fn tell(app: &AppHandle, label: &str, channel: &str, value: impl Serialize) {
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
        .background_throttling(BackgroundThrottlingPolicy::Disabled)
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
    crate::pages::watch(&window);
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
    url.host_str() == Some("tauri.localhost") || url.scheme() == "tauri"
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
pub fn open_desk(
    app: &AppHandle,
    problem: Option<String>,
    place: Option<Place>,
) -> tauri::Result<()> {
    let url = match &problem {
        None => WebviewUrl::External(origin().parse().expect("a valid address")),
        Some(_) => WebviewUrl::App("index.html".into()),
    };
    let desk = build(app, "desk", "QNAHUT Tauri trial", url)?;
    if let Some(place) = place {
        put(&desk, place)?;
    }
    if let Some(problem) = problem {
        // That page has no window buttons of its own.
        desk.set_decorations(true)?;
        let details = serde_json::json!({ "problem": problem, "port": port() });
        desk.eval(format!("window.addEventListener('load', () => explain({details})); window.explain?.({details})"))?;
    }
    Ok(())
}

/// Puts the window where the Electron version had it, if that screen is still there.
fn put(window: &WebviewWindow, Place { bounds, maximized }: Place) -> tauri::Result<()> {
    let is_visible = window.available_monitors()?.iter().any(|display| {
        let scale = display.scale_factor();
        let corner = display.position().to_logical::<f64>(scale);
        let size = display.size().to_logical::<f64>(scale);
        bounds.x < corner.x + size.width - 100.0
            && bounds.x + bounds.width > corner.x + 100.0
            && bounds.y >= corner.y - 10.0
            && bounds.y < corner.y + size.height - 100.0
    });
    if is_visible {
        window.set_position(LogicalPosition::new(bounds.x, bounds.y))?;
        window.set_size(LogicalSize::new(bounds.width, bounds.height))?;
    }
    if maximized {
        window.maximize()?;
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

pub fn focus_desk(app: &AppHandle) {
    if let Some(desk) = app.get_webview_window("desk") {
        let _ = desk.unminimize();
        let _ = desk.set_focus();
    }
}

pub fn open_file(app: &AppHandle, file: PathBuf) {
    let Some(desk) = app.try_state::<Desk>() else {
        *EARLY.lock().unwrap() = Some(file);
        return;
    };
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
    crate::awake::keep(&app, open);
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
