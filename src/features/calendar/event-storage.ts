import { dataStore } from '@/lib/data-store'

import { monthKeyOf } from './date-utils'
import { MAX_PINNED_EVENTS_PER_DATE, type CalendarEvent, type MonthFile } from './types'

/** 같은 날짜에 고정 일정이 최대 개수를 넘으려 할 때 던지는 에러 */
export class PinLimitError extends Error {
  constructor(public readonly dateKey: string) {
    super(`${dateKey}에는 고정 일정을 ${MAX_PINNED_EVENTS_PER_DATE}개까지만 추가할 수 있어요. 다른 고정 일정을 해제한 뒤 다시 시도해 주세요.`)
    this.name = 'PinLimitError'
  }
}

const monthPath = (monthKey: string) => `events/${monthKey}.json`

const sortEvents = (events: CalendarEvent[]) =>
  [...events].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.startTime ?? '').localeCompare(b.startTime ?? '') ||
      a.title.localeCompare(b.title),
  )

export const readMonthEvents = async (monthKey: string) => {
  const file = await dataStore.read<MonthFile>(monthPath(monthKey))
  return sortEvents(Array.isArray(file?.events) ? file.events : [])
}

const writeMonthEvents = (monthKey: string, events: CalendarEvent[]) =>
  dataStore.write(monthPath(monthKey), { events: sortEvents(events) } satisfies MonthFile)

/** 해당 날짜의 고정 일정 개수를 센다. excludeId는 지금 저장 중인 일정이다. */
const countPinnedOn = (events: CalendarEvent[], dateKey: string, excludeId: string) =>
  events.filter((item) => item.date === dateKey && item.pinned && item.id !== excludeId).length

export const saveEvent = async (event: CalendarEvent, previousDate?: string) => {
  const targetMonth = monthKeyOf(event.date)
  const previousMonth = previousDate ? monthKeyOf(previousDate) : targetMonth

  // 파일을 쓰기 전에 검사해야 실패 시 이전 달 데이터가 지워지지 않는다.
  const targetEvents = await readMonthEvents(targetMonth)
  const isPinLimitExceeded =
    event.pinned === true && countPinnedOn(targetEvents, event.date, event.id) >= MAX_PINNED_EVENTS_PER_DATE
  if (isPinLimitExceeded) throw new PinLimitError(event.date)

  if (previousMonth !== targetMonth) {
    const previousEvents = await readMonthEvents(previousMonth)
    await writeMonthEvents(
      previousMonth,
      previousEvents.filter((item) => item.id !== event.id),
    )
  }

  const next = targetEvents.some((item) => item.id === event.id)
    ? targetEvents.map((item) => (item.id === event.id ? event : item))
    : [...targetEvents, event]
  await writeMonthEvents(targetMonth, next)
}

export const removeEvent = async (event: CalendarEvent) => {
  const monthKey = monthKeyOf(event.date)
  const events = await readMonthEvents(monthKey)
  await writeMonthEvents(
    monthKey,
    events.filter((item) => item.id !== event.id),
  )
}
