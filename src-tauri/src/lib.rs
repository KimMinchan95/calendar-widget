mod desktop;
mod storage;
mod tray;

use storage::StorageState;
use tauri::Manager;
use tauri_plugin_autostart::MacosLauncher;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(StorageState::default())
        .invoke_handler(tauri::generate_handler![
            storage::get_data_dir,
            storage::set_data_dir,
            storage::read_data,
            storage::write_data,
            storage::reveal_data_dir,
            desktop::set_desktop_embedded,
        ])
        .setup(|app| {
            let handle = app.handle();
            storage::init(handle, &app.state::<StorageState>())?;
            tray::init(handle)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
