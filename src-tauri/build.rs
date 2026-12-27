/// What the pages may ask the app for. See capabilities/ for who may ask for what.
const COMMANDS: &[&str] = &[
    "window_minimize",
    "window_toggle_maximize",
    "window_close",
    "window_is_maximized",
    "window_drag",
    "files_pick_open",
    "files_pick_save",
    "files_read",
    "files_write",
    "files_save_copy",
    "files_modified",
    "files_show",
    "quiz_state",
    "close_now",
    "page_ready",
    "carry_take",
    "carry_done",
    "update_status",
    "update_download",
    "update_install",
];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("the build settings are wrong");
}
