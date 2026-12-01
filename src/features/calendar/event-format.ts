import type { CalendarEvent } from './types'

/**
 * 일정의 시간 표시 문자열을 만든다.
 * 시작 시간이 없으면 종일 일정으로 본다.
 */
export const formatEventTime = (event: CalendarEvent) => {
  if (!event.startTime) return '종일'
  return event.endTime ? `${event.startTime} – ${event.endTime}` : event.startTime
}
