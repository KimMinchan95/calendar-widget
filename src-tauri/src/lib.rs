mod storage;
mod tray;

use storage::StorageState;
use tauri::Manager;
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_window_state::StateFlags;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 반드시 가장 먼저 등록해야 한다. 이미 실행 중이면 두 번째 실행은 즉시 종료되고,
        // 기존 인스턴스의 창을 앞으로 가져온다.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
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
            storage::list_data,
            storage::write_data,
            storage::export_file,
            storage::import_file,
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
