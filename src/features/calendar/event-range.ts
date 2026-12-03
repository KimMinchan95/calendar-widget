import { addDays, parseDateKey, toDateKey } from './date-utils'
import type { CalendarEvent } from './types'

/** 일정의 종료일을 돌려준다. 종료일이 없으면 시작일과 같은 하루 일정으로 본다. */
export const eventEndDate = (event: CalendarEvent) => event.endDate ?? event.date

/** 시작일과 종료일이 다른 기간 일정인지 여부 */
export const isMultiDayEvent = (event: CalendarEvent) => eventEndDate(event) > event.date

/** 일정이 해당 날짜를 포함하는지 여부(시작일·종료일 포함) */
export const isEventOnDate = (event: CalendarEvent, dateKey: string) =>
  event.date <= dateKey && dateKey <= eventEndDate(event)

/** 시작일부터 종료일까지의 일수 차이(종료일 - 시작일) */
const daySpan = (startKey: string, endKey: string) =>
  Math.round((Date.parse(`${endKey}T00:00:00Z`) - Date.parse(`${startKey}T00:00:00Z`)) / 86_400_000)

/** 그 달의 마지막 날 */
const lastDayOfMonth = (year: number, monthIndex: number) => new Date(year, monthIndex + 1, 0).getDate()

/**
 * n번째(0부터) 반복 회차의 시작일.
 * 매월·매년 반복에서 그 달에 같은 날이 없으면(예: 1월 31일 → 2월) 마지막 날로 맞춘다.
 */
const occurrenceStart = (event: CalendarEvent, n: number) => {
  const repeat = event.repeat
  if (!repeat) return event.date
  const start = parseDateKey(event.date)
  if (repeat.frequency === 'weekly') return addDays(event.date, 7 * n)
  if (repeat.frequency === 'monthly') {
    const monthOffset = start.getMonth() + n
    const year = start.getFullYear() + Math.floor(monthOffset / 12)
    const monthIndex = monthOffset % 12
    const day = Math.min(start.getDate(), lastDayOfMonth(year, monthIndex))
    return toDateKey(new Date(year, monthIndex, day))
  }
  const year = start.getFullYear() + n
  const day = Math.min(start.getDate(), lastDayOfMonth(year, start.getMonth()))
  return toDateKey(new Date(year, start.getMonth(), day))
}

/**
 * [rangeStart, rangeEnd]와 겹치는 회차들을 표시용 일정으로 펼쳐 돌려준다.
 * 반복이 아닌 일정은 겹칠 때 자기 자신 하나만 돌려준다.
 * 각 회차는 seriesStartDate에 시리즈 시작일을 남겨 수정·삭제가 시리즈 전체로 가게 한다.
 */
export const expandEventOccurrences = (
  event: CalendarEvent,
  rangeStart: string,
  rangeEnd: string,
): CalendarEvent[] => {
  if (!event.repeat)
    return event.date <= rangeEnd && rangeStart <= eventEndDate(event) ? [event] : []

  const duration = daySpan(event.date, eventEndDate(event))
  const until = event.repeat.until
  const occurrences: CalendarEvent[] = []
  for (let n = 0; n < 2000; n += 1) {
    const start = occurrenceStart(event, n)
    if (start > rangeEnd) break
    if (until && start > until) break
    const end = addDays(start, duration)
    if (end < rangeStart) continue
    occurrences.push({
      ...event,
      date: start,
      ...(end > start ? { endDate: end } : { endDate: undefined }),
      seriesStartDate: event.date,
    })
  }
  return occurrences
}

/** 표시용 회차를 저장된 시리즈 원본 형태로 되돌린다(수정·삭제 시 사용). */
export const toSeriesEvent = (event: CalendarEvent): CalendarEvent => {
  if (!event.seriesStartDate || event.seriesStartDate === event.date) return event
  const duration = daySpan(event.date, eventEndDate(event))
  const start = event.seriesStartDate
  const end = addDays(start, duration)
  return {
    ...event,
    date: start,
    ...(end > start ? { endDate: end } : { endDate: undefined }),
    seriesStartDate: undefined,
  }
}
