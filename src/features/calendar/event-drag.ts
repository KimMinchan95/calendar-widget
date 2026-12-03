import type { CalendarEvent } from './types'

/** 일정 드래그 시 DataTransfer에 실을 식별 정보(어떤 일정이 어느 날짜 회차인지) */
interface EventDragPayload {
  id: string
  date: string
}

export const setEventDragData = (dataTransfer: DataTransfer, event: CalendarEvent) => {
  const payload: EventDragPayload = { id: event.id, date: event.date }
  dataTransfer.setData('text/plain', JSON.stringify(payload))
  dataTransfer.effectAllowed = 'move'
}

export const getEventDragPayload = (dataTransfer: DataTransfer): EventDragPayload | null => {
  try {
    const parsed = JSON.parse(dataTransfer.getData('text/plain')) as EventDragPayload
    return typeof parsed.id === 'string' && typeof parsed.date === 'string' ? parsed : null
  } catch {
    return null
  }
}
