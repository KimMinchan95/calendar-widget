mod storage;
mod tray;

use storage::StorageState;
use tauri::Manager;
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_window_state::StateFlags;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        // 창 크기는 데이터 폴더의 settings.json으로 직접 관리하므로 위치만 복원한다.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::all() & !StateFlags::SIZE)
                .build(),
        )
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
