#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod awake;
mod carry;
mod files;
mod pages;
mod server;
mod updates;
mod windows;

use std::path::PathBuf;

use tauri::{Manager, RunEvent};
use tauri_plugin_window_state::StateFlags;

fn main() {
    // For tests: everything the app keeps goes into this folder.
    let own_data = std::env::var_os("QNAHUT_DATA").map(PathBuf::from);
    let place_file = own_data.as_ref().map_or_else(
        || "window.json".to_string(),
        |folder| folder.join("window.json").to_string_lossy().into_owned(),
    );
    let window_state = tauri_plugin_window_state::Builder::default()
        .with_filename(place_file)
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
        .plugin(tauri_plugin_updater::Builder::new().build())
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
            files::files_save_copy,
            files::files_modified,
            files::files_show,
            carry::carry_take,
            carry::carry_done,
            updates::update_status,
            updates::update_download,
            updates::update_install,
        ])
        .setup(move |app| {
            let handle = app.handle();
            let problem = server::start(handle).err();
            let data = match own_data {
                Some(folder) => folder,
                None => app.path().app_local_data_dir()?,
            };
            std::fs::create_dir_all(&data)?;
            // With the port in use, the other version may still be writing.
            let place = match problem {
                None => carry::bring_over(&data),
                Some(_) => None,
            };
            app.manage(files::Allowed::load(&data));
            let arguments: Vec<String> = std::env::args().collect();
            let file = files::in_arguments(&arguments).or_else(windows::early_file);
            app.manage(windows::Desk::new(data, file));
            updates::drop_used_installer(handle);
            updates::start(handle);
            windows::open_desk(handle, problem, place)?;
            Ok(())
        })
        .on_window_event(windows::on_event)
        .build(tauri::generate_context!())
        .expect("QNAHUT could not start")
        .run(|app, event| match event {
            RunEvent::Exit => {
                server::stop(app);
                updates::install_on_exit(app);
            }
            // macOS hands files over this way.
            #[cfg(target_os = "macos")]
            RunEvent::Opened { urls } => {
                if let Some(file) = urls.iter().find_map(|url| url.to_file_path().ok()) {
                    windows::open_file(app, file);
                }
            }
            _ => {}
        });
}
