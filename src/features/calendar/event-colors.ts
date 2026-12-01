import type { EventColor } from './types'

export const COLOR_DOT_CLASS: Record<EventColor, string> = {
  blue: 'bg-blue-500',
  red: 'bg-red-500',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  violet: 'bg-violet-500',
  pink: 'bg-pink-500',
}

/** 날짜 칸에 표시하는 고정 일정 칩의 배경 색상 (옅은 톤) */
export const COLOR_CHIP_CLASS: Record<EventColor, string> = {
  blue: 'bg-blue-500/25',
  red: 'bg-red-500/25',
  green: 'bg-emerald-500/25',
  amber: 'bg-amber-500/25',
  violet: 'bg-violet-500/25',
  pink: 'bg-pink-500/25',
}
