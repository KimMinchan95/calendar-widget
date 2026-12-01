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
  getDir: () => invoke<string>('get_data_dir'),
  setDir: (path: string) => invoke<string>('set_data_dir', { path }),
  reveal: () => invoke<void>('reveal_data_dir'),
}
