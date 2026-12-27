//! The room server: a Node.js that is packed beside the app. It runs as long as the app does.

use std::io::{BufRead, BufReader, Lines};
use std::path::PathBuf;
use std::process::{Child, ChildStdout, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager};

type Output = Lines<BufReader<ChildStdout>>;

pub struct Server {
    child: Mutex<Option<Child>>,
    is_quitting: AtomicBool,
}

pub fn port() -> u16 {
    std::env::var("QNAHUT_PORT")
        .ok()
        .and_then(|port| port.parse().ok())
        .unwrap_or(3000)
}

/// The packed Node.js with one of the packed scripts.
pub fn node(script: &str) -> Result<Command, String> {
    let folder: PathBuf = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(PathBuf::from))
        .ok_or("Unknown folder")?;
    let name = format!("qnahut-server{}", std::env::consts::EXE_SUFFIX);
    let packed = if cfg!(target_os = "macos") {
        folder.join("../Resources/app")
    } else {
        folder.join("app")
    };
    let mut command = Command::new(folder.join(name));
    command
        .arg(packed.join(script))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    Ok(command)
}

/// Starts the server and waits until it answers. The error is its reason, such as EADDRINUSE.
fn launch() -> Result<(Child, Output), String> {
    let mut child = node("server.cjs")?
        .env("QNAHUT_PORT", port().to_string())
        // The other end tells the server when the app is gone, however it went.
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn().map_err(|error| error.to_string())?;
    let mut lines = BufReader::new(child.stdout.take().ok_or("No output")?).lines();
    let answer = lines
        .by_ref()
        .map_while(Result::ok)
        .find(|line| line == "READY" || line.starts_with("FAILED "));
    match answer.as_deref() {
        Some("READY") => Ok((child, lines)),
        other => {
            let _ = child.kill();
            let reason = other.and_then(|line| line.strip_prefix("FAILED "));
            Err(reason.unwrap_or("The server stopped").to_string())
        }
    }
}

pub fn start(app: &AppHandle) -> Result<(), String> {
    let (child, lines) = launch()?;
    app.manage(Server {
        child: Mutex::new(Some(child)),
        is_quitting: AtomicBool::new(false),
    });
    let app = app.clone();
    thread::spawn(move || keep(&app, lines));
    Ok(())
}

/// Reads along, so that the server can always write. If it ever stops in the middle of a quiz,
/// a new one takes over, and the desk hands it the quiz again.
fn keep(app: &AppHandle, first: Output) {
    let server = app.state::<Server>();
    let mut lines = Some(first);
    loop {
        if let Some(lines) = lines.take() {
            lines.map_while(Result::ok).for_each(drop);
        }
        if server.is_quitting.load(Ordering::SeqCst) {
            return;
        }
        thread::sleep(Duration::from_millis(300));
        if let Ok((mut child, output)) = launch() {
            let mut current = server.child.lock().unwrap();
            if server.is_quitting.load(Ordering::SeqCst) {
                let _ = child.kill();
                return;
            }
            *current = Some(child);
            lines = Some(output);
        }
    }
}

pub fn stop(app: &AppHandle) {
    let Some(server) = app.try_state::<Server>() else {
        return;
    };
    server.is_quitting.store(true, Ordering::SeqCst);
    let Some(mut child) = server.child.lock().unwrap().take() else {
        return;
    };
    // Closing its input asks it to stop, and leaves it time to give its name back.
    drop(child.stdin.take());
    for _ in 0..20 {
        if matches!(child.try_wait(), Ok(Some(_))) {
            return;
        }
        thread::sleep(Duration::from_millis(50));
    }
    let _ = child.kill();
}
