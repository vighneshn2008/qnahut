#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod carry;
mod files;
mod server;
mod windows;

use std::path::PathBuf;
use std::sync::Mutex;

use tauri::{Manager, RunEvent};
use tauri_plugin_window_state::StateFlags;

fn main() {
    let window_state = tauri_plugin_window_state::Builder::default()
        .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
        .with_denylist(&["screen"])
        .build();

    tauri::Builder::default()
        // Must be the first one, so that a second copy stops before it does anything.
        .plugin(tauri_plugin_single_instance::init(|app, arguments, _| {
            windows::focus_desk(app);
            if let Some(file) = files::in_arguments(&arguments) {
                windows::open_file(app, file);
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(window_state)
        .invoke_handler(tauri::generate_handler![
            windows::window_minimize,
            windows::window_toggle_maximize,
            windows::window_close,
            windows::window_is_maximized,
            windows::window_drag,
            windows::quiz_state,
            windows::close_now,
            windows::page_ready,
            files::files_pick_open,
            files::files_pick_save,
            files::files_read,
            files::files_write,
            files::files_modified,
            files::files_show,
        ])
        .setup(|app| {
            let handle = app.handle();
            let problem = server::start(handle).err();
            let data = match std::env::var_os("QNAHUT_DATA") {
                Some(folder) => PathBuf::from(folder),
                None => app.path().app_local_data_dir()?,
            };
            std::fs::create_dir_all(&data)?;
            // With the port in use, the other version may still be writing.
            if problem.is_none() {
                carry::bring_over(&data);
            }
            app.manage(files::Allowed::load(&data));
            let arguments: Vec<String> = std::env::args().collect();
            app.manage(windows::Desk {
                data,
                waiting: Mutex::new(files::in_arguments(&arguments)),
                ..Default::default()
            });
            windows::open_desk(handle, problem)?;
            Ok(())
        })
        .on_window_event(windows::on_event)
        .build(tauri::generate_context!())
        .expect("QNAHUT could not start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                server::stop(app);
            }
        });
}
