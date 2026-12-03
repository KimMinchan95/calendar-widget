import { invoke } from '@tauri-apps/api/core'

export const dataStore = {
  read: async <T>(path: string): Promise<T | null> => {
    const raw = await invoke<string | null>('read_data', { path })
    if (raw === null) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  },
  write: (path: string, value: unknown) =>
    invoke<void>('write_data', { path, contents: JSON.stringify(value, null, 2) }),
  /** 하위 폴더 안의 JSON 파일 이름 목록 (예: list('events')) */
  list: (dir: string) => invoke<string[]>('list_data', { dir }),
  /** 사용자가 고른 경로에 파일 쓰기/읽기 (백업용) */
  exportFile: (path: string, contents: string) => invoke<void>('export_file', { path, contents }),
  importFile: (path: string) => invoke<string>('import_file', { path }),
  getDir: () => invoke<string>('get_data_dir'),
  setDir: (path: string) => invoke<string>('set_data_dir', { path }),
  reveal: () => invoke<void>('reveal_data_dir'),
}
