use std::{
    fs,
    path::{Component, Path, PathBuf},
    sync::Mutex,
};

use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

const CONFIG_FILE: &str = "config.json";
const DEFAULT_DIR_NAME: &str = "CalendarWidget";
const CHANGE_EVENT: &str = "data-changed";

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
    data_dir: Option<PathBuf>,
}

#[derive(Default)]
pub struct StorageState {
    watcher: Mutex<Option<RecommendedWatcher>>,
    data_dir: Mutex<Option<PathBuf>>,
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join(CONFIG_FILE))
}

fn read_config(app: &AppHandle) -> AppConfig {
    config_path(app)
        .ok()
        .and_then(|path| fs::read_to_string(path).ok())
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

fn write_config(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
    let raw = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    fs::write(config_path(app)?, raw).map_err(|e| e.to_string())
}

fn default_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .document_dir()
        .or_else(|_| app.path().home_dir())
        .map_err(|e| e.to_string())?;
    Ok(base.join(DEFAULT_DIR_NAME))
}

fn resolve_data_dir(app: &AppHandle, state: &StorageState) -> Result<PathBuf, String> {
    if let Some(dir) = state.data_dir.lock().map_err(|e| e.to_string())?.clone() {
        return Ok(dir);
    }
    let dir = match read_config(app).data_dir {
        Some(dir) => dir,
        None => default_data_dir(app)?,
    };
    fs::create_dir_all(dir.join("events")).map_err(|e| e.to_string())?;
    *state.data_dir.lock().map_err(|e| e.to_string())? = Some(dir.clone());
    Ok(dir)
}

fn resolve_safe_path(base: &Path, relative: &str) -> Result<PathBuf, String> {
    let rel = Path::new(relative);
    let is_safe = rel.extension().is_some_and(|ext| ext == "json")
        && rel
            .components()
            .all(|component| matches!(component, Component::Normal(_)));
    if !is_safe {
        return Err(format!("invalid path: {relative}"));
    }
    Ok(base.join(rel))
}

fn start_watcher(app: &AppHandle, state: &StorageState, dir: &Path) -> Result<(), String> {
    let handle = app.clone();
    let mut watcher = notify::recommended_watcher(move |result: notify::Result<Event>| {
        let Ok(event) = result else { return };
        let is_relevant_kind = matches!(
            event.kind,
            EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_)
        );
        let has_json = event
            .paths
            .iter()
            .any(|path| path.extension().is_some_and(|ext| ext == "json"));
        if is_relevant_kind && has_json {
            let _ = handle.emit(CHANGE_EVENT, ());
        }
    })
    .map_err(|e| e.to_string())?;

    watcher
        .watch(dir, RecursiveMode::Recursive)
        .map_err(|e| e.to_string())?;
    *state.watcher.lock().map_err(|e| e.to_string())? = Some(watcher);
    Ok(())
}

pub fn init(app: &AppHandle, state: &StorageState) -> Result<(), String> {
    let dir = resolve_data_dir(app, state)?;
    start_watcher(app, state, &dir)
}

#[tauri::command]
pub fn get_data_dir(app: AppHandle, state: State<StorageState>) -> Result<String, String> {
    Ok(resolve_data_dir(&app, &state)?.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn set_data_dir(
    app: AppHandle,
    state: State<StorageState>,
    path: String,
) -> Result<String, String> {
    let dir = PathBuf::from(path);
    fs::create_dir_all(dir.join("events")).map_err(|e| e.to_string())?;
    write_config(
        &app,
        &AppConfig {
            data_dir: Some(dir.clone()),
        },
    )?;
    *state.data_dir.lock().map_err(|e| e.to_string())? = Some(dir.clone());
    start_watcher(&app, &state, &dir)?;
    let _ = app.emit(CHANGE_EVENT, ());
    Ok(dir.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn read_data(
    app: AppHandle,
    state: State<StorageState>,
    path: String,
) -> Result<Option<String>, String> {
    let target = resolve_safe_path(&resolve_data_dir(&app, &state)?, &path)?;
    match fs::read_to_string(target) {
        Ok(raw) => Ok(Some(raw)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

/** 지정한 하위 폴더(예: "events") 안의 JSON 파일 이름 목록을 정렬해서 돌려준다. */
#[tauri::command]
pub fn list_data(
    app: AppHandle,
    state: State<StorageState>,
    dir: String,
) -> Result<Vec<String>, String> {
    let base = resolve_data_dir(&app, &state)?;
    let rel = Path::new(&dir);
    let is_safe = !dir.is_empty()
        && rel
            .components()
            .all(|component| matches!(component, Component::Normal(_)));
    if !is_safe {
        return Err(format!("invalid dir: {dir}"));
    }
    let target = base.join(rel);
    let entries = match fs::read_dir(&target) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error.to_string()),
    };
    let mut names: Vec<String> = entries
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| name.ends_with(".json"))
        .collect();
    names.sort();
    Ok(names)
}

#[tauri::command]
pub fn write_data(
    app: AppHandle,
    state: State<StorageState>,
    path: String,
    contents: String,
) -> Result<(), String> {
    let target = resolve_safe_path(&resolve_data_dir(&app, &state)?, &path)?;
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let temp = target.with_extension("json.tmp");
    fs::write(&temp, contents).map_err(|e| e.to_string())?;
    fs::rename(&temp, &target).map_err(|e| e.to_string())
}

/** 사용자가 파일 대화상자에서 고른 경로에 문자열을 쓴다(백업 내보내기 전용). */
#[tauri::command]
pub fn export_file(path: String, contents: String) -> Result<(), String> {
    fs::write(&path, contents).map_err(|e| e.to_string())
}

/** 사용자가 파일 대화상자에서 고른 파일의 문자열을 읽는다(백업 가져오기 전용). */
#[tauri::command]
pub fn import_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn reveal_data_dir(app: AppHandle, state: State<StorageState>) -> Result<(), String> {
    let dir = resolve_data_dir(&app, &state)?;
    tauri_plugin_opener::open_path(dir, None::<&str>).map_err(|e| e.to_string())
}
