import { useCallback, useEffect, useRef } from 'react'
import { LogicalSize } from '@tauri-apps/api/dpi'
import { getCurrentWindow } from '@tauri-apps/api/window'

import {
  COMPACT_SIZE,
  type Settings,
  type WindowSize,
  useSettings,
  useSettingsLoaded,
  useUpdateSettings,
} from './settings'

const SAVE_DEBOUNCE_MS = 400

/** 설정 모드에 해당하는 창 크기를 돌려준다. */
const resolveSize = (settings: Pick<Settings, 'sizeMode' | 'customSize' | 'compactHeight'>): WindowSize =>
  settings.sizeMode === 'custom'
    ? settings.customSize
    : { width: COMPACT_SIZE.width, height: settings.compactHeight }

/**
 * 모드에 맞는 창 크기를 적용하고 크기 조절 가능 여부를 맞춘다.
 * Compact 모드에서는 크기 조절을 막고, 지정한 크기 모드에서만 허용한다.
 */
const applyWindowMode = (sizeMode: Settings['sizeMode'], { width, height }: WindowSize) => {
  const appWindow = getCurrentWindow()
  return Promise.all([
    appWindow.setResizable(sizeMode === 'custom'),
    appWindow.setSize(new LogicalSize(width, height)),
  ]).catch(() => undefined)
}

/**
 * Compact 크기와 사용자가 지정한 크기를 오가는 창 크기 관리 훅.
 *
 * - 앱 시작 시 저장된 모드의 크기를 적용한다.
 * - custom 모드에서 창 크기를 바꾸면 settings.json(데이터 폴더)에 자동 저장한다.
 */
export const useWindowSize = () => {
  const settings = useSettings()
  const isLoaded = useSettingsLoaded()
  const { mutate: updateSettings } = useUpdateSettings()
  const sizeModeRef = useRef(settings.sizeMode)
  const hasAppliedRef = useRef(false)

  useEffect(() => {
    sizeModeRef.current = settings.sizeMode
  }, [settings.sizeMode])

  useEffect(() => {
    if (!isLoaded || hasAppliedRef.current) return
    hasAppliedRef.current = true
    void applyWindowMode(settings.sizeMode, resolveSize(settings))
  }, [isLoaded, settings])

  useEffect(() => {
    const appWindow = getCurrentWindow()
    let timer: ReturnType<typeof setTimeout> | undefined

    const unlisten = appWindow.onResized(({ payload }) => {
      clearTimeout(timer)
      timer = setTimeout(async () => {
        if (sizeModeRef.current !== 'custom') return
        const { width, height } = payload.toLogical(await appWindow.scaleFactor())
        updateSettings({ customSize: { width: Math.round(width), height: Math.round(height) } })
      }, SAVE_DEBOUNCE_MS)
    })

    return () => {
      clearTimeout(timer)
      unlisten.then((dispose) => dispose())
    }
  }, [updateSettings])

  const toggleSizeMode = useCallback(() => {
    const sizeMode = settings.sizeMode === 'custom' ? 'compact' : 'custom'
    updateSettings({ sizeMode })
    void applyWindowMode(sizeMode, resolveSize({ ...settings, sizeMode }))
  }, [settings, updateSettings])

  return { sizeMode: settings.sizeMode, toggleSizeMode }
}
