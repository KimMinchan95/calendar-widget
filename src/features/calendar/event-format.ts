import { getTexts, type Language } from '@/i18n'

import { eventEndDate, isMultiDayEvent } from './event-range'
import type { CalendarEvent } from './types'

/**
 * 일정의 시간 표시 문자열을 만든다.
 * 시작 시간이 없으면 종일 일정으로 본다.
 */
export const formatEventTime = (event: CalendarEvent, language: Language = 'ko') => {
  if (!event.startTime) return getTexts(language).allDay
  return event.endTime ? `${event.startTime} – ${event.endTime}` : event.startTime
}

/** YYYY-MM-DD를 M/D 형태로 줄여 쓴다. */
export const formatShortDate = (dateKey: string) =>
  `${Number(dateKey.slice(5, 7))}/${Number(dateKey.slice(8))}`

/**
 * 목록에서 보여줄 일정 표기.
 * 기간 일정은 기간(M/D~M/D)을 보여주되, 시간이 있으면 시작·종료 시간도 함께 보여준다.
 * 하루 일정은 기존처럼 시간만 보여준다.
 */
export const formatEventSchedule = (event: CalendarEvent, language: Language = 'ko') => {
  if (!isMultiDayEvent(event)) return formatEventTime(event, language)
  const range = `${formatShortDate(event.date)}~${formatShortDate(eventEndDate(event))}`
  if (!event.startTime) return range
  return event.endTime
    ? `${formatShortDate(event.date)} ${event.startTime}~${formatShortDate(eventEndDate(event))} ${event.endTime}`
    : `${range} ${event.startTime}`
}
