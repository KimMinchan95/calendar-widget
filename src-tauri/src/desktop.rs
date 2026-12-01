#[cfg(windows)]
mod platform {
    use std::ffi::c_void;

    use windows::{
        Win32::{
            Foundation::{HWND, LPARAM, POINT, RECT, WPARAM},
            Graphics::Gdi::ScreenToClient,
            UI::WindowsAndMessaging::{
                EnumWindows, FindWindowExW, FindWindowW, GWL_STYLE, GetWindowLongPtrW, GetWindowRect,
                SMTO_NORMAL, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOZORDER, SendMessageTimeoutW,
                SetParent, SetWindowLongPtrW, SetWindowPos, WS_CHILD, WS_POPUP,
            },
        },
        core::{BOOL, w},
    };

    const SPAWN_WORKER_W: u32 = 0x052C;

    unsafe extern "system" fn find_worker_w(top: HWND, out: LPARAM) -> BOOL {
        unsafe {
            if FindWindowExW(Some(top), None, w!("SHELLDLL_DefView"), None).is_ok() {
                if let Ok(worker) = FindWindowExW(None, Some(top), w!("WorkerW"), None) {
                    *(out.0 as *mut Option<HWND>) = Some(worker);
                    return false.into();
                }
            }
        }
        true.into()
    }

    unsafe fn desktop_parent() -> Option<HWND> {
        unsafe {
            let progman = FindWindowW(w!("Progman"), None).ok()?;
            let mut result = 0usize;
            let _ = SendMessageTimeoutW(
                progman,
                SPAWN_WORKER_W,
                WPARAM(0xD),
                LPARAM(0x1),
                SMTO_NORMAL,
                1000,
                Some(&mut result),
            );

            let mut worker: Option<HWND> = None;
            let _ = EnumWindows(Some(find_worker_w), LPARAM(&mut worker as *mut _ as isize));
            if worker.is_some() {
                return worker;
            }
            FindWindowExW(Some(progman), None, w!("WorkerW"), None)
                .ok()
                .or(Some(progman))
        }
    }

    pub fn set_embedded(raw_hwnd: *mut c_void, enabled: bool) -> Result<bool, String> {
        let hwnd = HWND(raw_hwnd);
        unsafe {
            let mut rect = RECT::default();
            GetWindowRect(hwnd, &mut rect).map_err(|e| e.to_string())?;
            let width = rect.right - rect.left;
            let height = rect.bottom - rect.top;
            let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
            let is_embedded = style & WS_CHILD.0 as isize != 0;
            if is_embedded == enabled {
                return Ok(enabled);
            }

            if enabled {
                let parent = desktop_parent().ok_or("desktop window not found")?;
                let mut origin = POINT { x: rect.left, y: rect.top };
                SetWindowLongPtrW(hwnd, GWL_STYLE, (style & !(WS_POPUP.0 as isize)) | WS_CHILD.0 as isize);
                SetParent(hwnd, Some(parent)).map_err(|e| e.to_string())?;
                let _ = ScreenToClient(parent, &mut origin);
                SetWindowPos(
                    hwnd,
                    None,
                    origin.x,
                    origin.y,
                    width,
                    height,
                    SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                )
                .map_err(|e| e.to_string())?;
            } else {
                SetParent(hwnd, None).map_err(|e| e.to_string())?;
                SetWindowLongPtrW(hwnd, GWL_STYLE, (style & !(WS_CHILD.0 as isize)) | WS_POPUP.0 as isize);
                SetWindowPos(
                    hwnd,
                    None,
                    rect.left,
                    rect.top,
                    width,
                    height,
                    SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                )
                .map_err(|e| e.to_string())?;
            }
        }
        Ok(enabled)
    }
}

#[tauri::command]
pub fn set_desktop_embedded(window: tauri::WebviewWindow, enabled: bool) -> Result<bool, String> {
    #[cfg(windows)]
    {
        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        platform::set_embedded(hwnd.0 as *mut std::ffi::c_void, enabled)
    }
    #[cfg(not(windows))]
    {
        let _ = (window, enabled);
        Ok(false)
    }
}
