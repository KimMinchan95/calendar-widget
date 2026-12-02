import { dataStore } from '@/lib/data-store'

import { eachDateInRange, monthsInRange } from './date-utils'
import { eventEndDate, isEventOnDate } from './event-range'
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

/** 기간 일정은 걸치는 모든 달 파일에 같은 id로 저장되므로, 달을 합칠 때 중복을 제거한다. */
const dedupeById = (events: CalendarEvent[]) => [...new Map(events.map((event) => [event.id, event])).values()]

export const saveEvent = async (event: CalendarEvent, previousEvent?: CalendarEvent) => {
  const targetMonths = monthsInRange(event.date, eventEndDate(event))
  const previousMonths = previousEvent ? monthsInRange(previousEvent.date, eventEndDate(previousEvent)) : []

  // 파일을 쓰기 전에 검사해야 실패 시 기존 데이터가 지워지지 않는다.
  // 고정 제한은 기간 안의 날짜마다 적용되므로, 걸치는 달을 모두 읽어 날짜별로 센다.
  if (event.pinned === true) {
    const existing: CalendarEvent[] = []
    for (const monthKey of targetMonths) existing.push(...(await readMonthEvents(monthKey)))
    const others = dedupeById(existing).filter((item) => item.id !== event.id && item.pinned)
    const exceededDate = eachDateInRange(event.date, eventEndDate(event)).find(
      (dateKey) => others.filter((item) => isEventOnDate(item, dateKey)).length >= MAX_PINNED_EVENTS_PER_DATE,
    )
    if (exceededDate) throw new PinLimitError(exceededDate)
  }

  // 기간이 줄어들거나 다른 달로 옮겨가면, 더 이상 걸치지 않는 달 파일에서 이전 복사본을 지운다.
  for (const monthKey of previousMonths) {
    if (targetMonths.includes(monthKey)) continue
    const previousEvents = await readMonthEvents(monthKey)
    await writeMonthEvents(
      monthKey,
      previousEvents.filter((item) => item.id !== event.id),
    )
  }

  for (const monthKey of targetMonths) {
    const targetEvents = await readMonthEvents(monthKey)
    const next = targetEvents.some((item) => item.id === event.id)
      ? targetEvents.map((item) => (item.id === event.id ? event : item))
      : [...targetEvents, event]
    await writeMonthEvents(monthKey, next)
  }
}

export const removeEvent = async (event: CalendarEvent) => {
  // 기간 일정은 걸치는 모든 달 파일에 저장되어 있으므로 모두에서 지운다.
  for (const monthKey of monthsInRange(event.date, eventEndDate(event))) {
    const events = await readMonthEvents(monthKey)
    await writeMonthEvents(
      monthKey,
      events.filter((item) => item.id !== event.id),
    )
  }
}
