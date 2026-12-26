#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;

use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, RunEvent, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};

/// Tauri's own flags, and ours: sounds start without a click, and a window behind another one
/// keeps its timers and its connection at full speed.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
    --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling \
    --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

struct Server(Mutex<Option<Child>>);

fn port() -> u16 {
    std::env::var("QNAHUT_PORT")
        .ok()
        .and_then(|port| port.parse().ok())
        .unwrap_or(3300)
}

/// Starts the room server that is packed beside the app, and waits until it answers.
fn start_server() -> Option<Child> {
    let folder = std::env::current_exe().ok()?.parent()?.to_path_buf();
    let mut command = Command::new(folder.join("qnahut-server.exe"));
    command
        .arg(folder.join("app").join("server.cjs"))
        .env("QNAHUT_PORT", port().to_string())
        // The other end tells the server when the app is gone.
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = command.spawn().ok()?;
    let mut lines = BufReader::new(child.stdout.take()?).lines();
    let is_ready = lines
        .by_ref()
        .map_while(Result::ok)
        .find(|line| line == "READY" || line.starts_with("FAILED"))
        .is_some_and(|line| line == "READY");
    if !is_ready {
        let _ = child.kill();
        return None;
    }
    // Keep reading, so that the server can always write.
    thread::spawn(move || lines.for_each(drop));
    Some(child)
}

fn open_desk(app: &AppHandle, is_running: bool) -> tauri::Result<()> {
    let url = if is_running {
        let address = format!("http://127.0.0.1:{}/", port());
        WebviewUrl::External(address.parse().expect("a valid address"))
    } else {
        WebviewUrl::App("index.html".into())
    };
    let handle = app.clone();
    WebviewWindowBuilder::new(app, "desk", url)
        .title("QNAHUT Tauri trial")
        .inner_size(1440.0, 900.0)
        .min_inner_size(960.0, 640.0)
        .additional_browser_args(BROWSER_ARGS)
        .on_new_window(move |url, _features| {
            if is_big_screen(&url) {
                let app = handle.clone();
                // A window can't be made while another one is still asking for it.
                thread::spawn(move || {
                    if let Err(error) = open_big_screen(&app, url) {
                        eprintln!("The big screen could not open: {error}");
                    }
                });
            }
            NewWindowResponse::Deny
        })
        .build()?;
    Ok(())
}

fn is_big_screen(url: &Url) -> bool {
    url.host_str() == Some("127.0.0.1")
        && url.port_or_known_default() == Some(port())
        && url
            .query_pairs()
            .any(|(key, value)| key == "view" && value == "projector")
}

/// The big screen fills the first display that the desk isn't on.
fn open_big_screen(app: &AppHandle, url: Url) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("screen") {
        window.navigate(url)?;
        return window.set_focus();
    }
    let window = WebviewWindowBuilder::new(app, "screen", WebviewUrl::External(url))
        .title("QNAHUT big screen")
        .inner_size(1440.0, 900.0)
        .additional_browser_args(BROWSER_ARGS)
        .build()?;
    let Some(desk) = app.get_webview_window("desk") else {
        return Ok(());
    };
    let here = desk.current_monitor()?.map(|monitor| *monitor.position());
    let displays = app.available_monitors()?;
    if let Some(display) = displays.iter().find(|m| Some(*m.position()) != here) {
        window.set_position(*display.position())?;
        window.set_fullscreen(true)?;
        // The keyboard stays with the quiz master.
        desk.set_focus()?;
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let server = start_server();
            let is_running = server.is_some();
            app.manage(Server(Mutex::new(server)));
            open_desk(app.handle(), is_running)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "desk" && matches!(event, WindowEvent::Destroyed) {
                window.app_handle().exit(0);
            }
        })
        .build(tauri::generate_context!())
        .expect("QNAHUT could not start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(mut child) = app.state::<Server>().0.lock().unwrap().take() {
                    let _ = child.kill();
                }
            }
        });
}
