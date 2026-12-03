import { useEffect, useRef, type PointerEvent } from 'react'
import { LogicalSize } from '@tauri-apps/api/dpi'
import { getCurrentWindow } from '@tauri-apps/api/window'

import {
  COMPACT_SIZE,
  MAX_COMPACT_HEIGHT,
  useUpdateSettings,
} from '@/features/settings/settings'
import { useTexts } from '@/i18n'

interface DragState {
  /** 드래그를 시작할 때의 화면 Y 좌표 */
  startScreenY: number
  /** 드래그를 시작할 때의 창 높이(논리 픽셀) */
  startHeight: number
}

/** 화면 높이를 넘지 않는 범위에서 Compact 최소/최대 높이로 제한한다. */
const clampHeight = (height: number) => {
  const maxHeight = Math.min(MAX_COMPACT_HEIGHT, window.screen.availHeight)
  return Math.round(Math.min(maxHeight, Math.max(COMPACT_SIZE.height, height)))
}

/**
 * Compact 모드에서 창을 아래쪽으로만 늘리는 드래그 핸들.
 *
 * 창 위치(위쪽·왼쪽)는 그대로 두고 높이만 바꾸므로 일정 목록이 아래로만 늘어난다.
 * 손을 떼면 높이를 settings.json(데이터 폴더)에 저장한다.
 */
export const CompactResizeHandle = () => {
  const texts = useTexts()
  const { mutate: updateSettings } = useUpdateSettings()
  const dragRef = useRef<DragState | null>(null)
  const pendingHeightRef = useRef<number | null>(null)
  const frameRef = useRef<number | null>(null)
  const latestHeightRef = useRef<number>(COMPACT_SIZE.height)

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    },
    [],
  )

  /** 포인터 이동마다 IPC를 보내지 않도록 프레임당 한 번만 크기를 적용한다. */
  const scheduleResize = (height: number) => {
    pendingHeightRef.current = height
    if (frameRef.current !== null) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null
      const nextHeight = pendingHeightRef.current
      if (nextHeight === null) return
      getCurrentWindow()
        .setSize(new LogicalSize(COMPACT_SIZE.width, nextHeight))
        .catch(() => undefined)
    })
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { startScreenY: event.screenY, startHeight: window.innerHeight }
    latestHeightRef.current = window.innerHeight
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const height = clampHeight(drag.startHeight + event.screenY - drag.startScreenY)
    latestHeightRef.current = height
    scheduleResize(height)
  }

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    event.currentTarget.releasePointerCapture(event.pointerId)
    updateSettings({ compactHeight: latestHeightRef.current })
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={texts.resizeWindow}
      title={texts.resizeWindowHint}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      className="group absolute inset-x-0 bottom-0 flex h-3 cursor-ns-resize touch-none items-center justify-center"
    >
      <span className="h-1 w-10 rounded-full bg-foreground/20 transition-colors duration-150 group-hover:bg-foreground/40" />
    </div>
  )
}
