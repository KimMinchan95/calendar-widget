import type { CalendarEvent } from './types'

/** 일정의 종료일을 돌려준다. 종료일이 없으면 시작일과 같은 하루 일정으로 본다. */
export const eventEndDate = (event: CalendarEvent) => event.endDate ?? event.date

/** 시작일과 종료일이 다른 기간 일정인지 여부 */
export const isMultiDayEvent = (event: CalendarEvent) => eventEndDate(event) > event.date

/** 일정이 해당 날짜를 포함하는지 여부(시작일·종료일 포함) */
export const isEventOnDate = (event: CalendarEvent, dateKey: string) =>
  event.date <= dateKey && dateKey <= eventEndDate(event)
